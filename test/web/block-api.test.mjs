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
  // An allowlist, not a denylist: the three fields every item has, plus the
  // three presentation fields publicItem() in app/api/block/route.ts adds when
  // an item carries them (an exhibit, a lab table or chart in the stem, the
  // column headings of an option table). Anything else is a leak: `answer`,
  // and also `system`, `competency` and `disciplines`, which tell an examinee
  // what an item is testing.
  const OPTIONAL = ['media', 'optionHeaders', 'stemBlocks'];
  for (const it of block.items) {
    assert.deepEqual(
      Object.keys(it).sort().filter((k) => !OPTIONAL.includes(k)),
      ['id', 'options', 'stem'],
      `unexpected fields on item ${it.id}: ${Object.keys(it)}`
    );
    for (const o of it.options) {
      assert.deepEqual(
        Object.keys(o).sort().filter((k) => k !== 'cells'),
        ['label', 'text'],
        `unexpected fields on an option of ${it.id}: ${Object.keys(o)}`
      );
    }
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

test('a response is stored and reveals nothing about correctness', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  const item = block.items[0];

  const res = await fetch(`${BASE}/api/block/${block.blockId}/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: item.id, chosen: 'A', marked: true }),
  });
  const body = await res.text();
  assert.equal(res.status, 200, `PATCH returned ${res.status}: ${body.slice(0, 160)}`);
  assert.doesNotMatch(body, /correct|answer/i,
    'the response endpoint leaked grading information mid-block');
});

test('a response cannot be written to a block the user does not own', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  // A syntactically valid uuid that is not this user's block.
  const res = await fetch(`${BASE}/api/block/00000000-0000-0000-0000-000000000000/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: block.items[0].id, chosen: 'B' }),
  });
  assert.equal(res.status, 404, `writing to a foreign block returned ${res.status}`);
  // A missing route also 404s, so a bare status check here passes before the
  // route exists and proves nothing. Require the route's own JSON refusal.
  const body = await res.json().catch(() => null);
  assert.deepEqual(body, { error: 'no such block' },
    `expected the route's JSON refusal, got ${JSON.stringify(body)?.slice(0, 120)}`);
});

test('a response for an item outside the block is refused', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  const res = await fetch(`${BASE}/api/block/${block.blockId}/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: 'not-in-this-block', chosen: 'B' }),
  });
  assert.equal(res.status, 400, `an out-of-block item returned ${res.status}`);
});

test('ending a block returns the key, and only then', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  // The final snapshot is authoritative even when the debounced PATCH never
  // arrived (offline, or still in flight when End Block was confirmed).
  const res = await fetch(`${BASE}/api/block/${block.blockId}/end`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ responses: [{ itemId: block.items[0].id, chosen: 'A', marked: true }] }),
  });
  const text = await res.text();
  assert.equal(res.status, 200, `end returned ${res.status}: ${text.slice(0, 160)}`);
  const out = JSON.parse(text);

  assert.equal(out.results.length, 10, `expected 10 results, got ${out.results.length}`);
  assert.equal(out.score.total, 10);
  // The key is one of that item's own option labels. Not /^[A-E]$/: Step 1
  // items run to more than five options, and the bank's keys run to F.
  const labels = Object.fromEntries(block.items.map((it) => [it.id, it.options.map((o) => o.label)]));
  for (const r of out.results) {
    assert.ok(labels[r.itemId].includes(r.answer),
      `${r.itemId}: key ${JSON.stringify(r.answer)} is not one of its options ${labels[r.itemId].join('')}`);
  }

  const answered = out.results.find((r) => r.itemId === block.items[0].id);
  assert.equal(answered.chosen, 'A');
  assert.equal(answered.correct, answered.answer === 'A');

  // The answer key prints each option's wording beside its letter, and the
  // rows come back in the order the block was served: row 7 is item 7.
  assert.deepEqual(out.results.map((r) => r.itemId), block.items.map((it) => it.id));
  const wording = Object.fromEntries(block.items.map((it) =>
    [it.id, Object.fromEntries(it.options.map((o) => [o.label, o.text]))]));
  for (const r of out.results) {
    assert.ok(r.answerText, `${r.itemId}: the key has no wording`);
    assert.equal(r.answerText, wording[r.itemId][r.answer], `${r.itemId}: the key's wording is another option's`);
    assert.equal(r.chosenText, r.chosen == null ? null : wording[r.itemId][r.chosen]);
  }
  assert.equal(answered.chosenText, wording[answered.itemId].A);
});

test('grading is idempotent', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  const again = await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  assert.equal(again.status, 200, 'a second end call failed');
  assert.equal((await again.json()).results.length, 10);
});

test('concurrent Study final snapshots have one immutable winner', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  const itemIds = block.items.slice(0, 2).map((item) => item.id);
  const snapshot = (chosen) => ({
    responses: itemIds.map((itemId) => ({ itemId, chosen, marked: chosen === 'A' })),
  });
  const finish = (chosen) => fetch(`${BASE}/api/block/${block.blockId}/end`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot(chosen)),
  });

  const [a, b] = await Promise.all([finish('A'), finish('B')]);
  assert.deepEqual([a.status, b.status], [200, 200]);

  // A third, sequential call is a retry, not permission to replace the winner.
  const retry = await finish('C');
  assert.equal(retry.status, 200);
  const results = (await retry.json()).results.filter((row) => itemIds.includes(row.itemId));
  const choices = results.map((row) => row.chosen).sort().join('');
  assert.ok(choices === 'AA' || choices === 'BB', `snapshots interleaved or changed: ${choices}`);
});

test('a final snapshot wins against a racing debounced PATCH', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  const itemId = block.items[0].id;

  const [ended, patched] = await Promise.all([
    fetch(`${BASE}/api/block/${block.blockId}/end`, {
      method: 'POST',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ responses: [{ itemId, chosen: 'A', marked: true }] }),
    }),
    fetch(`${BASE}/api/block/${block.blockId}/response`, {
      method: 'PATCH',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, chosen: 'B', marked: false }),
    }),
  ]);
  assert.equal(ended.status, 200);
  assert.ok(patched.status === 200 || patched.status === 409, `PATCH returned ${patched.status}`);

  const retry = await fetch(`${BASE}/api/block/${block.blockId}/end`, {
    method: 'POST', headers: { cookie },
  });
  const result = (await retry.json()).results.find((row) => row.itemId === itemId);
  assert.equal(result.chosen, 'A', 'a racing PATCH replaced the sealed final response');
});

test('an ended block is no longer the active block', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  const active = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(active.blockId ?? null, null, 'an ended block is still active');
});

// Moved here from Task 3: this asserts the endpoint THIS task builds.
test('GET /api/block returns null after abandon', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);

  const res = await fetch(`${BASE}/api/block/${block.blockId}/abandon`, { method: 'POST', headers: { cookie } });
  assert.equal(res.status, 200, `abandon returned ${res.status}`);

  const after = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(after.blockId ?? null, null, 'a block survived abandon');
});

test('an abandoned block refuses further responses', { skip }, async () => {
  const cookie = await session();
  const block = await freshBlock(cookie, 10);
  await fetch(`${BASE}/api/block/${block.blockId}/abandon`, { method: 'POST', headers: { cookie } });

  const res = await fetch(`${BASE}/api/block/${block.blockId}/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: block.items[0].id, chosen: 'C' }),
  });
  assert.equal(res.status, 409, `writing to an abandoned block returned ${res.status}`);
});
