// js/api.js is the only place the exam app touches the network. Testing it
// against a fake fetch keeps this tier at file:// speed and, more importantly,
// pins the REQUEST SHAPE — a route change that silently altered a method or a
// path would otherwise only surface as a broken block in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function loadApi(fetchImpl, nowImpl) {
  const win = { fetch: fetchImpl, setTimeout, clearTimeout };
  if (nowImpl) win.Date = { now: nowImpl };
  new Function('window', readFileSync(join(root, 'js/api.js'), 'utf8'))(win);
  return win.S1.api;
}

function recorder(response = { ok: true, json: {} }) {
  const calls = [];
  const fake = async (url, opts = {}) => {
    calls.push({ url, method: opts.method ?? 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    return { ok: response.ok, status: response.ok ? 200 : 500, json: async () => response.json };
  };
  return { calls, fake };
}

test('createBlock posts the size to /api/block', async () => {
  const { calls, fake } = recorder({ ok: true, json: { blockId: 'b1', seconds: 3600, items: [] } });
  const out = await loadApi(fake).createBlock(40);

  assert.equal(calls[0].url, '/api/block');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { size: 40 });
  assert.equal(out.blockId, 'b1');
});

test('activeBlock gets /api/block', async () => {
  const { calls, fake } = recorder({ ok: true, json: { blockId: null } });
  await loadApi(fake).activeBlock();
  assert.equal(calls[0].url, '/api/block');
  assert.equal(calls[0].method, 'GET');
});

test('Exam Mode session methods use the session routes and versioned transition payload', async () => {
  const { calls, fake } = recorder({ ok: true, json: { session: { sessionId: 's1' } } });
  const api = loadApi(fake);
  await api.activeExamSession();
  await api.startExamSession();
  await api.transitionExamSession('s1', 'end-break', 7);
  await api.createExamBlock('s1');

  assert.deepEqual(calls, [
    { url: '/api/exam-session', method: 'GET', body: null },
    { url: '/api/exam-session', method: 'POST', body: null },
    { url: '/api/exam-session/s1/transition', method: 'POST',
      body: { action: 'end-break', expectedVersion: 7 } },
    { url: '/api/block', method: 'POST', body: { mode: 'exam', sessionId: 's1' } },
  ]);
});

test('session responses carry non-enumerable request midpoint observations', async () => {
  const session = { sessionId: 's1', timing: { serverNow: '2026-09-02T16:00:00Z' } };
  const { fake } = recorder({ ok: true, json: { session } });
  const observations = [10_000, 12_000];
  const api = loadApi(fake, () => observations.shift());
  const out = await api.activeExamSession();
  const key = api.REQUEST_TIMING_KEY;

  assert.deepEqual(out[key], { requestStartedAt: 10_000, responseReceivedAt: 12_000 });
  assert.equal(out.session[key], out[key], 'the envelope and nested session share one observation');
  assert.equal(Object.prototype.propertyIsEnumerable.call(out, key), false);
  assert.equal(Object.prototype.propertyIsEnumerable.call(out.session, key), false);
  assert.equal(JSON.stringify(out).includes(key), false, 'transport timing must not leak into serialized state/API data');
});

test('endBlock posts to the block-scoped end path', async () => {
  const { calls, fake } = recorder({ ok: true, json: { results: [], score: { right: 0, total: 0 } } });
  await loadApi(fake).endBlock('abc');
  assert.equal(calls[0].url, '/api/block/abc/end');
  assert.equal(calls[0].method, 'POST');
});

test('endBlock carries the final visible snapshot; the server decides whether its cutoff permits it', async () => {
  const { calls, fake } = recorder({ ok: true, json: { mode: 'exam', ended: true } });
  await loadApi(fake).endBlock('abc', [{ itemId: 'q1', chosen: 'F', marked: true }]);
  assert.deepEqual(calls[0], {
    url: '/api/block/abc/end', method: 'POST',
    body: { responses: [{ itemId: 'q1', chosen: 'F', marked: true }] },
  });
});

test('abandonBlock posts to the block-scoped abandon path', async () => {
  const { calls, fake } = recorder();
  await loadApi(fake).abandonBlock('abc');
  assert.equal(calls[0].url, '/api/block/abc/abandon');
  assert.equal(calls[0].method, 'POST');
});

test('syncResponse coalesces repeated edits to one item into a single PATCH', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);

  api.syncResponse('b1', 'q01', { chosen: 'A' });
  api.syncResponse('b1', 'q01', { chosen: 'B' });
  api.syncResponse('b1', 'q01', { marked: true });
  await api.flush();

  const patches = calls.filter((c) => c.method === 'PATCH');
  assert.equal(patches.length, 1, `expected 1 coalesced PATCH, got ${patches.length}`);
  assert.equal(patches[0].url, '/api/block/b1/response');
  assert.deepEqual(patches[0].body, { itemId: 'q01', chosen: 'B', marked: true });
});

test('Exam responses are sent immediately and edits to one item cannot overtake each other', async () => {
  const calls = [];
  let release;
  const api = loadApi(async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    if (calls.length === 1) await new Promise((resolve) => { release = resolve; });
    return { ok: true, json: async () => ({ saved: true }) };
  });
  const first = api.syncResponse('b1', 'q1', { chosen: 'A' }, true);
  assert.equal(calls.length, 1, 'an exam answer must not wait for the Study debounce');
  const second = api.syncResponse('b1', 'q1', { chosen: 'B' }, true);
  assert.equal(calls.length, 1, 'the newer choice waits for the earlier request');
  release();
  await Promise.all([first, second]);
  assert.deepEqual(calls.map((c) => c.body.chosen), ['A', 'B']);
});

test('the final flush waits for a response already in flight', async () => {
  let release;
  const api = loadApi(async () => {
    await new Promise((resolve) => { release = resolve; });
    return { ok: true, json: async () => ({ saved: true }) };
  });
  api.syncResponse('b1', 'q1', { chosen: 'A' });
  const initial = api.flush();
  let done = false;
  const ending = api.flush().then(() => { done = true; });
  await new Promise(setImmediate);
  assert.equal(done, false);
  release();
  await Promise.all([initial, ending]);
  assert.equal(done, true);
});

test('a newer edit keeps failed fields from the earlier ordered request', async () => {
  const calls = [];
  let release;
  const api = loadApi(async (_url, opts) => {
    calls.push(JSON.parse(opts.body));
    if (calls.length === 1) {
      await new Promise((resolve) => { release = resolve; });
      return { ok: false, status: 503, json: async () => ({ error: 'offline' }) };
    }
    return { ok: true, json: async () => ({ saved: true }) };
  });
  const first = api.syncResponse('b1', 'q1', { chosen: 'A' }, true);
  const second = api.syncResponse('b1', 'q1', { marked: true }, true);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(calls, [
    { itemId: 'q1', chosen: 'A' }, { itemId: 'q1', chosen: 'A', marked: true },
  ]);
});

test('two different items produce two PATCHes', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);
  api.syncResponse('b1', 'q01', { chosen: 'A' });
  api.syncResponse('b1', 'q02', { chosen: 'C' });
  await api.flush();
  assert.equal(calls.filter((c) => c.method === 'PATCH').length, 2);
});

test('a failed sync does not throw into the caller', async () => {
  const api = loadApi(async () => { throw new Error('offline'); });
  api.syncResponse('b1', 'q01', { chosen: 'A' });
  // Must RESOLVE, not reject: a dropped network must not break a block.
  await api.flush();
});

test('a failed sync remains queued and is delivered by a later flush', async () => {
  let attempts = 0;
  const calls = [];
  const api = loadApi(async (url, opts) => {
    attempts++;
    calls.push({ url, body: JSON.parse(opts.body) });
    if (attempts === 1) throw new Error('offline');
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  });
  api.syncResponse('b1', 'q01', { chosen: 'D' });
  await api.flush();
  await api.flush();
  assert.equal(calls.length, 2, 'the dropped write must be retried');
  assert.deepEqual(calls[1].body, { itemId: 'q01', chosen: 'D' });
});

test('flush with nothing queued is a no-op that still resolves', async () => {
  const { calls, fake } = recorder();
  await loadApi(fake).flush();
  assert.equal(calls.length, 0);
});

test('a non-ok response rejects for the direct calls', async () => {
  const api = loadApi(async () => ({ ok: false, status: 500, json: async () => ({}) }));
  await assert.rejects(() => api.createBlock(40), /500/);
});

// js/app.js decides what to tell the reader from these two fields: a 429 is
// the daily limit and is shown with the time it lifts; anything else is
// "cannot reach the server".
test('a refusal carries its status and its reason to the caller', async () => {
  const detail = { error: 'daily question limit reached', code: 'daily_limit', limit: 600, retryAt: '2026-11-13T18:00:00.000Z' };
  const api = loadApi(async () => ({ ok: false, status: 429, json: async () => detail }));
  await assert.rejects(() => api.createBlock(40), (error) => {
    assert.equal(error.status, 429);
    assert.deepEqual(error.body, detail);
    assert.match(error.message, /429/);
    return true;
  });
});

test('a failure whose body is not JSON still rejects with its status', async () => {
  const html = loadApi(async () => ({ ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <'); } }));
  await assert.rejects(() => html.createBlock(40), (error) => {
    assert.equal(error.status, 502);
    assert.equal(error.body, null);
    return true;
  });
  const bare = loadApi(async () => ({ ok: false, status: 503 }));
  await assert.rejects(() => bare.startExamSession(), (error) => error.status === 503 && error.body === null);
});
