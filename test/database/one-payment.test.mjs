// The one-payment purchase at the database: its own record, written only
// through its own functions, and kept apart from the capped machinery.
// These tests create their own empty local database; no shared Supabase state.
//
//   createdb -h 127.0.0.1 firstpass_one_payment_test
//   FIRSTPASS_ONE_PAYMENT_TEST_DATABASE_URL=postgresql://127.0.0.1/firstpass_one_payment_test \
//     node --test test/database/one-payment.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';

const url = process.env.FIRSTPASS_ONE_PAYMENT_TEST_DATABASE_URL, skip = !url && 'local one-payment database not configured';
if (url) { const u = new URL(url); assert.equal(u.hostname, '127.0.0.1'); assert.equal(u.pathname, '/firstpass_one_payment_test'); }
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
const query = input => spawnSync(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
function sql(input) { const r = query(input); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
const last = input => sql(input).split('\n').at(-1);
function race(input) { return new Promise(resolve => { const p = spawn(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1']); let out = '', err = '';
  p.stdout.on('data', x => out += x); p.stderr.on('data', x => err += x); p.on('exit', code => resolve({ ok: code === 0, out: out.trim(), err })); p.stdin.end(input); }); }
function denied(body, pattern) { const r = query(`begin;${body}rollback;`); assert.notEqual(r.status, 0, 'the statement was allowed'); assert.match(r.stderr, pattern); }

const user = '00000000-0000-4000-8000-000000000091', other = '00000000-0000-4000-8000-000000000092';
const racer = '00000000-0000-4000-8000-000000000093', run = '00000000-0000-4000-8000-000000000094';
const TERMS = 'firstpass-one-payment-step1-v1';
const account = `insert into auth.users(id) values ('${user}'), ('${other}');`;
const reserve = (who = user) => `select reserve_billing_one_payment('${who}','${TERMS}',5900,730,'price_onepayment');`;
const attempt = (who = user) => `(select attempt from billing_one_payment_purchases where user_id='${who}' order by created_at desc limit 1)`;
const opened = (who = user) => `${reserve(who)}select link_billing_one_payment_customer('${who}',${attempt(who)},'cus_${who.slice(-2)}');
  select link_billing_one_payment_session('${who}',${attempt(who)},'cs_${who.slice(-2)}');`;
const settle = (status, who = user, intent = `pi_${who.slice(-2)}`) =>
  `select settle_billing_one_payment(${attempt(who)},'cs_${who.slice(-2)}','${intent}','ch_${who.slice(-2)}','${status}');`;
// The cap worker and its independent monitor have both reported in.
const healthy = `select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${run}',100);
  select finish_billing_cap_monitor('${run}',(select generation from billing_cap_monitor_health),'[]',null);`;
const untouched = `select checkout_flow='setup_schedule' and checkout_managed_terms is null and checkout_session_id is null
  and checkout_attempt is null and checkout_expires_at is null and not checkout_session_pending and not checkout_setup_pending
  and checkout_setup_started_at is null and checkout_cancel_at is null from memberships where user_id='${user}';`;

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

test('the whole purchase, refund included, never creates a cap job or an alert and never writes a managed checkout column', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${settle('paid')}${settle('refunded')}
    select count(*) from billing_cap_jobs;select count(*) from billing_alerts;select count(*) from billing_managed_mandates;${untouched}rollback;`).split('\n');
  assert.deepEqual(lines.slice(-4), ['0', '0', '0', 't']);
});

test('the purchase-health gate reads nothing of a one-payment purchase: healthy before, identical after', { skip }, () => {
  const [beforeHealth, afterHealth] = sql(`begin;${healthy}${account}
    create temporary table seen as select billing_purchase_health() as health;
    ${opened()}${settle('paid')}${settle('disputed')}
    select (select health from seen)::text;select billing_purchase_health()::text;rollback;`).split('\n').slice(-2);
  assert.equal(JSON.parse(beforeHealth).healthy, true);
  // Only the clock reading may differ between the two reports.
  const stable = text => { const value = JSON.parse(text); delete value.checkedAt; delete value.evaluatedAt; return value; };
  assert.deepEqual(stable(afterHealth), stable(beforeHealth));
});

test('a closed purchase-health gate stops the capped Checkout and does not stop a one-payment purchase', { skip }, () => {
  // No worker or monitor heartbeat: the gate is closed for capped purchases.
  denied(`${account}select assert_billing_purchase_health();`, /billing recovery is unavailable/);
  denied(`${account}select reserve_billing_checkout('${user}');`, /billing recovery is unavailable/);
  const created = JSON.parse(last(`begin;${account}${reserve()}rollback;`));
  assert.equal(created.created, true);
  assert.equal(created.purchase.status, 'open');
  // And an open one-payment attempt does not change which error the capped path gives.
  denied(`${account}${reserve()}select reserve_billing_checkout('${user}');`, /billing recovery is unavailable/);
});

test('the reservation records exactly what was agreed and leases an hour', { skip }, () => {
  const result = JSON.parse(last(`begin;${account}${reserve()}rollback;`));
  const p = result.purchase;
  assert.deepEqual([p.user_id, p.status, p.terms_version, p.amount_cents, p.access_days, p.price_id], [user, 'open', TERMS, 5900, 730, 'price_onepayment']);
  assert.deepEqual([p.session_id, p.payment_intent_id, p.paid_at, p.access_until, p.reversed_at], [null, null, null, null, null]);
  const lease = Date.parse(p.expires_at) - Date.parse(p.consented_at);
  assert.ok(lease > 3_590_000 && lease < 3_610_000, `lease was ${lease} ms`);
  assert.equal(result.membership.user_id, user);
});

test('one attempt at a time: a second reservation returns the first', { skip }, () => {
  const lines = sql(`begin;${account}${reserve()}${reserve()}select count(*) from billing_one_payment_purchases;rollback;`).split('\n');
  const first = JSON.parse(lines.at(-3)), second = JSON.parse(lines.at(-2));
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.purchase.attempt, first.purchase.attempt);
  assert.equal(lines.at(-1), '1');
  denied(`${account}${reserve()}insert into billing_one_payment_purchases(user_id,terms_version,amount_cents,access_days,price_id,expires_at)
    values('${user}','${TERMS}',5900,730,'price_onepayment',clock_timestamp());`, /billing_one_payment_one_open/);
});

test('a redelivered confirmation grants once: the paid time and the end of access never move', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${settle('paid')}select pg_sleep(0.05);${settle('paid')}${settle('paid')}
    select access_until - paid_at = interval '17520 hours' from billing_one_payment_purchases where user_id='${user}';rollback;`).split('\n');
  const [first, , second, third] = lines.slice(-5, -1).map(line => line && JSON.parse(line));
  assert.equal(first.status, 'paid');
  assert.ok(first.paid_at && first.access_until);
  assert.deepEqual([second.paid_at, second.access_until, third.paid_at, third.access_until],
    [first.paid_at, first.access_until, first.paid_at, first.access_until]);
  assert.equal(lines.at(-1), 't', '730 days are 17,520 hours from the payment');
  assert.equal(Date.parse(first.access_until) - Date.parse(first.paid_at), 730 * 86_400_000);
});

test('a confirmation for a different payment or session is refused, not merged', { skip }, () => {
  denied(`${account}${opened()}${settle('paid')}${settle('paid', user, 'pi_another')}`, /one-payment identity changed/);
  denied(`${account}${opened()}select settle_billing_one_payment(${attempt()},'cs_another','pi_91','ch_91','paid');`, /one-payment session changed/);
  denied(`${account}${reserve()}select settle_billing_one_payment(${attempt()},'cs_91','pi_91','ch_91','paid');`, /one-payment session changed/);
  denied(`${account}select settle_billing_one_payment('${run}','cs_91','pi_91','ch_91','paid');`, /one-payment attempt is unknown/);
  denied(`${account}${opened()}select settle_billing_one_payment(${attempt()},'cs_91','pi_91','ch_91','granted');`, /invalid one-payment outcome/);
  denied(`${account}${opened()}select settle_billing_one_payment(${attempt()},'cs_91',null,'ch_91','paid');`, /invalid one-payment outcome/);
});

test('a refund ends the purchase and stays ended; a dispute outranks a refund', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${settle('paid')}${settle('refunded')}${settle('paid')}${settle('disputed')}${settle('refunded')}rollback;`).split('\n');
  const [paid, refunded, replayed, disputed, late] = lines.slice(-5).map(line => JSON.parse(line));
  assert.deepEqual([paid.status, paid.reversed_at], ['paid', null]);
  assert.equal(refunded.status, 'refunded');
  assert.ok(refunded.reversed_at);
  assert.equal(replayed.status, 'refunded', 'a replayed paid event must not restore a refunded purchase');
  assert.equal(disputed.status, 'disputed');
  assert.equal(late.status, 'disputed');
  for (const state of [refunded, replayed, disputed, late]) {
    assert.deepEqual([state.paid_at, state.access_until, state.reversed_at], [paid.paid_at, paid.access_until, refunded.reversed_at]);
  }
});

test('a payment already refunded when first confirmed is never recorded as paid', { skip }, () => {
  const first = JSON.parse(last(`begin;${account}${opened()}${settle('refunded')}rollback;`));
  assert.equal(first.status, 'refunded');
  assert.ok(first.paid_at && first.reversed_at);
  // It does not count as running access, so the account may buy again.
  const again = JSON.parse(last(`begin;${account}${opened()}${settle('refunded')}${reserve()}rollback;`));
  assert.equal(again.created, true);
});

test('a running purchase refuses another; an ended or reversed one does not', { skip }, () => {
  denied(`${account}${opened()}${settle('paid')}${reserve()}`, /full access is already available/);
  const ended = JSON.parse(last(`begin;${account}${opened()}${settle('paid')}
    alter table billing_one_payment_purchases disable trigger all;
    update billing_one_payment_purchases set paid_at=paid_at-interval '731 days', access_until=access_until-interval '731 days';
    ${reserve()}rollback;`));
  assert.equal(ended.created, true);
  const refunded = JSON.parse(last(`begin;${account}${opened()}${settle('paid')}${settle('refunded')}${reserve()}rollback;`));
  assert.equal(refunded.created, true);
});

test('a capped Checkout in progress refuses a one-payment purchase', { skip }, () => {
  denied(`${healthy}${account}select reserve_billing_checkout('${user}');${reserve()}`, /billing is already in progress/);
  for (const column of ['billing_stopping', 'checkout_session_pending']) {
    denied(`${account}select ensure_billing_membership('${user}');update memberships set ${column}=true where user_id='${user}';${reserve()}`, /billing is already in progress/);
  }
  denied(`${account}select ensure_billing_membership('${user}');update memberships set deleting=true where user_id='${user}';${reserve()}`, /account is being deleted/);
  // A lease that has run out no longer holds the account.
  const after = JSON.parse(last(`begin;${healthy}${account}select reserve_billing_checkout('${user}');
    update memberships set checkout_expires_at=clock_timestamp()-interval '1 second' where user_id='${user}';${reserve()}rollback;`));
  assert.equal(after.created, true);
});

test('a one-payment purchase that is open or running refuses a capped Checkout; nothing else changes that reservation', { skip }, () => {
  denied(`${healthy}${account}${reserve()}select reserve_billing_checkout('${user}');`, /a one-payment purchase is in progress/);
  denied(`${healthy}${account}${opened()}${settle('paid')}select reserve_billing_checkout('${user}');`, /a one-payment purchase is in progress/);
  // Another account is not affected, and the reservation is the one it always was.
  const capped = JSON.parse(last(`begin;${healthy}${account}${reserve()}select reserve_billing_checkout('${other}');rollback;`));
  assert.equal(capped.user_id, other);
  assert.ok(capped.checkout_attempt);
  assert.ok(Date.parse(capped.checkout_expires_at) > Date.now());
  // Closed, expired by time, or reversed: the capped Checkout is available again.
  for (const release of [
    `${reserve()}select close_billing_one_payment(${attempt()},'expired');`,
    `${reserve()}update billing_one_payment_purchases set expires_at=clock_timestamp()-interval '1 second';`,
    `${opened()}${settle('paid')}${settle('refunded')}`,
  ]) {
    const released = JSON.parse(last(`begin;${healthy}${account}${release}select reserve_billing_checkout('${user}');rollback;`));
    assert.ok(released.checkout_attempt);
  }
});

test('an attempt that will not be paid is closed; a settled purchase cannot be closed; a late confirmed payment is honored', { skip }, () => {
  const closed = JSON.parse(last(`begin;${account}${opened()}select close_billing_one_payment(${attempt()},'expired');rollback;`));
  assert.equal(closed.status, 'expired');
  const again = JSON.parse(last(`begin;${account}${opened()}select close_billing_one_payment(${attempt()},'failed');select close_billing_one_payment(${attempt()},'expired');rollback;`));
  assert.equal(again.status, 'failed', 'closing twice keeps the first outcome');
  denied(`${account}${opened()}${settle('paid')}select close_billing_one_payment(${attempt()},'expired');`, /one-payment purchase is settled/);
  denied(`${account}${opened()}select close_billing_one_payment(${attempt()},'paid');`, /invalid one-payment outcome/);
  const honored = JSON.parse(last(`begin;${account}${opened()}select close_billing_one_payment(${attempt()},'expired');${settle('paid')}rollback;`));
  assert.equal(honored.status, 'paid');
  assert.ok(honored.access_until);
  // After closing, the account can open a new attempt.
  const reopened = JSON.parse(last(`begin;${account}${reserve()}select close_billing_one_payment(${attempt()},'expired');${reserve()}rollback;`));
  assert.equal(reopened.created, true);
});

test('the customer binding is written once and the session once', { skip }, () => {
  const member = JSON.parse(last(`begin;${account}${reserve()}select link_billing_one_payment_customer('${user}',${attempt()},'cus_91');
    select link_billing_one_payment_customer('${user}',${attempt()},'cus_91');rollback;`));
  assert.equal(member.stripe_customer_id, 'cus_91');
  denied(`${account}${reserve()}select link_billing_one_payment_customer('${user}',${attempt()},'cus_91');
    select link_billing_one_payment_customer('${user}',${attempt()},'cus_other');`, /customer is already linked/);
  denied(`${account}${reserve()}select link_billing_one_payment_customer('${user}',${attempt()},'not-a-customer');`, /invalid customer/);
  denied(`${account}select ensure_billing_membership('${user}');select link_billing_one_payment_customer('${user}','${run}','cus_91');`, /one-payment attempt is not open/);
  denied(`${account}${reserve()}${reserve(other)}select link_billing_one_payment_customer('${other}',${attempt(user)},'cus_92');`, /one-payment attempt is not open/);
  denied(`${account}${opened()}select link_billing_one_payment_session('${user}',${attempt()},'cs_changed');`, /one-payment session changed/);
  denied(`${account}${reserve()}${reserve(other)}select link_billing_one_payment_session('${other}',${attempt(user)},'cs_92');`, /one-payment attempt is unknown/);
});

test('deleting the account removes its purchase records', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${settle('paid')}${reserve(other)}delete from auth.users where id='${user}';
    select count(*) from billing_one_payment_purchases where user_id='${user}';select count(*) from billing_one_payment_purchases;rollback;`).split('\n');
  assert.deepEqual(lines.slice(-2), ['0', '1']);
});

test('only the server reads the table, and only through the functions is it written', { skip }, () => {
  const privileges = last(`select concat_ws(',',
    has_table_privilege('service_role','public.billing_one_payment_purchases','select'),
    has_table_privilege('service_role','public.billing_one_payment_purchases','insert'),
    has_table_privilege('service_role','public.billing_one_payment_purchases','update'),
    has_table_privilege('service_role','public.billing_one_payment_purchases','delete'),
    has_table_privilege('anon','public.billing_one_payment_purchases','select'),
    has_table_privilege('authenticated','public.billing_one_payment_purchases','select'),
    (select relrowsecurity from pg_class where oid='public.billing_one_payment_purchases'::regclass));`);
  assert.equal(privileges, 't,f,f,f,f,f,t');
  const functions = ['reserve_billing_one_payment(uuid,text,integer,integer,text)', 'link_billing_one_payment_customer(uuid,uuid,text)',
    'link_billing_one_payment_session(uuid,uuid,text)', 'settle_billing_one_payment(uuid,text,text,text,text)',
    'close_billing_one_payment(uuid,text)', 'hold_billing_one_payment(uuid,text)', 'billing_one_payment_schema_health()'];
  for (const name of functions) {
    const access = last(`select concat_ws(',',has_function_privilege('service_role','public.${name}','execute'),
      has_function_privilege('anon','public.${name}','execute'),has_function_privilege('authenticated','public.${name}','execute'),
      has_function_privilege('public','public.${name}','execute'));`);
    assert.equal(access, 't,f,f,f', name);
  }
  const health = JSON.parse(last('select billing_one_payment_schema_health();'));
  assert.equal(health.purchases, true);
  assert.deepEqual(Object.values(health.rpcs), [true, true, true, true, true, true]);
  // The capped reservation kept its grants when its body was replaced.
  assert.equal(last(`select concat_ws(',',has_function_privilege('service_role','public.reserve_billing_checkout(uuid)','execute'),
    has_function_privilege('anon','public.reserve_billing_checkout(uuid)','execute'),
    has_function_privilege('authenticated','public.reserve_billing_checkout(uuid)','execute'));`), 't,f,f');
});

test('the table refuses a record that says paid without a payment, or reversed without a reversal', { skip }, () => {
  denied(`${account}${opened()}alter table billing_one_payment_purchases disable trigger all;
    update billing_one_payment_purchases set status='paid';`, /one_payment_settlement/);
  denied(`${account}${opened()}${settle('paid')}update billing_one_payment_purchases set status='refunded';`, /one_payment_reversal/);
  denied(`${account}${opened()}${settle('paid')}update billing_one_payment_purchases set access_until=paid_at;`, /one_payment_span/);
});

// The follow-up to the 2026-11-15 rehearsal: the alert for a payment taken and
// not confirmed, and the hold on a finished page whose payment has not settled.
test('an unconfirmed-payment alert is accepted by the alert writer and turns purchase health unhealthy until it is reviewed', { skip }, () => {
  const alert = `select record_billing_alert('one_payment_unconfirmed_cs_91','${user}','one_payment_unconfirmed','cs_91');`;
  const [first, raised, repeated, reviewed, count] = sql(`begin;${healthy}${account}
    select 'H'||billing_purchase_health()::text;${alert}select 'H'||billing_purchase_health()::text;${alert}select 'H'||billing_purchase_health()::text;
    select acknowledge_billing_alert('one_payment_unconfirmed_cs_91','${user}','cs_91','owner','payment confirmed after review');
    select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${racer}',100);
    select finish_billing_cap_monitor('${racer}',(select generation from billing_cap_monitor_health),'[]',null);
    select 'H'||billing_purchase_health()::text;select 'H'||count(*) from billing_alerts;rollback;`).split('\n').filter(line => line.startsWith('H')).map(line => line.slice(1));
  assert.equal(JSON.parse(first).healthy, true);
  assert.deepEqual(JSON.parse(raised), { healthy: false, reason: 'known_incident' });
  assert.deepEqual(JSON.parse(repeated), { healthy: false, reason: 'known_incident' });
  assert.equal(JSON.parse(reviewed).healthy, true);
  assert.equal(count, '1', 'one alert however often it is reported');
  // The earlier kinds are still accepted and an unknown one is still refused.
  for (const kind of ['finalization_failed', 'early_fraud_warning', 'managed_cap_violation']) {
    assert.equal(last(`begin;${account}select record_billing_alert('evt_kind','${user}','${kind}','obj');select count(*) from billing_alerts;rollback;`), '1');
  }
  denied(`${account}select record_billing_alert('evt_kind','${user}','something_else','obj');`, /billing_alerts_kind_check/);
});

test('that alert pauses new monthly purchases, as every alert does, and does not stop a one-payment reservation', { skip }, () => {
  const alert = `select record_billing_alert('one_payment_unconfirmed_cs_91','${user}','one_payment_unconfirmed','cs_91');`;
  denied(`${healthy}${account}${alert}select reserve_billing_checkout('${other}');`, /billing recovery is unavailable/);
  assert.equal(JSON.parse(last(`begin;${healthy}${account}${alert}${reserve(other)}rollback;`)).created, true);
});

test('the schema report names the hold and the alert kind, and the monthly schema report is unchanged', { skip }, () => {
  const health = JSON.parse(sql('select billing_one_payment_schema_health()::text;'));
  assert.equal(health.purchases, true); assert.equal(health.unconfirmed_alert, true); assert.equal(health.rpcs.hold_billing_one_payment, true);
  const monthly = JSON.parse(sql('select billing_schema_health()::text;'));
  assert.equal(monthly.managed_cap_alerts, true); assert.equal(monthly.billing_alerts, true);
  assert.deepEqual(sql(`select has_function_privilege('authenticated','public.hold_billing_one_payment(uuid,text)','execute');
    select has_function_privilege('anon','public.hold_billing_one_payment(uuid,text)','execute');
    select has_function_privilege('service_role','public.hold_billing_one_payment(uuid,text)','execute');`).split('\n'), ['f', 'f', 't']);
});

test('a finished page whose payment has not settled is held once, and only for its own session', { skip }, () => {
  const hold = (session = `cs_${user.slice(-2)}`) => `select hold_billing_one_payment(${attempt()},'${session}');`;
  const [one, two] = sql(`begin;${account}${opened()}${hold()}${hold()}rollback;`).split('\n').slice(-2).map(JSON.parse);
  assert.equal(one.status, 'open'); assert.ok(one.pending_since); assert.equal(two.pending_since, one.pending_since, 'set once');
  denied(`${account}${opened()}${hold('cs_other')}`, /one-payment session changed/);
  denied(`${account}select hold_billing_one_payment('${run}','cs_91');`, /one-payment attempt is unknown/);
  // A settled purchase is returned as it is.
  const settled = JSON.parse(last(`begin;${account}${opened()}${settle('paid')}${hold()}rollback;`));
  assert.equal(settled.status, 'paid'); assert.equal(settled.pending_since, null);
});

test('a held payment refuses a capped Checkout however old its lease; an abandoned attempt past its lease does not', { skip }, () => {
  const old = `update billing_one_payment_purchases set expires_at=clock_timestamp()-interval '30 days',consented_at=clock_timestamp()-interval '31 days' where user_id='${user}';`;
  const hold = `select hold_billing_one_payment(${attempt()},'cs_${user.slice(-2)}');`;
  denied(`${healthy}${account}${opened()}${hold}${old}select reserve_billing_checkout('${user}');`, /a one-payment purchase is in progress/);
  const row = JSON.parse(last(`begin;${healthy}${account}${opened()}${old}select reserve_billing_checkout('${user}');rollback;`));
  assert.ok(row.checkout_attempt, 'an abandoned attempt past its lease does not block');
  // Once the delayed payment fails, the hold is over.
  const after = JSON.parse(last(`begin;${healthy}${account}${opened()}${hold}${old}select close_billing_one_payment(${attempt()},'failed');
    select reserve_billing_checkout('${user}');rollback;`));
  assert.ok(after.checkout_attempt);
});

test('a capped and a one-payment reservation racing for one account: exactly one is opened', { skip }, async () => {
  sql(`${healthy}insert into auth.users(id) values ('${racer}');`);
  try {
    for (let round = 0; round < 6; round++) {
      const [capped, single] = await Promise.all([
        race(`select reserve_billing_checkout('${racer}');`),
        race(`select reserve_billing_one_payment('${racer}','${TERMS}',5900,730,'price_onepayment');`),
      ]);
      assert.equal(Number(capped.ok) + Number(single.ok), 1, `round ${round}: ${capped.err}${single.err}`);
      assert.match(capped.ok ? single.err : capped.err, capped.ok ? /billing is already in progress/ : /a one-payment purchase is in progress/);
      sql(`delete from billing_one_payment_purchases where user_id='${racer}';
        update memberships set checkout_attempt=null,checkout_expires_at=null where user_id='${racer}';`);
    }
  } finally {
    sql(`delete from auth.users where id='${racer}';delete from billing_cap_worker_health;delete from billing_cap_monitor_health;`);
  }
});
