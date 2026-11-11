// Gates blockplan.planExamBlock — the selection Exam Mode's fourteen blocks
// come from. app/api/block/route.ts reaches it through lib/exam/plan.ts, which
// adds nothing but the specification; what runs here is what runs there.
//
// Why this file exists: before it, nothing drove a whole day. Each block was
// planned on its own by plan(), whose 20-item apportionment asks for the same
// seats every time, and fourteen of those want more Gastrointestinal items
// than a bank apportioned for 280 holds. The unused pool ran dry at block 12
// and the route answered 409. Every per-block test passed throughout.
//
// So every test here drives fourteen blocks, feeding each block the blocks
// before it exactly as the route does, across many seeds.
//
// Two banks are always tested, so that neither regime can go unexercised by
// whatever size data/questions.js happens to be:
//
//   FULL   280 items built from the specification's own apportionment. The
//          day must be 280 distinct items.
//   the shipped bank, data/questions.js. If it can supply a unique day it is
//          held to the FULL claims; if it cannot, to the recycling ones.
//
// The synthetic items carry an id, a system and a competency and nothing else:
// that is all the planner reads.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const blockplan = require('../../js/blockplan.js');
const sessionCore = require('../../lib/exam/session-core.js');

const REFERENCE = JSON.parse(readFileSync(join(root, 'reference/step1-specifications.json'), 'utf8'));

function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}
const SPEC = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');
const SHIPPED = loadWindowFile('data/questions.js', 'STEP1_QUESTIONS');

const { blocks: BLOCKS, blockSize: SIZE } = blockplan.EXAM_DAY;
const DAY = BLOCKS * SIZE;
const SYSTEMS = Object.keys(SPEC.systems);
const DAY_SEATS = blockplan.apportion(SPEC.systems, DAY);
const BLOCK_SEATS = blockplan.apportion(SPEC.systems, SIZE);
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

const countBy = (items, field) => items.reduce((a, q) => {
  a[q[field]] = (a[q[field]] || 0) + 1;
  return a;
}, {});

// Drives a day the way the route does: block n is planned from the bank and
// the item ids of blocks 1..n-1. Returns the blocks as arrays of items.
function driveDay(bank, seed, { prior = [], day } = {}) {
  const rng = blockplan.seededRng(seed);
  const served = prior.map((ids) => ids.slice());
  const out = [];
  const total = day ? day.blocks : BLOCKS;
  while (served.length < total) {
    const block = blockplan.planExamBlock(bank, served, SPEC, rng, day);
    served.push(block.map((q) => q.id));
    out.push(block);
  }
  return out;
}

// A bank of `n` items apportioned the way test/unit/questions.test.mjs
// requires of the shipped one: system counts are the apportionment of n, every
// Communication item sits in Social Sciences and every Practice-based Learning
// item in Biostatistics, and Patient Care: Diagnosis is spread over the other
// systems in proportion to their size.
function syntheticBank(n, prefix = 's') {
  const systems = blockplan.apportion(SPEC.systems, n);
  const competencies = blockplan.apportion(SPEC.competencies, n);
  const clinical = SYSTEMS.filter((k) => k !== 'social-sciences' && k !== 'biostat-epi');
  const diagnosis = blockplan.apportion(
    Object.fromEntries(clinical.map((k) => [k, { min: systems[k], max: systems[k] }])),
    competencies['patient-care-diagnosis']);
  const bank = [];
  for (const system of SYSTEMS) {
    for (let i = 0; i < systems[system]; i++) {
      const competency = system === 'social-sciences' ? 'communication'
        : system === 'biostat-epi' ? 'practice-based-learning'
        : i < diagnosis[system] ? 'patient-care-diagnosis' : 'medical-knowledge';
      bank.push({ id: `${prefix}${String(bank.length + 1).padStart(3, '0')}`, system, competency });
    }
  }
  return bank;
}

// Whether a bank can supply a day with no repeat: every system holds at least
// the items the day's apportionment takes from it.
function suppliesUniqueDay(bank) {
  const have = countBy(bank, 'system');
  return SYSTEMS.every((k) => (have[k] || 0) >= DAY_SEATS[k]);
}

// Whether every system can always fill its own seats, by recycling if need
// be. A system's items from the previous block are off limits, so it needs
// enough for two consecutive blocks at its largest per-block count. A bank
// that fails this (one Human Development item, wanted in back-to-back blocks)
// has to lend a seat to another system, and the day's mix is then not exact.
function recyclesWithinSystem(bank) {
  const have = countBy(bank, 'system');
  return SYSTEMS.every((k) => (have[k] || 0) >= 2 * Math.ceil(DAY_SEATS[k] / BLOCKS));
}

const FULL = syntheticBank(DAY);

// --- the fixtures themselves --------------------------------------------------

test('the day is the published form: 14 blocks of 20, the same day the session clock runs', () => {
  const form = REFERENCE._form.on_or_after_2026_05_14;
  assert.deepEqual(blockplan.EXAM_DAY, { blocks: form.blocks, blockSize: form.maxItemsPerBlock });
  assert.equal(sessionCore.POLICY.blockCount, BLOCKS, 'lib/exam/session-core.js runs a different number of blocks');
  assert.equal(sessionCore.POLICY.blockSize, SIZE, 'lib/exam/session-core.js runs a different block size');
});

test('the synthetic full bank is 280 items apportioned exactly as the specification says', () => {
  assert.equal(FULL.length, DAY);
  assert.equal(new Set(FULL.map((q) => q.id)).size, DAY);
  assert.deepEqual(countBy(FULL, 'system'), DAY_SEATS);
  assert.deepEqual(countBy(FULL, 'competency'), blockplan.apportion(SPEC.competencies, DAY));
  assert.ok(suppliesUniqueDay(FULL));
});

// The failure this file exists for, pinned so the reason for the day planner
// stays checkable: fourteen plan() blocks need more of five systems than a
// bank apportioned for the day holds, and never touch Human Development.
test('fourteen independently planned 20-item blocks cannot be drawn from a 280-item bank', () => {
  const short = SYSTEMS.filter((k) => BLOCKS * BLOCK_SEATS[k] > DAY_SEATS[k]).sort();
  assert.deepEqual(short, ['cardiovascular', 'gastrointestinal', 'multisystem',
    'reproductive-endocrine', 'respiratory-renal']);
  assert.equal(BLOCK_SEATS['human-development'], 0);
  assert.equal(DAY_SEATS['human-development'], 5);

  const rng = blockplan.seededRng(1);
  const used = new Set();
  let failedAt = 0;
  for (let b = 1; b <= BLOCKS && !failedAt; b++) {
    const unused = FULL.filter((q) => !used.has(q.id));
    try {
      for (const q of blockplan.plan(unused, SIZE, SPEC, rng)) used.add(q.id);
    } catch (e) {
      assert.match(e.message, /system gastrointestinal needs 2 .* bank has 0/);
      failedAt = b;
    }
  }
  assert.equal(failedAt, 12, 'Gastrointestinal holds 22 items and each block takes 2: block 12 finds none');
});

// --- claims that hold on every bank ------------------------------------------

function assertWellFormedDay(blocks, bank, label) {
  const inBank = new Set(bank.map((q) => q.id));
  assert.equal(blocks.length, BLOCKS, `${label}: a day is ${BLOCKS} blocks`);
  blocks.forEach((block, b) => {
    const at = `${label}, block ${b + 1}`;
    const ids = block.map((q) => q.id);
    assert.equal(block.length, SIZE, `${at}: every block is exactly ${SIZE} items`);
    assert.equal(new Set(ids).size, SIZE, `${at}: an item appears twice in one block`);
    for (const id of ids) assert.ok(inBank.has(id), `${at}: ${id} is not in the bank`);
    if (b > 0) {
      const previous = new Set(blocks[b - 1].map((q) => q.id));
      assert.deepEqual(ids.filter((id) => previous.has(id)), [],
        `${at}: repeats an item from the block just before it`);
    }
    const runs = block.filter((q, j) => j > 0 && q.system === block[j - 1].system);
    assert.deepEqual(runs.map((q) => q.id), [], `${at}: two consecutive items from one system`);
  });
}

// The system mix. Per block: the floor or the ceiling of the day's quota for
// that system (22 Gastrointestinal items over 14 blocks is 1 or 2 a block),
// which is never more than one item from plan()'s 20-item block. Per day: the
// apportionment of 280, exactly — which is what serves Human Development.
function assertDaySystemMix(blocks, label) {
  blocks.forEach((block, b) => {
    const counts = countBy(block, 'system');
    for (const k of SYSTEMS) {
      const got = counts[k] || 0;
      const lo = Math.floor(DAY_SEATS[k] / BLOCKS), hi = Math.ceil(DAY_SEATS[k] / BLOCKS);
      assert.ok(got === lo || got === hi,
        `${label}, block ${b + 1}, ${k}: ${got} items, the day's quota allows ${lo} or ${hi}`);
      assert.ok(Math.abs(got - BLOCK_SEATS[k]) <= 1,
        `${label}, block ${b + 1}, ${k}: ${got} items, a 20-item block apportions ${BLOCK_SEATS[k]}`);
    }
  });
  assert.deepEqual(countBy(blocks.flat(), 'system'), DAY_SEATS,
    `${label}: the fourteen blocks do not sum to the apportionment of ${DAY}`);
}

// Recycling. Walks the day in order and checks every item served a second
// time against the state of its system at that moment.
function assertRecyclesLeastRecentlyUsed(blocks, bank, label) {
  const bySystem = {};
  for (const q of bank) (bySystem[q.system] = bySystem[q.system] || []).push(q.id);
  const lastUsed = new Map();
  blocks.forEach((block, b) => {
    const mine = new Set(block.map((q) => q.id));
    for (const q of block) {
      if (!lastUsed.has(q.id)) continue;                  // first time served
      const peers = bySystem[q.system];
      const at = `${label}, block ${b + 1}: ${q.id} (${q.system}) is served again`;
      // Only a system that has run out recycles: every item it holds has
      // been served before, or is being served for the first time right now.
      const unseen = peers.filter((id) => !lastUsed.has(id) && !mine.has(id));
      assert.deepEqual(unseen, [], `${at} while its system still has unseen items`);
      // And it takes its least recently used: nothing passed over was staler.
      // Items in the previous block are not candidates at all.
      const staler = peers.filter((id) =>
        !mine.has(id) && lastUsed.get(id) < lastUsed.get(q.id));
      assert.deepEqual(staler, [], `${at} while a less recently used item was passed over`);
    }
    for (const q of block) lastUsed.set(q.id, b);
  });
}

// Competency, on a day with no recycling. Same form of claim as
// test/unit/blockplan.test.mjs makes for one block: every cell is inside its
// published range, or is one no whole number of items could satisfy at 20.
function assertCompetencyInRange(blocks, label) {
  blocks.forEach((block, b) => {
    const counts = countBy(block, 'competency');
    for (const [k, cell] of Object.entries(SPEC.competencies)) {
      const lo = Math.ceil((cell.min * SIZE) / 100), hi = Math.floor((cell.max * SIZE) / 100);
      if (lo > hi) continue;
      const got = counts[k] || 0;
      assert.ok(got >= lo && got <= hi,
        `${label}, block ${b + 1}, ${k}: ${got} of ${SIZE}, published range allows ${lo}-${hi}`);
    }
  });
}

// --- a bank that can supply the day ------------------------------------------

function assertUniqueDay(bank, name) {
  for (const seed of SEEDS) {
    const label = `${name}, seed ${seed}`;
    const blocks = driveDay(bank, seed);
    assertWellFormedDay(blocks, bank, label);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, DAY,
      `${label}: the day repeats an item`);
    assertDaySystemMix(blocks, label);
    assertCompetencyInRange(blocks, label);
  }
}

test('a 280-item bank gives fourteen blocks of 20 with no item repeated in the day', () => {
  assertUniqueDay(FULL, 'synthetic 280');
});

test('a day serves Human Development, which no single 20-item block has a seat for', () => {
  for (const seed of SEEDS) {
    const served = driveDay(FULL, seed).flat().filter((q) => q.system === 'human-development');
    assert.equal(served.length, 5, `seed ${seed}`);
  }
});

test('a larger bank still gives a unique day with the day\'s system mix', () => {
  const big = syntheticBank(420, 'b');
  for (const seed of SEEDS.slice(0, 50)) {
    const blocks = driveDay(big, seed);
    assertWellFormedDay(blocks, big, `synthetic 420, seed ${seed}`);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, DAY);
    assertDaySystemMix(blocks, `synthetic 420, seed ${seed}`);
  }
});

// Nothing about the day is stored: block n is derived from blocks 1..n-1. So
// a session whose first blocks were planned some other way — here, by the old
// per-block plan() — is simply continued from wherever it stands.
test('a day begun by the per-block planner is finished without a repeat', () => {
  for (const seed of SEEDS.slice(0, 50)) {
    const rng = blockplan.seededRng(1000 + seed);
    const used = new Set(), prior = [];
    for (let b = 0; b < 5; b++) {
      const ids = blockplan.plan(FULL.filter((q) => !used.has(q.id)), SIZE, SPEC, rng).map((q) => q.id);
      ids.forEach((id) => used.add(id));
      prior.push(ids);
    }
    const rest = driveDay(FULL, seed, { prior });
    assert.equal(rest.length, BLOCKS - 5);
    const all = prior.flat().concat(rest.flat().map((q) => q.id));
    assert.equal(new Set(all).size, DAY, `seed ${seed}: the continued day repeats an item`);
    assert.deepEqual(countBy(all.map((id) => FULL.find((q) => q.id === id)), 'system'), DAY_SEATS,
      `seed ${seed}: the continued day does not sum to the apportionment`);
  }
});

test('the day planner is not tied to 14 x 20: seven blocks of 40 also come out unique', () => {
  const day = { blocks: 7, blockSize: 40 };
  for (const seed of SEEDS.slice(0, 50)) {
    const blocks = driveDay(FULL, seed, { day });
    assert.equal(blocks.length, 7);
    for (const block of blocks) assert.equal(block.length, 40);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, DAY);
    for (const block of blocks) {
      const counts = countBy(block, 'system');
      for (const k of SYSTEMS) {
        const got = counts[k] || 0;
        assert.ok(got === Math.floor(DAY_SEATS[k] / 7) || got === Math.ceil(DAY_SEATS[k] / 7),
          `seed ${seed}, ${k}: ${got} of 40`);
      }
    }
  }
});

// --- a bank that cannot ------------------------------------------------------

// One system short, by five items. Everything else must stay unique.
test('a bank short in one system recycles that system only, least recently used first', () => {
  let dropped = 0;
  const bank = FULL.filter((q) => q.system !== 'gastrointestinal' || ++dropped > 5);
  assert.equal(bank.length, DAY - 5);
  for (const seed of SEEDS) {
    const label = `275 items, seed ${seed}`;
    const blocks = driveDay(bank, seed);
    assertWellFormedDay(blocks, bank, label);
    assertDaySystemMix(blocks, label);
    assertRecyclesLeastRecentlyUsed(blocks, bank, label);
    const times = countBy(blocks.flat(), 'id');
    const repeated = blocks.flat().filter((q) => times[q.id] > 1);
    assert.deepEqual([...new Set(repeated.map((q) => q.system))], ['gastrointestinal'],
      `${label}: only the short system may repeat`);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, DAY - 5,
      `${label}: every item in the bank is served before anything is served twice`);
  }
});

test('a 120-item bank still runs all fourteen blocks, recycling least recently used', () => {
  const bank = syntheticBank(120, 'm');
  assert.equal(suppliesUniqueDay(bank), false);
  assert.equal(recyclesWithinSystem(bank), true);
  for (const seed of SEEDS) {
    const label = `synthetic 120, seed ${seed}`;
    const blocks = driveDay(bank, seed);                   // must not throw
    assertWellFormedDay(blocks, bank, label);
    assertDaySystemMix(blocks, label);
    assertRecyclesLeastRecentlyUsed(blocks, bank, label);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, 120,
      `${label}: the whole bank is served before the day ends`);
  }
});

// Sixty items leave Human Development with one. When the day deals it a seat
// in back-to-back blocks the second cannot be filled from its own system, and
// goes to another. The block is still full and still repeats nothing from the
// block before; the exact day mix is the claim that is given up.
test('a 60-item bank, with a one-item system, still runs all fourteen blocks', () => {
  const bank = syntheticBank(60, 'x');
  assert.equal(countBy(bank, 'system')['human-development'], 1);
  assert.equal(recyclesWithinSystem(bank), false);
  let lent = 0;
  for (const seed of SEEDS) {
    const blocks = driveDay(bank, seed);                   // must not throw
    assertWellFormedDay(blocks, bank, `synthetic 60, seed ${seed}`);
    assert.equal(new Set(blocks.flat().map((q) => q.id)).size, 60);
    const total = countBy(blocks.flat(), 'system');
    for (const k of SYSTEMS) {
      assert.ok(Math.abs((total[k] || 0) - DAY_SEATS[k]) <= 2,
        `seed ${seed}, ${k}: ${total[k] || 0} over the day, apportionment says ${DAY_SEATS[k]}`);
    }
    if ((total['human-development'] || 0) < DAY_SEATS['human-development']) lent++;
  }
  assert.ok(lent > 0, 'no seed dealt Human Development back-to-back seats: this fixture no longer reaches the lending path');
});

// A system the bank does not hold at all cannot fill its seats by recycling.
// The block is still served full; the seat goes to another system.
test('a bank missing a whole system still serves fourteen full blocks', () => {
  const bank = FULL.filter((q) => q.system !== 'cardiovascular');
  for (const seed of SEEDS.slice(0, 50)) {
    const blocks = driveDay(bank, seed);
    assertWellFormedDay(blocks, bank, `no cardiovascular, seed ${seed}`);
  }
});

test('an item retired after it was served does not derail the rest of the day', () => {
  for (const seed of SEEDS.slice(0, 50)) {
    const first = driveDay(FULL, seed).slice(0, 6).map((b) => b.map((q) => q.id));
    const retired = new Set(first.flat().filter((_, i) => i % 7 === 0));
    const bank = FULL.filter((q) => !retired.has(q.id));
    const rest = driveDay(bank, seed + 1, { prior: first });
    assert.equal(rest.length, BLOCKS - 6);
    for (const block of rest) {
      assert.equal(block.length, SIZE);
      assert.equal(new Set(block.map((q) => q.id)).size, SIZE);
      for (const q of block) assert.ok(!retired.has(q.id), `${q.id} was retired`);
    }
  }
});

// The one thing the planner refuses: a block that could only be filled by
// repeating the block before it. 40 items is the smallest bank that can
// alternate; 39 cannot.
test('the only refusal is a bank too small to avoid repeating the previous block', () => {
  const forty = syntheticBank(40, 't');
  for (const seed of SEEDS.slice(0, 50)) {
    assertWellFormedDay(driveDay(forty, seed), forty, `40 items, seed ${seed}`);
  }
  const thirtyNine = forty.slice(0, 39);
  const first = blockplan.planExamBlock(thirtyNine, [], SPEC, blockplan.seededRng(1));
  assert.equal(first.length, SIZE, 'the first block has no previous block to avoid');
  assert.throws(
    () => blockplan.planExamBlock(thirtyNine, [first.map((q) => q.id)], SPEC, blockplan.seededRng(1)),
    /a block needs 20 items that were not in the previous block, bank has 19/);
  assert.throws(() => blockplan.planExamBlock(FULL, [], null), /spec with systems and competencies/);
});

// --- the shipped bank --------------------------------------------------------

// Whichever regime data/questions.js is in, it is held to that regime's whole
// claim. Both regimes are also gated above on synthetic banks, so this test
// changing sides when the bank grows cannot leave either one untested.
test(`data/questions.js (${SHIPPED.length} items) drives a full fourteen-block day`, () => {
  if (suppliesUniqueDay(SHIPPED)) {
    assertUniqueDay(SHIPPED, 'data/questions.js');
    return;
  }
  assert.ok(recyclesWithinSystem(SHIPPED),
    'a system holds too few items to fill two consecutive blocks from its own pool');
  for (const seed of SEEDS) {
    const label = `data/questions.js, seed ${seed}`;
    const blocks = driveDay(SHIPPED, seed);                // must not throw
    assertWellFormedDay(blocks, SHIPPED, label);
    assertDaySystemMix(blocks, label);
    assertRecyclesLeastRecentlyUsed(blocks, SHIPPED, label);
  }
});

// --- the sampler -------------------------------------------------------------

// Without these, a planner that ignored its rng would satisfy everything
// above with the same day every time.
test('days differ between seeds, and one seed always gives the same day', () => {
  const signature = (seed) => driveDay(FULL, seed).map((b) => b.map((q) => q.id).join(',')).join('|');
  assert.equal(new Set(SEEDS.map(signature)).size, SEEDS.length, 'two seeds produced the same day');
  assert.equal(signature(99), signature(99));
  const mixes = new Set(SEEDS.map((seed) =>
    driveDay(FULL, seed).map((b) => (countBy(b, 'system')['human-development'] || 0)).join('')));
  assert.ok(mixes.size > 20, 'Human Development lands in the same blocks every day');
});

test('across 200 days every item of the full bank turns up in the first block', () => {
  const firstBlock = new Set();
  for (const seed of SEEDS) for (const q of driveDay(FULL, seed)[0]) firstBlock.add(q.id);
  const never = FULL.map((q) => q.id).filter((id) => !firstBlock.has(id));
  assert.deepEqual(never, [], `never served in block 1 across ${SEEDS.length} days`);
});

test('the default rng is Math.random, so the route gets a fresh day without asking', () => {
  const real = Math.random;
  let calls = 0;
  Math.random = () => { calls++; return real(); };
  try { blockplan.planExamBlock(FULL, [], SPEC); } finally { Math.random = real; }
  assert.ok(calls > 0);
});

// --- the route ---------------------------------------------------------------

// The route is exercised end to end by test/web; this pins the seam, so that
// a route which went back to planning one block from a pre-filtered pool —
// the shape of the original defect — fails here without a server.
test('the route plans the day: it passes the whole bank and the prior blocks', () => {
  const route = readFileSync(join(root, 'app/api/block/route.ts'), 'utf8');
  const plan = readFileSync(join(root, 'lib/exam/plan.ts'), 'utf8');
  assert.match(route, /planExamBlock\(bank, priorBlocks\)/);
  assert.match(route, /\.order\('block_index', \{ ascending: true \}\)/,
    'prior blocks must reach the planner oldest first: the last one is "the previous block"');
  assert.match(plan, /blockplan\.planExamBlock\(bank, priorBlocks, loadSpec\(\)\)/);
  assert.match(plan, /EXAM_BLOCK_SIZE: number = blockplan\.EXAM_DAY\.blockSize/);
});
