// What the test-mode rehearsal of 2026-11-15 asked for, each held by a test
// that fails without its fix:
//   - checking the payment status confirms a payment already made, so a buyer
//     whose event is late or lost never presses a purchase button again;
//   - a payment Stripe reports as paid that a check refuses is recorded once
//     as a billing alert, which is what the owner's monitor reads; a page that
//     was only abandoned, an outage, and a purchase that goes through record
//     none, so the alert is what tells a stuck payment from an abandoned page;
//   - a finished page whose payment has not settled keeps refusing another
//     purchase, however old its lease, and an account is not deleted over it;
//   - the pending panel says nothing about an hour for one payment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTypeScript } from '../load-typescript.mjs';
import { startOnePayment, checkOnePayment, settleOnePaymentSession, onePaymentInFlight, OnePaymentRefusal, UNCONFIRMED_ALERT } from '../../lib/billing/one-payment.ts';
import { handleBillingEvent } from '../../lib/billing/events.ts';
import { planFor } from '../../lib/billing/membership.ts';
import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { entitlement } from '../../lib/billing/entitlement-core.ts';
import { ONE_PAYMENT_TERMS_VERSION } from '../../lib/billing/terms.ts';
import { billingLive, serviceConfigured } from '../../lib/billing/runtime.ts';
import { billingConfig, assertBillingBinding, sameOrigin } from '../../lib/billing/stripe.ts';
import { env } from './billing-fixtures.mjs';
import { onePaymentFixture, config, USER, PRICE, AMOUNT } from './one-payment-fixtures.mjs';

const consent = { version: ONE_PAYMENT_TERMS_VERSION };
const MINUTE = 60000, DAY = 86400000;
const ON = { BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: PRICE };
const access = f => entitlement(f.member.state, f.now, true);
const start = f => startOnePayment(f.db, f.stripe, config, USER, f.now, consent);
const check = f => checkOnePayment(f.db, f.stripe, config, USER);
const deliver = (f, event) => handleBillingEvent(f.db, f.stripe, config, event);
async function opened(f = onePaymentFixture()) {
  await start(f);
  return { f, session: [...f.sessions.values()].at(-1), purchase: f.purchases.at(-1) };
}
async function bought(f, options) {
  const o = await opened(f);
  return { ...o, ...o.f.pay(o.session.id, options) };
}
const quiet = async run => { const log = console.error; console.error = () => {}; try { return await run(); } finally { console.error = log; } };

test('checking the payment status confirms a payment already made, with no event and no second page', async () => {
  const b = await bought();
  assert.equal(access(b.f).full, false, 'no event has arrived');
  assert.deepEqual(await check(b.f), { settled: true });
  assert.equal(access(b.f).full, true);
  assert.deepEqual(b.f.purchases.map(p => p.status), ['paid']);
  assert.equal(b.f.count('checkout.create'), 1); assert.equal(b.f.count('checkout.expire'), 0);
  assert.equal(b.f.count('db.reserve_billing_one_payment'), 1, 'no new attempt');
  // The late event then changes nothing, and neither does checking again.
  const until = b.f.purchases[0].access_until;
  await deliver(b.f, b.f.sessionEvent('checkout.session.completed', b.session.id));
  assert.deepEqual(await check(b.f), { settled: false });
  assert.equal(b.f.purchases[0].access_until, until); assert.equal(b.f.member.state.passes.length, 1);
  assert.deepEqual(b.f.alerts, []);
});

test('it confirms long after the page\'s hour, and with the offer switched off', async () => {
  const b = await bought();
  b.f.now += 30 * DAY;
  assert.deepEqual(await checkOnePayment(b.f.db, b.f.stripe, { ...config, onePaymentOffered: false, onePaymentPriceId: null }, USER), { settled: true });
  assert.equal(access(b.f).full, true);
});

test('checking never opens, pays for or ends a page that is still open, and closes one that ran out', async () => {
  const o = await opened();
  assert.deepEqual(await check(o.f), { settled: false });
  assert.equal(o.f.sessions.get(o.session.id).status, 'open'); assert.equal(o.purchase.status, 'open');
  assert.equal(o.f.count('checkout.create'), 1); assert.equal(o.f.count('checkout.expire'), 0);
  // Stripe ended the page at its hour. The attempt is closed, so the account
  // stops being asked about it.
  o.f.sessions.get(o.session.id).status = 'expired'; o.f.now += 61 * MINUTE;
  assert.equal((await planFor(o.f.db, USER, o.f.now, true, ON)).onePaymentCheck, true);
  assert.deepEqual(await check(o.f), { settled: false });
  assert.deepEqual(o.f.purchases.map(p => p.status), ['expired']);
  assert.equal('onePaymentCheck' in await planFor(o.f.db, USER, o.f.now, true, ON), false);
  // No attempt, no account, or an account being deleted: Stripe is not asked.
  const none = onePaymentFixture();
  assert.deepEqual(await check(none), { settled: false }); assert.deepEqual(none.calls.filter(c => !c.method.startsWith('db.')), []);
  const gone = onePaymentFixture(); gone.memberGone = true;
  assert.deepEqual(await check(gone), { settled: false });
});

test('the page checked must be this account\'s own', async () => {
  const o = await opened();
  o.f.sessions.get(o.session.id).client_reference_id = '44444444-4444-4444-8444-444444444444';
  await assert.rejects(check(o.f), /one-payment session owner changed/);
  assert.equal(o.purchase.status, 'open');
});

test('a paid page that a check refuses is recorded once as an alert, by the event and by the buyer\'s own check', async () => {
  const b = await bought();
  b.session.amount_total = 1500;
  const event = b.f.sessionEvent('checkout.session.completed', b.session.id);
  await quiet(async () => {
    await assert.rejects(deliver(b.f, event), /session does not match the one-payment purchase/);
    assert.deepEqual(b.f.alerts, [{ p_event_id: `${UNCONFIRMED_ALERT}_${b.session.id}`, p_user_id: USER, p_kind: 'one_payment_unconfirmed', p_object_id: b.session.id }]);
    // Stripe's retries, the buyer checking, and the purchase button all meet
    // the same refusal and add nothing to the one record.
    await assert.rejects(deliver(b.f, event));
    await assert.rejects(check(b.f), /session does not match/);
    await assert.rejects(start(b.f), /session does not match/);
  });
  assert.equal(b.f.alerts.length, 1);
  assert.equal(access(b.f).full, false); assert.deepEqual(b.f.purchases.map(p => p.status), ['open']);
  assert.equal(b.f.events.has(event.id), false, 'the event stays undelivered, so Stripe retries it');
  // Once the payment is what was agreed, the same check confirms it. The
  // alert stays for the owner to review.
  b.session.amount_total = AMOUNT;
  assert.deepEqual(await check(b.f), { settled: true });
  assert.equal(b.f.alerts.length, 1);
});

test('every kind of refusal of a paid page is recorded: the page, the payment, the price, the owner, the database', async () => {
  const cases = [
    ['the payment', b => { b.intent.amount_received = 1; }, /payment does not match/],
    ['the charge', b => { b.charge.currency = 'eur'; }, /payment does not match/],
    ['the price', b => { b.f.price.unit_amount = 4900; }, /unexpected one-payment price/],
    ['the owner', b => { b.session.metadata.amount_cents = '1'; }, /session owner changed/],
    ['no payment', b => { b.session.payment_intent = null; }, /has no payment/],
  ];
  for (const [label, change, error] of cases) {
    const b = await bought(); change(b);
    await quiet(() => assert.rejects(check(b.f), error, label));
    assert.equal(b.f.alerts.length, 1, label); assert.equal(b.f.alerts[0].p_object_id, b.session.id, label);
  }
  // The database's own refusal, as PostgREST reports a raised exception.
  const raised = await bought();
  raised.f.rewriteRpc = null;
  const rpc = raised.f.db.rpc;
  raised.f.db.rpc = async (name, args) => name === 'settle_billing_one_payment'
    ? { error: { code: 'P0001', message: 'one-payment identity changed' } } : rpc(name, args);
  await quiet(() => assert.rejects(check(raised.f)));
  assert.equal(raised.f.alerts.length, 1);
  assert.equal(new OnePaymentRefusal('x') instanceof Error, true);
});

test('nothing is recorded for an outage, an unpaid or abandoned page, or a purchase that goes through', async () => {
  // Stripe or the database being unreachable is retried, not reported.
  const outage = await bought();
  outage.f.failRpc = name => name === 'settle_billing_one_payment';
  await assert.rejects(check(outage.f), /fixture write failed/);
  outage.f.failRpc = null;
  const reads = await bought();
  reads.f.stripe.paymentIntents.retrieve = async () => { throw new Error('connection reset'); };
  await assert.rejects(check(reads.f), /connection reset/);
  // A page that was not paid on is not a payment taken, whatever is wrong with it.
  const unpaid = await opened(); unpaid.session.amount_total = 1500;
  await check(unpaid.f);
  const abandoned = await opened(); abandoned.f.sessions.get(abandoned.session.id).status = 'expired';
  await check(abandoned.f);
  const fine = await bought();
  await deliver(fine.f, fine.f.sessionEvent('checkout.session.completed', fine.session.id));
  for (const f of [outage.f, reads.f, unpaid.f, abandoned.f, fine.f]) {
    assert.deepEqual(f.alerts, []); assert.equal(f.rpcNames().includes('record_billing_alert'), false);
  }
});

test('the alert is written through the existing alert writer and never replaces the refusal', async () => {
  const b = await bought(); b.session.amount_total = 1500;
  b.f.failRpc = name => name === 'record_billing_alert';
  await quiet(() => assert.rejects(check(b.f), /session does not match/));
  // A page whose customer no account holds has nobody to record it against.
  const stray = await bought(); stray.session.metadata.amount_cents = '1';
  const customer = stray.f.member.stripe_customer_id; stray.f.member.stripe_customer_id = 'cus_elsewhere';
  assert.equal(await settleOnePaymentSession(stray.f.db, stray.f.stripe, config, stray.session.id), null);
  assert.equal(stray.f.sessions.get(stray.session.id).customer, customer); assert.deepEqual(stray.f.alerts, []);
  const source = readFileSync(new URL('../../lib/billing/one-payment.ts', import.meta.url), 'utf8');
  assert.match(source, /db\.rpc\('record_billing_alert'/);
  assert.doesNotMatch(source, /rpc\w*\([^)]*'(assert_billing_purchase_health|billing_purchase_health|reserve_billing_checkout)'|from\('billing_cap_jobs'\)/);
});

test('a finished page whose payment has not settled is marked as waiting and refuses another purchase of either kind, however old', async () => {
  const b = await bought(undefined, { paid: false });
  await deliver(b.f, b.f.sessionEvent('checkout.session.completed', b.session.id));
  assert.equal(typeof b.purchase.pending_since, 'string'); assert.equal(b.purchase.status, 'open');
  assert.equal(access(b.f).full, false);
  for (const after of [0, 61 * MINUTE, 30 * DAY]) {
    b.f.now += after;
    await assert.rejects(start(b.f), /billing is already in progress/, `${after}`);
    assert.equal(b.f.count('checkout.create'), 1); assert.equal(b.f.purchases.length, 1);
    const plan = await planFor(b.f.db, USER, b.f.now, true, ON);
    assert.deepEqual([plan.paymentState, plan.canCheckout, plan.canResumeCheckout, plan.initialInvoiceDelay, plan.onePaymentCheck], ['pending', false, false, false, true], `${after}`);
  }
  assert.deepEqual(await check(b.f), { settled: false, pending: true });
  assert.deepEqual(b.f.alerts, []);
  // It succeeds: granted once, and the hold is over with the purchase.
  b.f.settleAsync(b.session.id);
  await deliver(b.f, b.f.sessionEvent('checkout.session.async_payment_succeeded', b.session.id));
  assert.equal(access(b.f).full, true); assert.equal(b.purchase.status, 'paid');
});

test('the wait is recorded without the event: the buyer checking, or pressing the purchase button, marks it', async () => {
  for (const act of [check, f => assert.rejects(start(f), /billing is already in progress/)]) {
    const b = await bought(undefined, { paid: false });
    assert.equal(b.purchase.pending_since, null);
    b.f.now += 2 * 60 * MINUTE;
    await act(b.f);
    assert.equal(typeof b.purchase.pending_since, 'string');
  }
  // A delayed payment that fails lets the buyer start again.
  const failed = await bought(undefined, { paid: false });
  await check(failed.f);
  await deliver(failed.f, failed.f.sessionEvent('checkout.session.async_payment_failed', failed.session.id));
  assert.equal(failed.purchase.status, 'failed');
  assert.match((await start(failed.f)).url, /^https:/);
});

test('the capped reservation in the migration refuses over a waiting payment, and the plan stops showing the hour', async () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20261115010000_billing_one_payment.sql', import.meta.url), 'utf8');
  assert.match(sql, /status = 'open' and \(expires_at > clock_timestamp\(\) or pending_since is not null\)/);
  assert.match(sql, /kind in \('finalization_failed', 'early_fraud_warning', 'managed_cap_violation', 'one_payment_unconfirmed'\)/);
  // The hour belongs to the monthly setup flow. An account whose record says
  // that flow is never told about it while its one-payment page is open.
  const o = await opened(); o.f.member.checkout_flow = 'setup_schedule';
  const plan = await planFor(o.f.db, USER, o.f.now, true, ON);
  assert.deepEqual([plan.paymentState, plan.initialInvoiceDelay, plan.onePaymentCheck], ['pending', false, true]);
  const monthly = onePaymentFixture(); monthly.member.checkout_flow = 'setup_schedule';
  const capped = await planFor(monthly.db, USER, monthly.now, true, {});
  assert.equal(capped.initialInvoiceDelay, true); assert.equal('onePaymentCheck' in capped, false);
});

test('an account is not marked for deletion over a finished page, paid or still settling', async () => {
  const settings = { ...env, ...ON };
  const url = `${env.BILLING_TEST_ORIGIN ?? 'http://localhost:3252'}/account/delete`;
  for (const paid of [true, false]) {
    const b = await bought(undefined, { paid });
    assert.equal(await onePaymentInFlight(b.f.db, b.f.stripe, b.f.member), true);
    await assert.rejects(prepareBillingDeletion(b.f.db, USER, url, { ...settings, BILLING_ORIGIN: new URL(url).origin }, b.f.stripe), /still being confirmed/);
    assert.equal(b.f.rpcNames().includes('mark_billing_deleting'), false, 'the account was never marked');
    assert.equal(b.f.member.deleting, false);
  }
  // A paid one is then confirmed by the status check, and the account keeps what it bought.
  const b = await bought();
  assert.deepEqual(await check(b.f), { settled: true });
  assert.equal(await onePaymentInFlight(b.f.db, b.f.stripe, b.f.member), false);
  // A page still open is not in flight: deletion ends it, as before.
  const o = await opened();
  assert.equal(await onePaymentInFlight(o.f.db, o.f.stripe, o.f.member), false);
  const source = readFileSync(new URL('../../lib/billing/stripe-deletion.ts', import.meta.url), 'utf8');
  assert.ok(source.indexOf('onePaymentInFlight(db, stripe, member)') < source.indexOf("'mark_billing_deleting'"), 'asked before the account is marked');
});

const ROUTE = new URL('../../app/api/billing/one-payment/confirm/route.ts', import.meta.url);
function routeFixture({ settings = { ...env, ...ON }, user = { id: USER } } = {}) {
  const f = onePaymentFixture();
  const counts = { auth: 0, service: 0 };
  const { POST } = loadTypeScript(ROUTE, {
    '@/lib/supabase/server': { createClient: async () => { counts.auth++; return { auth: { getUser: async () => ({ data: { user } }) } }; } },
    '@/lib/exam/db': { serviceClient: () => { counts.service++; return f.db; } },
    '@/lib/billing/runtime': { billingLive: () => billingLive(settings), serviceConfigured: () => serviceConfigured(settings) },
    '@/lib/billing/stripe': { sameOrigin, assertBillingBinding, billingConfig: url => billingConfig(url, settings), billingStripe: () => f.stripe },
    '@/lib/billing/one-payment': { checkOnePayment },
  });
  const origin = settings.BILLING_ORIGIN ?? env.BILLING_TEST_ORIGIN;
  const run = ({ from = origin } = {}) => POST(new Request(`${origin}/api/billing/one-payment/confirm`, { method: 'POST', headers: from ? { origin: from } : {} }));
  return { f, counts, run };
}

test('the confirm route takes the account from the session, confirms a paid page and says little when it cannot', async () => {
  const r = routeFixture();
  const b = await bought(r.f);
  assert.equal((await r.run({ from: 'https://elsewhere.example' })).status, 403);
  assert.equal((await r.run({ from: null })).status, 403);
  assert.deepEqual(r.counts, { auth: 0, service: 0 });
  const ok = await r.run();
  assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), { settled: true });
  assert.equal(access(r.f).full, true); assert.equal(r.f.count('checkout.create'), 1);
  assert.equal(b.purchase.status, 'paid');
  // It serves a purchase already begun, so the offer switch does not close it.
  const off = routeFixture({ settings: env });
  await bought(off.f);
  assert.deepEqual(await (await off.run()).json(), { settled: true });
  assert.equal((await routeFixture({ settings: { ...env, BILLING_LIVE: '0' } }).run()).status, 404);
  assert.equal((await routeFixture({ user: null }).run()).status, 401);
  const refused = routeFixture();
  const bad = await bought(refused.f); bad.session.amount_total = 1500;
  const answer = await quiet(() => refused.run());
  assert.equal(answer.status, 503);
  assert.deepEqual(await answer.json(), { error: 'Your payment could not be confirmed yet. You have not been charged again. Please try again in a few minutes.' });
  assert.equal(refused.f.alerts.length, 1);
});
