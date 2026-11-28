// The renewing plans at the database: their own record, written only through
// their own functions, and kept apart from the capped machinery and from the
// one-payment purchase.
// These tests create their own empty local database; no shared Supabase state.
//
//   createdb -h 127.0.0.1 firstpass_renewing_test
//   FIRSTPASS_RENEWING_TEST_DATABASE_URL=postgresql://127.0.0.1/firstpass_renewing_test \
//     node --test test/database/renewing.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync, spawn } from 'node:child_process';

const url = process.env.FIRSTPASS_RENEWING_TEST_DATABASE_URL, skip = !url && 'local renewing database not configured';
if (url) { const u = new URL(url); assert.equal(u.hostname, '127.0.0.1'); assert.equal(u.pathname, '/firstpass_renewing_test'); }
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
const query = input => spawnSync(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
function sql(input) { const r = query(input); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
const last = input => sql(input).split('\n').at(-1);
function race(input) { return new Promise(resolve => { const p = spawn(psql, [url, '-XqAt', '-v', 'ON_ERROR_STOP=1']); let out = '', err = '';
  p.stdout.on('data', x => out += x); p.stderr.on('data', x => err += x); p.on('exit', code => resolve({ ok: code === 0, out: out.trim(), err })); p.stdin.end(input); }); }
function denied(body, pattern) { const r = query(`begin;${body}rollback;`); assert.notEqual(r.status, 0, 'the statement was allowed'); assert.match(r.stderr, pattern); }

const user = '00000000-0000-4000-8000-000000000081', other = '00000000-0000-4000-8000-000000000082';
const racer = '00000000-0000-4000-8000-000000000083', run = '00000000-0000-4000-8000-000000000084';
const TERMS = 'firstpass-renewing-step1-v2', ONE_TERMS = 'firstpass-one-payment-step1-v1';
const PLAN = { monthly: [900, 'price_renewmonthly'], annual: [9900, 'price_renewannual'] };
const account = `insert into auth.users(id) values ('${user}'), ('${other}');`;
const reserve = (who = user, plan = 'monthly') => `select reserve_billing_renewing('${who}','${plan}','${TERMS}',${PLAN[plan][0]},'${PLAN[plan][1]}');`;
const attempt = (who = user) => `(select attempt from billing_renewing_subscriptions where user_id='${who}' order by created_at desc limit 1)`;
const tag = who => who.slice(-2);
const opened = (who = user, plan = 'monthly') => `${reserve(who, plan)}select link_billing_renewing_customer('${who}',${attempt(who)},'cus_${tag(who)}');
  select link_billing_renewing_session('${who}',${attempt(who)},'cs_${tag(who)}');`;
const activate = (who = user, sub = `sub_${tag(who)}`) => `select activate_billing_renewing(${attempt(who)},'cs_${tag(who)}','${sub}');`;
const ts = value => value === null ? 'null' : `'${value}'::timestamptz`;
const sync = ({ who = user, sub = `sub_${tag(who)}`, status = 'active', end = '2027-01-01T00:00:00Z', endsAt = null, ended = false } = {}) =>
  `select sync_billing_renewing(${attempt(who)},'${sub}','${status}',${ts(end)},${ts(endsAt)},${ended});`;
const active = (who = user, plan = 'monthly') => `${opened(who, plan)}${activate(who)}${sync({ who })}`;
const onePayment = (who = user) => `select reserve_billing_one_payment('${who}','${ONE_TERMS}',5900,730,'price_onepayment');`;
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

test('a whole plan, from Checkout to its end, never creates a cap job or an alert and never writes a managed checkout column', { skip }, () => {
  const lines = sql(`begin;${account}${active()}${sync({ end: '2027-02-01T00:00:00Z' })}${sync({ endsAt: '2027-02-01T00:00:00Z' })}
    ${sync({ status: 'canceled', endsAt: '2027-02-01T00:00:00Z', ended: true })}
    select count(*) from billing_cap_jobs;select count(*) from billing_alerts;select count(*) from billing_managed_mandates;
    select state from memberships where user_id='${user}';${untouched}rollback;`).split('\n');
  assert.deepEqual(lines.slice(-5, -2), ['0', '0', '0']);
  assert.deepEqual(JSON.parse(lines.at(-2)), { cycles: [], grants: [], invoices: [] }, 'and no function here grants access: the ledger is as it was created');
  assert.equal(lines.at(-1), 't');
});

test('the purchase-health gate reads nothing of a renewing plan: healthy before, identical after', { skip }, () => {
  const [beforeHealth, afterHealth] = sql(`begin;${healthy}${account}
    create temporary table seen as select billing_purchase_health() as health;
    ${active()}${sync({ status: 'past_due' })}${sync({ status: 'canceled', ended: true })}
    select (select health from seen)::text;select billing_purchase_health()::text;rollback;`).split('\n').slice(-2);
  assert.equal(JSON.parse(beforeHealth).healthy, true);
  // Only the clock reading may differ between the two reports.
  const stable = text => { const value = JSON.parse(text); delete value.checkedAt; delete value.evaluatedAt; return value; };
  assert.deepEqual(stable(afterHealth), stable(beforeHealth));
});

test('a closed purchase-health gate stops the capped Checkout and does not stop a renewing plan', { skip }, () => {
  // No worker or monitor heartbeat: the gate is closed for capped purchases.
  denied(`${account}select reserve_billing_checkout('${user}');`, /billing recovery is unavailable/);
  const created = JSON.parse(last(`begin;${account}${reserve()}rollback;`));
  assert.equal(created.created, true);
  assert.equal(created.purchase.status, 'open');
  // And an open renewing attempt does not change which error the capped path gives.
  denied(`${account}${reserve()}select reserve_billing_checkout('${user}');`, /billing recovery is unavailable/);
});

test('the reservation records exactly what was agreed, for either plan, and leases an hour', { skip }, () => {
  for (const plan of ['monthly', 'annual']) {
    const result = JSON.parse(last(`begin;${account}${reserve(user, plan)}rollback;`));
    const p = result.purchase;
    assert.deepEqual([p.user_id, p.status, p.plan, p.terms_version, p.amount_cents, p.price_id], [user, 'open', plan, TERMS, ...PLAN[plan]]);
    assert.deepEqual([p.session_id, p.subscription_id, p.started_at, p.provider_status, p.current_period_end, p.ends_at, p.ended_at, p.pending_since],
      [null, null, null, null, null, null, null, null]);
    const lease = Date.parse(p.expires_at) - Date.parse(p.consented_at);
    assert.ok(lease > 3_590_000 && lease < 3_610_000, `lease was ${lease} ms`);
    assert.equal(result.membership.user_id, user);
  }
  for (const plan of [`'weekly'`, `'Monthly'`, `''`, 'null']) {
    denied(`${account}select reserve_billing_renewing('${user}',${plan},'${TERMS}',900,'price_renewmonthly');`, /invalid renewing plan/);
  }
  denied(`${account}select reserve_billing_renewing('${user}','monthly','${TERMS}',0,'price_renewmonthly');`, /amount_cents/);
  denied(`${account}select reserve_billing_renewing('${user}','monthly','${TERMS}',900,'prod_notaprice');`, /price_id/);
});

test('annual price is bound to consent across the cutover and existing attempts keep their price', { skip }, () => {
  const prior = 'firstpass-renewing-step1-v1';
  const annual = (version, amount, priceId) =>
    `select reserve_billing_renewing('${user}','annual','${version}',${amount},'${priceId}');`;
  const legacy = annual(prior, 8900, 'price_legacyannual');
  const current = annual(TERMS, 9900, 'price_renewannual');
  const priorRow = JSON.parse(last(`begin;${account}${legacy}${current}rollback;`));
  assert.equal(priorRow.created, false);
  assert.deepEqual([priorRow.purchase.terms_version, priorRow.purchase.amount_cents, priorRow.purchase.price_id],
    [prior, 8900, 'price_legacyannual']);
  for (const [version, amount] of [[prior, 9900], [TERMS, 8900], ['unknown', 9900]]) {
    denied(`${account}${annual(version, amount, 'price_annual')}`, /billing_renewing_plan_amount_cents_for_terms/);
  }
});

test('one attempt at a time: a second reservation returns the first, whichever plan it names', { skip }, () => {
  const lines = sql(`begin;${account}${reserve()}${reserve(user, 'annual')}select count(*) from billing_renewing_subscriptions;rollback;`).split('\n');
  const first = JSON.parse(lines.at(-3)), second = JSON.parse(lines.at(-2));
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.deepEqual([second.purchase.attempt, second.purchase.plan], [first.purchase.attempt, 'monthly']);
  assert.equal(lines.at(-1), '1');
  denied(`${account}${reserve()}insert into billing_renewing_subscriptions(user_id,plan,terms_version,amount_cents,price_id,expires_at)
    values('${user}','monthly','${TERMS}',900,'price_renewmonthly',clock_timestamp());`, /billing_renewing_one_current/);
});

test('a redelivered confirmation activates once: the subscription and its start never move', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${activate()}select pg_sleep(0.05);${activate()}${activate()}rollback;`).split('\n');
  const [first, , second, third] = lines.slice(-4).map(line => line && JSON.parse(line));
  assert.deepEqual([first.status, first.subscription_id, first.session_id], ['active', 'sub_81', 'cs_81']);
  assert.ok(first.started_at);
  assert.deepEqual([second.started_at, second.updated_at, third.started_at], [first.started_at, first.updated_at, first.started_at]);
  // Nothing about access is recorded at activation: that comes from Stripe's report of the subscription.
  assert.deepEqual([first.provider_status, first.current_period_end, first.ends_at, first.ended_at], [null, null, null, null]);
});

test('a confirmation for a different subscription or session is refused, not merged', { skip }, () => {
  denied(`${account}${opened()}${activate()}${activate(user, 'sub_another')}`, /renewing identity changed/);
  denied(`${account}${opened()}select activate_billing_renewing(${attempt()},'cs_another','sub_81');`, /renewing session changed/);
  denied(`${account}${reserve()}select activate_billing_renewing(${attempt()},'cs_81','sub_81');`, /renewing session changed/);
  denied(`${account}select activate_billing_renewing('${run}','cs_81','sub_81');`, /renewing attempt is unknown/);
  denied(`${account}${opened()}select activate_billing_renewing(${attempt()},'cs_81','pi_81');`, /invalid renewing subscription/);
  denied(`${account}${opened()}select activate_billing_renewing(${attempt()},'cs_81',null);`, /invalid renewing subscription/);
  // One subscription belongs to one plan.
  denied(`${account}${opened()}${activate()}${opened(other)}${activate(other, 'sub_81')}`, /subscription_id/);
});

test('Stripe\'s report is recorded as given; the period end never moves back; a cancellation can be set and withdrawn', { skip }, () => {
  const lines = sql(`begin;${account}${opened()}${activate()}${sync({ end: '2027-01-01T00:00:00Z' })}${sync({ end: '2026-12-01T00:00:00Z', status: 'past_due' })}
    ${sync({ end: '2027-02-01T00:00:00Z', endsAt: '2027-02-01T00:00:00Z' })}${sync({ end: '2027-02-01T00:00:00Z' })}rollback;`).split('\n');
  const [first, late, cancelled, resumed] = lines.slice(-4).map(line => JSON.parse(line));
  const at = value => value && new Date(value).toISOString();
  assert.deepEqual([first.status, first.provider_status, at(first.current_period_end), first.ends_at, first.ended_at], ['active', 'active', '2027-01-01T00:00:00.000Z', null, null]);
  assert.deepEqual([late.status, late.provider_status, at(late.current_period_end)], ['active', 'past_due', '2027-01-01T00:00:00.000Z']);
  assert.deepEqual([cancelled.status, at(cancelled.current_period_end), at(cancelled.ends_at), cancelled.ended_at], ['active', '2027-02-01T00:00:00.000Z', '2027-02-01T00:00:00.000Z', null]);
  assert.deepEqual([resumed.status, resumed.ends_at], ['active', null]);
  assert.equal(first.started_at, resumed.started_at);
});

test('over is terminal: an ended plan is returned as it is and a late report cannot reopen it', { skip }, () => {
  const lines = sql(`begin;${account}${active()}${sync({ status: 'canceled', endsAt: '2026-12-15T00:00:00Z', ended: true })}select pg_sleep(0.05);
    ${sync({ status: 'active', end: '2028-01-01T00:00:00Z' })}${sync({ status: 'canceled', endsAt: '2029-01-01T00:00:00Z', ended: true })}rollback;`).split('\n');
  const [ended, , reopened, again] = lines.slice(-4).map(line => line && JSON.parse(line));
  assert.deepEqual([ended.status, ended.provider_status], ['ended', 'canceled']);
  assert.ok(ended.ended_at && ended.ends_at);
  assert.deepEqual(reopened, ended); assert.deepEqual(again, ended);
  // A plan that ends without ever having been cancelled keeps no cancellation time it was not given.
  const abrupt = JSON.parse(last(`begin;${account}${active()}${sync({ status: 'unpaid', ended: true })}rollback;`));
  assert.deepEqual([abrupt.status, abrupt.ends_at], ['ended', null]); assert.ok(abrupt.ended_at);
});

test('a report for another subscription, for an attempt that never became one, or in words Stripe does not use is refused', { skip }, () => {
  denied(`${account}${opened()}${activate()}${sync({ sub: 'sub_another' })}`, /renewing identity changed/);
  denied(`${account}${opened()}${sync()}`, /renewing identity changed/);
  denied(`${account}${sync()}`, /invalid renewing report|renewing attempt is unknown/);
  denied(`${account}select sync_billing_renewing('${run}','sub_81','active',null,null,false);`, /renewing attempt is unknown/);
  denied(`${account}${opened()}${activate()}${sync({ status: 'paid' })}`, /provider_status/);
  denied(`${account}${opened()}${activate()}select sync_billing_renewing(${attempt()},'sub_81',null,null,null,false);`, /invalid renewing report/);
  denied(`${account}${opened()}${activate()}select sync_billing_renewing(${attempt()},'sub_81','active',null,null,null);`, /invalid renewing report/);
});

test('a plan that is active refuses every other purchase; one that has ended refuses none', { skip }, () => {
  denied(`${account}${active()}${reserve()}`, /a renewing plan is already active/);
  denied(`${account}${active()}${reserve(user, 'annual')}`, /a renewing plan is already active/);
  denied(`${account}${active()}${onePayment()}`, /a renewing plan is in progress/);
  denied(`${healthy}${account}${active()}select reserve_billing_checkout('${user}');`, /a renewing plan is in progress/);
  // A cancelled plan that has not stopped yet is still the account's plan.
  denied(`${account}${active()}${sync({ endsAt: '2027-01-01T00:00:00Z' })}${reserve()}`, /a renewing plan is already active/);
  // Another account is not affected, and the capped reservation is the one it always was.
  const capped = JSON.parse(last(`begin;${healthy}${account}${active()}select reserve_billing_checkout('${other}');rollback;`));
  assert.equal(capped.user_id, other); assert.ok(capped.checkout_attempt);
  const over = `${active()}${sync({ status: 'canceled', ended: true })}`;
  assert.equal(JSON.parse(last(`begin;${account}${over}${reserve(user, 'annual')}rollback;`)).created, true);
  assert.equal(JSON.parse(last(`begin;${account}${over}${onePayment()}rollback;`)).created, true);
  assert.ok(JSON.parse(last(`begin;${healthy}${account}${over}select reserve_billing_checkout('${user}');rollback;`)).checkout_attempt);
  // A later plan is a new record with its own Checkout Session and subscription.
  const later = `${reserve(user, 'annual')}select link_billing_renewing_session('${user}',${attempt()},'cs_81_later');
    select activate_billing_renewing(${attempt()},'cs_81_later','sub_81_later');${sync({ sub: 'sub_81_later' })}`;
  const history = last(`begin;${account}${over}select pg_sleep(0.01);${later}select string_agg(status||':'||plan,',' order by created_at) from billing_renewing_subscriptions;rollback;`);
  assert.equal(history, 'ended:monthly,active:annual', 'the earlier plan is kept as a record');
});

test('an open attempt refuses a capped or a one-payment purchase while its lease runs, and not after', { skip }, () => {
  denied(`${healthy}${account}${reserve()}select reserve_billing_checkout('${user}');`, /a renewing plan is in progress/);
  denied(`${account}${reserve()}${onePayment()}`, /a renewing plan is in progress/);
  for (const release of [
    `${reserve()}select close_billing_renewing(${attempt()},'expired');`,
    `${reserve()}update billing_renewing_subscriptions set expires_at=clock_timestamp()-interval '1 second';`,
  ]) {
    assert.ok(JSON.parse(last(`begin;${healthy}${account}${release}select reserve_billing_checkout('${user}');rollback;`)).checkout_attempt);
    assert.equal(JSON.parse(last(`begin;${account}${release}${onePayment()}rollback;`)).created, true);
  }
});

test('a capped Checkout or a one-payment purchase in progress refuses a renewing plan', { skip }, () => {
  denied(`${healthy}${account}select reserve_billing_checkout('${user}');${reserve()}`, /billing is already in progress/);
  for (const column of ['billing_stopping', 'checkout_session_pending']) {
    denied(`${account}select ensure_billing_membership('${user}');update memberships set ${column}=true where user_id='${user}';${reserve()}`, /billing is already in progress/);
  }
  denied(`${account}select ensure_billing_membership('${user}');update memberships set deleting=true where user_id='${user}';${reserve()}`, /account is being deleted/);
  denied(`${account}${onePayment()}${reserve()}`, /a one-payment purchase is in progress/);
  const paid = `${onePayment()}select link_billing_one_payment_session('${user}',(select attempt from billing_one_payment_purchases where user_id='${user}'),'cs_one');
    select settle_billing_one_payment((select attempt from billing_one_payment_purchases where user_id='${user}'),'cs_one','pi_one','ch_one','paid');`;
  denied(`${account}${paid}${reserve()}`, /a one-payment purchase is in progress/);
  // A capped lease that has run out, a one-payment attempt past its lease, and a refunded one-payment purchase no longer hold the account.
  for (const release of [
    `${healthy}select reserve_billing_checkout('${user}');update memberships set checkout_expires_at=clock_timestamp()-interval '1 second' where user_id='${user}';`,
    `${onePayment()}update billing_one_payment_purchases set expires_at=clock_timestamp()-interval '1 second';`,
    `${paid}select settle_billing_one_payment((select attempt from billing_one_payment_purchases where user_id='${user}'),'cs_one','pi_one','ch_one','refunded');`,
  ]) assert.equal(JSON.parse(last(`begin;${account}${release}${reserve()}rollback;`)).created, true, release);
});

test('an attempt that will not be paid is closed; an activated plan cannot be closed; a Checkout that completed late is honored', { skip }, () => {
  const closed = JSON.parse(last(`begin;${account}${opened()}select close_billing_renewing(${attempt()},'expired');rollback;`));
  assert.equal(closed.status, 'expired');
  const again = JSON.parse(last(`begin;${account}${opened()}select close_billing_renewing(${attempt()},'failed');select close_billing_renewing(${attempt()},'expired');rollback;`));
  assert.equal(again.status, 'failed', 'closing twice keeps the first outcome');
  denied(`${account}${opened()}${activate()}select close_billing_renewing(${attempt()},'expired');`, /renewing plan is activated/);
  denied(`${account}${active()}${sync({ status: 'canceled', ended: true })}select close_billing_renewing(${attempt()},'failed');`, /renewing plan is activated/);
  denied(`${account}${opened()}select close_billing_renewing(${attempt()},'ended');`, /invalid renewing outcome/);
  denied(`${account}select close_billing_renewing('${run}','expired');`, /renewing attempt is unknown/);
  const honored = JSON.parse(last(`begin;${account}${opened()}select close_billing_renewing(${attempt()},'expired');${activate()}rollback;`));
  assert.deepEqual([honored.status, honored.subscription_id], ['active', 'sub_81']);
  // After closing, the account can open a new attempt.
  const reopened = JSON.parse(last(`begin;${account}${reserve()}select close_billing_renewing(${attempt()},'expired');${reserve(user, 'annual')}rollback;`));
  assert.deepEqual([reopened.created, reopened.purchase.plan], [true, 'annual']);
});

test('the customer binding is written once and the session once', { skip }, () => {
  const member = JSON.parse(last(`begin;${account}${reserve()}select link_billing_renewing_customer('${user}',${attempt()},'cus_81');
    select link_billing_renewing_customer('${user}',${attempt()},'cus_81');rollback;`));
  assert.equal(member.stripe_customer_id, 'cus_81');
  denied(`${account}${reserve()}select link_billing_renewing_customer('${user}',${attempt()},'cus_81');
    select link_billing_renewing_customer('${user}',${attempt()},'cus_other');`, /customer is already linked/);
  denied(`${account}${reserve()}select link_billing_renewing_customer('${user}',${attempt()},'not-a-customer');`, /invalid customer/);
  denied(`${account}select ensure_billing_membership('${user}');select link_billing_renewing_customer('${user}','${run}','cus_81');`, /renewing attempt is not open/);
  denied(`${account}${reserve()}${reserve(other)}select link_billing_renewing_customer('${other}',${attempt(user)},'cus_82');`, /renewing attempt is not open/);
  denied(`${account}${opened()}select link_billing_renewing_session('${user}',${attempt()},'cs_changed');`, /renewing session changed/);
  denied(`${account}${reserve()}${reserve(other)}select link_billing_renewing_session('${other}',${attempt(user)},'cs_82');`, /renewing attempt is unknown/);
  denied(`${account}${reserve()}select close_billing_renewing(${attempt()},'expired');select link_billing_renewing_session('${user}',${attempt()},'cs_81');`, /renewing attempt is not open/);
  // An account that already has a Stripe customer keeps it.
  const kept = JSON.parse(last(`begin;${account}select ensure_billing_membership('${user}');update memberships set stripe_customer_id='cus_81' where user_id='${user}';
    ${reserve()}select link_billing_renewing_customer('${user}',${attempt()},'cus_81');rollback;`));
  assert.equal(kept.stripe_customer_id, 'cus_81');
});

test('a finished page whose first payment has not settled is held once, and only for its own session', { skip }, () => {
  const hold = (session = `cs_${tag(user)}`) => `select hold_billing_renewing(${attempt()},'${session}');`;
  const [one, two] = sql(`begin;${account}${opened()}${hold()}${hold()}rollback;`).split('\n').slice(-2).map(JSON.parse);
  assert.equal(one.status, 'open'); assert.ok(one.pending_since); assert.equal(two.pending_since, one.pending_since, 'set once');
  denied(`${account}${opened()}${hold('cs_other')}`, /renewing session changed/);
  denied(`${account}${reserve()}${hold()}`, /renewing session changed/);
  denied(`${account}select hold_billing_renewing('${run}','cs_81');`, /renewing attempt is unknown/);
  // An activated plan is returned as it is.
  const settled = JSON.parse(last(`begin;${account}${opened()}${activate()}${hold()}rollback;`));
  assert.equal(settled.status, 'active'); assert.equal(settled.pending_since, null);
});

test('a held payment refuses the other purchases however old its lease; an abandoned attempt past its lease does not', { skip }, () => {
  const old = `update billing_renewing_subscriptions set expires_at=clock_timestamp()-interval '30 days',consented_at=clock_timestamp()-interval '31 days' where user_id='${user}';`;
  const hold = `select hold_billing_renewing(${attempt()},'cs_${tag(user)}');`;
  denied(`${healthy}${account}${opened()}${hold}${old}select reserve_billing_checkout('${user}');`, /a renewing plan is in progress/);
  denied(`${account}${opened()}${hold}${old}${onePayment()}`, /a renewing plan is in progress/);
  const row = JSON.parse(last(`begin;${healthy}${account}${opened()}${old}select reserve_billing_checkout('${user}');rollback;`));
  assert.ok(row.checkout_attempt, 'an abandoned attempt past its lease does not block');
  // Once the delayed payment fails, the hold is over.
  const after = JSON.parse(last(`begin;${healthy}${account}${opened()}${hold}${old}select close_billing_renewing(${attempt()},'failed');
    select reserve_billing_checkout('${user}');rollback;`));
  assert.ok(after.checkout_attempt);
});

test('deleting the account removes its plan records', { skip }, () => {
  const lines = sql(`begin;${account}${active()}${reserve(other)}delete from auth.users where id='${user}';
    select count(*) from billing_renewing_subscriptions where user_id='${user}';select count(*) from billing_renewing_subscriptions;rollback;`).split('\n');
  assert.deepEqual(lines.slice(-2), ['0', '1']);
});

test('only the server reads the table, and only through the functions is it written', { skip }, () => {
  const privileges = last(`select concat_ws(',',
    has_table_privilege('service_role','public.billing_renewing_subscriptions','select'),
    has_table_privilege('service_role','public.billing_renewing_subscriptions','insert'),
    has_table_privilege('service_role','public.billing_renewing_subscriptions','update'),
    has_table_privilege('service_role','public.billing_renewing_subscriptions','delete'),
    has_table_privilege('anon','public.billing_renewing_subscriptions','select'),
    has_table_privilege('authenticated','public.billing_renewing_subscriptions','select'),
    (select relrowsecurity from pg_class where oid='public.billing_renewing_subscriptions'::regclass));`);
  assert.equal(privileges, 't,f,f,f,f,f,t');
  const functions = ['reserve_billing_renewing(uuid,text,text,integer,text)', 'link_billing_renewing_customer(uuid,uuid,text)',
    'link_billing_renewing_session(uuid,uuid,text)', 'hold_billing_renewing(uuid,text)', 'activate_billing_renewing(uuid,text,text)',
    'sync_billing_renewing(uuid,text,text,timestamptz,timestamptz,boolean)', 'close_billing_renewing(uuid,text)', 'billing_renewing_schema_health()'];
  for (const name of functions) {
    const access = last(`select concat_ws(',',has_function_privilege('service_role','public.${name}','execute'),
      has_function_privilege('anon','public.${name}','execute'),has_function_privilege('authenticated','public.${name}','execute'),
      has_function_privilege('public','public.${name}','execute'));`);
    assert.equal(access, 't,f,f,f', name);
  }
  // The two earlier reservations kept their grants when their bodies were replaced.
  for (const name of ['reserve_billing_checkout(uuid)', 'reserve_billing_one_payment(uuid,text,integer,integer,text)']) {
    assert.equal(last(`select concat_ws(',',has_function_privilege('service_role','public.${name}','execute'),
      has_function_privilege('anon','public.${name}','execute'),has_function_privilege('authenticated','public.${name}','execute'));`), 't,f,f', name);
  }
});

test('the schema report names every function and the alert kind, and the two earlier reports are unchanged', { skip }, () => {
  const health = JSON.parse(sql('select billing_renewing_schema_health()::text;'));
  assert.equal(health.subscriptions, true); assert.equal(health.unconfirmed_alert, true);
  assert.deepEqual(Object.keys(health.rpcs).sort(), ['activate_billing_renewing', 'close_billing_renewing', 'hold_billing_renewing',
    'link_billing_renewing_customer', 'link_billing_renewing_session', 'reserve_billing_renewing', 'sync_billing_renewing']);
  assert.ok(Object.values(health.rpcs).every(value => value === true));
  const single = JSON.parse(sql('select billing_one_payment_schema_health()::text;'));
  assert.equal(single.purchases, true); assert.equal(single.unconfirmed_alert, true); assert.ok(Object.values(single.rpcs).every(value => value === true));
  const monthly = JSON.parse(sql('select billing_schema_health()::text;'));
  assert.equal(monthly.managed_cap_alerts, true); assert.equal(monthly.billing_alerts, true);
});

test('the table refuses a record that says active without a subscription, or ended without an end', { skip }, () => {
  denied(`${account}${opened()}update billing_renewing_subscriptions set status='active';`, /renewing_activation/);
  denied(`${account}${opened()}update billing_renewing_subscriptions set subscription_id='sub_81',started_at=clock_timestamp();`, /renewing_activation/);
  denied(`${account}${opened()}${activate()}update billing_renewing_subscriptions set status='ended';`, /renewing_end/);
  denied(`${account}${opened()}${activate()}update billing_renewing_subscriptions set ended_at=clock_timestamp();`, /renewing_end/);
  denied(`${account}${opened()}update billing_renewing_subscriptions set plan='weekly';`, /plan/);
  denied(`${account}${opened()}update billing_renewing_subscriptions set status='paid';`, /status/);
});

test('an unconfirmed first payment is an alert of its own kind, and turns purchase health unhealthy until it is reviewed', { skip }, () => {
  const alert = `select record_billing_alert('renewing_unconfirmed_cs_81','${user}','renewing_unconfirmed','cs_81');`;
  const [first, raised, repeated, reviewed, count] = sql(`begin;${healthy}${account}
    select 'H'||billing_purchase_health()::text;${alert}select 'H'||billing_purchase_health()::text;${alert}select 'H'||billing_purchase_health()::text;
    select acknowledge_billing_alert('renewing_unconfirmed_cs_81','${user}','cs_81','owner','payment confirmed after review');
    select record_billing_cap_worker_run('${run}',true,0);select begin_billing_cap_monitor('${racer}',100);
    select finish_billing_cap_monitor('${racer}',(select generation from billing_cap_monitor_health),'[]',null);
    select 'H'||billing_purchase_health()::text;select 'H'||count(*) from billing_alerts;rollback;`).split('\n').filter(line => line.startsWith('H')).map(line => line.slice(1));
  assert.equal(JSON.parse(first).healthy, true);
  assert.deepEqual(JSON.parse(raised), { healthy: false, reason: 'known_incident' });
  assert.deepEqual(JSON.parse(repeated), { healthy: false, reason: 'known_incident' });
  assert.equal(JSON.parse(reviewed).healthy, true);
  assert.equal(count, '1', 'one alert however often it is reported');
  // The earlier kinds are still accepted and an unknown one is still refused.
  for (const kind of ['finalization_failed', 'early_fraud_warning', 'managed_cap_violation', 'one_payment_unconfirmed']) {
    assert.equal(last(`begin;${account}select record_billing_alert('evt_kind','${user}','${kind}','obj');select count(*) from billing_alerts;rollback;`), '1');
  }
  denied(`${account}select record_billing_alert('evt_kind','${user}','something_else','obj');`, /billing_alerts_kind_check/);
  // It pauses new monthly-capped purchases, as every alert does, and does not stop a renewing reservation.
  denied(`${healthy}${account}${alert}select reserve_billing_checkout('${other}');`, /billing recovery is unavailable/);
  assert.equal(JSON.parse(last(`begin;${healthy}${account}${alert}${reserve(other)}rollback;`)).created, true);
});

test('a renewing reservation racing a capped or a one-payment one for the same account: exactly one is opened', { skip }, async () => {
  sql(`${healthy}insert into auth.users(id) values ('${racer}');`);
  const rivals = [
    [`select reserve_billing_checkout('${racer}');`, /billing is already in progress/],
    [`select reserve_billing_one_payment('${racer}','${ONE_TERMS}',5900,730,'price_onepayment');`, /a one-payment purchase is in progress/],
  ];
  try {
    for (const [rival, refusedBy] of rivals) {
      for (let round = 0; round < 6; round++) {
        const [earlier, renewing] = await Promise.all([race(rival), race(reserve(racer))]);
        assert.equal(Number(earlier.ok) + Number(renewing.ok), 1, `round ${round}: ${earlier.err}${renewing.err}`);
        assert.match(earlier.ok ? renewing.err : earlier.err, earlier.ok ? refusedBy : /a renewing plan is in progress/);
        sql(`delete from billing_renewing_subscriptions where user_id='${racer}';delete from billing_one_payment_purchases where user_id='${racer}';
          update memberships set checkout_attempt=null,checkout_expires_at=null where user_id='${racer}';`);
      }
    }
  } finally {
    sql(`delete from auth.users where id='${racer}';delete from billing_cap_worker_health;delete from billing_cap_monitor_health;`);
  }
});
