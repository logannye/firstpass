import type Stripe from 'stripe';
import { createHash } from 'node:crypto';
import { assertBillingBinding, objectId, type BillingConfig } from './stripe.ts';
import { handleBillingEvent, reconcileInvoice, invoiceForCharge } from './events.ts';
import { cleanupOwnedInvoices, resolveOwnedInvoice, resolveOwnedSubscription } from './ownership.ts';
import { refreshPaymentStatus, recordBillingAlert } from './payment-status.ts';
import { enforceManagedCap, inspectManagedCap, managedMandateFor } from './managed-checkout.ts';
import { REQUIRED_BILLING_EVENTS } from './preflight.ts';

export type ReconciliationOptions = { customer: string; from: number; to: number; apply?: boolean; now?: number };
export type ReconciliationReport = { passed: boolean; apply: boolean; counts: { events: number; invoices: number; capViolations: number; ignored: number; applied: number; failed: number } };

async function eventOwner(db: any, stripe: Stripe, config: BillingConfig, event: Stripe.Event, customer: string): Promise<string | null> {
  if (event.type.startsWith('invoice.')) {
    const id = 'id' in event.data.object ? event.data.object.id : null;
    if (!id) throw new Error('invoice event has no identity');
    const invoice = await stripe.invoices.retrieve(id);
    if (objectId(invoice.customer) !== customer) return null;
    return (await resolveOwnedInvoice(db, stripe, config, invoice))?.userId ?? null;
  }
  if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const subscription = await stripe.subscriptions.retrieve(event.data.object.id);
    if (objectId(subscription.customer) !== customer) return null;
    return (await resolveOwnedSubscription(db, stripe, config, subscription))?.userId ?? null;
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded' || event.type === 'checkout.session.async_payment_failed') {
    const session = await stripe.checkout.sessions.retrieve(event.data.object.id);
    if (objectId(session.customer) !== customer) return null;
    if (session.livemode !== (config.mode === 'live')) throw new Error('event object mode mismatch');
    if (!['setup','subscription'].includes(session.mode) || !session.metadata?.user_id || !session.metadata?.cycle_id) return null;
    const { data, error } = await db.from('memberships').select('*').eq('stripe_customer_id', objectId(session.customer)).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    if (data.user_id !== session.metadata.user_id || !data.state.cycles.some((c: { id: string }) => c.id === session.metadata!.cycle_id)) throw new Error('setup identity mismatch');
    return data.user_id;
  }
  let chargeId: string | null = null;
  if (event.type === 'charge.refunded') chargeId = event.data.object.id;
  if (event.type === 'charge.dispute.created' || event.type === 'radar.early_fraud_warning.created') chargeId = objectId(event.data.object.charge);
  if (!chargeId) return null;
  const charge = await stripe.charges.retrieve(chargeId);
  if (objectId(charge.customer) !== customer) return null;
  if (charge.livemode !== (config.mode === 'live')) throw new Error('charge mode mismatch');
  const invoiceId = await invoiceForCharge(stripe, charge);
  return invoiceId ? (await resolveOwnedInvoice(db, stripe, config, invoiceId))?.userId ?? null : null;
}

// Explicit, bounded operator repair. Dry runs make provider/database reads
// only. Applying is sandbox-only in this release; provider event replay may
// finish a previously authorized setup or clean up canceled unpaid invoices.
// Every mutation uses the same ownership, finite-cap and idempotency guards as
// delivery. Current invoice snapshots also recover older missing reversals,
// beyond Stripe's 30-day Events API retention window.
export async function reconcileBilling(db: any, stripe: Stripe, config: BillingConfig, options: ReconciliationOptions): Promise<ReconciliationReport> {
  const now = Math.floor((options.now ?? Date.now()) / 1000);
  if (!/^cus_[A-Za-z0-9_]+$/.test(options.customer) || !Number.isSafeInteger(options.from) || !Number.isSafeInteger(options.to) ||
      options.from >= options.to || options.from < now - 30 * 86400 || options.to > now || (options.apply && config.mode !== 'test')) {
    throw new Error('invalid reconciliation scope');
  }
  await assertBillingBinding(db, stripe, config);
  const member = await db.from('memberships').select('*').eq('stripe_customer_id', options.customer).maybeSingle();
  if (member.error) throw member.error;
  if (!member.data || member.data.deleting) throw new Error('customer is not an active billing member');
  const userId = member.data.user_id;
  const report: ReconciliationReport = { passed: true, apply: options.apply === true, counts: { events: 0, invoices: 0, capViolations: 0, ignored: 0, applied: 0, failed: 0 } };
  const events: Stripe.Event[] = [], invoiceIds: string[] = [];
  const managedSubscriptions: { id: string; alertId: string }[] = [];
  let inspected = 0;
  for await (const event of stripe.events.list({ created: { gte: options.from, lte: options.to }, types: [...REQUIRED_BILLING_EVENTS], limit: 100 })) {
    if (++inspected > 1000) throw new Error('event range requires smaller batches');
    try {
      if (event.livemode !== (config.mode === 'live')) throw new Error('event mode mismatch');
      if (await eventOwner(db, stripe, config, event, options.customer) === userId) events.push(event);
      else report.counts.ignored++;
    } catch { report.counts.failed++; }
  }
  inspected = 0;
  for await (const candidate of stripe.invoices.list({ customer: options.customer, limit: 100 })) {
    if (++inspected > 1000) throw new Error('invoice history requires smaller account scope');
    try {
      const owned = await resolveOwnedInvoice(db, stripe, config, candidate.id);
      if (owned?.userId === userId) invoiceIds.push(candidate.id);
    } catch { report.counts.failed++; }
  }
  if (config.integration === 'managed_payments') {
    inspected = 0;
    // Inspect current subscriptions independently of event delivery/retention.
    // A read-only run must expose a removed cap without attempting to fix it.
    for await (const candidate of stripe.subscriptions.list({ customer: options.customer, status: 'all', limit: 100 })) {
      if (++inspected > 1000) throw new Error('subscription history requires smaller account scope');
      try {
        const owned = await resolveOwnedSubscription(db, stripe, config, candidate.id);
        if (!owned || owned.userId !== userId || (!owned.subscription.managed_payments?.enabled && owned.subscription.metadata.firstpass_integration !== 'managed_payments')) continue;
        const proof = await managedMandateFor(db, owned.member, candidate.id);
        if (!proof || proof.checkout_setup_pending) continue; // Completion replay still owns initial cap installation.
        if (inspectManagedCap(owned.subscription, config, proof)) report.counts.capViolations++;
        const identity = createHash('sha256').update(`${candidate.id}:${proof.checkout_cancel_at}`).digest('hex');
        managedSubscriptions.push({ id: candidate.id, alertId: `reconcile_managed_cap_${identity}` });
      } catch { report.counts.failed++; }
    }
  }
  report.counts.events = events.length; report.counts.invoices = invoiceIds.length;
  // A failed classification must not turn a dry-run warning into partial
  // mutation. Retry after repairing the scoped configuration/provider state.
  if (!report.apply) {
    report.counts.failed += report.counts.capViolations;
    return { ...report, passed: report.counts.failed === 0 };
  }
  if (report.counts.failed) return { ...report, passed: false };
  const run = async (operation: () => Promise<unknown>) => {
    try { await operation(); report.counts.applied++; } catch { report.counts.failed++; }
  };
  for (const target of managedSubscriptions) await run(async () => {
    const guarded = await enforceManagedCap(db, stripe, config, member.data, target.id,
      () => recordBillingAlert(db, userId, target.alertId, 'managed_cap_violation', target.id));
    if (['canceled', 'incomplete_expired'].includes(guarded.subscription.status)) {
      await cleanupOwnedInvoices(db, stripe, config, member.data, { subscriptionId: target.id });
    }
  });
  // Apply current reversals first so a missed refund cannot temporarily make a
  // later legitimate payment appear to exceed the four-payment cap.
  for (const id of invoiceIds) await run(() => reconcileInvoice(db, stripe, config, id, undefined, true));
  for (const event of events.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id))) {
    await run(() => handleBillingEvent(db, stripe, config, event));
  }
  for (const id of invoiceIds) await run(() => reconcileInvoice(db, stripe, config, id));
  await run(() => refreshPaymentStatus(db, stripe, config, userId));
  report.passed = report.counts.failed === 0;
  return report;
}
