// The block API. The load-bearing assertion is that `answer` never appears in
// a payload — asserted on the RESPONSE BODY, not on "we called a strip
// function", because a strip function that silently no-ops would pass that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, haveEnv } from './session.mjs';

// This file's OWN user — see the warning in session.mjs.
const EMAIL = 'firstpass-block-test@mailinator.com';
const session = () => sessionFor(EMAIL);

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';


// Clears active blocks through the SERVICE KEY, not through /abandon.
// The first version called /api/block/:id/abandon, which does not exist until
// a later task — the call 404'd silently, the stale block survived, and the
// next POST resumed it instead of creating one. A test fixture must not depend
// on the endpoint set it is helping to build.
async function clearActiveBlocks() {
  const id = await userIdFor(EMAIL);
  const res = await fetch(`${URL_}/rest/v1/blocks?user_id=eq.${id}&status=eq.active`,
    { method: 'DELETE', headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
  assert.ok(res.ok, `could not clear blocks: ${res.status}`);
}

async function freshBlock(cookie, size = 40) {
  await clearActiveBlocks();
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ size }),
  });
  // Read the body ONCE. `assert.equal(..., `...${await res.text()}`)` evaluates
  // its message eagerly, so it consumed the body even when the assertion passed
  // and every later res.json() threw "Body is unusable".
  const text = await res.text();
  assert.equal(res.status, 200, `POST /api/block returned ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

test('POST /api/block returns a full block at the right clock', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 40);

  assert.ok(block.blockId, 'no blockId returned');
  assert.equal(block.items.length, 40, `got ${block.items.length} items`);
  assert.equal(block.seconds, 3600, `40 items should be 3600s, got ${block.seconds}`);
});

test('NO payload carries an answer key', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  const raw = JSON.stringify(block);
  assert.doesNotMatch(raw, /"answer"/, 'an answer field reached the browser');
  for (const it of block.items) {
    assert.deepEqual(
      Object.keys(it).sort().filter((k) => k !== 'media'),
      ['id', 'options', 'stem'],
      `unexpected fields on item ${it.id}: ${Object.keys(it)}`
    );
  }
});

test('a second POST resumes rather than creating a second block', { skip }, async () => {
  const cookie = await session();
  const first = await freshBlock(cookie, 20);
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ size: 40 }),
  });
  const second = await res.json();
  assert.equal(second.blockId, first.blockId, 'a second active block was created');
  assert.equal(second.items.length, 20, 'the resumed block changed size');
});

test('GET /api/block returns the active block', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  const active = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(active.blockId, block.blockId);
  assert.equal(active.items.length, 10);
});

test('GET /api/block returns null when there is no active block', { skip }, async () => {
  const cookie = await session();
  await clearActiveBlocks();
  const after = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(after.blockId ?? null, null, 'GET reported a block that is not active');
});

// "null after /abandon" belongs to the task that BUILDS /abandon; asserting it
// here would make this task's suite depend on an endpoint it does not create.

test('the block holds 40 distinct items in a stable order', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 40);
  const ids = block.items.map((i) => i.id);
  assert.equal(new Set(ids).size, 40, 'the block contains duplicate items');

  // The stored order IS the plan — the arrangement that keeps two consecutive
  // items from sharing a system. A resume must return it unchanged.
  const again = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.deepEqual(again.items.map((i) => i.id), ids, 'resume reordered the block');
});

test('signed out, POST /api/block does not create anything', { skip }, async () => {
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ size: 40 }),
    redirect: 'manual',
  });
  assert.ok(res.status === 307 || res.status === 401,
    `unauthenticated POST returned ${res.status}`);
});
