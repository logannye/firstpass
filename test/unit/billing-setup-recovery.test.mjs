import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeSetup } from '../../lib/billing/checkout.ts';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
import { fixture, config, T, USER, CYCLE, ATTEMPT, iso, completedSession } from './billing-fixtures.mjs';

function ready() {
  const f = fixture();
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  return f;
}

test('a schedule created before a lost response is recovered after expiry without a second create', async () => {
  const f = ready();
  const create = f.stripe.subscriptionSchedules.create;
  f.stripe.subscriptionSchedules.create = async (...args) => { await create(...args); throw new Error('response lost'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.row.checkout_setup_pending, true);
  assert.equal(f.row.stripe_subscription_id, null);
  f.row.checkout_expires_at = iso(T - 1000);
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.calls.filter(c => c.method === 'schedules.create').length, 1);
  assert.equal(f.row.stripe_subscription_id, 'sub_fixture');
  assert.equal(f.row.stripe_schedule_id, 'sub_sched_fixture');
  assert.equal(f.row.checkout_setup_pending, false);
});

test('an unknown create outcome keeps its durable barrier and never creates again on replay', async () => {
  const f = ready();
  let attempts = 0;
  f.stripe.subscriptionSchedules.create = async () => { attempts++; throw new Error('unknown provider outcome'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  f.row.checkout_expires_at = iso(T - 1000);
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(attempts, 1);
  assert.equal(f.row.checkout_setup_pending, true);
  const reserve = await f.db.rpc('reserve_billing_checkout', { p_user_id: USER });
  assert.ok(reserve.error);
  const deletion = await f.db.rpc('mark_billing_deleting', { p_user_id: USER });
  assert.ok(deletion.error);
  assert.equal(f.row.deleting, false);
});

test('a lost first-claim acknowledgment never permits a second claimant to issue create', async () => {
  const f = ready();
  const rpc = f.db.rpc;
  f.db.rpc = async (name, args) => {
    const result = await rpc(name, args);
    return name === 'claim_billing_setup' ? { error: new Error('claim acknowledgment lost') } : result;
  };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.row.checkout_setup_pending, true);
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.calls.some(c => c.method === 'schedules.create'), false);
});

test('concurrent completion claims once and a retry resolves the same finite schedule', async () => {
  const f = ready();
  await Promise.allSettled([completeSetup(f.db, f.stripe, config, completedSession(), T), completeSetup(f.db, f.stripe, config, completedSession(), T)]);
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.calls.filter(c => c.method === 'schedules.create').length, 1);
  assert.equal(f.schedules.length, 1);
  assert.equal(f.row.checkout_setup_pending, false);
});

test('failed linkage compensates once and a later retry reconciles the canceled outcome', async () => {
  const f = ready();
  f.failRpc = name => name === 'resolve_billing_setup';
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.schedules[0].status, 'canceled');
  assert.equal(f.row.checkout_setup_pending, true);
  f.failRpc = null;
  f.row.checkout_expires_at = iso(T - 1000);
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.row.checkout_setup_pending, false);
  assert.equal(f.calls.filter(c => c.method === 'schedules.create').length, 1);
});

test('a lost database commit acknowledgment does not cancel the linked schedule', async () => {
  const f = ready();
  const rpc = f.db.rpc;
  f.db.rpc = async (name, args) => {
    const result = await rpc(name, args);
    return name === 'resolve_billing_setup' ? { error: new Error('acknowledgment lost') } : result;
  };
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.row.checkout_setup_pending, false);
  assert.equal(f.schedules[0].status, 'active');
  assert.equal(f.calls.some(c => c.method === 'schedules.cancel'), false);
});

test('recovery rejects changed ownership, count, finite phase bounds, or a deletion barrier', async () => {
  for (const change of [
    f => f.schedules[0].customer = 'cus_other',
    f => f.schedules[0].metadata.payments_left = '5',
    f => f.schedules[0].phases[0].end_date += 86400,
    f => f.schedules[0].end_behavior = 'release',
    f => f.row.deleting = true,
    f => f.row.checkout_attempt = '44444444-4444-4444-8444-444444444444',
  ]) {
    const f = ready();
    const create = f.stripe.subscriptionSchedules.create;
    f.stripe.subscriptionSchedules.create = async (...args) => { await create(...args); throw new Error('response lost'); };
    await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
    change(f);
    await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
    assert.equal(f.row.checkout_setup_pending, true);
    assert.equal(f.calls.filter(c => c.method === 'schedules.create').length, 1);
  }
});

test('an expired attempt that never claimed creation cannot create a schedule', async () => {
  const f = ready(); f.row.checkout_expires_at = iso(T - 1000);
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.schedules.length, 0);
  assert.equal(f.calls.some(c => c.method === 'schedules.create'), false);
});


test('a canceled schedule with null subscription resolves terminally and replay never creates again', async () => {
  const f = ready();
  const create = f.stripe.subscriptionSchedules.create;
  f.stripe.subscriptionSchedules.create = async (...args) => { await create(...args); throw new Error('response lost'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  Object.assign(f.schedules[0], { status: 'canceled', subscription: null, released_subscription: null });
  f.row.checkout_expires_at = iso(T - 1000);
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.row.checkout_setup_pending, false);
  assert.equal(f.row.stripe_subscription_id, null);
  await completeSetup(f.db, f.stripe, config, completedSession(), T);
  assert.equal(f.calls.filter(c => c.method === 'schedules.create').length, 1);
});

test('a nonterminal schedule without its subscription cannot resolve an uncertain setup', async () => {
  const f = ready();
  const create = f.stripe.subscriptionSchedules.create;
  f.stripe.subscriptionSchedules.create = async (...args) => { await create(...args); throw new Error('response lost'); };
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  f.schedules[0].subscription = null;
  await assert.rejects(completeSetup(f.db, f.stripe, config, completedSession(), T));
  assert.equal(f.row.checkout_setup_pending, true);
});
