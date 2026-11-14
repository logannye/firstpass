// Independent, read-only Stripe inspection. Only monitor evidence and the
// purchase circuit breaker are written; recovery belongs to the other worker.
import type Stripe from 'stripe';
import { randomUUID } from 'node:crypto';
import { assertBillingBinding, objectId, rpcRow, type BillingConfig } from './stripe.ts';
import { membershipFor } from './membership.ts';
import { allWithinLimit } from './ownership.ts';
import { inspectManagedCap, subscriptionTerms } from './managed-checkout.ts';
import type { CapJob } from './cap-recovery.ts';

type MonitorJob = CapJob & { monitor_revision: number };
type Issue = 'identity' | 'unknown_session' | 'unresolved_cap' | 'cap_violation' | 'provider';
class MonitorIssue extends Error { issue: Issue; constructor(issue: Issue) { super(issue); this.issue = issue; } }

async function inspect(db: any, stripe: Stripe, config: BillingConfig, job: MonitorJob): Promise<void> {
  const member = await membershipFor(db, job.user_id);
  if (!member || member.stripe_customer_id !== job.customer_id || !member.state.cycles.some(c => c.id === job.cycle_id)) throw new MonitorIssue('identity');
  let subId = job.subscription_id;
  if (!subId) {
    const found = job.session_id ? [{ id: job.session_id }] :
      (await allWithinLimit(stripe.checkout.sessions.list({ customer: job.customer_id, limit: 100 })))
        .filter(s => s.metadata?.checkout_attempt === job.checkout_attempt);
    if (found.length !== 1) throw new MonitorIssue('unknown_session');
    const session = await stripe.checkout.sessions.retrieve(found[0].id), m = session.metadata;
    if (session.livemode !== (config.mode === 'live') || session.mode !== 'subscription' || !session.managed_payments?.enabled ||
      objectId(session.customer) !== job.customer_id || session.client_reference_id !== job.user_id || m?.user_id !== job.user_id ||
      m.checkout_attempt !== job.checkout_attempt || m.cycle_id !== job.cycle_id || m.payments_left !== String(job.payments) ||
      m.mandate_version !== job.consent_version || m.firstpass_plan !== 'firstpass-step1-v1' || m.firstpass_integration !== 'managed_payments') throw new MonitorIssue('identity');
    if (['open', 'expired'].includes(session.status ?? '') && !session.subscription) return;
    subId = objectId(session.subscription);
    if (session.status !== 'complete' || !subId) throw new MonitorIssue('identity');
  }
  const sub = await stripe.subscriptions.retrieve(subId);
  const proof = { ...member, stripe_subscription_id: subId, checkout_flow: 'managed', checkout_attempt: job.checkout_attempt,
    checkout_managed_terms: { cycleId: job.cycle_id, payments: job.payments }, checkout_consent_version: job.consent_version,
    checkout_consented_at: job.consented_at, checkout_cancel_at: job.cancel_at };
  try { subscriptionTerms(sub, config, proof); } catch { throw new MonitorIssue('identity'); }
  // Terminal status is fresh provider evidence, not an inference from null
  // cancel_at. The recovery worker still owns invoice and incident cleanup.
  if (['canceled', 'incomplete_expired'].includes(sub.status)) return;
  if (!job.cancel_at || !job.subscription_id) throw new MonitorIssue('unresolved_cap');
  try { if (inspectManagedCap(sub, config, proof)) throw new MonitorIssue('cap_violation'); }
  catch (error) { if (error instanceof MonitorIssue) throw error; throw new MonitorIssue('identity'); }
}

export async function runCapMonitor(db: any, stripe: Stripe, config: BillingConfig, options: { limit?: number; runId?: string; deadlineAt?: number } = {}) {
  const limit = options.limit ?? 20, runId = options.runId ?? randomUUID();
  const deadline = options.deadlineAt ?? Date.now() + 45_000;
  if (config.integration !== 'managed_payments' || !Number.isInteger(limit) || limit < 1 || limit > 100 || !/^[0-9a-f-]{36}$/i.test(runId) || !Number.isFinite(deadline)) throw new Error('invalid monitor scope');
  await assertBillingBinding(db, stripe, config);
  const batch = await rpcRow(db, 'begin_billing_cap_monitor', { p_run_id: runId, p_limit: limit });
  if (batch.busy) return { passed: false, busy: true, coverageComplete: false, inspected: 0 };
  const results: { attempt: string; revision: number; issue: Issue | null }[] = [];
  for (const job of batch.jobs as MonitorJob[]) {
    if (Date.now() >= deadline) break;
    let issue: Issue | null = null;
    try { await inspect(db, stripe, config, job); }
    catch (error) { issue = error instanceof MonitorIssue ? error.issue : 'provider'; }
    results.push({ attempt: job.checkout_attempt, revision: job.monitor_revision, issue });
  }
  const health = await rpcRow(db, 'finish_billing_cap_monitor', { p_run_id: runId, p_generation: batch.generation,
    p_results: results, p_error: results.length !== batch.jobs.length ? 'incomplete_batch' : null });
  return { passed: health.healthy === true && health.coverage_complete === true && health.paused === false,
    busy: false, coverageComplete: health.coverage_complete === true, inspected: results.length };
}
