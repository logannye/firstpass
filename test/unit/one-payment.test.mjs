// The one-payment purchase: one charge, then a fixed number of days.
//
// What these hold, in the order a purchase happens: Checkout opens only when
// the server's switch offers it and nothing else is under way; a payment is
// believed only if every figure on it matches what the buyer agreed to; its
// access is granted once however many times it is reported; a full refund or
// a dispute ends it; and none of it touches the capped monthly machinery.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startOnePayment, settleOnePaymentSession, reverseOnePaymentCharge, closeOnePaymentForDeletion, verifiedOnePaymentPrice, isOnePaymentSession } from '../../lib/billing/one-payment.ts';
import { handleBillingEvent } from '../../lib/billing/events.ts';
import { planFor } from '../../lib/billing/membership.ts';
import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { entitlement, beginCycle, applyPayment, applyRefund, emptyBillingState } from '../../lib/billing/entitlement-core.ts';
import { ONE_PAYMENT_TERMS_VERSION, PAYMENT_MANDATE_VERSION, supportedPaymentMandate, ONE_PAYMENT_DAYS, ONE_PAYMENT_USD } from '../../lib/billing/terms.ts';
import { billingConfig } from '../../lib/billing/stripe.ts';
import { fullAccessOffer, onePaymentOffered, onePaymentPriceId } from '../../lib/billing/runtime.ts';
import { env, CYCLE } from './billing-fixtures.mjs';
import { onePaymentFixture, config, T, USER, PRICE, AMOUNT, SPAN_MS, iso, ONE_PAYMENT_MARKER } from './one-payment-fixtures.mjs';

const consent = { version: ONE_PAYMENT_TERMS_VERSION };
const DAY = 86400000, MINUTE = 60000;
const OTHER = '44444444-4444-4444-8444-444444444444';
const ON = { BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: PRICE };
const access = f => entitlement(f.member.state, f.now, true);
const start = (f, overrides = {}) => startOnePayment(f.db, f.stripe, { ...config, ...overrides }, USER, f.now, consent);
const deliver = (f, event) => handleBillingEvent(f.db, f.stripe, config, event);
// An account that has opened Checkout; `paid` also pays on it.
async function opened(f = onePaymentFixture()) {
  const { url } = await start(f);
  const session = [...f.sessions.values()].at(-1);
  return { f, url, session, purchase: f.purchases.at(-1) };
}
async function bought(f = onePaymentFixture(), options) {
  const o = await opened(f);
  const paid = f.pay(o.session.id, options);
  return { ...o, ...paid };
}
// Everything a purchase must never call or read. An unlisted RPC or table
// already throws in the fixture; this names the ones that matter.
const CAPPED_RPCS = ['reserve_billing_checkout', 'prepare_billing_managed_checkout', 'link_billing_managed_checkout', 'link_billing_provider',
  'claim_billing_managed_cap', 'resolve_billing_managed_cap', 'abandon_billing_managed_checkout', 'assert_billing_purchase_health',
  'billing_purchase_health', 'record_billing_alert', 'commit_billing_payment_status', 'mark_billing_stopping'];
const CAPPED_TABLES = ['billing_cap_jobs', 'billing_managed_mandates', 'billing_alerts', 'billing_cap_worker_health', 'billing_cap_monitor_health'];
function assertUntouched(f) {
  for (const name of CAPPED_RPCS) assert.equal(f.rpcNames().includes(name), false, `${name} was called`);
  for (const table of CAPPED_TABLES) assert.equal(f.tablesRead().includes(table), false, `${table} was read`);
}

test('the switch is off unless it is set, and a half-made setting stays off', () => {
  assert.equal(fullAccessOffer({}), 'capped');
  assert.equal(onePaymentOffered({}), false);
  assert.equal(fullAccessOffer(ON), 'one_payment');
  for (const settings of [{ BILLING_ONE_PAYMENT: '1' }, { STRIPE_ONE_PAYMENT_PRICE_ID: PRICE }, { ...ON, BILLING_ONE_PAYMENT: 'true' },
    { ...ON, BILLING_ONE_PAYMENT: '0' }, { ...ON, STRIPE_ONE_PAYMENT_PRICE_ID: 'prod_notaprice' }, { ...ON, STRIPE_ONE_PAYMENT_PRICE_ID: '' },
    { ...ON, BILLING_INTEGRATION: 'standard' }]) {
    assert.equal(fullAccessOffer(settings), 'capped', JSON.stringify(settings));
  }
  assert.equal(onePaymentPriceId({ STRIPE_ONE_PAYMENT_PRICE_ID: PRICE }), PRICE);
  // The server's configuration carries the same decision, off by default.
  const off = billingConfig('http://localhost:3252/api/billing/one-payment', env);
  assert.equal(off.onePaymentOffered, false); assert.equal(off.onePaymentPriceId, null);
  const on = billingConfig('http://localhost:3252/api/billing/one-payment', { ...env, ...ON });
  assert.equal(on.onePaymentOffered, true); assert.equal(on.onePaymentPriceId, PRICE);
  assert.equal(on.priceId, env.STRIPE_PRICE_ID, 'the monthly price is unchanged');
});

test('its wording has its own version, which the recovery worker never needs to know', () => {
  assert.equal(ONE_PAYMENT_TERMS_VERSION, 'firstpass-one-payment-step1-v1');
  assert.equal(supportedPaymentMandate(ONE_PAYMENT_TERMS_VERSION), false, 'it is not a payment mandate');
  assert.equal(PAYMENT_MANDATE_VERSION, 'firstpass-managed-step1-v3', 'the monthly mandate version did not move');
  assert.equal(ONE_PAYMENT_USD, 59); assert.equal(ONE_PAYMENT_DAYS, 730);
});

test('Checkout is refused, and nothing is written, unless the switch offers it and the buyer agreed', async () => {
  const OFF = /one-payment purchases are not enabled/, CONSENT = /payment terms consent is required/;
  for (const [overrides, agreed, error] of [[{ onePaymentOffered: false }, consent, OFF], [{ onePaymentOffered: undefined }, consent, OFF],
    [{ onePaymentPriceId: null }, consent, OFF], [{ onePaymentPriceId: '' }, consent, OFF], [{ integration: 'standard' }, consent, OFF],
    [{ mode: 'live' }, consent, OFF], [{ mode: 'live', livePurchasesEnabled: false }, consent, OFF],
    [{}, undefined, CONSENT], [{}, {}, CONSENT], [{}, { version: PAYMENT_MANDATE_VERSION }, CONSENT], [{}, { version: 'firstpass-one-payment-step1-v0' }, CONSENT]]) {
    const f = onePaymentFixture();
    await assert.rejects(startOnePayment(f.db, f.stripe, { ...config, ...overrides }, USER, f.now, agreed), error, JSON.stringify([overrides, agreed]));
    assert.deepEqual(f.calls, [], 'no database or Stripe call was made');
  }
  // In live mode the release switch that gates every purchase gates this one too.
  const live = onePaymentFixture();
  for (const row of [live.price, live.price.product]) row.livemode = true;
  live.onCustomerCreate = customer => { customer.livemode = true; }; live.onCheckoutCreate = session => { session.livemode = true; };
  assert.match((await startOnePayment(live.db, live.stripe, { ...config, mode: 'live', livePurchasesEnabled: true }, USER, live.now, consent)).url, /^https:/);
});

test('a new buyer gets one Checkout page for one payment of the agreed price, and nothing Managed Payments refuses', async () => {
  const { f, url, session, purchase } = await opened();
  assert.equal(url, session.url); assert.match(url, /^https:\/\/checkout\.stripe\.com\//);
  const [args, options] = f.calls.find(c => c.method === 'checkout.create').args;
  assert.deepEqual(args, {
    mode: 'payment', customer: f.member.stripe_customer_id, managed_payments: { enabled: true },
    line_items: [{ price: PRICE, quantity: 1 }], client_reference_id: USER,
    metadata: { firstpass_offer: ONE_PAYMENT_MARKER, user_id: USER, one_payment_attempt: purchase.attempt,
      one_payment_terms: ONE_PAYMENT_TERMS_VERSION, amount_cents: String(AMOUNT), access_days: String(ONE_PAYMENT_DAYS) },
    expires_at: Math.floor(Date.parse(purchase.expires_at) / 1000),
    success_url: 'http://localhost:3252/dashboard?billing=processing', cancel_url: 'http://localhost:3252/full-access',
  }, 'exactly these parameters and no others');
  assert.equal(options.idempotencyKey, `firstpass-one-payment-${purchase.attempt}`);
  // The keys that mark a monthly purchase are absent, so nothing that services
  // one (stop, recovery, the cap monitor, invoice ownership) can pick this up.
  for (const key of ['firstpass_plan', 'firstpass_integration', 'cycle_id', 'checkout_attempt', 'mandate_version', 'payments_left']) {
    assert.equal(key in args.metadata, false, key);
  }
  assert.equal(Date.parse(purchase.expires_at) - f.now, 3600000, 'the page lasts an hour');
  assert.deepEqual({ status: purchase.status, terms: purchase.terms_version, amount: purchase.amount_cents, days: purchase.access_days, price: purchase.price_id, session: purchase.session_id },
    { status: 'open', terms: ONE_PAYMENT_TERMS_VERSION, amount: AMOUNT, days: ONE_PAYMENT_DAYS, price: PRICE, session: session.id });
  assert.match(f.member.stripe_customer_id, /^cus_new/);
  assert.equal(access(f).full, false, 'opening Checkout grants nothing');
  assert.deepEqual(f.member.state, emptyBillingState(), 'and writes nothing to the ledger');
  assertUntouched(f);
  assert.deepEqual(f.rpcNames().sort(), ['ensure_billing_launch_membership', 'link_billing_one_payment_customer', 'link_billing_one_payment_session', 'reserve_billing_one_payment']);
});

test('pressing the button again hands back the same page, not a second one', async () => {
  const { f, url, purchase } = await opened();
  f.now += 10 * 60000;
  assert.deepEqual(await start(f), { url });
  assert.equal(f.purchases.length, 1); assert.equal(f.sessions.size, 1); assert.equal(f.count('checkout.create'), 1);
  assert.equal(f.purchases[0].attempt, purchase.attempt);
});

test('an account that already has a Stripe customer keeps it', async () => {
  const f = onePaymentFixture(); f.member.stripe_customer_id = 'cus_existing';
  const { session } = await opened(f);
  assert.equal(f.count('customers.create'), 0); assert.equal(session.customer, 'cus_existing');
});

test('the price must be the agreed one-time, tax-inclusive US-dollar price before anything is reserved', async () => {
  for (const change of [{ unit_amount: AMOUNT - 1000 }, { unit_amount: 1500 }, { currency: 'eur' }, { type: 'recurring' }, { recurring: { interval: 'month' } },
    { tax_behavior: 'exclusive' }, { tax_behavior: 'unspecified' }, { active: false }, { livemode: true }, { billing_scheme: 'tiered' },
    { transform_quantity: { divide_by: 2 } }, { id: 'price_other' }]) {
    const f = onePaymentFixture(); Object.assign(f.price, change);
    await assert.rejects(start(f), /unexpected one-payment price/, JSON.stringify(change));
    assert.equal(f.purchases.length, 0); assert.equal(f.count('checkout.create'), 0);
  }
  for (const change of [{ tax_code: 'txcd_10000000' }, { tax_code: null }, { active: false }, { deleted: true }, { livemode: true }]) {
    const f = onePaymentFixture(); Object.assign(f.price.product, change);
    await assert.rejects(start(f), /unexpected one-payment price/, JSON.stringify(change));
    assert.equal(f.purchases.length, 0);
  }
  const bare = onePaymentFixture(); bare.price.product = null;
  await assert.rejects(start(bare), /unexpected one-payment price/, 'a price with no product');
  // A product Stripe names only by its identity is read and held to the same rule.
  const named = onePaymentFixture(); const product = named.price.product; named.price.product = product.id;
  named.stripe.products.retrieve = async () => ({ ...product, tax_code: 'txcd_10000000' });
  await assert.rejects(start(named), /unexpected one-payment price/);
  named.stripe.products.retrieve = async () => product;
  assert.match((await start(named)).url, /^https:/);
  // Confirming a payment already made does not need the price to be on sale.
  const f = onePaymentFixture(); f.price.active = false; f.price.product.active = false;
  await assert.doesNotReject(verifiedOnePaymentPrice(f.stripe, config, PRICE, AMOUNT, false));
  await assert.rejects(verifiedOnePaymentPrice(f.stripe, config, PRICE, AMOUNT, true));
});

test('an account that cannot buy is refused before Stripe is asked for anything', async () => {
  for (const [label, arrange] of [
    ['billing has not launched', f => { f.launched = false; }],
    ['the account is being deleted', f => { f.member.deleting = true; }],
    ['it already has full access', f => { f.member.state = { ...emptyBillingState(), passes: [{ id: 'pi_earlier', paidAt: iso(T - DAY), expiresAt: iso(T + DAY), status: 'paid' }] }; }],
  ]) {
    const f = onePaymentFixture(); arrange(f);
    await assert.rejects(start(f), label);
    assert.equal(f.purchases.length, 0, label); assert.equal(f.count('checkout.create'), 0, label); assert.equal(f.count('prices.retrieve'), 0, label);
  }
});

test('a monthly purchase under way is never given a one-payment purchase on top of it', async () => {
  const cycle = { id: CYCLE, startedAt: iso(T - 40 * DAY) };
  const first = { id: 'in_first', cycleId: CYCLE, paidAt: iso(T - 40 * DAY), periodStart: iso(T - 40 * DAY), periodEnd: iso(T - 10 * DAY) };
  const paidOnce = applyPayment(beginCycle(emptyBillingState(), cycle), first);
  for (const [label, arrange] of [
    ['a monthly Checkout page is open', f => { f.member.checkout_expires_at = iso(T + 60000); }],
    ['a monthly Checkout is being recorded', f => { f.member.checkout_session_pending = true; }],
    ['its cap is being set', f => { f.member.checkout_setup_pending = true; }],
    ['it is being stopped', f => { f.member.billing_stopping = true; }],
    ['its subscription is running', f => { f.member.stripe_subscription_id = 'sub_live'; f.member.state = structuredClone(paidOnce); }],
    ['its subscription has not billed yet', f => { f.member.stripe_subscription_id = 'sub_new'; }],
    // Nothing counted and nothing owing, but the subscription itself is not known to have ended.
    ['its subscription is live though its only payment was refunded', f => { f.member.stripe_subscription_id = 'sub_live'; f.member.state = applyRefund(paidOnce, first); }],
    ['its payment failed', f => { f.member.stripe_subscription_id = 'sub_live'; f.member.payment_status = { state: 'failed', updatedAt: iso(T) }; }],
    ['its payment needs confirming', f => { f.member.stripe_subscription_id = 'sub_live'; f.member.payment_status = { state: 'action_required', updatedAt: iso(T) }; }],
    ['it was stopped part-way and keeps its count', f => { f.member.stripe_subscription_id = 'sub_old'; f.member.payment_status = { state: 'canceled', updatedAt: iso(T) }; f.member.state = structuredClone(paidOnce); }],
  ]) {
    const f = onePaymentFixture(); f.member.stripe_customer_id = 'cus_existing'; arrange(f);
    assert.equal(access(f).full, false, label);
    await assert.rejects(start(f), /billing is already in progress/, label);
    assert.equal(f.purchases.length, 0, label); assert.equal(f.count('checkout.create'), 0, label);
    // The purchase screen says the same thing the server does.
    assert.equal((await planFor(f.db, USER, f.now, true, ON)).offer, 'capped', label);
  }
});

test('a monthly purchase that ended without a counted payment does not block it', async () => {
  const f = onePaymentFixture(); f.member.stripe_customer_id = 'cus_existing'; f.member.stripe_subscription_id = 'sub_old';
  f.member.payment_status = { state: 'canceled', updatedAt: iso(T) };
  f.member.state = beginCycle(emptyBillingState(), { id: CYCLE, startedAt: iso(T - 40 * DAY) });
  assert.equal((await planFor(f.db, USER, f.now, true, ON)).offer, 'one_payment');
  assert.match((await start(f)).url, /^https:\/\/checkout\.stripe\.com\//);
});

test('what Stripe itself still holds for the account also refuses it', async () => {
  const live = onePaymentFixture(); live.member.stripe_customer_id = 'cus_existing';
  live.member.state = beginCycle(emptyBillingState(), { id: CYCLE, startedAt: iso(T - DAY) });
  live.subscriptions.push({ id: 'sub_live', livemode: false, customer: 'cus_existing', status: 'active', metadata: { user_id: USER, cycle_id: CYCLE },
    items: { has_more: false, data: [{ price: { id: config.priceId }, quantity: 1 }] } });
  await assert.rejects(start(live), /billing is already in progress/);
  assert.equal(live.purchases.length, 0);
  // Any other page of this customer's that could still take a payment.
  const page = onePaymentFixture(); page.member.stripe_customer_id = 'cus_existing';
  page.sessions.set('cs_test_other', { id: 'cs_test_other', customer: 'cus_existing', status: 'open', mode: 'subscription', metadata: {} });
  await assert.rejects(start(page), /billing is already in progress/);
  assert.equal(page.purchases.length, 0);
});

test('a page that ran out of time, or was agreed under older wording, is ended before another is opened', async () => {
  const late = await opened();
  late.f.now += 58 * 60000;
  const again = await start(late.f);
  assert.notEqual(again.url, late.url);
  assert.equal(late.f.sessions.get(late.session.id).status, 'expired', 'the first page can no longer take a payment');
  assert.deepEqual(late.f.purchases.map(p => p.status), ['expired', 'open']);
  const old = await opened();
  old.f.purchases[0].terms_version = 'firstpass-one-payment-step1-v0';
  old.f.sessions.get(old.session.id).metadata.one_payment_terms = 'firstpass-one-payment-step1-v0';
  const fresh = await start(old.f);
  assert.notEqual(fresh.url, old.url);
  assert.equal(old.f.sessions.get(old.session.id).status, 'expired');
  assert.equal(old.f.purchases.at(-1).terms_version, ONE_PAYMENT_TERMS_VERSION);
  // So is one agreed at another amount, or for another span.
  for (const [field, key, value] of [['amount_cents', 'amount_cents', AMOUNT - 1000], ['access_days', 'access_days', 365]]) {
    const o = await opened();
    o.f.purchases[0][field] = value; o.f.sessions.get(o.session.id).metadata[key] = String(value);
    assert.notEqual((await start(o.f)).url, o.url, field);
    assert.equal(o.f.sessions.get(o.session.id).status, 'expired', field);
    assert.deepEqual(o.f.purchases.map(p => [p.status, p[field]]), [['expired', value], ['open', field === 'amount_cents' ? AMOUNT : ONE_PAYMENT_DAYS]]);
  }
  // Stripe's own expiry, with no event to say so, is found the same way.
  const gone = await opened();
  gone.f.sessions.get(gone.session.id).status = 'expired'; gone.f.now += 2 * 3600000;
  assert.match((await start(gone.f)).url, /cs_test_/);
  assert.deepEqual(gone.f.purchases.map(p => p.status), ['expired', 'open']);
});

test('a Checkout response that was lost is picked up again, never doubled', async () => {
  const f = onePaymentFixture();
  f.failRpc = name => name === 'link_billing_one_payment_session';
  await assert.rejects(start(f));
  assert.equal(f.sessions.size, 1); assert.equal(f.purchases[0].session_id, null, 'the page exists at Stripe but was never recorded');
  f.failRpc = null;
  // The customer's other pages (an earlier attempt, a monthly page) are not it.
  const lost = [...f.sessions.values()][0];
  f.sessions.set('cs_test_earlier', { ...structuredClone(lost), id: 'cs_test_earlier', status: 'expired', url: null,
    metadata: { ...lost.metadata, one_payment_attempt: '99999999-9999-4999-8999-999999999999' } });
  f.sessions.set('cs_test_monthly', { ...structuredClone(lost), id: 'cs_test_monthly', mode: 'subscription', status: 'expired', url: null,
    metadata: { user_id: USER, firstpass_plan: 'firstpass-step1-v1' } });
  const { url } = await start(f);
  assert.equal(f.count('checkout.create'), 1, 'the same page is found, not a second one made');
  assert.equal(url, lost.url); assert.equal(f.purchases.length, 1);
  assert.equal(f.purchases[0].session_id, lost.id);
  // And if Stripe never made the page at all, the same attempt is carried on.
  const g = onePaymentFixture(); g.failCheckout = true;
  await assert.rejects(start(g));
  assert.equal(g.sessions.size, 0); assert.equal(g.purchases.length, 1);
  g.failCheckout = false;
  await start(g);
  assert.equal(g.purchases.length, 1, 'one attempt'); assert.equal(g.sessions.size, 1);
  assert.equal(g.count('customers.create'), 1, 'the customer made on the first try is kept');
  // A customer made at Stripe but never recorded is asked for again under the
  // same key, so it is the same customer and not a second one.
  const h = onePaymentFixture(); h.failRpc = name => name === 'link_billing_one_payment_customer';
  await assert.rejects(start(h));
  assert.equal(h.member.stripe_customer_id, null); assert.equal(h.sessions.size, 0);
  h.failRpc = null;
  await start(h);
  assert.equal(h.count('customers.create'), 2);
  assert.deepEqual(h.calls.filter(c => c.method === 'customers.create').map(c => c.args[1].idempotencyKey),
    Array(2).fill(`firstpass-customer-${USER}-${h.purchases[0].attempt}`));
  assert.equal(h.member.stripe_customer_id, 'cus_new1'); assert.equal(h.purchases.length, 1); assert.equal(h.sessions.size, 1);
});

test('a confirmed payment gives full access for 730 days from the payment, recorded with its event', async () => {
  const { f, session, intent, purchase } = await bought();
  f.now += 90000;
  const event = f.sessionEvent('checkout.session.completed', session.id);
  await deliver(f, event);
  const paidAt = f.now;
  assert.deepEqual(access(f), { full: true, until: iso(paidAt + SPAN_MS), paymentsLeft: 4, cycleId: null });
  assert.equal(SPAN_MS, 730 * DAY);
  assert.deepEqual(f.member.state.passes, [{ id: intent.id, paidAt: iso(paidAt), expiresAt: iso(paidAt + SPAN_MS), status: 'paid' }]);
  assert.deepEqual(f.member.state.cycles, []); assert.deepEqual(f.member.state.invoices, [], 'no monthly cycle or invoice is invented');
  assert.equal(f.events.has(event.id), true);
  assert.deepEqual({ status: purchase.status, intent: purchase.payment_intent_id }, { status: 'paid', intent: intent.id });
  const plan = await planFor(f.db, USER, f.now, true, ON);
  assert.equal(plan.full, true); assert.equal(plan.source, 'one_payment'); assert.equal(plan.canCheckout, false); assert.equal(plan.paymentState, null);
  assert.equal(access({ member: f.member, now: paidAt + SPAN_MS - 1 }).full, true, 'the last moment of day 730');
  assert.equal(access({ member: f.member, now: paidAt + SPAN_MS }).full, false, 'and not a moment more');
  assertUntouched(f);
  assert.equal(f.rpcNames().includes('settle_billing_one_payment'), true);
});

test('a payment reported again, by the same event or a different one, is granted exactly once', async () => {
  const { f, session, intent } = await bought();
  const first = f.sessionEvent('checkout.session.completed', session.id);
  await deliver(f, first);
  const granted = structuredClone(f.member.state), until = access(f).until, version = f.member.version;
  // The same delivery again: recognised by its event and not processed at all.
  f.now += 3 * DAY;
  await deliver(f, first);
  assert.deepEqual(f.member.state, granted); assert.equal(f.member.version, version);
  // Stripe redelivers under new event identities, days later, three times.
  for (const type of ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.completed']) {
    f.now += 5 * DAY;
    await deliver(f, f.sessionEvent(type, session.id));
    assert.equal(f.member.state.passes.length, 1, 'still one pass');
    assert.deepEqual(f.member.state, granted, 'the ledger did not change');
    assert.equal(access(f).until, until, 'the access did not move or grow');
  }
  assert.deepEqual(f.purchases.map(p => [p.status, p.payment_intent_id, p.paid_at]), [['paid', intent.id, granted.passes[0].paidAt]]);
  // The buyer pressing the button on a page they already paid on is the same.
  const again = await bought();
  assert.deepEqual(await start(again.f), { settled: true });
  const once = structuredClone(again.f.member.state);
  again.f.now += DAY;
  await deliver(again.f, again.f.sessionEvent('checkout.session.completed', again.session.id));
  assert.deepEqual(again.f.member.state, once);
  assert.equal(again.f.member.state.passes.length, 1);
});

// Each refusal below names the check that makes it. A case that would only be
// caught further down the line, or by the database, fails here: the gate being
// tested is the one in front.
const COMPLETION = /invalid one-payment session/, OWNER = /one-payment session owner changed/;
const SESSION = /session does not match the one-payment purchase/, PAYMENT = /payment does not match the one-payment purchase/;
const PRICE_CHANGED = /unexpected one-payment price/;
async function refused(label, change, error) {
  const b = await bought();
  // The event carries the page as it was; settling reads it afresh.
  const event = b.f.sessionEvent('checkout.session.completed', b.session.id);
  change(b);
  await assert.rejects(deliver(b.f, event), error, label);
  assert.equal(access(b.f).full, false, `${label}: no access`);
  assert.deepEqual(b.f.member.state, emptyBillingState(), `${label}: nothing in the ledger`);
  assert.equal(b.f.events.has(event.id), false, `${label}: the delivery stays retryable`);
  assert.equal(b.f.purchases[0].status, 'open', `${label}: the purchase is not marked paid`);
  assert.equal(b.f.rpcNames().includes('settle_billing_one_payment'), false, `${label}: refused before anything is written`);
}

test('the page paid on must be the agreed amount, in US dollars, for one unit of the exact price', async () => {
  const line = b => b.session.line_items.data[0], totals = b => b.session.total_details;
  await refused('a smaller total', b => { b.session.amount_total = 1500; }, SESSION);
  await refused('a larger total', b => { b.session.amount_total = 6490; }, SESSION);
  await refused('tax added on top', b => { b.session.amount_subtotal = 5400; }, SESSION);
  await refused('another currency', b => { b.session.currency = 'eur'; }, SESSION);
  await refused('no payment was needed', b => { b.session.payment_status = 'no_payment_required'; }, SESSION);
  await refused('a discount', b => { totals(b).amount_discount = 100; }, SESSION);
  await refused('a discount object', b => { b.session.discounts = [{ coupon: 'half' }]; }, SESSION);
  await refused('a shipping cost', b => { b.session.shipping_cost = { amount_total: 0 }; }, SESSION);
  await refused('a shipping amount', b => { totals(b).amount_shipping = 500; }, SESSION);
  await refused('no totals', b => { b.session.total_details = null; }, SESSION);
  await refused('tax larger than the price', b => { totals(b).amount_tax = 6000; line(b).amount_tax = 6000; }, SESSION);
  await refused('negative tax', b => { totals(b).amount_tax = -1; line(b).amount_tax = -1; }, SESSION);
  await refused('fractional tax', b => { totals(b).amount_tax = 12.5; line(b).amount_tax = 12.5; }, SESSION);
  await refused('no tax figure', b => { totals(b).amount_tax = null; line(b).amount_tax = null; }, SESSION);
  await refused('tax that does not add up', b => { totals(b).amount_tax = 400; }, SESSION);
  await refused('another price', b => { line(b).price.id = 'price_fixture'; }, SESSION);
  await refused('two units', b => { line(b).quantity = 2; }, SESSION);
  await refused('two lines', b => { b.session.line_items.data.push(structuredClone(line(b))); }, SESSION);
  await refused('more lines than were read', b => { b.session.line_items.has_more = true; }, SESSION);
  await refused('no lines returned', b => { delete b.session.line_items; }, SESSION);
  await refused('an empty line', b => { b.session.line_items.data = [null]; }, SESSION);
  await refused('a line in another currency', b => { line(b).currency = 'eur'; }, SESSION);
  await refused('a line total that differs', b => { line(b).amount_total = 100; }, SESSION);
  await refused('a line subtotal that differs', b => { line(b).amount_subtotal = 5400; }, SESSION);
  await refused('a line discount', b => { line(b).amount_discount = 100; }, SESSION);
  await refused('a nonsense local amount', b => { b.session.presentment_details = { presentment_amount: 0, presentment_currency: 'eur' }; }, SESSION);
  await refused('a nonsense local currency', b => { b.session.presentment_details = { presentment_amount: 5471, presentment_currency: 'EURO' }; }, SESSION);
  await refused('a page that is not complete', b => { b.session.status = 'open'; }, /one-payment checkout is not complete/);
});

test('a paid page that fails a check is never paid for a second time, during its hour or long after it', async () => {
  // The buyer paid, but what Stripe reports is not what was agreed, so the
  // payment is not confirmed and no alert is raised for it. Pressing the
  // button again must try that same payment and must never open another page.
  const b = await bought();
  b.session.amount_total = 1500;
  for (const after of [0, 30 * MINUTE, 2 * 60 * MINUTE, 30 * DAY]) {
    b.f.now = T + after;
    const pages = b.f.count('checkout.create'), attempts = b.f.count('db.reserve_billing_one_payment');
    await assert.rejects(start(b.f), SESSION, `${after} ms after opening`);
    assert.equal(b.f.count('checkout.create'), pages, 'no second page');
    assert.equal(b.f.count('db.reserve_billing_one_payment'), attempts, 'no second attempt');
    assert.equal(b.f.count('checkout.expire'), 0, 'the page that was paid on is left as it is');
    assert.equal(b.f.sessions.size, 1);
    assert.deepEqual(b.f.purchases.map(p => p.status), ['open']);
    assert.equal(access(b.f).full, false);
  }
  // Once Stripe reports the agreed payment, the same press confirms it.
  b.session.amount_total = AMOUNT;
  assert.deepEqual(await start(b.f), { settled: true });
  assert.equal(access(b.f).full, true);
  assert.deepEqual(b.f.purchases.map(p => p.status), ['paid']);
  assert.equal(b.f.count('checkout.create'), 1, 'one page, one payment');
});

test('the page must be this account\'s own attempt, under Managed Payments', async () => {
  // What the fresh read of the page itself must show before anything else.
  await refused('another mode', b => { b.session.livemode = true; }, COMPLETION);
  await refused('a page under another identity', b => { b.session.id = 'cs_test_swapped'; }, COMPLETION);
  await refused('a page that lost its marker', b => { b.session.metadata.firstpass_offer = 'something-else'; }, COMPLETION);
  await refused('a page in another Checkout mode', b => { b.session.mode = 'subscription'; }, COMPLETION);
  await refused('no account named', b => { delete b.session.metadata.user_id; }, COMPLETION);
  await refused('no attempt named', b => { delete b.session.metadata.one_payment_attempt; }, COMPLETION);
  await refused('a malformed attempt', b => { b.session.metadata.one_payment_attempt = 'not-an-attempt'; }, COMPLETION);
  await refused('no customer', b => { b.session.customer = null; }, COMPLETION);
  // Then whose customer it is, and whether the database knows the attempt.
  await refused('a customer bound to another account', b => { b.session.metadata.user_id = OTHER; b.session.client_reference_id = OTHER; }, /one-payment customer mismatch/);
  await refused('an attempt the database has never recorded', b => { b.session.metadata.one_payment_attempt = '99999999-9999-4999-8999-999999999999'; }, /one-payment attempt is unknown/);
  await refused('another account\'s attempt', b => { b.f.purchases[0].user_id = OTHER; }, /one-payment attempt is unknown/);
  // Then that the page and the recorded attempt describe the same purchase.
  await refused('not under Managed Payments', b => { b.session.managed_payments = { enabled: false }; }, OWNER);
  await refused('Managed Payments not stated', b => { b.session.managed_payments = null; }, OWNER);
  await refused('another account in the reference', b => { b.session.client_reference_id = OTHER; }, OWNER);
  await refused('other terms than were agreed', b => { b.session.metadata.one_payment_terms = 'firstpass-one-payment-step1-v0'; }, OWNER);
  await refused('another amount than was agreed', b => { b.f.purchases[0].amount_cents = AMOUNT - 1000; }, OWNER);
  await refused('another span than was agreed', b => { b.f.purchases[0].access_days = 365; }, OWNER);
  await refused('a subscription attached', b => { b.session.subscription = 'sub_unexpected'; }, OWNER);
  await refused('a saved-card setup attached', b => { b.session.setup_intent = 'seti_unexpected'; }, OWNER);
  await refused('a different page than the one recorded', b => { b.f.purchases[0].session_id = 'cs_test_other'; }, OWNER);
});

test('the payment and the charge behind the page must be the same full payment', async () => {
  const shown = { presentment_amount: 5471, presentment_currency: 'eur' };
  await refused('no payment', b => { b.session.payment_intent = null; }, /one-payment session has no payment/);
  await refused('a payment with no charge', b => { b.intent.latest_charge = null; }, /one-payment payment has no charge/);
  await refused('a payment for less', b => { b.intent.amount = 1500; }, PAYMENT);
  await refused('a payment not received in full', b => { b.intent.amount_received = 5800; }, PAYMENT);
  await refused('a payment that has not succeeded', b => { b.intent.status = 'requires_capture'; }, PAYMENT);
  await refused('a payment in another currency', b => { b.intent.currency = 'eur'; }, PAYMENT);
  await refused('a payment by another customer', b => { b.intent.customer = 'cus_other'; }, PAYMENT);
  await refused('a payment outside Managed Payments', b => { b.intent.managed_payments = null; }, PAYMENT);
  await refused('a payment in another mode', b => { b.intent.livemode = true; }, PAYMENT);
  await refused('a charge for less', b => { b.charge.amount = 1500; }, PAYMENT);
  await refused('a charge that was not paid', b => { b.charge.paid = false; }, PAYMENT);
  await refused('a charge in another currency', b => { b.charge.currency = 'eur'; }, PAYMENT);
  await refused('a charge by another customer', b => { b.charge.customer = 'cus_other'; }, PAYMENT);
  await refused('a charge of another payment', b => { b.charge.payment_intent = 'pi_other'; }, PAYMENT);
  await refused('a charge in another mode', b => { b.charge.livemode = true; }, PAYMENT);
  await refused('a charge under another identity', b => { b.charge.id = 'ch_swapped'; }, PAYMENT);
  await refused('a nonsense local amount on the payment', b => { b.intent.presentment_details = { presentment_amount: 0, presentment_currency: 'eur' }; }, PAYMENT);
  await refused('a nonsense local amount on the charge', b => { b.charge.presentment_details = { presentment_amount: 5471, presentment_currency: 'eu' }; }, PAYMENT);
  await refused('local amounts that disagree', b => { b.intent.presentment_details = shown; b.charge.presentment_details = { ...shown, presentment_amount: 5000 }; }, PAYMENT);
  await refused('local currencies that disagree', b => { b.intent.presentment_details = shown; b.charge.presentment_details = { ...shown, presentment_currency: 'gbp' }; }, PAYMENT);
  // The price as it stands now must still be the price that was agreed.
  await refused('a price that became tax-exclusive', b => { b.f.price.tax_behavior = 'exclusive'; }, PRICE_CHANGED);
  await refused('a price that changed amount', b => { b.f.price.unit_amount = 9900; }, PRICE_CHANGED);
  await refused('a price that became a subscription', b => { b.f.price.type = 'recurring'; b.f.price.recurring = { interval: 'month' }; }, PRICE_CHANGED);
});

test('what the database hands back is checked before the ledger is touched', async () => {
  for (const [label, rewrite, error] of [
    ['another account\'s row', row => ({ ...row, user_id: '44444444-4444-4444-8444-444444444444' }), /one-payment identity changed/],
    ['another payment\'s row', row => ({ ...row, payment_intent_id: 'pi_other' }), /one-payment identity changed/],
    ['a row that is not settled', row => ({ ...row, status: 'open' }), /one-payment purchase is not settled/],
    ['a row with no payment time', row => ({ ...row, paid_at: null }), /one-payment purchase is not settled/],
    ['a row with no end', row => ({ ...row, access_until: null }), /one-payment purchase is not settled/],
    ['a row that ends before it starts', row => ({ ...row, access_until: row.paid_at }), /invalid pass period/],
  ]) {
    const b = await bought();
    b.f.rewriteRpc = (name, row) => name === 'settle_billing_one_payment' ? rewrite(row) : row;
    const event = b.f.sessionEvent('checkout.session.completed', b.session.id);
    await assert.rejects(deliver(b.f, event), error, label);
    assert.deepEqual(b.f.member.state, emptyBillingState(), label); assert.equal(b.f.events.has(event.id), false, label);
  }
});

test('a page is handed back, or made, only if it is this attempt\'s own', async () => {
  // The buyer presses the button again; the page on record is read afresh.
  for (const [label, change] of [
    ['another mode', o => { o.session.livemode = true; }],
    ['another Checkout mode', o => { o.session.mode = 'subscription'; }],
    ['not under Managed Payments', o => { o.session.managed_payments = { enabled: false }; }],
    ['another customer', o => { o.session.customer = 'cus_other'; }],
    ['no customer on either side', o => { o.session.customer = null; o.f.member.stripe_customer_id = null; }],
    ['another account in the reference', o => { o.session.client_reference_id = OTHER; }],
    ['no marker', o => { delete o.session.metadata.firstpass_offer; }],
    ['no metadata', o => { o.session.metadata = null; }],
    ['another account named', o => { o.session.metadata.user_id = OTHER; }],
    ['another attempt named', o => { o.session.metadata.one_payment_attempt = '99999999-9999-4999-8999-999999999999'; }],
    ['other terms', o => { o.session.metadata.one_payment_terms = 'firstpass-one-payment-step1-v0'; }],
    ['another amount', o => { o.session.metadata.amount_cents = String(AMOUNT - 1000); }],
    ['another span', o => { o.session.metadata.access_days = '365'; }],
    ['a subscription attached', o => { o.session.subscription = 'sub_unexpected'; }],
    ['a saved-card setup attached', o => { o.session.setup_intent = 'seti_unexpected'; }],
  ]) {
    const o = await opened();
    change(o);
    await assert.rejects(start(o.f), OWNER, label);
    assert.equal(o.f.count('checkout.create'), 1, `${label}: no second page`);
    assert.equal(o.f.count('checkout.expire'), 0, `${label}: nothing is ended on a page that is not ours`);
  }
  // A page Stripe made differently from the one asked for is never recorded or handed out.
  for (const [label, made, error] of [
    ['made in another mode', s => { s.livemode = true; }, OWNER],
    ['made outside Managed Payments', s => { s.managed_payments = { enabled: false }; }, OWNER],
    ['made for another customer', s => { s.customer = 'cus_other'; }, OWNER],
    ['made already closed', s => { s.status = 'expired'; }, /one-payment checkout unavailable/],
    ['made without an address', s => { s.url = null; }, /one-payment checkout unavailable/],
  ]) {
    const f = onePaymentFixture(); f.onCheckoutCreate = made;
    await assert.rejects(start(f), error, label);
    assert.equal(f.purchases[0].session_id, null, `${label}: not recorded`);
    assert.equal(f.rpcNames().includes('link_billing_one_payment_session'), false, label);
  }
  const wrongMode = onePaymentFixture(); wrongMode.onCustomerCreate = customer => { customer.livemode = true; };
  await assert.rejects(start(wrongMode), /customer mode mismatch/);
  assert.equal(wrongMode.member.stripe_customer_id, null); assert.equal(wrongMode.count('checkout.create'), 0);
  // The page is opened for exactly what the attempt recorded.
  const recorded = onePaymentFixture();
  recorded.rewriteRpc = (name, row) => name === 'reserve_billing_one_payment' ? { ...row, purchase: { ...row.purchase, price_id: 'price_recorded' } } : row;
  await start(recorded);
  assert.deepEqual(recorded.calls.find(c => c.method === 'checkout.create').args[0].line_items, [{ price: 'price_recorded', quantity: 1 }]);
  // An attempt someone else opened in the same instant is theirs.
  const raced = onePaymentFixture();
  raced.rewriteRpc = (name, row) => name === 'reserve_billing_one_payment' ? { ...row, created: false } : row;
  await assert.rejects(start(raced), /billing is already in progress/);
  assert.equal(raced.count('checkout.create'), 0);
  const misfiled = onePaymentFixture();
  misfiled.rewriteRpc = (name, row) => name === 'reserve_billing_one_payment' ? { ...row, purchase: { ...row.purchase, user_id: OTHER } } : row;
  await assert.rejects(start(misfiled), /billing is already in progress/);
  assert.equal(misfiled.count('checkout.create'), 0);
});

test('tax inside the price, and a price shown in another currency, are still the agreed payment', async () => {
  const taxed = await bought(undefined, { tax: 492 });
  await deliver(taxed.f, taxed.f.sessionEvent('checkout.session.completed', taxed.session.id));
  assert.equal(access(taxed.f).full, true);
  const local = await bought();
  const shown = { presentment_amount: 5471, presentment_currency: 'eur' };
  local.session.presentment_details = shown; local.intent.presentment_details = shown; local.charge.presentment_details = shown;
  await deliver(local.f, local.f.sessionEvent('checkout.session.completed', local.session.id));
  assert.equal(access(local.f).full, true, 'the US-dollar figures are what is checked');
  // A price taken off sale after the buyer agreed is still honoured.
  const archived = await bought(); archived.f.price.active = false;
  await deliver(archived.f, archived.f.sessionEvent('checkout.session.completed', archived.session.id));
  assert.equal(access(archived.f).full, true);
});

test('a delayed payment grants nothing until it succeeds, and a failed one lets the buyer start again', async () => {
  const slow = await bought(undefined, { paid: false });
  await deliver(slow.f, slow.f.sessionEvent('checkout.session.completed', slow.session.id));
  assert.equal(access(slow.f).full, false); assert.equal(slow.f.purchases[0].status, 'open');
  assert.equal((await planFor(slow.f.db, USER, slow.f.now, true, ON)).paymentState, 'pending');
  await assert.rejects(start(slow.f), /billing is already in progress/, 'no second payment while the first is processing');
  assert.equal(slow.f.count('db.reserve_billing_one_payment'), 1, 'refused on the page itself, before a second attempt is even asked for');
  slow.f.settleAsync(slow.session.id);
  await deliver(slow.f, slow.f.sessionEvent('checkout.session.async_payment_succeeded', slow.session.id));
  assert.equal(access(slow.f).full, true); assert.equal(slow.f.member.state.passes.length, 1);

  const failed = await bought(undefined, { paid: false });
  const event = failed.f.sessionEvent('checkout.session.async_payment_failed', failed.session.id);
  await deliver(failed.f, event);
  assert.equal(failed.f.purchases[0].status, 'failed'); assert.equal(access(failed.f).full, false);
  assert.equal(failed.f.events.has(event.id), true);
  const plan = await planFor(failed.f.db, USER, failed.f.now, true, ON);
  assert.equal(plan.paymentState, null); assert.equal(plan.canCheckout, true);
  assert.match((await start(failed.f)).url, /cs_test_/, 'a new attempt');
  assert.deepEqual(failed.f.purchases.map(p => p.status), ['failed', 'open']);
  assertUntouched(failed.f);
});

test('a full refund ends the access that payment bought, and nothing brings it back', async () => {
  const { f, session, charge, intent } = await bought();
  const paid = f.sessionEvent('checkout.session.completed', session.id);
  await deliver(f, paid);
  assert.equal(access(f).full, true);
  f.now += 3 * DAY;
  // Part of the money back is not a reversal, exactly as on the monthly plan.
  charge.amount_refunded = 2000;
  const partial = f.event('charge.refunded', { id: charge.id });
  await deliver(f, partial);
  assert.equal(access(f).full, true); assert.equal(f.purchases[0].status, 'paid'); assert.equal(f.events.has(partial.id), false);
  charge.amount_refunded = AMOUNT;
  const refund = f.event('charge.refunded', { id: charge.id });
  await deliver(f, refund);
  assert.deepEqual(access(f), { full: false, until: null, paymentsLeft: 4, cycleId: null });
  assert.deepEqual(f.member.state.passes.map(p => [p.id, p.status]), [[intent.id, 'refunded']], 'the pass is kept, marked refunded');
  assert.equal(f.purchases[0].status, 'refunded'); assert.equal(f.purchases[0].reversed_at, iso(f.now));
  assert.equal(f.events.has(refund.id), true);
  // A late or replayed "paid" for the same payment cannot undo it.
  f.now += DAY;
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  await deliver(f, f.sessionEvent('checkout.session.async_payment_succeeded', session.id));
  assert.equal(access(f).full, false); assert.equal(f.purchases[0].status, 'refunded');
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['refunded']);
  // The refund reported again changes nothing.
  await deliver(f, f.event('charge.refunded', { id: charge.id }));
  assert.equal(f.member.state.passes.length, 1);
  // Refunded access is over, so the account may buy again.
  const plan = await planFor(f.db, USER, f.now, true, ON);
  assert.equal(plan.full, false); assert.equal(plan.canCheckout, true); assert.equal(plan.offer, 'one_payment'); assert.equal(plan.source, null);
  assert.match((await start(f)).url, /cs_test_/);
  assertUntouched(f);
});

test('a refund already at Stripe when the payment is first confirmed is never granted', async () => {
  const { f, session, charge } = await bought();
  charge.amount_refunded = AMOUNT;
  // The refund's own event arrives first and finds no confirmed purchase yet.
  const early = f.event('charge.refunded', { id: charge.id });
  await deliver(f, early);
  assert.equal(f.events.has(early.id), false); assert.equal(f.purchases[0].status, 'open');
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(access(f).full, false); assert.equal(f.purchases[0].status, 'refunded');
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['refunded']);
  // The same for a dispute, which outranks a refund on the same charge.
  for (const refundedToo of [false, true]) {
    const d = await bought();
    d.charge.disputed = true; if (refundedToo) d.charge.amount_refunded = AMOUNT;
    await deliver(d.f, d.f.sessionEvent('checkout.session.completed', d.session.id));
    assert.equal(access(d.f).full, false); assert.equal(d.f.purchases[0].status, 'disputed');
    assert.deepEqual(d.f.member.state.passes.map(p => p.status), ['disputed']);
  }
});

test('a reversal written to the purchase but not yet to the ledger is finished by the next delivery', async () => {
  const { f, session, charge } = await bought();
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  // The dispute reaches the purchase row, then the ledger write fails.
  f.failRpc = name => name === 'commit_billing_state';
  const dispute = f.event('charge.dispute.created', { id: 'dp_1', charge: charge.id });
  await assert.rejects(deliver(f, dispute), /fixture write failed/);
  assert.equal(f.purchases[0].status, 'disputed'); assert.equal(access(f).full, true, 'the ledger has not caught up yet');
  assert.equal(f.events.has(dispute.id), false, 'so the delivery is retried');
  f.failRpc = null;
  // Whatever Stripe reports next about this payment, even a replayed "paid",
  // the ledger is brought into line with the purchase row and never past it.
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(access(f).full, false);
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['disputed']);
  await deliver(f, dispute);
  assert.equal(f.events.has(dispute.id), true); assert.equal(f.member.state.passes.length, 1);
});

test('a dispute ends the access too, and outranks a refund', async () => {
  const { f, session, charge } = await bought();
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  charge.disputed = true;
  const dispute = f.event('charge.dispute.created', { id: 'dp_1', charge: charge.id });
  await deliver(f, dispute);
  assert.equal(access(f).full, false); assert.equal(f.purchases[0].status, 'disputed');
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['disputed']); assert.equal(f.events.has(dispute.id), true);
  const r = await bought();
  await deliver(r.f, r.f.sessionEvent('checkout.session.completed', r.session.id));
  r.charge.amount_refunded = AMOUNT;
  await deliver(r.f, r.f.event('charge.refunded', { id: r.charge.id }));
  await deliver(r.f, r.f.event('charge.dispute.created', { id: 'dp_2', charge: r.charge.id }));
  assert.equal(r.f.purchases[0].status, 'disputed'); assert.deepEqual(r.f.member.state.passes.map(p => p.status), ['disputed']);
  await deliver(r.f, r.f.event('charge.refunded', { id: r.charge.id }));
  assert.equal(r.f.purchases[0].status, 'disputed', 'a refund after a dispute does not downgrade it');
  assertUntouched(r.f);
});

test('a refund is refused if the charge is not this purchase\'s own', async () => {
  for (const [label, change] of [['another customer', b => { b.charge.customer = 'cus_other'; }], ['another amount', b => { b.charge.amount = 1500; b.charge.amount_refunded = 1500; }],
    ['another currency', b => { b.charge.currency = 'eur'; }], ['another charge of the same payment', b => { b.f.purchases[0].charge_id = 'ch_other'; }]]) {
    const b = await bought();
    await deliver(b.f, b.f.sessionEvent('checkout.session.completed', b.session.id));
    b.charge.amount_refunded = b.charge.amount; change(b);
    const event = b.f.event('charge.refunded', { id: b.charge.id });
    await assert.rejects(deliver(b.f, event), /charge does not match the one-payment purchase/, label);
    assert.equal(access(b.f).full, true, label); assert.equal(b.f.events.has(event.id), false, label);
  }
});

test('the invoice Managed Payments issues for a one-time payment changes nothing', async () => {
  const { f, session, charge, intent } = await bought();
  // Stripe, as merchant of record, issues an invoice with no subscription.
  const invoice = { id: 'in_onetime', livemode: false, customer: f.member.stripe_customer_id, status: 'paid', currency: 'usd', amount_paid: AMOUNT,
    total: AMOUNT, metadata: {}, parent: null, lines: { has_more: false, data: [] } };
  f.invoices.push(invoice); f.invoicePayments.push({ id: 'inpay_1', invoice: invoice.id, payment: { type: 'payment_intent', payment_intent: intent.id } });
  for (const type of ['invoice.created', 'invoice.updated', 'invoice.paid']) {
    const event = f.event(type, { id: invoice.id });
    await deliver(f, event);
    assert.equal(f.events.has(event.id), false, `${type} is ignored`); assert.equal(access(f).full, false);
  }
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(access(f).full, true);
  // The account's Stripe history now holds that invoice. A monthly Checkout's
  // provider check must not mistake it for unsettled monthly billing, and the
  // refund must still be found through the payment.
  charge.amount_refunded = AMOUNT;
  await deliver(f, f.event('charge.refunded', { id: charge.id }));
  assert.equal(access(f).full, false); assert.equal(f.purchases[0].status, 'refunded');
  await assert.doesNotReject(start(f), 'the invoice does not read as billing in progress');
  // A fraud warning on the charge is Stripe's to act on. It is not recorded as
  // a billing alert, so it cannot close the purchase-health gate.
  const warning = f.event('radar.early_fraud_warning.created', { id: 'issfr_1', charge: charge.id });
  await deliver(f, warning);
  assert.equal(f.events.has(warning.id), false);
  assertUntouched(f);
});

test('a payment for an account that is gone, or for a page that is not ours, is left alone', async () => {
  const deleted = await bought(); deleted.f.member.deleting = true;
  const event = deleted.f.sessionEvent('checkout.session.completed', deleted.session.id);
  await deliver(deleted.f, event);
  assert.deepEqual(deleted.f.member.state, emptyBillingState()); assert.equal(deleted.f.events.has(event.id), false);
  const unknown = await bought(); unknown.f.member.stripe_customer_id = 'cus_rebound';
  await deliver(unknown.f, unknown.f.sessionEvent('checkout.session.completed', unknown.session.id));
  assert.deepEqual(unknown.f.member.state, emptyBillingState());
  // A payment-mode page without the marker is not a firstpass purchase.
  const other = onePaymentFixture(); other.member.stripe_customer_id = 'cus_existing';
  const foreign = { id: 'cs_test_foreign', mode: 'payment', status: 'complete', payment_status: 'paid', customer: 'cus_existing', metadata: { user_id: USER } };
  assert.equal(isOnePaymentSession(foreign), false);
  assert.equal(isOnePaymentSession({ mode: 'subscription', metadata: { firstpass_offer: ONE_PAYMENT_MARKER } }), false);
  await deliver(other, other.event('checkout.session.completed', foreign));
  assert.deepEqual(other.calls.map(c => c.method), ['db.select.billing_events'], 'ignored exactly as before');
  // A marked page whose attempt the database has never heard of is an error, not a grant.
  const forged = await bought(); forged.f.purchases.length = 0;
  await assert.rejects(deliver(forged.f, forged.f.sessionEvent('checkout.session.completed', forged.session.id)), /one-payment attempt is unknown/);
  assert.deepEqual(forged.f.member.state, emptyBillingState());
});

test('settling reads the page afresh from Stripe, never the event\'s own copy', async () => {
  const { f, session } = await bought();
  const event = f.sessionEvent('checkout.session.completed', session.id);
  // A forged or stale snapshot claiming a different amount is irrelevant: only the id is used.
  event.data.object.amount_total = 1; event.data.object.payment_status = 'paid';
  await deliver(f, event);
  assert.equal(access(f).full, true);
  const read = f.calls.find(c => c.method === 'checkout.retrieve');
  assert.deepEqual(read.args, [session.id, { expand: ['line_items'] }]);
  assert.equal(await settleOnePaymentSession(f.db, f.stripe, config, session.id), USER);
});

test('deleting an account ends any one-payment page still open, and only that', async () => {
  const { f, session } = await opened();
  f.sessions.set('cs_test_monthly', { id: 'cs_test_monthly', customer: f.member.stripe_customer_id, status: 'open', mode: 'subscription', livemode: false, metadata: { user_id: USER, firstpass_plan: 'firstpass-step1-v1' } });
  await assert.rejects(closeOnePaymentForDeletion(f.db, f.stripe, f.member), /not reserved/);
  f.member.deleting = true;
  await closeOnePaymentForDeletion(f.db, f.stripe, f.member);
  assert.equal(f.sessions.get(session.id).status, 'expired');
  assert.equal(f.sessions.get('cs_test_monthly').status, 'open', 'the monthly page is the monthly stop\'s to end');
  // An attempt whose customer was never recorded has no page to end.
  const bare = onePaymentFixture(); bare.failRpc = name => name === 'link_billing_one_payment_customer';
  await assert.rejects(start(bare));
  bare.failRpc = null; bare.member.deleting = true;
  await closeOnePaymentForDeletion(bare.db, bare.stripe, bare.member);
  assert.equal(bare.count('checkout.list'), 0);
  // With no attempt open, deletion asks Stripe for nothing more.
  const none = onePaymentFixture(); none.member.stripe_customer_id = 'cus_existing'; none.member.deleting = true;
  await closeOnePaymentForDeletion(none.db, none.stripe, none.member);
  assert.equal(none.count('checkout.list'), 0);
});

test('a payment confirmed before its page was recorded is still granted, once', async () => {
  const { f, session } = await opened();
  // The request that opened Checkout never got as far as recording the page.
  f.purchases[0].session_id = null;
  const { intent } = f.pay(session.id);
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(access(f).full, true);
  assert.deepEqual([f.purchases[0].status, f.purchases[0].session_id, f.purchases[0].payment_intent_id], ['paid', session.id, intent.id]);
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(f.member.state.passes.length, 1);
});

test('a delayed payment reported as failed is closed only if it really was not paid', async () => {
  // A "failed" can cross with a success. The page is read afresh, and a paid page is confirmed.
  const crossed = await bought();
  const event = crossed.f.sessionEvent('checkout.session.async_payment_failed', crossed.session.id);
  await deliver(crossed.f, event);
  assert.equal(access(crossed.f).full, true); assert.equal(crossed.f.purchases[0].status, 'paid'); assert.equal(crossed.f.events.has(event.id), true);
  // Otherwise the same ownership gate stands in front of closing anything.
  for (const [label, change, error] of [
    ['a page under another identity', b => { b.session.id = 'cs_test_swapped'; }, COMPLETION],
    ['a page that lost its marker', b => { b.session.metadata.firstpass_offer = 'something-else'; }, COMPLETION],
    ['a customer bound to another account', b => { b.session.metadata.user_id = OTHER; b.session.client_reference_id = OTHER; }, /one-payment customer mismatch/],
    ['an attempt the database has never recorded', b => { b.session.metadata.one_payment_attempt = '99999999-9999-4999-8999-999999999999'; }, /one-payment attempt is unknown/],
    ['another amount than was agreed', b => { b.f.purchases[0].amount_cents = AMOUNT - 1000; }, OWNER],
  ]) {
    const b = await bought(undefined, { paid: false });
    const failed = b.f.sessionEvent('checkout.session.async_payment_failed', b.session.id);
    change(b);
    await assert.rejects(deliver(b.f, failed), error, label);
    assert.equal(b.f.purchases[0].status, 'open', label); assert.equal(b.f.events.has(failed.id), false, label);
  }
  // An account that is gone, or going, is left as it is.
  for (const gone of [b => { b.f.member.deleting = true; }, b => { b.f.memberGone = true; }]) {
    const b = await bought(undefined, { paid: false });
    const failed = b.f.sessionEvent('checkout.session.async_payment_failed', b.session.id);
    gone(b);
    await deliver(b.f, failed);
    assert.equal(b.f.purchases[0].status, 'open'); assert.equal(b.f.events.has(failed.id), false);
  }
});

test('a database read that fails is an error, never an empty answer', async () => {
  const b = await bought();
  const event = b.f.sessionEvent('checkout.session.completed', b.session.id);
  b.f.failRead = table => table === 'memberships';
  await assert.rejects(deliver(b.f, event), /fixture read failed/);
  b.f.failRead = table => table === 'billing_one_payment_purchases';
  await assert.rejects(deliver(b.f, event), /fixture read failed/);
  assert.deepEqual(b.f.member.state, emptyBillingState());
  await assert.rejects(planFor(b.f.db, USER, b.f.now, true, ON), /fixture read failed/, 'no offer is shown that could not be checked');
  await assert.rejects(start(b.f), /fixture read failed/);
  b.f.failRead = null;
  await deliver(b.f, event);
  assert.equal(access(b.f).full, true, 'the same delivery succeeds once the database answers');
});

test('a refund or dispute that is not a one-payment purchase\'s is passed over', async () => {
  // Some other charge of the account's, while an attempt is open.
  const o = await opened();
  const other = { id: 'ch_other', livemode: false, paid: true, currency: 'usd', amount: 1500, amount_refunded: 1500, disputed: false,
    customer: o.f.member.stripe_customer_id, payment_intent: null };
  o.f.charges.set(other.id, other);
  const stray = o.f.event('charge.refunded', { id: other.id });
  await deliver(o.f, stray);
  assert.equal(o.f.events.has(stray.id), false); assert.equal(o.f.purchases[0].status, 'open');
  // A payment the database has never recorded.
  o.f.charges.set('ch_unknown', { ...other, id: 'ch_unknown', payment_intent: 'pi_unknown' });
  await deliver(o.f, o.f.event('charge.dispute.created', { id: 'dp_unknown', charge: 'ch_unknown' }));
  await deliver(o.f, o.f.event('charge.refunded', { id: 'ch_unknown' }));
  assert.equal(o.f.purchases[0].status, 'open'); assert.deepEqual(o.f.member.state, emptyBillingState());
  // An account that is gone, or going: nothing is written for it.
  for (const gone of [b => { b.f.member.deleting = true; }, b => { b.f.memberGone = true; }]) {
    const b = await bought();
    await deliver(b.f, b.f.sessionEvent('checkout.session.completed', b.session.id));
    b.charge.amount_refunded = AMOUNT; gone(b);
    const refund = b.f.event('charge.refunded', { id: b.charge.id });
    await deliver(b.f, refund);
    assert.equal(b.f.events.has(refund.id), false); assert.equal(b.f.purchases[0].status, 'paid');
  }
});

test('the reversal holds the charge to the purchase itself, whoever calls it', async () => {
  const settled = async () => {
    const b = await bought();
    await deliver(b.f, b.f.sessionEvent('checkout.session.completed', b.session.id));
    b.charge.amount_refunded = AMOUNT;
    return b;
  };
  for (const [label, change] of [
    ['another mode', b => { b.charge.livemode = true; }],
    ['no customer on either side', b => { b.charge.customer = null; b.f.member.stripe_customer_id = null; }],
    ['a purchase with no page on record', b => { b.f.purchases[0].session_id = null; }],
    ['part of the money', b => { b.charge.amount_refunded = AMOUNT - 1; }],
  ]) {
    const b = await settled(); change(b);
    await assert.rejects(reverseOnePaymentCharge(b.f.db, config, structuredClone(b.charge), 'refunded', 'evt_direct'), /charge does not match the one-payment purchase/, label);
    assert.equal(access(b.f).full, true, label); assert.equal(b.f.purchases[0].status, 'paid', label); assert.equal(b.f.events.has('evt_direct'), false, label);
  }
  // A dispute does not wait for money to move back.
  const d = await settled(); d.charge.amount_refunded = 0;
  assert.equal(await reverseOnePaymentCharge(d.f.db, config, structuredClone(d.charge), 'disputed', 'evt_dispute'), USER);
  assert.equal(access(d.f).full, false); assert.equal(d.f.events.has('evt_dispute'), true);
  // A charge with no payment behind it is not a purchase.
  assert.equal(await reverseOnePaymentCharge(d.f.db, config, { ...structuredClone(d.charge), payment_intent: null }, 'refunded', 'evt_none'), null);
});

test('an attempt whose page cannot be found is carried on only while it is still good', async () => {
  const unanswered = async () => { const f = onePaymentFixture(); f.failCheckout = true; await assert.rejects(start(f)); f.failCheckout = false; return f; };
  // Checkout never answered and the wording has changed since: closed, and a new attempt opened.
  const stale = await unanswered(); stale.purchases[0].terms_version = 'firstpass-one-payment-step1-v0';
  await start(stale);
  assert.deepEqual(stale.purchases.map(p => [p.status, p.terms_version]), [['expired', 'firstpass-one-payment-step1-v0'], ['open', ONE_PAYMENT_TERMS_VERSION]]);
  // Or the price on sale is no longer the one that attempt agreed to.
  const repriced = await unanswered(); repriced.purchases[0].price_id = 'price_earlier';
  await start(repriced);
  assert.deepEqual(repriced.purchases.map(p => [p.status, p.price_id]), [['expired', 'price_earlier'], ['open', PRICE]]);
  // Stripe needs half an hour of life on a new page. With 35 minutes left the
  // attempt is closed; with a moment more it is carried on.
  const short = await unanswered(); short.now += 25 * MINUTE;
  await start(short);
  assert.deepEqual(short.purchases.map(p => p.status), ['expired', 'open']);
  assert.equal(Date.parse(short.purchases[1].expires_at) - short.now, 60 * MINUTE, 'the new attempt has its own full hour');
  const enough = await unanswered(); enough.now += 25 * MINUTE - 1;
  await start(enough);
  assert.deepEqual(enough.purchases.map(p => p.status), ['open']);
  // Two pages for one attempt cannot be told apart, so neither is used.
  const twin = await opened(); twin.f.purchases[0].session_id = null;
  twin.f.sessions.set('cs_test_twin', { ...structuredClone(twin.session), id: 'cs_test_twin' });
  await assert.rejects(start(twin.f), /one-payment Checkout outcome is unresolved/);
  assert.equal(twin.f.count('checkout.create'), 1);
});

test('a page is handed back only while it is open, has an address and has time left', async () => {
  // Five minutes is the least a buyer is sent back to.
  const edge = await opened(); edge.f.now += 55 * MINUTE - 1;
  assert.deepEqual(await start(edge.f), { url: edge.url });
  edge.f.now += 1;
  assert.notEqual((await start(edge.f)).url, edge.url);
  assert.equal(edge.f.sessions.get(edge.session.id).status, 'expired');
  const noAddress = await opened(); noAddress.session.url = null;
  assert.match((await start(noAddress.f)).url, /^https:/);
  assert.equal(noAddress.f.sessions.get(noAddress.session.id).status, 'expired');
  const closed = await opened(); closed.session.status = 'expired';
  assert.notEqual((await start(closed.f)).url, closed.url, 'a closed page is never handed back, even with its address');
  assert.deepEqual(closed.f.purchases.map(p => p.status), ['expired', 'open']);
  // If Stripe will not end the old page, no second page is opened beside it.
  const stuck = await opened(); stuck.f.now += 58 * MINUTE; stuck.f.expireLeavesOpen = true;
  await assert.rejects(start(stuck.f), /one-payment Checkout outcome is unresolved/);
  assert.deepEqual(stuck.f.purchases.map(p => p.status), ['open']); assert.equal(stuck.f.count('checkout.create'), 1);
});

test('the plan a signed-in account sees follows the switch, the open page and the payment', async () => {
  const f = onePaymentFixture();
  const off = await planFor(f.db, USER, f.now, true, {});
  assert.equal(off.offer, 'capped'); assert.equal(off.canCheckout, true);
  assert.equal(f.tablesRead().includes('billing_one_payment_purchases'), false, 'with the switch off the purchase record is never read');
  const on = await planFor(f.db, USER, f.now, true, ON);
  assert.equal(on.offer, 'one_payment'); assert.equal(on.canCheckout, true); assert.equal(on.canResumeCheckout, false); assert.equal(on.paymentState, null);
  const { session } = await opened(f);
  const waiting = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([waiting.paymentState, waiting.canCheckout, waiting.canResumeCheckout, waiting.canStop], ['pending', false, true, false]);
  // Once its hour is up the way back is gone and the offer returns. The
  // database's clock decides, as it does for access.
  const openedAt = f.now;
  for (const [after, expected] of [[60 * MINUTE - 1, ['pending', false, true]], [60 * MINUTE, [null, true, false]]]) {
    f.now = openedAt + after;
    const then = await planFor(f.db, USER, openedAt, true, ON);
    assert.deepEqual([then.paymentState, then.canCheckout, then.canResumeCheckout], expected, `${after} ms after opening`);
    assert.equal(then.offer, 'one_payment');
  }
  f.now = openedAt;
  f.pay(session.id);
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  const paid = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([paid.full, paid.source, paid.canCheckout, paid.canResumeCheckout, paid.paymentState, paid.canStop, paid.canManage], [true, 'one_payment', false, false, null, false, true]);
  // The switch being turned off later takes nothing away from a purchase made.
  const later = await planFor(f.db, USER, f.now, true, {});
  assert.deepEqual([later.full, later.source, later.offer], [true, 'one_payment', 'capped']);
});

test('another account\'s purchase is never read as this account\'s', async () => {
  const f = onePaymentFixture();
  f.purchases.push({ attempt: '77777777-7777-4777-8777-777777777777', user_id: OTHER, status: 'open', terms_version: ONE_PAYMENT_TERMS_VERSION,
    amount_cents: AMOUNT, access_days: ONE_PAYMENT_DAYS, price_id: PRICE, session_id: 'cs_test_theirs', payment_intent_id: null, charge_id: null,
    consented_at: iso(T), expires_at: iso(T + 60 * MINUTE), paid_at: null, access_until: null, reversed_at: null });
  const plan = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([plan.paymentState, plan.canCheckout, plan.canResumeCheckout], [null, true, false]);
  const { url } = await start(f);
  assert.match(url, /^https:/);
  assert.deepEqual(f.purchases.map(p => [p.user_id, p.status]), [[OTHER, 'open'], [USER, 'open']]);
  assert.equal(f.count('checkout.retrieve'), 0, 'their page was never looked at');
});

test('code deployed before its migration behaves as it did before', async () => {
  const f = onePaymentFixture(); f.missingTable = true; f.member.stripe_customer_id = 'cus_existing';
  const plan = await planFor(f.db, USER, f.now, true, ON);
  assert.equal(plan.canCheckout, true); assert.equal(plan.paymentState, null);
  f.member.deleting = true;
  await assert.doesNotReject(closeOnePaymentForDeletion(f.db, f.stripe, f.member));
  assert.equal(f.count('checkout.list'), 0);
});

test('account deletion still runs through the one-payment close', async () => {
  // prepareBillingDeletion is the only caller; this pins that it calls it.
  const source = (await import('node:fs')).readFileSync(new URL('../../lib/billing/stripe-deletion.ts', import.meta.url), 'utf8');
  assert.match(source, /await stopOwnedProviderBilling\(db, stripe, config, row\);\s+await closeOnePaymentForDeletion\(db, stripe, row\);/);
  assert.equal(typeof prepareBillingDeletion, 'function');
});
