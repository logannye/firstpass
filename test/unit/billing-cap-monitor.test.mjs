import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCapMonitor } from '../../lib/billing/cap-monitor.ts';
import { loadTypeScript } from '../load-typescript.mjs';
import { fixture, config as baseConfig } from './billing-events-fixtures.mjs';
import { USER, CYCLE, ATTEMPT, T, iso } from './billing-fixtures.mjs';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
const config = { ...baseConfig, integration: 'managed_payments' }, clone = structuredClone;
function setup() {
  const f = fixture(), end = new Date(T); end.setUTCMonth(end.getUTCMonth() + 4);
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T) });
  f.job = { checkout_attempt: ATTEMPT, user_id: USER, customer_id: 'cus_fixture', cycle_id: CYCLE, payments: 4,
    consent_version: 'firstpass-managed-step1-v1', consented_at: iso(T), session_id: 'cs_monitor', subscription_id: 'sub_fixture',
    cancel_at: end.toISOString(), status: 'verified', monitor_revision: 1 };
  f.price.tax_behavior = 'inclusive';
  Object.assign(f.subscription, { created: T / 1000, billing_cycle_anchor: T / 1000, billing_mode: { type: 'flexible' },
    collection_method: 'charge_automatically', currency: 'usd', managed_payments: { enabled: true }, cancel_at: Date.parse(f.job.cancel_at) / 1000,
    trial_start: null, trial_end: null, schedule: null, discounts: [],
    metadata: { firstpass_plan: 'firstpass-step1-v1', firstpass_integration: 'managed_payments', user_id: USER, cycle_id: CYCLE,
      checkout_attempt: ATTEMPT, payments_left: '4', mandate_version: f.job.consent_version },
    items: { has_more: false, data: [{ quantity: 1, price: clone(f.price), current_period_start: T / 1000, current_period_end: T / 1000 + 30 * 86400 }] } });
  f.session = { id: 'cs_monitor', livemode: false, mode: 'subscription', managed_payments: { enabled: true },
    status: 'open', subscription: null, customer: 'cus_fixture', client_reference_id: USER, metadata: clone(f.subscription.metadata) };
  f.sessions.push(f.session);
  f.stripe.checkout.sessions.retrieve = async () => clone(f.session);
  const rpc = f.db.rpc.bind(f.db);
  f.db.rpc = async (name, args) => {
    if (name === 'begin_billing_cap_monitor') return { data: f.busy ? { busy: true } : { generation: 1, jobs: [clone(f.job)] } };
    if (name === 'finish_billing_cap_monitor') {
      f.finished = clone(args);
      return { data: { healthy: !args.p_error && args.p_results.every(r => r.issue === null), coverage_complete: !f.newJob,
        paused: !!args.p_error || !!f.newJob || args.p_results.some(r => r.issue !== null) } };
    }
    return rpc(name, args);
  };
  return f;
}
test('monitor freshly inspects the owned cap without any provider or entitlement mutation', async () => {
  const f = setup(), before = clone(f.row.state);
  const report = await runCapMonitor(f.db, f.stripe, config);
  assert.equal(report.passed, true); assert.deepEqual(f.row.state, before);
  assert.equal(f.finished.p_results[0].issue, null);
  assert.equal(f.calls.some(c => /\.(create|update|cancel|expire)$/.test(c.method)), false);
});
test('removed cap, foreign identity, unresolved cap, and provider failure are persisted as unhealthy outcomes', async () => {
  for (const kind of ['cap', 'identity', 'pending', 'provider']) {
    const f = setup();
    if (kind === 'cap') f.subscription.cancel_at = null;
    if (kind === 'identity') f.subscription.metadata.user_id = 'foreign';
    if (kind === 'pending') f.job.cancel_at = null;
    if (kind === 'provider') f.stripe.subscriptions.retrieve = async () => { throw Error('offline'); };
    assert.equal((await runCapMonitor(f.db, f.stripe, config)).passed, false, kind);
    assert.notEqual(f.finished.p_results[0].issue, null);
  }
});
test('unbound Checkout is freshly discovered and inspected; an unknown create outcome cannot be healthy', async () => {
  const f = setup(); f.job.subscription_id = null; f.job.cancel_at = null;
  assert.equal((await runCapMonitor(f.db, f.stripe, config)).passed, true);
  f.job.session_id = null; f.sessions.length = 0;
  assert.equal((await runCapMonitor(f.db, f.stripe, config)).passed, false);
  assert.equal(f.finished.p_results[0].issue, 'unknown_session');
});
test('concurrent monitor is skipped, and database coverage overrides a clean bounded scan', async () => {
  const f = setup(); f.busy = true; assert.equal((await runCapMonitor(f.db, f.stripe, config)).busy, true); assert.equal(f.finished, undefined);
  const g = setup(); g.newJob = true; const report = await runCapMonitor(g.db, g.stripe, config);
  assert.equal(report.passed, false); assert.equal(report.coverageComplete, false);
});
test('an exhausted invocation deadline skips provider work and persists incomplete coverage', async () => {
  const f = setup(); let providerReads = 0;
  f.stripe.subscriptions.retrieve = async () => { providerReads++; return clone(f.subscription); };
  const report = await runCapMonitor(f.db, f.stripe, config, { deadlineAt: Date.now() - 1 });
  assert.equal(providerReads, 0); assert.equal(report.passed, false);
  assert.equal(f.finished.p_error, 'incomplete_batch'); assert.deepEqual(f.finished.p_results, []);
});
test('real monitor route authenticates before configuration and DB, and returns only redacted health', async () => {
  let dbCalls = 0, runs = 0;
  const { GET } = loadTypeScript(new URL('../../app/api/billing/monitor/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual: (a,b) => a.equals(b) },
    '@/lib/billing/runtime': { serviceConfigured: () => true },
    '@/lib/billing/stripe': { billingConfig: () => config },
    '@/lib/billing/monitor-runtime': { runBoundedCapMonitor: async () => { dbCalls++; runs++; return { passed: true, coverageComplete: true, inspected: 1 }; } },
  });
  const old = process.env.CRON_SECRET; process.env.CRON_SECRET = 'fixture-only-cron-secret';
  try {
    const request = token => new Request('http://localhost:3000/api/billing/monitor', { headers: token ? { authorization: `Bearer ${token}` } : {} });
    assert.equal((await GET(request())).status, 401); assert.equal(dbCalls, 0);
    assert.equal((await GET(request('wrong'))).status, 401); assert.equal(dbCalls, 0);
    assert.equal((await GET(request('é'.repeat(process.env.CRON_SECRET.length)))).status, 401); assert.equal(dbCalls, 0);
    const response = await GET(request(process.env.CRON_SECRET)); assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { passed: true, coverageComplete: true, inspected: 1 }); assert.equal(runs, 1);
  } finally { if (old === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = old; }
});

test('disabled monitor route returns 404 before reading provider configuration or constructing services', async () => {
  let reads = 0;
  const forbidden = () => { reads++; throw Error('must not run'); };
  const { GET } = loadTypeScript(new URL('../../app/api/billing/monitor/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual: forbidden },
    '@/lib/billing/runtime': { serviceConfigured: () => false },
    '@/lib/billing/stripe': { billingConfig: forbidden },
    '@/lib/billing/monitor-runtime': { runBoundedCapMonitor: forbidden },
  });
  assert.equal((await GET(new Request('http://localhost:3000/api/billing/monitor'))).status, 404); assert.equal(reads, 0);
});

test('a bounded runtime timeout returns 503 without exposing credential or provider error text', async () => {
  const { GET, maxDuration } = loadTypeScript(new URL('../../app/api/billing/monitor/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual: (a,b) => a.equals(b) },
    '@/lib/billing/runtime': { serviceConfigured: () => true },
    '@/lib/billing/stripe': { billingConfig: () => config },
    '@/lib/billing/monitor-runtime': { runBoundedCapMonitor: async () => { throw Error('timeout with private-fixture-provider-detail'); } },
  });
  const old = process.env.CRON_SECRET; process.env.CRON_SECRET = 'fixture-only-cron-secret';
  try {
    const response = await GET(new Request('http://localhost:3000/api/billing/monitor', { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }));
    assert.equal(maxDuration, 60); assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Billing monitor unavailable.' });
  } finally { if (old === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = old; }
});

// Vercel's scheduler calls the deployment's own hostname, not the public
// origin (observed in production on 2026-11-15). The real configuration check
// runs here, so a host comparison in the route cannot pass by stand-in.
test('the scheduler reaches the monitor on the deployment hostname, bound to the configured origin', async () => {
  const { billingConfig } = await import('../../lib/billing/stripe.ts');
  let seen = null;
  const { GET } = loadTypeScript(new URL('../../app/api/billing/monitor/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual: (a,b) => a.equals(b) },
    '@/lib/billing/runtime': { serviceConfigured: () => true },
    '@/lib/billing/stripe': { billingConfig },
    '@/lib/billing/monitor-runtime': { runBoundedCapMonitor: async (c) => { seen = c; return { passed: true, coverageComplete: true, inspected: 0 }; } },
  });
  const live = { CRON_SECRET: 'fixture-only-cron-secret', BILLING_PROVIDER_MODE: 'live', BILLING_INTEGRATION: 'managed_payments',
    BILLING_ORIGIN: 'https://firstpassmd.com', STRIPE_SECRET_KEY: 'rk_live_fixture', STRIPE_ACCOUNT_ID: 'acct_fixture',
    NODE_ENV: 'production', VERCEL_ENV: 'production' };
  const old = Object.fromEntries(Object.keys(live).map(k => [k, process.env[k]]));
  const call = () => GET(new Request('https://firstpass-abc123-team.vercel.app/api/billing/monitor',
    { headers: { authorization: `Bearer ${live.CRON_SECRET}` } }));
  try {
    Object.assign(process.env, live);
    const response = await call(); assert.equal(response.status, 200);
    assert.equal(seen.origin, 'https://firstpassmd.com'); assert.equal(seen.mode, 'live');
    // The environment checks still decide: a preview deployment, a test key
    // or a foreign origin never reaches the monitor.
    for (const delta of [{ VERCEL_ENV: 'preview' }, { STRIPE_SECRET_KEY: 'rk_test_fixture' }, { BILLING_ORIGIN: 'https://example.com' }, { BILLING_ORIGIN: '' }]) {
      seen = null; Object.assign(process.env, live, delta);
      assert.equal((await call()).status, 503, JSON.stringify(delta)); assert.equal(seen, null);
    }
  } finally { for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
});
