import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcileBilling } from '../../lib/billing/reconciliation.ts';
import { runCli } from '../../tools/billing-reconcile.mjs';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
import { fixture, config, invoice } from './billing-events-fixtures.mjs';
import { event, USER, CYCLE, T, iso } from './billing-fixtures.mjs';
function setup() {
  const f = fixture(); f.config = config;
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  f.invoices.set('in_fixture', invoice()); f.deliveries = [{ ...event('invoice.paid', { id: 'in_fixture' }), created: T / 1000 }];
  f.stripe.accounts = { retrieveCurrent: async () => ({ id: config.accountId }) };
  f.stripe.events = { list: () => (async function* () { yield* f.deliveries; })() };
  const from = f.db.from.bind(f.db);
  f.db.from = table => table === 'billing_configuration' ? { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { mode: 'test', stripe_account_id: config.accountId } }) } : from(table);
  return f;
}
const options = (apply = false) => ({ customer: 'cus_fixture', from: T / 1000 - 60, to: T / 1000 + 1, now: T + 1000, apply });

test('reconciliation is read-only by default and emits counts without identifiers or private payloads', async () => {
  const f = setup(); const before = structuredClone(f.row);
  const result = await reconcileBilling(f.db, f.stripe, config, options());
  assert.equal(result.apply, false); assert.equal(result.counts.invoices, 1); assert.equal(result.counts.events, 1);
  assert.deepEqual(f.row, before); assert.equal(f.events.size, 0);
  assert.ok(!f.calls.some(c => /^db\.(commit|record|ensure)/.test(c.method)));
  assert.doesNotMatch(JSON.stringify(result), /cus_|in_fixture|evt_|acct_|stripe.com|user_id/);
});

test('explicit sandbox apply backfills a missed payment and a later missed refund; repeat apply is idempotent', async () => {
  const f = setup(); f.deliveries = [];
  assert.equal((await reconcileBilling(f.db, f.stripe, config, options(true))).passed, true);
  assert.equal(f.row.state.invoices[0].status, 'paid');
  f.charge.amount_refunded = 1500;
  await reconcileBilling(f.db, f.stripe, config, options(true));
  assert.equal(f.row.state.invoices[0].status, 'refunded');
  await reconcileBilling(f.db, f.stripe, config, options(true));
  assert.equal(f.row.state.invoices.length, 1); assert.equal(f.row.state.invoices[0].status, 'refunded');
});

test('cross-customer events are ignored and provider failures produce failed counts, never success', async () => {
  const f = setup(); const unrelated = { ...invoice('in_other'), customer: 'cus_other', parent: null };
  f.invoices.set(unrelated.id, unrelated); f.deliveries.push({ ...event('invoice.paid', { id: unrelated.id }, 'evt_other'), created: T / 1000 });
  const result = await reconcileBilling(f.db, f.stripe, config, options(true));
  assert.equal(result.counts.events, 1); assert.equal(result.counts.ignored, 1); assert.equal(f.row.state.invoices.length, 1);
  f.failRpc = name => name === 'commit_billing_payment_status';
  const failed = await reconcileBilling(f.db, f.stripe, config, options(true));
  assert.equal(failed.passed, false); assert.ok(failed.counts.failed > 0);
});

test('invalid scope, account binding and live apply fail before any mutation', async () => {
  for (const patch of [{ customer: '' }, { from: T / 1000 + 2 }, { from: T / 1000 - 31 * 86400 }, { to: T / 1000 + 100 }]) {
    const f = setup(); await assert.rejects(reconcileBilling(f.db, f.stripe, config, { ...options(), ...patch }));
    assert.equal(f.events.size, 0);
  }
  const live = setup(); await assert.rejects(reconcileBilling(live.db, live.stripe, { ...config, mode: 'live' }, options(true)));
  assert.equal(live.calls.length, 0);
  const mismatch = setup(); mismatch.stripe.accounts.retrieveCurrent = async () => ({ id: 'acct_other' });
  await assert.rejects(reconcileBilling(mismatch.db, mismatch.stripe, config, options(true)));
  assert.equal(mismatch.events.size, 0);
});

test('CLI requires explicit range and customer, defaults dry, and never prints raw errors', async () => {
  const f = setup(); const output = [];
  const args = ['--customer', 'cus_fixture', '--from', iso(T - 60000), '--to', iso(T)];
  const deps = { createServices: async () => ({ db: f.db, stripe: f.stripe, config }), write: line => output.push(line), now: () => T + 1000 };
  assert.equal(await runCli(args, deps), 0); assert.equal(JSON.parse(output[0]).apply, false); assert.equal(f.events.size, 0);
  assert.equal(await runCli([...args, '--apply'], deps), 0); assert.equal(f.events.size, 1);
  let created = false;
  assert.equal(await runCli(['--apply'], { ...deps, createServices: async () => { created = true; throw new Error('private-key'); } }), 1);
  assert.equal(created, false); assert.doesNotMatch(output.join(''), /cus_fixture|private-key|acct_fixture|whsec|https:/);
});
