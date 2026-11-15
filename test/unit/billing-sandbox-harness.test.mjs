import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSandboxArgs, verifySandboxEnvironment, verifyScenarioClock, evaluateScenario, runSandboxCli, SANDBOX_ACCOUNT } from '../../tools/billing-sandbox.mjs';
const run = 'refund-00000000-0000-4000-8000-000000000001';

test('sandbox harness refuses implicit mutations, traversal, unknown commands and cross-command options before creating services', async () => {
  for (const argv of [['prepare', 'refund'], ['refund', run, '--invoice', 'in_fixture', '--amount', '1500'],
    ['inspect', '../../existing-customer'], ['inspect', run, '--apply'], ['prepare', 'unknown', '--apply'],
    ['stop', run, '--apply', '--invoice', 'in_fixture'], ['advance', run, '--apply', '--at', 'invalid'],
    ['refund', run, '--apply', '--invoice', 'in_fixture', '--amount', '100000'], ['delete', run, '--apply']]) {
    let called = false; const output = [];
    const exit = await runSandboxCli(argv, { services: async () => { called = true; throw Error('not permitted'); }, write: x => output.push(x) });
    assert.equal(exit, 1, argv.join(' ')); assert.equal(called, false);
  }
  assert.deepEqual(parseSandboxArgs(['prepare', 'refund', '--apply']), { command: 'prepare', target: 'refund', apply: true });
  assert.equal(parseSandboxArgs(['reconcile', run]).apply, false);
  assert.equal(parseSandboxArgs(['reconcile', run, '--apply']).apply, true);
});

test('sandbox isolation requires the pinned test account, Managed Payments, exact loopback ports and local origin', () => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54331', SUPABASE_SERVICE_ROLE_KEY: 'fixture', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fixture' };
  const config = { mode: 'test', integration: 'managed_payments', accountId: SANDBOX_ACCOUNT, origin: 'http://localhost:3000' };
  assert.doesNotThrow(() => verifySandboxEnvironment(env, config));
  for (const patch of [{ mode: 'live' }, { accountId: 'acct_other' }, { integration: 'standard' }, { origin: 'https://www.firstpassmd.com' }, { origin: 'http://localhost:3001' }]) {
    assert.throws(() => verifySandboxEnvironment(env, { ...config, ...patch }));
  }
  for (const patch of [{ NEXT_PUBLIC_SUPABASE_URL: 'https://production.supabase.co' }, { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' }, { VERCEL_ENV: 'production' }, { SUPABASE_SERVICE_ROLE_KEY: '' }]) {
    assert.throws(() => verifySandboxEnvironment({ ...env, ...patch }, config));
  }
});

test('scenario assertions require actual terminal billing and distinguish full reversals from partial refunds', () => {
  const evidence = { subscriptions: [{ status: 'active' }], invoices: [{ status: 'paid' }], ledger: { invoices: [{ status: 'paid' }] },
    pending: false, stopping: false, capVerified: false, access: { full: true, paymentsLeft: 3 }, payment: { state: 'failed', recoverable: false } };
  assert.equal(evaluateScenario(evidence, 'paid-once'), false);
  evidence.capVerified = true;
  assert.equal(evaluateScenario(evidence, 'paid-once'), true);
  assert.equal(evaluateScenario(evidence, 'stopped'), false);
  assert.equal(evaluateScenario(evidence, 'refunded'), false);
  evidence.subscriptions[0].status = 'canceled';
  assert.equal(evaluateScenario(evidence, 'stopped'), true);
  evidence.invoices.push({ status: 'open' });
  assert.equal(evaluateScenario(evidence, 'stopped'), false);
  evidence.ledger.invoices[0].status = 'refunded';
  assert.equal(evaluateScenario(evidence, 'refunded'), true);
  assert.throws(() => evaluateScenario(evidence, 'invented'));
});

test('a swapped clock cannot advance another scenario even when it is in the same test account', () => {
  const record = { run, customer: 'cus_fixture', clock: 'clock_fixture', user: { id: 'user_fixture' } };
  const customer = { id: record.customer, livemode: false, test_clock: record.clock, metadata: { user_id: record.user.id } };
  const clock = { id: record.clock, livemode: false, name: run };
  assert.doesNotThrow(() => verifyScenarioClock(record, customer, clock));
  for (const [customerPatch, clockPatch] of [[{ test_clock: 'clock_other' }, {}], [{}, { id: 'clock_other' }],
    [{}, { name: 'another-scenario' }], [{ livemode: true }, {}], [{ id: 'cus_other' }, {}]]) {
    assert.throws(() => verifyScenarioClock(record, { ...customer, ...customerPatch }, { ...clock, ...clockPatch }));
  }
});

test('plan is offline and startup failures never expose credentials, customer data or hosted links', async () => {
  const output = [];
  assert.equal(await runSandboxCli(['plan'], { services: () => { throw Error('must not run'); }, write: x => output.push(x) }), 0);
  assert.equal(await runSandboxCli(['inspect', run], { services: () => { throw Error('rk_test_private https://invoice.stripe.com/secret customer@example.test'); }, write: x => output.push(x) }), 1);
  assert.doesNotMatch(output.join(''), /rk_test|stripe.com|customer@example/);
});
