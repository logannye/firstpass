// These tests create their own empty local database; no shared Supabase state.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
const url = process.env.FIRSTPASS_HEALTH_TEST_DATABASE_URL, skip = !url && 'local health database not configured';
if (url) { const u = new URL(url); assert.equal(u.hostname, '127.0.0.1'); assert.equal(u.pathname, '/firstpass_billing_health_test'); }
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
let upgradeProof;
const query = input => spawnSync(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
function sql(input) { const r = query(input); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
function race(input) { return new Promise((resolve, reject) => { const p = spawn(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1']); let out = '', err = '';
  p.stdout.on('data', x => out += x); p.stderr.on('data', x => err += x); p.on('error', reject); p.on('exit', c => c === 0 ? resolve(out.trim()) : reject(Error(err))); p.stdin.end(input); }); }
const user = '00000000-0000-4000-8000-000000000081', other = '00000000-0000-4000-8000-000000000082';
const run = '00000000-0000-4000-8000-000000000083', second = '00000000-0000-4000-8000-000000000084';
const attempt = '00000000-0000-4000-8000-000000000085';
const healthy = `select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${run}',100);
  select finish_billing_cap_monitor('${run}',(select generation from billing_cap_monitor_health),'[]',null);`;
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
const incidentId = `cap_recovery_${attempt}`;
const terminalIncident = `insert into billing_cap_jobs(checkout_attempt,user_id,customer_id,cycle_id,payments,consent_version,consented_at,
  subscription_id,status,cap_violation_detected,next_attempt_at,created_at)
  values('${attempt}','${user}','cus_incident','cycle',4,'firstpass-managed-step1-v1',clock_timestamp(),
  'sub_incident','closed',true,null,clock_timestamp()-interval '61 seconds');
  select record_billing_alert('${incidentId}','${user}','managed_cap_violation','sub_incident');`;
const acknowledge = `select acknowledge_billing_alert('${incidentId}','${user}','sub_incident','operator-fixture','Provider cancellation and retained access verified');`;
before(() => {
  if (!url) return;
  sql(`do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth; create table auth.users(id uuid primary key,email text,created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  const names = readdirSync(dir).filter(n => n.endsWith('.sql')).sort();
  for (const name of names) {
    const migration = readFileSync(new URL(name, dir), 'utf8');
    if (name === '20261114120000_billing_incident_review.sql') {
      // Prime all relevant plans in one persistent connection before upgrading.
      // Roll this rehearsal back, then apply the migration normally below.
      upgradeProof = JSON.parse(sql(`begin;${healthy}${account}${prepare(user)}
        prepare old_health as select billing_purchase_health();
        prepare old_assert as select assert_billing_purchase_health();
        prepare old_reserve as select reserve_billing_checkout('${other}');
        execute old_health;execute old_assert;execute old_reserve;
        create temporary table original_oids as select proname,oid from pg_proc where pronamespace='public'::regnamespace
          and proname in ('billing_purchase_health','finish_billing_cap_monitor','record_billing_cap_worker_run','billing_schema_health');
        create temporary table upgrade_denials(kind text);
        ${terminalIncident}update billing_cap_jobs set monitored_revision=monitor_revision,monitored_at=clock_timestamp();
        create temporary table original_decision as select billing_purchase_health() as health;
        execute old_health;
        ${migration}
        execute old_health;
        do $$ begin execute 'execute old_assert';raise exception 'old assert bypassed incident' using errcode='23514';
          exception when sqlstate 'P0001' then insert into upgrade_denials values('assert');end $$;
        do $$ begin execute 'execute old_reserve';raise exception 'old reserve bypassed incident' using errcode='23514';
          exception when sqlstate 'P0001' then insert into upgrade_denials values('reserve');end $$;
        select jsonb_build_object('before',(select health from original_decision),'after',billing_purchase_health(),
          'denied',(select count(*) from upgrade_denials),'sameOids',not exists(select 1 from original_oids o join pg_proc p using(proname) where p.oid<>o.oid));
        rollback;`).split('\n').filter(Boolean).at(-1));
    }
    sql(migration);
  }
});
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

test('successful terminal cancellation never clears an unreviewed incident from admission or either heartbeat', { skip }, () => {
  const rows = sql(`begin;${healthy}${account}${terminalIncident}
    select billing_purchase_health();select record_billing_cap_worker_run('${run}',true,1);
    select begin_billing_cap_monitor('${second}',100);
    select finish_billing_cap_monitor('${second}',(select generation from billing_cap_monitor_health),'${result}',null);
    select billing_purchase_health();rollback;`).split('\n').filter(Boolean).map(JSON.parse);
  assert.deepEqual(rows.at(-1), { healthy: false, reason: 'known_incident' });
  assert.equal(rows.at(-2).paused, true); assert.equal(rows.at(-2).healthy, false);
  assert.equal(rows.at(-4).healthy, false);
});
test('unreviewed alerts block reserve, prepare, and exact pre-POST admission even after successful cancellation', { skip }, () => {
  for (const call of [
    `select reserve_billing_checkout('${other}');`,
    `select prepare_billing_managed_checkout('${user}',(select checkout_attempt from memberships where user_id='${user}'),'cycle',4,(select version from memberships where user_id='${user}'),'firstpass-managed-step1-v1');`,
    `select assert_billing_purchase_health((select checkout_attempt from memberships where user_id='${user}'),'${user}');`,
  ]) denied(`${healthy}${account}${prepare(user)}${terminalIncident}${call}`);
});
test('a durable violation marker with a missing or mismatched alert still blocks admission', { skip }, () => {
  for (const mutation of [`delete from billing_alerts;`, `update billing_alerts set object_id='sub_other';`]) {
    const r = JSON.parse(sql(`begin;${healthy}${account}${terminalIncident}${mutation}select billing_purchase_health();rollback;`).split('\n').at(-1));
    assert.deepEqual(r, { healthy: false, reason: 'known_incident' });
  }
});
test('all unacknowledged operator alerts block admission without requiring a recovery job', { skip }, () => {
  for (const kind of ['finalization_failed','early_fraud_warning','managed_cap_violation']) {
    const r = JSON.parse(sql(`begin;${healthy}${account}select record_billing_alert('evt_review','${user}','${kind}','obj_fixture');
      select billing_purchase_health();rollback;`).split('\n').at(-1));
    assert.deepEqual(r, { healthy: false, reason: 'known_incident' });
  }
});
test('scoped operator acknowledgment preserves evidence and requires a fresh monitor before reopening', { skip }, () => {
  const rows = sql(`begin;${healthy}${account}${terminalIncident}select begin_billing_cap_monitor('${second}',100);
    select finish_billing_cap_monitor('${second}',(select generation from billing_cap_monitor_health),'${result}',null);
    ${acknowledge}${acknowledge}select billing_purchase_health();
    select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${run}',100);
    select finish_billing_cap_monitor('${run}',(select generation from billing_cap_monitor_health),'[]',null);
    select jsonb_build_object('health',billing_purchase_health(),'marker',(select cap_violation_detected from billing_cap_jobs),
      'alert',(select to_jsonb(a) from billing_alerts a));rollback;`).split('\n').filter(Boolean).map(JSON.parse);
  assert.equal(rows.at(-5).healthy, false);
  const last = rows.at(-1); assert.equal(last.health.healthy, true); assert.equal(last.marker, true);
  assert.equal(last.alert.event_id, incidentId); assert.equal(last.alert.acknowledged_by, 'operator-fixture');
  assert.equal(last.alert.acknowledgment_reason, 'Provider cancellation and retained access verified');
  assert.ok(last.alert.acknowledged_at);
});
test('acknowledgments reject wrong scope or empty audit fields and cannot be rewritten or written directly', { skip }, () => {
  for (const args of [
    `'${incidentId}','${other}','sub_incident','operator','reason'`,
    `'${incidentId}','${user}','sub_other','operator','reason'`,
    `'${incidentId}','${user}','sub_incident','','reason'`,
    `'${incidentId}','${user}','sub_incident','operator',' '`,
  ]) denied(`${account}${terminalIncident}select acknowledge_billing_alert(${args});`, /alert identity changed|invalid acknowledgment/);
  denied(`${account}${terminalIncident}${acknowledge}select acknowledge_billing_alert('${incidentId}','${user}','sub_incident','different-operator','different review');`, /acknowledgment changed/);
  for (const role of ['anon','authenticated']) assert.equal(sql(`select has_function_privilege('${role}','acknowledge_billing_alert(text,uuid,text,text,text)','execute');`), 'f');
  assert.equal(sql(`select has_function_privilege('service_role','acknowledge_billing_alert(text,uuid,text,text,text)','execute');`), 't');
  for (const privilege of ['INSERT','UPDATE','DELETE']) assert.equal(sql(`select has_table_privilege('service_role','billing_alerts','${privilege}');`), 'f');
  assert.equal(sql(`select billing_schema_health()->>'billing_incident_review';`), 'true');
});
test('existing service-role alert replay remains idempotent and cannot erase an acknowledgment', { skip }, () => {
  const rows = sql(`begin;${account}${terminalIncident}${acknowledge}
    select to_jsonb(a) from billing_alerts a;set local role service_role;
    select record_billing_alert('${incidentId}','${user}','managed_cap_violation','sub_incident');
    select record_billing_alert('${incidentId}','${user}','managed_cap_violation','sub_incident');
    select to_jsonb(a) from billing_alerts a;rollback;`).split('\n').filter(Boolean).map(JSON.parse);
  assert.deepEqual(rows.at(-1), rows.at(-2));
  denied(`${account}${terminalIncident}set local role service_role;select record_billing_alert('${incidentId}','${user}','managed_cap_violation','sub_other');`, /billing alert identity changed/);
});

test('online migration preserves public function identities and blocks already-cached admission plans', { skip }, () => {
  assert.deepEqual(upgradeProof, { before: { healthy: true, reason: null }, after: { healthy: false, reason: 'known_incident' }, denied: 2, sameOids: true });
});
