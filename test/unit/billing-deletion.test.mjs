import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { fixture, env, USER } from './billing-fixtures.mjs';
const REQUEST_URL = env.BILLING_TEST_ORIGIN;
const ready = () => { const f = fixture(); f.row.checkout_expires_at = null; return f; };

test('billing off with no migration or provider record never reads credentials or calls Stripe', async () => {
  const noSecrets = new Proxy({ BILLING_LIVE: '0' }, { get(target, key) { if (key !== 'BILLING_LIVE') throw new Error('secret read'); return target[key]; } });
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

test('deletion expires old sessions, cancels every schedule and subscription, and voids open invoices while offers are off', async () => {
  const f = ready();
  f.sessions.push({ id: 'cs_old', livemode: false, status: 'open' });
  f.schedules.push({ id: 'sched_old', livemode: false, status: 'active' }, { id: 'sched_done', livemode: false, status: 'completed' });
  f.subscriptions.push({ id: 'sub_old', livemode: false, status: 'past_due' }, { id: 'sub_older', livemode: false, status: 'canceled' });
  f.openInvoices.push({ id: 'in_old', livemode: false, status: 'open' });
  await prepareBillingDeletion(f.db, USER, REQUEST_URL, { ...env, BILLING_LIVE: '0' }, f.stripe);
  assert.equal(f.row.deleting, true);
  assert.equal(f.sessions[0].status, 'expired'); assert.equal(f.schedules[0].status, 'canceled');
  assert.equal(f.subscriptions[0].status, 'canceled'); assert.equal(f.openInvoices[0].status, 'void');
  assert.equal(f.calls.filter(c => c.method === 'schedules.cancel').length, 1);
});

test('failed provider cancellation refuses deletion and leaves the deletion interlock set', async () => {
  const f = ready(); f.failCancellation = true;
  f.schedules.push({ id: 'sched_active', livemode: false, status: 'active' });
  await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe));
  assert.equal(f.row.deleting, true);
});

test('cleanup cannot bypass the live-key, production, or nonlocal restrictions', async () => {
  for (const delta of [{ NODE_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_live_bad' }, { BILLING_TEST_ORIGIN: 'https://www.firstpassmd.com' }, { STRIPE_SECRET_KEY: '' }]) {
    const f = ready();
    await assert.rejects(prepareBillingDeletion(f.db, USER, REQUEST_URL, { ...env, BILLING_LIVE: '0', ...delta }, f.stripe));
    assert.equal(f.calls.some(c => !c.method.startsWith('db.')), false);
  }
});

test('account deletion action waits for billing cleanup before deleting the authenticated user', () => {
  const source = readFileSync(new URL('../../app/account/delete/actions.ts', import.meta.url), 'utf8');
  assert.ok(source.indexOf('await prepareBillingDeletion(') < source.indexOf('auth.admin.deleteUser(user.id)'));
  assert.match(source, /catch \{ return \{ error: 'billing' \}; \}/);
});

test('uncollectible invoices are voided and drafts cannot advance after deletion', async () => {
  const f = ready();
  f.openInvoices.push({ id: 'in_uncollectible', status: 'uncollectible', livemode: false }, { id: 'in_draft', status: 'draft', livemode: false, auto_advance: true });
  await prepareBillingDeletion(f.db, USER, REQUEST_URL, env, f.stripe);
  assert.equal(f.openInvoices[0].status, 'void'); assert.equal(f.openInvoices[1].auto_advance, false);
  const g = ready(); g.failCancellation = true;
  g.openInvoices.push({ id: 'in_uncollectible', status: 'uncollectible', livemode: false });
  await assert.rejects(prepareBillingDeletion(g.db, USER, REQUEST_URL, env, g.stripe));
  assert.equal(g.row.deleting, true);
});
