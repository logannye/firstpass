import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest, NextResponse } from 'next/server.js';
import { loadTypeScript } from '../load-typescript.mjs';

function boundary({ configured = true, signedIn = false } = {}) {
  const calls = { authClient: 0, claims: 0, config: 0, runtime: 0 };
  const { updateSession } = loadTypeScript(new URL('../../lib/supabase/proxy.ts', import.meta.url), {
    'next/server': { NextResponse },
    '@supabase/ssr': { createServerClient: () => {
      calls.authClient++;
      return { auth: { getClaims: async () => { calls.claims++; return { data: { claims: signedIn ? { sub: 'fixture-user' } : null } }; } } };
    } },
  });
  const { proxy } = loadTypeScript(new URL('../../proxy.ts', import.meta.url), {
    '@/lib/supabase/proxy': { updateSession },
  });
  const { GET } = loadTypeScript(new URL('../../app/api/billing/monitor/route.ts', import.meta.url), {
    'node:crypto': { timingSafeEqual: (a, b) => a.equals(b) },
    '@/lib/billing/runtime': { serviceConfigured: () => configured },
    '@/lib/billing/stripe': { billingConfig: () => { calls.config++; return {}; } },
    '@/lib/billing/monitor-runtime': { runBoundedCapMonitor: async () => {
      calls.runtime++; return { passed: true, coverageComplete: true, inspected: 0 };
    } },
  });
  const request = (path, options = {}) => new NextRequest(`http://localhost:3000${path}`, options);
  const throughMonitor = async (headers = {}) => {
    const req = request('/api/billing/monitor', { headers });
    const first = await proxy(req);
    return first.headers.get('x-middleware-next') === '1' ? GET(req) : first;
  };
  return { calls, proxy, request, throughMonitor };
}

test('anonymous monitor reaches its dedicated token check and returns 401 before all clients', async () => {
  const f = boundary(), old = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 'private-cron-fixture-only';
  try {
    for (const headers of [{}, { authorization: 'Bearer wrong' }]) {
      const result = await f.throughMonitor(headers);
      assert.equal(result.status, 401); assert.equal(result.headers.has('location'), false);
    }
    assert.deepEqual(f.calls, { authClient: 0, claims: 0, config: 0, runtime: 0 });
  } finally { if (old === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = old; }
});

test('a valid bearer-only cron reaches the real monitor handler without a Supabase user session', async () => {
  const f = boundary(), old = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 'private-cron-fixture-only';
  try {
    const result = await f.throughMonitor({ authorization: `Bearer ${process.env.CRON_SECRET}` });
    assert.equal(result.status, 200); assert.equal(result.headers.has('location'), false);
    assert.deepEqual(await result.json(), { passed: true, coverageComplete: true, inspected: 0 });
    assert.deepEqual(f.calls, { authClient: 0, claims: 0, config: 1, runtime: 1 });
  } finally { if (old === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = old; }
});

test('the configured-off monitor returns its own 404 rather than a login redirect', async () => {
  const f = boundary({ configured: false });
  const result = await f.throughMonitor();
  assert.equal(result.status, 404); assert.equal(result.headers.has('location'), false);
  assert.deepEqual(f.calls, { authClient: 0, claims: 0, config: 0, runtime: 0 });
});

test('every other API path, monitor prefix lookalike, and non-GET method remains session-protected', async () => {
  const cases = [
    ['/api/billing/checkout', 'POST'], ['/api/billing/cancel', 'POST'], ['/api/billing/portal', 'POST'],
    ['/api/billing/recover', 'POST'], ['/api/other', 'GET'], ['/dashboard', 'GET'], ['/account', 'GET'],
    ['/api/billing/monitor/extra', 'GET'], ['/api/billing/monitor-extra', 'GET'], ['/api/billing/monitor/', 'GET'],
    ['/api/billing/monitor', 'POST'], ['/api/billing/monitor', 'HEAD'],
  ];
  for (const [path, method] of cases) {
    const f = boundary(), result = await f.proxy(f.request(path, { method }));
    assert.equal(result.status, 307, `${method} ${path}`);
    assert.match(new URL(result.headers.get('location')).pathname, /^\/login\/?$/);
    assert.equal(new URL(result.headers.get('location')).searchParams.get('next'), path);
    assert.equal(f.calls.authClient, 1); assert.equal(f.calls.claims, 1);
  }
});

test('authenticated dashboard requests retain the existing session path', async () => {
  const f = boundary({ signedIn: true }), result = await f.proxy(f.request('/dashboard'));
  assert.equal(result.headers.get('x-middleware-next'), '1');
  assert.equal(f.calls.authClient, 1); assert.equal(f.calls.claims, 1);
});
