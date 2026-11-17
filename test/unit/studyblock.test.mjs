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
//      met longest ago;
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

test('a first block is split over the systems by largest remainder, as before', () => {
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

// 40 is the one size at which every cell has a whole number inside its
// published range (test/unit/blockplan.test.mjs pins that). So a 40-question
// block is held to the published ranges themselves, whatever came before it.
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
// Measured over twelve students and 1,400 questions each: never at 20, 30 or
// 40 questions. At 10 it happens in blocks 66 to 76 of the first pass, 33 to
// 40 times (2.4 to 2.9% of the questions). The cause is arithmetic: the only
// whole number of Diagnosis questions inside 20-25% of ten is 2, so a student
// working in tens runs out of unmet Medical Knowledge questions while some
// thirty unmet Diagnosis questions are still being handed out two at a time.
const NEEDLESS_REPEATS = { 10: 0.035, 20: 0, 30: 0, 40: 0 };
for (const n of SIZES) {
  test(`${n}-question blocks: no question is repeated while its system holds one not yet met`, () => {
    const pool = countBy(BANK, 'system');
    for (const seed of SEEDS) {
      let needless = 0, blocksSoFar = 0;
      walk(student(seed, run(n, Math.ceil(1400 / n))).blocks, (block, b, lastGiven) => {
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
          assert.ok(repeated.length >= needed);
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
  // 684 questions; 35 blocks of 20 is 700.
  for (const seed of SEEDS) {
    const met = new Set(student(seed, run(20, 70)).blocks.slice(0, 35).flat().map((q) => q.id));
    assert.ok(met.size >= 0.97 * BANK.length, `seed ${seed}: ${met.size} of ${BANK.length} met after 700 questions`);
  }
});

test('when a system must repeat, it never repeats the block before, and takes the questions met longest ago', () => {
  for (const seed of SEEDS) {
    for (const n of [20, 40]) {
      let repeats = 0;
      walk(student(seed, run(n, Math.ceil(1400 / n))).blocks, (block, b, lastGiven) => {
        const chosen = new Set(block.map((q) => q.id));
        for (const q of block) {
          if (!lastGiven.has(q.id)) continue;
          repeats++;
          assert.notEqual(lastGiven.get(q.id), b - 1, `seed ${seed}, block ${b + 1}: ${q.id} was in the block before`);
          // No question of the same system and task, left out of this block,
          // was met longer ago (or never).
          for (const other of BANK) {
            if (other.system !== q.system || other.competency !== q.competency || chosen.has(other.id)) continue;
            const when = lastGiven.has(other.id) ? lastGiven.get(other.id) : -1;
            assert.ok(when >= lastGiven.get(q.id),
              `seed ${seed}, block ${b + 1}: took ${q.id} (block ${lastGiven.get(q.id) + 1}) over ${other.id} (${when + 1 || 'never'})`);
          }
        }
      });
      assert.ok(repeats > 0, 'the run was long enough to make the planner repeat');
    }
  }
});

// --- no favoured question ----------------------------------------------------

// The defect this replaces: the swap step took the first suitable question in
// the order the bank arrived in, so one question turned up in 27% of
// 20-question blocks where an even share was about 3%. An even share of a
// system's seats is seats / pool; nothing may get more than twice that, in
// either order of the bank. 1,500 first blocks: an even share is 25 to 50
// draws, and twice it is more than five standard deviations away.
for (const [order, bank] of [['as shipped', BANK], ['reversed', BANK.slice().reverse()]]) {
  test(`no question is favoured in a new student's 20-question block (bank ${order})`, () => {
    const BLOCKS = 1500;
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
  // that would help: over 100 students at 10 questions, one check in 154,000
  // was two questions outside. At 20, 30 and 40 none was more than one.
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

// A made-up bank with every system, small enough to be met several times over.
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
