import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { planFor } from '../../lib/billing/membership.ts';
import { emptyBillingState, beginCycle, applyGrant, applyPayment } from '../../lib/billing/entitlement-core.ts';
import { stopBilling } from '../../lib/billing/stop.ts';
import { fixture, config, USER, CYCLE, subscription } from './billing-fixtures.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';

const T = Date.parse('2026-11-14T12:00:00Z');
const iso = t => new Date(t).toISOString();
const row = overrides => ({ user_id: 'owner', state: emptyBillingState(), stripe_customer_id: 'cus_owned', stripe_subscription_id: null, checkout_flow: 'setup_schedule', ...overrides });
async function summary(record) {
  const query = { select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: record }; } };
  return planFor({ from(table) { assert.equal(table, 'memberships'); return query; } }, 'owner', T, false);
}
const { Plan } = loadTypeScript(new URL('../../app/dashboard/Plan.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': ({ children, ...props }) => jsx.jsx('a', { ...props, children }),
  '@/components/site/LocalTime': { LocalTime: ({ iso }) => jsx.jsx('time', { children: iso }) },
  '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy, './PlanActions': {
    PlanAction: ({ action, children, paymentsLeft }) => jsx.jsx('button', { 'data-action': action, 'data-payments-left': paymentsLeft, children }),
    RefreshPlan: () => jsx.jsx('button', { children: 'Check payment status' }),
  },
});
const html = (plan, offersLive = true) => renderToStaticMarkup(jsx.jsx(Plan, { plan, offersLive, canService: true }));

test('pending setup, a live checkout lease, and a subscription before its first invoice suppress duplicate Checkout', async () => {
  for (const overrides of [{ checkout_setup_pending: true }, { checkout_expires_at: iso(T + 60000) }, { stripe_subscription_id: 'sub_new' }]) {
    const plan = await summary(row(overrides));
    assert.equal(plan.paymentState, 'pending'); assert.equal(plan.canCheckout, false);
    assert.equal(plan.full, false); assert.equal(plan.canStop, true);
    const page = html(plan);
    assert.match(page, /Payment pending/); assert.match(page, /about an hour/);
    assert.match(page, /Check payment status/); assert.match(page, /Stop future payments/);
    assert.doesNotMatch(page, /Get full access/);
  }
});

test('failed and authentication-required payments offer recovery without granting access or restarting Checkout', async () => {
  for (const state of ['failed', 'action_required']) {
    const plan = await summary(row({ stripe_subscription_id: 'sub_owned', payment_status: { state, invoiceId: 'in_owned', recoverable: true, updatedAt: iso(T) } }));
    assert.equal(plan.paymentState, state); assert.equal(plan.canRecover, true); assert.equal(plan.canCheckout, false); assert.equal(plan.full, false);
    const page = html(plan);
    assert.match(page, /Recover payment/); assert.match(page, /Stop future payments/);
    assert.doesNotMatch(page, /Get full access|Payment pending/);
    assert.match(page, state === 'failed' ? /payment did not go through/ : /needs your confirmation/);
  }
});

test('canceling future billing leaves paid access and independent grants intact', async () => {
  let state = beginCycle(emptyBillingState(), { id: 'cycle', startedAt: iso(T - 1000) });
  state = applyPayment(state, { id: 'in_paid', cycleId: 'cycle', paidAt: iso(T), periodStart: iso(T), periodEnd: iso(T + 30 * 86400000) });
  state = applyGrant(state, { id: 'grant', source: 'assistance', from: T });
  const plan = await summary(row({ state, stripe_subscription_id: 'sub_stopped', payment_status: { state: 'canceled', updatedAt: iso(T) } }));
  assert.equal(plan.paymentState, 'canceled'); assert.equal(plan.canStop, false); assert.equal(plan.canCheckout, false);
  assert.equal(plan.full, true); assert.equal(plan.until, iso(T + 730 * 86400000));
  const page = html(plan, false);
  assert.match(page, /Future payments have stopped/); assert.match(page, /Full access until/);
  assert.match(page, /fee assistance/); assert.match(page, /Manage payment/);
  assert.doesNotMatch(page, /Get full access|Stop future payments/);
});

test('an old canceled subscription or expired empty checkout does not pretend another payment is processing', async () => {
  const canceled = await summary(row({ stripe_subscription_id: 'sub_old', payment_status: { state: 'canceled', updatedAt: iso(T) } }));
  assert.equal(canceled.paymentState, 'canceled'); assert.equal(canceled.canCheckout, true);
  const expired = await summary(row({ checkout_expires_at: iso(T - 1) }));
  assert.equal(expired.paymentState, null); assert.equal(expired.canCheckout, true);
});

test('a failed renewal does not erase the previously purchased access period', async () => {
  let state = beginCycle(emptyBillingState(), { id: 'cycle', startedAt: iso(T - 1000) });
  state = applyPayment(state, { id: 'in_paid', cycleId: 'cycle', paidAt: iso(T), periodStart: iso(T), periodEnd: iso(T + 30 * 86400000) });
  const plan = await summary(row({ state, stripe_subscription_id: 'sub_owned', payment_status: { state: 'failed', invoiceId: 'in_new', recoverable: true, updatedAt: iso(T) } }));
  assert.equal(plan.full, true); assert.equal(plan.canRecover, true);
  const page = html(plan); assert.match(page, /Full access until/); assert.match(page, /Recover payment/);
});

test('a new checkout reservation overrides an older canceled display state', async () => {
  const plan = await summary(row({ checkout_expires_at: iso(T + 60000), payment_status: { state: 'canceled', updatedAt: iso(T - 60000) } }));
  assert.equal(plan.paymentState, 'pending'); assert.equal(plan.canCheckout, false);
});

test('an unfinished stop keeps the checkout barrier and exposes a clear retry', async () => {
  const plan = await summary(row({ billing_stopping: true, stripe_subscription_id: 'sub_owned' }));
  assert.equal(plan.paymentState, 'stopping'); assert.equal(plan.canCheckout, false); assert.equal(plan.canStop, true);
  const page = html(plan); assert.match(page, /Retry stopping payments/); assert.doesNotMatch(page, /Get full access/);
});


test('draft or uncollectible payment failures do not offer a recovery link that cannot work', async () => {
  for (const recoverable of [false, undefined]) {
    for (const state of ['failed', 'action_required']) {
      const plan = await summary(row({ stripe_subscription_id: 'sub_owned', payment_status: { state, invoiceId: 'in_unpayable', recoverable, updatedAt: iso(T) } }));
      assert.equal(plan.canRecover, false); assert.equal(plan.canCheckout, false);
      const page = html(plan);
      assert.doesNotMatch(page, /Recover payment/);
      assert.match(page, /Manage payment/); assert.match(page, /Contact support/); assert.match(page, /Stop future payments/);
    }
  }
});


test('Managed Payments pending state does not promise the schedule-specific draft delay', async () => {
  const plan = await summary(row({ checkout_flow: 'managed', checkout_setup_pending: true }));
  assert.equal(plan.paymentState, 'pending'); assert.equal(plan.canCheckout, false);
  const page = html(plan);
  assert.match(page, /waiting for payment confirmation/);
  assert.doesNotMatch(page, /about an hour/);
});


test('an uncertain Managed Checkout stays pending after its lease expires and retains the stop action', async () => {
  const plan = await summary(row({ checkout_flow: 'managed', checkout_session_pending: true, checkout_expires_at: iso(T - 1) }));
  assert.equal(plan.paymentState, 'pending'); assert.equal(plan.canCheckout, false); assert.equal(plan.canStop, true);
  const page = html(plan); assert.match(page, /Stop future payments/); assert.doesNotMatch(page, /Get full access/);
});

test('successful stop clears failed payment UI without a webhook while retaining access and remaining payment count', async () => {
  const f = fixture();
  f.row.state = beginCycle(emptyBillingState(), { id: CYCLE, startedAt: iso(T - 1000) });
  f.row.state = applyPayment(f.row.state, { id: 'in_paid', cycleId: CYCLE, paidAt: iso(T), periodStart: iso(T), periodEnd: iso(T + 86400000) });
  f.row.stripe_subscription_id = 'sub_fixture'; f.row.checkout_expires_at = null;
  f.row.payment_status = { state: 'failed', invoiceId: 'in_failed', recoverable: true, updatedAt: iso(T) };
  f.subscriptions.push(subscription());
  const before = structuredClone(f.row.state);
  assert.deepEqual(await stopBilling(f.db, f.stripe, config, USER), { stopped: true });
  const paid = await planFor(f.db, USER, T, false);
  assert.equal(paid.paymentState, 'canceled'); assert.equal(paid.full, true); assert.equal(paid.canCheckout, false);
  assert.equal(paid.canRecover, false); assert.equal(paid.canStop, false); assert.equal(paid.paymentsLeft, 3);
  assert.deepEqual(f.row.state, before);
  const expired = await planFor(f.db, USER, T + 2 * 86400000, false);
  assert.equal(expired.full, false); assert.equal(expired.canCheckout, true); assert.equal(expired.paymentsLeft, 3);
  assert.doesNotMatch(html(paid), /Recover payment|Stop future payments/);
});


test('the purchase action receives the remaining count from the server plan', async () => {
  let state = beginCycle(emptyBillingState(), { id: 'cycle', startedAt: iso(T - 50 * 86400000) });
  state = applyPayment(state, { id: 'in_old', cycleId: 'cycle', paidAt: iso(T - 40 * 86400000), periodStart: iso(T - 40 * 86400000), periodEnd: iso(T - 10 * 86400000) });
  const plan = await summary(row({ state, payment_status: { state: 'canceled', updatedAt: iso(T) } }));
  assert.equal(plan.paymentsLeft, 3); assert.equal(plan.canCheckout, true);
  // The count travels with the plan to the purchase screen, which reads it
  // from the server again (test/unit/purchase-flow.test.mjs).
  assert.match(html(plan), /href="\/full-access"[^>]*>Get full access</);
  assert.doesNotMatch(html(plan), /data-action="checkout"/);
});

// Stripe keeps a Checkout page open for an hour. A buyer who steps back from
// it used to be told only that a payment was pending, with no way forward
// until the hour ran out.
test('a Managed Checkout that was opened and not paid on can be gone back to; anything further along cannot', async () => {
  const open = { checkout_flow: 'managed', checkout_managed_terms: { cycleId: 'cycle', payments: 4 }, checkout_expires_at: iso(T + 60000) };
  const plan = await summary(row(open));
  assert.equal(plan.paymentState, 'pending'); assert.equal(plan.canCheckout, false); assert.equal(plan.canResumeCheckout, true);
  const page = html(plan);
  assert.match(page, /href="\/full-access"[^>]*>Continue to payment</);
  assert.match(page, /If you did not finish paying, choose Continue to payment\./);
  assert.doesNotMatch(page, /Get full access/);
  assert.doesNotMatch(html(plan, false), /Continue to payment|href="\/full-access"/, 'a purchase pause offers no way back to Checkout');
  for (const further of [{ checkout_setup_started_at: iso(T) }, { checkout_setup_pending: true }, { billing_stopping: true }, { deleting: true },
      { checkout_managed_terms: null }, { checkout_flow: 'setup_schedule' },
      { payment_status: { state: 'failed', updatedAt: iso(T) } }, { payment_status: { state: 'action_required', updatedAt: iso(T) } }]) {
    const later = await summary(row({ ...open, ...further }));
    assert.equal(later.canResumeCheckout, false, JSON.stringify(further));
    assert.doesNotMatch(html(later), /Continue to payment/, JSON.stringify(further));
  }
  // Once the hour is up the page is gone, and the purchase starts over.
  for (const expired of [{ checkout_expires_at: iso(T - 1) }, { checkout_expires_at: null }]) {
    const lapsed = await summary(row({ ...open, ...expired }));
    assert.equal(lapsed.canResumeCheckout, false); assert.equal(lapsed.canCheckout, true);
    assert.match(html(lapsed), /href="\/full-access"[^>]*>Get full access</);
  }
});

test('an account that already has full access is never shown a way back to Checkout', async () => {
  let state = beginCycle(emptyBillingState(), { id: 'cycle', startedAt: iso(T - 1000) });
  state = applyGrant(state, { id: 'grant', source: 'founding', from: T });
  const plan = await summary(row({ state, checkout_flow: 'managed', checkout_managed_terms: { cycleId: 'cycle', payments: 4 }, checkout_expires_at: iso(T + 60000) }));
  assert.equal(plan.full, true); assert.equal(plan.canResumeCheckout, false);
});
