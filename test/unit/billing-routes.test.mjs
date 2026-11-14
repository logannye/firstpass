import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { loadTypeScript } from '../load-typescript.mjs';
import { billingLive, serviceConfigured } from '../../lib/billing/runtime.ts';
import { billingConfig, sandboxConfig, assertBillingBinding, sameOrigin } from '../../lib/billing/stripe.ts';
import { startCheckout, openPortal } from '../../lib/billing/checkout.ts';
import { stopBilling } from '../../lib/billing/stop.ts';
import { recoverPayment } from '../../lib/billing/payment-status.ts';
import { PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';
import { boundedEventBody, verifiedEvent, handleBillingEvent } from '../../lib/billing/events.ts';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
import { env, T, USER, CYCLE, iso, event } from './billing-fixtures.mjs';
import { fixture, invoice } from './billing-events-fixtures.mjs';

const verifier = new Stripe('sk_test_fixture');
const paths = { checkout: '../../app/api/billing/checkout/route.ts', portal: '../../app/api/billing/portal/route.ts', events: '../../app/billing/events/route.ts', cancel: '../../app/api/billing/cancel/route.ts', recover: '../../app/api/billing/recover/route.ts' };
function routeFixture(kind, { settings = { ...env, BILLING_INTEGRATION: 'standard' }, user = { id: USER } } = {}) {
  const f = fixture();
  const counts = { auth: 0, service: 0, config: 0, provider: 0 };
  f.stripe.webhooks = verifier.webhooks;
  const { POST } = loadTypeScript(new URL(paths[kind], import.meta.url), {
    '@/lib/supabase/server': { createClient: async () => { counts.auth++; return { auth: { getUser: async () => ({ data: { user } }) } }; } },
    '@/lib/exam/db': { serviceClient: () => { counts.service++; return f.db; } },
    '@/lib/billing/runtime': { billingLive: () => billingLive(settings), serviceConfigured: () => serviceConfigured(settings) },
    '@/lib/billing/stripe': { sameOrigin, assertBillingBinding, billingConfig: url => { counts.config++; return billingConfig(url, settings); }, billingStripe: () => { counts.provider++; return f.stripe; }, sandboxConfig: url => { counts.config++; return sandboxConfig(url, settings); }, sandboxStripe: () => { counts.provider++; return f.stripe; } },
    '@/lib/billing/checkout': { startCheckout, openPortal },
    '@/lib/billing/terms': { PAYMENT_MANDATE_VERSION },
    '@/lib/billing/managed-checkout': { startManagedCheckout: async (_db, _stripe, config, userId, _now, consent) => {
      f.calls.push({ method: 'managedCheckout', userId, integration: config.integration, consent });
      return { url: 'https://checkout.stripe.com/c/managed-fixture' };
    } },
    '@/lib/billing/stop': { stopBilling },
    '@/lib/billing/payment-status': { recoverPayment },
    '@/lib/billing/events': { boundedEventBody, verifiedEvent, handleBillingEvent },
  });
  const originUrl = settings.BILLING_ORIGIN ?? env.BILLING_TEST_ORIGIN;
  const run = ({ body = '{}', origin = originUrl, signature } = {}) => POST(new Request(
    `${originUrl}/${kind === 'events' ? 'billing/events' : `api/billing/${kind}`}`,
    { method: 'POST', body, headers: { ...(origin ? { origin } : {}), ...(signature ? { 'stripe-signature': signature } : {}) } },
  ));
  return { f, counts, run };
}
const signed = raw => verifier.webhooks.generateTestHeaderString({ payload: raw, secret: env.STRIPE_WEBHOOK_SECRET });

test('all real billing routes return 404 while off before auth, service, configuration, or provider access', async () => {
  for (const kind of Object.keys(paths)) {
    const r = routeFixture(kind, { settings: { BILLING_LIVE: '0' } });
    assert.equal((await r.run()).status, 404);
    assert.deepEqual(r.counts, { auth: 0, service: 0, config: 0, provider: 0 });
    assert.deepEqual(r.f.calls, []);
  }
});

test('production and live-key misconfiguration fail before authentication, service DB, or provider construction', async () => {
  for (const kind of Object.keys(paths)) {
    for (const delta of [{ VERCEL_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_live_refused' }]) {
      const r = routeFixture(kind, { settings: { ...env, ...delta } });
      assert.equal((await r.run()).status, kind === 'events' ? 400 : 503);
      assert.deepEqual(r.counts, { auth: 0, service: 0, config: 1, provider: 0 });
      assert.deepEqual(r.f.calls, []);
    }
  }
});

test('real Checkout and portal routes reject cross-origin and unauthenticated requests before service access', async () => {
  for (const kind of ['checkout', 'portal', 'cancel', 'recover']) {
    const cross = routeFixture(kind);
    assert.equal((await cross.run({ origin: 'https://unrelated.example' })).status, 403);
    assert.deepEqual(cross.counts, { auth: 0, service: 0, config: 0, provider: 0 });
    const unauthenticated = routeFixture(kind, { user: null });
    assert.equal((await unauthenticated.run()).status, 401);
    assert.deepEqual(unauthenticated.counts, { auth: 1, service: 0, config: 1, provider: 0 });
  }
});

test('default integration dispatches an authenticated sandbox purchase to Managed Payments', async () => {
  const r = routeFixture('checkout', { settings: { ...env, BILLING_INTEGRATION: undefined } });
  const response = await r.run({ body: JSON.stringify({ user_id: 'other-user', termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 4 }) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: 'https://checkout.stripe.com/c/managed-fixture' });
  assert.ok(r.f.calls.some(c => c.method === 'managedCheckout' && c.userId === USER));
  assert.deepEqual(r.f.calls.find(c => c.method === 'managedCheckout').consent, { version: PAYMENT_MANDATE_VERSION, payments: 4 });
  assert.equal(r.f.calls.some(c => c.method === 'checkout.create'), false);
});

test('Managed Checkout refuses missing, stale, or malformed consent before opening the service database', async () => {
  for (const body of ['{', '{}', JSON.stringify({ termsAccepted: false, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 4 }),
    JSON.stringify({ termsAccepted: true, mandateVersion: 'old-version', paymentsLeft: 4 }),
    JSON.stringify({ termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 5 })]) {
    const r = routeFixture('checkout', { settings: { ...env, BILLING_INTEGRATION: 'managed_payments' } });
    assert.equal((await r.run({ body })).status, 400);
    assert.equal(r.counts.service, 0);
    assert.equal(r.counts.provider, 0);
  }
});

test('new purchases reject a fully configured live environment before authentication or provider access', async () => {
  const settings = { ...env, BILLING_PROVIDER_MODE: 'live', STRIPE_SECRET_KEY: 'rk_live_fixture', BILLING_ORIGIN: 'https://firstpassmd.com', NODE_ENV: 'production', VERCEL_ENV: 'production' };
  const r = routeFixture('checkout', { settings });
  assert.equal((await r.run()).status, 503);
  assert.equal(r.counts.auth, 0);
  assert.equal(r.counts.provider, 0);
});

test('the live release switch admits only authenticated consented Managed Checkout with the matching account binding', async () => {
  const settings = { ...env, BILLING_PROVIDER_MODE: 'live', BILLING_INTEGRATION: 'managed_payments', BILLING_LIVE_PURCHASES: '1',
    STRIPE_SECRET_KEY: 'rk_live_fixture', BILLING_ORIGIN: 'https://firstpassmd.com', NODE_ENV: 'production', VERCEL_ENV: 'production' };
  const standard = routeFixture('checkout', { settings: { ...settings, BILLING_INTEGRATION: 'standard' } });
  assert.equal((await standard.run()).status, 503); assert.equal(standard.counts.auth, 0);
  const missingConsent = routeFixture('checkout', { settings });
  assert.equal((await missingConsent.run()).status, 400); assert.equal(missingConsent.counts.service, 0);
  const body = JSON.stringify({ termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 4 });
  const mismatch = routeFixture('checkout', { settings });
  assert.equal((await mismatch.run({ body })).status, 503);
  assert.equal(mismatch.f.calls.some(c => c.method === 'managedCheckout'), false);
  const r = routeFixture('checkout', { settings });
  const from = r.f.db.from.bind(r.f.db);
  r.f.db.from = table => table === 'billing_configuration' ? {
    select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { mode: 'live', stripe_account_id: 'acct_fixture' } }),
  } : from(table);
  assert.equal((await r.run({ body })).status, 200);
  assert.ok(r.f.calls.some(c => c.method === 'managedCheckout' && c.userId === USER));
});

test('recovery uses the authenticated membership and remains available while sales are paused', async () => {
  const r = routeFixture('recover', { settings: { ...env, BILLING_LIVE: '0' } });
  r.f.row.state = beginCycle(r.f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  r.f.row.stripe_subscription_id = 'sub_fixture';
  const bill = { ...invoice(), status: 'open', hosted_invoice_url: 'https://invoice.stripe.com/i/fixture', amount_paid: 0, amount_remaining: 1500 };
  r.f.invoices.set(bill.id, bill); r.f.intentStatus = 'requires_action';
  const response = await r.run({ body: JSON.stringify({ user_id: 'other-user', invoice: 'in_foreign' }) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: bill.hosted_invoice_url });
});

test('a database/account mismatch stops all authenticated actions before provider operations', async () => {
  for (const kind of ['checkout', 'portal', 'cancel', 'recover']) {
    const r = routeFixture(kind, { settings: { ...env, BILLING_INTEGRATION: 'standard', STRIPE_ACCOUNT_ID: 'acct_other' } });
    assert.equal((await r.run()).status, 503);
    assert.equal(r.f.calls.some(c => !c.method.startsWith('db.select.')), false);
  }
});

test('a failed cancellation does not claim that future payments stopped or expose internals', async () => {
  const r = routeFixture('cancel'); r.f.readError = new Error('private infrastructure detail');
  const response = await r.run();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'We could not confirm that future payments have stopped. Please retry or contact support.' });
});

test('the real Checkout and portal routes derive ownership from auth, ignoring any submitted account id', async () => {
  const checkout = routeFixture('checkout');
  const response = await checkout.run({ body: JSON.stringify({ user_id: 'other-user', customer: 'cus_other' }) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: 'https://checkout.stripe.com/c/fixture' });
  const checkoutBody = checkout.f.calls.find(c => c.method === 'checkout.create').args[0];
  assert.equal(checkoutBody.client_reference_id, USER);
  assert.equal(checkoutBody.customer, 'cus_fixture');
  assert.equal(checkoutBody.mode, 'setup');
  const portal = routeFixture('portal');
  assert.equal((await portal.run({ body: JSON.stringify({ customer: 'cus_other' }) })).status, 200);
  assert.equal(portal.f.calls.find(c => c.method === 'portal.create').args[0].customer, 'cus_fixture');
});

test('missing, bad, or altered signatures in the real event route never open the service database', async () => {
  const raw = JSON.stringify(event('invoice.paid', { id: 'in_fixture' }));
  for (const payload of [{ body: raw }, { body: raw, signature: 'bad-signature' }, { body: raw + ' ', signature: signed(raw) }]) {
    const r = routeFixture('events');
    const response = await r.run(payload);
    assert.equal(response.status, 400);
    assert.equal(r.counts.service, 0);
    assert.deepEqual(r.f.calls, []);
  }
});

test('a correctly signed live-mode event is still rejected before service access', async () => {
  const r = routeFixture('events');
  const raw = JSON.stringify({ ...event('invoice.paid', { id: 'in_fixture' }), livemode: true });
  assert.equal((await r.run({ body: raw, signature: signed(raw) })).status, 400);
  assert.equal(r.counts.service, 0);
});

test('the real event route verifies and dispatches a signed test invoice to the atomic ledger handler', async () => {
  const r = routeFixture('events');
  r.f.row.state = beginCycle(r.f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  r.f.invoices.set('in_fixture', invoice());
  const e = event('invoice.paid', { id: 'in_fixture' }, 'evt_route_paid');
  const raw = JSON.stringify(e);
  const response = await r.run({ body: raw, signature: signed(raw) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received: true });
  assert.equal(r.counts.service, 1);
  assert.equal(r.f.row.state.invoices[0].id, 'in_fixture');
  assert.equal(r.f.row.state.invoices[0].status, 'paid');
  assert.equal(r.f.events.has(e.id), true);
  assert.ok(r.f.calls.some(c => c.method === 'db.commit_billing_state' && c.args.p_event_id === e.id));
});

test('real event route returns a retryable failure without exposing provider or database error details', async () => {
  const r = routeFixture('events'); r.f.readError = new Error('private infrastructure detail');
  const raw = JSON.stringify(event('invoice.paid', { id: 'in_fixture' }));
  const response = await r.run({ body: raw, signature: signed(raw) });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Billing event could not be processed.' });
  assert.equal(r.f.events.size, 0);
});

test('pausing new offers keeps existing portal management and signed event processing available', async () => {
  for (const integration of [undefined, 'standard']) {
    const settings = { ...env, BILLING_LIVE: '0', BILLING_INTEGRATION: integration };
    const checkout = routeFixture('checkout', { settings });
    assert.equal((await checkout.run()).status, 404);
    const portal = routeFixture('portal', { settings });
    // The default Managed Payments configuration must hide reactivation;
    // the retained standard schedule flow uses immediate cancellation.
    portal.f.portal.features.subscription_cancel.enabled = integration === 'standard';
    assert.equal((await portal.run()).status, 200);
    const events = routeFixture('events', { settings });
    const raw = JSON.stringify(event('ignored.event', {}));
    assert.equal((await events.run({ body: raw, signature: signed(raw) })).status, 200);
  }
});

test('the Managed Payments portal route refuses a configuration that can remove the finite cap', async () => {
  const portal = routeFixture('portal', { settings: { ...env, BILLING_LIVE: '0' } });
  assert.equal(portal.f.portal.features.subscription_cancel.enabled, true);
  assert.equal((await portal.run()).status, 503);
  assert.equal(portal.f.calls.some(call => call.method === 'portal.create'), false);
});
