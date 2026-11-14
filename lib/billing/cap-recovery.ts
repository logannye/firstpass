// A testable recovery runner, not a deployed scheduler or an atomic purchase
// limit. Live existing-purchase servicing requires the explicit worker option;
// new live Checkout remains disabled independently.
import type Stripe from 'stripe';
import { randomUUID } from 'node:crypto';
import { assertBillingBinding, objectId, rpcRow, type BillingConfig } from './stripe.ts';
import { membershipFor } from './membership.ts';
import { allWithinLimit, cleanupOwnedInvoices } from './ownership.ts';
import { completeManagedCheckout, recoverManagedCheckout, managedMandateFor, inspectManagedCap, subscriptionTerms, enforceManagedCap } from './managed-checkout.ts';
import { reconcileInvoice } from './events.ts';
import { recordBillingAlert, refreshPaymentStatus } from './payment-status.ts';

export type CapJob = { checkout_attempt: string; user_id: string; customer_id: string; cycle_id: string; payments: number;
  consent_version: string; consented_at: string; session_id: string | null; subscription_id: string | null; cancel_at: string | null;
  status: 'pending' | 'verified' | 'closed' | 'manual_review'; cap_violation_detected: boolean;
  lease_owner: string | null; lease_generation: number; attempts: number };
export type CapRecoveryOptions = { apply?: boolean; allowLiveServicing?: boolean; limit?: number; now?: number; workerId?: string };
class IdentityError extends Error {}
class IncidentPendingError extends Error {}
function sameTerms(job: CapJob, member: any) {
  if (!member || member.user_id !== job.user_id || member.stripe_customer_id !== job.customer_id ||
      !member.state.cycles.some((c: { id: string }) => c.id === job.cycle_id)) throw new IdentityError('recovery owner changed');
}
function currentAttempt(job: CapJob, member: any) {
  sameTerms(job, member);
  if (member.deleting || member.checkout_attempt !== job.checkout_attempt || member.checkout_flow !== 'managed' ||
      member.checkout_managed_terms?.cycleId !== job.cycle_id || member.checkout_managed_terms?.payments !== job.payments ||
      member.checkout_consent_version !== job.consent_version || Date.parse(member.checkout_consented_at) !== Date.parse(job.consented_at)) {
    throw new IdentityError('recovery mandate changed');
  }
}
function sessionIdentity(job: CapJob, session: Stripe.Checkout.Session, config: BillingConfig) {
  const m = session.metadata;
  if (session.livemode !== (config.mode === 'live') || session.mode !== 'subscription' || !session.managed_payments?.enabled ||
      objectId(session.customer) !== job.customer_id || session.client_reference_id !== job.user_id ||
      m?.user_id !== job.user_id || m.checkout_attempt !== job.checkout_attempt || m.cycle_id !== job.cycle_id ||
      m.payments_left !== String(job.payments) || m.mandate_version !== job.consent_version ||
      m.firstpass_integration !== 'managed_payments' || m.firstpass_plan !== 'firstpass-step1-v1') throw new IdentityError('recovery session changed');
}
async function dueJobs(db: any, now: number, limit: number): Promise<CapJob[]> {
  const { data, error } = await db.from('billing_cap_jobs').select('*').in('status', ['pending','verified'])
    .lte('next_attempt_at', new Date(now).toISOString()).order('next_attempt_at').limit(limit);
  if (error || !Array.isArray(data)) throw error ?? new Error('recovery queue unavailable');
  return data;
}

// This function never creates Checkout, subscriptions, customers or invoices.
// A durable job is the authority to recover only its original purchase.
export async function processCapRecoveryJob(db: any, stripe: Stripe, config: BillingConfig, job: CapJob,
  options: { apply: boolean; now: number; allowLiveServicing?: boolean }): Promise<{ status: 'pending' | 'verified' | 'closed'; issue?: 'unknown_session' }> {
  if (options.apply && config.mode !== 'test' && options.allowLiveServicing !== true) throw new Error('live cap recovery servicing is not enabled');
  let member: any = await membershipFor(db, job.user_id);
  sameTerms(job, member);
  const fence = async () => {
    const claimed = await rpcRow(db, 'check_billing_cap_lease', { p_attempt: job.checkout_attempt, p_worker_id: job.lease_owner, p_generation: job.lease_generation });
    if (claimed.user_id !== job.user_id || claimed.customer_id !== job.customer_id || claimed.cycle_id !== job.cycle_id || claimed.payments !== job.payments ||
        (job.subscription_id && claimed.subscription_id !== job.subscription_id)) throw new IdentityError('recovery lease identity changed');
    const current = await membershipFor(db, job.user_id);
    sameTerms(job, current);
    if (current?.deleting) throw new Error('deletion owns recovery');
    if (!job.subscription_id) currentAttempt(job, current);
  };
  let subscriptionId = job.subscription_id;
  if (!subscriptionId) {
    const matches = job.session_id ? [await stripe.checkout.sessions.retrieve(job.session_id)] :
      (await allWithinLimit(stripe.checkout.sessions.list({ customer: job.customer_id, limit: 100 })))
        .filter(s => s.metadata?.checkout_attempt === job.checkout_attempt);
    if (!matches.length) return { status: 'pending', issue: 'unknown_session' };
    if (matches.length !== 1) throw new IdentityError('ambiguous recovery session');
    // Listing is discovery only. Mutation/closure always uses a fresh read.
    const session = await stripe.checkout.sessions.retrieve(matches[0].id);
    sessionIdentity(job, session, config);
    if (session.status === 'open') return { status: 'pending' };
    if (session.status === 'expired') {
      if (session.subscription) throw new IdentityError('expired session has a subscription');
      // The immutable job and fresh provider session establish that this old
      // purchase cannot charge. An abandoned/replaced membership is not ours
      // to mutate, and does not invalidate that terminal evidence.
      const stillPrepared = member?.checkout_attempt === job.checkout_attempt && member.checkout_flow === 'managed' && member.checkout_managed_terms;
      if (options.apply && stillPrepared) {
        currentAttempt(job, member);
        await fence();
        await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: job.user_id, p_attempt: job.checkout_attempt, p_session_id: session.id });
        if (!member?.billing_stopping) await rpcRow(db, 'abandon_billing_managed_checkout', { p_user_id: job.user_id, p_attempt: job.checkout_attempt });
      }
      return { status: 'closed' };
    }
    subscriptionId = objectId(session.subscription);
    if (session.status !== 'complete' || !subscriptionId) throw new IdentityError('unknown completed session identity');
    currentAttempt(job, member);
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    try { subscriptionTerms(subscription, config, member); } catch { throw new IdentityError('managed purchase changed'); }
    if (!options.apply) return { status: 'pending' };
    await completeManagedCheckout(db, stripe, config, session, options.now, fence, options.allowLiveServicing === true);
    member = await membershipFor(db, job.user_id);
  }
  let proof = await managedMandateFor(db, member, subscriptionId);
  if (!proof) throw new IdentityError('durable managed mandate missing');
  if (proof.checkout_attempt !== job.checkout_attempt || proof.checkout_managed_terms.cycleId !== job.cycle_id ||
      proof.checkout_managed_terms.payments !== job.payments || proof.checkout_consent_version !== job.consent_version ||
      Date.parse(proof.checkout_consented_at) !== Date.parse(job.consented_at)) throw new IdentityError('historical recovery mandate changed');
  let subscription: Stripe.Subscription = await stripe.subscriptions.retrieve(subscriptionId);
  try { subscriptionTerms(subscription, config, proof); } catch { throw new IdentityError('managed purchase changed'); }
  if (proof.checkout_setup_pending) {
    currentAttempt(job, member);
    if (!options.apply) return { status: 'pending' };
    await recoverManagedCheckout(db, stripe, config, member, options.now, fence);
    member = await membershipFor(db, job.user_id); proof = await managedMandateFor(db, member, subscriptionId);
    if (!proof || proof.checkout_setup_pending) throw new Error('cap recovery remains unresolved');
  }
  if (!options.apply) {
    if (inspectManagedCap(subscription, config, proof)) throw new Error('managed cap violation');
    return { status: ['canceled','incomplete_expired'].includes(subscription.status) ? 'closed' : 'verified' };
  }
  try { inspectManagedCap(subscription, config, proof); } catch { throw new IdentityError('managed cap identity changed'); }
  await fence();
  const recordIncident = () => recordBillingAlert(db, job.user_id, `cap_recovery_${job.checkout_attempt}`, 'managed_cap_violation', subscriptionId!);
  let incidentPending = job.cap_violation_detected === true;
  let guarded;
  try {
    guarded = await enforceManagedCap(db, stripe, config, member, subscriptionId, async () => {
      incidentPending = true;
      // Preserve observed nonterminal evidence before attempting alert storage.
      // The guard still stops charging if either database write fails.
      await rpcRow(db, 'mark_billing_cap_violation', { p_attempt: job.checkout_attempt, p_worker_id: job.lease_owner,
        p_generation: job.lease_generation, p_subscription_id: subscriptionId });
      await recordIncident();
    }, fence);
    // A previous run may already have canceled successfully while alert storage
    // failed. Only durable evidence, never terminal cancel_at=null, permits this.
    if (incidentPending) await recordIncident();
  } catch (error) {
    if (incidentPending) throw new IncidentPendingError('cap incident recovery is incomplete', { cause: error });
    throw error;
  }
  subscription = guarded.subscription;
  const terminal = ['canceled','incomplete_expired'].includes(subscription.status);
  if (terminal) await cleanupOwnedInvoices(db, stripe, config, member, { subscriptionId, beforeMutation: fence });
  const invoices = await allWithinLimit(stripe.invoices.list({ customer: job.customer_id, subscription: subscriptionId, limit: 100 }));
  for (const invoice of invoices) { await fence(); await reconcileInvoice(db, stripe, config, invoice.id, undefined, true); }
  for (const invoice of invoices) { await fence(); await reconcileInvoice(db, stripe, config, invoice.id); }
  await fence(); await refreshPaymentStatus(db, stripe, config, job.user_id);
  return { status: terminal ? 'closed' : 'verified' };
}

export async function runCapRecovery(db: any, stripe: Stripe, config: BillingConfig, options: CapRecoveryOptions = {}) {
  const apply = options.apply === true, limit = options.limit ?? 20, now = options.now ?? Date.now(), workerId = options.workerId ?? randomUUID();
  if (config.integration !== 'managed_payments' || (apply && config.mode !== 'test' && options.allowLiveServicing !== true) || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isFinite(now) || !/^[0-9a-f-]{36}$/i.test(workerId)) throw new Error('invalid cap recovery scope');
  await assertBillingBinding(db, stripe, config);
  const jobs = apply ? [] : await dueJobs(db, now, limit);
  const report = { passed: true, apply, coverageComplete: false, counts: { inspected: 0, verified: 0, closed: 0, pending: 0, failed: 0, manualReview: 0 } };
  const deadline = Date.now() + 55_000;
  for (let index = 0; index < limit && Date.now() < deadline; index++) {
    // Claim just in time. A slow Stripe request must not consume the leases of
    // an entire queued batch before those jobs have even started.
    const claimed = apply ? await rpcRow(db, 'claim_billing_cap_jobs', { p_worker_id: workerId, p_limit: 1 }) as CapJob[] : [];
    const job = apply ? claimed[0] : jobs[index];
    if (!job) break;
    report.counts.inspected++;
    let status: 'pending' | 'verified' | 'closed' | 'manual_review' = 'pending', error: string | null = null;
    try { const result = await processCapRecoveryJob(db, stripe, config, job, { apply, now, allowLiveServicing: options.allowLiveServicing }); status = result.status; error = result.issue ?? null;
      report.counts[result.status]++; if (result.issue) report.counts.failed++;
    } catch (failure) {
      error = failure instanceof IdentityError ? 'identity' : failure instanceof IncidentPendingError ? 'cap_alert_pending' : (failure as { code?: string })?.code === 'approval_required' ? 'approval' : 'transient';
      if (error === 'identity') { status = 'manual_review'; report.counts.manualReview++; }
      report.counts.failed++;
    }
    if (apply) {
      try { await rpcRow(db, 'finish_billing_cap_job', { p_attempt: job.checkout_attempt, p_worker_id: workerId, p_generation: job.lease_generation,
        p_status: status, p_next_attempt_at: ['closed','manual_review'].includes(status) ? null : new Date((options.now ?? Date.now()) + 60_000).toISOString(), p_error: error }); }
      catch { report.counts.failed++; }
    }
  }
  report.passed = report.counts.failed === 0;
  if (apply) {
    // A full batch is not evidence of complete coverage. The heartbeat is a
    // worker outcome, not a production readiness or independent-monitor claim.
    // The database clock and queue snapshot at heartbeat time are authoritative:
    // a new/due job can appear after this run's last claim.
    const health = await rpcRow(db, 'record_billing_cap_worker_run', { p_worker_id: workerId, p_healthy: report.passed, p_processed: report.counts.inspected });
    report.coverageComplete = health.coverage_complete === true;
    report.passed = report.passed && health.healthy === true;
  }
  return report;
}
