// The three routes of a renewing plan, run for real against the library and
// an in-memory Stripe and database: the one that opens Checkout, the one
// behind "Check payment status", and the one behind "Cancel renewal".
// Opening Checkout must not exist while the switch is off, must take the
// account from the signed-in session and the price from the server, and must
// say nothing about why a purchase was refused. Cancelling must stay
// available with every sales switch off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { annualReferralOffered, billingLive, renewingOffered, serviceConfigured } from '../../lib/billing/runtime.ts';
import { billingConfig, assertBillingBinding, sameOrigin } from '../../lib/billing/stripe.ts';
import { referralCode } from '../../lib/site/referral-path.ts';
import { startRenewing, checkRenewing, cancelRenewing } from '../../lib/billing/renewing.ts';
import { RENEWING_TERMS_VERSION, ONE_PAYMENT_TERMS_VERSION, PAYMENT_MANDATE_VERSION, renewingPlan } from '../../lib/billing/terms.ts';
import { entitlement } from '../../lib/billing/entitlement-core.ts';
import { env } from './billing-fixtures.mjs';
import { renewingFixture, USER, PRICES } from './renewing-fixtures.mjs';

const route = name => new URL(`../../app/api/billing/renewing/${name}route.ts`, import.meta.url);
const ON = { ...env, BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: PRICES.monthly, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: PRICES.annual };
const agreed = plan => JSON.stringify({ termsAccepted: true, termsVersion: RENEWING_TERMS_VERSION, plan });
const REFUSED = { error: 'Checkout could not be opened. Check your payment status before trying again.' };
function routeFixture({ settings = ON, user = { id: USER }, f = renewingFixture(), name = '', claim = async () => { throw Error('unexpected claim'); } } = {}) {
  const counts = { auth: 0, service: 0, config: 0, provider: 0 };
  const { POST, runtime } = loadTypeScript(route(name), {
    '@/lib/supabase/server': { createClient: async () => { counts.auth++; return { auth: { getUser: async () => ({ data: { user } }) } }; } },
    '@/lib/exam/db': { serviceClient: () => { counts.service++; return f.db; } },
    '@/lib/site/referral-path': { referralCode }, '@/lib/billing/referrals': { claimInvite: claim },
    '@/lib/billing/runtime': { annualReferralOffered: () => annualReferralOffered(settings), billingLive: () => billingLive(settings), renewingOffered: () => renewingOffered(settings), serviceConfigured: () => serviceConfigured(settings) },
    '@/lib/billing/stripe': { sameOrigin, assertBillingBinding, billingConfig: url => { counts.config++; return billingConfig(url, settings); },
      billingStripe: () => { counts.provider++; return f.stripe; } },
    // The clock is the fixture's.
    '@/lib/billing/renewing': { checkRenewing, cancelRenewing,
      startRenewing: (db, stripe, cfg, userId, _now, consent) => startRenewing(db, stripe, cfg, userId, f.now, consent) },
    '@/lib/billing/terms': { RENEWING_TERMS_VERSION, renewingPlan },
  });
  const origin = settings.BILLING_ORIGIN ?? env.BILLING_TEST_ORIGIN;
  const run = ({ body = agreed('monthly'), from = origin } = {}) => POST(new Request(`${origin}/api/billing/renewing/${name}`,
    { method: 'POST', body, headers: from ? { origin: from } : {} }));
  return { f, counts, run, runtime };
}
const untouched = { auth: 0, service: 0, config: 0, provider: 0 };

test('with the switch off the purchase route is not there, before anything is read', async () => {
  for (const settings of [env, { ...env, BILLING_RENEWING: '1' }, { ...ON, BILLING_RENEWING: '0' }, { ...ON, BILLING_RENEWING: 'true' },
    { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: undefined }, { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: PRICES.monthly },
    { ...ON, BILLING_INTEGRATION: 'standard' }, { ...ON, BILLING_LIVE: '0' }, { ...ON, BILLING_LAUNCH_AT: undefined }, {}]) {
    const r = routeFixture({ settings });
    const response = await r.run();
    assert.equal(response.status, 404, JSON.stringify(settings)); assert.equal(await response.text(), '');
    assert.deepEqual(r.counts, untouched); assert.deepEqual(r.f.calls, []);
  }
  for (const name of ['', 'confirm/', 'cancel/']) assert.equal(routeFixture({ name }).runtime, 'nodejs');
});

test('a request from another site, or from nobody, stops before the database or Stripe, on all three routes', async () => {
  for (const name of ['', 'confirm/', 'cancel/']) {
    for (const from of ['https://unrelated.example', 'http://localhost:9999', null]) {
      const cross = routeFixture({ name });
      const response = await cross.run({ from });
      assert.equal(response.status, 403, name); assert.deepEqual(await response.json(), { error: 'Request unavailable.' });
      assert.deepEqual(cross.counts, untouched); assert.deepEqual(cross.f.calls, []);
    }
    const signedOut = routeFixture({ name, user: null });
    const response = await signedOut.run();
    assert.equal(response.status, 401, name); assert.deepEqual(await response.json(), { error: 'Sign in to continue.' });
    assert.deepEqual(signedOut.f.calls, []);
  }
});

test('live mode without the release switch is refused before sign-in is read', async () => {
  const live = { ...ON, BILLING_PROVIDER_MODE: 'live', STRIPE_SECRET_KEY: 'rk_live_fixture', BILLING_ORIGIN: 'https://firstpassmd.com', NODE_ENV: 'production', VERCEL_ENV: 'production' };
  for (const settings of [{ ...ON, VERCEL_ENV: 'production' }, live, { ...live, BILLING_LIVE_PURCHASES: '0' }]) {
    const r = routeFixture({ settings });
    const response = await r.run();
    assert.equal(response.status, 503, JSON.stringify(settings)); assert.deepEqual(await response.json(), REFUSED);
    assert.deepEqual(r.counts, { auth: 0, service: 0, config: 1, provider: 0 }); assert.deepEqual(r.f.calls, []);
  }
});

test('nothing is opened unless the request agrees to the current wording and names a plan', async () => {
  for (const body of ['{}', 'not json', '', 'null', '[]', JSON.stringify({ termsAccepted: true, plan: 'monthly' }),
    JSON.stringify({ termsAccepted: true, termsVersion: RENEWING_TERMS_VERSION }), JSON.stringify({ termsAccepted: true, termsVersion: RENEWING_TERMS_VERSION, plan: 'weekly' }),
    JSON.stringify({ termsAccepted: false, termsVersion: RENEWING_TERMS_VERSION, plan: 'monthly' }), JSON.stringify({ termsAccepted: 'true', termsVersion: RENEWING_TERMS_VERSION, plan: 'annual' }),
    JSON.stringify({ termsAccepted: true, termsVersion: ONE_PAYMENT_TERMS_VERSION, plan: 'monthly' }), JSON.stringify({ termsAccepted: true, termsVersion: PAYMENT_MANDATE_VERSION, plan: 'monthly' })]) {
    const r = routeFixture();
    const response = await r.run({ body });
    assert.equal(response.status, 400, body); assert.deepEqual(await response.json(), { error: 'Review the payment terms before continuing.' });
    assert.deepEqual(r.f.calls, []); assert.equal(r.counts.service, 0);
  }
});

test('an agreed request opens Checkout for the signed-in account at the server\'s price for the plan named', async () => {
  for (const plan of ['monthly', 'annual']) {
    // Whatever else the request carries is ignored: the account and the price are the server's.
    const r = routeFixture();
    const response = await r.run({ body: JSON.stringify({ termsAccepted: true, termsVersion: RENEWING_TERMS_VERSION, plan,
      userId: '44444444-4444-4444-8444-444444444444', priceId: 'price_other', amount: 1, amount_cents: 1 }) });
    assert.equal(response.status, 200);
    const reply = await response.json();
    assert.deepEqual(Object.keys(reply), ['url']); assert.match(reply.url, /^https:\/\/checkout\.stripe\.com\//);
    const [args] = r.f.calls.find(c => c.method === 'checkout.create').args;
    assert.deepEqual([args.client_reference_id, args.line_items[0].price, args.metadata.renewing_plan, args.mode], [USER, PRICES[plan], plan, 'subscription']);
    assert.deepEqual([r.f.rows[0].user_id, r.f.rows[0].plan], [USER, plan]);
  }
});

test('a refusal says nothing of its reason', async () => {
  const active = routeFixture();
  active.f.member.checkout_session_pending = true;
  const response = await active.run();
  assert.equal(response.status, 503); assert.deepEqual(await response.json(), REFUSED);
  const unbound = routeFixture();
  unbound.f.binding.stripe_account_id = 'acct_other';
  assert.deepEqual(await (await unbound.run()).json(), REFUSED);
  assert.equal(unbound.f.count('checkout.create'), 0);
});

test('"Check payment status" confirms a payment already made and never opens a page', async () => {
  const start = routeFixture();
  await start.run();
  const session = [...start.f.sessions.values()].at(-1);
  start.f.pay(session.id);
  const check = routeFixture({ name: 'confirm/', f: start.f, settings: env });
  const response = await check.run({ body: undefined });
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), { settled: true });
  assert.equal(entitlement(start.f.member.state, start.f.now, true).full, true, 'and it serves a plan already begun with the offer switched off');
  assert.equal(start.f.count('checkout.create'), 1);
  const none = routeFixture({ name: 'confirm/' });
  assert.deepEqual(await (await none.run({ body: undefined })).json(), { settled: false });
  assert.equal((await routeFixture({ name: 'confirm/', settings: { ...env, BILLING_LIVE: '0' } }).run()).status, 404);
});

test('"Cancel renewal" works with every sales switch off, and never claims a cancellation it could not confirm', async () => {
  const start = routeFixture();
  await start.run();
  const { sub } = start.f.pay([...start.f.sessions.values()].at(-1).id);
  await routeFixture({ name: 'confirm/', f: start.f }).run({ body: undefined });
  const paused = { ...env, BILLING_LIVE: '0' };
  const cancel = routeFixture({ name: 'cancel/', f: start.f, settings: paused });
  const response = await cancel.run({ body: undefined });
  assert.equal(response.status, 200);
  const reply = await response.json();
  assert.equal(reply.stopped, true); assert.equal(typeof reply.endsAt, 'string');
  assert.equal(start.f.subs.get(sub.id).cancel_at_period_end, true);
  assert.equal(entitlement(start.f.member.state, start.f.now, true).full, true, 'the time already paid for is kept');
  const nothing = routeFixture({ name: 'cancel/' });
  const refused = await nothing.run({ body: undefined });
  assert.equal(refused.status, 503);
  assert.deepEqual(await refused.json(), { error: 'We could not confirm that your renewal is cancelled. Please retry or contact support.' });
  assert.equal((await routeFixture({ name: 'cancel/', settings: {} }).run()).status, 404);
});

test('a referred checkout verifies the signed-in annual buyer before opening Stripe', async () => {
  const code = '23e546d8-0507-4e04-8432-b6dba8bb95bf';
  const body = (plan, referralCode) => JSON.stringify({ ...JSON.parse(agreed(plan)), referralCode, usReferralEligible: true, buyerId: 'someone-else' });
  const settings = { ...ON, BILLING_ANNUAL_REFERRALS: '1' };
  const calls = [];
  const accept = routeFixture({ settings, claim: async (_db, user, invite) => { calls.push([user, invite]); return true; } });
  assert.equal((await accept.run({ body: body('annual', code) })).status, 200);
  assert.deepEqual(calls, [[USER, code]]);
  for (const [configuration, plan, invite, allowed] of [
    [ON, 'annual', code, false], [settings, 'monthly', code, false], [settings, 'annual', 'invalid', false], [settings, 'annual', code, true],
  ]) {
    let claims = 0;
    const denied = routeFixture({ settings: configuration, claim: async () => { claims++; return false; } });
    assert.equal((await denied.run({ body: body(plan, invite) })).status, 409);
    assert.equal(claims, Number(allowed));
    assert.equal(denied.f.sessions.size, 0);
  }
});
