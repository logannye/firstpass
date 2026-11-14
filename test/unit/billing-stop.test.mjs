import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stopBilling } from '../../lib/billing/stop.ts';
import { completeSetup, startCheckout } from '../../lib/billing/checkout.ts';
import { resolveOwnedInvoice, cleanupOwnedInvoices } from '../../lib/billing/ownership.ts';
import { beginCycle, applyPayment, applyGrant, entitlement } from '../../lib/billing/entitlement-core.ts';
import { fixture, config, T, USER, CYCLE, iso, invoice, subscription, schedule, completedSession } from './billing-fixtures.mjs';

function ready() {
  const f = fixture();
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  f.row.checkout_expires_at = null;
  return f;
}
function unrelatedInvoice() {
  return { id: 'in_unrelated', livemode: false, customer: 'cus_fixture', status: 'open', parent: null, metadata: {} };
}

test('unrelated customer invoices and subscriptions do not block a FirstPass purchase', async () => {
  const f = fixture();
  f.openInvoices.push(unrelatedInvoice());
  f.subscriptions.push({ ...subscription('sub_other'), metadata: {}, items: { has_more: false, data: [{ price: { id: 'price_other' }, quantity: 1 }] } });
  await startCheckout(f.db, f.stripe, config, USER, T);
  assert.equal(f.calls.filter(c => c.method === 'checkout.create').length, 1);
});

test('owned invoices require customer, purchase-cycle, and configured-price agreement', async () => {
  for (const change of [i => i.customer = 'cus_other', i => i.parent.subscription_details.metadata.cycle_id = 'other', i => i.lines.data[0].pricing.price_details.price = 'price_other']) {
    const f = ready(); const bill = invoice(); change(bill);
    await assert.rejects(resolveOwnedInvoice(f.db, f.stripe, config, bill));
  }
  const f = ready();
  assert.equal(await resolveOwnedInvoice(f.db, f.stripe, config, unrelatedInvoice()), null);
});

test('stop cancels only owned billing, closes payable invoices, and retains purchased access', async () => {
  const f = ready();
  f.row.state = applyPayment(f.row.state, { id: 'in_paid', cycleId: CYCLE, paidAt: iso(T), periodStart: iso(T), periodEnd: iso(T + 86400000) });
  f.subscriptions.push(subscription());
  f.schedules.push(schedule());
  f.invoices.set('in_paid', invoice('in_paid'));
  f.openInvoices.push({ ...invoice('in_due'), status: 'open' }, unrelatedInvoice());
  f.row.state = applyGrant(f.row.state, { id: 'founder', source: 'founding', from: T });
  const before = structuredClone(f.row.state);
  assert.deepEqual(await stopBilling(f.db, f.stripe, config, USER), { stopped: true });
  assert.equal(f.schedules[0].status, 'canceled');
  assert.equal(f.openInvoices[0].status, 'void');
  assert.equal(f.openInvoices[1].status, 'open');
  assert.equal(f.invoices.get('in_paid').status, 'paid');
  assert.deepEqual(f.row.state, before);
  assert.equal(entitlement(f.row.state, T, true).full, true);
  assert.equal(f.row.billing_stopping, false);
});

test('a stopped unpaid cycle resumes with only its remaining payments', async () => {
  const f = ready();
  f.row.state = beginCycle(fixture().row.state, { id: CYCLE, startedAt: iso(T - 50 * 86400000) });
  f.row.state = applyPayment(f.row.state, { id: 'in_paid', cycleId: CYCLE, paidAt: iso(T - 40 * 86400000), periodStart: iso(T - 40 * 86400000), periodEnd: iso(T - 10 * 86400000) });
  f.subscriptions.push(subscription()); f.schedules.push(schedule());
  f.invoices.set('in_paid', invoice('in_paid'));
  f.openInvoices.push({ ...invoice('in_failed'), status: 'uncollectible' });
  await stopBilling(f.db, f.stripe, config, USER);
  await startCheckout(f.db, f.stripe, config, USER, T);
  const body = f.calls.find(c => c.method === 'checkout.create').args[0];
  assert.equal(body.metadata.payments_left, '3');
  assert.equal(f.row.state.cycles.length, 1);
});

test('draft subscription invoices finalize without collection then become permanently void', async () => {
  const f = ready();
  f.openInvoices.push({ ...invoice('in_draft'), status: 'draft', auto_advance: true });
  await cleanupOwnedInvoices(f.db, f.stripe, config, f.row);
  assert.equal(f.openInvoices[0].status, 'void');
  const mutations = f.calls.filter(c => ['invoices.update', 'invoices.finalize', 'invoices.void'].includes(c.method));
  assert.deepEqual(mutations.map(c => c.method), ['invoices.update', 'invoices.finalize', 'invoices.void']);
  assert.deepEqual(mutations[1].args[1], { auto_advance: false });
});

test('a provider failure retains the stopping barrier and retry completes cleanup', async () => {
  const f = ready(); f.schedules.push(schedule()); f.failCancellation = true;
  await assert.rejects(stopBilling(f.db, f.stripe, config, USER));
  assert.equal(f.row.billing_stopping, true);
  assert.ok((await f.db.rpc('reserve_billing_checkout', { p_user_id: USER })).error);
  f.failCancellation = false;
  await stopBilling(f.db, f.stripe, config, USER);
  assert.equal(f.row.billing_stopping, false);
});

test('an uncertain provider create remains blocked rather than reporting a successful stop', async () => {
  const f = ready(); f.row.checkout_expires_at = iso(T + 100000);
  f.stripe.subscriptionSchedules.create = async () => { throw new Error('unknown result'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  await assert.rejects(stopBilling(f.db, f.stripe, config, USER));
  assert.equal(f.row.checkout_setup_pending, true);
  assert.equal(f.row.billing_stopping, true);
  assert.equal(f.calls.some(c => c.method === 'db.finish_billing_stop'), false);
});

test('stop recovers a lost create response before canceling the exact schedule', async () => {
  const f = ready(); f.row.checkout_expires_at = iso(T + 100000);
  const create = f.stripe.subscriptionSchedules.create;
  f.stripe.subscriptionSchedules.create = async (...args) => { await create(...args); throw new Error('lost'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  await stopBilling(f.db, f.stripe, config, USER);
  assert.equal(f.schedules.length, 1);
  assert.equal(f.schedules[0].status, 'canceled');
  assert.equal(f.row.checkout_setup_pending, false);
});

test('subscription cancellation cleanup is scoped and does not close another purchase invoice', async () => {
  const f = ready();
  const old = { ...invoice('in_old'), status: 'open' };
  old.parent.subscription_details.subscription = 'sub_old';
  f.openInvoices.push(old, { ...invoice('in_current'), status: 'open' });
  await cleanupOwnedInvoices(f.db, f.stripe, config, f.row, { subscriptionId: 'sub_old' });
  assert.equal(f.openInvoices[0].status, 'void'); assert.equal(f.openInvoices[1].status, 'open');
});


test('a stale concurrent stop worker cannot expire a new purchase after another worker finishes', async () => {
  const f = ready();
  const list = f.stripe.checkout.sessions.list;
  let release, entered;
  const paused = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  let first = true;
  f.stripe.checkout.sessions.list = args => {
    if (!first) return list(args);
    first = false;
    return (async function* () { entered(); await gate; yield* f.sessions; })();
  };
  const stale = stopBilling(f.db, f.stripe, config, USER);
  await paused;
  await stopBilling(f.db, f.stripe, config, USER);
  const reserved = await f.db.rpc('reserve_billing_checkout', { p_user_id: USER });
  assert.equal(reserved.error, undefined);
  const session = { id: 'cs_new', status: 'open', livemode: false, customer: 'cus_fixture',
    metadata: { user_id: USER, cycle_id: CYCLE, checkout_attempt: reserved.data.checkout_attempt } };
  f.sessions.push(session);
  release();
  await assert.rejects(stale, /stop ownership changed/);
  assert.equal(session.status, 'open');
  assert.equal(f.calls.some(c => c.method === 'checkout.expire' && c.args[0] === session.id), false);
});
