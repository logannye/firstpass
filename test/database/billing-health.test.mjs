// These tests create their own empty local database; no shared Supabase state.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
const url = process.env.FIRSTPASS_HEALTH_TEST_DATABASE_URL, skip = !url && 'local health database not configured';
if (url) { const u = new URL(url); assert.equal(u.hostname, '127.0.0.1'); assert.equal(u.pathname, '/firstpass_billing_health_test'); }
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
const query = input => spawnSync(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
function sql(input) { const r = query(input); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
function race(input) { return new Promise((resolve, reject) => { const p = spawn(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1']); let out = '', err = '';
  p.stdout.on('data', x => out += x); p.stderr.on('data', x => err += x); p.on('error', reject); p.on('exit', c => c === 0 ? resolve(out.trim()) : reject(Error(err))); p.stdin.end(input); }); }
before(() => {
  if (!url) return;
  sql(`do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth; create table auth.users(id uuid primary key,email text,created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  for (const name of readdirSync(dir).filter(n => n.endsWith('.sql')).sort()) sql(readFileSync(new URL(name, dir), 'utf8'));
});
const user = '00000000-0000-4000-8000-000000000081', other = '00000000-0000-4000-8000-000000000082';
const run = '00000000-0000-4000-8000-000000000083', second = '00000000-0000-4000-8000-000000000084';
const attempt = '00000000-0000-4000-8000-000000000085';
const healthy = `select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${run}',100);
  select finish_billing_cap_monitor('${run}',1,'[]',null);`;
const account = `insert into auth.users(id)values('${user}'),('${other}');`;
const job = `insert into billing_cap_jobs(checkout_attempt,user_id,customer_id,cycle_id,payments,consent_version,consented_at)
  values('${attempt}','${user}','cus_health','cycle',4,'firstpass-managed-step1-v1',clock_timestamp());`;
const eligibleJob = `${job}update billing_cap_jobs set created_at=clock_timestamp()-interval '61 seconds';`;
const result = JSON.stringify([{ attempt, revision: 1, issue: null }]);
const prepare = who => `select ensure_billing_membership('${who}');
  select commit_billing_state('${who}',0,'{"cycles":[{"id":"cycle","startedAt":"2026-11-14T00:00:00Z"}],"invoices":[],"grants":[]}',null);
  select reserve_billing_checkout('${who}'); select link_billing_provider('${who}','cus_${who}',null,(select checkout_attempt from memberships where user_id='${who}'));
  select prepare_billing_managed_checkout('${who}',(select checkout_attempt from memberships where user_id='${who}'),'cycle',4,(select version from memberships where user_id='${who}'),'firstpass-managed-step1-v1');`;
function denied(body, pattern = /billing recovery is unavailable/) { const r = query(`begin;${body}rollback;`); assert.notEqual(r.status, 0); assert.match(r.stderr, pattern); }
test('missing health denies reservation and grants browsers no access to monitor or bypass functions', { skip }, () => {
  denied(`${account}select reserve_billing_checkout('${user}');`);
  for (const fn of ['assert_billing_purchase_health(uuid,uuid)', 'begin_billing_cap_monitor(uuid,integer)', 'finish_billing_cap_monitor(uuid,bigint,jsonb,text)', 'reserve_billing_checkout_before_health(uuid)']) {
    assert.equal(sql(`select has_function_privilege('authenticated','${fn}','EXECUTE');`), 'f');
  }
  assert.equal(sql("select has_function_privilege('service_role','reserve_billing_checkout_before_health(uuid)','EXECUTE');"), 'f');
});
test('fresh complete worker and monitor snapshots permit reservation', { skip }, () => {
  const r = JSON.parse(sql(`begin;${healthy}${account}select reserve_billing_checkout('${user}');rollback;`).split('\n').at(-1)); assert.ok(r.checkout_attempt);
});
test('stale, incomplete, and unhealthy worker heartbeats deny even a fresh monitor', { skip }, () => {
  for (const mutation of ["finished_at=clock_timestamp()-interval '181 seconds'", 'healthy=false', 'coverage_complete=false']) {
    denied(`${healthy}${account}update billing_cap_worker_health set ${mutation};select reserve_billing_checkout('${user}');`);
  }
});
test('stale or paused monitor cannot be rescued by a fresh worker heartbeat', { skip }, () => {
  for (const mutation of ["finished_at=clock_timestamp()-interval '181 seconds'", 'healthy=false', 'coverage_complete=false', 'paused=true']) {
    denied(`${healthy}${account}update billing_cap_monitor_health set ${mutation};select reserve_billing_checkout('${user}');`);
  }
});
test('new jobs arriving after a claimed snapshot prevent a complete heartbeat and atomically pause purchases', { skip }, () => {
  const r = JSON.parse(sql(`begin;${healthy}${account}select begin_billing_cap_monitor('${second}',10);${eligibleJob}
    select finish_billing_cap_monitor('${second}',2,'[]',null);rollback;`).split('\n').at(-1));
  assert.equal(r.coverage_complete, false); assert.equal(r.paused, true); assert.equal(r.healthy, false);
});
test('changed provider identity invalidates an old scan; worker lease-only updates do not', { skip }, () => {
  for (const [mutation, covered] of [["session_id='cs_new'", false], ['attempts=attempts+1', true]]) {
    const r = JSON.parse(sql(`begin;${healthy}${account}${eligibleJob}select begin_billing_cap_monitor('${second}',10);
      update billing_cap_jobs set ${mutation};select finish_billing_cap_monitor('${second}',2,'${result}',null);rollback;`).split('\n').at(-1));
    assert.equal(r.coverage_complete, covered);
  }
});
test('a bounded partial batch cannot claim complete coverage, but later fresh scans can recover it', { skip }, () => {
  const partial = JSON.parse(sql(`begin;${healthy}${account}${eligibleJob}select begin_billing_cap_monitor('${second}',10);
    select finish_billing_cap_monitor('${second}',2,'[]','incomplete_batch');rollback;`).split('\n').at(-1));
  assert.equal(partial.paused, true); assert.equal(partial.coverage_complete, false);
  const recovered = JSON.parse(sql(`begin;${healthy}${account}${eligibleJob}select begin_billing_cap_monitor('${second}',10);
    select finish_billing_cap_monitor('${second}',2,'[]','incomplete_batch');select begin_billing_cap_monitor('${run}',10);
    select finish_billing_cap_monitor('${run}',3,'${result}',null);rollback;`).split('\n').at(-1));
  assert.equal(recovered.paused, false); assert.equal(recovered.healthy, true);
});
test('known incidents always block, including a freshly prepared exact pre-POST attempt', { skip }, () => {
  for (const mutation of ["last_error='transient'", "status='manual_review'", "monitor_issue='cap_violation'"]) {
    denied(`${healthy}${account}${prepare(user)}update billing_cap_jobs set ${mutation};
      select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${user}'),'${user}');`, /billing recovery is unavailable|prepared purchase changed/);
  }
});
test('simultaneous new preparations do not self-deadlock; the exact pre-POST check rejects aged or substituted identities', { skip }, () => {
  const r = sql(`begin;${healthy}${account}${prepare(user)}${prepare(other)}
    select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${user}'),'${user}')->>'healthy';
    select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${other}'),'${other}')->>'healthy';rollback;`).split('\n');
  assert.deepEqual(r.slice(-2), ['true','true']);
  denied(`${healthy}${account}${prepare(user)}update billing_cap_jobs set created_at=clock_timestamp()-interval '61 seconds';select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${user}'),'${user}');`, /prepared purchase changed/);
  denied(`${healthy}${account}${prepare(user)}select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${user}'),'${other}');`, /prepared purchase changed/);
});
test('a fresh unlinked preparation cannot poison monitor health before its Checkout POST; linking makes it immediately eligible', { skip }, () => {
  const r = JSON.parse(sql(`begin;${healthy}${account}select begin_billing_cap_monitor('${second}',10);${prepare(user)}
    select finish_billing_cap_monitor('${second}',2,'[]',null);rollback;`).split('\n').at(-1));
  assert.equal(r.coverage_complete, true); assert.equal(r.paused, false);
  const linked = JSON.parse(sql(`begin;${healthy}${account}select begin_billing_cap_monitor('${second}',10);${prepare(user)}
    select link_billing_managed_checkout('${user}',(select checkout_attempt from memberships where user_id='${user}'),'cs_linked');
    select finish_billing_cap_monitor('${second}',2,'[]',null);rollback;`).split('\n').at(-1));
  assert.equal(linked.coverage_complete, false); assert.equal(linked.paused, true);
});
test('aged unscanned jobs deny new reservations even with otherwise fresh global snapshots', { skip }, () => {
  denied(`${healthy}${account}${job}update billing_cap_jobs set created_at=clock_timestamp()-interval '61 seconds';select reserve_billing_checkout('${other}');`);
});
test('stale monitor leases are fenced and competing runs cannot both claim', { skip }, async () => {
  const outputs = await Promise.all([run, second].map(id => race(`select begin_billing_cap_monitor('${id}',10);`)));
  assert.equal(outputs.map(JSON.parse).filter(x => x.busy).length, 1);
  sql("update billing_cap_monitor_health set lease_until=clock_timestamp()-interval '1 second';");
  sql(`select begin_billing_cap_monitor('${run}',10);`);
  denied(`select finish_billing_cap_monitor('${second}',1,'[]',null);`, /monitor lease changed/);
  sql("update billing_cap_monitor_health set lease_until=null;");
});
test('servicing and existing ledger access remain writable while new purchases are paused', { skip }, () => {
  const r = JSON.parse(sql(`begin;${account}select ensure_billing_membership('${user}');
    select commit_billing_state('${user}',0,'{"cycles":[],"invoices":[],"grants":[{"id":"earned","source":"assistance","startsAt":"2026-01-01T00:00:00Z","expiresAt":"2027-01-01T00:00:00Z"}]}',null);
    select mark_billing_deleting('${user}');rollback;`).split('\n').at(-1));
  assert.equal(r.deleting, true); assert.equal(r.state.grants[0].id, 'earned');
});
