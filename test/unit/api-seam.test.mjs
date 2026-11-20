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

// `extra` is put on the window as it is: timers a test fires by hand, or an
// addEventListener that keeps what was listened for.
function loadApi(fetchImpl, nowImpl, extra = {}) {
  const win = { fetch: fetchImpl, setTimeout, clearTimeout, ...extra };
  if (nowImpl) win.Date = { now: nowImpl };
  new Function('window', readFileSync(join(root, 'js/api.js'), 'utf8'))(win);
  return win.S1.api;
}

function recorder(response = { ok: true, json: {} }) {
  const calls = [];
  const fake = async (url, opts = {}) => {
    const call = { url, method: opts.method ?? 'GET', body: opts.body ? JSON.parse(opts.body) : null };
    // Only where it is set, so that the calls that do not set it compare as before.
    if (opts.keepalive) call.keepalive = true;
    calls.push(call);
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

test('Study availability and a focused start use distinct authenticated block requests', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);
  for (const [focus, query] of [
    [{ kind: 'system', key: 'cardiovascular' }, 'kind=system&key=cardiovascular'],
    [{ system: 'cardiovascular' }, 'system=cardiovascular'],
    [{ discipline: 'physiology' }, 'discipline=physiology'],
    [{ system: 'cardiovascular', discipline: 'physiology' }, 'system=cardiovascular&discipline=physiology'],
  ]) {
    await api.studyAvailability(focus);
    await api.createBlock(10, focus);
    assert.deepEqual(calls.splice(0), [
      { url: '/api/block?availability=study&' + query, method: 'GET', body: null },
      { url: '/api/block', method: 'POST', body: { size: 10, focus } },
    ]);
  }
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

// ---- Recording how a block is taken ----------------------------------------
//
// A queue of its own in js/api.js. The rule these hold: it may fail, hang or
// be refused, and nothing that saves an answer or ends a block waits for it.

// Timers that go off only when a test says so.
function handTimers() {
  let seq = 0;
  const live = new Map();
  return {
    setTimeout(fn, ms) { live.set(++seq, { fn, ms }); return seq; },
    clearTimeout(id) { live.delete(id); },
    waiting: () => [...live.values()].map((timer) => timer.ms),
    fire(ms) {
      for (const [id, timer] of [...live]) if (timer.ms === ms) { live.delete(id); timer.fn(); }
    },
  };
}
const just = (handed) => ({ setTimeout: handed.setTimeout, clearTimeout: handed.clearTimeout });
const fine = { ok: true, status: 200, json: async () => ({ ok: true, stored: 1 }) };
const settle = () => new Promise(setImmediate);
const Q1 = { itemId: 'q1', rev: 1 };
const Q2 = { itemId: 'q2', rev: 1 };
const Q3 = { itemId: 'q3', rev: 1 };

test('an immediate activity send is one PATCH to the activity path', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);
  // Whatever a question's record holds is passed on as it is given.
  const body = { items: [{ itemId: 'q1', rev: 1, anything: [[0, 30]] }], block: { endedBy: 'student', secondsUsed: 30 } };
  const out = api.syncActivity('b1', body, true);
  assert.equal(out, undefined, 'there is nothing for a caller to wait on');
  assert.equal(calls.length, 1, 'an immediate send goes in the same turn');
  await api.flushActivity();
  assert.deepEqual(calls, [{ url: '/api/block/b1/activity', method: 'PATCH', body, keepalive: true }]);
});

test('study sends are gathered for two seconds and merged by question', async () => {
  const A2 = { itemId: 'q1', rev: 2 };
  {
    const { calls, fake } = recorder();
    const timers = handTimers();
    const api = loadApi(fake, null, just(timers));
    api.syncActivity('b1', { items: [Q1] });
    api.syncActivity('b1', { items: [A2, Q2] });
    assert.equal(calls.length, 0, 'a study send waits');
    assert.deepEqual(timers.waiting(), [2000], 'one timer, of two seconds');
    await api.flushActivity();
    assert.deepEqual(calls.map((call) => call.body), [{ items: [A2, Q2] }]);
    assert.deepEqual(timers.waiting(), [], 'the send cleared the timer');
  }
  {
    // And the timer itself sends, with how the block ended kept from the
    // later of two bodies.
    const { calls, fake } = recorder();
    const timers = handTimers();
    const api = loadApi(fake, null, just(timers));
    api.syncActivity('b1', { items: [Q1], block: { endedBy: 'clock', secondsUsed: 1 } });
    api.syncActivity('b1', { items: [Q2], block: { endedBy: 'student', secondsUsed: 2 } });
    api.syncActivity('b1', { items: [A2] });
    timers.fire(2000);
    await api.flushActivity();
    assert.deepEqual(calls.map((call) => call.body),
      [{ items: [A2, Q2], block: { endedBy: 'student', secondsUsed: 2 } }]);
  }
});

test('one recording request at a time', async () => {
  const calls = [];
  let release;
  const api = loadApi(async (_url, opts) => {
    calls.push(JSON.parse(opts.body));
    if (calls.length === 1) await new Promise((resolve) => { release = resolve; });
    return fine;
  });
  api.syncActivity('b1', { items: [Q1] }, true);
  api.syncActivity('b1', { items: [{ itemId: 'q1', rev: 2 }, Q2] }, true);
  api.syncActivity('b1', { items: [{ itemId: 'q2', rev: 2 }] }, true);
  await settle();
  assert.equal(calls.length, 1, 'a second request went while the first was open');
  release();
  await api.flushActivity();
  assert.deepEqual(calls, [
    { items: [Q1] },
    { items: [{ itemId: 'q1', rev: 2 }, { itemId: 'q2', rev: 2 }] },
  ]);
});

test('a failed recording send does not throw and goes with the next one', async () => {
  const calls = [];
  const api = loadApi(async (_url, opts) => {
    calls.push(JSON.parse(opts.body));
    if (calls.length === 1) throw new TypeError('offline');
    return fine;
  });
  assert.doesNotThrow(() => api.syncActivity('b1', { items: [Q1] }, true));
  await settle();
  assert.equal(calls.length, 1, 'a failed send is not sent again by itself');
  await api.flushActivity();
  assert.deepEqual(calls[1], { items: [Q1] });
  await api.flushActivity();
  assert.equal(calls.length, 2, 'once delivered it is not sent again');
});

test('what gathers while offline goes as one body', async () => {
  const calls = [];
  let online = false;
  const api = loadApi(async (_url, opts) => {
    calls.push(JSON.parse(opts.body));
    if (!online) throw new TypeError('offline');
    return fine;
  });
  for (const record of [Q1, Q2, Q3]) {
    api.syncActivity('b1', { items: [record] }, true);
    await api.flushActivity();
  }
  const before = calls.length;
  online = true;
  await api.flushActivity();
  assert.equal(calls.length, before + 1);
  assert.deepEqual(calls.at(-1), { items: [Q1, Q2, Q3] });
});

// The fetch for these two never answers a recording, and the timers are
// fired by hand, so the twenty-second timer never gives up on it either.
// Anything that waited for a recording would then wait for ever (measured
// 2026-11-15 with flush() made to wait: the file hung, it did not fail), so
// what must not wait is given one second, and says what it was if it does.
function within(promise, what) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} waited for a recording that never answers`)), 1000);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}
function neverRecorded() {
  const calls = [];
  const timers = handTimers();
  const api = loadApi((url, opts = {}) => {
    calls.push({ url, method: opts.method ?? 'GET' });
    if (url.endsWith('/activity')) return new Promise(() => {});
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) });
  }, null, just(timers));
  return { api, calls };
}

test('the answer flush never waits for a recording', async () => {
  const { api, calls } = neverRecorded();
  api.syncActivity('b1', { items: [Q1] }, true);
  api.syncActivity('b1', { items: [Q2] });
  await within(api.syncResponse('b1', 'q1', { chosen: 'B' }, true), 'an exam answer');
  api.syncResponse('b1', 'q2', { chosen: 'C' });
  await within(api.flush(), 'the answer flush');
  assert.deepEqual(calls.filter((call) => call.url.endsWith('/response')).length, 2);
  assert.equal(calls.filter((call) => call.url.endsWith('/activity')).length, 1,
    'the answer flush sent a recording');
});

test('ending or abandoning a block does not wait for a recording', async () => {
  const { api, calls } = neverRecorded();
  api.syncActivity('b1', { items: [Q1] }, true);
  await within(api.endBlock('b1', []), 'ending a block');
  await within(api.abandonBlock('b2'), 'abandoning a block');
  assert.deepEqual(calls.map((call) => call.url),
    ['/api/block/b1/activity', '/api/block/b1/end', '/api/block/b2/abandon']);
});

test('a recording request that never answers is given up after 20 seconds', async () => {
  const timers = handTimers();
  const calls = [];
  let release;
  const api = loadApi((_url, opts) => {
    calls.push(JSON.parse(opts.body));
    if (calls.length === 1) return new Promise((resolve) => { release = resolve; });
    return Promise.resolve(fine);
  }, null, just(timers));
  api.syncActivity('b1', { items: [Q1] }, true);
  assert.deepEqual(timers.waiting(), [20000]);
  api.syncActivity('b1', { items: [Q2] }, true);
  await settle();
  assert.equal(calls.length, 1, 'the second waits behind the first');
  timers.fire(20000);
  await api.flushActivity();
  assert.deepEqual(calls.slice(1), [{ items: [Q1, Q2] }], 'the record given up on goes again, with what came after');
  // The first request answering at last changes nothing.
  release(fine);
  await settle();
  await api.flushActivity();
  assert.equal(calls.length, 2);
  assert.deepEqual(timers.waiting(), []);
});

// A refusal is the server's answer to that body, and the same body would get
// the same answer. Kept, it would be sent again with every later record.
test('a record the server refuses for good is dropped, and one it could not take is kept', async () => {
  const sentFor = async (status) => {
    let calls = 0;
    const api = loadApi(async () => { calls += 1; return { ok: false, status, json: async () => ({ error: 'no' }) }; });
    api.syncActivity('b1', { items: [Q1] }, true);
    await api.flushActivity();
    await api.flushActivity();
    return calls;
  };
  for (const status of [400, 404, 409, 413]) assert.equal(await sentFor(status), 1, `${status} was sent again`);
  for (const status of [401, 408, 429, 500, 503]) assert.equal(await sentFor(status), 3, `${status} was not kept`);
});

test("one block's failing record does not hold up another block's", async () => {
  const calls = [];
  const api = loadApi(async (url) => {
    calls.push(url);
    if (url.includes('/b1/')) throw new TypeError('offline');
    return fine;
  }, null, just(handTimers()));
  api.syncActivity('b1', { items: [Q1] });
  api.syncActivity('b2', { items: [Q1] });
  await api.flushActivity();
  assert.deepEqual(calls, ['/api/block/b1/activity', '/api/block/b2/activity']);
});

test('coming back online sends what gathered, answers and recordings both', async () => {
  const listeners = {};
  const { calls, fake } = recorder();
  const api = loadApi(fake, null, {
    ...just(handTimers()), addEventListener: (name, listener) => { listeners[name] = listener; },
  });
  api.syncActivity('b1', { items: [Q1] });
  api.syncResponse('b1', 'q1', { chosen: 'B' });
  assert.equal(calls.length, 0);
  listeners.online();
  await api.flush();
  await api.flushActivity();
  assert.deepEqual(calls.map((call) => call.url).sort(), ['/api/block/b1/activity', '/api/block/b1/response']);
});

test('recording never throws into the exam, whatever it is handed', async () => {
  const api = loadApi(() => { throw new Error('fetch itself threw'); }, null, just(handTimers()));
  for (const body of [null, undefined, 7, 'x', {}, { items: 7 }, { items: [null, 7] }]) {
    assert.doesNotThrow(() => api.syncActivity('b1', body, true), JSON.stringify(body));
    assert.doesNotThrow(() => api.syncActivity('b1', body), JSON.stringify(body));
  }
  await api.flushActivity();
});

test('the signed-in shell resolves its active block and exam day in a single request', async () => {
  const seen = [];
  const api = loadApi(async (url, options) => {
    seen.push([url, options.method]);
    return { ok: true, json: async () => ({ blockId: null }) };
  });
  assert.deepEqual(await api.resumeWork(), { blockId: null });
  assert.deepEqual(seen, [['/api/block?resume=1', 'GET']]);
});

test('reasoning PATCH writes one item in edit order and keeps a failed draft for final submission', async () => {
  const revision = 'a'.repeat(64);
  const active = { blockId: 'b1', reasoningEdits: { q1: { revision, note: 'First thought' } } };
  const state = { get: () => active, acknowledgeReasoning(_block, id, sent) {
    if (active.reasoningEdits[id] === sent) delete active.reasoningEdits[id];
  } };
  const requests = [], replies = [];
  const api = loadApi((url, options) => new Promise(resolve => {
    requests.push({ url, body: JSON.parse(options.body) }); replies.push(resolve);
  }), null, { S1: { state } });
  const first = api.syncReasoning('b1', 'q1');
  active.reasoningEdits.q1 = { revision, note: 'Revised thought' };
  const second = api.syncReasoning('b1', 'q1');
  assert.equal(requests.length, 1);
  replies.shift()({ ok: true, json: async () => ({ saved: true }) });
  await first;
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requests[1], { url: '/api/block/b1/reasoning', body: { itemId: 'q1', revision, note: 'Revised thought' } });
  replies.shift()({ ok: false, status: 503, json: async () => ({}) });
  await second;
  assert.equal(active.reasoningEdits.q1.note, 'Revised thought');
  const retry = api.syncReasoning('b1', 'q1');
  replies.shift()({ ok: true, json: async () => ({ saved: true }) });
  await retry;
  assert.deepEqual(active.reasoningEdits, {});
});
