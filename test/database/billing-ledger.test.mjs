// A fresh local PostgreSQL database only. These tests never use Supabase,
// Stripe credentials, real accounts, or production settings.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

const database = process.env.FIRSTPASS_BILLING_TEST_DATABASE_URL;
const skip = !database && 'FIRSTPASS_BILLING_TEST_DATABASE_URL not set';
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
if (database) {
  const url = new URL(database);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'only a local database is allowed');
  assert.equal(url.pathname, '/firstpass_billing_test', 'only the disposable billing test database is allowed');
}
function query(input) {
  return spawnSync(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
}
function sql(input) {
  const result = query(input);
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout.trim();
}
function race(input) {
  return new Promise((resolve, reject) => {
    const child = spawn(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => { err += chunk; });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve(JSON.parse(out.trim())) : reject(new Error(err)));
    child.stdin.end(input);
  });
}

before(() => {
  if (!database) return;
  const migration = readFileSync(new URL('../../supabase/migrations/20261114010000_billing_ledger.sql', import.meta.url), 'utf8');
  sql(`
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth;
    create table auth.users (id uuid primary key);
  `);
  sql(migration);
});

const owner = '00000000-0000-4000-8000-000000000011';
const another = '00000000-0000-4000-8000-000000000012';
const empty = { cycles: [], invoices: [], grants: [] };
const first = { ...empty, cycles: [{ id: 'cycle-1', startedAt: '2026-11-14T12:00:00.000Z' }] };
const second = { ...first, grants: [{ id: 'grant-1', source: 'founding', startsAt: '2026-11-14T12:00:00.000Z', expiresAt: '2027-11-14T12:00:00.000Z' }] };
const json = (state) => `'${JSON.stringify(state)}'::jsonb`;
const ensure = (id = owner) => `select public.ensure_billing_membership('${id}');`;
const commit = (state, version = 0, event = null, id = owner) =>
  `select public.commit_billing_state('${id}', ${version}, ${json(state)}, ${event ? `'${event}'` : 'null'});`;
const fixture = `insert into auth.users values ('${owner}'), ('${another}');`;

test('membership creation is idempotent and gives no purchase or grant', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${ensure()} ${ensure()} rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows[0].version, 0);
  assert.deepEqual(rows[0].state, empty);
  assert.equal(rows[0].stripe_customer_id, null);
  assert.deepEqual(rows[0], rows[1]);
});

test('one version commits state and event together, and a duplicate never reapplies it', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${ensure()} ${commit(first, 0, 'evt-1')} ${commit(second, 0, 'evt-1')}
    select count(*) from billing_events where user_id = '${owner}'; rollback;`).split('\n');
  const applied = JSON.parse(rows[1]), duplicate = JSON.parse(rows[2]);
  assert.equal(applied.applied, true);
  assert.equal(applied.duplicate, false);
  assert.equal(applied.row.version, 1);
  assert.deepEqual(applied.row.state, first);
  assert.equal(duplicate.applied, false);
  assert.equal(duplicate.duplicate, true);
  assert.deepEqual(duplicate.row, applied.row);
  assert.equal(rows[3], '1');
});

test('a stale version commits neither the event nor its proposed state and can retry', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${ensure()} ${commit(first)} ${commit(second, 0, 'evt-retry')}
    select count(*) from billing_events; ${commit(second, 1, 'evt-retry')} rollback;`).split('\n');
  const stale = JSON.parse(rows[2]);
  assert.equal(stale.applied, false);
  assert.equal(stale.duplicate, false);
  assert.equal(stale.row.version, 1);
  assert.deepEqual(stale.row.state, first);
  assert.equal(rows[3], '0');
  assert.equal(JSON.parse(rows[4]).row.version, 2);
});

test('malformed state is refused and cannot consume its event id', { skip }, () => {
  const result = query(`begin; ${fixture} ${ensure()} ${commit({ cycles: [] }, 0, 'evt-bad')} commit;`);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /billing state/);
  assert.equal(sql(`select count(*) from billing_events where event_id = 'evt-bad';`), '0');
  assert.equal(sql(`select count(*) from memberships where user_id = '${owner}';`), '0', 'the transaction rolled back');
});

test('unknown accounts and invalid versions cannot write', { skip }, () => {
  const missing = query(ensure());
  assert.notEqual(missing.status, 0);
  const negative = query(`begin; ${fixture} ${ensure()} ${commit(first, -1)} commit;`);
  assert.notEqual(negative.status, 0);
});

test('an event identity cannot be moved to another account', { skip }, () => {
  const result = query(`begin; ${fixture} ${ensure()} ${ensure(another)} ${commit(first, 0, 'evt-owner')}
    ${commit(first, 0, 'evt-owner', another)} commit;`);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /another account/);
});

test('browsers have no table access or RPC execution, and both tables enforce RLS', { skip }, () => {
  const rows = sql(`
    select count(*) from pg_class where oid in ('public.memberships'::regclass, 'public.billing_events'::regclass) and relrowsecurity;
    select count(*) from pg_policies where schemaname = 'public' and tablename in ('memberships', 'billing_events');
    select has_table_privilege('anon', 'public.memberships', 'select');
    select has_table_privilege('authenticated', 'public.billing_events', 'insert');
    select has_function_privilege('anon', 'public.ensure_billing_membership(uuid)', 'execute');
    select has_function_privilege('authenticated', 'public.commit_billing_state(uuid,bigint,jsonb,text)', 'execute');
    select has_function_privilege('service_role', 'public.commit_billing_state(uuid,bigint,jsonb,text)', 'execute');
  `).split('\n');
  assert.deepEqual(rows, ['2', '0', 'f', 'f', 'f', 'f', 't']);
});

test('account deletion cascades the private ledger and event records', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${ensure()} ${commit(first, 0, 'evt-delete')}
    delete from auth.users where id = '${owner}';
    select count(*) from memberships; select count(*) from billing_events; rollback;`).split('\n');
  assert.deepEqual(rows.slice(-2), ['0', '0']);
});

test('checkout reservations are reused until they expire and then use a new identity', { skip }, () => {
  const rows = sql(`begin; ${fixture}
    select public.reserve_billing_checkout('${owner}');
    select public.reserve_billing_checkout('${owner}');
    update memberships set checkout_expires_at = clock_timestamp() - interval '1 second' where user_id = '${owner}';
    select public.reserve_billing_checkout('${owner}'); rollback;`).split('\n').map(JSON.parse);
  assert.ok(rows[0].checkout_attempt);
  assert.equal(rows[0].version, 1);
  assert.equal(rows[1].checkout_attempt, rows[0].checkout_attempt);
  assert.equal(rows[1].version, 1);
  assert.notEqual(rows[2].checkout_attempt, rows[0].checkout_attempt);
  assert.equal(rows[2].version, 2);
});

test('provider linking keeps one customer identity and checks checkout reservation', { skip }, () => {
  const rows = sql(`begin; ${fixture}
    select public.reserve_billing_checkout('${owner}');
    select public.link_billing_provider('${owner}', 'cus-test', 'sub-test', (select checkout_attempt from memberships where user_id = '${owner}'));
    select public.link_billing_provider('${owner}', 'cus-test', 'sub-test'); rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows[1].stripe_customer_id, 'cus-test');
  assert.equal(rows[1].stripe_subscription_id, 'sub-test');
  assert.equal(rows[1].checkout_expires_at, null, 'completed setup releases its lease');
  assert.equal(rows[1].version, 2);
  assert.equal(rows[2].version, 2, 'identical provider links are idempotent');
  const changed = query(`begin; ${fixture} select public.link_billing_provider('${owner}', 'cus-test');
    select public.link_billing_provider('${owner}', 'cus-other'); commit;`);
  assert.notEqual(changed.status, 0);
  assert.match(changed.stderr, /customer identity changed/);
  const wrong = query(`begin; ${fixture} select public.reserve_billing_checkout('${owner}');
    select public.link_billing_provider('${owner}', 'cus-test', null, gen_random_uuid()); commit;`);
  assert.notEqual(wrong.status, 0);
  assert.match(wrong.stderr, /reservation changed or expired/);
});

test('a pending checkout blocks deletion, and provider setup extends a near-expiry lease', { skip }, () => {
  const blocked = query(`begin; ${fixture} select public.reserve_billing_checkout('${owner}');
    select public.mark_billing_deleting('${owner}'); commit;`);
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /checkout is still in progress/);
  const rows = sql(`begin; ${fixture} select public.reserve_billing_checkout('${owner}');
    update memberships set checkout_expires_at = clock_timestamp() + interval '1 second' where user_id = '${owner}';
    select public.begin_billing_setup('${owner}', (select checkout_attempt from memberships where user_id = '${owner}'));
    select checkout_expires_at > clock_timestamp() + interval '4 minutes' from memberships where user_id = '${owner}';
    select public.link_billing_provider('${owner}', 'cus-test', 'sub-test', (select checkout_attempt from memberships where user_id = '${owner}'));
    select public.link_billing_provider('${owner}', 'cus-test', 'sub-test', (select checkout_attempt from memberships where user_id = '${owner}'));
    select public.begin_billing_setup('${owner}', (select checkout_attempt from memberships where user_id = '${owner}'));
    select public.mark_billing_deleting('${owner}'); rollback;`).split('\n');
  assert.equal(JSON.parse(rows[1]).version, 2);
  assert.equal(rows[2], 't');
  assert.deepEqual(JSON.parse(rows[3]), JSON.parse(rows[4]), 'completion delivery is idempotent after its lease clears');
  assert.deepEqual(JSON.parse(rows[4]), JSON.parse(rows[5]), 'a completed setup retry returns its existing subscription');
  assert.equal(JSON.parse(rows[6]).deleting, true);
});

test('expired checkout setup is refused and no longer blocks deletion', { skip }, () => {
  const stale = query(`begin; ${fixture} select public.reserve_billing_checkout('${owner}');
    update memberships set checkout_expires_at = clock_timestamp() - interval '1 second' where user_id = '${owner}';
    select public.begin_billing_setup('${owner}', (select checkout_attempt from memberships where user_id = '${owner}')); commit;`);
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /reservation changed or expired/);
  const rows = sql(`begin; ${fixture} select public.reserve_billing_checkout('${owner}');
    update memberships set checkout_expires_at = clock_timestamp() - interval '1 second' where user_id = '${owner}';
    select public.mark_billing_deleting('${owner}'); rollback;`).split('\n');
  assert.equal(JSON.parse(rows[1]).deleting, true);
});

test('deletion is idempotent and prevents checkout, linking and state commits', { skip }, () => {
  const rows = sql(`begin; ${fixture}
    select public.mark_billing_deleting('${owner}'); select public.mark_billing_deleting('${owner}'); rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows[0].deleting, true);
  assert.equal(rows[0].version, 1);
  assert.deepEqual(rows[0], rows[1]);
  for (const attempt of [
    `select public.reserve_billing_checkout('${owner}');`,
    `select public.link_billing_provider('${owner}', 'cus-test');`,
    commit(first, 1, 'evt-after-delete'),
  ]) {
    const result = query(`begin; ${fixture} select public.mark_billing_deleting('${owner}'); ${attempt} commit;`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /deletion is in progress/);
  }
});

test('concurrent deliveries of one event count it once', { skip }, async () => {
  sql(`${fixture} ${ensure()}`);
  try {
    const results = await Promise.all([race(commit(first, 0, 'evt-race')), race(commit(first, 0, 'evt-race'))]);
    assert.equal(results.filter((r) => r.applied).length, 1);
    assert.equal(results.filter((r) => r.duplicate).length, 1);
    assert.equal(sql(`select version from memberships where user_id = '${owner}';`), '1');
    assert.equal(sql(`select count(*) from billing_events where event_id = 'evt-race';`), '1');
  } finally { sql(`delete from auth.users where id in ('${owner}', '${another}');`); }
});

test('concurrent different events cannot overwrite each other with the same version', { skip }, async () => {
  sql(`${fixture} ${ensure()}`);
  try {
    const results = await Promise.all([race(commit(first, 0, 'evt-race-a')), race(commit(second, 0, 'evt-race-b'))]);
    assert.equal(results.filter((r) => r.applied).length, 1);
    assert.equal(results.filter((r) => !r.applied && !r.duplicate).length, 1);
    assert.equal(sql(`select version from memberships where user_id = '${owner}';`), '1');
    assert.equal(sql(`select count(*) from billing_events where user_id = '${owner}';`), '1');
  } finally { sql(`delete from auth.users where id in ('${owner}', '${another}');`); }
});
