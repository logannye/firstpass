import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArguments, isTestEmail, grantAccess, runCli } from '../../tools/grant-access.mjs';
import { emptyBillingState, beginCycle, applyPayment } from '../../lib/billing/entitlement-core.ts';
import { DAY_MS } from '../../lib/billing/terms.ts';

const AT = '2026-11-14T12:00:00.000Z';
const ms = Date.parse(AT);
const args = (...extra) => ['--source', 'founding', '--at', AT, '--all-before', AT, ...extra];
const account = (id, email, created_at = '2026-11-01T00:00:00.000Z') => ({ id, email, created_at });

function fakeDb(users, initial = {}) {
  const rows = new Map(Object.entries(initial));
  const calls = { pages: [], writes: 0 };
  const db = {
    auth: { admin: { async listUsers({ page, perPage }) {
      calls.pages.push({ page, perPage });
      return { data: { users: users.slice((page - 1) * perPage, page * perPage) }, error: null };
    } } },
    from(name) {
      assert.equal(name, 'memberships');
      let id;
      return { select() { return this; }, eq(key, value) { assert.equal(key, 'user_id'); id = value; return this; },
        async maybeSingle() { return { data: rows.get(id) ?? null, error: null }; } };
    },
    async rpc(name, input) {
      calls.writes++;
      if (!rows.has(input.p_user_id)) rows.set(input.p_user_id, { user_id: input.p_user_id, version: 0, state: emptyBillingState() });
      let row = rows.get(input.p_user_id);
      if (name === 'ensure_billing_membership') return { data: row, error: null };
      assert.equal(name, 'commit_billing_state');
      assert.equal(input.p_expected_version, row.version);
      row = { ...row, state: input.p_state, version: row.version + 1 };
      rows.set(input.p_user_id, row);
      return { data: { applied: true, duplicate: false, row }, error: null };
    },
  };
  return { db, calls, rows };
}

test('default dry run reads every page, excludes test accounts and uses a strict creation cutoff', async () => {
  const fake = fakeDb([
    account('before', 'one@college.edu'), account('boundary', 'two@college.edu', AT),
    account('test', 'firstpass-billing-test@mailinator.com'), account('invalid', 'person@example.invalid'),
    account('reserved', 'person@school.test'), account('older', 'three@college.edu'),
    account('signup-probe', 'firstpass-signup-gate-1794661200000@mailinator.com'),
  ]);
  const counts = await grantAccess(fake.db, parseArguments(args()), { pageSize: 2 });
  assert.equal(counts.eligible, 2);
  assert.equal(counts.planned, 2);
  assert.equal(counts.applied, 0);
  assert.equal(counts.skippedTest, 4);
  assert.equal(fake.calls.writes, 0, 'dry run must not create membership rows either');
  assert.deepEqual(fake.calls.pages.map((p) => p.page), [1, 2, 3, 4]);
});

test('bulk apply uses stable per-user grants and replay does not extend their date', async () => {
  const fake = fakeDb([account('one', 'one@college.edu'), account('two', 'two@college.edu')]);
  const options = parseArguments(args('--apply'));
  assert.equal((await grantAccess(fake.db, options)).applied, 2);
  const snapshot = structuredClone([...fake.rows.entries()]);
  assert.equal((await grantAccess(fake.db, options)).unchanged, 2);
  assert.deepEqual([...fake.rows.entries()], snapshot);
  assert.notEqual(fake.rows.get('one').state.grants[0].id, fake.rows.get('two').state.grants[0].id);
  assert.equal(fake.rows.get('one').state.grants[0].expiresAt, '2027-11-14T12:00:00.000Z');
});

test('a single promise requires a paid-up cycle and an idempotent grant identity', async () => {
  let state = beginCycle(emptyBillingState(), { id: 'cycle-1', startedAt: AT });
  for (let n = 0; n < 4; n++) state = applyPayment(state, { id: `invoice-${n}`, cycleId: 'cycle-1', paidAt: AT, periodStart: AT, periodEnd: new Date(ms + 30 * DAY_MS).toISOString() });
  const fake = fakeDb([account('one', 'one@college.edu')], { one: { user_id: 'one', version: 0, state } });
  const options = parseArguments(['--source', 'promise', '--email', 'ONE@college.edu', '--at', AT, '--grant-id', 'failed-attempt-1', '--apply']);
  assert.equal((await grantAccess(fake.db, options)).applied, 1);
  const expiry = fake.rows.get('one').state.grants[0].expiresAt;
  assert.equal(expiry, new Date(ms + (730 + 365) * DAY_MS).toISOString());
  assert.equal((await grantAccess(fake.db, options)).unchanged, 1);
  assert.equal(fake.rows.get('one').state.grants[0].expiresAt, expiry);
  const unpaid = fakeDb([account('one', 'one@college.edu')]);
  await assert.rejects(() => grantAccess(unpaid.db, { ...options, apply: false }), /paid-up cycle/);
  assert.equal(unpaid.calls.writes, 0);
});

test('explicit test emails and accounts being deleted are skipped', async () => {
  const fake = fakeDb([account('one', 'one@college.edu')], { one: { user_id: 'one', version: 0, state: emptyBillingState(), deleting: true } });
  assert.equal((await grantAccess(fake.db, parseArguments(args('--apply')))).skippedDeleting, 1);
  assert.equal(fake.calls.writes, 0);
  assert.equal(isTestEmail('FIRSTPASS-reset-test@mailinator.com'), true);
  assert.equal(isTestEmail('FIRSTPASS-signup-gate-1794661200000@mailinator.com'), true);
  assert.equal(isTestEmail('firstpass-signup-gate-student@mailinator.com'), false);
  assert.equal(isTestEmail('student@example.org'), true);
  assert.equal(isTestEmail('real-student@mailinator.com'), false);
});

test('bad flags fail before a database client is created', async () => {
  for (const argv of [
    args('--unknown'), args('--dry-run', '--apply'), args('--grant-id', 'bulk'),
    ['--source', 'promise', '--all-before', AT, '--at', AT],
    ['--source', 'founding', '--email', 'one@college.edu', '--at', AT],
    ['--source', 'founding', '--email', 'one@college.edu', '--grant-id', 'one'],
    ['--source', 'invalid', '--at', AT, '--all-before', AT],
  ]) {
    let created = false;
    const output = [];
    const code = await runCli(argv, { createDb: async () => { created = true; throw new Error('must not create'); }, write: (text) => output.push(text) });
    assert.equal(code, 1);
    assert.equal(created, false);
    assert.equal(output.some((text) => text.includes('one@college.edu')), false);
  }
});

test('CLI output is counts only and never contains account addresses or user ids', async () => {
  const fake = fakeDb([account('secret-id', 'student@college.edu')]);
  const output = [];
  assert.equal(await runCli(args(), { createDb: async () => fake.db, write: (text) => output.push(text) }), 0);
  const counts = JSON.parse(output.join(''));
  assert.equal(counts.planned, 1);
  assert.ok(Object.values(counts).every((value) => Number.isInteger(value)));
  assert.doesNotMatch(output.join(''), /student|secret-id|college/);
});
