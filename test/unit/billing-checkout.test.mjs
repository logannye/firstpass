import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sandboxConfig } from '../../lib/billing/stripe.ts';
import { startCheckout, completeSetup, openPortal } from '../../lib/billing/checkout.ts';

test('sandbox purchase configuration requires enabled offers and a verified test context', () => {
  assert.equal(sandboxConfig('http://localhost:3252/api/billing/checkout', env).origin, env.BILLING_TEST_ORIGIN);
  for (const delta of [{ BILLING_LIVE: '0' }, { VERCEL_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_live_bad' }, { BILLING_ORIGIN: 'https://firstpassmd.com' }]) assert.throws(() => sandboxConfig('http://localhost:3252/api/billing/checkout', { ...env, ...delta }));
  assert.throws(() => sandboxConfig('http://example.com/api/billing/checkout', env));
});

import { fixture, env, config, T, USER, CYCLE, ATTEMPT, completedSession, iso, invoice, subscription, schedule } from './billing-fixtures.mjs';
import { beginCycle, applyPayment, entitlement } from '../../lib/billing/entitlement-core.ts';
const withCycle = f => { f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) }); return f; };

test('setup Checkout states the finite mandate and cannot directly start an unlimited subscription', async () => {
  const f = fixture();
  const result = await startCheckout(f.db, f.stripe, config, USER, T);
  assert.match(result.url, /^https:\/\/checkout.stripe.com/);
  const { args: [body, options] } = f.calls.find(c => c.method === 'checkout.create');
  assert.equal(body.mode, 'setup'); assert.deepEqual(body.allowed_payment_method_types, ['card']);
  assert.equal(body.consent_collection.terms_of_service, 'required');
  assert.match(body.custom_text.submit.message, /4 monthly payments of \$15/);
  assert.match(body.custom_text.submit.message, /No automatic fifth/);
  assert.equal(body.metadata.user_id, USER); assert.equal(body.metadata.checkout_attempt, ATTEMPT);
  assert.equal(options.idempotencyKey, `firstpass-checkout-${ATTEMPT}`);
  assert.equal(f.row.state.invoices.length, 0); assert.equal(f.schedules.length, 0);
});

test('repeated Checkout clicks reuse the same cycle, attempt, and provider request', async () => {
  const f = fixture();
  await startCheckout(f.db, f.stripe, config, USER, T);
  await startCheckout(f.db, f.stripe, config, USER, T + 50);
  const calls = f.calls.filter(c => c.method === 'checkout.create');
  assert.deepEqual(calls[0].args, calls[1].args);
  assert.equal(f.row.state.cycles.length, 1);
});

test('wrong price, active subscriptions/schedules, and unsettled invoices prevent Checkout', async () => {
  for (const set of [f => f.price.unit_amount = 1400, f => f.price.livemode = true,
    f => f.subscriptions.push(subscription('sub_fixture', 'past_due')), f => f.schedules.push(schedule('sched_fixture', 'not_started')), f => f.openInvoices.push({ ...invoice('in_open'), status: 'open' })]) {
    const f = withCycle(fixture()); set(f);
    await assert.rejects(startCheckout(f.db, f.stripe, config, USER, T));
    assert.equal(f.calls.some(c => c.method === 'checkout.create'), false);
  }
});

test('completed setup creates a finite four-month schedule before linking billing; setup grants no access', async () => {
  const f = withCycle(fixture());
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  const { args: [body, options] } = f.calls.find(c => c.method === 'schedules.create');
  assert.equal(body.end_behavior, 'cancel');
  assert.deepEqual(body.phases[0].duration, { interval: 'month', interval_count: 4 });
  assert.deepEqual(body.phases[0].items, [{ price: 'price_fixture', quantity: 1 }]);
  assert.equal(body.default_settings.default_payment_method, undefined);
  assert.deepEqual(body.phases[0].metadata, { firstpass_plan: 'firstpass-step1-v1', user_id: USER, cycle_id: CYCLE, checkout_attempt: ATTEMPT });
  assert.equal(options.idempotencyKey, `firstpass-schedule-${ATTEMPT}`);
  assert.equal(f.row.stripe_subscription_id, 'sub_fixture');
  assert.equal(entitlement(f.row.state, T, true).full, false);
});

test('an unfinished paid cycle resumes with only the remaining three monthly payments', async () => {
  const f = fixture();
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 40 * 86400000) });
  f.row.state = applyPayment(f.row.state, { id: 'in_previous', cycleId: CYCLE, paidAt: iso(T - 40 * 86400000), periodStart: iso(T - 40 * 86400000), periodEnd: iso(T - 10 * 86400000) });
  const session = completedSession(); session.metadata.payments_left = '3';
  await completeSetup(f.db, f.stripe, config, session, T);
  assert.equal(f.schedules[0].phases[0].duration.interval_count, 3);
  assert.equal(f.row.state.cycles.length, 1);
});

test('duplicate setup after linkage does not call Stripe again', async () => {
  const f = withCycle(fixture());
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  f.calls.length = 0;
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.calls.filter(c => !c.method.startsWith('db.')).length, 0);
  assert.equal(f.schedules.length, 1);
});

test('a replay finds the prior schedule by durable metadata, without relying on provider idempotency lifetime', async () => {
  const f = withCycle(fixture());
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  f.row.checkout_setup_pending = true; f.row.stripe_subscription_id = null; f.row.stripe_schedule_id = null;
  f.row.checkout_expires_at = iso(T - 86400000);
  f.calls.length = 0;
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.calls.some(c => c.method === 'schedules.create'), false);
  assert.equal(f.row.stripe_subscription_id, 'sub_fixture');
});

test('failed database linkage cancels the created schedule and a later retry cannot recreate it', async () => {
  const f = withCycle(fixture());
  f.failRpc = name => name === 'resolve_billing_setup';
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.schedules[0].status, 'canceled');
  assert.deepEqual(f.calls.find(c => c.method === 'schedules.cancel').args[1], { invoice_now: false, prorate: false });
  f.failRpc = null;
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.schedules.length, 1);
  assert.equal(f.row.checkout_setup_pending, false);
});

test('missing consent, wrong setup owner, changed amount, or live setup never creates a schedule', async () => {
  for (const set of [(_f, s) => s.consent = null, (f) => f.setup.customer = 'cus_other', (_f, s) => s.metadata.payments_left = '3', f => f.setup.livemode = true]) {
    const f = withCycle(fixture()); const session = completedSession(); set(f, session);
    await assert.rejects(completeSetup(f.db, f.stripe, config, session, T));
    assert.equal(f.schedules.length, 0);
  }
});

test('portal only uses stored customer and a reviewed cancellation configuration', async () => {
  const f = fixture();
  assert.deepEqual(await openPortal(f.db, f.stripe, config, USER), { url: 'https://billing.stripe.com/fixture' });
  assert.equal(f.calls.find(c => c.method === 'portal.create').args[0].customer, 'cus_fixture');
  f.portal.features.subscription_update.enabled = true;
  await assert.rejects(openPortal(f.db, f.stripe, config, USER));
});

test('a delayed paid invoice webhook blocks a new mandate until its ledger identity exists', async () => {
  const f = withCycle(fixture());
  f.subscriptions.push(subscription('sub_fixture', 'canceled'));
  f.schedules.push(schedule('sub_sched_previous', 'completed'));
  f.invoices.set('in_missing', invoice('in_missing'));
  await assert.rejects(startCheckout(f.db, f.stripe, config, USER, T));
  assert.equal(f.calls.some(c => c.method === 'checkout.create'), false);
  const g = withCycle(fixture());
  g.subscriptions.push(subscription('sub_fixture', 'canceled'));
  g.invoices.set('in_missing', invoice('in_missing'));
  await assert.rejects(completeSetup(g.db, g.stripe, config, completedSession(), T));
  assert.equal(g.schedules.length, 0);
});

test('a full-access refusal never reserves Checkout or blocks account deletion', async () => {
  const f = withCycle(fixture());
  f.row.state = applyPayment(f.row.state, { id: 'in_full', cycleId: CYCLE, paidAt: iso(T), periodStart: iso(T), periodEnd: iso(T + 86400000) });
  await assert.rejects(startCheckout(f.db, f.stripe, config, USER, T));
  assert.equal(f.calls.some(c => c.method === 'db.reserve_billing_checkout'), false);
  assert.equal(f.calls.some(c => !c.method.startsWith('db.')), false);
});

test('portal refuses default policies, cancellation prorations, or returned retention offers', async () => {
  for (const mutate of [f => f.portal.is_default = true, f => f.portal.features.subscription_cancel.proration_behavior = 'create_prorations', f => f.portalFlow = { subscription_cancel: { retention: { type: 'coupon_offer' } } }]) {
    const f = fixture(); mutate(f);
    await assert.rejects(openPortal(f.db, f.stripe, config, USER));
  }
});


test('Checkout identifiers are stable per attempt and use an eight-letter suffix', async () => {
  const f = fixture();
  await startCheckout(f.db, f.stripe, config, USER, T);
  await startCheckout(f.db, f.stripe, config, USER, T);
  const values = f.calls.filter(c => c.method === 'checkout.create').map(c => c.args[0].integration_identifier);
  assert.match(values[0], /^firstpass-setup-[a-z]{8}$/);
  assert.equal(values[0], values[1]);
});

test('schedule inherits the customer payment method so portal updates can affect retries', async () => {
  const f = withCycle(fixture());
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  const update = f.calls.find(c => c.method === 'customers.update');
  assert.deepEqual(update.args[1], { invoice_settings: { default_payment_method: 'pm_fixture' } });
  const body = f.calls.find(c => c.method === 'schedules.create').args[0];
  assert.equal(body.default_settings.default_payment_method, undefined);
  assert.deepEqual(body.billing_mode, { type: 'flexible' });
});

test('live new purchases remain refused before any provider or database mutation', async () => {
  const f = withCycle(fixture());
  await assert.rejects(startCheckout(f.db, f.stripe, { ...config, mode: 'live' }, USER, T));
  await assert.rejects(completeSetup(f.db, f.stripe, { ...config, mode: 'live' }, completedSession(), T));
  assert.equal(f.calls.length, 0);
});

test('portal must expose payment method updates and invoice history', async () => {
  for (const key of ['payment_method_update', 'invoice_history']) {
    const f = fixture(); f.portal.features[key] = { enabled: false };
    await assert.rejects(openPortal(f.db, f.stripe, config, USER));
  }
});

test('Managed Payments portal disables subscription cancellation and reactivation controls', async () => {
  const f = fixture(), managed = { ...config, integration: 'managed_payments' };
  await assert.rejects(openPortal(f.db, f.stripe, managed, USER));
  assert.equal(f.calls.some(c => c.method === 'portal.create'), false);
  f.portal.features.subscription_cancel.enabled = false;
  assert.deepEqual(await openPortal(f.db, f.stripe, managed, USER), { url: 'https://billing.stripe.com/fixture' });
  assert.equal(f.portal.features.payment_method_update.enabled, true);
  assert.equal(f.portal.features.invoice_history.enabled, true);
});
