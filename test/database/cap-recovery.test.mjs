import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';
const url=process.env.FIRSTPASS_CAP_TEST_DATABASE_URL, skip=!url&&'local cap recovery database not configured';
if(url){const parsed=new URL(url);assert.equal(parsed.hostname,'127.0.0.1');assert.equal(parsed.pathname,'/firstpass_cap_recovery_test');}
const psql=process.env.FIRSTPASS_TEST_PSQL||'psql';
function query(input){return spawnSync(psql,[url,'-XqAt','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8'});}
function sql(input){const r=query(input);assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
function concurrent(input){return new Promise((resolve,reject)=>{const child=spawn(psql,[url,'-XqAt','-v','ON_ERROR_STOP=1']);let output='',error='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>error+=x);child.on('error',reject);child.on('exit',code=>code===0?resolve(output.trim()):reject(Error(error)));child.stdin.end(input);});}
before(()=>{if(!url)return;sql(`create schema auth; create table auth.users(id uuid primary key,email text,created_at timestamptz not null default clock_timestamp()); create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
  const dir=new URL('../../supabase/migrations/',import.meta.url);for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())sql(readFileSync(new URL(name,dir),'utf8'));
  sql(`select record_billing_cap_worker_run('00000000-0000-4000-8000-000000000099',true,0);
    select begin_billing_cap_monitor('00000000-0000-4000-8000-000000000099',100);
    select finish_billing_cap_monitor('00000000-0000-4000-8000-000000000099',1,'[]',null);`);
});
const user='00000000-0000-4000-8000-000000000071',worker='00000000-0000-4000-8000-000000000072',other='00000000-0000-4000-8000-000000000073';
const attempt=`(select checkout_attempt from memberships where user_id='${user}')`,version=`(select version from memberships where user_id='${user}')`;
const setup=`insert into auth.users(id,email)values('${user}','cap@example.test'); select ensure_billing_membership('${user}');
select commit_billing_state('${user}',0,'{"cycles":[{"id":"cycle","startedAt":"2026-11-14T12:00:00Z"}],"invoices":[],"grants":[]}',null);
select reserve_billing_checkout('${user}'); select link_billing_provider('${user}','cus_cap',null,${attempt});
select prepare_billing_managed_checkout('${user}',${attempt},'cycle',4,${version},'firstpass-managed-step1-v1');
update billing_cap_jobs set next_attempt_at=clock_timestamp();`;
test('prepared checkout transaction already contains an immutable recovery job before provider creation',{skip},()=>{
  const row=JSON.parse(sql(`begin;${setup} select row_to_json(j) from billing_cap_jobs j;rollback;`).split('\n').at(-1));
  assert.equal(row.customer_id,'cus_cap');assert.equal(row.payments,4);assert.equal(row.session_id,null);assert.equal(row.status,'pending');
  const bad=query(`begin;${setup} update memberships set checkout_managed_terms='{"cycleId":"cycle","payments":3}' where user_id='${user}';rollback;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/identity changed/);
});
test('claims exclude overlapping workers and expired lease takeover fences stale completion',{skip},()=>{
  const rows=sql(`begin;${setup} select count(*) from claim_billing_cap_jobs('${worker}',10); select count(*) from claim_billing_cap_jobs('${other}',10);
  update billing_cap_jobs set lease_until=clock_timestamp()-interval '1 second'; select lease_generation from claim_billing_cap_jobs('${other}',10);rollback;`).split('\n');
  assert.deepEqual(rows.slice(-3),['1','0','2']);
  const bad=query(`begin;${setup} select claim_billing_cap_jobs('${worker}',10);update billing_cap_jobs set lease_until=clock_timestamp()-interval '1 second';select claim_billing_cap_jobs('${other}',10);
  select finish_billing_cap_job(${attempt},'${worker}',1,'pending',clock_timestamp()+interval '1 minute','transient');rollback;`);
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/lease changed/);
});
test('provider links update the existing job and verified completion preserves the immutable mandate',{skip},()=>{
  const row=JSON.parse(sql(`begin;${setup}select link_billing_managed_checkout('${user}',${attempt},'cs_cap');
  select claim_billing_managed_cap('${user}',${attempt},'sub_cap','cycle',4,'2027-03-14T12:00:00Z');
  select resolve_billing_managed_cap('${user}',${attempt},'sub_cap','2027-03-14T12:00:00Z',false);
  select claim_billing_cap_jobs('${worker}',10);select finish_billing_cap_job(${attempt},'${worker}',1,'verified',clock_timestamp()+interval '1 minute',null);rollback;`).split('\n').at(-1));
  assert.equal(row.session_id,'cs_cap');assert.equal(row.subscription_id,'sub_cap');assert.equal(row.payments,4);assert.equal(row.status,'verified');assert.equal(row.lease_owner,null);
});
test('unknown identities enter manual review and never silently retry',{skip},()=>{
  const rows=sql(`begin;${setup}select claim_billing_cap_jobs('${worker}',10);select finish_billing_cap_job(${attempt},'${worker}',1,'manual_review',null,'identity');
  select count(*) from claim_billing_cap_jobs('${other}',10);rollback;`).split('\n');assert.equal(rows.at(-1),'0');
});
test('browser roles and direct service writes cannot alter recovery leases or heartbeat',{skip},()=>{
  assert.deepEqual(sql(`select has_table_privilege('authenticated','billing_cap_jobs','SELECT');select has_function_privilege('authenticated','claim_billing_cap_jobs(uuid,integer)','EXECUTE');
  select has_table_privilege('service_role','billing_cap_jobs','UPDATE');select has_function_privilege('service_role','check_billing_cap_lease(uuid,uuid,bigint)','EXECUTE');`).split('\n'),['f','f','f','t']);
  const row=JSON.parse(sql(`begin;set role service_role;select record_billing_cap_worker_run('${worker}',true,0);select row_to_json(h)from billing_cap_worker_health h;rollback;`).split('\n').at(-1));assert.equal(row.healthy,true);assert.equal(row.processed,0);
});
test('concurrent real database workers cannot claim the same purchase',{skip},async()=>{
 sql(setup);try{const outcomes=await Promise.all([worker,other].map(id=>concurrent(`select count(*)from claim_billing_cap_jobs('${id}',1);`)));assert.deepEqual(outcomes.sort(),['0','1']);}
 finally{sql(`delete from auth.users where id='${user}';`);}
});
test('manual-review incidents keep heartbeat unhealthy even during an otherwise empty successful run',{skip},()=>{
 const row=JSON.parse(sql(`begin;${setup}select claim_billing_cap_jobs('${worker}',1);select finish_billing_cap_job(${attempt},'${worker}',1,'manual_review',null,'identity');
 select record_billing_cap_worker_run('${worker}',true,0);select row_to_json(h)from billing_cap_worker_health h;rollback;`).split('\n').at(-1));assert.equal(row.healthy,false);
 const health=JSON.parse(sql('set role service_role;select billing_schema_health();'));assert.equal(health.billing_cap_jobs,true);assert.equal(health.rpcs.check_billing_cap_lease,true);assert.equal(health.billing_launch,true);assert.equal(health.rpcs.ensure_billing_launch_membership,true);
});
test('heartbeat atomically rejects apparent full coverage when another job becomes due during a run',{skip},()=>{
 const row=JSON.parse(sql(`begin;${setup}update billing_cap_jobs set next_attempt_at=clock_timestamp()+interval '30 milliseconds';select pg_sleep(0.04);
 select record_billing_cap_worker_run('${worker}',true,0);select row_to_json(h)from billing_cap_worker_health h;rollback;`).split('\n').at(-1));
 assert.equal(row.healthy,false);assert.equal(row.coverage_complete,false);
});
test('cap violation evidence is lease-fenced and cannot close before its durable alert exists',{skip},()=>{
 const linked=`${setup}select link_billing_managed_checkout('${user}',${attempt},'cs_cap');
 select claim_billing_managed_cap('${user}',${attempt},'sub_cap','cycle',4,'2027-03-14T12:00:00Z');
 select resolve_billing_managed_cap('${user}',${attempt},'sub_cap','2027-03-14T12:00:00Z',false);select claim_billing_cap_jobs('${worker}',1);`;
 const denied=query(`begin;${linked}select mark_billing_cap_violation(${attempt},'${other}',1,'sub_cap');rollback;`);
 assert.notEqual(denied.status,0);assert.match(denied.stderr,/lease changed/);
 const bad=query(`begin;${linked}select mark_billing_cap_violation(${attempt},'${worker}',1,'sub_cap');select finish_billing_cap_job(${attempt},'${worker}',1,'closed',null,null);rollback;`);
 assert.notEqual(bad.status,0);assert.match(bad.stderr,/alert missing/);
 const good=JSON.parse(sql(`begin;${linked}select mark_billing_cap_violation(${attempt},'${worker}',1,'sub_cap');
 select record_billing_alert('cap_recovery_'||${attempt}::text,'${user}','managed_cap_violation','sub_cap');
 select finish_billing_cap_job(${attempt},'${worker}',1,'closed',null,null);rollback;`).split('\n').at(-1));
 assert.equal(good.cap_violation_detected,true);assert.equal(good.status,'closed');
 assert.equal(sql("select has_function_privilege('authenticated','mark_billing_cap_violation(uuid,uuid,bigint,text)','EXECUTE');"),'f');
});
test('fresh unlinked preparation has a bounded grace and provider linkage wakes recovery immediately',{skip},()=>{
 const fresh=setup.replace('update billing_cap_jobs set next_attempt_at=clock_timestamp();','');
 const rows=sql(`begin;${fresh}select count(*)from claim_billing_cap_jobs('${worker}',1);
 select next_attempt_at between created_at+interval '59 seconds' and created_at+interval '61 seconds' from billing_cap_jobs;
 select link_billing_managed_checkout('${user}',${attempt},'cs_cap');select count(*)from claim_billing_cap_jobs('${worker}',1);rollback;`).split('\n');
 assert.equal(rows.at(-4),'0');assert.equal(rows.at(-3),'t');assert.equal(rows.at(-1),'1');
});
test('unresolved jobs have bounded priority without starving older verified scans',{skip},()=>{
 const second='00000000-0000-4000-8000-000000000074';
 const otherSetup=setup.replaceAll(user,second).replaceAll('cus_cap','cus_second');
 const rows=sql(`begin;${setup}${otherSetup}
 update billing_cap_jobs set next_attempt_at=clock_timestamp()-interval '30 seconds' where user_id='${user}';
 update billing_cap_jobs set status='verified',next_attempt_at=clock_timestamp()-interval '2 minutes' where user_id='${second}';
 select user_id from claim_billing_cap_jobs('${worker}',1);rollback;`).split('\n');assert.equal(rows.at(-1),second);
 const prioritized=sql(`begin;${setup}${otherSetup}update billing_cap_jobs set status='verified' where user_id='${second}';
 select user_id from claim_billing_cap_jobs('${worker}',1);rollback;`).split('\n');assert.equal(prioritized.at(-1),user);
});
test('operator cron preparation validates dedicated Vault values and heartbeat before storing a schedule',{skip},()=>{
 // These are SQL test doubles only; no scheduler extension or network request
 // is installed/executed. This checks the real operator script's guards.
 const script=readFileSync(new URL('../../supabase/operations/billing-cap-worker-cron.sql',import.meta.url),'utf8');
 sql(`create schema cron;create schema net;create schema vault;create table vault.decrypted_secrets(name text,decrypted_secret text);
 create table cron.test_jobs(name text primary key,schedule text,command text);
 create function cron.schedule(text,text,text)returns bigint language sql as $$insert into cron.test_jobs values($1,$2,$3)
 on conflict(name)do update set schedule=excluded.schedule,command=excluded.command returning 1::bigint$$;`);
 try{
  assert.notEqual(query(script).status,0);
  sql(`insert into vault.decrypted_secrets values('billing_cap_worker_url','https://fixture.supabase.co/functions/v1/billing-cap-recovery'),('billing_cap_worker_token',repeat('a',48));
   update billing_cap_worker_health set healthy=false;`);assert.notEqual(query(script).status,0);
  sql(`select record_billing_cap_worker_run('${worker}',true,0);`);assert.equal(query(script).status,0);
  const row=JSON.parse(sql('select row_to_json(j)from cron.test_jobs j;'));assert.equal(row.schedule,'* * * * *');assert.match(row.command,/billing_cap_worker_token/);assert.doesNotMatch(row.command,/aaaa|service_role|STRIPE/);
 }finally{sql('drop schema cron cascade;drop schema net cascade;drop schema vault cascade;');}
});
