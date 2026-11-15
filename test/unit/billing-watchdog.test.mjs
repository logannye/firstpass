import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runWatchdog, parseArguments, HEALTH_URL } from '../../tools/billing-watchdog.mjs';

const env = { BILLING_HEALTH_TOKEN: 'fixture-health-token-distinct-32-characters', BILLING_WATCHDOG_ENABLED: '1', RESEND_API_KEY: 're_fixture' };
const at = Date.parse('2026-11-14T23:19:00Z');
const health = (healthy = false, reason = 'known_incident') => Response.json({ healthy, reason: healthy ? null : reason }, { status: healthy ? 200 : 503 });

test('default dry-run never sends even with credentials and enable flag; healthy never sends', async () => {
  const calls = [], request = async (url, init) => { calls.push([url, init]); return health(); };
  assert.equal((await runWatchdog({ env, fetch: request, now: at })).delivery, 'dry-run');
  assert.deepEqual(calls.map(c => c[0]), [HEALTH_URL]);
  assert.equal((await runWatchdog({ env, send: true, fetch: async () => health(true), now: at })).delivery, 'not-needed');
  assert.deepEqual(parseArguments([]), { send: false }); assert.deepEqual(parseArguments(['--send']), { send: true });
  for (const args of [['--send', '--dry-run'], ['--url', 'https://attacker.invalid'], ['--send', '--send']]) assert.throws(() => parseArguments(args));
});

test('send requires explicit enable and key before any request', async () => {
  let calls = 0;
  for (const config of [{ ...env, BILLING_WATCHDOG_ENABLED: '0' }, { ...env, RESEND_API_KEY: '' }, { ...env, BILLING_HEALTH_TOKEN: '' }]) {
    await assert.rejects(runWatchdog({ env: config, send: true, fetch: async () => { calls++; }, now: at }));
  }
  assert.equal(calls, 0);
});

test('changing failure reasons within an hour and retries have exactly the same fixed payload and key', async () => {
  const emails = [];
  for (const [index, reason] of ['known_incident', 'worker_unhealthy', 'monitor_unhealthy'].entries()) {
    let attempts = 0;
    const result = await runWatchdog({ env, send: true, now: at + index * 60000, wait: async () => {}, fetch: async (url, init) => {
      if (url === HEALTH_URL) return health(false, reason);
      assert.equal(url, 'https://api.resend.com/emails'); emails.push(init); attempts++;
      return attempts === 1 ? Response.json({ name: 'concurrent_idempotent_requests' }, { status: 409 }) : Response.json({ id: 'fixture-email-id' });
    } });
    assert.equal(result.delivery, 'accepted'); assert.equal(result.attempts, 2);
  }
  assert.equal(new Set(emails.map(e => e.body)).size, 1);
  assert.equal(new Set(emails.map(e => e.headers['Idempotency-Key'])).size, 1);
  const body = JSON.parse(emails[0].body); assert.deepEqual(body.to, ['support@firstpassmd.com']);
  assert.doesNotMatch(body.text, /known_incident|worker_unhealthy|fixture|user|re_/);
  let nextKey;
  await runWatchdog({ env, send: true, now: at + 3600000, fetch: async (url, init) => { if (url === HEALTH_URL) return health(); nextKey = init.headers['Idempotency-Key']; return Response.json({ id: 'ok' }); } });
  assert.notEqual(nextKey, emails[0].headers['Idempotency-Key']);
});

test('both runtimes down or stalled health still attempts independent notification', async () => {
  for (const kind of ['network', 'headers', 'body', 'redirect', 'invalid']) {
    let checkSignal, emails = 0;
    const result = await runWatchdog({ env, send: true, now: at, healthMs: 20, fetch: async (url, init) => {
      if (url !== HEALTH_URL) { emails++; return Response.json({ id: 'accepted' }); }
      checkSignal = init.signal; assert.equal(init.redirect, 'error');
      if (kind === 'network') throw Error('private connectivity detail');
      if (kind === 'headers') return new Promise(() => {});
      if (kind === 'body') return new Response(new ReadableStream({ start() {} }));
      if (kind === 'redirect') return new Response(null, { status: 307 });
      return Response.json({ healthy: 'yes' });
    } });
    assert.equal(result.healthy, false); assert.equal(result.delivery, 'accepted'); assert.equal(emails, 1); assert.equal(checkSignal.aborted, true);
  }
});

test('sender retries bounded transient failures with same key and does not retry payload conflicts', async () => {
  for (const kind of ['timeout', '429', '500', 'invalid_idempotent_request']) {
    let attempts = 0, keys = [];
    const result = await runWatchdog({ env, send: true, now: at, sendMs: 20, wait: async () => {}, fetch: async (url, init) => {
      if (url === HEALTH_URL) return health(); attempts++; keys.push(init.headers['Idempotency-Key']);
      if (kind === 'timeout') return new Promise(() => {});
      return Response.json({ name: kind }, { status: kind === 'invalid_idempotent_request' ? 409 : Number(kind) });
    } });
    assert.equal(result.delivery, 'failed'); assert.equal(attempts, kind === 'invalid_idempotent_request' ? 1 : 3); assert.equal(new Set(keys).size, 1);
  }
});

test('explicit recipient changes get a distinct payload key while repeated same-target runs deduplicate', async () => {
  const sent = new Map(); let accepted = 0;
  const request = async (url, init) => {
    if (url === HEALTH_URL) return health();
    const key = init.headers['Idempotency-Key'], existing = sent.get(key);
    if (existing && existing !== init.body) return Response.json({ name: 'invalid_idempotent_request' }, { status: 409 });
    if (!existing) { sent.set(key, init.body); accepted++; }
    return Response.json({ id: 'fixture-id' });
  };
  assert.equal((await runWatchdog({ env, send: true, now: at, fetch: request })).delivery, 'accepted');
  const changed = { ...env, BILLING_ALERT_TO: 'other-operator@example.invalid' };
  const changedResult = await runWatchdog({ env: changed, send: true, now: at + 60000, fetch: request });
  assert.equal(changedResult.delivery, 'accepted'); assert.equal(changedResult.attempts, 1); assert.equal(accepted, 2);
  assert.equal((await runWatchdog({ env: changed, send: true, now: at + 120000, fetch: request })).delivery, 'accepted');
  assert.equal(accepted, 2); assert.equal(sent.size, 2);
  assert.equal((await runWatchdog({ env: changed, send: true, now: at + 3600000, fetch: request })).delivery, 'accepted');
  assert.equal(accepted, 3);
});

test('scheduled workflow explicitly defaults off and carries no database or Stripe credentials', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/billing-watchdog.yml', import.meta.url), 'utf8');
  assert.match(workflow, /vars\.BILLING_WATCHDOG_ENABLED == '1'/); assert.match(workflow, /\*\/5 \* \* \* \*/);
  assert.doesNotMatch(workflow, /SUPABASE|STRIPE|pull_request_target/); assert.match(workflow, /contents: read/);
});
