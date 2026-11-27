// Renewing plans: full access paid for by the month or by the year, charged
// again each period until the buyer cancels.
//
// Like the one-payment purchase, this is kept apart from the capped monthly
// purchase on purpose. There is no payment cap to enforce here, so nothing in
// this file writes a managed checkout column, reserves a capped Checkout or
// asks the purchase-health gate for leave. A renewing plan therefore never
// creates a cap job and never reaches the recovery worker. Its Stripe objects
// carry their own marker and their own metadata keys, none of which the
// capped code looks for (lib/billing/ownership.ts), so that code reads a
// renewing subscription or invoice as not its own and leaves it alone.
// test/unit/renewing.test.mjs and test/database/renewing.test.mjs hold each of
// those statements; docs/BILLING.md, "Renewing plans", has the reasoning and
// the deploy order.
//
// Access is granted from the buyer's own payments and nothing else. Each paid
// invoice, verified with its payment and charge, is recorded once in the
// ledger as a pass whose identity is that invoice and whose span is the period
// it paid for. The subscription's status at Stripe is recorded for the
// dashboard and never grants anything.
//
// The one thing that reaches the purchase-health gate is a failure: a first
// payment Stripe reports as paid that a check here refuses is recorded as a
// billing alert (flagUnconfirmed), so the owner hears of money taken with
// nothing granted.
import type Stripe from 'stripe';
import { applyPassDispute, applyPassPayment, applyPassRefund, entitlement, type PassInput } from './entitlement-core.ts';
import { changeMembership, membershipFor, monthlyPurchaseInProgress, purchaseMembershipFor } from './membership.ts';
import { objectId, rpcRow, type BillingConfig } from './stripe.ts';
import { assertNoPendingBilling } from './checkout.ts';
import { MANAGED_PAYMENTS_TAX_CODE, verifyManagedInvoiceAmounts, verifyManagedPayment } from './managed-invoice.ts';
import { allWithinLimit, PLAN_MARKER } from './ownership.ts';
import { activeRenewing, openRenewingAttempt, renewingByAttempt, renewingBySubscription, type RenewingSubscription } from './renewing-store.ts';
import { RENEWAL_GRACE_MS, RENEWING_PLANS, RENEWING_TERMS_VERSION, renewingPlan, type RenewingPlan } from './terms.ts';

// Marks a Checkout Session and the subscription it creates as a renewing
// plan. Deliberately not the `firstpass_plan` key, and the account is under
// `renewing_user`, not `user_id`: the capped purchase is found by those two
// keys, and a renewing subscription must never be mistaken for one.
export const RENEWING_MARKER = 'firstpass-renewing-step1';
// A Checkout page with less than this left is replaced, not handed back.
const REUSE_MARGIN_MS = 5 * 60 * 1000;
// Stripe needs at least 30 minutes of life on a new Checkout Session.
const CONTINUE_MARGIN_MS = 35 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const live = (config: BillingConfig): boolean => config.mode === 'live';
const iso = (seconds: number): string => new Date(seconds * 1000).toISOString();
const over = (sub: Stripe.Subscription): boolean => ['canceled', 'incomplete_expired'].includes(sub.status);
type Owner = { user_id: string; stripe_customer_id: string | null };
export type RenewingStart = { url: string } | { settled: true };
export type RenewingCheck = { settled: boolean; pending?: true };

// A check that compared what Stripe or the database holds with what the buyer
// agreed to, and found a difference. Unlike a network or database outage it
// will fail the same way on every retry.
export class RenewingRefusal extends Error {}
export const RENEWING_UNCONFIRMED_ALERT = 'renewing_unconfirmed';
const paidPage = (session: Stripe.Checkout.Session | null | undefined): session is Stripe.Checkout.Session =>
  session?.status === 'complete' && session.payment_status === 'paid';
// The database's own checks refusing (a raised exception, a constraint, bad
// data) are refusals too; an unreachable database is not.
const refusal = (error: unknown): boolean => error instanceof RenewingRefusal ||
  /^(P0|22|23)/.test(String((error as { code?: unknown } | null)?.code ?? ''));

// A first payment taken and not confirmed is recorded once per Checkout page
// as a billing alert, which the outside monitor reads through
// billing_purchase_health() until the owner reviews it
// (docs/BILLING_INCIDENTS.md). Recording is best effort: it never replaces
// the error that caused it.
async function flagUnconfirmed(db: any, session: Stripe.Checkout.Session, error: unknown): Promise<void> {
  try {
    console.error('billing: a paid renewing page was not confirmed', { session: session.id,
      reason: error instanceof RenewingRefusal ? error.message : 'database refusal' });
    const customer = objectId(session.customer);
    if (!customer) return;
    const owner = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
    if (owner.error || !owner.data?.user_id) return;
    await db.rpc('record_billing_alert', { p_event_id: `${RENEWING_UNCONFIRMED_ALERT}_${session.id}`, p_user_id: owner.data.user_id,
      p_kind: RENEWING_UNCONFIRMED_ALERT, p_object_id: session.id });
  } catch { /* The refusal itself is what the caller reports. */ }
}

export function isRenewingMetadata(metadata: Stripe.Metadata | null | undefined): boolean {
  return metadata?.firstpass_offer === RENEWING_MARKER;
}

export function isRenewingSession(session: { mode?: string | null; metadata?: Stripe.Metadata | null }): boolean {
  return session.mode === 'subscription' && isRenewingMetadata(session.metadata);
}

// The exact price a buyer agrees to: US dollars, tax included, charged once
// each month or each year, on a product Managed Payments can sell. Confirming
// a payment already made does not need the price to still be on sale, only to
// be the same price.
export async function verifiedRenewingPrice(stripe: Stripe, config: BillingConfig, priceId: string, plan: RenewingPlan,
  amountCents: number, requireActive = true): Promise<Stripe.Price> {
  const price = await stripe.prices.retrieve(priceId, { expand: ['product'] });
  const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
  if (price.id !== priceId || price.livemode !== live(config) || (requireActive && !price.active) ||
      price.currency !== 'usd' || price.unit_amount !== amountCents || price.type !== 'recurring' ||
      price.recurring?.interval !== RENEWING_PLANS[plan].interval || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== 'licensed' || price.recurring.trial_period_days ||
      price.billing_scheme !== 'per_unit' || price.transform_quantity || price.tax_behavior !== 'inclusive' ||
      !product || product.deleted || (requireActive && !product.active) || product.livemode !== live(config) ||
      objectId(product.tax_code) !== MANAGED_PAYMENTS_TAX_CODE) {
    throw new RenewingRefusal('unexpected renewing price');
  }
  return { ...price, product };
}

function purchaseMetadata(userId: string, row: RenewingSubscription): Record<string, string> {
  return { firstpass_offer: RENEWING_MARKER, renewing_user: userId, renewing_attempt: row.attempt,
    renewing_terms: row.terms_version, renewing_plan: row.plan, amount_cents: String(row.amount_cents) };
}

function sameMetadata(metadata: Stripe.Metadata | null | undefined, owner: Owner, row: RenewingSubscription): boolean {
  return Object.entries(purchaseMetadata(owner.user_id, row)).every(([key, value]) => metadata?.[key] === value) &&
    // Nothing the capped purchase is found by (lib/billing/ownership.ts).
    metadata?.firstpass_plan === undefined && metadata?.user_id === undefined && metadata?.cycle_id === undefined;
}

// Whose session this is and which attempt it belongs to. Every caller has
// already matched the plan to this account. What was paid is checked
// separately, once the session is complete.
function assertSessionOwner(session: Stripe.Checkout.Session, config: BillingConfig, owner: Owner, row: RenewingSubscription): void {
  if (session.livemode !== live(config) || session.mode !== 'subscription' || session.managed_payments?.enabled !== true ||
      !owner.stripe_customer_id || objectId(session.customer) !== owner.stripe_customer_id ||
      session.client_reference_id !== owner.user_id || !sameMetadata(session.metadata, owner, row) ||
      (row.session_id !== null && row.session_id !== session.id) ||
      (row.subscription_id !== null && objectId(session.subscription) !== row.subscription_id) || session.setup_intent) {
    throw new RenewingRefusal('renewing session owner changed');
  }
}

// The subscription is the one this plan's Checkout created, for this account,
// with one unit of the agreed price and nothing that changes what is charged:
// no trial, no discount, no schedule.
function assertSubscription(sub: Stripe.Subscription, config: BillingConfig, owner: Owner, row: RenewingSubscription): void {
  const item = sub.items?.data[0];
  if (sub.livemode !== live(config) || sub.managed_payments?.enabled !== true ||
      !owner.stripe_customer_id || objectId(sub.customer) !== owner.stripe_customer_id || !sameMetadata(sub.metadata, owner, row) ||
      (row.subscription_id !== null && row.subscription_id !== sub.id) ||
      sub.items.has_more || sub.items.data.length !== 1 || !item || item.quantity !== 1 || objectId(item.price) !== row.price_id ||
      sub.currency !== 'usd' || sub.collection_method !== 'charge_automatically' ||
      sub.trial_start || sub.trial_end || sub.schedule || sub.discounts?.length ||
      !Number.isSafeInteger(item.current_period_start) || !Number.isSafeInteger(item.current_period_end) ||
      item.current_period_end <= item.current_period_start) {
    throw new RenewingRefusal('subscription does not match the renewing plan');
  }
}

// Records what Stripe now says of the subscription. Display and gating only.
async function syncRow(db: any, row: RenewingSubscription, sub: Stripe.Subscription): Promise<RenewingSubscription> {
  const periodEnd = iso(sub.items.data[0].current_period_end), ended = over(sub);
  // A buyer who has cancelled is not charged again: Stripe carries that as a
  // fixed end, or as "at the end of this period".
  const endsAt = Number.isSafeInteger(sub.cancel_at) && (sub.cancel_at as number) > 0 ? iso(sub.cancel_at as number)
    : sub.cancel_at_period_end ? periodEnd
    : ended ? iso(sub.ended_at ?? sub.canceled_at ?? sub.items.data[0].current_period_end) : null;
  return await rpcRow(db, 'sync_billing_renewing', { p_attempt: row.attempt, p_subscription_id: sub.id, p_provider_status: sub.status,
    p_current_period_end: periodEnd, p_ends_at: endsAt, p_ended: ended }) as RenewingSubscription;
}

// The one payment of an invoice, with its charge, exactly as the capped path
// reads one (lib/billing/events.ts), for this plan's amount.
async function invoiceCharge(stripe: Stripe, config: BillingConfig, invoiceId: string, amount: number): Promise<{ charge: Stripe.Charge; intent: Stripe.PaymentIntent }> {
  const payments = await stripe.invoicePayments.list({ invoice: invoiceId, status: 'paid', limit: 100 });
  const paid = payments.data[0];
  if (payments.has_more || payments.data.length !== 1 || paid.amount_paid !== amount || paid.currency !== 'usd' ||
      paid.livemode !== live(config) || paid.status !== 'paid' || objectId(paid.invoice) !== invoiceId ||
      paid.payment.type !== 'payment_intent') throw new RenewingRefusal('unexpected invoice payment');
  const intentId = objectId(paid.payment.payment_intent);
  if (!intentId) throw new RenewingRefusal('missing invoice payment intent');
  const intent = await stripe.paymentIntents.retrieve(intentId);
  const chargeId = objectId(intent.latest_charge);
  if (intent.livemode !== live(config) || !chargeId) throw new RenewingRefusal('missing invoice charge');
  return { charge: await stripe.charges.retrieve(chargeId), intent };
}

// A paid invoice becomes a pass for the period it paid for, or the reversal of
// that pass. As strict as the capped path is about an invoice: this plan's
// subscription and customer, US dollars, the full amount and nothing else (no
// discount, no proration, no credit), one unit of the exact price agreed to.
// Idempotent by the invoice's identity, and a refund or dispute outranks
// "paid" whatever order events arrive. Returns what was recorded.
async function recordInvoice(db: any, stripe: Stripe, config: BillingConfig, owner: Owner, row: RenewingSubscription,
  sub: Stripe.Subscription, invoice: Stripe.Invoice, forced?: 'refunded' | 'disputed'): Promise<'paid' | 'refunded' | 'disputed'> {
  const line = invoice.lines.data[0], paidAt = invoice.status_transitions.paid_at, amount = row.amount_cents;
  if (invoice.status !== 'paid' || !paidAt || !line || objectId(invoice.customer) !== owner.stripe_customer_id ||
      objectId(invoice.parent?.subscription_details?.subscription) !== sub.id ||
      !isRenewingMetadata(invoice.parent?.subscription_details?.metadata) ||
      !['subscription_create', 'subscription_cycle'].includes(invoice.billing_reason ?? '') ||
      objectId(line.parent?.subscription_item_details?.subscription) !== sub.id ||
      !Number.isSafeInteger(line.period?.start) || !Number.isSafeInteger(line.period?.end) || line.period.end <= line.period.start) {
    throw new RenewingRefusal('invoice does not match the renewing plan');
  }
  // The price the buyer agreed to, as recorded when they agreed. It may have
  // been taken off sale since; it may not have become a different price.
  const price = await verifiedRenewingPrice(stripe, config, row.price_id, row.plan, amount, false);
  try { verifyManagedInvoiceAmounts(invoice, price, config, { amount, priceId: row.price_id, interval: RENEWING_PLANS[row.plan].interval }); }
  catch { throw new RenewingRefusal('invoice does not match the renewing plan'); }
  const { charge, intent } = await invoiceCharge(stripe, config, invoice.id, amount);
  try { verifyManagedPayment(intent, charge, invoice, config, amount); }
  catch { throw new RenewingRefusal('payment does not match the renewing plan'); }
  const outcome = forced === 'disputed' || charge.disputed ? 'disputed'
    : forced === 'refunded' || charge.amount_refunded >= charge.amount ? 'refunded' : 'paid';
  const pass: PassInput = { id: invoice.id, paidAt: iso(paidAt), expiresAt: new Date(line.period.end * 1000 + RENEWAL_GRACE_MS).toISOString(), kind: 'renewing' };
  if (row.plan === 'annual' && invoice.billing_reason === 'subscription_create') {
    pass.annualPurchaseAttempt = row.attempt;
    if (charge.amount_refunded > 0 && charge.amount_refunded < charge.amount) pass.partialRefund = true;
  }
  const transition = outcome === 'disputed' ? applyPassDispute : outcome === 'refunded' ? applyPassRefund : applyPassPayment;
  await changeMembership(db, owner.user_id, state => transition(state, pass));
  return outcome;
}

// Stops a subscription now, so nothing more is charged, and closes whatever
// it had billed and not collected. Used when a payment is refunded in full or
// disputed, when a cancelled plan has an unpaid renewal, and when an account
// is deleted. Never touches a paid invoice.
async function endSubscription(stripe: Stripe, config: BillingConfig, customer: string, sub: Stripe.Subscription): Promise<Stripe.Subscription> {
  const ended = over(sub) ? sub : await stripe.subscriptions.cancel(sub.id, { invoice_now: false, prorate: false });
  if (!over(ended)) throw new Error('renewing plan could not be stopped');
  for (const candidate of await allWithinLimit(stripe.invoices.list({ customer, subscription: sub.id, limit: 100 }))) {
    if (objectId(candidate.parent?.subscription_details?.subscription) !== sub.id || candidate.livemode !== live(config)) continue;
    let current = candidate;
    if (current.status === 'draft') current = await stripe.invoices.finalizeInvoice(current.id, { auto_advance: false });
    if (['open', 'uncollectible'].includes(current.status ?? '')) await stripe.invoices.voidInvoice(current.id);
  }
  return ended;
}

// The account and plan a subscription belongs to, from the subscription as
// Stripe holds it now (never an event's copy). Null when it is not a renewing
// plan's, or belongs to no current account: a deleted account is never
// recreated by a late event. A subscription whose Checkout has not been
// confirmed yet (its events can arrive first) is confirmed here.
async function ownedSubscription(db: any, stripe: Stripe, config: BillingConfig, sub: Stripe.Subscription):
  Promise<{ member: Owner & { deleting?: boolean }; row: RenewingSubscription } | null> {
  if (!isRenewingMetadata(sub.metadata)) return null;
  const customer = objectId(sub.customer), attempt = sub.metadata.renewing_attempt ?? '';
  if (sub.livemode !== live(config) || !customer || !UUID.test(attempt)) throw new RenewingRefusal('invalid renewing subscription');
  const result = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
  if (result.error) throw result.error;
  const member = result.data;
  if (!member || member.deleting) return null;
  if (member.user_id !== sub.metadata.renewing_user) throw new RenewingRefusal('renewing customer mismatch');
  let row = await renewingBySubscription(db, sub.id);
  if (!row) {
    const pending = await renewingByAttempt(db, attempt);
    if (!pending || pending.user_id !== member.user_id) throw new RenewingRefusal('renewing attempt is unknown');
    if (pending.subscription_id) throw new RenewingRefusal('renewing identity changed');
    const pages = (await stripe.checkout.sessions.list({ subscription: sub.id, limit: 2 })).data;
    if (pages.length !== 1) throw new RenewingRefusal('renewing Checkout is unknown');
    // Confirms the Checkout, which records the subscription and its first
    // payment. A page whose payment has not settled leaves the plan unconfirmed.
    await settleRenewingSession(db, stripe, config, pages[0].id);
    row = await renewingBySubscription(db, sub.id);
    if (!row) return null;
  }
  if (row.user_id !== member.user_id) throw new RenewingRefusal('renewing customer mismatch');
  assertSubscription(sub, config, member, row);
  return { member, row };
}

// The account and attempt a Checkout Session belongs to, from the session as
// Stripe holds it now. Null when it belongs to no current account.
async function ownedAttempt(db: any, config: BillingConfig, session: Stripe.Checkout.Session, sessionId: string):
  Promise<{ member: Owner; row: RenewingSubscription } | null> {
  const userId = session.metadata?.renewing_user, attempt = session.metadata?.renewing_attempt ?? '', customer = objectId(session.customer);
  if (session.id !== sessionId || session.livemode !== live(config) || !isRenewingSession(session) ||
      !userId || !UUID.test(attempt) || !customer) throw new RenewingRefusal('invalid renewing session');
  const result = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
  if (result.error) throw result.error;
  const member = result.data;
  if (!member || member.deleting) return null;
  if (member.user_id !== userId) throw new RenewingRefusal('renewing customer mismatch');
  const row = await renewingByAttempt(db, attempt);
  if (!row || row.user_id !== userId) throw new RenewingRefusal('renewing attempt is unknown');
  assertSessionOwner(session, config, member, row);
  return { member, row };
}

// Confirms a completed renewing Checkout Session: records the subscription it
// created and grants the period its first payment bought. Called for
// checkout.session.completed and async_payment_succeeded, and when a buyer
// returns to a page they have already paid on. It reads the session,
// subscription, invoice, payment and charge afresh, so a refund already
// visible at Stripe is recorded as a refund and never briefly grants. Returns
// the owner, or null when the session belongs to no current account.
export async function settleRenewingSession(db: any, stripe: Stripe, config: BillingConfig, sessionId: string, eventId: string | null = null): Promise<string | null> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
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
  let row = owned.row;
  if (session.status !== 'complete') throw new Error('renewing checkout is not complete');
  // The webhook can arrive before the request that opened Checkout recorded its page.
  if (!row.session_id) row = await rpcRow(db, 'link_billing_renewing_session', { p_user_id: userId, p_attempt: row.attempt, p_session_id: session.id }) as RenewingSubscription;
  // A delayed payment method: nothing is granted until the payment itself
  // succeeds, which arrives as checkout.session.async_payment_succeeded. The
  // attempt is marked as waiting, so no other purchase can be opened on top
  // of it once its hour has passed.
  if (session.payment_status === 'unpaid') {
    await rpcRow(db, 'hold_billing_renewing', { p_attempt: row.attempt, p_session_id: session.id });
    await changeMembership(db, userId, state => state, eventId);
    return userId;
  }
  const subscriptionId = objectId(session.subscription);
  if (!subscriptionId) throw new RenewingRefusal('renewing session has no subscription');
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  assertSubscription(sub, config, owned.member, row);
  row = await rpcRow(db, 'activate_billing_renewing', { p_attempt: row.attempt, p_session_id: session.id, p_subscription_id: sub.id }) as RenewingSubscription;
  if (row.user_id !== userId || row.subscription_id !== sub.id) throw new RenewingRefusal('renewing identity changed');
  const invoiceId = objectId(session.invoice) ?? objectId(sub.latest_invoice);
  if (!invoiceId) throw new RenewingRefusal('renewing session has no invoice');
  const invoice = await stripe.invoices.retrieve(invoiceId);
  if (invoice.status !== 'paid') throw new RenewingRefusal('renewing session is paid and its invoice is not');
  const outcome = await recordInvoice(db, stripe, config, owned.member, row, sub, invoice);
  await syncRow(db, row, outcome === 'paid' ? sub : await endSubscription(stripe, config, owned.member.stripe_customer_id as string, sub));
  await changeMembership(db, userId, state => state, eventId);
  return userId;
}

// Every invoice event of a renewing plan, and "Check payment status". A paid
// invoice is recorded for its period, or reversed when `forced` or its charge
// says so; anything else changes no access. Either way the plan's record is
// brought up to what Stripe now says. Returns the owner when the invoice is a
// renewing plan's, otherwise null and the caller carries on as before.
export async function reconcileRenewingInvoice(db: any, stripe: Stripe, config: BillingConfig, invoiceId: string,
  eventId: string | null = null, forced?: 'refunded' | 'disputed'): Promise<string | null> {
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const subscriptionId = objectId(invoice.parent?.subscription_details?.subscription);
  if (!subscriptionId || !isRenewingMetadata(invoice.parent?.subscription_details?.metadata)) return null;
  if (invoice.livemode !== live(config)) throw new RenewingRefusal('invoice mode mismatch');
  let sub: Stripe.Subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const owned = await ownedSubscription(db, stripe, config, sub);
  if (!owned) return null;
  const { member, row } = owned;
  if (objectId(invoice.customer) !== member.stripe_customer_id) throw new RenewingRefusal('invoice customer mismatch');
  if (invoice.status === 'paid') {
    const outcome = await recordInvoice(db, stripe, config, member, row, sub, invoice, forced);
    // A payment refunded in full or disputed ends the plan with it: the buyer
    // who was refunded is not charged again.
    if (outcome !== 'paid') sub = await endSubscription(stripe, config, member.stripe_customer_id as string, sub);
  } else if (forced) throw new RenewingRefusal('reversed invoice is not paid');
  await syncRow(db, row, sub);
  await changeMembership(db, member.user_id, state => state, eventId);
  return member.user_id;
}

// Whose invoice this is, when it is a renewing plan's. Nothing is written.
// For a report about a payment (an early fraud warning) that changes no
// access and is recorded against the account.
export async function renewingInvoiceOwner(db: any, stripe: Stripe, config: BillingConfig, invoiceId: string): Promise<string | null> {
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const subscriptionId = objectId(invoice.parent?.subscription_details?.subscription);
  if (!subscriptionId || !isRenewingMetadata(invoice.parent?.subscription_details?.metadata)) return null;
  const owned = await ownedSubscription(db, stripe, config, await stripe.subscriptions.retrieve(subscriptionId));
  if (!owned || invoice.livemode !== live(config) || objectId(invoice.customer) !== owned.member.stripe_customer_id) return null;
  return owned.member.user_id;
}

// customer.subscription.updated and .deleted: the plan's record follows the
// subscription (cancelled by the buyer, here or on Stripe's own pages; past
// due; over). No access changes here. Returns the owner, or null when the
// subscription is not a renewing plan's.
export async function syncRenewingSubscription(db: any, stripe: Stripe, config: BillingConfig, subscriptionId: string, eventId: string | null = null): Promise<string | null> {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const owned = await ownedSubscription(db, stripe, config, sub);
  if (!owned) return null;
  await syncRow(db, owned.row, sub);
  await changeMembership(db, owned.member.user_id, state => state, eventId);
  return owned.member.user_id;
}

// A delayed first payment that failed: the attempt is closed so the buyer can
// start again. A session that was paid after all is confirmed instead.
export async function failRenewingSession(db: any, stripe: Stripe, config: BillingConfig, sessionId: string, eventId: string): Promise<string | null> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status === 'paid') return settleRenewingSession(db, stripe, config, sessionId, eventId);
  const owned = await ownedAttempt(db, config, session, sessionId);
  if (!owned) return null;
  if (owned.row.status === 'open') await rpcRow(db, 'close_billing_renewing', { p_attempt: owned.row.attempt, p_status: 'failed' });
  await changeMembership(db, owned.member.user_id, state => state, eventId);
  return owned.member.user_id;
}

async function attemptSession(stripe: Stripe, customer: string | null, row: RenewingSubscription): Promise<Stripe.Checkout.Session | null> {
  if (row.session_id) return stripe.checkout.sessions.retrieve(row.session_id);
  // The Checkout response may have been lost before its session was recorded.
  if (!customer) return null;
  const matches = (await allWithinLimit(stripe.checkout.sessions.list({ customer, limit: 100 })))
    .filter(session => session.metadata?.renewing_attempt === row.attempt);
  if (matches.length > 1) throw new Error('renewing Checkout outcome is unresolved');
  return matches[0] ?? null;
}

type Wanted = { plan: RenewingPlan; priceId: string; amount: number };

// The attempt an account already has open. Returns where the buyer goes next,
// or null once that attempt is closed and a new one may be opened. An attempt
// for the other plan, or for terms since changed, is closed: its page is
// ended first, so two pages can never both take a payment.
async function resolveOpenAttempt(db: any, stripe: Stripe, config: BillingConfig, member: Owner, row: RenewingSubscription,
  wanted: Wanted, now: number): Promise<RenewingStart | 'continue' | null> {
  const current = row.terms_version === RENEWING_TERMS_VERSION && row.plan === wanted.plan && row.price_id === wanted.priceId &&
    row.amount_cents === wanted.amount;
  const left = Date.parse(row.expires_at) - now;
  let session = await attemptSession(stripe, member.stripe_customer_id, row);
  if (!session) {
    // No Checkout Session exists for it. With enough of its hour left the same
    // attempt is carried on (its idempotency keys return whatever an earlier,
    // interrupted request created); otherwise it is closed.
    if (current && left > CONTINUE_MARGIN_MS) return 'continue';
    await rpcRow(db, 'close_billing_renewing', { p_attempt: row.attempt, p_status: 'expired' });
    return null;
  }
  assertSessionOwner(session, config, member, row);
  if (session.status === 'complete') {
    // Already paid for: confirm it now rather than open a second payment.
    if (await settleRenewingSession(db, stripe, config, session.id) !== member.user_id) throw new Error('renewing Checkout outcome is unresolved');
    if (session.payment_status !== 'paid') throw new Error('billing is already in progress');
    return { settled: true };
  }
  if (session.status === 'open' && current && left > REUSE_MARGIN_MS && session.url) {
    if (!row.session_id) await rpcRow(db, 'link_billing_renewing_session', { p_user_id: member.user_id, p_attempt: row.attempt, p_session_id: session.id });
    return { url: session.url };
  }
  if (session.status === 'open') session = await stripe.checkout.sessions.expire(session.id);
  if (session.status !== 'expired') throw new Error('renewing Checkout outcome is unresolved');
  await rpcRow(db, 'close_billing_renewing', { p_attempt: row.attempt, p_status: 'expired' });
  return null;
}

async function openCheckout(db: any, stripe: Stripe, config: BillingConfig, member: Owner, row: RenewingSubscription): Promise<{ url: string }> {
  const userId = member.user_id;
  let customer = member.stripe_customer_id;
  if (!customer) {
    const created = await stripe.customers.create({ metadata: { user_id: userId, firstpass_plan: PLAN_MARKER } },
      { idempotencyKey: `firstpass-customer-${userId}-${row.attempt}` });
    if (created.livemode !== live(config)) throw new Error('customer mode mismatch');
    customer = created.id;
    await rpcRow(db, 'link_billing_renewing_customer', { p_user_id: userId, p_attempt: row.attempt, p_customer_id: customer });
  }
  const metadata = purchaseMetadata(userId, row);
  // Only parameters Managed Payments accepts. Tax, currency conversion and
  // payment methods are Stripe's to decide as merchant of record. The
  // subscription carries the same metadata, which is how each of its invoices
  // is known to be this plan's.
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, managed_payments: { enabled: true },
    line_items: [{ price: row.price_id, quantity: 1 }], client_reference_id: userId, metadata,
    subscription_data: { metadata, billing_mode: { type: 'flexible' } },
    expires_at: Math.floor(Date.parse(row.expires_at) / 1000),
    // The return URL grants nothing; only the signed, verified payment does.
    success_url: `${config.origin}/dashboard?billing=processing`, cancel_url: `${config.origin}/full-access`,
  }, { idempotencyKey: `firstpass-renewing-${row.attempt}` });
  assertSessionOwner(session, config, { user_id: userId, stripe_customer_id: customer }, row);
  if (session.status !== 'open' || !session.url) throw new Error('renewing checkout unavailable');
  await rpcRow(db, 'link_billing_renewing_session', { p_user_id: userId, p_attempt: row.attempt, p_session_id: session.id });
  return { url: session.url };
}

// No subscription of this customer's that is a renewing plan may still be
// running at Stripe: one whose first payment is pending, or one the database
// has not heard of.
async function assertNoRenewingAtProvider(stripe: Stripe, customer: string): Promise<void> {
  for (const sub of await allWithinLimit(stripe.subscriptions.list({ customer, status: 'all', limit: 100 }))) {
    if (isRenewingMetadata(sub.metadata) && !over(sub)) throw new Error('billing is already in progress');
  }
}

// Opens Stripe Checkout for a renewing plan, or hands back the page already
// open. Refused unless the server's switch offers the plans, the buyer agreed
// to the current wording for the plan they chose, and no purchase of any kind
// is under way.
export async function startRenewing(db: any, stripe: Stripe, config: BillingConfig, userId: string, now = Date.now(),
  consent?: { version: string; plan: unknown }): Promise<RenewingStart> {
  const prices = config.renewingPrices;
  if (config.integration !== 'managed_payments' || config.renewingOffered !== true || !prices ||
      (config.mode === 'live' && config.livePurchasesEnabled !== true)) throw new Error('renewing plans are not enabled');
  if (consent?.version !== RENEWING_TERMS_VERSION || !renewingPlan(consent.plan)) throw new Error('payment terms consent is required');
  const wanted: Wanted = { plan: consent.plan, priceId: prices[consent.plan], amount: RENEWING_PLANS[consent.plan].usd * 100 };
  // Refuses an account billing has not launched for, or one that already has
  // full access (by the database's clock).
  const before = await purchaseMembershipFor(db, userId);
  if (before.deleting) throw new Error('renewing checkout is unavailable');
  const access = entitlement(before.state, now, true);
  // An account with a capped monthly purchase under way keeps that purchase.
  if (monthlyPurchaseInProgress(before, now, access)) throw new Error('billing is already in progress');
  // A plan whose renewal has not been paid is still this account's plan: it
  // is paid or cancelled, never bought a second time.
  if (await activeRenewing(db, userId)) throw new Error('billing is already in progress');
  await verifiedRenewingPrice(stripe, config, wanted.priceId, wanted.plan, wanted.amount);
  const open = await openRenewingAttempt(db, userId);
  if (open) {
    const next = await resolveOpenAttempt(db, stripe, config, before, open, wanted, now);
    if (next === 'continue') return openCheckout(db, stripe, config, before, open);
    if (next) return next;
  }
  if (before.stripe_customer_id) {
    // The same provider check a capped Checkout makes: no subscription,
    // schedule or unsettled invoice of that purchase is still live.
    await assertNoPendingBilling(db, stripe, config, before);
    await assertNoRenewingAtProvider(stripe, before.stripe_customer_id);
    const pages = await allWithinLimit(stripe.checkout.sessions.list({ customer: before.stripe_customer_id, status: 'open', limit: 100 }));
    if (pages.length) throw new Error('billing is already in progress');
  }
  const reserved = await rpcRow(db, 'reserve_billing_renewing', { p_user_id: userId, p_plan: wanted.plan, p_terms_version: consent.version,
    p_amount_cents: wanted.amount, p_price_id: wanted.priceId });
  // Another request opened an attempt first. It owns this purchase.
  if (reserved.created !== true || reserved.purchase?.user_id !== userId) throw new Error('billing is already in progress');
  return openCheckout(db, stripe, config, { user_id: userId, stripe_customer_id: reserved.membership?.stripe_customer_id ?? null }, reserved.purchase);
}

// "Cancel renewal" on the dashboard. The plan is not charged again. A plan
// whose current period is paid for keeps running to the end of that period,
// and the access already paid for is untouched; a plan whose renewal has not
// been paid is stopped now and that unpaid invoice is closed, which removes
// no access because none was bought. Works whether
// or not the offer is still on. Safe to repeat.
export async function cancelRenewing(db: any, stripe: Stripe, config: BillingConfig, userId: string): Promise<{ stopped: true; endsAt: string | null }> {
  const member = await membershipFor(db, userId);
  if (!member || member.deleting || !member.stripe_customer_id) throw new Error('renewing plan is unavailable');
  const row = await activeRenewing(db, userId);
  if (!row?.subscription_id) throw new Error('no renewing plan to cancel');
  let sub: Stripe.Subscription = await stripe.subscriptions.retrieve(row.subscription_id);
  assertSubscription(sub, config, member, row);
  const scheduled = (current: Stripe.Subscription) => current.cancel_at_period_end === true || (current.cancel_at ?? 0) > 0;
  if (!over(sub) && !scheduled(sub)) {
    // "Paid for" is read from the latest invoice, not from the status alone:
    // for about an hour after a period ends the subscription is still active
    // while its renewal invoice is a draft, and cancelling then must stop
    // that charge too.
    const latest = objectId(sub.latest_invoice);
    const paidUp = sub.status === 'active' && !!latest && (await stripe.invoices.retrieve(latest)).status === 'paid';
    sub = paidUp
      ? await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true })
      : await endSubscription(stripe, config, member.stripe_customer_id, sub);
  }
  assertSubscription(sub, config, member, row);
  if (!over(sub) && !scheduled(sub)) throw new Error('renewing plan could not be stopped');
  const synced = await syncRow(db, row, sub);
  return { stopped: true, endsAt: synced.ends_at };
}

// Account deletion. Asked before an account is marked for deletion, while a
// paid page can still be confirmed for it.
export async function renewingInFlight(db: any, stripe: Stripe, member: Owner): Promise<boolean> {
  const open = await openRenewingAttempt(db, member.user_id);
  if (!open || !member.stripe_customer_id) return false;
  return (await attemptSession(stripe, member.stripe_customer_id, open))?.status === 'complete';
}

// Account deletion: nothing of this account's may be charged after the
// account is gone. Every renewing subscription of its customer is stopped now
// and every renewing Checkout page still open is ended. The plan rows go with
// the account.
export async function stopRenewingForDeletion(db: any, stripe: Stripe, config: BillingConfig, member: Owner & { deleting?: boolean }): Promise<void> {
  if (!member.deleting) throw new Error('account deletion is not reserved');
  const customer = member.stripe_customer_id;
  if (!customer) return;
  // A page the buyer finished is a payment made or on its way. Deleting the
  // account now would leave that money taken with no record, so the deletion
  // stops here until the payment is confirmed or has failed.
  const open = await openRenewingAttempt(db, member.user_id);
  if (open && (await attemptSession(stripe, customer, open))?.status === 'complete') throw new Error('a renewing payment is still being confirmed');
  for (const session of await allWithinLimit(stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 }))) {
    if (isRenewingSession(session)) await stripe.checkout.sessions.expire(session.id);
  }
  for (const sub of await allWithinLimit(stripe.subscriptions.list({ customer, status: 'all', limit: 100 }))) {
    if (!isRenewingMetadata(sub.metadata) || over(sub)) continue;
    if (sub.livemode !== live(config) || sub.metadata.renewing_user !== member.user_id) throw new Error('invalid owned renewing subscription');
    await endSubscription(stripe, config, customer, sub);
  }
}

// "Check payment status" on the dashboard. For a Checkout page whose outcome
// is not recorded yet it asks Stripe about that page and acts on the answer:
// a paid page is confirmed now, with every check a webhook delivery makes; a
// page whose payment has not settled is marked as waiting; a page that ran
// out is closed. For a plan already confirmed it reads the subscription and
// its latest invoice, so a renewal whose event is late or lost is recorded
// too. Nothing here opens a page or takes a payment, and it works whether or
// not the offer is still on.
export async function checkRenewing(db: any, stripe: Stripe, config: BillingConfig, userId: string): Promise<RenewingCheck> {
  const member = await membershipFor(db, userId);
  if (!member || member.deleting) return { settled: false };
  const open = await openRenewingAttempt(db, userId);
  if (open) {
    const session = await attemptSession(stripe, member.stripe_customer_id, open);
    if (!session) return { settled: false };
    if (session.status === 'complete') {
      if (await settleRenewingSession(db, stripe, config, session.id) !== userId) throw new Error('renewing Checkout outcome is unresolved');
      return session.payment_status === 'paid' ? { settled: true } : { settled: false, pending: true };
    }
    assertSessionOwner(session, config, member, open);
    if (session.status === 'expired') await rpcRow(db, 'close_billing_renewing', { p_attempt: open.attempt, p_status: 'expired' });
    return { settled: false };
  }
  const active = await activeRenewing(db, userId);
  if (!active?.subscription_id) return { settled: false };
  const sub = await stripe.subscriptions.retrieve(active.subscription_id);
  const invoiceId = objectId(sub.latest_invoice);
  if (invoiceId) {
    if (await reconcileRenewingInvoice(db, stripe, config, invoiceId) !== userId) throw new Error('renewing plan outcome is unresolved');
  } else if (await syncRenewingSubscription(db, stripe, config, sub.id) !== userId) throw new Error('renewing plan outcome is unresolved');
  return { settled: true };
}
