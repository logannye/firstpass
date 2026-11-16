// PATCH /api/block/[id]/activity, run as it is with stand-ins at its edges
// (no Next server, no database). What it holds: who may write a block's
// record, what is refused before the database is asked, and that only a
// cleaned record reaches the function that stores it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import * as core from '../../lib/exam/activity-core.ts';

const id = '00000000-0000-4000-8000-000000000001';
const ok = {
  itemId: 'q1', rev: 2, visits: [[0, 30], [300, 24]], answers: [[12, 'B'], [310, 'D']],
  marks: [[50, true]], struck: 2, highlights: 1, note: false, labs: 1, calc: 0,
};
const options = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, text: label }));

// A route with its own fakes. `world` is what the test sets; `seen` is what
// the route did.
function route(world = {}) {
  const seen = { clients: 0, tables: [], eq: [], inIds: [], rpc: [] };
  const state = {
    user: { id: 'owner' },
    block: { id, item_ids: ['q1', 'q2'], seconds: 900, status: 'active' },
    items: [{ id: 'q1', options }, { id: 'q2', options: options.slice(0, 4) }],
    rpc: { data: true, error: null },
    ...world,
  };
  const db = {
    from(table) {
      seen.tables.push(table);
      const query = {
        select() { return this; },
        eq(column, value) { seen.eq.push([table, column, value]); return this; },
        in(column, values) { seen.inIds.push([table, column, values]); return this; },
        // A read that fails gives no rows and says why, as the real client does.
        maybeSingle: async () => (table === 'blocks' && state.blockError
          ? { data: null, error: state.blockError }
          : { data: table === 'blocks' ? state.block : null, error: null }),
        then(resolve, reject) {
          return Promise.resolve(table === 'items' && state.itemsError
            ? { data: null, error: state.itemsError }
            : { data: table === 'items' ? state.items : [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
    rpc: async (name, args) => { seen.rpc.push([name, args]); return state.rpc; },
  };
  const { PATCH } = loadTypeScript(new URL('../../app/api/block/[id]/activity/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) } }) },
    '@/lib/exam/db': { serviceClient: () => { seen.clients += 1; return db; } },
    '@/lib/exam/activity-core': core,
  });
  const send = (body, blockId = id) => PATCH(
    new Request(`http://local.test/api/block/${blockId}/activity`, {
      method: 'PATCH', body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: blockId }) },
  );
  return { send, seen };
}

test('an id that is not a block id is refused before anything is read', async () => {
  const { send, seen } = route();
  const response = await send({ items: [ok] }, 'not-a-uuid');
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'no such block' });
  assert.equal(seen.clients, 0);
});

test('without a signed-in student nothing is read', async () => {
  const { send, seen } = route({ user: null });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'unauthenticated' });
  assert.equal(seen.clients, 0);
});

test("the block is looked up as the signed-in student's, and one that is not theirs does not exist", async () => {
  const { send, seen } = route({ block: null });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'no such block' });
  assert.deepEqual(seen.eq, [['blocks', 'id', id], ['blocks', 'user_id', 'owner']]);
  assert.equal(seen.rpc.length, 0);
});

test('an abandoned block takes no record', async () => {
  const { send, seen } = route({ block: { id, item_ids: ['q1', 'q2'], seconds: 900, status: 'abandoned' } });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: 'block is not open' });
  assert.equal(seen.rpc.length, 0);
});

test('a body that is not JSON, or is too long, is refused', async () => {
  const { send, seen } = route();
  const bad = await send('{ not json');
  assert.equal(bad.status, 400);
  assert.deepEqual(await bad.json(), { error: 'bad activity' });
  const long = await send(JSON.stringify({ items: [ok], pad: 'x'.repeat(262144) }));
  assert.equal(long.status, 413);
  assert.equal(seen.rpc.length, 0);
  // Just inside the limit is read.
  const body = JSON.stringify({ items: [ok], pad: '' });
  const inside = await send(body.replace('"pad":""', `"pad":"${'x'.repeat(262144 - body.length)}"`));
  assert.equal(inside.status, 200);
});

test('a valid record reaches the function that stores it, cleaned, once', async () => {
  const { send, seen } = route();
  const response = await send({ items: [{ ...ok, text: 'SECRET' }], other: 'SECRET' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, stored: 1 });
  assert.deepEqual(seen.rpc, [['save_block_activity', { p_block_id: id, p_user_id: 'owner', p_items: [ok], p_block: null }]]);
  // The option letters come from the bank, for the questions named and no others.
  assert.deepEqual(seen.inIds, [['items', 'id', ['q1']]]);
});

test('how the block ended is passed on with the records', async () => {
  const { send, seen } = route();
  const response = await send({ items: [], block: { endedBy: 'student', secondsUsed: 512 } });
  assert.deepEqual(await response.json(), { ok: true, stored: 0 });
  assert.deepEqual(seen.rpc[0][1].p_block, { endedBy: 'student', secondsUsed: 512 });
  assert.deepEqual(seen.rpc[0][1].p_items, []);
});

test('a body with nothing left after cleaning stores nothing and says so', async () => {
  const { send, seen } = route();
  for (const body of [{ items: [{ ...ok, itemId: 'q9' }] }, { items: [{ ...ok, struck: 27 }] }, {}, [], 7, null]) {
    const response = await send(body);
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.deepEqual(await response.json(), { ok: true, stored: 0 });
  }
  assert.equal(seen.rpc.length, 0);
});

test('a record the database refuses, or cannot take, is not reported as stored', async () => {
  const refused = await route({ rpc: { data: false, error: null } }).send({ items: [ok] });
  assert.equal(refused.status, 409);
  assert.deepEqual(await refused.json(), { error: 'block is not open' });
  const failed = await route({ rpc: { data: null, error: { message: 'PRIVATE DETAIL' } } }).send({ items: [ok] });
  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), { error: 'could not save' });
});

test('an ended block still reaches the function, which judges the 120 seconds', async () => {
  const { send, seen } = route({ block: { id, item_ids: ['q1', 'q2'], seconds: 900, status: 'ended' } });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 200);
  assert.equal(seen.rpc.length, 1);
});

// The browser drops a recording that is refused (a 4xx) and counts one that
// is answered 200 as delivered. So a read that failed must be neither: it is
// a 500, which the browser keeps and sends again.
test('a block that could not be read is a failure to try again, not "no such block"', async () => {
  const { send, seen } = route({ blockError: { message: 'connection reset' } });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'could not save' });
  assert.deepEqual(seen.rpc, [], 'nothing is stored for a block that was not read');
});

test('options that could not be read are a failure to try again, not a record with its answers dropped', async () => {
  const { send, seen } = route({ itemsError: { message: 'connection reset' } });
  const response = await send({ items: [ok] });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'could not save' });
  assert.deepEqual(seen.rpc, [], 'a record cleaned without its options would be stored, or dropped as delivered');
});
