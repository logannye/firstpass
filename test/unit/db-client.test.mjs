// lib/exam/db.ts: every request the service client sends carries a signal.
//
// While a page is rendered, Next.js gives two identical GET requests one
// answer (node_modules/next/dist/docs/01-app/03-api-reference/04-functions/
// fetch.md, "Memoization"). The report and the dashboard read an exam day,
// bring it up to date, and may read the same row again; the second read has
// to reach the database. A request that carries a signal is left out of the
// sharing, and that is the way out the guide names.
//
// What reaches fetch is recorded here by a stand-in. Nothing is sent: the
// address is one where nothing listens, in case the stand-in is ever bypassed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serviceClient } from '../../lib/exam/db.ts';

test('every request of the service client carries a signal, so a page render is never handed an earlier answer', async () => {
  const sent = [];
  const kept = {
    fetch: globalThis.fetch,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'made-up-key';
  globalThis.fetch = async (input, init) => {
    sent.push({ method: init?.method ?? 'GET', url: String(input), signal: init?.signal });
    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const db = serviceClient();
    // The same read twice, as the report makes it, and a call that writes.
    await db.from('exam_sessions').select('*').eq('id', 'day-1').eq('user_id', 'user-1');
    await db.from('exam_sessions').select('*').eq('id', 'day-1').eq('user_id', 'user-1');
    await db.rpc('reconcile_exam_blocks_if_current', { p_session_id: 'day-1' });
  } finally {
    globalThis.fetch = kept.fetch;
    for (const [name, value] of [['NEXT_PUBLIC_SUPABASE_URL', kept.url], ['SUPABASE_SERVICE_ROLE_KEY', kept.key]]) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }

  assert.deepEqual(sent.map((s) => s.method), ['GET', 'GET', 'POST']);
  assert.equal(sent[0].url, sent[1].url, 'the two reads are the same request, the kind that is shared');
  for (const s of sent) {
    assert.ok(s.url.startsWith('http://127.0.0.1:9/rest/v1/'), `${s.url} was not sent to the stand-in address`);
    assert.ok(s.signal instanceof AbortSignal, `${s.method} ${s.url} carried no signal`);
    assert.equal(s.signal.aborted, false);
  }
  assert.notEqual(sent[0].signal, sent[1].signal, 'each request has a signal of its own');
});

test('a signal the caller sets is the one that is sent', async () => {
  const sent = [];
  const kept = {
    fetch: globalThis.fetch,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'made-up-key';
  globalThis.fetch = async (_input, init) => {
    sent.push(init?.signal);
    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const mine = new AbortController().signal;
  try {
    await serviceClient().from('exam_sessions').select('id').abortSignal(mine);
  } finally {
    globalThis.fetch = kept.fetch;
    for (const [name, value] of [['NEXT_PUBLIC_SUPABASE_URL', kept.url], ['SUPABASE_SERVICE_ROLE_KEY', kept.key]]) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
  assert.equal(sent.length, 1);
  assert.ok(sent[0] === mine, 'the request carried another signal than the caller\'s');
});
