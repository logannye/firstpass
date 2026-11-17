// How the server tells the study-block planner what a student has already
// been given: lib/exam/history.ts reads it, app/api/block/route.ts passes it
// on, and lib/exam/plan.ts hands it to js/blockplan.js with the discipline
// table. test/unit/studyblock.test.mjs gates what the planner does with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as nodeModule from 'node:module';
import * as nodePath from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from '../load-typescript.mjs';
import { startDecision } from '../../lib/billing/start-decision.ts';
import { blocksGiven, HISTORY_BLOCKS } from '../../lib/exam/history.ts';
import { loadSpec } from '../../lib/exam/spec.ts';

const root = nodePath.join(nodePath.dirname(fileURLToPath(import.meta.url)), '../..');
const REFERENCE = JSON.parse(readFileSync(nodePath.join(root, 'reference/step1-specifications.json'), 'utf8'));

// --- reading it ---------------------------------------------------------------

// A stand-in for the one query. It records what was asked and answers with
// `result`, or throws it if it is an Error.
function blocksTable(result) {
  const asked = { table: null, select: null, eq: [], order: [], limit: null };
  const query = {
    select(columns) { asked.select = columns; return query; },
    eq(column, value) { asked.eq.push([column, value]); return query; },
    order(column, options) { asked.order.push([column, options]); return query; },
    limit(count) { asked.limit = count; return query; },
    then(resolve, reject) {
      if (result instanceof Error) return Promise.reject(result).then(resolve, reject);
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return { asked, db: { from(table) { asked.table = table; return query; } } };
}

async function quietly(run) {
  const real = console.error, logged = [];
  console.error = (...args) => logged.push(args);
  try { return { value: await run(), logged }; } finally { console.error = real; }
}

test('it asks for this student\'s most recent blocks, of every mode and status, in one request', async () => {
  const { db, asked } = blocksTable({ data: [], error: null });
  await blocksGiven(db, 'student-1');
  assert.equal(asked.table, 'blocks');
  assert.equal(asked.select, 'item_ids');
  assert.deepEqual(asked.eq, [['user_id', 'student-1']], 'only the student is filtered on: not mode, not status');
  assert.deepEqual(asked.order, [['started_at', { ascending: false }], ['id', { ascending: false }]],
    'newest first, so the limit keeps the recent ones; by id where two began at the same instant');
  assert.equal(asked.limit, HISTORY_BLOCKS);
  assert.equal(HISTORY_BLOCKS, 1000, 'one request returns at most 1,000 rows');
});

test('it hands the blocks over oldest first, which is the order the planner reads them in', async () => {
  const { db } = blocksTable({ data: [{ item_ids: ['c1', 'c2'] }, { item_ids: ['b1'] }, { item_ids: ['a1', 'a2'] }], error: null });
  assert.deepEqual(await blocksGiven(db, 'student-1'), [['a1', 'a2'], ['b1'], ['c1', 'c2']]);
});

test('a block with no questions recorded is an empty block, and no rows is no history', async () => {
  const { db } = blocksTable({ data: [{ item_ids: null }, { item_ids: ['a1'] }], error: null });
  assert.deepEqual(await blocksGiven(db, 'student-1'), [['a1'], []]);
  assert.deepEqual(await blocksGiven(blocksTable({ data: null, error: null }).db, 'student-1'), []);
});

// A block that cannot start because a read of old blocks failed is worse than
// a block planned as for a new student. It is said in the log, not swallowed.
for (const [what, result] of [
  ['the database answers with an error', { data: null, error: { message: 'timeout' } }],
  ['the request itself fails', new Error('network')],
]) {
  test(`when ${what}, the history is empty and the failure is logged`, async () => {
    const { value, logged } = await quietly(() => blocksGiven(blocksTable(result).db, 'student-1'));
    assert.deepEqual(value, []);
    assert.equal(logged.length, 1);
    assert.match(String(logged[0][0]), /student-1.*planned without them/);
  });
}

// --- the route ----------------------------------------------------------------

function route({ history = [['old-1', 'old-2']], planFails = false } = {}) {
  const calls = { planned: [], history: [] };
  const items = Array.from({ length: 10 }, (_, n) => ({ id: `q${n}`, stem: 'stem', options: [] }));
  const db = {
    from(table) {
      const query = {
        select() { return query; }, eq() { return query; },
        insert() { return query; },
        async maybeSingle() { return { data: null }; },
        async single() { return { data: { id: 'new-block' } }; },
        then(resolve) { resolve({ data: table === 'items' ? items : [] }); },
      };
      return query;
    },
  };
  const { POST } = loadTypeScript(new URL('../../app/api/block/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } }) },
    '@/lib/exam/db': { serviceClient: () => db },
    '@/lib/exam/session': { findActiveExamSession: async () => null },
    '@/lib/exam/limits': { allowanceFor: async () => ({ allowed: true }) },
    '@/lib/exam/history': {
      blocksGiven: async (givenDb, userId) => {
        calls.history.push([givenDb === db, userId]);
        return history;
      },
    },
    '@/lib/exam/plan': {
      planBlock: (...args) => {
        calls.planned.push(args);
        if (planFails) throw new Error('blockplan.plan: system x needs 2 items for a block of 10, bank has 1');
        return items;
      },
      blockSeconds: () => 900,
    },
    '@/lib/billing/runtime': { billingLive: () => false, billingOffersLive: () => false },
    '@/lib/billing/start-decision': { startDecision },
    '@/lib/billing/membership': { accessFor: async () => ({ full: false }), weeklyFor: async () => ({ allowed: true, served: 0, left: 100 }) },
  });
  return { calls, items, run: () => POST(new Request('http://localhost/api/block', { method: 'POST', body: JSON.stringify({ size: 10 }) })) };
}

test('a new study block is planned from the live bank, its size, and the student\'s earlier blocks', async () => {
  const r = route();
  const response = await r.run();
  assert.equal(response.status, 200);
  assert.deepEqual(r.calls.history, [[true, 'owner']], 'read once, for the signed-in student, with the service client');
  assert.equal(r.calls.planned.length, 1);
  const [bank, size, history] = r.calls.planned[0];
  assert.deepEqual(bank, r.items);
  assert.equal(size, 10);
  assert.deepEqual(history, [['old-1', 'old-2']]);
});

// A bank too thin to fill a block is not an unhandled failure: the student is
// told, as the exam path already tells them.
test('a block the bank cannot fill is refused with a message, not a crash', async () => {
  const r = route({ planFails: true });
  const { value: response, logged } = await quietly(() => r.run());
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /item bank cannot/);
  assert.equal(logged.length, 1, 'and it is logged');
});

// --- the planner's wrapper ------------------------------------------------------

// lib/exam/plan.ts with a stand-in for js/blockplan.js, to see what it is handed.
function planWith(blockplan) {
  return loadTypeScript(new URL('../../lib/exam/plan.ts', import.meta.url), {
    'node:module': { createRequire: () => () => blockplan },
    'node:path': nodePath,
    './spec': { loadSpec },
    '../../reference/step1-specifications.json': REFERENCE,
  });
}

test('the planner is handed the history and the published discipline ranges', () => {
  const seen = [];
  const { planBlock } = planWith({
    EXAM_DAY: { blocks: 14, blockSize: 20 },
    planStudyBlock: (...args) => { seen.push(args); return ['planned']; },
  });
  const bank = [{ id: 'q1' }], history = [['q0']];
  assert.deepEqual(planBlock(bank, 20, history), ['planned']);
  const [gotBank, gotHistory, gotSize, spec] = seen[0];
  assert.equal(gotBank, bank);
  assert.equal(gotHistory, history);
  assert.equal(gotSize, 20);
  assert.deepEqual(spec.systems, loadSpec().systems);
  assert.deepEqual(spec.competencies, loadSpec().competencies);
  const rows = Object.keys(REFERENCE.disciplines).filter((k) => !k.startsWith('_'));
  assert.equal(rows.length, 11);
  assert.deepEqual(Object.keys(spec.disciplines), rows, 'every published row, and none of the table\'s notes about itself');
  for (const d of rows) {
    assert.deepEqual(spec.disciplines[d], { min: REFERENCE.disciplines[d].min, max: REFERENCE.disciplines[d].max });
  }
});

test('with no history given, the planner is handed none', () => {
  const seen = [];
  const { planBlock } = planWith({
    EXAM_DAY: { blocks: 14, blockSize: 20 },
    planStudyBlock: (...args) => { seen.push(args); return []; },
  });
  planBlock([{ id: 'q1' }], 10);
  assert.deepEqual(seen[0][1], []);
});

// The real file, the real planner and the shipped bank, end to end.
test('the wrapper, run for real, gives a block with nothing the student has already met', () => {
  const win = {};
  new Function('window', readFileSync(nodePath.join(root, 'data/questions.js'), 'utf8'))(win);
  const bank = win.STEP1_QUESTIONS;
  const { planBlock } = loadTypeScript(new URL('../../lib/exam/plan.ts', import.meta.url), {
    'node:module': nodeModule, 'node:path': nodePath, './spec': { loadSpec },
    '../../reference/step1-specifications.json': REFERENCE,
  });
  const history = [];
  for (let b = 0; b < 5; b++) history.push(planBlock(bank, 20, history.slice()).map((q) => q.id));
  assert.equal(new Set(history.flat()).size, 100, 'five blocks of twenty, a hundred different questions');
});
