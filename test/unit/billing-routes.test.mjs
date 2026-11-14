import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { loadTypeScript } from '../load-typescript.mjs';
import { billingLive } from '../../lib/billing/runtime.ts';
import { sandboxConfig, sameOrigin } from '../../lib/billing/stripe.ts';
import { startCheckout, openPortal } from '../../lib/billing/checkout.ts';
import { boundedEventBody, verifiedEvent, handleBillingEvent } from '../../lib/billing/events.ts';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
import { fixture, env, T, USER, CYCLE, iso, invoice, event } from './billing-fixtures.mjs';

const verifier = new Stripe('sk_test_fixture');
const paths = { checkout: '../../app/api/billing/checkout/route.ts', portal: '../../app/api/billing/portal/route.ts', events: '../../app/billing/events/route.ts' };
function routeFixture(kind, { settings = env, user = { id: USER } } = {}) {
  const f = fixture();
  const counts = { auth: 0, service: 0, config: 0, provider: 0 };
  f.stripe.webhooks = verifier.webhooks;
  const { POST } = loadTypeScript(new URL(paths[kind], import.meta.url), {
    '@/lib/supabase/server': { createClient: async () => { counts.auth++; return { auth: { getUser: async () => ({ data: { user } }) } }; } },
    '@/lib/exam/db': { serviceClient: () => { counts.service++; return f.db; } },
    '@/lib/billing/runtime': { billingLive: () => billingLive(settings) },
    '@/lib/billing/stripe': { sameOrigin, sandboxConfig: url => { counts.config++; return sandboxConfig(url, settings); }, sandboxStripe: () => { counts.provider++; return f.stripe; } },
    '@/lib/billing/checkout': { startCheckout, openPortal },
    '@/lib/billing/events': { boundedEventBody, verifiedEvent, handleBillingEvent },
  });
  const run = ({ body = '{}', origin = env.BILLING_TEST_ORIGIN, signature } = {}) => POST(new Request(
    `${env.BILLING_TEST_ORIGIN}/${kind === 'events' ? 'billing/events' : `api/billing/${kind}`}`,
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
    for (const delta of [{ NODE_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_live_refused' }]) {
      const r = routeFixture(kind, { settings: { ...env, ...delta } });
      assert.equal((await r.run()).status, kind === 'events' ? 400 : 503);
      assert.deepEqual(r.counts, { auth: 0, service: 0, config: 1, provider: 0 });
      assert.deepEqual(r.f.calls, []);
    }
  }
});

test('real Checkout and portal routes reject cross-origin and unauthenticated requests before service access', async () => {
  for (const kind of ['checkout', 'portal']) {
    const cross = routeFixture(kind);
    assert.equal((await cross.run({ origin: 'https://unrelated.example' })).status, 403);
    assert.deepEqual(cross.counts, { auth: 0, service: 0, config: 0, provider: 0 });
    const unauthenticated = routeFixture(kind, { user: null });
    assert.equal((await unauthenticated.run()).status, 401);
    assert.deepEqual(unauthenticated.counts, { auth: 1, service: 0, config: 1, provider: 0 });
  }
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
  assert.equal(r.f.calls.find(c => c.method === 'db.commit_billing_state').args.p_event_id, e.id);
});

test('real event route returns a retryable failure without exposing provider or database error details', async () => {
  const r = routeFixture('events'); r.f.readError = new Error('private infrastructure detail');
  const raw = JSON.stringify(event('invoice.paid', { id: 'in_fixture' }));
  const response = await r.run({ body: raw, signature: signed(raw) });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Billing event could not be processed.' });
  assert.equal(r.f.events.size, 0);
});
