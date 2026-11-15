// A fresh local PostgreSQL database only. These tests never use Supabase,
// Stripe credentials, real accounts, or production settings.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
  sql(`
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth;
    create table auth.users (id uuid primary key, email text, created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  `);
  const directory = new URL('../../supabase/migrations/', import.meta.url);
  for (const name of readdirSync(directory).filter((name) => name.endsWith('.sql')).sort()) {
    sql(readFileSync(new URL(name, directory), 'utf8'));
  }
  sql(`select record_billing_cap_worker_run('00000000-0000-4000-8000-000000000099',true,0);
    select begin_billing_cap_monitor('00000000-0000-4000-8000-000000000099',100);
    select finish_billing_cap_monitor('00000000-0000-4000-8000-000000000099',1,'[]',null);`);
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
const setupFixture = `${fixture} ${ensure()} ${commit(first)}
  select public.reserve_billing_checkout('${owner}');
  select public.link_billing_provider('${owner}', 'cus-test', null, (select checkout_attempt from memberships where user_id='${owner}'));`;
const setupAttempt = `(select checkout_attempt from memberships where user_id='${owner}')`;
const setupVersion = `(select version from memberships where user_id='${owner}')`;
const claimSetup = (version = setupVersion) => `select public.claim_billing_setup('${owner}', ${setupAttempt}, 'cycle-1', 4, ${version});`;
const resolveSetup = (customer = 'cus-test', cycle = 'cycle-1', payments = 4, attempt = setupAttempt) =>
  `select public.resolve_billing_setup('${owner}', ${attempt}, '${cycle}', ${payments}, '${customer}', 'sched-test', 'sub-test');`;

test('setup creation is claimed once and an expired replay can only recover its outcome', { skip }, () => {
  const rows = sql(`begin; ${setupFixture} ${claimSetup()}
    update memberships set checkout_expires_at=clock_timestamp()-interval '1 second' where user_id='${owner}';
    ${claimSetup()} rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows.at(-2).claimed, true);
  assert.equal(rows.at(-1).claimed, false);
  assert.equal(rows.at(-1).row.checkout_setup_pending, true);
  assert.equal(rows.at(-1).row.checkout_cycle_id, 'cycle-1');
  assert.equal(rows.at(-1).row.checkout_payment_count, 4);
});

test('uncertain remote creation blocks replacement and deletion even after the short lease expires', { skip }, () => {
  for (const operation of [`select public.reserve_billing_checkout('${owner}');`, `select public.mark_billing_deleting('${owner}');`]) {
    const result = query(`begin; ${setupFixture} ${claimSetup()}
      update memberships set checkout_expires_at=clock_timestamp()-interval '1 day' where user_id='${owner}';
      ${operation} commit;`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /outcome is unresolved/);
  }
});

test('verified existing schedule resolution survives expiry and an identical retry changes nothing', { skip }, () => {
  const rows = sql(`begin; ${setupFixture} ${claimSetup()}
    update memberships set checkout_expires_at=clock_timestamp()-interval '2 days' where user_id='${owner}';
    ${resolveSetup()} ${resolveSetup()}
    select public.mark_billing_deleting('${owner}'); rollback;`).split('\n').map(JSON.parse);
  const resolved = rows.at(-3);
  assert.equal(resolved.stripe_schedule_id, 'sched-test');
  assert.equal(resolved.stripe_subscription_id, 'sub-test');
  assert.equal(resolved.checkout_setup_pending, false);
  assert.equal(resolved.checkout_expires_at, null);
  assert.deepEqual(rows.at(-2), resolved);
  assert.equal(rows.at(-1).deleting, true);
});

test('setup resolution refuses a changed customer, attempt, cycle or payment count', { skip }, () => {
  for (const operation of [resolveSetup('cus-other'), resolveSetup('cus-test', 'cycle-other'),
    resolveSetup('cus-test', 'cycle-1', 3), resolveSetup('cus-test', 'cycle-1', 4, 'gen_random_uuid()')]) {
    const result = query(`begin; ${setupFixture} ${claimSetup()} ${operation} commit;`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /identity or terms changed/);
  }
});

test('a stale ledger version or an expired unclaimed attempt cannot authorize remote creation', { skip }, () => {
  const row = JSON.parse(sql(`begin; ${setupFixture} ${claimSetup(0)} rollback;`).split('\n').at(-1));
  assert.equal(row.claimed, false);
  assert.equal(row.row.checkout_setup_pending, false);
  const expired = query(`begin; ${setupFixture}
    update memberships set checkout_expires_at=clock_timestamp()-interval '1 second' where user_id='${owner}';
    ${claimSetup()} commit;`);
  assert.notEqual(expired.status, 0);
  assert.match(expired.stderr, /changed or expired/);
});

test('setup claim and resolution respect an existing deletion barrier', { skip }, () => {
  for (const operation of [claimSetup(), resolveSetup()]) {
    const result = query(`begin; ${setupFixture} ${claimSetup()}
      update memberships set deleting=true where user_id='${owner}'; ${operation} commit;`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /deletion is in progress/);
  }
});

test('concurrent setup claimants receive one remote-create authorization', { skip }, async () => {
  sql(setupFixture);
  try {
    const version = Number(sql(`select version from memberships where user_id='${owner}';`));
    const results = await Promise.all([race(claimSetup(version)), race(claimSetup(version))]);
    assert.equal(results.filter(r => r.claimed).length, 1);
    assert.equal(results.filter(r => !r.claimed).length, 1);
    assert.equal(sql(`select checkout_setup_pending from memberships where user_id='${owner}';`), 't');
  } finally { sql(`delete from auth.users where id in ('${owner}', '${another}');`); }
});

test('setup recovery RPCs are service-only and durable terms cannot be incomplete', { skip }, () => {
  const rows = sql(`
    select has_function_privilege('anon','public.claim_billing_setup(uuid,uuid,text,integer,bigint)','execute');
    select has_function_privilege('authenticated','public.resolve_billing_setup(uuid,uuid,text,integer,text,text,text,boolean)','execute');
    select has_function_privilege('service_role','public.resolve_billing_setup(uuid,uuid,text,integer,text,text,text,boolean)','execute');
  `).split('\n');
  assert.deepEqual(rows, ['f', 'f', 't']);
  const bad = query(`begin; ${setupFixture}
    update memberships set checkout_setup_pending=true, checkout_setup_started_at=clock_timestamp(), checkout_cycle_id='cycle-1' where user_id='${owner}'; commit;`);
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /billing_setup_terms/);
});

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

const itemIds = (size) => `array(select 'q' || n from generate_series(1, ${size}) n)`;
const study = (size = 40, id = owner) => `select public.create_study_block_atomic('${id}', ${size}, ${size * 90}, ${itemIds(size)}, 100);`;
const history = `insert into blocks(user_id, size, seconds, item_ids, status, started_at)
  select '${owner}', 40, 3600, ${itemIds(40)}, 'abandoned', clock_timestamp() - interval '1 day'
  from generate_series(1, 2);`;

test('weekly insertion serves a whole block below the threshold, then refuses after abandonment', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${history} ${study()}
    update blocks set status = 'abandoned' where user_id = '${owner}';
    ${study()} select sum(size) from blocks where user_id = '${owner}'; rollback;`).split('\n');
  assert.equal(JSON.parse(rows[0]).allowed, true);
  assert.ok(JSON.parse(rows[0]).block.id);
  const refused = JSON.parse(rows[1]);
  assert.equal(refused.allowed, false);
  assert.equal(refused.served, 120);
  assert.ok(Date.parse(refused.retryAt) > Date.now());
  assert.equal(rows[2], '120', 'refused attempts do not insert another block');
});

test('weekly insertion ignores expired rows and other accounts, and uses the earliest sufficient expiry', { skip }, () => {
  const rows = sql(`begin; ${fixture} ${history}
    update blocks set started_at = clock_timestamp() - interval '8 days';
    ${study(40, another)} ${study()} rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows[0].allowed, true);
  assert.equal(rows[1].allowed, true);
  const retry = JSON.parse(sql(`begin; ${fixture}
    insert into blocks(user_id,size,seconds,item_ids,status,started_at) values
      ('${owner}',40,3600,${itemIds(40)},'ended',clock_timestamp() - interval '6 days'),
      ('${owner}',40,3600,${itemIds(40)},'abandoned',clock_timestamp() - interval '3 days'),
      ('${owner}',40,3600,${itemIds(40)},'ended',clock_timestamp() - interval '1 day'),
      ('${owner}',20,1800,${itemIds(20)},'ended',clock_timestamp() - interval '1 day');
    ${study()} rollback;`));
  assert.equal(retry.served, 140);
  assert.ok(Math.abs(Date.parse(retry.retryAt) - (Date.now() + 4 * 86400000)) < 5000);
});

test('weekly insertion validates size, time, item count and item identities', { skip }, () => {
  for (const args of [
    `10, 900, ${itemIds(9)}, 100`,
    `10, 0, ${itemIds(10)}, 100`,
    `11, 990, ${itemIds(11)}, 100`,
    `10, 900, array_fill('q1'::text, array[10]), 100`,
    `10, 900, ${itemIds(10)}, 0`,
  ]) {
    const result = query(`begin; ${fixture} select public.create_study_block_atomic('${owner}', ${args}); rollback;`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /invalid study block/);
  }
});

test('weekly insertion RPC is server-only', { skip }, () => {
  const signature = 'public.create_study_block_atomic(uuid,integer,integer,text[],integer)';
  assert.deepEqual(sql(`select has_function_privilege('anon','${signature}','execute');
    select has_function_privilege('authenticated','${signature}','execute');
    select has_function_privilege('service_role','${signature}','execute');`).split('\n'), ['f', 'f', 't']);
});

test('a delayed concurrent request rechecks allowance after the first block is abandoned', { skip }, async () => {
  sql(`${fixture} ${history}`);
  try {
    const firstRequest = race(`begin;
      set application_name = 'firstpass-weekly-race';
      ${study()}
      update blocks set status = 'abandoned' where user_id = '${owner}';
      select pg_sleep(1.2); commit;`);
    let waiting = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (sql(`select exists(select 1 from pg_stat_activity where application_name = 'firstpass-weekly-race' and wait_event = 'PgSleep');`) === 't') {
        waiting = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(waiting, true, 'the first request holds the shared user lock');
    const [firstResult, delayed] = await Promise.all([firstRequest, race(study())]);
    assert.equal(firstResult.allowed, true);
    assert.equal(delayed.allowed, false);
    assert.equal(delayed.served, 120);
    assert.equal(sql(`select sum(size) from blocks where user_id = '${owner}';`), '120');
  } finally { sql(`delete from auth.users where id in ('${owner}', '${another}');`); }
});


test('a verified terminal schedule can resolve with no subscription, while a live result cannot', { skip }, () => {
  const terminal = `select public.resolve_billing_setup('${owner}', ${setupAttempt}, 'cycle-1', 4, 'cus-test', 'sched-terminal', null, true);`;
  const rows = sql(`begin; ${setupFixture} ${claimSetup()} ${terminal} ${terminal} rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows.at(-1).stripe_schedule_id, 'sched-terminal');
  assert.equal(rows.at(-1).stripe_subscription_id, null);
  assert.equal(rows.at(-1).checkout_setup_pending, false);
  assert.deepEqual(rows.at(-1), rows.at(-2));
  const bad = query(`begin; ${setupFixture} ${claimSetup()} ${terminal.replace('null, true', 'null, false')} commit;`);
  assert.notEqual(bad.status, 0); assert.match(bad.stderr, /invalid payment provider identity/);
});

test('stopping billing blocks checkout and setup creation but allows invoice-ledger updates', { skip }, () => {
  for (const operation of [`select public.reserve_billing_checkout('${owner}');`, `select public.begin_billing_setup('${owner}', ${setupAttempt});`, claimSetup()]) {
    const bad = query(`begin; ${setupFixture} select public.mark_billing_stopping('${owner}'); ${operation} commit;`);
    assert.notEqual(bad.status, 0); assert.match(bad.stderr, /billing stop|billing is stopping/);
  }
  const rows = sql(`begin; ${setupFixture} select public.mark_billing_stopping('${owner}');
    select public.commit_billing_state('${owner}', ${setupVersion}, ${json(second)}, 'evt-during-stop'); rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows.at(-1).applied, true);
  assert.equal(rows.at(-1).row.billing_stopping, true);
});

test('unknown setup prevents stop completion until exact terminal recovery is recorded', { skip }, () => {
  const bad = query(`begin; ${setupFixture} ${claimSetup()} select public.mark_billing_stopping('${owner}');
    select public.finish_billing_stop('${owner}', ${setupAttempt}); commit;`);
  assert.notEqual(bad.status, 0); assert.match(bad.stderr, /stop is unresolved/);
  const rows = sql(`begin; ${setupFixture} ${claimSetup()} select public.mark_billing_stopping('${owner}');
    ${resolveSetup()} select public.finish_billing_stop('${owner}', ${setupAttempt});
    select public.reserve_billing_checkout('${owner}'); rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows.at(-2).billing_stopping, false);
  assert.equal(rows.at(-2).checkout_expires_at, null);
  assert.notEqual(rows.at(-1).checkout_attempt, rows.at(-2).checkout_attempt);
  assert.deepEqual(rows.at(-1).state, rows.at(-2).state);
});

test('stop completion refuses a replaced attempt and RPCs remain service-only', { skip }, () => {
  const bad = query(`begin; ${setupFixture} select public.mark_billing_stopping('${owner}');
    select public.finish_billing_stop('${owner}', gen_random_uuid()); commit;`);
  assert.notEqual(bad.status, 0);
  assert.deepEqual(sql(`select has_function_privilege('anon','public.mark_billing_stopping(uuid)','execute');
    select has_function_privilege('authenticated','public.finish_billing_stop(uuid,uuid)','execute');
    select has_function_privilege('service_role','public.finish_billing_stop(uuid,uuid)','execute');`).split('\n'), ['f', 'f', 't']);
});

test('payment status CAS checks both versions and never changes paid access', { skip }, () => {
  const status = state => `select public.commit_billing_payment_status('${owner}', 1, 0, ${json({ state })});`;
  const rows = sql(`begin; ${fixture} ${ensure()} ${commit(first)} ${status('failed')}
    ${status('action_required')}
    select public.commit_billing_payment_status('${owner}', 0, 1, ${json({ state: 'pending' })}); rollback;`).split('\n').map(JSON.parse);
  assert.equal(rows.at(-3).applied, true); assert.equal(rows.at(-3).row.payment_status.state, 'failed');
  assert.equal(rows.at(-3).row.payment_status_version, 1); assert.deepEqual(rows.at(-3).row.state, first);
  assert.equal(rows.at(-2).applied, false); assert.equal(rows.at(-1).applied, false);
  assert.equal(rows.at(-1).row.payment_status.state, 'failed');
});

test('payment status rejects malformed shapes and deletion, and generates its own timestamp', { skip }, () => {
  for (const state of [{}, { state: 'paid' }, { state: 4 }, { state: null, invoiceId: null }, { state: 'failed', hosted_invoice_url: 'https://example.test' }]) {
    const bad = query(`begin; ${fixture} ${ensure()} select public.commit_billing_payment_status('${owner}',0,0,${json(state)}); rollback;`);
    assert.notEqual(bad.status, 0); assert.match(bad.stderr, /invalid payment status/);
  }
  const row = JSON.parse(sql(`begin; ${fixture} ${ensure()}
    select public.commit_billing_payment_status('${owner}',0,0,${json({ state: null, updatedAt: '1900-01-01' })}); rollback;`).split('\n').at(-1));
  assert.ok(Date.parse(row.row.payment_status.updatedAt) > Date.parse('2020-01-01'));
  const deleting = query(`begin; ${fixture} ${ensure()} select public.mark_billing_deleting('${owner}');
    select public.commit_billing_payment_status('${owner}',1,0,${json({ state: 'failed' })}); rollback;`);
  assert.notEqual(deleting.status, 0); assert.match(deleting.stderr, /deletion/);
});

test('linking a replacement subscription atomically marks its payment pending', { skip }, () => {
  const rows = sql(`begin; ${setupFixture}
    update memberships set payment_status='{"state":"canceled"}'::jsonb where user_id='${owner}';
    select public.link_billing_provider('${owner}','cus-test','sub-new',${setupAttempt}); rollback;`).split('\n').map(JSON.parse);
  const row = rows.at(-1);
  assert.equal(row.payment_status.state, 'pending'); assert.equal(row.payment_status_version, 1);
  assert.deepEqual(row.state, first);
});

test('operator alerts are durable, idempotent, bound to an owner, and service-only', { skip }, () => {
  const alert = `select public.record_billing_alert('evt-alert','${owner}','early_fraud_warning','issfr-test');`;
  const result = sql(`begin; ${fixture} ${alert} ${alert} select count(*) from billing_alerts where event_id='evt-alert'; rollback;`);
  assert.equal(result.split('\n').at(-1), '1');
  const changed = query(`begin; ${fixture} ${alert} select public.record_billing_alert('evt-alert','${another}','early_fraud_warning','issfr-test'); rollback;`);
  assert.notEqual(changed.status, 0); assert.match(changed.stderr, /identity changed/);
  assert.deepEqual(sql(`select has_function_privilege('anon','public.commit_billing_payment_status(uuid,bigint,bigint,jsonb)','execute');
    select has_function_privilege('authenticated','public.record_billing_alert(text,uuid,text,text)','execute');
    select has_function_privilege('service_role','public.commit_billing_payment_status(uuid,bigint,bigint,jsonb)','execute');
    select has_table_privilege('anon','public.billing_alerts','select');
    select has_table_privilege('authenticated','public.billing_alerts','insert');
    select relrowsecurity from pg_class where oid='public.billing_alerts'::regclass;`).split('\n'), ['f','f','t','f','f','t']);
});

test('concurrent status writers permit one snapshot and require the loser to re-read', { skip }, async () => {
  sql(`${fixture} ${ensure()}`);
  try {
    const results = await Promise.all(['failed','action_required'].map(state => race(
      `select public.commit_billing_payment_status('${owner}',0,0,${json({ state })});`)));
    assert.equal(results.filter(r => r.applied).length, 1);
    assert.equal(results.filter(r => !r.applied).length, 1);
    assert.equal(results[0].row.payment_status_version, 1);
    assert.deepEqual(results[0].row.payment_status, results[1].row.payment_status);
    assert.deepEqual(results[0].row.state, empty);
  } finally { sql(`delete from auth.users where id in ('${owner}','${another}');`); }
});

const managedPrepare = `select public.prepare_billing_managed_checkout('${owner}', ${setupAttempt}, 'cycle-1', 4, ${setupVersion}, 'firstpass-managed-step1-v1');`;
const managedLink = `select public.link_billing_managed_checkout('${owner}', ${setupAttempt}, 'cs-managed');`;
const managedClaim = `select public.claim_billing_managed_cap('${owner}', ${setupAttempt}, 'sub-managed', 'cycle-1', 4, '2027-03-14T12:00:00Z');`;
const managedResolve = `select public.resolve_billing_managed_cap('${owner}', ${setupAttempt}, 'sub-managed', '2027-03-14T12:00:00Z', false);`;

test('managed mandate is durable before Checkout creation and an unknown response blocks replacement/deletion', { skip }, () => {
  const row=JSON.parse(sql(`begin; ${setupFixture} ${managedPrepare} rollback;`).split('\n').at(-1));
  assert.equal(row.checkout_flow,'managed');assert.equal(row.checkout_session_pending,true);
  assert.deepEqual(row.checkout_managed_terms,{cycleId:'cycle-1',payments:4});
  for(const op of [`select public.reserve_billing_checkout('${owner}');`,`select public.mark_billing_deleting('${owner}');`]){
    const bad=query(`begin; ${setupFixture} ${managedPrepare} update memberships set checkout_expires_at=clock_timestamp()-interval '1 day' where user_id='${owner}'; ${op} commit;`);
    assert.notEqual(bad.status,0);assert.match(bad.stderr,/outcome is unresolved/);
  }
});

test('managed cap resolution persists immutable historical proof and repeats idempotently', { skip }, () => {
  const rows=sql(`begin; ${setupFixture} ${managedPrepare} ${managedLink} ${managedClaim} ${managedClaim} ${managedResolve} ${managedResolve}
    select row_to_json(m) from billing_managed_mandates m where subscription_id='sub-managed'; rollback;`).split('\n').map(JSON.parse);
  assert.deepEqual(rows.at(-3),rows.at(-2));
  assert.equal(rows.at(-2).checkout_setup_pending,false);
  assert.equal(rows.at(-1).resolved,true);assert.equal(rows.at(-1).payments,4);assert.equal(rows.at(-1).subscription_id,'sub-managed');
  const bad=query(`begin; ${setupFixture} ${managedPrepare} ${managedLink} ${managedClaim}
    select public.claim_billing_managed_cap('${owner}', ${setupAttempt}, 'sub-other', 'cycle-1', 4, '2027-03-14T12:00:00Z'); commit;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/identity changed/);
});

test('stopping can settle an already-created managed subscription but cannot finish an unknown Checkout create', { skip }, () => {
  const bad=query(`begin; ${setupFixture} ${managedPrepare} select public.mark_billing_stopping('${owner}');
    select public.finish_billing_stop('${owner}', ${setupAttempt}); commit;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/stop is unresolved/);
  const row=JSON.parse(sql(`begin; ${setupFixture} ${managedPrepare} select public.mark_billing_stopping('${owner}');
    ${managedLink} ${managedClaim} ${managedResolve.replace('false','true')}
    select public.finish_billing_stop('${owner}', ${setupAttempt}); rollback;`).split('\n').at(-1));
  assert.equal(row.billing_stopping,false);assert.equal(row.checkout_setup_pending,false);assert.equal(row.checkout_session_pending,false);
});

test('an unclaimed expired Managed Checkout needs explicit provider-expired resolution before another attempt', { skip }, () => {
  const bad=query(`begin; ${setupFixture} ${managedPrepare} ${managedLink}
    update memberships set checkout_expires_at=clock_timestamp()-interval '1 day' where user_id='${owner}';
    select public.reserve_billing_checkout('${owner}'); commit;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/managed checkout outcome is unresolved/);
  const rows=sql(`begin; ${setupFixture} ${managedPrepare} ${managedLink}
    select public.abandon_billing_managed_checkout('${owner}', ${setupAttempt});
    select public.reserve_billing_checkout('${owner}'); rollback;`).split('\n').map(JSON.parse);
  assert.notEqual(rows.at(-1).checkout_attempt,rows.at(-2).checkout_attempt);
});

test('old managed cap proof survives a new reservation and never exposes data to browsers', { skip }, () => {
  const rows=sql(`begin; ${setupFixture} ${managedPrepare} ${managedLink} ${managedClaim} ${managedResolve}
    select public.reserve_billing_checkout('${owner}');
    select count(*) from billing_managed_mandates where user_id='${owner}' and resolved;
    select has_table_privilege('anon','public.billing_managed_mandates','SELECT');
    select has_function_privilege('authenticated','public.claim_billing_managed_cap(uuid,uuid,text,text,integer,timestamptz)','execute');
    select has_function_privilege('service_role','public.link_billing_managed_checkout(uuid,uuid,text)','execute'); rollback;`).split('\n');
  assert.deepEqual(rows.slice(-4),['1','f','f','t']);
});

test('provider account binding is immutable, idempotent, and service controlled', { skip }, () => {
  const rows=sql(`begin; set role service_role;
    select public.bind_billing_configuration('test','acct_binding_test');
    select public.bind_billing_configuration('test','acct_binding_test'); rollback;`).split('\n').map(JSON.parse);
  assert.deepEqual(rows[0],rows[1]);
  for(const [mode,account] of [['test','acct_other'],['live','acct_binding_test']]){
    const bad=query(`begin; set role service_role; select public.bind_billing_configuration('test','acct_binding_test');
      select public.bind_billing_configuration('${mode}','${account}'); commit;`);
    assert.notEqual(bad.status,0);assert.match(bad.stderr,/already bound/);
  }
  for(const statement of ["select public.bind_billing_configuration('test','acct_other');",'select * from public.billing_configuration;']){
    const bad=query(`begin; set role authenticated; ${statement} rollback;`);
    assert.notEqual(bad.status,0);assert.match(bad.stderr,/permission denied/);
  }
  for(const statement of ["update public.billing_configuration set mode='live';",'delete from public.billing_configuration;']){
    const bad=query(`begin; set role service_role; ${statement} rollback;`);
    assert.notEqual(bad.status,0);assert.match(bad.stderr,/permission denied/);
  }
});

test('schema health includes every final Managed Payments RPC and durable proof table', { skip }, () => {
  const health=JSON.parse(sql('set role service_role; select public.billing_schema_health();'));
  assert.equal(health.billing_managed_mandates,true);
  for(const rpc of ['prepare_billing_managed_checkout','link_billing_managed_checkout','claim_billing_managed_cap','resolve_billing_managed_cap','abandon_billing_managed_checkout','mark_billing_stopping','finish_billing_stop']) assert.equal(health.rpcs[rpc],true,rpc);
});

test('successful stop atomically persists canceled recovery status and preserves access', { skip }, () => {
  const rows=sql(`begin; ${setupFixture}
    select public.commit_billing_state('${owner}',${setupVersion},${json(second)},null);
    update memberships set payment_status='{"state":"failed","invoiceId":"in-old"}',payment_status_version=3 where user_id='${owner}';
    select public.mark_billing_stopping('${owner}'); select public.finish_billing_stop('${owner}',${setupAttempt}); rollback;`).split('\n').map(JSON.parse);
  const row=rows.at(-1);assert.equal(row.payment_status.state,'canceled');assert.equal(row.payment_status.invoiceId,undefined);
  assert.equal(row.payment_status_version,4);assert.deepEqual(row.state,second);
});

test('linked Managed Checkout still blocks deletion after lease expiry until its outcome is settled', { skip }, () => {
  const bad=query(`begin; ${setupFixture} ${managedPrepare} ${managedLink}
    update memberships set checkout_expires_at=clock_timestamp()-interval '1 day' where user_id='${owner}';
    select public.mark_billing_deleting('${owner}'); commit;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/managed checkout outcome is unresolved/);
  const row=JSON.parse(sql(`begin; ${setupFixture} ${managedPrepare} ${managedLink}
    select public.mark_billing_stopping('${owner}'); select public.finish_billing_stop('${owner}',${setupAttempt});
    select public.mark_billing_deleting('${owner}'); rollback;`).split('\n').at(-1));
  assert.equal(row.deleting,true);assert.equal(row.checkout_managed_terms,null);
});


test('managed consent is timestamped by the database and preserved in its immutable mandate', { skip }, () => {
  const rows=sql(`begin; ${setupFixture} ${managedPrepare} ${managedPrepare} ${managedLink} ${managedClaim} ${managedResolve}
    select row_to_json(m) from billing_managed_mandates m where subscription_id='sub-managed'; rollback;`).split('\n').map(JSON.parse);
  const proof=rows.at(-1),prepared=rows.at(-6);
  assert.equal(proof.consent_version,'firstpass-managed-step1-v1');
  assert.equal(proof.consented_at,prepared.checkout_consented_at);
  assert.ok(Number.isFinite(Date.parse(proof.consented_at)));
  const bad=query(`begin; ${setupFixture} ${managedPrepare}
    select public.prepare_billing_managed_checkout('${owner}',${setupAttempt},'cycle-1',4,${setupVersion},'changed-consent'); commit;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/terms changed/);
});

test('managed cap violation alerts persist before provider cancellation and deduplicate retries', { skip }, () => {
  const alert=`select public.record_billing_alert('evt-cap','${owner}','managed_cap_violation','sub-managed');`;
  const rows=sql(`begin; ${fixture} ${ensure()} set role service_role; ${alert} ${alert}
    select json_build_object('count',count(*),'kind',min(kind),'resource',min(object_id)) from billing_alerts where event_id='evt-cap'; rollback;`).split('\n');
  assert.deepEqual(JSON.parse(rows.at(-1)),{count:1,kind:'managed_cap_violation',resource:'sub-managed'});
  assert.equal(JSON.parse(sql('set role service_role; select public.billing_schema_health();')).managed_cap_alerts,true);
});
