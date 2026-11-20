// Gates planStudyBlock() in js/blockplan.js: a study block planned from the
// bank AND from what this student has already been given.
//
// test/unit/blockplan.test.mjs gates one block on its own. Everything here is
// about a student: a run of blocks, each planned from the ones before it. A
// student is simulated by feeding every block back in as history, which is
// exactly what the server does (app/api/block/route.ts).
//
// What is claimed, and held below:
//   1. each block's count for a system is the floor or the ceiling of that
//      system's exact share of the block, and at 40 questions it is inside
//      the published range as well;
//   2. the running total follows the published mix, including the cells no
//      single small block has a seat for;
//   3. a question is not repeated while its system still holds one this
//      student has not met, and when a system must repeat it takes the ones
//      met longest ago, counted in quarters of the bank, so that a second
//      pass is not the first pass's blocks over again;
//   4. no question is favoured because of where it sits in the bank;
//   5. the discipline mix is nudged toward its published ranges, and that
//      nudge costs none of 1 to 3.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const blockplan = require('../../js/blockplan.js');

const REFERENCE = JSON.parse(readFileSync(join(root, 'reference/step1-specifications.json'), 'utf8'));
function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}
// SERVED is the copy the browser is sent, with no discipline table. FULL is
// what the server plans with (lib/exam/plan.ts adds the table).
const SERVED = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');
const BANK = loadWindowFile('data/questions.js', 'STEP1_QUESTIONS');
const keysOf = (t) => Object.keys(t).filter((k) => !k.startsWith('_'));
const ranges = (table) => Object.fromEntries(keysOf(table).map((k) => [k, {
  label: table[k].label, min: table[k].min, max: table[k].max,
}]));
const FULL = { ...SERVED, disciplines: ranges(REFERENCE.disciplines) };

const BY_ID = new Map(BANK.map((q) => [q.id, q]));
const SYSTEMS = keysOf(SERVED.systems);
const countBy = (items, field) => items.reduce((a, q) => {
  a[q[field]] = (a[q[field]] || 0) + 1;
  return a;
}, {});

// A cell's exact share of n questions, as the pair of whole numbers around it.
// The share is the range's midpoint over the sum of every midpoint, kept as
// whole numbers (min + max) so nothing here depends on rounding.
function shareOf(table, key, n) {
  const weight = (k) => table[k].min + table[k].max;
  const total = keysOf(table).reduce((sum, k) => sum + weight(k), 0);
  const exact = (n * weight(key)) / total;
  return { exact, floor: Math.floor(exact), ceil: Math.ceil(exact) };
}

// Whole numbers of questions whose share of n is inside the published range.
const feasible = (cell, n) => {
  const out = [];
  for (let c = 0; c <= n; c++) if ((100 * c) / n >= cell.min && (100 * c) / n <= cell.max) out.push(c);
  return out;
};

// One student: `sizes` blocks in a row, each planned from the ones before.
const students = new Map();
function student(seed, sizes, spec = FULL, bank = BANK) {
  const key = JSON.stringify([seed, sizes, spec === FULL, bank === BANK]);
  if (bank === BANK && students.has(key)) return students.get(key);
  const rng = blockplan.seededRng(seed);
  const history = [], blocks = [];
  for (const n of sizes) {
    const block = blockplan.planStudyBlock(bank, history.slice(), n, spec, rng);
    blocks.push(block);
    history.push(block.map((q) => q.id));
  }
  const out = { blocks, history };
  if (bank === BANK) students.set(key, out);
  return out;
}
const run = (n, blocks) => Array.from({ length: blocks }, () => n);
const SEEDS = [1, 2, 3];
const SIZES = [10, 20, 30, 40];
const MIXED = [20, 10, 40, 20, 30, 10, 10, 20, 40, 30, 20, 20, 10, 30, 40, 20, 10, 20, 30, 20];

// --- one code path -----------------------------------------------------------

test('plan() is planStudyBlock() for a student with no history', () => {
  for (const n of SIZES) {
    for (const seed of [5, 6, 7]) {
      const a = blockplan.plan(BANK, n, SERVED, blockplan.seededRng(seed)).map((q) => q.id);
      const b = blockplan.planStudyBlock(BANK, [], n, SERVED, blockplan.seededRng(seed)).map((q) => q.id);
      assert.deepEqual(a, b, `size ${n}, seed ${seed}`);
    }
  }
});

// With nothing served, the seats left over go by largest remainder, and equal
// remainders by key name, whatever order the table lists its cells in.
test('equal claims on a seat are settled by key name', () => {
  const table = { bb: { min: 10, max: 30 }, aa: { min: 10, max: 30 }, cc: { min: 10, max: 30 } };
  const spec = { systems: table, competencies: { only: { min: 100, max: 100 } } };
  const bank = [];
  for (const k of ['aa', 'bb', 'cc']) for (let i = 0; i < 10; i++) bank.push({ id: `${k}${i}`, system: k, competency: 'only' });
  assert.deepEqual(countBy(blockplan.planStudyBlock(bank, [], 10, spec, blockplan.seededRng(1)), 'system'), { aa: 4, bb: 3, cc: 3 });
  // Served, the claim is what is owed: aa has had its extra, so bb is next.
  const first = blockplan.planStudyBlock(bank, [], 10, spec, blockplan.seededRng(1)).map((q) => q.id);
  assert.deepEqual(countBy(blockplan.planStudyBlock(bank, [first], 10, spec, blockplan.seededRng(1)), 'system'), { aa: 3, bb: 4, cc: 3 });
});

test('a first block, at the four sizes on offer, is split over the systems by largest remainder, as before', () => {
  for (const n of SIZES) {
    const want = blockplan.apportion(SERVED.systems, n);
    const got = countBy(blockplan.planStudyBlock(BANK, [], n, FULL, blockplan.seededRng(n)), 'system');
    for (const k of SYSTEMS) assert.equal(got[k] || 0, want[k], `size ${n}, ${k}`);
  }
});

// --- every block -------------------------------------------------------------

for (const sizes of [...SIZES.map((n) => run(n, 40)), MIXED]) {
  const name = sizes === MIXED ? 'blocks of mixed sizes' : `${sizes[0]}-question blocks`;

  test(`${name}: each is whole, distinct, from the bank, with no system twice in a row`, () => {
    for (const seed of SEEDS) {
      student(seed, sizes).blocks.forEach((block, b) => {
        assert.equal(block.length, sizes[b]);
        assert.equal(new Set(block.map((q) => q.id)).size, sizes[b], `seed ${seed}, block ${b + 1} repeats itself`);
        for (const q of block) assert.ok(BY_ID.has(q.id));
        const runs = block.filter((q, j) => j > 0 && q.system === block[j - 1].system);
        assert.deepEqual(runs.map((q) => q.id), [], `seed ${seed}, block ${b + 1}`);
      });
    }
  });

  test(`${name}: every system's count is the floor or the ceiling of its exact share`, () => {
    for (const seed of SEEDS) {
      student(seed, sizes).blocks.forEach((block, b) => {
        const counts = countBy(block, 'system');
        for (const k of SYSTEMS) {
          const share = shareOf(SERVED.systems, k, sizes[b]);
          const got = counts[k] || 0;
          assert.ok(got === share.floor || got === share.ceil,
            `seed ${seed}, block ${b + 1} of ${sizes[b]}, ${k}: ${got}, exact share ${share.exact.toFixed(2)}`);
        }
      });
    }
  });
}

// 40 is the one size on offer at which every cell has a whole number inside
// its published range (test/unit/blockplan.test.mjs pins that) and the seats
// can all be dealt inside those numbers. So a 40-question block is held to
// the published ranges themselves, whatever came before it.
test('40-question blocks: every system and physician task is inside its published range', () => {
  for (const seed of SEEDS) {
    student(seed, run(40, 40)).blocks.forEach((block, b) => {
      for (const [dim, field] of [['systems', 'system'], ['competencies', 'competency']]) {
        const counts = countBy(block, field);
        for (const k of keysOf(SERVED[dim])) {
          const pct = (100 * (counts[k] || 0)) / 40;
          assert.ok(pct >= SERVED[dim][k].min && pct <= SERVED[dim][k].max,
            `seed ${seed}, block ${b + 1}, ${k}: ${pct}%`);
        }
      }
    });
  }
});

// The physician-task mix cannot be promised cell by cell in a small block:
// every Communication question is a Social Sciences question and every
// Practice-based Learning question is a Biostatistics one (pinned first,
// below), so those two counts are fixed by the system seats, and only the
// split of the rest between Medical Knowledge and Diagnosis is free. What is
// promised is the best that split can do: the fewest questions outside the
// published ranges that the block's own system seats allow.
test('the bank ties Communication to Social Sciences and Practice-based Learning to Biostatistics', () => {
  for (const q of BANK) {
    assert.equal(q.competency === 'communication', q.system === 'social-sciences', q.id);
    assert.equal(q.competency === 'practice-based-learning', q.system === 'biostat-epi', q.id);
  }
});

function outsideRanges(counts, n) {
  let out = 0;
  for (const k of keysOf(SERVED.competencies)) {
    const ok = feasible(SERVED.competencies[k], n);
    if (!ok.length) continue;
    const c = counts[k] || 0;
    out += Math.max(0, ok[0] - c) + Math.max(0, c - ok[ok.length - 1]);
  }
  return out;
}

for (const n of SIZES) {
  test(`${n}-question blocks: as few physician-task questions outside their ranges as the seats allow`, () => {
    for (const seed of SEEDS) {
      student(seed, run(n, 40)).blocks.forEach((block, b) => {
        const counts = countBy(block, 'competency');
        const fixed = { communication: counts.communication || 0,
                        'practice-based-learning': counts['practice-based-learning'] || 0 };
        const free = n - fixed.communication - fixed['practice-based-learning'];
        let best = Infinity;
        for (let dx = 0; dx <= free; dx++) {
          best = Math.min(best, outsideRanges({ ...fixed, 'patient-care-diagnosis': dx, 'medical-knowledge': free - dx }, n));
        }
        assert.equal(outsideRanges(counts, n), best, `seed ${seed}, block ${b + 1}: ${JSON.stringify(counts)}`);
      });
    }
  });
}

// --- the running total -------------------------------------------------------

test('a student is given a Human Development question within their first five 20-question blocks', () => {
  for (const seed of SEEDS) {
    const first = student(seed, run(20, 40)).blocks.slice(0, 5).flat();
    assert.ok(first.some((q) => q.system === 'human-development'), `seed ${seed}`);
  }
});

for (const sizes of [...SIZES.map((n) => run(n, 40)), MIXED]) {
  const name = sizes === MIXED ? 'mixed sizes' : `${sizes[0]}-question blocks`;

  test(`${name}: from 100 questions on, every system's running share is inside its published range`, () => {
    for (const seed of SEEDS) {
      const served = {};
      let total = 0;
      student(seed, sizes).blocks.forEach((block, b) => {
        for (const q of block) served[q.system] = (served[q.system] || 0) + 1;
        total += block.length;
        if (total < 100) return;
        for (const k of SYSTEMS) {
          const pct = (100 * (served[k] || 0)) / total;
          assert.ok(pct >= SERVED.systems[k].min && pct <= SERVED.systems[k].max,
            `seed ${seed}, after block ${b + 1} (${total} questions), ${k}: ${pct.toFixed(2)}%`);
        }
      });
    }
  });

  test(`${name}: from 100 questions on, every physician task's running share is inside its published range`, () => {
    for (const seed of SEEDS) {
      const served = {};
      let total = 0;
      student(seed, sizes).blocks.forEach((block, b) => {
        for (const q of block) served[q.competency] = (served[q.competency] || 0) + 1;
        total += block.length;
        if (total < 100) return;
        for (const k of keysOf(SERVED.competencies)) {
          const pct = (100 * (served[k] || 0)) / total;
          assert.ok(pct >= SERVED.competencies[k].min && pct <= SERVED.competencies[k].max,
            `seed ${seed}, after block ${b + 1} (${total} questions), ${k}: ${pct.toFixed(2)}%`);
        }
      });
    }
  });
}

// The seats do not depend on which questions were drawn, only on how many
// from each system, so this is exact arithmetic and not a statistic.
test('20-question blocks: no system is ever a whole question away from its exact running share', () => {
  const served = {};
  let total = 0, worst = 0;
  for (const block of student(1, run(20, 40)).blocks) {
    for (const q of block) served[q.system] = (served[q.system] || 0) + 1;
    total += 20;
    for (const k of SYSTEMS) {
      worst = Math.max(worst, Math.abs((served[k] || 0) - shareOf(SERVED.systems, k, total).exact));
    }
  }
  assert.ok(worst < 1, `furthest from the exact running share: ${worst.toFixed(3)} questions`);
});

// The physician-task target carries its rounding as the seats do. 22.5% of 30
// is 6.75 Diagnosis questions, so without the carry every block rounds the
// same way and the total drifts (2.3 questions out within 510, measured);
// with it the total is never more than one question from its exact share.
// While unmet questions are plentiful, that is: freshness ranks above it.
test('30-question blocks: Diagnosis is never more than one question from its exact running share', () => {
  for (const seed of SEEDS) {
    let dx = 0, total = 0;
    student(seed, run(30, 40)).blocks.slice(0, 17).forEach((block, b) => {
      dx += block.filter((q) => q.competency === 'patient-care-diagnosis').length;
      total += 30;
      const exact = shareOf(SERVED.competencies, 'patient-care-diagnosis', total).exact;
      assert.ok(Math.abs(dx - exact) <= 1, `seed ${seed}, after block ${b + 1}: ${dx} against ${exact.toFixed(2)}`);
    });
  }
});

// --- what the student has met ------------------------------------------------

// Walks a student's blocks, handing each to `check` with what was true just
// before it was planned.
function walk(blocks, check) {
  const lastGiven = new Map();
  blocks.forEach((block, b) => {
    check(block, b, lastGiven);
    for (const q of block) lastGiven.set(q.id, b);
  });
}

// A repeat a system did not need is allowed for one reason only: the search
// puts the physician tasks' published ranges above freshness, and trading the
// repeat for any unmet question would put a task outside its range.
//
// Measured over 100 students and 1,400 questions each: never at 20, 30 or
// 40 questions. At 10 it happens in blocks 66 to 74 of the first pass, 22 to
// 37 times (1.6 to 2.6% of the questions). The cause is arithmetic: the only
// whole number of Diagnosis questions inside 20-25% of ten is 2, so a student
// working in tens runs out of unmet Medical Knowledge questions while some
// thirty unmet Diagnosis questions are still being handed out two at a time.
// Exercise the transition into repeat draws even as the bank grows.
const studyHorizon = Math.max(1400, 2 * BANK.length);
const NEEDLESS_REPEATS = { 10: 0.035, 20: 0, 30: 0, 40: 0 };
for (const n of SIZES) {
  test(`${n}-question blocks: no question is repeated while its system holds one not yet met`, () => {
    const pool = countBy(BANK, 'system');
    for (const seed of SEEDS) {
      let needless = 0, blocksSoFar = 0;
      walk(student(seed, run(n, Math.ceil(studyHorizon / n))).blocks, (block, b, lastGiven) => {
        blocksSoFar = b + 1;
        const met = {};
        for (const id of lastGiven.keys()) met[BY_ID.get(id).system] = (met[BY_ID.get(id).system] || 0) + 1;
        const seats = countBy(block, 'system');
        const tasks = countBy(block, 'competency');
        const chosen = new Set(block.map((q) => q.id));
        for (const k of SYSTEMS) {
          const unmet = pool[k] - (met[k] || 0);
          const repeated = block.filter((q) => q.system === k && lastGiven.has(q.id));
          const needed = Math.max(0, (seats[k] || 0) - unmet);
          if (repeated.length === needed) continue;
          needless += repeated.length - needed;
          // Every unmet question of this system that was left out would have
          // cost a published range.
          for (const q of repeated) {
            for (const other of BANK) {
              if (other.system !== k || lastGiven.has(other.id) || chosen.has(other.id)) continue;
              const swapped = { ...tasks };
              swapped[q.competency] -= 1;
              swapped[other.competency] = (swapped[other.competency] || 0) + 1;
              assert.ok(outsideRanges(swapped, n) > outsideRanges(tasks, n),
                `seed ${seed}, block ${b + 1}, ${k}: ${q.id} was repeated though ${other.id} was unmet and would have cost nothing`);
            }
          }
        }
      });
      assert.ok(needless <= blocksSoFar * n * NEEDLESS_REPEATS[n],
        `seed ${seed}: ${needless} such repeats in ${blocksSoFar * n} questions`);
    }
  });
}

test('a student meets the whole bank in about as many questions as it holds', () => {
  const blocksToCoverBank = Math.ceil(BANK.length / 20);
  for (const seed of SEEDS) {
    const met = new Set(student(seed, run(20, blocksToCoverBank)).blocks.flat().map((q) => q.id));
    assert.ok(met.size >= 0.97 * BANK.length, `seed ${seed}: ${met.size} of ${BANK.length} met after ${blocksToCoverBank * 20} questions`);
  }
});

// Once the bank has been met, every question is a repeat, and which ones come
// back is decided by how long ago they were given. "Longest ago first", held
// to the exact block, has a cost that was measured: the questions that sat
// together in a first-pass block come back together, and a second-pass block
// of 20, 30 or 40 was on average 67 to 80% one earlier block. So recency is
// counted in spans of a quarter of the bank, and inside a span the draw is
// random.
//
// Measured with quarter spans, 30 students, 1,400 questions each, at 10, 20,
// 30 and 40: no repeat came from the block before; the soonest any question
// came back was 320 questions after it was last given (Human Development at
// 40: thirteen questions, one a block, so the system comes round every 520,
// less the width of a span), and 470 or more at the other sizes; a
// second-pass block shared 21 to 28% of its questions with any one earlier
// block on average and 50% at the worst. The sampler before this one, which
// drew at random, shared 16 to 21% on average.
function secondPass(n, seed) {
  const blocks = student(seed, run(n, Math.ceil(studyHorizon / n))).blocks;
  const givenBefore = blocks.map((_, b) => b * n);
  return { blocks, givenBefore };
}

for (const n of [20, 40]) {
  test(`${n}-question blocks: a repeat is never from the block before, and was last given at least two-fifths of the bank ago`, () => {
    for (const seed of SEEDS) {
      const { blocks, givenBefore } = secondPass(n, seed);
      let repeats = 0;
      walk(blocks, (block, b, lastGiven) => {
        for (const q of block) {
          if (!lastGiven.has(q.id)) continue;
          repeats++;
          const when = lastGiven.get(q.id);
          assert.notEqual(when, b - 1, `seed ${seed}, block ${b + 1}: ${q.id} was in the block before`);
          const since = givenBefore[b] - givenBefore[when] - n;
          assert.ok(since >= 0.4 * BANK.length,
            `seed ${seed}, block ${b + 1}: ${q.id} was last given only ${since} questions earlier`);
        }
      });
      assert.ok(repeats > 0, 'the run was long enough to make the planner repeat');
    }
  });

  test(`${n}-question blocks: a second pass is not the first pass over again`, () => {
    for (const seed of SEEDS) {
      const { blocks } = secondPass(n, seed);
      const sets = blocks.map((block) => new Set(block.map((q) => q.id)));
      let worst = 0, checked = 0;
      blocks.forEach((block, b) => {
        if (b * n < BANK.length + n) return;       // still meeting new questions
        checked++;
        for (let earlier = 0; earlier < b; earlier++) {
          worst = Math.max(worst, block.filter((q) => sets[earlier].has(q.id)).length / n);
        }
      });
      assert.ok(checked > 10);
      assert.ok(worst <= 0.5, `seed ${seed}: one block shares ${(100 * worst).toFixed(0)}% of its questions with a single earlier block`);
    }
  });

  test(`${n}-question blocks: after two passes' worth of questions, every question has been given twice, give or take one`, () => {
    for (const seed of SEEDS) {
      const { blocks } = secondPass(n, seed);
      const times = new Map(BANK.map((q) => [q.id, 0]));
      for (const q of blocks.slice(0, Math.floor((2 * BANK.length) / n)).flat()) times.set(q.id, times.get(q.id) + 1);
      const odd = [...times].filter(([, c]) => c < 1 || c > 3).map(([id, c]) => `${id} x${c}`);
      assert.deepEqual(odd, [], `seed ${seed}`);
    }
  });
}

// Freshness ranks above the physician-task TARGET (and below the published
// range). A bank and a history made so the two disagree: every Diagnosis
// question has been met and Diagnosis is owed, Medical Knowledge has been
// over-served, and plenty of Medical Knowledge questions are new. The seats
// come out with one Communication and one Practice-based Learning question,
// so eighteen are left for the other two tasks, and the published ranges
// allow 14 + 4 or 13 + 5. The target wants 13 + 5. Four Diagnosis repeats are
// the price of the range; the fifth would only be for the target, and is not
// taken.
test('a repeat is taken to stay inside a published range, but not to reach the target inside it', () => {
  const bank = [];
  const clinical = SYSTEMS.filter((k) => !['social-sciences', 'biostat-epi', 'human-development'].includes(k));
  for (const k of SYSTEMS) {
    for (let i = 0; i < 30; i++) {
      const task = k === 'social-sciences' ? 'communication'
        : k === 'biostat-epi' ? 'practice-based-learning'
        : clinical.includes(k) && i < 2 ? 'patient-care-diagnosis' : 'medical-knowledge';
      bank.push({ id: `${k}-${i}`, system: k, competency: task, disciplines: [] });
    }
  }
  const some = (k, from, count) => Array.from({ length: count }, (_, i) => `${k}-${from + i}`);
  const dx = clinical.flatMap((k) => some(k, 0, 2));
  // Social Sciences, Human Development, Cardiovascular and Musculoskeletal
  // have had more than their share, so the seats above the floor go elsewhere.
  const rest = [
    ...some('social-sciences', 0, 14), ...some('human-development', 0, 6),
    ...clinical.flatMap((k) => some(k, 2, ['cardiovascular', 'msk-skin'].includes(k) ? 14 : 8)),
  ];
  const history = [dx];
  for (let i = 0; i < rest.length; i += 20) history.push(rest.slice(i, i + 20));
  assert.equal(history.flat().length, 112);
  const met = new Set(history.flat());
  for (const seed of [1, 2, 3, 4, 5]) {
    const block = blockplan.planStudyBlock(bank, history, 20, SERVED, blockplan.seededRng(seed));
    const counts = countBy(block, 'competency');
    assert.deepEqual(counts, { 'medical-knowledge': 14, 'patient-care-diagnosis': 4, communication: 1, 'practice-based-learning': 1 },
      `seed ${seed}`);
    assert.equal(block.filter((q) => met.has(q.id)).length, 4, `seed ${seed}: only the four Diagnosis questions are repeats`);
  }
});

test('equivalent fresh choices leave both this block and the following block inside the task ranges', () => {
  const exact = (pct) => ({ min: pct, max: pct });
  const spec = {
    systems: { a: exact(50), b: exact(25), c: exact(25) },
    competencies: { diagnosis: exact(50), knowledge: exact(50) },
  };
  const bank = [], previous = [];
  function add(system, competency, seen = false) {
    const id = system + '-' + bank.length;
    bank.push({ id, system, competency });
    if (seen) previous.push(id);
  }
  add('a', 'diagnosis', true);
  add('a', 'knowledge', true);
  add('b', 'diagnosis', true);
  add('c', 'knowledge', true);

  // Each block needs two seats from A and one each from B and C. A has
  // exactly four fresh items for those two blocks, three of them diagnosis.
  // Across both blocks, the four diagnosis seats must therefore come from
  // A (three) and C (at least one, since C has only one fresh knowledge item).
  // Taking B's diagnosis item early would force a repeat in the second block.
  for (const [system, diagnosis, knowledge] of [['a', 3, 1], ['b', 1, 2], ['c', 2, 1]]) {
    for (let i = 0; i < diagnosis; i++) add(system, 'diagnosis');
    for (let i = 0; i < knowledge; i++) add(system, 'knowledge');
  }

  for (let seed = 1; seed <= 40; seed++) {
    const history = [previous], rng = blockplan.seededRng(seed);
    for (let index = 0; index < 2; index++) {
      const block = blockplan.planStudyBlock(bank, history, 4, spec, rng);
      assert.deepEqual(countBy(block, 'system'), { a: 2, b: 1, c: 1 });
      assert.deepEqual(countBy(block, 'competency'), { diagnosis: 2, knowledge: 2 });
      const seen = new Set(history.flat());
      assert.ok(block.every((q) => !seen.has(q.id)), `seed ${seed}, block ${index + 1}`);
      history.push(block.map((q) => q.id));
    }
  }
});

// Both systems A and B eventually exhaust their fresh pool. The student
// can still finish each block without a premature repeat in system C.
for (const [blocks, inventory, seed = 1] of [
  [3, [['a', 2, 3, 1], ['b', 1, 2, 2], ['c', 1, 7, 6]]],
  [4, [['a', 2, 4, 1], ['b', 1, 2, 2], ['c', 1, 10, 1]]],
  // Thirteen unseen items span three full blocks and part of a fourth.
  // Spending C's sole diagnosis item in the first block causes it to repeat.
  [4, [['a', 2, 4, 1], ['b', 1, 1, 1], ['c', 1, 8, 1]]],
  // Twenty-two unseen questions fill five blocks and half of a sixth.
  // The two flexible seats in block six cannot cover a missed task in block
  // five. Preserve enough knowledge and diagnosis options for the full blocks.
  [6, [['a', 2, 10, 4], ['b', 1, 6, 1], ['c', 1, 6, 5]], 8],
]) {
  test(`reserve remaining ${inventory.reduce((sum, row) => sum + row[2], 0)} fresh choices across ${blocks} blocks`, () => {
    const exact = pct => ({ min: pct, max: pct });
    const spec = {
      systems: { a: exact(50), b: exact(25), c: exact(25) },
      competencies: { diagnosis: exact(50), knowledge: exact(50) },
    };
    const bank = [], previous = [];
    for (const [system, previouslySeen, supply, diagnoses] of inventory) {
      for (let i = 0; i < previouslySeen; i++) {
        const id = system + 'seen' + i;
        previous.push(id);
        bank.push({ id, system, competency: i === 0 ? 'diagnosis' : 'knowledge' });
      }
      for (let i = 0; i < supply; i++) {
        bank.push({ id: system + i, system, competency: i < diagnoses ? 'diagnosis' : 'knowledge' });
      }
    }
    const history = [previous], met = new Set(previous), rng = blockplan.seededRng(seed);
    for (let b = 0; b < blocks; b++) {
      const block = blockplan.planStudyBlock(bank, history, 4, spec, rng);
      assert.deepEqual(countBy(block, 'competency'), { diagnosis: 2, knowledge: 2 });
      for (const system of ['a', 'b', 'c']) {
        const picks = block.filter(q => q.system === system);
        const unseen = bank.filter(q => q.system === system && !met.has(q.id)).length;
        assert.equal(picks.filter(q => met.has(q.id)).length, Math.max(0, picks.length - unseen));
      }
      history.push(block.map(q => q.id));
      for (const q of block) met.add(q.id);
    }
  });
}

for (const [timing, inventory, blocks, seed] of [
  // C always supplies a diagnosis. A has three fresh diagnoses for its eight
  // seats in four blocks, so at least three blocks must use both diagnosis seats.
  ['before', [['a', 2, 8, 3], ['b', 2, 7, 0], ['c', 1, 1, 1]], 4, 4],
  // C exhausts its two fresh items after block two. Taking a necessary C
  // repeat in block three still leaves two future blocks to reserve for A and B.
  ['after', [['a', 2, 10, 4], ['b', 2, 8, 4], ['c', 1, 2, 0]], 5, 11],
]) {
  test(`use an earlier diagnosis seat ${timing} another system exhausts its fresh pool`, () => {
    const fixed = pct => ({ min: pct, max: pct });
    const spec = {
      systems: { a: fixed(40), b: fixed(40), c: fixed(20) },
      competencies: { diagnosis: { min: 20, max: 40 }, knowledge: { min: 60, max: 80 } },
    };
    const bank = [], seen = new Set();
    for (const [system, previous, fresh, diagnoses] of inventory) {
      for (let i = 0; i < previous; i++) {
        const id = system + 'seen' + i;
        bank.push({ id, system, competency: i === 0 && system !== 'b' ? 'diagnosis' : 'knowledge' });
        seen.add(id);
      }
      for (let i = 0; i < fresh; i++) {
        bank.push({ id: system + i, system, competency: i < diagnoses ? 'diagnosis' : 'knowledge' });
      }
    }
    const history = [[...seen]], rng = blockplan.seededRng(seed);
    for (let index = 0; index < blocks; index++) {
      const block = blockplan.planStudyBlock(bank, history, 5, spec, rng);
      assert.deepEqual(countBy(block, 'system'), { a: 2, b: 2, c: 1 });
      const diagnoses = block.filter(q => q.competency === 'diagnosis').length;
      assert.ok(diagnoses >= 1 && diagnoses <= 2);
      for (const system of Object.keys(spec.systems)) {
        const picks = block.filter(q => q.system === system);
        const unseen = bank.filter(q => q.system === system && !seen.has(q.id)).length;
        assert.equal(picks.filter(q => seen.has(q.id)).length, Math.max(0, picks.length - unseen),
          `block ${index + 1}, system ${system}`);
      }
      history.push(block.map(q => q.id));
      for (const q of block) seen.add(q.id);
    }
  });
}


test('use room inside the task range to keep the remaining full study blocks fresh', () => {
  const spec = {
    systems: { clinical: { min: 100, max: 100 } },
    competencies: { diagnosis: { min: 20, max: 25 }, knowledge: { min: 75, max: 80 } },
  };
  for (const blocks of [2, 3, 4]) {
    const bank = [];
    function add(count, competency) {
      for (let i = 0; i < count; i++) bank.push({ id: 'q' + bank.length, system: 'clinical', competency });
    }
    add(5, 'diagnosis');
    add(15, 'knowledge');
    const previous = bank.map((q) => q.id);
    add(5 * blocks, 'diagnosis');
    add(15 * blocks, 'knowledge');

    // The running midpoint calls for four Diagnosis questions in the next 20.
    // All fresh items can be served only if every remaining block takes five.
    for (const seed of [1, 2, 3]) {
      const history = [previous], rng = blockplan.seededRng(seed);
      for (let i = 0; i < blocks; i++) {
        const block = blockplan.planStudyBlock(bank, history, 20, spec, rng);
        assert.deepEqual(countBy(block, 'competency'), { diagnosis: 5, knowledge: 15 });
        const seen = new Set(history.flat());
        assert.ok(block.every((q) => !seen.has(q.id)));
        history.push(block.map((q) => q.id));
      }
    }
  }
});

// The aggregate unseen count suggests four or five blocks. A slow-dealt
// system still has unseen questions afterward. Future task choices must
// remain feasible on those actual dates, even if a fixed-task system itself
// cannot reach its published task window at every date.
for (const { label, shares, stock, seed, emptyHistory } of [
  { label: 'beyond the nominal last block', shares: [45, 35, 20], seed: 14,
    stock: [[6, 4, 10, 7], [3, 2, 13, 4], [4, 3, 7, 1]] },
  { label: 'starting with an empty history', shares: [45, 35, 20], seed: 18, emptyHistory: true,
    stock: [[3, 2, 11, 0], [3, 1, 8, 2], [6, 2, 12, 0]] },
  { label: 'when fixed task dates cannot meet their own range', shares: [40, 35, 20, 5], seed: 31,
    stock: [[3, 1, 19, 9], [3, 2, 9, 4], [4, 2, 4, 4]] },
]) {
  test(`reserve first-pass supply ${label}`, () => {
    const names = ['a', 'b', 'c', 'd'];
    const systems = Object.fromEntries(shares.map((share, i) => [names[i], { min: share, max: share }]));
    const competencies = { diagnosis: { min: 25, max: 40 }, knowledge: { min: 60, max: 75 } };
    const bank = [], seen = new Set();
    stock.forEach(([previous, previousDx, fresh, freshDx], s) => {
      for (let i = 0; i < previous + fresh; i++) {
        const diagnosis = i < previous ? i < previousDx : i - previous < freshDx;
        const id = names[s] + i;
        bank.push({ id, system: names[s], competency: diagnosis ? 'diagnosis' : 'knowledge' });
        if (i < previous) seen.add(id);
      }
    });
    if (shares.length === 4) {
      competencies.knowledge.min = 50;
      competencies.communication = { min: 12.5, max: 12.5 };
      for (let i = 0; i < 4; i++) bank.push({ id: 'd' + i, system: 'd', competency: 'communication' });
      seen.add('d0');
    }
    if (emptyHistory) seen.clear();
    const history = seen.size ? [[...seen]] : [], rng = blockplan.seededRng(seed);
    for (let b = 0; b < 18 && seen.size < bank.length; b++) {
      const block = blockplan.planStudyBlock(bank, history, 8, { systems, competencies }, rng);
      assert.equal(new Set(block.map(q => q.id)).size, 8);
      const tasks = countBy(block, 'competency');
      assert.ok(tasks.diagnosis >= 2 && tasks.diagnosis <= 3);
      assert.ok(tasks.knowledge >= (shares.length === 4 ? 4 : 5) && tasks.knowledge <= 6);
      for (const system of Object.keys(systems)) {
        const picks = block.filter(q => q.system === system);
        const unseen = bank.filter(q => q.system === system && !seen.has(q.id)).length;
        assert.equal(picks.filter(q => seen.has(q.id)).length, Math.max(0, picks.length - unseen),
          `block ${b + 1}, system ${system}`);
      }
      history.push(block.map(q => q.id));
      for (const q of block) seen.add(q.id);
    }
    assert.equal(seen.size, bank.length);
  });
}

// --- no favoured question ----------------------------------------------------

test('repairing two discipline shortfalls gives single-discipline items a fair chance', () => {
  const exact = (pct) => ({ min: pct, max: pct });
  const spec = {
    systems: { clinical: exact(100) }, competencies: { knowledge: exact(100) },
    disciplines: { a: exact(20), b: exact(20) },
  };
  const bank = [];
  function add(count, disciplines) {
    for (let i = 0; i < count; i++) {
      bank.push({ id: 'q' + bank.length, system: 'clinical', competency: 'knowledge', disciplines });
    }
  }
  add(80, []);
  add(10, ['a']);
  add(10, ['b']);
  add(1, ['a', 'b']);

  // If the first draw misses both disciplines, a steepest-descent repair
  // always takes the single item with both tags. Two single-tag swaps can
  // also bring the block inside the usual one-question slack.
  const blocks = 3000, size = 10, rng = blockplan.seededRng(1);
  let both = 0;
  for (let i = 0; i < blocks; i++) {
    const block = blockplan.planStudyBlock(bank, [], size, spec, rng);
    for (const d of ['a', 'b']) {
      const count = block.filter((q) => q.disciplines.includes(d)).length;
      assert.ok(Math.abs(count - 2) <= 1);
    }
    if (block.some((q) => q.disciplines.length === 2)) both++;
  }
  const even = blocks * size / bank.length;
  assert.ok(both <= 2 * even, `${both} draws, an even share is ${even.toFixed(0)}`);
});

// The defect this replaces: the swap step took the first suitable question in
// the order the bank arrived in, so one question turned up in 27% of
// 20-question blocks where an even share was about 3%. An even share of a
// system's seats is seats / pool; nothing may get more than twice that, in
// either order of the bank. 1,500 first blocks: an even share is 25 to 50
// draws, and twice it is more than five standard deviations away.
for (const [order, bank] of [['as shipped', BANK], ['reversed', BANK.slice().reverse()]]) {
  test(`no question is favoured in a new student's 20-question block (bank ${order})`, () => {
    // Preserve at least 40 draws per eligible item on average as the pool grows.
    const BLOCKS = Math.max(1500, 2 * BANK.length);
    const drawn = new Map();
    const rng = blockplan.seededRng(order.length);
    for (let i = 0; i < BLOCKS; i++) {
      for (const q of blockplan.planStudyBlock(bank, [], 20, FULL, rng)) drawn.set(q.id, (drawn.get(q.id) || 0) + 1);
    }
    const seats = blockplan.apportion(SERVED.systems, 20), pool = countBy(BANK, 'system');
    const over = [];
    for (const q of BANK) {
      const even = (BLOCKS * seats[q.system]) / pool[q.system];
      const got = drawn.get(q.id) || 0;
      if (got > 2 * even) over.push(`${q.id}: ${got} draws, an even share is ${even.toFixed(0)}`);
      if (seats[q.system] > 0) assert.ok(got > 0, `${q.id} was never drawn in ${BLOCKS} blocks`);
    }
    assert.deepEqual(over, []);
  });
}

// --- discipline --------------------------------------------------------------

// A question can count toward several disciplines, so the published discipline
// ranges are not a partition and nothing can be apportioned against them. They
// are steered by the last term of the search, which acts only once a
// discipline's running total is more than one question outside its range.
// (Held to the range exactly, the handful of questions that could supply a
// missing discipline turned up four times as often as the rest: the test
// above this section is what measured that.)
function furthestOutside(blocks) {
  const touched = {};
  let total = 0, worst = 0;
  for (const block of blocks) {
    for (const q of block) for (const d of q.disciplines || []) touched[d] = (touched[d] || 0) + 1;
    total += block.length;
    for (const d of keysOf(FULL.disciplines)) {
      const c = touched[d] || 0;
      const lo = (FULL.disciplines[d].min * total) / 100, hi = (FULL.disciplines[d].max * total) / 100;
      worst = Math.max(worst, lo - c, c - hi);
    }
  }
  return worst;
}

for (const sizes of [...SIZES.map((n) => run(n, 40)), MIXED]) {
  const name = sizes === MIXED ? 'mixed sizes' : `${sizes[0]}-question blocks`;
  // A swap cannot leave its system, so a ten-seat block sometimes has no swap
  // that would help: in one run of 100 students at 10 questions, one check in
  // 154,000 was two questions outside; in another run none was. At 20, 30 and
  // 40, and with sizes mixed (200 students), none was more than one.
  const most = sizes !== MIXED && sizes[0] === 10 ? 2 : 1;
  test(`${name}: no discipline's running total is more than ${most === 1 ? 'one question' : 'two questions'} outside its published range`, () => {
    for (const seed of SEEDS) {
      const worst = furthestOutside(student(seed, sizes).blocks);
      assert.ok(worst <= most, `seed ${seed}: ${worst.toFixed(2)} questions outside`);
    }
  });
}

// What the term is for. Without the table the same students stray well past
// one question, so the test above is not one an unsteered planner passes.
test('without the discipline table, the running totals stray further', () => {
  const worst = Math.max(...SEEDS.map((seed) => furthestOutside(student(seed, run(20, 40), SERVED).blocks)));
  assert.ok(worst >= 3, `furthest outside across ${SEEDS.length} unsteered students: ${worst.toFixed(2)} questions`);
});

test('a spec with no discipline table plans a block all the same', () => {
  const block = blockplan.planStudyBlock(BANK, [], 20, SERVED, blockplan.seededRng(4));
  assert.equal(block.length, 20);
});

// --- randomness --------------------------------------------------------------

test('the same seed and history give the same block; another seed gives another', () => {
  const history = student(1, run(20, 5)).history;
  const ids = (seed) => blockplan.planStudyBlock(BANK, history, 20, FULL, blockplan.seededRng(seed)).map((q) => q.id);
  assert.deepEqual(ids(8), ids(8));
  assert.notDeepEqual(ids(8), ids(9));
});

test('the default rng is Math.random', () => {
  const real = Math.random;
  let calls = 0;
  Math.random = () => { calls++; return real(); };
  try { blockplan.planStudyBlock(BANK, [], 20, FULL); } finally { Math.random = real; }
  assert.ok(calls > 0);
});

// --- a history that is not tidy ----------------------------------------------

test('ids the bank no longer holds, and blocks with nothing in them, are passed over', () => {
  const real = student(2, run(20, 3)).history;
  const untidy = [['retired-1', 'retired-2'], null, [], real[0], undefined, real[1].concat(['gone']), real[2]];
  const block = blockplan.planStudyBlock(BANK, untidy, 20, FULL, blockplan.seededRng(3));
  assert.equal(block.length, 20);
  const met = new Set(real.flat());
  assert.deepEqual(block.filter((q) => met.has(q.id)).map((q) => q.id), [], 'nothing already met is given again');
  // The retired ids count toward nothing: the seats are the ones three real
  // blocks earn.
  const tidy = blockplan.planStudyBlock(BANK, real, 20, FULL, blockplan.seededRng(3));
  assert.deepEqual(countBy(block, 'system'), countBy(tidy, 'system'));
});

// A retired question's system, task and disciplines are not known any more, so
// it can count toward nothing: not the seats, not the task target, not the
// discipline totals.
test('a history of nothing but retired questions plans the block a new student gets', () => {
  const retired = Array.from({ length: 30 }, (_, b) => Array.from({ length: 20 }, (_, i) => `retired-${b}-${i}`));
  for (const n of SIZES) {
    const fresh = blockplan.planStudyBlock(BANK, [], n, FULL, blockplan.seededRng(12)).map((q) => q.id);
    const after = blockplan.planStudyBlock(BANK, retired, n, FULL, blockplan.seededRng(12)).map((q) => q.id);
    assert.deepEqual(after, fresh, `size ${n}`);
  }
});

test('a history is not changed by planning from it', () => {
  const history = student(2, run(20, 3)).history.map((ids) => ids.slice());
  const before = JSON.stringify(history);
  blockplan.planStudyBlock(BANK, history, 20, FULL, blockplan.seededRng(3));
  assert.equal(JSON.stringify(history), before);
});

// --- refusals ----------------------------------------------------------------

test('planStudyBlock() refuses what plan() refuses', () => {
  assert.throws(() => blockplan.planStudyBlock(BANK, [], BANK.length + 1, FULL), new RegExp('bank of ' + BANK.length));
  assert.throws(() => blockplan.planStudyBlock(BANK, [], 0, FULL), /positive whole number/);
  assert.throws(() => blockplan.planStudyBlock(BANK, [], 10, null), /spec with systems and competencies/);
  const thin = BANK.filter((q) => q.system !== 'cardiovascular');
  assert.throws(() => blockplan.planStudyBlock(thin, [], 40, FULL, blockplan.seededRng(1)),
    /system cardiovascular needs 4 .* bank has 0/);
});

// Before this planner a 20-question block never asked a bank for a Human
// Development question, so a bank without one could always start a block. A
// student owed one must not be the reason a block cannot start: a system is
// never dealt a seat above its floor that it has no question to fill.
test('a bank with no question in a system that is only sometimes owed a seat still serves block after block', () => {
  const none = BANK.filter((q) => q.system !== 'human-development');
  const { blocks } = student(1, run(20, 12), FULL, none);
  for (const block of blocks) assert.equal(block.length, 20);
  const one = BANK.filter((q) => q.system !== 'social-sciences').concat(BANK.filter((q) => q.system === 'social-sciences').slice(0, 1));
  for (const block of student(1, run(20, 12), FULL, one).blocks) {
    assert.equal(block.length, 20);
    assert.equal(block.filter((q) => q.system === 'social-sciences').length, 1);
  }
});

// The database's column is a plain list of text, so nothing there stops a
// discipline being listed twice or a tag that is not a published row. Neither
// may change what is planned.
test('a discipline listed twice, or one the table does not have, changes nothing', () => {
  const untidy = BANK.map((q, i) => ({ ...q,
    disciplines: (q.disciplines || []).concat(i % 2 ? (q.disciplines || []) : [], ['constructor', 'toString', '_note', null]) }));
  const tidyStudent = student(3, run(20, 8), FULL, BANK.map((q) => ({ ...q })));
  const untidyStudent = student(3, run(20, 8), FULL, untidy);
  assert.deepEqual(untidyStudent.history, tidyStudent.history);
});

// A made-up bank with every system, small enough to be met several times over.
// On the shipped bank the quarter spans alone keep a repeat away from the
// block before. They do not where a system is thin enough to come round
// inside one span: two Human Development questions, one seat in every
// 40-question block. There the rule that the block just before costs the
// most is what makes the two take turns.
test('a system with two questions and a seat in every block does not give the same one twice running', () => {
  const two = BANK.filter((q) => q.system !== 'human-development')
    .concat(BANK.filter((q) => q.system === 'human-development').slice(0, 2));
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const given = student(seed, run(40, 12), FULL, two).blocks
      .map((block) => block.filter((q) => q.system === 'human-development').map((q) => q.id));
    given.forEach((ids, b) => {
      assert.equal(ids.length, 1, `seed ${seed}, block ${b + 1}`);
      if (b > 0) assert.notEqual(ids[0], given[b - 1][0], `seed ${seed}, block ${b + 1}: ${ids[0]} again`);
    });
  }
});

test('a small bank still gives whole blocks, block after block', () => {
  const small = [];
  for (const k of SYSTEMS) {
    for (let i = 0; i < 6; i++) {
      small.push({ id: `${k}-${i}`, system: k, disciplines: [],
        competency: k === 'social-sciences' ? 'communication'
          : k === 'biostat-epi' ? 'practice-based-learning'
          : i % 4 === 0 ? 'patient-care-diagnosis' : 'medical-knowledge' });
    }
  }
  const { blocks } = student(1, run(20, 30), FULL, small);
  for (const block of blocks) {
    assert.equal(block.length, 20);
    assert.equal(new Set(block.map((q) => q.id)).size, 20);
  }
});

test('seeded swap choices retain their order and random draw count', () => {
  const exact = pct => ({ min: pct, max: pct });
  const bank = Array.from({ length: 24 }, (_, i) => ({
    id: 'i' + i, system: i % 2 === 0 ? 'a' : 'b',
    competency: i % 4 < 2 ? 'diagnosis' : 'knowledge',
    disciplines: i % 5 === 0 ? ['x', 'y'] : i % 3 === 0 ? ['y'] : ['x'],
  }));
  const expected = [
    [['i23', 'i0', 'i1', 'i14', 'i3', 'i8'], 48],
    [['i20', 'i19', 'i16', 'i7', 'i10', 'i9'], 80],
    [['i21', 'i2', 'i5', 'i22', 'i13', 'i18'], 107],
  ];
  for (const min of [35, 35.5]) {
    const spec = {
      systems: { a: exact(50), b: exact(50) },
      competencies: { diagnosis: exact(50), knowledge: exact(50) },
      disciplines: { x: { min, max: 80 }, y: { min: 45, max: 55 } },
    };
    const rng = blockplan.seededRng(71), history = [];
    let calls = 0;
    for (const [ids, expectedCalls] of expected) {
      const block = blockplan.planStudyBlock(bank, history, 6, spec, () => {
        calls++;
        return rng();
      });
      const actual = block.map(q => q.id);
      assert.deepEqual(actual, ids);
      assert.equal(calls, expectedCalls);
      history.push(actual);
    }
  }
});

test('overlapping discipline swaps preserve seeded draws from empty and retired histories', () => {
  // Every tag set occurs twice. When a replacement shares a tag with the
  // outgoing question, its gain must use the count after removal.
  const tagSets = [
    ['x', 'y', 'x', 'unknown'], ['x', 'z'], ['y', 'z', 'constructor'], ['x'],
    ['y', 'y'], ['z'], ['x', 'y', 'z'], [],
  ];
  const bank = Array.from({ length: 16 }, (_, i) => ({
    id: 'p' + i, system: 'a', competency: 'k', disciplines: tagSets[i % tagSets.length],
  }));
  const spec = {
    systems: { a: { min: 100, max: 100 } },
    competencies: { k: { min: 100, max: 100 } },
    disciplines: {
      x: { min: 61.5, max: 72 }, y: { min: 52.25, max: 63 }, z: { min: 46.75, max: 57 },
    },
  };
  // Independently recorded from the predecessor, including the block that
  // crosses exhaustion of the sixteen-question bank.
  const expected = [
    [['p5', 'p11', 'p14', 'p4', 'p1'], 44],
    [['p12', 'p6', 'p0', 'p13', 'p8'], 70],
    [['p3', 'p9', 'p7', 'p15', 'p10'], 89],
    [['p11', 'p14', 'p2', 'p1', 'p4'], 112],
  ];
  for (const history of [[], [['retired-a', 'retired-b', 'retired-c', 'retired-d'], []]]) {
    const seeded = blockplan.seededRng(1);
    let calls = 0;
    const rng = () => { calls++; return seeded(); };
    for (const [expectedIds, expectedCalls] of expected) {
      const ids = blockplan.planStudyBlock(bank, history, 5, spec, rng).map(q => q.id);
      assert.deepEqual(ids, expectedIds);
      assert.equal(calls, expectedCalls);
      history.push(ids);
    }
  }
});
