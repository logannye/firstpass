// This tier requires an empty, explicitly named local PostgreSQL database.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const url = process.env.FIRSTPASS_ANNUAL_REFERRALS_TEST_DATABASE_URL;
const skip = !url && 'local annual referrals database not configured';
if (url) {
  const parsed = new URL(url);
  assert.equal(parsed.hostname, '127.0.0.1');
  assert.equal(parsed.pathname, '/firstpass_annual_referrals_test');
}
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
const args = [url, '-XqAt', '-v', 'ON_ERROR_STOP=1'];
const execute = input => spawnSync(psql, args, { input, encoding: 'utf8' });
function sql(input) {
  const result = execute(input);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim().split('\n');
}
function parallel(input) {
  return new Promise(resolve => {
    const child = spawn(psql, args);
    let output = '', error = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { error += chunk; });
    child.on('close', status => resolve({ status, output, error }));
    child.stdin.end(input);
  });
}

before(() => {
  if (!url) return;
  sql(`do $$ begin create role anon; exception when duplicate_object then null; end $$;
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
      create schema auth; create table auth.users(id uuid primary key,email text,created_at timestamptz not null default clock_timestamp());
      create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) {
    sql(readFileSync(new URL(file, migrations), 'utf8'));
  }
});

const id = n => `'00000000-0000-4000-8000-${String(n).padStart(12,'0')}'`;
const referrer = 1;
const account = n => `insert into auth.users(id,email) values(${id(n)},'fixture${n}@example.test');`;
const code = n => `annual_referral_invite(${id(n)})`;
const referral = n => `(select id from annual_referrals where buyer=${id(n)})`;
const claim = (n, from = referrer) => `select claim_annual_referral(${id(n)},${code(from)});`;
function purchase(n, { days = 40, plan = 'annual', amount = 9900, status = 'paid', extra = '' } = {}) {
  // A fixture of the verified invoice and the persisted Checkout agreement.
  // Age the claim itself as well so the test can exercise Friday maturity.
  return `update annual_referrals set claimed_at=now()-interval '${days + 1} days' where buyer=${id(n)};
    insert into billing_renewing_subscriptions(attempt,user_id,status,plan,terms_version,amount_cents,price_id,session_id,subscription_id,
      consented_at,expires_at,started_at) values(${id(1000+n)},${id(n)},'active','${plan}','firstpass-renewing-step1-${amount === 8900 ? 'v1' : 'v2'}',${amount},'price_fixture',
      'cs_${n}','sub_${n}',now()-interval '${days} days 1 minute',now(),now()-interval '${days} days');
    update memberships set state=jsonb_set(state,'{passes}',jsonb_build_array(jsonb_build_object(
      'id','in_${n}','kind','renewing','status','${status}','annualPurchaseAttempt',${id(1000+n)}::text,
      'paidAt',now()-interval '${days} days','expiresAt',now()+interval '1 year') || '${extra || '{}'}'::jsonb)) where user_id=${id(n)};`;
}
const reverse = n => `update memberships set state=jsonb_set(state,'{passes,0,status}','"refunded"') where user_id=${id(n)};`;
const listCount = 'select count(*) from list_annual_referrals();';
const begin = (n, side) => `select begin_annual_referral_payout(${referral(n)},'${side}');`;

test('server-only permissions, stable codes, immutable first attribution and no self-referrals', { skip }, () => {
  const actual = sql(`begin;${account(1)}${account(2)}${account(3)}
    select ${code(1)}=${code(1)};
    ${claim(1)}${claim(2)}${claim(2)}${claim(2,3)}
    select has_function_privilege('authenticated','claim_annual_referral(uuid,uuid)','execute'),
      has_function_privilege('anon','review_annual_referral(uuid)','execute'),
      has_table_privilege('service_role','annual_referrals','insert'),
      has_function_privilege('service_role','claim_annual_referral(uuid,uuid)','execute');
    rollback;`);
  assert.deepEqual(actual, ['t','f','t','t','f','f|f|f|t']);
});

test('only the first paid purchase, initial and annual, attributed before checkout at $99, qualifies', { skip }, () => {
  let fixture = account(1);
  for (let n = 2; n <= 10; n++) fixture += account(n) + claim(n);
  fixture += purchase(2) + purchase(3,{ plan: 'monthly', amount: 900 }) + purchase(4,{ amount: 8900 })
    + purchase(5,{status:'refunded'}) + purchase(6,{status:'disputed'}) + purchase(7,{extra:'{"partialRefund":true}'})
    + purchase(8) + purchase(9) + purchase(10);
  fixture += `update memberships set state=state #- '{passes,0,annualPurchaseAttempt}' where user_id=${id(8)};
    update annual_referrals set claimed_at=now() where buyer=${id(9)};
    update memberships set state=jsonb_set(state,'{invoices}',jsonb_build_array(jsonb_build_object(
      'id','in_old','paidAt',now()-interval '41 days','status','refunded'))) where user_id=${id(10)};
    select invoice_id from annual_referral_queue; ${listCount}
    ${claim(3)}${account(11)}do $$begin perform ensure_billing_membership(${id(11)});end$$;
    update memberships set state=jsonb_set(state,'{passes}','[{"id":"pi_earlier","status":"disputed"}]') where user_id=${id(11)};
    ${claim(11)}`;
  assert.deepEqual(sql(`begin;${fixture} rollback;`).slice(-4), ['in_2','2','f','f']);
});

test('Friday in Los Angeles follows elapsed refund time, including DST and Friday purchases', { skip }, () => {
  const dates = sql(`select annual_referral_due('2026-03-01 12:00:00-08') = '2026-03-20 00:00:00-07'::timestamptz;
    select annual_referral_due('2026-10-23 20:30:00-07') = '2026-11-06 19:30:00-08'::timestamptz;
    select annual_referral_due('2026-11-26 23:30:00-08') = '2026-12-11 00:00:00-08'::timestamptz;`);
  assert.deepEqual(dates, ['t','t','t']);
});

test('payout authorization, recording, reversals and deletion retain the correct exposure', { skip }, () => {
  const prepared = account(1)+account(2)+claim(2)+purchase(2);
  const payout = '(select id from annual_referral_payouts limit 1)';
  const lines = sql(`begin;${prepared}${begin(2,'buyer')}
    select amount_cents,eligible,contact_email is not null from annual_referral_payout_detail(${payout});
    select record_annual_referral_payout(${payout},'txn_2');
    select record_annual_referral_payout(${payout},'txn_2');${reverse(2)}
    select status,sent_at is not null from list_annual_referrals() order by recipient;
    delete from auth.users where id=${id(2)};
    select count(slot) from annual_referrals;select contact_email is null,eligible from annual_referral_payout_detail(${payout});rollback;`);
  assert.deepEqual(lines.slice(-7), ['1000|t|t','t','t','ineligible|t','ineligible|f','1','t|f']);
  for (const [extra,pattern] of [[begin(2,'buyer'), /already started/],
    [reverse(2)+begin(2,'referrer'),/not eligible/],
    [`select record_annual_referral_payout(${payout},'txn_2');select record_annual_referral_payout(${payout},'txn_3');`,/different reference/]]) {
    const result = execute(`begin;${prepared}${begin(2,'buyer')}${extra}rollback;`);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,pattern);
  }
  const pending = execute(`begin;${account(1)}${account(2)}${claim(2)}${purchase(2,{days:0})}${begin(2,'buyer')}rollback;`);
  assert.match(pending.stderr,/not eligible/);
});

test('ten earliest paid buyers share a hard cap, and an unissued reversed or declined claim makes room', { skip }, async () => {
  // Exercise concurrent transactions on committed fixtures in the dedicated database.
  let fixture = account(1);
  for (let n=12;n<=24;n++) fixture += account(n)+claim(n);
  for (let n=12;n<=23;n++) fixture += purchase(n,{days:70-n});
  sql(`begin;${fixture}commit;`);
  try {
    assert.deepEqual(sql(`select count(*) from annual_referral_queue where in_pilot;
      select annual_referral_available(${code(1)});select in_pilot from annual_referral_queue where invoice_id='in_22';`), ['10','f','f']);
    // The same saved code cannot promise the eleventh buyer a place after
    // capacity filled. A paid buyer already in the qualifying ten can replay.
    assert.deepEqual(sql(claim(24) + claim(22) + claim(14)), ['f','f','t']);
    sql(reverse(12));
    assert.equal(sql(claim(12)).at(-1),'f');
    sql(`select decline_annual_referral(${referral(13)},'payout_ineligible');`);
    assert.equal(sql("select count(*) from annual_referral_queue where invoice_id in ('in_22','in_23') and in_pilot;").at(-1),'2');
    const requests = [];
    for (let n=14;n<=23;n++) requests.push(parallel(begin(n,'buyer')));
    requests.push(parallel(begin(14,'buyer')));
    const outcomes = await Promise.all(requests);
    assert.equal(outcomes.filter(out => out.status === 0).length,10);
    assert.match(outcomes.find(out => out.status !== 0).error,/already started/);
    assert.deepEqual(sql('select count(slot),count(distinct slot) from annual_referrals;select sum(amount_cents) from annual_referral_payouts;'),['10|10','10000']);
    for (let n=14;n<=23;n++) sql(begin(n,'referrer'));
    assert.equal(sql('select sum(amount_cents) from annual_referral_payouts;').at(-1),'30000');
  } finally {
    sql('truncate annual_referral_payouts, annual_referrals, annual_referral_invites; delete from auth.users;');
  }
});
