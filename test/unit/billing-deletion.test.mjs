import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { fixture, env, USER, CYCLE, T, iso, invoice, subscription, schedule } from './billing-fixtures.mjs';
const REQUEST_URL = env.BILLING_TEST_ORIGIN;
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
const ready = () => { const f = fixture(); f.row.checkout_expires_at = null; f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) }); return f; };

test('billing off with no migration or provider record never reads credentials or calls Stripe', async () => {
  const noSecrets = new Proxy({ BILLING_LIVE: '0' }, { get(target, key) { if (!['BILLING_LIVE', 'BILLING_PROVIDER_MODE'].includes(key)) throw new Error('secret read'); return target[key]; } });
  for (const code of ['42P01', 'PGRST205']) {
    const f = ready(); f.readError = { code };
    await prepareBillingDeletion(f.db, USER, '', noSecrets, f.stripe);
    assert.equal(f.calls.length, 1);
  }
  const f = ready(); f.row.stripe_customer_id = null;
  await prepareBillingDeletion(f.db, USER, '', noSecrets, f.stripe);
  assert.equal(f.row.deleting, true);
  assert.equal(f.calls.some(c => !c.method.startsWith('db.')), false);
});

test('unexpected database failure and missing schema while enabled fail closed', async () => {
  for (const code of ['PGRST205', '08006']) {
    const f = ready(); f.readError = { code };
    await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe));
  }
});

test('pending Checkout blocks deletion before provider calls', async () => {
  const f = fixture();
  await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe));
  assert.equal(f.row.deleting, false);
  assert.equal(f.calls.some(c => !c.method.startsWith('db.')), false);
});

test('deletion expires owned sessions, cancels owned billing, and voids open invoices while offers are off', async () => {
  const f = ready();
  f.sessions.push({ id: 'cs_old', livemode: false, status: 'open', customer: 'cus_fixture', metadata: { user_id: USER, cycle_id: CYCLE } });
  f.schedules.push(schedule('sched_old'), schedule('sched_done', 'completed'));
  f.subscriptions.push(subscription('sub_old', 'past_due'), subscription('sub_older', 'canceled'));
  f.openInvoices.push({ ...invoice('in_old'), status: 'open' });
  await prepareBillingDeletion(f.db, USER, REQUEST_URL, { ...env, BILLING_LIVE: '0' }, f.stripe);
  assert.equal(f.row.deleting, true);
  assert.equal(f.sessions[0].status, 'expired'); assert.equal(f.schedules[0].status, 'canceled');
  assert.equal(f.subscriptions[0].status, 'canceled'); assert.equal(f.openInvoices[0].status, 'void');
  assert.equal(f.calls.filter(c => c.method === 'schedules.cancel').length, 1);
});

test('failed provider cancellation refuses deletion and leaves the deletion interlock set', async () => {
  const f = ready(); f.failCancellation = true;
  f.schedules.push(schedule('sched_active'));
  await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe));
  assert.equal(f.row.deleting, true);
});

test('cleanup refuses mismatched key mode and unsafe test deployment origins', async () => {
  for (const delta of [{ VERCEL_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_live_bad' }, { BILLING_ORIGIN: 'https://www.firstpassmd.com' }, { STRIPE_SECRET_KEY: '' }]) {
    const f = ready();
    await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, { ...env, BILLING_LIVE: '0', ...delta }, f.stripe));
    assert.equal(f.calls.some(c => !c.method.startsWith('db.')), false);
  }
});



test('uncollectible invoices are voided and drafts cannot advance after deletion', async () => {
  const f = ready();
  f.openInvoices.push({ ...invoice('in_uncollectible'), status: 'uncollectible' }, { ...invoice('in_draft'), status: 'draft', auto_advance: true });
  await prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe);
  assert.equal(f.openInvoices[0].status, 'void'); assert.equal(f.openInvoices[1].auto_advance, false); assert.equal(f.openInvoices[1].status, 'void');
  const g = ready(); g.failCancellation = true;
  g.openInvoices.push({ ...invoice('in_uncollectible'), status: 'uncollectible' });
  await assert.rejects(prepareBillingDeletion(g.db, USER, REQUEST_URL, env, g.stripe));
  assert.equal(g.row.deleting, true);
});

import { loadTypeScript } from '../load-typescript.mjs';
function deleteActionFixture({ failure = false, deleteError = null } = {}) {
  const f = ready();
  f.schedules.push(schedule('sched_action'));
  f.failCancellation = failure;
  const order = [];
  f.db.auth = { admin: { deleteUser: async id => { order.push(['delete', id]); return { error: deleteError }; } } };
  const jar = { getAll: () => [{ name: 'sb-project-auth-token' }, { name: 'unrelated-cookie' }], delete: name => order.push(['clear-cookie', name]) };
  const { deleteAccount } = loadTypeScript(new URL('../../app/account/delete/actions.ts', import.meta.url), {
    'next/headers': { headers: async () => new Headers({ origin: REQUEST_URL }), cookies: async () => jar },
    'next/navigation': { redirect: path => { order.push(['redirect', path]); throw Object.assign(new Error('redirect'), { path }); } },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: USER, email: 'student@example.test' } } }), signOut: async () => { order.push(['sign-out']); } } }) },
    '@/lib/exam/db': { serviceClient: () => f.db },
    '@/lib/billing/stripe-deletion': { prepareBillingDeletion: async (db, userId, url) => {
      order.push(['cleanup-start', userId]);
      await prepareBillingDeletion(db, userId, url, { ...env, BILLING_LIVE: '0' }, f.stripe);
      order.push(['cleanup-complete', userId]);
    } },
  });
  const run = (email = 'student@example.test') => { const form = new FormData(); form.set('confirm', email); form.set('user_id', 'other-user'); return deleteAccount({}, form); };
  return { f, order, run };
}

test('real deleteAccount action never deletes auth or signs out when provider cleanup rejects', async () => {
  const action = deleteActionFixture({ failure: true });
  assert.deepEqual(await action.run(), { error: 'billing' });
  assert.deepEqual(action.order, [['cleanup-start', USER]]);
  assert.equal(action.f.row.deleting, true);
  assert.equal(action.f.schedules[0].status, 'active');
});

test('real deleteAccount action completes cleanup before deleting the authenticated user and clearing their session', async () => {
  const action = deleteActionFixture();
  await assert.rejects(action.run(), error => error.path === '/goodbye');
  assert.equal(action.f.schedules[0].status, 'canceled');
  assert.deepEqual(action.order, [
    ['cleanup-start', USER], ['cleanup-complete', USER], ['delete', USER], ['sign-out'],
    ['clear-cookie', 'sb-project-auth-token'], ['redirect', '/goodbye'],
  ]);
});

test('real deleteAccount action preserves the account on email mismatch or auth deletion failure', async () => {
  const mismatch = deleteActionFixture();
  assert.deepEqual(await mismatch.run('another@example.test'), { error: 'mismatch' });
  assert.deepEqual(mismatch.order, []);
  const failed = deleteActionFixture({ deleteError: new Error('auth refused') });
  assert.deepEqual(await failed.run(), { error: 'failed' });
  assert.deepEqual(failed.order, [['cleanup-start', USER], ['cleanup-complete', USER], ['delete', USER]]);
});


test('deletion leaves unrelated customer billing intact', async () => {
  const f = ready();
  f.openInvoices.push({ id: 'in_unrelated', status: 'open', customer: 'cus_fixture', parent: null, metadata: {} });
  f.subscriptions.push({ ...subscription('sub_unrelated'), metadata: {}, items: { has_more: false, data: [{ price: { id: 'price_other' }, quantity: 1 }] } });
  await prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe);
  assert.equal(f.openInvoices[0].status, 'open');
  assert.equal(f.subscriptions[0].status, 'active');
});
