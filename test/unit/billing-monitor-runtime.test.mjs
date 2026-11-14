import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBoundedCapMonitor } from '../../lib/billing/monitor-runtime.ts';
import { fixture, config as baseConfig } from './billing-events-fixtures.mjs';
import { USER, CYCLE, ATTEMPT, T, iso } from './billing-fixtures.mjs';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';

const config = { ...baseConfig, integration: 'managed_payments' };
const settings = { databaseUrl: 'https://fixture.supabase.co', serviceKey: 'private-test-only-service-key', limit: 20 };
const budget = { providerMs: 80, totalMs: 250, requestMs: 40 };
function setup(stall) {
  const f = fixture(), calls = [];
  f.abortReasons = [];
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T) });
  const job = { checkout_attempt: ATTEMPT, user_id: USER, customer_id: 'cus_fixture', cycle_id: CYCLE, payments: 4,
    consent_version: 'firstpass-managed-step1-v1', consented_at: iso(T), session_id: 'cs_monitor', subscription_id: null,
    cancel_at: null, status: 'pending', monitor_revision: 1 };
  const session = { id: 'cs_monitor', livemode: false, mode: 'subscription', managed_payments: { enabled: true },
    status: 'open', subscription: null, customer: 'cus_fixture', client_reference_id: USER,
    metadata: { firstpass_plan: 'firstpass-step1-v1', firstpass_integration: 'managed_payments', user_id: USER,
      checkout_attempt: ATTEMPT, cycle_id: CYCLE, payments_left: '4', mandate_version: job.consent_version } };
  const body = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
  const pending = signal => new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  f.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url), path = url.pathname;
    calls.push({ host: url.hostname, path, method: init.method ?? 'GET', aborted: init.signal?.aborted });
    assert.ok(init.signal, 'every network request must have a bounded signal');
    if (path === '/rest/v1/billing_configuration') return body({ mode: config.mode, stripe_account_id: config.accountId });
    if (path === '/v1/account') return body({ id: config.accountId });
    if (path === '/rest/v1/rpc/begin_billing_cap_monitor') return stall === 'begin' ? pending(init.signal) : body({ busy: false, generation: 1, jobs: [job] });
    if (path === '/rest/v1/memberships') return body(f.row);
    if (path === '/v1/checkout/sessions/cs_monitor') {
      if (stall === 'provider') return pending(init.signal);
      if (stall === 'provider-body') return new Response(new ReadableStream({ start(controller) {
        init.signal.addEventListener('abort', () => { f.abortReasons.push(init.signal.reason.message); controller.error(init.signal.reason); }, { once: true });
      } }), { headers: { 'content-type': 'application/json' } });
      return body(session);
    }
    if (path === '/rest/v1/rpc/finish_billing_cap_monitor') {
      f.finished = JSON.parse(init.body);
      if (stall === 'finish') return pending(init.signal);
      if (stall === 'finish-body') return new Response(new ReadableStream({ start(controller) {
        init.signal.addEventListener('abort', () => { f.abortReasons.push(init.signal.reason.message); controller.error(init.signal.reason); }, { once: true });
      } }), { headers: { 'content-type': 'application/json' } });
      const healthy = !f.finished.p_error && f.finished.p_results.every(x => x.issue === null);
      return body({ healthy, coverage_complete: true, paused: !healthy });
    }
    throw Error(`Unexpected fixture path: ${path}`);
  };
  f.calls = calls; return f;
}

test('bounded runtime uses the real SDKs and only provider reads for a successful monitor', async () => {
  const f = setup();
  const result = await runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget });
  assert.equal(result.passed, true); assert.equal(f.finished.p_error, null);
  assert.ok(f.calls.filter(x => x.host === 'api.stripe.com').every(x => x.method === 'GET'));
});

test('a stalled provider request aborts without retry and still records an unhealthy observation', { timeout: 2000 }, async () => {
  const f = setup('provider'), started = Date.now();
  const result = await runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget });
  assert.equal(result.passed, false); assert.equal(f.finished.p_results[0].issue, 'provider');
  assert.equal(f.calls.filter(x => x.path === '/v1/checkout/sessions/cs_monitor').length, 1);
  assert.ok(Date.now() - started < 1000);
});

test('provider response bodies remain abortable after headers arrive, leaving time to finish health', { timeout: 2000 }, async () => {
  const f = setup('provider-body'), started = Date.now();
  const result = await runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget });
  assert.equal(result.passed, false); assert.equal(f.finished.p_results[0].issue, 'provider');
  assert.ok(Date.now() - started < 1000);
});

test('a stalled claim RPC aborts before provider work and cannot report healthy coverage', { timeout: 2000 }, async () => {
  const f = setup('begin'), started = Date.now();
  await assert.rejects(runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget }));
  assert.equal(f.finished, undefined);
  assert.equal(f.calls.some(x => x.path === '/v1/checkout/sessions/cs_monitor'), false);
  assert.ok(Date.now() - started < 1000);
});

test('a stalled completion RPC has a bounded attempt and cannot turn timeout into success', { timeout: 2000 }, async () => {
  const f = setup('finish'), started = Date.now();
  await assert.rejects(runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget }));
  assert.ok(f.finished);
  assert.equal(f.calls.filter(x => x.path === '/rest/v1/rpc/finish_billing_cap_monitor').length, 1);
  assert.ok(Date.now() - started < 1000);
});

test('the per-request deadline includes a stalled database completion body after headers arrive', { timeout: 2000 }, async () => {
  const f = setup('finish-body'), started = Date.now();
  await assert.rejects(runBoundedCapMonitor(config, settings, { fetch: f.fetch, budget }));
  assert.ok(f.finished); assert.deepEqual(f.abortReasons, ['monitor request deadline']);
  assert.equal(f.calls.filter(x => x.path === '/rest/v1/rpc/finish_billing_cap_monitor').length, 1);
});

test('the overall deadline also bounds cumulative requests and a late completion attempt', { timeout: 2000 }, async () => {
  const f = setup('finish-body'), inner = f.fetch, started = Date.now(); let completionStarted;
  const delayedFetch = async (input, init) => {
    if (String(input).endsWith('/finish_billing_cap_monitor')) completionStarted = Date.now();
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 120);
      init.signal.addEventListener('abort', () => { clearTimeout(timer); reject(init.signal.reason); }, { once: true });
    });
    return inner(input, init);
  };
  await assert.rejects(runBoundedCapMonitor(config, settings, {
    fetch: delayedFetch, budget: { providerMs: 700, totalMs: 900, requestMs: 500 },
  }));
  assert.ok(f.finished); assert.ok(completionStarted);
  assert.deepEqual(f.abortReasons, ['monitor invocation deadline']);
  assert.ok(Date.now() - started < 2000);
});
