// Managed Checkout creates an initially renewing subscription. The subsequent
// cap update is not atomic with the first charge. New live purchases require
// a separate default-off release switch and healthy independent cap recovery.
import type Stripe from 'stripe';
import { createHash, randomUUID } from 'node:crypto';
import { beginCycle, entitlement } from './entitlement-core.ts';
import { membershipFor, changeMembership, purchaseMembershipFor } from './membership.ts';
import { objectId, rpcRow, verifiedPrice, type BillingConfig } from './stripe.ts';
import { assertNoPendingBilling } from './checkout.ts';
import { PAYMENT_MANDATE_VERSION, supportedPaymentMandate } from './terms.ts';
import { allWithinLimit, PLAN_MARKER } from './ownership.ts';

const INTEGRATION = 'managed_payments';
const terminal = (sub: Stripe.Subscription) => ['canceled', 'incomplete_expired'].includes(sub.status);
function monthEnd(start: number, count: number): number {
  const date = new Date(start * 1000), day = date.getUTCDate();
  date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + count);
  date.setUTCDate(Math.min(day, new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()));
  return date.getTime() / 1000;
}
async function managedPrice(stripe: Stripe, config: BillingConfig, requireActive = true) {
  await verifiedPrice(stripe, config, requireActive);
  const price = await stripe.prices.retrieve(config.priceId, { expand: ['product'] });
  const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
  if (price.tax_behavior !== 'inclusive' || !product || product.deleted || (requireActive && !product.active) || objectId(price.product) !== product.id ||
      product.livemode !== (config.mode === 'live') || objectId(product.tax_code) !== 'txcd_20060058') throw new Error('Managed Payments product is not configured');
}

// The original anchor, never webhook receipt time or a later period start,
// defines the finite term. Unsupported billing changes fail closed.
export function subscriptionTerms(sub: Stripe.Subscription, config: BillingConfig, row: any) {
  const metadata = sub.metadata, terms = row.checkout_managed_terms;
  const item = sub.items.data[0], price = item?.price;
  const payments = terms?.payments;
  if (row.checkout_flow !== 'managed' || !terms || !Number.isInteger(payments) || payments < 1 || payments > 4 ||
      sub.livemode !== (config.mode === 'live') || !sub.managed_payments?.enabled ||
      objectId(sub.customer) !== row.stripe_customer_id || metadata.firstpass_integration !== INTEGRATION ||
      metadata.firstpass_plan !== PLAN_MARKER || metadata.user_id !== row.user_id || metadata.cycle_id !== terms.cycleId ||
      metadata.checkout_attempt !== row.checkout_attempt || metadata.payments_left !== String(payments) ||
      !supportedPaymentMandate(row.checkout_consent_version) || metadata.mandate_version !== row.checkout_consent_version || !Number.isFinite(Date.parse(row.checkout_consented_at)) ||
      !row.state.cycles.some((cycle: { id: string }) => cycle.id === terms.cycleId) ||
      sub.items.has_more || sub.items.data.length !== 1 || item.quantity !== 1 || price.id !== config.priceId ||
      price.currency !== 'usd' || price.unit_amount !== 1500 || price.tax_behavior !== 'inclusive' ||
      price.recurring?.interval !== 'month' || price.recurring.interval_count !== 1 || price.recurring.usage_type !== 'licensed' ||
      sub.currency !== 'usd' || sub.collection_method !== 'charge_automatically' || sub.billing_mode?.type !== 'flexible' ||
      sub.trial_start || sub.trial_end || sub.schedule || sub.discounts.length ||
      !Number.isSafeInteger(sub.billing_cycle_anchor) || sub.billing_cycle_anchor !== sub.created ||
      !Number.isSafeInteger(item.current_period_start) || !Number.isSafeInteger(item.current_period_end) ||
      item.current_period_start < sub.billing_cycle_anchor || item.current_period_end <= item.current_period_start) {
    throw new Error('Managed Payments subscription does not match its mandate');
  }
  const cancelAt = monthEnd(sub.billing_cycle_anchor, payments);
  return { cancelAt, payments, cycleId: terms.cycleId as string, attempt: row.checkout_attempt as string };
}

// Pending is checked by fulfillment separately: completion uses this same
// provider proof immediately before atomically resolving the pending claim.
export function verifyManagedSubscription(sub: Stripe.Subscription, config: BillingConfig, row: any) {
  const terms = subscriptionTerms(sub, config, row);
  if (inspectManagedCap(sub, config, row)) throw new Error('managed finite cap is not verified');
  return terms;
}

// A customer may stop sooner, but an established purchase can never acquire a
// later bound. This pure check is also used by read-only reconciliation.
export function inspectManagedCap(sub: Stripe.Subscription, config: BillingConfig, proof: any): boolean {
  const terms = subscriptionTerms(sub, config, proof);
  if (sub.id !== proof.stripe_subscription_id || Date.parse(proof.checkout_cancel_at) / 1000 !== terms.cancelAt) {
    throw new Error('managed finite mandate does not match its subscription');
  }
  return !terminal(sub) && (!Number.isSafeInteger(sub.cancel_at) || (sub.cancel_at ?? 0) <= 0 ||
    (sub.cancel_at ?? 0) > terms.cancelAt || sub.items.data[0].current_period_end > terms.cancelAt);
}

export async function managedMandateFor(db: any, member: any, subscriptionId: string): Promise<any | null> {
  const { data, error } = await db.from('billing_managed_mandates').select('*').eq('subscription_id', subscriptionId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (data.user_id !== member.user_id) throw new Error('managed mandate owner changed');
  return { ...member, stripe_subscription_id: subscriptionId, checkout_flow: 'managed',
    checkout_attempt: data.checkout_attempt, checkout_managed_terms: { cycleId: data.cycle_id, payments: data.payments },
    checkout_cancel_at: data.cancel_at, checkout_consent_version: data.consent_version, checkout_consented_at: data.consented_at, checkout_setup_pending: !data.resolved };
}

// The initial cap update has an idempotency key whose cached success must never
// be reused to repair later tampering. Stop the exact, durably owned purchase
// instead; uncertain cancellation remains retryable and access is unchanged.
export async function enforceManagedCap(db: any, stripe: Stripe, config: BillingConfig, member: any, subscriptionId: string,
  onViolation?: () => Promise<void>, beforeMutation?: () => Promise<void>): Promise<{ subscription: Stripe.Subscription; canceledForCapViolation: boolean }> {
  let subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const proof = await managedMandateFor(db, member, subscriptionId);
  if (!proof || proof.checkout_setup_pending) return { subscription, canceledForCapViolation: false };
  if (!inspectManagedCap(subscription, config, proof)) return { subscription, canceledForCapViolation: false };
  // Try to preserve the alert first, but an observability outage must never
  // leave an unbounded subscription charging. Fail the delivery after stopping
  // so the caller can retry recording the evidence.
  let alertFailed = false, alertError: unknown;
  try { await onViolation?.(); } catch (error) { alertFailed = true; alertError = error; }
  await beforeMutation?.();
  try { await stripe.subscriptions.cancel(subscriptionId, { invoice_now: false, prorate: false }); }
  catch { /* A fresh read distinguishes a lost response from an unresolved stop. */ }
  subscription = await stripe.subscriptions.retrieve(subscriptionId);
  inspectManagedCap(subscription, config, proof);
  if (!terminal(subscription)) throw new Error('managed cap violation cancellation is unresolved');
  if (alertFailed) throw alertError;
  return { subscription, canceledForCapViolation: true };
}

async function resolveCap(db: any, stripe: Stripe, config: BillingConfig, row: any, now: number, beforeMutation?: () => Promise<void>): Promise<void> {
  const subId = row.stripe_subscription_id;
  let sub = await stripe.subscriptions.retrieve(subId);
  const terms = subscriptionTerms(sub, config, row);
  if (!terminal(sub) && (row.billing_stopping || !Number.isSafeInteger(sub.cancel_at) || (sub.cancel_at ?? 0) <= 0 ||
      (sub.cancel_at ?? 0) > terms.cancelAt || terms.cancelAt <= Math.floor(now / 1000))) {
    await beforeMutation?.();
    try {
      if (row.billing_stopping || terms.cancelAt <= Math.floor(now / 1000)) await stripe.subscriptions.cancel(sub.id, { invoice_now: false, prorate: false });
      else await stripe.subscriptions.update(sub.id, { cancel_at: terms.cancelAt, proration_behavior: 'none' },
        { idempotencyKey: `firstpass-managed-cap-${terms.attempt}` });
    } catch { /* A lost response is resolved by a fresh provider read below. */ }
  }
  try {
    sub = await stripe.subscriptions.retrieve(subId);
    verifyManagedSubscription(sub, config, row);
  } catch (error) {
    // No unverified cap is fulfilled. Stop the known owned subscription when
    // possible; an uncertain cancellation retains its durable pending barrier.
    await beforeMutation?.();
    await stripe.subscriptions.cancel(subId, { invoice_now: false, prorate: false });
    const canceled = await stripe.subscriptions.retrieve(subId);
    verifyManagedSubscription(canceled, config, row);
    if (!terminal(canceled)) throw new Error('managed cancellation is unresolved');
    await beforeMutation?.();
    await rpcRow(db, 'resolve_billing_managed_cap', { p_user_id: row.user_id, p_attempt: row.checkout_attempt,
      p_subscription_id: subId, p_cancel_at: row.checkout_cancel_at, p_terminal: true });
    throw error;
  }
  await beforeMutation?.();
  await rpcRow(db, 'resolve_billing_managed_cap', { p_user_id: row.user_id, p_attempt: row.checkout_attempt,
    p_subscription_id: subId, p_cancel_at: row.checkout_cancel_at, p_terminal: terminal(sub) });
}

async function bindManagedSession(db: any, stripe: Stripe, config: BillingConfig, session: Stripe.Checkout.Session, now: number, beforeMutation?: () => Promise<void>): Promise<string> {
  const userId = session.metadata?.user_id, customer = objectId(session.customer), subId = objectId(session.subscription);
  if (session.mode !== 'subscription' || session.status !== 'complete' || session.livemode !== (config.mode === 'live') || !session.managed_payments?.enabled ||
      !userId || session.client_reference_id !== userId || !customer || !subId) throw new Error('invalid Managed Payments completion');
  const row = await membershipFor(db, userId) as any;
  if (!row || row.deleting || row.stripe_customer_id !== customer || row.checkout_attempt !== session.metadata?.checkout_attempt ||
      !supportedPaymentMandate(row.checkout_consent_version) || session.metadata?.mandate_version !== row.checkout_consent_version || !Number.isFinite(Date.parse(row.checkout_consented_at)) ||
      row.checkout_managed_terms?.cycleId !== session.metadata?.cycle_id || String(row.checkout_managed_terms?.payments) !== session.metadata?.payments_left) throw new Error('managed checkout identity changed');
  await beforeMutation?.();
  await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: userId, p_attempt: row.checkout_attempt, p_session_id: session.id });
  const sub = await stripe.subscriptions.retrieve(subId);
  const terms = subscriptionTerms(sub, config, row);
  // Archiving stops new sales, not an already authorized subscription. Keep
  // validating its exact price, mode and tax contract before bounding it, but
  // do not strand protective completion because the current catalog is closed.
  await managedPrice(stripe, config, false);
  await beforeMutation?.();
  const claimed = await rpcRow(db, 'claim_billing_managed_cap', { p_user_id: userId, p_attempt: terms.attempt,
    p_subscription_id: subId, p_cycle_id: terms.cycleId, p_payments: terms.payments, p_cancel_at: new Date(terms.cancelAt * 1000).toISOString() });
  await resolveCap(db, stripe, config, claimed, now, beforeMutation);
  return userId;
}

export async function completeManagedCheckout(db: any, stripe: Stripe, config: BillingConfig, session: Stripe.Checkout.Session, now = Date.now(), beforeMutation?: () => Promise<void>, allowLiveServicing = false): Promise<string> {
  // Signed, account-bound webhooks and the separately configured recovery
  // runtime can service an existing live purchase even when new offers stop.
  // No Checkout/customer/subscription is created here.
  if (config.mode === 'live' && !allowLiveServicing) throw new Error('live Managed Payments purchases are not enabled');
  return bindManagedSession(db, stripe, config, session, now, beforeMutation);
}

// Stop must settle even an uncertain Checkout-create response: unlike setup
// mode, a Managed Checkout can charge before its completion webhook arrives.
export async function settleManagedCheckoutForStop(db: any, stripe: Stripe, config: BillingConfig, row: any, now = Date.now()): Promise<any> {
  if (row.checkout_flow !== 'managed' || !row.checkout_managed_terms || row.checkout_setup_started_at) return row;
  const matches = (await allWithinLimit(stripe.checkout.sessions.list({ customer: row.stripe_customer_id, limit: 100 })))
    .filter(session => session.metadata?.checkout_attempt === row.checkout_attempt);
  if (matches.length !== 1) throw new Error('managed Checkout outcome is unresolved');
  let session = matches[0];
  if (session.livemode !== (config.mode === 'live') || objectId(session.customer) !== row.stripe_customer_id ||
      session.metadata?.user_id !== row.user_id || session.metadata?.cycle_id !== row.checkout_managed_terms.cycleId) throw new Error('managed session owner changed');
  if (session.status === 'open') session = await stripe.checkout.sessions.expire(session.id);
  await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: row.user_id, p_attempt: row.checkout_attempt, p_session_id: session.id });
  if (session.status === 'complete') await bindManagedSession(db, stripe, config, session, now);
  else if (session.status !== 'expired') throw new Error('managed Checkout outcome is unresolved');
  return membershipFor(db, row.user_id);
}

export async function recoverManagedCheckout(db: any, stripe: Stripe, config: BillingConfig, row: any, now = Date.now(), beforeMutation?: () => Promise<void>): Promise<void> {
  if (!row.checkout_setup_pending || row.checkout_flow !== 'managed' || !row.stripe_subscription_id) throw new Error('managed cap is not pending');
  await resolveCap(db, stripe, config, row, now, beforeMutation);
}

export async function startManagedCheckout(db: any, stripe: Stripe, config: BillingConfig, userId: string, now = Date.now(), consent?: { version: string; payments: number }) {
  if (config.integration !== 'managed_payments' || (config.mode === 'live' && config.livePurchasesEnabled !== true)) throw new Error('live Managed Payments purchases are not enabled');
  if (!consent || consent.version !== PAYMENT_MANDATE_VERSION || !Number.isInteger(consent.payments) || consent.payments < 1 || consent.payments > 4) throw new Error('payment terms consent is required');
  let before = await purchaseMembershipFor(db, userId) as any;
  const access = entitlement(before?.state ?? null, now, true);
  if (consent.payments !== access.paymentsLeft) throw new Error('payment terms changed; review them again');
  if (before?.deleting || before?.billing_stopping || access.full || !access.paymentsLeft) throw new Error('managed checkout is unavailable');
  await managedPrice(stripe, config);
  if (before?.checkout_flow === 'managed' && before.checkout_consent_version === PAYMENT_MANDATE_VERSION && before.checkout_session_pending && Date.parse(before.checkout_expires_at) > now) {
    const sessions = (await allWithinLimit(stripe.checkout.sessions.list({ customer: before.stripe_customer_id, limit: 100 })))
      .filter(session => session.metadata?.checkout_attempt === before.checkout_attempt);
    if (sessions.length !== 1) throw new Error('managed Checkout outcome is unresolved');
    const existing = sessions[0];
    assertSessionOwner(existing, config, before);
    if (existing.status === 'complete') { await completeManagedCheckout(db, stripe, config, existing, now, undefined, true); throw new Error('billing is already in progress'); }
    if (existing.status !== 'open' || !existing.url) throw new Error('managed Checkout outcome is unresolved');
    await rpcRow(db, 'assert_billing_purchase_health', {});
    await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: userId, p_attempt: before.checkout_attempt, p_session_id: existing.id });
    return { url: existing.url };
  }
  // Local expiry or a revised consent form is not proof that an asynchronous
  // subscription was never created. Settle the exact prior provider session
  // before replacing its identity; never relabel an existing v1 mandate as v2.
  if (before?.checkout_flow === 'managed' && before.checkout_managed_terms && !before.checkout_setup_started_at &&
      (before.checkout_consent_version !== PAYMENT_MANDATE_VERSION || !(Date.parse(before.checkout_expires_at) > now))) {
    const sessions = (await allWithinLimit(stripe.checkout.sessions.list({ customer: before.stripe_customer_id, limit: 100 })))
      .filter(session => session.metadata?.checkout_attempt === before.checkout_attempt);
    if (sessions.length !== 1) throw new Error('managed Checkout outcome is unresolved');
    let session = sessions[0];
    assertSessionOwner(session, config, before);
    if (session.status === 'complete') { await completeManagedCheckout(db, stripe, config, session, now, undefined, true); throw new Error('billing is already in progress'); }
    if (session.status === 'open') session = await stripe.checkout.sessions.expire(session.id);
    assertSessionOwner(session, config, before);
    if (session.status !== 'expired' || session.id !== sessions[0].id) throw new Error('managed Checkout outcome is unresolved');
    await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: userId, p_attempt: before.checkout_attempt, p_session_id: session.id });
    before = await rpcRow(db, 'abandon_billing_managed_checkout', { p_user_id: userId, p_attempt: before.checkout_attempt });
  }
  if (before?.stripe_customer_id) await assertNoPendingBilling(db, stripe, config, before);
  const reserved = await rpcRow(db, 'reserve_billing_checkout', { p_user_id: userId });
  let customer = reserved.stripe_customer_id;
  if (!customer) {
    const created = await stripe.customers.create({ metadata: { user_id: userId, firstpass_plan: PLAN_MARKER } }, { idempotencyKey: `firstpass-customer-${userId}-${reserved.checkout_attempt}` });
    if (created.livemode !== (config.mode === 'live')) throw new Error('customer mode mismatch');
    customer = created.id;
    await rpcRow(db, 'link_billing_provider', { p_user_id: userId, p_attempt: reserved.checkout_attempt, p_customer_id: customer });
  }
  const changed = await changeMembership(db, userId, state => {
    const current = entitlement(state, now, true);
    if (current.full || !current.paymentsLeft) throw new Error('full access is already available');
    return current.cycleId ? state : beginCycle(state, { id: randomUUID(), startedAt: new Date(now).toISOString() });
  });
  const current = entitlement(changed.row.state, now, true);
  if (current.paymentsLeft !== consent.payments) throw new Error('payment terms changed; review them again');
  const prepared = await rpcRow(db, 'prepare_billing_managed_checkout', { p_user_id: userId, p_attempt: reserved.checkout_attempt,
    p_cycle_id: current.cycleId, p_payments: current.paymentsLeft, p_expected_version: changed.row.version, p_consent_version: consent.version });
  const attempt = prepared.checkout_attempt;
  const metadata = { firstpass_plan: PLAN_MARKER, firstpass_integration: INTEGRATION, user_id: userId,
    mandate_version: prepared.checkout_consent_version, cycle_id: prepared.checkout_managed_terms.cycleId, checkout_attempt: attempt, payments_left: String(prepared.checkout_managed_terms.payments) };
  const suffix = [...createHash('sha256').update(attempt).digest().subarray(0, 8)].map(byte => String.fromCharCode(97 + byte % 26)).join('');
  await rpcRow(db, 'assert_billing_purchase_health', { p_attempt: attempt, p_user_id: userId });
  const session = await stripe.checkout.sessions.create({ mode: 'subscription', customer, managed_payments: { enabled: true },
    line_items: [{ price: config.priceId, quantity: 1 }], client_reference_id: userId, metadata,
    subscription_data: { metadata, billing_mode: { type: 'flexible' } }, integration_identifier: `firstpass-managed-${suffix}`,
    expires_at: Math.floor(Date.parse(prepared.checkout_expires_at) / 1000),
    // Stepping back from Stripe returns to the purchase screen, where the
    // same open page is one press away, not to the public plans page.
    success_url: `${config.origin}/dashboard?billing=processing`, cancel_url: `${config.origin}/full-access`,
  }, { idempotencyKey: `firstpass-managed-checkout-${attempt}` });
  assertSessionOwner(session, config, prepared);
  if (!session.url) throw new Error('managed checkout unavailable');
  await rpcRow(db, 'link_billing_managed_checkout', { p_user_id: userId, p_attempt: attempt, p_session_id: session.id });
  return { url: session.url };
}

function assertSessionOwner(session: Stripe.Checkout.Session, config: BillingConfig, row: any): void {
  if (session.mode !== 'subscription' || session.managed_payments?.enabled !== true ||
      session.livemode !== (config.mode === 'live') || objectId(session.customer) !== row.stripe_customer_id ||
      session.client_reference_id !== row.user_id || session.metadata?.user_id !== row.user_id ||
      session.metadata?.checkout_attempt !== row.checkout_attempt ||
      session.metadata?.cycle_id !== row.checkout_managed_terms?.cycleId ||
      session.metadata?.firstpass_plan !== PLAN_MARKER || session.metadata?.firstpass_integration !== INTEGRATION ||
      !supportedPaymentMandate(row.checkout_consent_version) || !Number.isFinite(Date.parse(row.checkout_consented_at)) ||
      session.metadata?.mandate_version !== row.checkout_consent_version ||
      session.metadata?.payments_left !== String(row.checkout_managed_terms?.payments)) throw new Error('managed session owner changed');
}
