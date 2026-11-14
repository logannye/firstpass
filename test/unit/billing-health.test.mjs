import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server.js';
import { loadTypeScript } from '../load-typescript.mjs';
import { readBillingHealth } from '../../lib/billing/health.ts';

const token = 'fixture-health-token-distinct-32-characters';
function boundary(read = async () => ({ healthy: true, reason: null })) {
  const calls = { auth: 0, read: 0 };
  const { updateSession } = loadTypeScript(new URL('../../lib/supabase/proxy.ts', import.meta.url), {
    'next/server': { NextResponse }, '@supabase/ssr': { createServerClient() {
      calls.auth++; return { auth: { getClaims: async () => ({ data: { claims: null } }) } };
    } },
  });
  const { GET } = loadTypeScript(new URL('../../app/api/billing/health/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual }, '@/lib/billing/health': { readBillingHealth: async () => { calls.read++; return read(); } },
  });
  return { calls, updateSession, GET, async through(headers = {}) {
    const req = new NextRequest('https://firstpassmd.com/api/billing/health', { headers });
    const result = await updateSession(req);
    return result.headers.get('x-middleware-next') === '1' ? GET(req) : result;
  } };
}

test('health GET requires its own token before auth or database; cron token is insufficient', async () => {
  const old = { health: process.env.BILLING_HEALTH_TOKEN, cron: process.env.CRON_SECRET };
  process.env.BILLING_HEALTH_TOKEN = token; process.env.CRON_SECRET = 'fixture-cron-secret';
  try {
    const f = boundary();
    for (const authorization of ['', 'Bearer wrong', 'Bearer fixture-cron-secret']) {
      const r = await f.through({ authorization }); assert.equal(r.status, 401); assert.equal(r.headers.get('location'), null);
    }
    assert.deepEqual(f.calls, { auth: 0, read: 0 });
    const r = await f.through({ authorization: `Bearer ${token}` });
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { healthy: true, reason: null });
    assert.equal(r.headers.get('cache-control'), 'no-store'); assert.deepEqual(f.calls, { auth: 0, read: 1 });
    process.env.CRON_SECRET = token;
    assert.equal((await f.through({ authorization: `Bearer ${token}` })).status, 401);
    delete process.env.BILLING_HEALTH_TOKEN;
    assert.equal((await f.through({ authorization: `Bearer ${token}` })).status, 401);
  } finally {
    for (const [key, value] of [['BILLING_HEALTH_TOKEN', old.health], ['CRON_SECRET', old.cron]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('only exact health GET bypasses sessions; failures contain no raw database errors', async () => {
  const f = boundary(async () => { throw Error('private provider and user details'); });
  for (const [path, method] of [['/api/billing/health/', 'GET'], ['/api/billing/health-more', 'GET'], ['/api/billing/health/x', 'GET'], ['/api/billing/health', 'POST'], ['/api/billing/health', 'HEAD'], ['/api/billing/checkout', 'POST'], ['/dashboard', 'GET']]) {
    assert.equal((await f.updateSession(new NextRequest(`https://firstpassmd.com${path}`, { method }))).status, 307);
  }
  const old = process.env.BILLING_HEALTH_TOKEN; process.env.BILLING_HEALTH_TOKEN = token;
  try { const r = await f.through({ authorization: `Bearer ${token}` }); assert.equal(r.status, 503); assert.deepEqual(await r.json(), { healthy: false, reason: 'health_unavailable' }); }
  finally { if (old === undefined) delete process.env.BILLING_HEALTH_TOKEN; else process.env.BILLING_HEALTH_TOKEN = old; }
});

test('health reads only the existing health RPC, strips extra data, and rejects inconsistent states', async () => {
  const calls = [];
  const settings = { databaseUrl: 'https://db.invalid', serviceKey: 'fixture-service-key' };
  const request = async (input, init) => { calls.push([input, init]); return Response.json({ healthy: false, reason: 'known_incident', user: 'must not escape' }); };
  assert.deepEqual(await readBillingHealth(settings, { fetch: request }), { healthy: false, reason: 'known_incident' });
  assert.equal(calls.length, 1); assert.equal(calls[0][0], 'https://db.invalid/rest/v1/rpc/billing_purchase_health');
  assert.equal(calls[0][1].method, 'POST'); assert.equal(calls[0][1].body, '{}'); assert.equal(calls[0][1].redirect, 'error');
  for (const data of [{ healthy: true, reason: 'known_incident' }, { healthy: false, reason: null }, { healthy: false, reason: 'user@example.com' }]) {
    await assert.rejects(readBillingHealth(settings, { fetch: async () => Response.json(data) }));
  }
});

test('health deadline aborts both stalled headers and stalled response bodies', async () => {
  for (const body of [false, true]) {
    let signal;
    const request = async (_input, init) => { signal = init.signal; return body ? new Response(new ReadableStream({ start() {} })) : new Promise(() => {}); };
    await assert.rejects(readBillingHealth({ databaseUrl: 'https://db.invalid', serviceKey: 'fixture' }, { fetch: request, timeoutMs: 20 }), /deadline/);
    assert.equal(signal.aborted, true);
  }
});
