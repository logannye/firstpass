// One-payment purchase of full access: one charge, then a fixed number of days.
//
// It is kept apart from the capped monthly purchase on purpose. There is no
// payment cap to enforce here, so nothing in this file writes a managed
// checkout column, reserves a monthly Checkout or asks the purchase-health
// gate for leave. A one-payment purchase therefore never creates a cap job,
// never reaches the recovery worker, and is not stopped by that gate being
// closed. test/database/one-payment.test.mjs and test/unit/one-payment.test.mjs
// hold each of those statements; docs/BILLING.md, "One-payment purchase", has
// the reasoning and deploy order.
//
// The one thing that does reach the gate is a failure: a payment Stripe
// reports as paid that a check here refuses is recorded as a billing alert
// (flagUnconfirmed), so the owner hears of money taken with nothing granted.
// A purchase that goes through records none.
//
// Access is granted from the buyer's own payment and nothing else: a verified
// Checkout Session, PaymentIntent and Charge, recorded once in the purchase
// row (settle_billing_one_payment fixes paid_at and access_until on the first
// call) and once in the ledger (a pass whose identity is the PaymentIntent).
import type Stripe from 'stripe';
import { applyPassDispute, applyPassPayment, applyPassRefund, entitlement, type PassInput } from './entitlement-core.ts';
import { changeMembership, membershipFor, monthlyPurchaseInProgress, purchaseMembershipFor } from './membership.ts';
import { objectId, rpcRow, type BillingConfig } from './stripe.ts';
import { assertNoPendingBilling } from './checkout.ts';
import { MANAGED_PAYMENTS_TAX_CODE } from './managed-invoice.ts';
import { allWithinLimit, PLAN_MARKER } from './ownership.ts';
import { onePaymentByAttempt, onePaymentByPaymentIntent, openOnePaymentAttempt, type OnePaymentPurchase } from './one-payment-store.ts';
import { ONE_PAYMENT_DAYS, ONE_PAYMENT_TERMS_VERSION, ONE_PAYMENT_USD } from './terms.ts';

// Marks a Checkout Session as a one-payment purchase. Deliberately not the
// `firstpass_plan` key: that one marks the capped monthly purchase, and
// everything that services one (stop, recovery, the cap monitor, invoice
// ownership) selects on it or on `checkout_attempt` / `cycle_id`, none of
// which a one-payment session carries.
export const ONE_PAYMENT_MARKER = 'firstpass-one-payment-step1';
// A Checkout page with less than this left is replaced, not handed back.
const REUSE_MARGIN_MS = 5 * 60 * 1000;
// Stripe needs at least 30 minutes of life on a new Checkout Session.
const CONTINUE_MARGIN_MS = 35 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const live = (config: BillingConfig): boolean => config.mode === 'live';
const empty = (values: unknown[] | null | undefined) => values == null || values.length === 0;
type Owner = { user_id: string; stripe_customer_id: string | null };
export type OnePaymentStart = { url: string } | { settled: true };
export type OnePaymentCheck = { settled: boolean; pending?: true };

// A check that compared what Stripe or the database holds with what the buyer
// agreed to, and found a difference. Unlike a network or database outage it
// will fail the same way on every retry, so when the page it refused is one
// Stripe reports as paid, the owner is told (flagUnconfirmed).
export class OnePaymentRefusal extends Error {}
export const UNCONFIRMED_ALERT = 'one_payment_unconfirmed';
const paidPage = (session: Stripe.Checkout.Session | null | undefined): session is Stripe.Checkout.Session =>
  session?.status === 'complete' && session.payment_status === 'paid';
// The database's own checks refusing (a raised exception, a constraint, bad
// data) are refusals too; an unreachable database is not.
const refusal = (error: unknown): boolean => error instanceof OnePaymentRefusal ||
  /^(P0|22|23)/.test(String((error as { code?: unknown } | null)?.code ?? ''));

// A payment taken and not confirmed is recorded once per Checkout page as a
// billing alert. Every unreviewed alert makes billing_purchase_health()
// unhealthy, which the outside monitor reads, and pauses new monthly
// purchases until the owner reviews it (docs/BILLING_INCIDENTS.md). The alert
// belongs to the account the page's customer is linked to; a page with no
// such account has nobody to record it against. Recording is best effort: it
// never replaces the error that caused it.
async function flagUnconfirmed(db: any, session: Stripe.Checkout.Session, error: unknown): Promise<void> {
  try {
    console.error('billing: a paid one-payment page was not confirmed', { session: session.id,
      reason: error instanceof OnePaymentRefusal ? error.message : 'database refusal' });
    const customer = objectId(session.customer);
    if (!customer) return;
    const owner = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
    if (owner.error || !owner.data?.user_id) return;
    await db.rpc('record_billing_alert', { p_event_id: `${UNCONFIRMED_ALERT}_${session.id}`, p_user_id: owner.data.user_id,
      p_kind: UNCONFIRMED_ALERT, p_object_id: session.id });
  } catch { /* The refusal itself is what the caller reports. */ }
}

export function isOnePaymentSession(session: { mode?: string | null; metadata?: Stripe.Metadata | null }): boolean {
  return session.mode === 'payment' && session.metadata?.firstpass_offer === ONE_PAYMENT_MARKER;
}

// The exact price a buyer agrees to: one-time, US dollars, tax included, on a
// product Managed Payments can sell. Confirming a payment already made does
// not need the price to still be on sale, only to be the same price.
export async function verifiedOnePaymentPrice(stripe: Stripe, config: BillingConfig, priceId: string, amountCents: number, requireActive = true): Promise<void> {
  const price = await stripe.prices.retrieve(priceId, { expand: ['product'] });
  const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
  if (price.id !== priceId || price.livemode !== live(config) || (requireActive && !price.active) ||
      price.currency !== 'usd' || price.unit_amount !== amountCents || price.type !== 'one_time' || price.recurring ||
      price.billing_scheme !== 'per_unit' || price.transform_quantity || price.tax_behavior !== 'inclusive' ||
      !product || product.deleted || (requireActive && !product.active) || product.livemode !== live(config) ||
      objectId(product.tax_code) !== MANAGED_PAYMENTS_TAX_CODE) {
    throw new OnePaymentRefusal('unexpected one-payment price');
  }
}

function sessionMetadata(userId: string, purchase: OnePaymentPurchase): Record<string, string> {
  return { firstpass_offer: ONE_PAYMENT_MARKER, user_id: userId, one_payment_attempt: purchase.attempt,
    one_payment_terms: purchase.terms_version, amount_cents: String(purchase.amount_cents), access_days: String(purchase.access_days) };
}

// Whose session this is and which attempt it belongs to. Every caller has
// already matched the purchase to this account. What was paid is checked
// separately, once the session is complete.
function assertSessionOwner(session: Stripe.Checkout.Session, config: BillingConfig, owner: Owner, purchase: OnePaymentPurchase): void {
  const m = session.metadata;
  if (session.livemode !== live(config) || session.mode !== 'payment' || session.managed_payments?.enabled !== true ||
      !owner.stripe_customer_id || objectId(session.customer) !== owner.stripe_customer_id ||
      session.client_reference_id !== owner.user_id ||
      m?.firstpass_offer !== ONE_PAYMENT_MARKER || m.user_id !== owner.user_id || m.one_payment_attempt !== purchase.attempt ||
      m.one_payment_terms !== purchase.terms_version || m.amount_cents !== String(purchase.amount_cents) ||
      m.access_days !== String(purchase.access_days) ||
      (purchase.session_id !== null && purchase.session_id !== session.id) || session.subscription || session.setup_intent) {
    throw new OnePaymentRefusal('one-payment session owner changed');
  }
}

function validPresentment(value: { presentment_amount: number; presentment_currency: string } | null | undefined): boolean {
  return value == null || (Number.isSafeInteger(value.presentment_amount) && value.presentment_amount > 0 && /^[a-z]{3}$/.test(value.presentment_currency));
}

// As strict as the monthly path is about an invoice: the buyer's own customer,
// US dollars, the full amount and nothing else (no discount, no shipping, no
// tax added on top), and exactly one unit of the exact price agreed to.
//
// Adaptive Pricing leaves these amounts in the integration currency; what a
// buyer saw in another currency is in presentment_details. Tax is inside the
// price, so the subtotal and the total are both the whole amount and the tax
// figure is a share of it. The caller has already required a complete session.
function verifyPaidSession(session: Stripe.Checkout.Session, purchase: OnePaymentPurchase): void {
  const amount = purchase.amount_cents, items = session.line_items, item = items?.data[0], totals = session.total_details;
  if (session.payment_status !== 'paid' || session.currency !== 'usd' ||
      session.amount_total !== amount || session.amount_subtotal !== amount ||
      !totals || totals.amount_discount !== 0 || (totals.amount_shipping ?? 0) !== 0 ||
      !Number.isSafeInteger(totals.amount_tax) || totals.amount_tax < 0 || totals.amount_tax > amount ||
      !empty(session.discounts) || session.shipping_cost != null ||
      !items || items.has_more || items.data.length !== 1 || !item ||
      item.price?.id !== purchase.price_id || item.quantity !== 1 || item.currency !== 'usd' ||
      item.amount_total !== amount || item.amount_subtotal !== amount || item.amount_discount !== 0 ||
      item.amount_tax !== totals.amount_tax || !validPresentment(session.presentment_details)) {
    throw new OnePaymentRefusal('session does not match the one-payment purchase');
  }
}

function verifyPayment(intent: Stripe.PaymentIntent, charge: Stripe.Charge, customer: string, amount: number, config: BillingConfig): void {
  if (intent.managed_payments?.enabled !== true || intent.livemode !== live(config) ||
      intent.currency !== 'usd' || intent.amount !== amount || intent.amount_received !== amount || intent.status !== 'succeeded' ||
      objectId(intent.customer) !== customer || objectId(intent.latest_charge) !== charge.id ||
      charge.livemode !== live(config) || !charge.paid || charge.currency !== 'usd' || charge.amount !== amount ||
      objectId(charge.customer) !== customer || objectId(charge.payment_intent) !== intent.id ||
      !validPresentment(intent.presentment_details) || !validPresentment(charge.presentment_details) ||
      (intent.presentment_details && charge.presentment_details &&
        (intent.presentment_details.presentment_amount !== charge.presentment_details.presentment_amount ||
         intent.presentment_details.presentment_currency !== charge.presentment_details.presentment_currency))) {
    throw new OnePaymentRefusal('payment does not match the one-payment purchase');
  }
}

// The span comes from the purchase row, which fixed it at the first
// confirmation. The same row always yields the same pass.
function passFor(purchase: OnePaymentPurchase, paymentIntentId: string): PassInput {
  const paidAt = Date.parse(purchase.paid_at ?? ''), expiresAt = Date.parse(purchase.access_until ?? '');
  if (!Number.isFinite(paidAt) || !Number.isFinite(expiresAt)) throw new OnePaymentRefusal('one-payment purchase is not settled');
  return { id: paymentIntentId, paidAt: new Date(paidAt).toISOString(), expiresAt: new Date(expiresAt).toISOString() };
}

// Records the outcome on the purchase row, then in the ledger, with the event
// that reported it. Both writes are idempotent by the payment's identity, and
// a refund or dispute outranks "paid" in both, whatever order events arrive.
async function recordOutcome(db: any, purchase: OnePaymentPurchase, sessionId: string, paymentIntentId: string, chargeId: string,
  outcome: 'paid' | 'refunded' | 'disputed', eventId: string | null): Promise<void> {
  const settled: OnePaymentPurchase = await rpcRow(db, 'settle_billing_one_payment', { p_attempt: purchase.attempt, p_session_id: sessionId,
    p_payment_intent_id: paymentIntentId, p_charge_id: chargeId, p_status: outcome });
  if (settled.user_id !== purchase.user_id || settled.payment_intent_id !== paymentIntentId) throw new OnePaymentRefusal('one-payment identity changed');
  if (!['paid', 'refunded', 'disputed'].includes(settled.status)) throw new OnePaymentRefusal('one-payment purchase is not settled');
  const pass = passFor(settled, paymentIntentId);
  const transition = settled.status === 'disputed' ? applyPassDispute : settled.status === 'refunded' ? applyPassRefund : applyPassPayment;
  await changeMembership(db, purchase.user_id, state => transition(state, pass), eventId);
}

// The account and attempt a Checkout Session belongs to, from the session as
// Stripe holds it now (never an event's copy). Null when it belongs to no
// current account: a deleted account is never recreated by a late event.
async function ownedAttempt(db: any, config: BillingConfig, session: Stripe.Checkout.Session, sessionId: string): Promise<{ member: Owner; purchase: OnePaymentPurchase } | null> {
  const userId = session.metadata?.user_id, attempt = session.metadata?.one_payment_attempt ?? '', customer = objectId(session.customer);
  if (session.id !== sessionId || session.livemode !== live(config) || !isOnePaymentSession(session) ||
      !userId || !UUID.test(attempt) || !customer) throw new OnePaymentRefusal('invalid one-payment session');
  const result = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
  if (result.error) throw result.error;
  const member = result.data;
  if (!member || member.deleting) return null;
  if (member.user_id !== userId) throw new OnePaymentRefusal('one-payment customer mismatch');
  const purchase = await onePaymentByAttempt(db, attempt);
  if (!purchase || purchase.user_id !== userId) throw new OnePaymentRefusal('one-payment attempt is unknown');
  assertSessionOwner(session, config, member, purchase);
  return { member, purchase };
}

// Confirms a completed one-payment Checkout Session and grants its access.
// Called for checkout.session.completed and async_payment_succeeded, and when
// a buyer returns to a page they have already paid on. It reads the session,
// payment and charge afresh, so a refund already visible at Stripe is recorded
// as a refund and never briefly grants. Returns the owner, or null when the
// session belongs to no current account (deleted accounts are never recreated).
export async function settleOnePaymentSession(db: any, stripe: Stripe, config: BillingConfig, sessionId: string, eventId: string | null = null): Promise<string | null> {
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['line_items'] });
  try { return await settleSession(db, stripe, config, session, sessionId, eventId); }
  catch (error) {
    if (paidPage(session) && refusal(error)) await flagUnconfirmed(db, session, error);
    throw error;
  }
}

async function settleSession(db: any, stripe: Stripe, config: BillingConfig, session: Stripe.Checkout.Session, sessionId: string, eventId: string | null): Promise<string | null> {
  const owned = await ownedAttempt(db, config, session, sessionId);
  if (!owned) return null;
  const userId = owned.member.user_id;
  let purchase = owned.purchase;
  if (session.status !== 'complete') throw new Error('one-payment checkout is not complete');
  // A delayed payment method: nothing is granted until the payment itself
  // succeeds, which arrives as checkout.session.async_payment_succeeded. The
  // attempt is marked as waiting, so no other purchase can be opened on top
  // of it once its hour has passed.
  if (session.payment_status === 'unpaid') {
    if (!purchase.session_id) purchase = await rpcRow(db, 'link_billing_one_payment_session', { p_user_id: userId, p_attempt: purchase.attempt, p_session_id: session.id }) as OnePaymentPurchase;
    await rpcRow(db, 'hold_billing_one_payment', { p_attempt: purchase.attempt, p_session_id: session.id });
    return userId;
  }
  // The webhook can arrive before the request that opened Checkout recorded its page.
  if (!purchase.session_id) purchase = await rpcRow(db, 'link_billing_one_payment_session', { p_user_id: userId, p_attempt: purchase.attempt, p_session_id: session.id }) as OnePaymentPurchase;
  verifyPaidSession(session, purchase);
  const intentId = objectId(session.payment_intent);
  if (!intentId) throw new OnePaymentRefusal('one-payment session has no payment');
  const intent = await stripe.paymentIntents.retrieve(intentId);
  const chargeId = objectId(intent.latest_charge);
  if (!chargeId) throw new OnePaymentRefusal('one-payment payment has no charge');
  const charge = await stripe.charges.retrieve(chargeId);
  verifyPayment(intent, charge, owned.member.stripe_customer_id as string, purchase.amount_cents, config);
  // The price the buyer agreed to, as recorded when they agreed. It may have
  // been taken off sale since; it may not have become a different price.
  await verifiedOnePaymentPrice(stripe, config, purchase.price_id, purchase.amount_cents, false);
  const outcome = charge.disputed ? 'disputed' : charge.amount_refunded >= charge.amount ? 'refunded' : 'paid';
  await recordOutcome(db, purchase, session.id, intent.id, charge.id, outcome, eventId);
  return userId;
}

// A full refund or a dispute ends the access that payment bought. Returns the
// owner when the charge is a one-payment purchase's, otherwise null and the
// caller carries on as before. A refund that arrives before the payment was
// ever confirmed finds no purchase here; the confirmation then reads the
// refunded charge and records a refund.
export async function reverseOnePaymentCharge(db: any, config: BillingConfig, charge: Stripe.Charge,
  outcome: 'refunded' | 'disputed', eventId: string): Promise<string | null> {
  const intentId = objectId(charge.payment_intent);
  if (!intentId) return null;
  const purchase = await onePaymentByPaymentIntent(db, intentId);
  if (!purchase) return null;
  const member = await membershipFor(db, purchase.user_id);
  if (!member || member.deleting) return null;
  if (charge.livemode !== live(config) || !member.stripe_customer_id || objectId(charge.customer) !== member.stripe_customer_id ||
      charge.currency !== 'usd' || charge.amount !== purchase.amount_cents || !purchase.session_id ||
      (purchase.charge_id !== null && purchase.charge_id !== charge.id) ||
      (outcome === 'refunded' && charge.amount_refunded < charge.amount)) {
    throw new Error('charge does not match the one-payment purchase');
  }
  await recordOutcome(db, purchase, purchase.session_id, intentId, charge.id, outcome, eventId);
  return purchase.user_id;
}

// A delayed payment that failed: the attempt is closed so the buyer can start
// again. A session that was paid after all is confirmed instead.
export async function failOnePaymentSession(db: any, stripe: Stripe, config: BillingConfig, sessionId: string, eventId: string): Promise<string | null> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status === 'paid') return settleOnePaymentSession(db, stripe, config, sessionId, eventId);
  const owned = await ownedAttempt(db, config, session, sessionId);
  if (!owned) return null;
  await rpcRow(db, 'close_billing_one_payment', { p_attempt: owned.purchase.attempt, p_status: 'failed' });
  await changeMembership(db, owned.member.user_id, state => state, eventId);
  return owned.member.user_id;
}

async function attemptSession(stripe: Stripe, customer: string | null, purchase: OnePaymentPurchase): Promise<Stripe.Checkout.Session | null> {
  if (purchase.session_id) return stripe.checkout.sessions.retrieve(purchase.session_id);
  // The Checkout response may have been lost before its session was recorded.
  if (!customer) return null;
  const matches = (await allWithinLimit(stripe.checkout.sessions.list({ customer, limit: 100 })))
    .filter(session => session.metadata?.one_payment_attempt === purchase.attempt);
  if (matches.length > 1) throw new Error('one-payment Checkout outcome is unresolved');
  return matches[0] ?? null;
}

// The attempt an account already has open. Returns where the buyer goes next,
// or null once that attempt is closed and a new one may be opened.
async function resolveOpenAttempt(db: any, stripe: Stripe, config: BillingConfig, member: Owner, purchase: OnePaymentPurchase, now: number): Promise<OnePaymentStart | 'continue' | null> {
  const current = purchase.terms_version === ONE_PAYMENT_TERMS_VERSION && purchase.price_id === config.onePaymentPriceId &&
    purchase.amount_cents === ONE_PAYMENT_USD * 100 && purchase.access_days === ONE_PAYMENT_DAYS;
  const left = Date.parse(purchase.expires_at) - now;
  let session = await attemptSession(stripe, member.stripe_customer_id, purchase);
  if (!session) {
    // No Checkout Session exists for it. With enough of its hour left the same
    // attempt is carried on (its idempotency keys return whatever an earlier,
    // interrupted request created); otherwise it is closed.
    if (current && left > CONTINUE_MARGIN_MS) return 'continue';
    await rpcRow(db, 'close_billing_one_payment', { p_attempt: purchase.attempt, p_status: 'expired' });
    return null;
  }
  assertSessionOwner(session, config, member, purchase);
  if (session.status === 'complete') {
    // Already paid for: confirm it now rather than open a second payment.
    if (session.payment_status !== 'paid') {
      await settleOnePaymentSession(db, stripe, config, session.id);
      throw new Error('billing is already in progress');
    }
    if (await settleOnePaymentSession(db, stripe, config, session.id) !== member.user_id) throw new Error('one-payment Checkout outcome is unresolved');
    return { settled: true };
  }
  if (session.status === 'open' && current && left > REUSE_MARGIN_MS && session.url) {
    if (!purchase.session_id) await rpcRow(db, 'link_billing_one_payment_session', { p_user_id: member.user_id, p_attempt: purchase.attempt, p_session_id: session.id });
    return { url: session.url };
  }
  // Out of date or nearly out of time: end that page before opening another,
  // so two pages can never both take a payment.
  if (session.status === 'open') session = await stripe.checkout.sessions.expire(session.id);
  if (session.status !== 'expired') throw new Error('one-payment Checkout outcome is unresolved');
  await rpcRow(db, 'close_billing_one_payment', { p_attempt: purchase.attempt, p_status: 'expired' });
  return null;
}

async function openCheckout(db: any, stripe: Stripe, config: BillingConfig, member: Owner, purchase: OnePaymentPurchase): Promise<{ url: string }> {
  const userId = member.user_id;
  let customer = member.stripe_customer_id;
  if (!customer) {
    const created = await stripe.customers.create({ metadata: { user_id: userId, firstpass_plan: PLAN_MARKER } },
      { idempotencyKey: `firstpass-customer-${userId}-${purchase.attempt}` });
    if (created.livemode !== live(config)) throw new Error('customer mode mismatch');
    customer = created.id;
    await rpcRow(db, 'link_billing_one_payment_customer', { p_user_id: userId, p_attempt: purchase.attempt, p_customer_id: customer });
  }
  // Only parameters Managed Payments accepts. Tax, currency conversion and
  // payment methods are Stripe's to decide as merchant of record.
  const session = await stripe.checkout.sessions.create({
    mode: 'payment', customer, managed_payments: { enabled: true },
    line_items: [{ price: purchase.price_id, quantity: 1 }], client_reference_id: userId,
    metadata: sessionMetadata(userId, purchase),
    expires_at: Math.floor(Date.parse(purchase.expires_at) / 1000),
    // The return URL grants nothing; only the signed, verified payment does.
    success_url: `${config.origin}/dashboard?billing=processing`, cancel_url: `${config.origin}/full-access`,
  }, { idempotencyKey: `firstpass-one-payment-${purchase.attempt}` });
  assertSessionOwner(session, config, { user_id: userId, stripe_customer_id: customer }, purchase);
  if (session.status !== 'open' || !session.url) throw new Error('one-payment checkout unavailable');
  await rpcRow(db, 'link_billing_one_payment_session', { p_user_id: userId, p_attempt: purchase.attempt, p_session_id: session.id });
  return { url: session.url };
}

// Opens Stripe Checkout for one payment, or hands back the page already open.
// Refused unless the server's switch offers it, the buyer agreed to the
// current wording, and no purchase of either kind is under way.
export async function startOnePayment(db: any, stripe: Stripe, config: BillingConfig, userId: string, now = Date.now(),
  consent?: { version: string }): Promise<OnePaymentStart> {
  const priceId = config.onePaymentPriceId;
  if (config.integration !== 'managed_payments' || config.onePaymentOffered !== true || !priceId ||
      (config.mode === 'live' && config.livePurchasesEnabled !== true)) throw new Error('one-payment purchases are not enabled');
  if (consent?.version !== ONE_PAYMENT_TERMS_VERSION) throw new Error('payment terms consent is required');
  // Refuses an account billing has not launched for, or one that already has
  // full access (by the database's clock).
  const before = await purchaseMembershipFor(db, userId);
  if (before.deleting) throw new Error('one-payment checkout is unavailable');
  const access = entitlement(before.state, now, true);
  // An account with a monthly purchase under way keeps that purchase.
  if (monthlyPurchaseInProgress(before, now, access)) throw new Error('billing is already in progress');
  await verifiedOnePaymentPrice(stripe, config, priceId, ONE_PAYMENT_USD * 100);
  const open = await openOnePaymentAttempt(db, userId);
  if (open) {
    const next = await resolveOpenAttempt(db, stripe, config, before, open, now);
    if (next === 'continue') return openCheckout(db, stripe, config, before, open);
    if (next) return next;
  }
  if (before.stripe_customer_id) {
    // The same provider check a monthly Checkout makes: no subscription,
    // schedule or unsettled invoice of this account's is still live.
    await assertNoPendingBilling(db, stripe, config, before);
    const pages = await allWithinLimit(stripe.checkout.sessions.list({ customer: before.stripe_customer_id, status: 'open', limit: 100 }));
    if (pages.length) throw new Error('billing is already in progress');
  }
  const reserved = await rpcRow(db, 'reserve_billing_one_payment', { p_user_id: userId, p_terms_version: consent.version,
    p_amount_cents: ONE_PAYMENT_USD * 100, p_access_days: ONE_PAYMENT_DAYS, p_price_id: priceId });
  // Another request opened an attempt first. It owns this purchase.
  if (reserved.created !== true || reserved.purchase?.user_id !== userId) throw new Error('billing is already in progress');
  return openCheckout(db, stripe, config, { user_id: userId, stripe_customer_id: reserved.membership?.stripe_customer_id ?? null }, reserved.purchase);
}

// Account deletion: no Checkout page of this account's may stay open to take
// a payment after the account is gone. The purchase rows go with the account.
// Asked before an account is marked for deletion, while a paid page can still
// be confirmed for it.
export async function onePaymentInFlight(db: any, stripe: Stripe, member: Owner): Promise<boolean> {
  const open = await openOnePaymentAttempt(db, member.user_id);
  if (!open || !member.stripe_customer_id) return false;
  return (await attemptSession(stripe, member.stripe_customer_id, open))?.status === 'complete';
}

export async function closeOnePaymentForDeletion(db: any, stripe: Stripe, member: Owner & { deleting?: boolean }): Promise<void> {
  if (!member.deleting) throw new Error('account deletion is not reserved');
  const open = await openOnePaymentAttempt(db, member.user_id);
  if (!open || !member.stripe_customer_id) return;
  // A page the buyer finished is a payment made or on its way. Deleting the
  // account now would leave that money taken with nothing granted and no
  // record, so the deletion stops here until the payment is confirmed (a
  // paid one is confirmed by checking the payment status), refunded or has
  // failed. Stripe is asked, because the event may not have arrived.
  const page = await attemptSession(stripe, member.stripe_customer_id, open);
  if (page?.status === 'complete') throw new Error('a one-payment payment is still being confirmed');
  // Ending a page can only stop a payment, so every one-payment page of this
  // customer's goes. A monthly page is the monthly stop's to end.
  for (const session of await allWithinLimit(stripe.checkout.sessions.list({ customer: member.stripe_customer_id, status: 'open', limit: 100 }))) {
    if (isOnePaymentSession(session)) await stripe.checkout.sessions.expire(session.id);
  }
}

// "Check payment status" on the dashboard. Asks Stripe about the page this
// account's open attempt became and acts on the answer: a paid page is
// confirmed now, with every check a webhook delivery makes, so a buyer whose
// event is late or lost never has to press a purchase button again. A page
// whose payment has not settled is marked as waiting. A page that ran out is
// closed, so the account stops being asked about it. Nothing here opens a
// page or takes a payment, and it works whether or not the offer is still on.
export async function checkOnePayment(db: any, stripe: Stripe, config: BillingConfig, userId: string): Promise<OnePaymentCheck> {
  const member = await membershipFor(db, userId);
  if (!member || member.deleting) return { settled: false };
  const open = await openOnePaymentAttempt(db, userId);
  if (!open) return { settled: false };
  const session = await attemptSession(stripe, member.stripe_customer_id, open);
  if (!session) return { settled: false };
  // A finished page is checked in full by the confirmation itself, which
  // also tells the owner if a paid one is refused.
  if (session.status === 'complete') {
    if (await settleOnePaymentSession(db, stripe, config, session.id) !== userId) throw new Error('one-payment Checkout outcome is unresolved');
    return session.payment_status === 'paid' ? { settled: true } : { settled: false, pending: true };
  }
  assertSessionOwner(session, config, member, open);
  if (session.status === 'expired') await rpcRow(db, 'close_billing_one_payment', { p_attempt: open.attempt, p_status: 'expired' });
  return { settled: false };
}
