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

function loadApi(fetchImpl) {
  const win = { fetch: fetchImpl, setTimeout, clearTimeout };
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

test('endBlock posts to the block-scoped end path', async () => {
  const { calls, fake } = recorder({ ok: true, json: { results: [], score: { right: 0, total: 0 } } });
  await loadApi(fake).endBlock('abc');
  assert.equal(calls[0].url, '/api/block/abc/end');
  assert.equal(calls[0].method, 'POST');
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

test('flush with nothing queued is a no-op that still resolves', async () => {
  const { calls, fake } = recorder();
  await loadApi(fake).flush();
  assert.equal(calls.length, 0);
});

test('a non-ok response rejects for the direct calls', async () => {
  const api = loadApi(async () => ({ ok: false, status: 500, json: async () => ({}) }));
  await assert.rejects(() => api.createBlock(40), /500/);
});
