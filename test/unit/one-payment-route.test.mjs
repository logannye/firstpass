// The route that opens Checkout for the one-payment purchase, run for real
// against the library and an in-memory Stripe and database. It must not exist
// while the switch is off, must take the account from the signed-in session
// and nothing else, and must say nothing about why a purchase was refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTypeScript } from '../load-typescript.mjs';
import { billingLive, onePaymentOffered } from '../../lib/billing/runtime.ts';
import { billingConfig, assertBillingBinding, sameOrigin } from '../../lib/billing/stripe.ts';
import { startOnePayment } from '../../lib/billing/one-payment.ts';
import { ONE_PAYMENT_TERMS_VERSION, PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';
import { handleBillingEvent } from '../../lib/billing/events.ts';
import { entitlement } from '../../lib/billing/entitlement-core.ts';
import { env } from './billing-fixtures.mjs';
import { onePaymentFixture, config, USER, PRICE, AMOUNT, ONE_PAYMENT_MARKER } from './one-payment-fixtures.mjs';

const ROUTE = new URL('../../app/api/billing/one-payment/route.ts', import.meta.url);
const ON = { ...env, BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: PRICE };
const AGREED = JSON.stringify({ termsAccepted: true, termsVersion: ONE_PAYMENT_TERMS_VERSION });
const REFUSED = { error: 'Checkout could not be opened. Check your payment status before trying again.' };
function routeFixture({ settings = ON, user = { id: USER } } = {}) {
  const f = onePaymentFixture();
  const counts = { auth: 0, service: 0, config: 0, provider: 0 };
  const { POST, runtime } = loadTypeScript(ROUTE, {
    '@/lib/supabase/server': { createClient: async () => { counts.auth++; return { auth: { getUser: async () => ({ data: { user } }) } }; } },
    '@/lib/exam/db': { serviceClient: () => { counts.service++; return f.db; } },
    '@/lib/billing/runtime': { billingLive: () => billingLive(settings), onePaymentOffered: () => onePaymentOffered(settings) },
    '@/lib/billing/stripe': { sameOrigin, assertBillingBinding, billingConfig: url => { counts.config++; return billingConfig(url, settings); },
      billingStripe: () => { counts.provider++; return f.stripe; } },
    // The clock is the fixture's, so a page's hour can be walked through.
    '@/lib/billing/one-payment': { startOnePayment: (db, stripe, cfg, userId, _now, consent) => startOnePayment(db, stripe, cfg, userId, f.now, consent) },
    '@/lib/billing/terms': { ONE_PAYMENT_TERMS_VERSION },
  });
  const origin = settings.BILLING_ORIGIN ?? env.BILLING_TEST_ORIGIN;
  const run = ({ body = AGREED, from = origin } = {}) => POST(new Request(`${origin}/api/billing/one-payment`,
    { method: 'POST', body, headers: from ? { origin: from } : {} }));
  return { f, counts, run, runtime };
}
const untouched = { auth: 0, service: 0, config: 0, provider: 0 };

test('with the switch off the route is not there, before anything is read', async () => {
  for (const settings of [env, { ...env, BILLING_ONE_PAYMENT: '1' }, { ...env, STRIPE_ONE_PAYMENT_PRICE_ID: PRICE },
    { ...ON, BILLING_ONE_PAYMENT: '0' }, { ...ON, BILLING_ONE_PAYMENT: 'true' }, { ...ON, STRIPE_ONE_PAYMENT_PRICE_ID: 'prod_notaprice' },
    { ...ON, BILLING_INTEGRATION: 'standard' }, { ...ON, BILLING_LIVE: '0' }, { ...ON, BILLING_LAUNCH_AT: undefined }, {}]) {
    const r = routeFixture({ settings });
    const response = await r.run();
    assert.equal(response.status, 404, JSON.stringify(settings)); assert.equal(await response.text(), '');
    assert.deepEqual(r.counts, untouched); assert.deepEqual(r.f.calls, []);
  }
  assert.equal(routeFixture().runtime, 'nodejs');
});

test('a request from another site, or from nobody, stops before the database or Stripe', async () => {
  for (const from of ['https://unrelated.example', 'http://localhost:9999', null]) {
    const cross = routeFixture();
    const response = await cross.run({ from });
    assert.equal(response.status, 403); assert.deepEqual(await response.json(), { error: 'Request unavailable.' });
    assert.deepEqual(cross.counts, untouched); assert.deepEqual(cross.f.calls, []);
  }
  const signedOut = routeFixture({ user: null });
  const response = await signedOut.run();
  assert.equal(response.status, 401); assert.deepEqual(await response.json(), { error: 'Sign in to continue.' });
  assert.deepEqual(signedOut.counts, { auth: 1, service: 0, config: 1, provider: 0 }); assert.deepEqual(signedOut.f.calls, []);
});

test('a wrong environment, or live mode without the release switch, is refused before sign-in is even read', async () => {
  const live = { ...ON, BILLING_PROVIDER_MODE: 'live', STRIPE_SECRET_KEY: 'rk_live_fixture', BILLING_ORIGIN: 'https://firstpassmd.com', NODE_ENV: 'production', VERCEL_ENV: 'production' };
  for (const settings of [{ ...ON, VERCEL_ENV: 'production' }, { ...ON, STRIPE_SECRET_KEY: 'sk_live_refused' }, live, { ...live, BILLING_LIVE_PURCHASES: '0' }]) {
    const r = routeFixture({ settings });
    const response = await r.run();
    assert.equal(response.status, 503, JSON.stringify(settings)); assert.deepEqual(await response.json(), REFUSED);
    assert.deepEqual(r.counts, { auth: 0, service: 0, config: 1, provider: 0 }); assert.deepEqual(r.f.calls, []);
  }
  // With the release switch on, live mode is admitted and held to the live binding and live objects.
  const released = routeFixture({ settings: { ...live, BILLING_LIVE_PURCHASES: '1' } });
  assert.equal((await released.run()).status, 503, 'a database bound to test mode is not a live database');
  assert.equal(released.f.count('checkout.create'), 0);
  const bound = routeFixture({ settings: { ...live, BILLING_LIVE_PURCHASES: '1' } });
  bound.f.binding.mode = 'live';
  for (const row of [bound.f.price, bound.f.price.product]) row.livemode = true;
  bound.f.onCustomerCreate = customer => { customer.livemode = true; }; bound.f.onCheckoutCreate = session => { session.livemode = true; };
  const response = await bound.run();
  assert.equal(response.status, 200);
  assert.equal(bound.f.calls.find(c => c.method === 'checkout.create').args[0].success_url, 'https://firstpassmd.com/dashboard?billing=processing');
});

test('nothing is opened unless the request agrees to the current wording', async () => {
  for (const body of ['{}', 'not json', '', 'null', '[]', JSON.stringify({ termsAccepted: true }), JSON.stringify({ termsVersion: ONE_PAYMENT_TERMS_VERSION }),
    JSON.stringify({ termsAccepted: false, termsVersion: ONE_PAYMENT_TERMS_VERSION }), JSON.stringify({ termsAccepted: 'true', termsVersion: ONE_PAYMENT_TERMS_VERSION }),
    JSON.stringify({ termsAccepted: 1, termsVersion: ONE_PAYMENT_TERMS_VERSION }), JSON.stringify({ termsAccepted: true, termsVersion: 'firstpass-one-payment-step1-v0' }),
    // Agreeing to the monthly purchase is not agreeing to this one.
    JSON.stringify({ termsAccepted: true, termsVersion: PAYMENT_MANDATE_VERSION }),
    JSON.stringify({ termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 4 })]) {
    const r = routeFixture();
    const response = await r.run({ body });
    assert.equal(response.status, 400, body); assert.deepEqual(await response.json(), { error: 'Review the payment terms before continuing.' });
    assert.deepEqual(r.counts, { auth: 1, service: 0, config: 1, provider: 0 }, body); assert.deepEqual(r.f.calls, [], body);
  }
});

test('a signed-in buyer who agrees is sent to one Checkout page, for their own account', async () => {
  const r = routeFixture();
  // Whatever the body claims, the account is the signed-in one.
  const response = await r.run({ body: JSON.stringify({ termsAccepted: true, termsVersion: ONE_PAYMENT_TERMS_VERSION, user_id: 'someone-else', userId: 'someone-else', amount_cents: 1, price: 'price_cheap' }) });
  assert.equal(response.status, 200);
  const session = [...r.f.sessions.values()][0];
  assert.deepEqual(await response.json(), { url: session.url });
  assert.deepEqual(r.counts, { auth: 1, service: 1, config: 1, provider: 1 });
  const [args] = r.f.calls.find(c => c.method === 'checkout.create').args;
  assert.deepEqual([args.mode, args.client_reference_id, args.metadata.user_id, args.metadata.firstpass_offer, args.line_items, args.managed_payments],
    ['payment', USER, USER, ONE_PAYMENT_MARKER, [{ price: PRICE, quantity: 1 }], { enabled: true }]);
  assert.deepEqual(r.f.purchases.map(p => [p.user_id, p.terms_version, p.amount_cents, p.price_id, p.status]), [[USER, ONE_PAYMENT_TERMS_VERSION, AMOUNT, PRICE, 'open']]);
  // The account and database binding were checked before anything was opened.
  const order = r.f.calls.map(c => c.method);
  assert.ok(order.indexOf('db.select.billing_configuration') < order.indexOf('accounts.retrieveCurrent'));
  assert.ok(order.indexOf('accounts.retrieveCurrent') < order.indexOf('db.reserve_billing_one_payment'));
  // Pressing again returns the same page; once it is paid, the route says so and opens nothing.
  assert.deepEqual(await (await r.run()).json(), { url: session.url });
  assert.equal(r.f.count('checkout.create'), 1);
  r.f.pay(session.id);
  const settled = await r.run();
  assert.equal(settled.status, 200); assert.deepEqual(await settled.json(), { settled: true });
  assert.equal(entitlement(r.f.member.state, r.f.now, true).full, true);
  assert.equal(r.f.count('checkout.create'), 1);
  // And the webhook for that same payment, arriving after, adds nothing.
  const granted = structuredClone(r.f.member.state);
  await handleBillingEvent(r.f.db, r.f.stripe, config, r.f.sessionEvent('checkout.session.completed', session.id));
  assert.deepEqual(r.f.member.state, granted);
  // With full access there is nothing more to buy.
  const again = await r.run();
  assert.equal(again.status, 503); assert.deepEqual(await again.json(), REFUSED);
  assert.equal(r.f.count('checkout.create'), 1);
});

test('a refusal says only that Checkout could not be opened', async () => {
  for (const [label, arrange] of [
    ['a database bound to another mode', f => { f.binding.mode = 'live'; }],
    ['a database bound to another Stripe account', f => { f.binding.stripe_account_id = 'acct_other'; }],
    ['a key for another Stripe account', f => { f.account = 'acct_other'; }],
    ['a monthly purchase under way', f => { f.member.checkout_session_pending = true; }],
    ['a price that is not the agreed one', f => { f.price.unit_amount = f.price.unit_amount - 1000; }],
    ['an account being deleted', f => { f.member.deleting = true; }],
    ['billing not launched for the account', f => { f.launched = false; }],
    ['Stripe unavailable', f => { f.failCheckout = true; }],
    ['the database unavailable', f => { f.failRpc = () => true; }],
  ]) {
    const r = routeFixture(); arrange(r.f);
    const response = await r.run();
    assert.equal(response.status, 503, label); assert.deepEqual(await response.json(), REFUSED, label);
    assert.equal(r.f.sessions.size, 0, `${label}: no page`);
  }
  // A binding mismatch stops before the purchase is even looked at.
  const unbound = routeFixture(); unbound.f.account = 'acct_other';
  await unbound.run();
  assert.deepEqual(unbound.f.rpcNames(), []); assert.equal(unbound.f.count('prices.retrieve'), 0);
});

test('the route cannot reach the capped purchase, its worker or the health gate', () => {
  const source = readFileSync(ROUTE, 'utf8');
  // What it may import is the whole of what it can call.
  assert.deepEqual([...source.matchAll(/from '([^']+)'/g)].map(m => m[1]), ['@/lib/supabase/server', '@/lib/exam/db', '@/lib/billing/runtime',
    '@/lib/billing/stripe', '@/lib/billing/one-payment', '@/lib/billing/terms']);
  for (const name of ['managed-checkout', 'startManagedCheckout', 'startCheckout', 'PAYMENT_MANDATE_VERSION', 'cap-recovery', 'purchase_health', 'billing_cap_jobs'])
    assert.equal(source.includes(name), false, name);
  // The monthly route does not know this one exists.
  const monthly = readFileSync(new URL('../../app/api/billing/checkout/route.ts', import.meta.url), 'utf8');
  for (const name of ['one-payment', 'onePayment', 'ONE_PAYMENT']) assert.equal(monthly.includes(name), false, name);
});
