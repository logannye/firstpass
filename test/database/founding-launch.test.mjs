// Fresh disposable local DB only. No production account, data, or launch date.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
const database = process.env.FIRSTPASS_FOUNDING_TEST_DATABASE_URL;
const skip = !database && 'FIRSTPASS_FOUNDING_TEST_DATABASE_URL not set';
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
if (database) {
  const url = new URL(database);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
  assert.equal(url.pathname, '/firstpass_founding_test');
}
const query = input => spawnSync(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
function sql(input) { const r = query(input); assert.equal(r.status, 0, r.stderr || r.error?.message); return r.stdout.trim(); }
function race(input) { return new Promise((resolve, reject) => {
  const p = spawn(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1']); let out = '', err = '';
  p.stdout.on('data', c => out += c); p.stderr.on('data', c => err += c); p.on('error', reject);
  p.on('exit', code => code === 0 ? resolve(out.trim()) : reject(new Error(err))); p.stdin.end(input);
}); }
before(() => {
  if (!database) return;
  sql(`do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth;
    create table auth.users(id uuid primary key, email text, created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
  const directory = new URL('../../supabase/migrations/', import.meta.url);
  for (const name of readdirSync(directory).filter(n => n.endsWith('.sql')).sort()) sql(readFileSync(new URL(name, directory), 'utf8'));
  sql(`select record_billing_cap_worker_run('00000000-0000-4000-8000-000000000099',true,0);
    select begin_billing_cap_monitor('00000000-0000-4000-8000-000000000099',100);
    select finish_billing_cap_monitor('00000000-0000-4000-8000-000000000099',1,'[]',null);`);
});
const user = '11111111-1111-4111-8111-111111111111';
const at = '2026-01-01T00:00:00.000Z';
const ensure = `select public.ensure_billing_launch_membership('${user}');`;
const account = created => `insert into auth.users(id,created_at) values('${user}','${created}');`;
// Owner-only fixture inserts simulate past launches. The service-role configure
// API itself is tested separately and cannot backdate a first configuration.
const launch = `insert into public.billing_launch(starts_at) values('${at}');`;
const fixture = `${launch} ${account('2025-12-31T23:59:59.999Z')}`;
const rows = output => output.split('\n').filter(Boolean).map(JSON.parse);

test('unconfigured launch grants free prelaunch status without materializing a membership', { skip }, () => {
  const r = JSON.parse(sql(`begin; ${account(at)} ${ensure} rollback;`));
  assert.equal(r.configured, false); assert.equal(r.launched, false); assert.equal(r.row, null);
});

test('launch configuration is future-only, immutable, idempotent, and service-only', { skip }, () => {
  for (const value of ['null', "'infinity'", "clock_timestamp()-interval '1 day'"]) {
    const r = query(`begin; set local role service_role; select public.configure_billing_launch(${value}); rollback;`);
    assert.notEqual(r.status, 0);
  }
  const r = sql(`begin; set local role service_role;
    select public.configure_billing_launch('2099-01-01T00:00:00Z');
    select public.configure_billing_launch('2099-01-01T00:00:00Z'); rollback;`);
  assert.deepEqual(...rows(r));
  for (const role of ['anon', 'authenticated']) {
    assert.notEqual(query(`begin; set local role ${role}; select public.configure_billing_launch('2099-01-01'); rollback;`).status, 0);
    assert.notEqual(query(`begin; set local role ${role}; ${ensure} rollback;`).status, 0);
    assert.notEqual(query(`begin; set local role ${role}; select * from billing_launch; rollback;`).status, 0);
  }
  assert.notEqual(query(`begin; ${launch} update billing_launch set starts_at='2026-01-02'; rollback;`).status, 0);
  assert.notEqual(query(`begin; ${launch} delete from billing_launch; rollback;`).status, 0);
  assert.notEqual(query(`begin; ${launch} select public.configure_billing_launch('2099-01-02'); rollback;`).status, 0);
});

test('the database activation instant, not caller time, separates before and after launch', { skip }, () => {
  const r = rows(sql(`begin; ${account(at)}
    select public.configure_billing_launch(date_trunc('milliseconds',clock_timestamp()+interval '150 milliseconds'));
    ${ensure} select pg_sleep(0.18); ${ensure} rollback;`));
  assert.equal(r[1].launched, false); assert.equal(r[1].row, null);
  assert.equal(r[2].launched, true); assert.equal(r[2].row.state.grants.length, 1);
});

test('strict cohort cutoff includes one millisecond before but excludes at and after T', { skip }, () => {
  for (const [created, count] of [['2025-12-31T23:59:59.999Z', 1], [at, 0], ['2026-01-01T00:00:00.001Z', 0]]) {
    const r = JSON.parse(sql(`begin; ${launch} ${account(created)} ${ensure} rollback;`));
    assert.equal(r.row.state.grants.length, count);
    if (count) assert.deepEqual(r.row.state.grants[0], { id: `founding-launch:${user}`, source: 'founding', startsAt: at, expiresAt: '2027-01-01T00:00:00.000Z' });
  }
});

test('late visits and retries keep one fixed 365-day grant without extending or rewriting it', { skip }, () => {
  const r = rows(sql(`begin; ${fixture} ${ensure} ${ensure} rollback;`));
  assert.deepEqual(r[0].row, r[1].row); assert.equal(r[1].row.version, 1);
  assert.equal(Date.parse(r[1].row.state.grants[0].expiresAt) - Date.parse(at), 365 * 86400000);
});

test('a first visit after the founding year records an already expired grant', { skip }, () => {
  const r = JSON.parse(sql(`begin;
    insert into billing_launch(starts_at) values('2024-01-01T00:00:00Z');
    ${account('2023-12-31T23:59:59Z')} ${ensure} rollback;`));
  const grant = r.row.state.grants[0];
  assert.equal(grant.startsAt, '2024-01-01T00:00:00.000Z');
  assert.equal(grant.expiresAt, '2024-12-31T00:00:00.000Z');
  assert.equal(Date.parse(grant.expiresAt) < Date.parse(r.evaluatedAt), true);
});

test('founding grants preserve independent grants and refunded invoice tombstones', { skip }, () => {
  const state = { cycles: [{ id: 'cycle', startedAt: at }], invoices: [{ id: 'refunded', cycleId: 'cycle', paidAt: at, periodStart: at, periodEnd: '2026-02-01T00:00:00.000Z', status: 'refunded' }], grants: [{ id: 'help', source: 'assistance', startsAt: at, expiresAt: '2028-01-01T00:00:00.000Z' }] };
  const r = rows(sql(`begin; ${fixture} select public.ensure_billing_membership('${user}');
    select public.commit_billing_state('${user}',0,'${JSON.stringify(state)}',null); ${ensure} rollback;`)).at(-1);
  assert.deepEqual(r.row.state.invoices, state.invoices);
  assert.deepEqual(r.row.state.grants[0], state.grants[0]); assert.equal(r.row.state.grants.length, 2);
});

test('corrupt reserved grant identities and deleting accounts fail closed', { skip }, () => {
  for (const mutation of ["deleting=true", `state=jsonb_set(state,'{grants}','[{"id":"founding-launch:${user}","source":"founding","startsAt":"2026-01-01T00:00:00Z","expiresAt":"2099-01-01T00:00:00Z"}]')`]) {
    const r = query(`begin; ${fixture} select public.ensure_billing_membership('${user}'); update memberships set ${mutation} where user_id='${user}'; ${ensure} rollback;`);
    assert.notEqual(r.status, 0);
  }
});

test('concurrent first visits create one grant and a stale invoice writer must retry', { skip }, async () => {
  sql(`${fixture} select public.ensure_billing_membership('${user}');`);
  try {
    const r = await Promise.all(Array.from({ length: 5 }, () => race(ensure)));
    for (const item of r) { const row = JSON.parse(item).row; assert.equal(row.state.grants.length, 1); assert.equal(row.version, 1); }
    const stale = JSON.parse(sql(`select public.commit_billing_state('${user}',0,'{"cycles":[],"invoices":[],"grants":[]}',null);`));
    assert.equal(stale.applied, false); assert.equal(stale.row.state.grants.length, 1);
  } finally { sql(`delete from auth.users where id='${user}'; truncate billing_launch;`); }
});
