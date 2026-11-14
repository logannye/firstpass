import type Stripe from 'stripe';
import { createHash, randomUUID } from 'node:crypto';
import { beginCycle, entitlement } from './entitlement-core.ts';
import { changeMembership, membershipFor, purchaseMembershipFor } from './membership.ts';
import { objectId, rpcRow, verifiedPrice, type BillingConfig } from './stripe.ts';
import { PRICE_USD } from './terms.ts';
import { allWithinLimit, ownedSchedule, resolveOwnedSubscription, resolveOwnedInvoice, PLAN_MARKER } from './ownership.ts';

const providerLive = (config: BillingConfig): boolean => config.mode === 'live';

async function customerSchedules(stripe: Stripe, customer: string) {
  return allWithinLimit(stripe.subscriptionSchedules.list({ customer, limit: 100 }));
}

export async function assertNoPendingBilling(db: any, stripe: Stripe, config: BillingConfig, member: any): Promise<void> {
  const customer = member.stripe_customer_id;
  const [subscriptions, schedules, invoices] = await Promise.all([
    allWithinLimit(stripe.subscriptions.list({ customer, status: 'all', limit: 100 })),
    customerSchedules(stripe, customer), allWithinLimit(stripe.invoices.list({ customer, limit: 100 })),
  ]);
  for (const sub of subscriptions) {
    const owned = await resolveOwnedSubscription(db, stripe, config, sub);
    if (owned && !['canceled', 'incomplete_expired'].includes(owned.subscription.status)) throw new Error('billing is already in progress');
  }
  if (schedules.some(schedule => ownedSchedule(schedule, config, member) && ['active', 'not_started'].includes(schedule.status))) throw new Error('billing is already in progress');
  const invoiceIds = new Set(member.state.invoices.map((invoice: { id: string }) => invoice.id));
  for (const invoice of invoices) {
    const owned = await resolveOwnedInvoice(db, stripe, config, invoice);
    if (owned && (!['paid', 'void'].includes(invoice.status ?? '') || (invoice.status === 'paid' && !invoiceIds.has(invoice.id)))) throw new Error('billing is already in progress');
  }
}

export async function startCheckout(db: any, stripe: Stripe, config: BillingConfig, userId: string, now = Date.now()) {
  if (config.mode === 'live') throw new Error('live purchases are not enabled');
  const before = await purchaseMembershipFor(db, userId);
  const prior = entitlement(before?.state ?? null, now, true);
  if (before?.deleting || prior.full || !prior.paymentsLeft) throw new Error('full access is already available');
  await verifiedPrice(stripe, config);
  const reserved = await rpcRow(db, 'reserve_billing_checkout', { p_user_id: userId });
  const attempt = reserved.checkout_attempt;
  if (!attempt || reserved.deleting) throw new Error('checkout unavailable');
  const access = entitlement(reserved.state, now, true);
  if (access.full || !access.paymentsLeft) throw new Error('full access is already available');
  let customer = reserved.stripe_customer_id;
  if (!customer) {
    const created = await stripe.customers.create({ metadata: { user_id: userId, firstpass_plan: PLAN_MARKER } }, { idempotencyKey: `firstpass-customer-${userId}-${attempt}` });
    if (created.livemode !== providerLive(config)) throw new Error('customer mode mismatch');
    customer = created.id;
    await rpcRow(db, 'link_billing_provider', { p_user_id: userId, p_customer_id: customer, p_attempt: attempt });
  }
  // A finished schedule can have a paid invoice whose webhook is delayed.
  // Refuse a new mandate until every provider payment has a durable ledger
  // identity; counting only local payments could otherwise exceed the cap.
  await assertNoPendingBilling(db, stripe, config, { ...reserved, stripe_customer_id: customer });
  // The ledger cycle exists before a schedule can emit its first invoice.
  const cycleId = access.cycleId ?? randomUUID();
  const changed = await changeMembership(db, userId, state => {
    const current = entitlement(state, now, true);
    if (current.full || !current.paymentsLeft) throw new Error('full access is already available');
    return current.cycleId ? state : beginCycle(state, { id: cycleId, startedAt: new Date(now).toISOString() });
  });
  const current = entitlement(changed.row.state, now, true);
  const metadata = { firstpass_plan: PLAN_MARKER, user_id: userId, cycle_id: current.cycleId!, checkout_attempt: attempt, payments_left: String(current.paymentsLeft) };
  const session = await stripe.checkout.sessions.create({
    integration_identifier: `firstpass-setup-${[...createHash('sha256').update(attempt).digest().subarray(0, 8)].map(byte => String.fromCharCode(97 + byte % 26)).join('')}`,
    mode: 'setup', currency: 'usd', allowed_payment_method_types: ['card'], customer,
    client_reference_id: userId, metadata, setup_intent_data: { metadata },
    expires_at: Math.floor(Date.parse(reserved.checkout_expires_at) / 1000),
    consent_collection: { terms_of_service: 'required' },
    custom_text: { submit: { message: `Authorize ${current.paymentsLeft} monthly payment${current.paymentsLeft === 1 ? '' : 's'} of $${PRICE_USD}. The first is charged after this setup completes. Stop future payments in your account. The fourth qualifying payment in this purchase buys two years from that payment. No automatic fifth payment.` } },
    success_url: `${config.origin}/dashboard?billing=processing`, cancel_url: `${config.origin}/pricing`,
  }, { idempotencyKey: `firstpass-checkout-${attempt}` });
  if (session.livemode !== providerLive(config) || !session.url) throw new Error('checkout unavailable');
  return { url: session.url };
}

function monthEnd(start: number, count: number): number {
  const date = new Date(start * 1000);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + count);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return date.getTime() / 1000;
}

function ownedFiniteSchedule(schedule: Stripe.SubscriptionSchedule, config: BillingConfig, row: any): string | null {
  const phase = schedule.phases[0];
  const subscription = objectId(schedule.subscription ?? schedule.released_subscription);
  if (schedule.livemode !== providerLive(config) || objectId(schedule.customer) !== row.stripe_customer_id ||
      !['active', 'not_started', 'canceled', 'completed'].includes(schedule.status) ||
      schedule.metadata?.user_id !== row.user_id || schedule.metadata?.cycle_id !== row.checkout_cycle_id ||
      schedule.metadata?.checkout_attempt !== row.checkout_attempt ||
      schedule.metadata?.payments_left !== String(row.checkout_payment_count) ||
      schedule.end_behavior !== 'cancel' || (!subscription && !['canceled', 'completed'].includes(schedule.status)) || schedule.phases.length !== 1 ||
      !phase || phase.items.length !== 1 || objectId(phase.items[0].price) !== config.priceId || phase.items[0].quantity !== 1 ||
      !Number.isSafeInteger(phase.start_date) || !Number.isSafeInteger(phase.end_date) || phase.end_date <= phase.start_date ||
      phase.end_date > monthEnd(phase.start_date, row.checkout_payment_count) ||
      phase.trial || phase.trial_end || (phase.discounts?.length ?? 0) || (phase.add_invoice_items?.length ?? 0)) {
    throw new Error('existing schedule does not match the authorized finite purchase');
  }
  return subscription;
}

async function resolveSetup(db: any, stripe: Stripe, config: BillingConfig, row: any, schedule: Stripe.SubscriptionSchedule) {
  const subscription = ownedFiniteSchedule(schedule, config, row);
  try {
    await rpcRow(db, 'resolve_billing_setup', { p_user_id: row.user_id, p_attempt: row.checkout_attempt,
      p_cycle_id: row.checkout_cycle_id, p_payments: row.checkout_payment_count,
      p_customer_id: row.stripe_customer_id, p_schedule_id: schedule.id, p_subscription_id: subscription, p_terminal: ['canceled', 'completed'].includes(schedule.status) });
  } catch (error) {
    // A lost acknowledgment can follow a successful commit. Never compensate
    // that committed schedule. Otherwise stop a known active schedule; retain
    // the durable pending marker until a later read confirms its outcome.
    const latest = await membershipFor(db, row.user_id).catch(() => null) as any;
    if (!latest || latest.checkout_attempt !== row.checkout_attempt || latest.checkout_setup_pending ||
        latest.stripe_schedule_id !== schedule.id || latest.stripe_subscription_id !== subscription) {
      if (['active', 'not_started'].includes(schedule.status)) {
        await stripe.subscriptionSchedules.cancel(schedule.id, { invoice_now: false, prorate: false });
      }
      throw error;
    }
  }
}

export async function recoverSetup(db: any, stripe: Stripe, config: BillingConfig, row: any): Promise<void> {
  if (!row.checkout_setup_pending) throw new Error('billing setup changed; retry');
  const matches = (await customerSchedules(stripe, row.stripe_customer_id))
    .filter(s => s.metadata?.checkout_attempt === row.checkout_attempt);
  if (matches.length !== 1) throw new Error('billing setup outcome is unresolved');
  await resolveSetup(db, stripe, config, row, matches[0]);
}

// A durable first claim precedes the remote mutation. An uncertain response
// can only recover the same schedule; it cannot silently authorize another.
export async function completeSetup(db: any, stripe: Stripe, config: BillingConfig, session: Stripe.Checkout.Session, now = Date.now()): Promise<string> {
  if (config.mode === 'live') throw new Error('live purchases are not enabled');
  const userId = session.metadata?.user_id;
  const cycleId = session.metadata?.cycle_id;
  const attempt = session.metadata?.checkout_attempt;
  const customer = objectId(session.customer);
  if (session.livemode !== providerLive(config) || session.mode !== 'setup' || session.status !== 'complete' ||
      session.consent?.terms_of_service !== 'accepted' || !userId || !cycleId || !attempt || !customer ||
      session.client_reference_id !== userId) throw new Error('invalid checkout completion');
  const initial = await membershipFor(db, userId) as any;
  if (!initial || initial.deleting || initial.checkout_attempt !== attempt || initial.stripe_customer_id !== customer) throw new Error('checkout customer or attempt mismatch');
  if (initial.checkout_setup_started_at && (initial.checkout_cycle_id !== cycleId || String(initial.checkout_payment_count) !== session.metadata?.payments_left)) throw new Error('checkout terms changed');
  if (initial.stripe_schedule_id && !initial.checkout_expires_at && !initial.checkout_setup_pending) return userId;
  if (initial.checkout_setup_pending) { await recoverSetup(db, stripe, config, initial); return userId; }
  const row = await rpcRow(db, 'begin_billing_setup', { p_user_id: userId, p_attempt: attempt });
  if (row.checkout_setup_pending) { await recoverSetup(db, stripe, config, row); return userId; }
  await verifiedPrice(stripe, config);
  await assertNoPendingBilling(db, stripe, config, row);
  const access = entitlement(row.state, now, true);
  if (access.full || access.cycleId !== cycleId || access.paymentsLeft < 1 ||
      String(access.paymentsLeft) !== session.metadata?.payments_left) throw new Error('checkout entitlement changed');
  const setupId = objectId(session.setup_intent);
  if (!setupId) throw new Error('missing setup intent');
  const setup = await stripe.setupIntents.retrieve(setupId);
  const paymentMethod = objectId(setup.payment_method);
  if (setup.livemode !== providerLive(config) || setup.status !== 'succeeded' || objectId(setup.customer) !== customer || !paymentMethod ||
      setup.metadata?.user_id !== userId || setup.metadata?.cycle_id !== cycleId || setup.metadata?.checkout_attempt !== attempt) throw new Error('invalid setup intent');
  const ready = await rpcRow(db, 'begin_billing_setup', { p_user_id: userId, p_attempt: attempt });
  const readyAccess = entitlement(ready.state, Date.now(), true);
  if (ready.deleting || readyAccess.full || readyAccess.cycleId !== cycleId || readyAccess.paymentsLeft !== access.paymentsLeft) throw new Error('checkout entitlement changed');
  await stripe.customers.update(customer, { invoice_settings: { default_payment_method: paymentMethod } }, { idempotencyKey: `firstpass-payment-method-${attempt}` });
  const claim = await rpcRow(db, 'claim_billing_setup', { p_user_id: userId, p_attempt: attempt,
    p_cycle_id: cycleId, p_payments: access.paymentsLeft, p_expected_version: ready.version });
  if (!claim.claimed) { await recoverSetup(db, stripe, config, claim.row); return userId; }
  const schedule = await stripe.subscriptionSchedules.create({
      customer, start_date: 'now', end_behavior: 'cancel', billing_mode: { type: 'flexible' },
      metadata: { firstpass_plan: PLAN_MARKER, user_id: userId, cycle_id: cycleId, checkout_attempt: attempt, payments_left: String(access.paymentsLeft) },
      default_settings: { collection_method: 'charge_automatically', billing_cycle_anchor: 'phase_start' },
      phases: [{ items: [{ price: config.priceId, quantity: 1 }],
        duration: { interval: 'month', interval_count: access.paymentsLeft },
        proration_behavior: 'none', metadata: { firstpass_plan: PLAN_MARKER, user_id: userId, cycle_id: cycleId, checkout_attempt: attempt },
      }],
  }, { idempotencyKey: `firstpass-schedule-${attempt}` });
  await resolveSetup(db, stripe, config, claim.row, schedule);
  return userId;
}

export async function openPortal(db: any, stripe: Stripe, config: BillingConfig, userId: string) {
  const row = await membershipFor(db, userId);
  if (!row?.stripe_customer_id || row.deleting || !config.portalConfigurationId) throw new Error('billing management unavailable');
  const portal = await stripe.billingPortal.configurations.retrieve(config.portalConfigurationId);
  const cancellationSafe = config.integration === 'managed_payments'
    ? portal.features.subscription_cancel.enabled === false
    : portal.features.subscription_cancel.enabled && portal.features.subscription_cancel.mode === 'immediately' && portal.features.subscription_cancel.proration_behavior === 'none';
  if (portal.livemode !== providerLive(config) || !portal.active || portal.is_default !== false || !cancellationSafe ||
      !portal.features.payment_method_update.enabled || !portal.features.invoice_history.enabled ||
      portal.features.subscription_update.enabled || portal.features.subscription_pause.enabled) throw new Error('unsafe portal configuration');
  const session = await stripe.billingPortal.sessions.create({ customer: row.stripe_customer_id,
    configuration: config.portalConfigurationId, return_url: `${config.origin}/dashboard` });
  // The SDK exposes retention on a specific cancellation flow, not every
  // Dashboard policy. A no-retention Dashboard check is still a launch gate.
  if (session.livemode !== providerLive(config) || session.flow?.subscription_cancel?.retention) throw new Error('unsafe portal session');
  return { url: session.url };
}
