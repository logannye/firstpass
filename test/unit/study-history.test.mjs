import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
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
import { planningRoster } from '../../lib/exam/planning-roster.ts';
import { loadTypeScript } from '../load-typescript.mjs';
import { startDecision } from '../../lib/billing/start-decision.ts';
import { allSeenItems, blocksGiven, HISTORY_BLOCKS } from '../../lib/exam/history.ts';
import { LABELS } from '../../lib/exam/report-labels.ts';
import { loadSpec } from '../../lib/exam/spec.ts';
import * as explanations from '../../lib/exam/explanations.ts';
import { loadBank } from '../../tools/right-answers.mjs';
import { loadExplanations, validateManifest } from '../../tools/approved-explanations.mjs';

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

test('unseen history includes blocks beyond the mixed planner cap and rejects an incomplete page', async () => {
  const rows = Array.from({ length: 1002 }, (_, n) => ({ item_ids: [`q${n}`] }));
  rows[500].item_ids.push('q0');
  function paged(fail) {
    return { from(table) {
      assert.equal(table, 'blocks');
      return {
        select(columns, options) { assert.equal(columns, 'item_ids'); assert.equal(options.count, 'exact'); return this; },
        eq(column, owner) { assert.deepEqual([column, owner], ['user_id', 'student']); return this; },
        order(column) { assert.equal(column, 'id'); return this; },
        range(from) { return { count: rows.length, data: fail && from > 0 ? [] : rows.slice(from, from + 450) }; },
      };
    } };
  }
  const seen = await allSeenItems(paged(false), 'student');
  assert.equal(seen.size, rows.length);
  assert.ok(seen.has('q0') && seen.has('q1001'));
  await assert.rejects(allSeenItems(paged(true), 'student'), /incomplete study history/);
});

// --- the route ----------------------------------------------------------------

function route({
  history = [['old-1', 'old-2']], planFails = false, mode = 'study',
  items = Array.from({ length: 10 }, (_, n) => ({ id: `q${n}`, stem: 'stem', options: [], status: 'live' })),
  badRoster = null, historyError = false, active = null, activeExam = null, insertError = null, user = { id: 'owner' },
} = {}) {
  const calls = { planned: [], history: [], rosters: [], inserts: [] };
  const live = items.filter(q => q.status === 'live');
  const meta = q => ({ id: q.id, system: q.system || 'system', competency: q.competency || 'task', disciplines: q.disciplines || [] });
  const db = {
    async rpc(name, args) {
      assert.equal(name, 'live_block_planning_roster');
      calls.rosters.push(args.p_study);
      // Focus fixtures carry real approvals. The metadata-only route fixtures
      // already represent rows that passed the validator.
      const hasRecords = live.some(q => q.explanation && typeof q.explanation === 'object');
      const ready = live.filter(q => !args.p_study || !hasRecords || explanations.hasShownExplanation(q));
      return badRoster ?? { data: { total: ready.length, groups: ready.map(q => ({
        ...meta(q), needs_check: false, ids: [q.id],
      })) } };
    },
    from() {
      const query = {
        select() { return query; }, eq() { return query; }, order() { return query; },
        insert(row) { calls.inserts.push(row); return query; },
        async maybeSingle() { return { data: active }; },
        async single() { return insertError ? { error: insertError } : { data: { id: 'new-block' } }; },
        then(resolve) { resolve({ data: [] }); },
      };
      return query;
    },
  };
  const { GET, POST } = loadTypeScript(new URL('../../app/api/block/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': { serviceClient: () => db },
    '@/lib/exam/session': {
      findActiveExamSession: async () => mode === 'exam' ? { id: 'day', status: 'block', current_block_index: 0 } : activeExam,
      normalizeExamSession: async (_db, session) => session,
      examSessionSnapshot: () => ({ block: { durationSeconds: 1800, secondsRemaining: 1800 } }),
    },
    '@/lib/exam/limits': { allowanceFor: async () => ({ allowed: true }) },
    '@/lib/exam/history': {
      allSeenItems: async (givenDb, userId) => {
        assert.equal(givenDb, db);
        assert.equal(userId, 'owner');
        if (historyError) throw new Error('failed history read');
        return new Set(history.flat());
      },
      blocksGiven: async (givenDb, userId) => {
        calls.history.push([givenDb === db, userId]);
        return history;
      },
    },
    '@/lib/exam/planning-roster': {
      planningRoster, chosenRows: async (_db, planned) => planned.map(q => items.find(row => row.id === q.id)),
    },
    '@/lib/exam/plan': {
      ...planWith({ EXAM_DAY: { blocks: 14, blockSize: 20 }, shuffle: list => list.reverse() }),
      planEligibleStudyBlock: (...args) => {
        calls.planned.push(args);
        if (planFails) throw new Error('blockplan.plan: system x needs 2 items for a block of 10, bank has 1');
        return args[0].slice(-args[1]);
      },
      planExamBlock: (bank, prior) => { calls.planned.push([bank, prior]); return bank.slice(-20); },
      EXAM_BLOCK_SIZE: 20,
      blockSeconds: () => 900,
    },
    '@/lib/billing/runtime': { billingLive: () => false, billingOffersLive: () => false },
    '@/lib/billing/start-decision': { startDecision },
    '@/lib/billing/membership': { accessFor: async () => ({ full: false }), weeklyFor: async () => ({ allowed: true, served: 0, left: 100 }) },
  });
  return {
    calls, items: items.map(meta),
    run: (focus) => POST(new Request('http://localhost/api/block', { method: 'POST', body: JSON.stringify({ mode, size: 10, focus }) })),
    counts: (query = {}) => GET(new Request('http://localhost/api/block?' + new URLSearchParams({ availability: 'study', ...query }))),
  };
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

// The last live IDs must reach both planners even with a lower configured
// PostgREST cap. Only the public presentation fields reach the browser.
for (const mode of ['study', 'exam']) {
  const live = Array.from({ length: 1031 }, (_, n) => ({
    id: `q${String(n).padStart(4, '0')}`, stem: 'stem', options: [], status: 'live', answer: 'A', explanation: 'private',
  }));
  const items = [...live, { id: 'z', status: 'retired' }].reverse();
  test(`${mode} serves questions beyond row 1000 from the complete live bank`, async () => {
    const r = route({ mode, items });
    const response = await r.run();
    assert.equal(response.status, 200);
    assert.deepEqual(r.calls.rosters, [mode === 'study']);
    assert.deepEqual(r.calls.planned[0][0].map(q => q.id), live.map(q => q.id));
    assert.doesNotMatch(JSON.stringify(r.calls.planned[0][0]), /"stem"|"answer"|"explanation"/);
    const body = await response.json();
    assert.deepEqual(body.items.map(row => row.id), live.slice(mode === 'study' ? -10 : -20).map(row => row.id));
    assert.deepEqual(r.calls.inserts[0].item_ids, body.items.map(row => row.id));
    assert.doesNotMatch(JSON.stringify(body), /"answer"|"explanation"|private/);
  });

  for (const [failure, badRoster] of [
    ['failed roster', { data: null, error: { message: 'unavailable' }, count: null }],
    ['missing rows', { data: { groups: [], total: 581 } }],
  ]) {
    test(`${mode} does not create a block from a partial bank (${failure})`, async () => {
      const r = route({ mode, items, badRoster });
      const { value: response } = await quietly(() => r.run());
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'could not load item bank' });
      assert.deepEqual(r.calls.planned, []);
      assert.deepEqual(r.calls.inserts, []);
    });
  }
}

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
    './explanations': explanations,
    './report-labels': { LABELS },
    '../../reference/step1-specifications.json': REFERENCE,
  });
}

// A stored question with an explanation the site would show, and ways to
// spoil it. The record is made the way the manifest's are: bound to the
// question by its hash.
function explained(id, change = {}) {
  const q = { id, system: 'cardiovascular', stem: `Stem of ${id}`, answer: 'A', options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }] };
  const explanation = {
    status: 'approved', questionHash: explanations.questionHash(q), text: 'Why A is correct.',
    reviewedBy: 'A reviewer', reviewedAt: '2026-11-17T00:00:00Z', source: 'a test',
  };
  return { ...q, explanation, ...change };
}

test('availability and focused deals use the same live, approved, unseen questions', async () => {
  const topic = { kind: 'system', key: 'cardiovascular' };
  const subject = { kind: 'discipline', key: 'physiology' };
  const items = Array.from({ length: 11 }, (_, n) => explained(`cv${n}`, { status: 'live', disciplines: ['pathology', 'physiology'] }));
  items.push(explained('gi', { status: 'live', system: 'gastrointestinal', disciplines: ['nutrition'] }),
    explained('draft', { status: 'draft', disciplines: [] }),
    explained('reworded', { status: 'live', stem: 'Changed after review.', disciplines: [] }));
  const fixture = { items, history: [['cv0']], pageSize: 4 };
  const r = route(fixture);
  const counts = await r.counts();
  assert.equal(counts.headers.get('cache-control'), 'private, no-store');
  const availability = await counts.json();
  assert.equal(availability.unseen, 11);
  assert.deepEqual(availability.systems.find(o => o.key === topic.key),
    { key: 'cardiovascular', label: 'Cardiovascular System', unseen: 10 });
  assert.equal(availability.disciplines.find(o => o.key === subject.key).unseen, 10);
  assert.equal(availability.disciplines.find(o => o.key === 'genetics').unseen, 0);
  assert.equal(JSON.stringify(availability).includes('cv0'), false);
  assert.deepEqual(r.calls.inserts, []);
  for (const focus of [topic, subject]) {
    const response = await r.run(focus);
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(new Set(payload.items.map(q => q.id)), new Set(items.slice(1, 11).map(q => q.id)));
    assert.ok(payload.items.every(q => !('answer' in q) && !('explanation' in q) && !('system' in q)));
    assert.deepEqual(r.calls.inserts.at(-1).item_ids, payload.items.map(q => q.id));
  }
  const depleted = route({ ...fixture, history: [['cv0', 'cv1']] });
  const shortage = await depleted.run(topic);
  assert.equal(shortage.status, 409);
  assert.equal((await shortage.json()).available, 9);
  assert.deepEqual(depleted.calls.inserts, []);
  for (const invalid of [null, 'cardiovascular', { kind: 'system', key: '__proto__' }, { kind: 'system', key: 'physiology' }]) {
    assert.equal((await r.run(invalid)).status, 400);
  }
  const failed = route({ ...fixture, historyError: true });
  assert.equal((await quietly(() => failed.counts())).value.status, 503);
  assert.equal((await quietly(() => failed.run(topic))).value.status, 503);
  assert.deepEqual(failed.calls.inserts, []);
  const closed = route({ ...fixture, user: null });
  assert.equal((await closed.counts()).status, 401);
  assert.equal((await closed.run(topic)).status, 401);
  assert.deepEqual(closed.calls.rosters, []);
  for (const conflict of [{ active: { id: 'other', mode: 'study' } }, { insertError: { code: '23505' } }]) {
    const response = await route({ ...fixture, ...conflict }).run(topic);
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'active_block');
  }
});

test('single-topic availability counts only verified unseen roster members in the selected topic', async () => {
  const r = route({
    items: [
      explained('eligible', { status: 'live', disciplines: ['physiology'] }),
      explained('seen', { status: 'live', disciplines: ['physiology'] }),
      explained('other', { status: 'live', system: 'gastrointestinal', disciplines: ['nutrition'] }),
      explained('stale', { status: 'live', stem: 'Edited after approval', disciplines: ['physiology'] }),
    ],
    history: [['seen']],
  });
  for (const focus of [{ kind: 'system', key: 'cardiovascular' }, { kind: 'discipline', key: 'physiology' }]) {
    const response = await r.counts(focus);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), { unseen: 1 });
  }
  assert.deepEqual(r.calls.rosters, [true, true]);
  for (const query of [{ kind: 'system' }, { key: 'physiology' }, { kind: 'system', key: '__proto__' }]) {
    assert.equal((await r.counts(query)).status, 400);
  }
  assert.equal(r.calls.rosters.length, 2);
  assert.deepEqual(r.calls.inserts, []);
});

test('a combined focus counts and deals the unseen intersection without filling shortages from either broader pool', async () => {
  const focus = { system: 'cardiovascular', discipline: 'physiology' };
  const candidates = Array.from({ length: 11 }, (_, n) =>
    explained(`both-${n}`, { status: 'live', disciplines: ['pathology', 'physiology'] }));
  const items = [...candidates,
    explained('cardiac-only', { status: 'live', disciplines: ['pharmacology'] }),
    explained('physiology-only', { status: 'live', system: 'gastrointestinal', disciplines: ['physiology'] }),
    explained('retired', { status: 'retired', disciplines: ['physiology'] }),
    explained('stale', { status: 'live', stem: 'Changed after approval.', disciplines: ['physiology'] }),
  ];
  const fixture = { items, history: [['both-0']] };
  const r = route(fixture);
  for (const [selection, unseen] of [[{ system: focus.system }, 11], [{ discipline: focus.discipline }, 11], [focus, 10]]) {
    const counts = await r.counts(selection);
    assert.equal(counts.status, 200);
    assert.deepEqual(await counts.json(), { unseen });
  }
  const response = await r.run(focus);
  assert.equal(response.status, 200);
  const ids = (await response.json()).items.map(q => q.id);
  assert.equal(ids.length, 10);
  assert.deepEqual(new Set(ids), new Set(candidates.slice(1).map(q => q.id)));
  assert.deepEqual(r.calls.inserts[0].item_ids, ids);
  const depleted = route({ ...fixture, history: [ids, ['both-0']] });
  assert.deepEqual(await (await depleted.counts(focus)).json(), { unseen: 0 });
  const shortage = await depleted.run(focus);
  assert.equal(shortage.status, 409);
  assert.equal((await shortage.json()).available, 0);
  assert.deepEqual(depleted.calls.inserts, []);

  for (const invalid of [{ ...focus, discipline: '__proto__' }, { ...focus, system: '' }, { ...focus, kind: 'system', key: 'cardiovascular' }]) {
    assert.equal((await r.counts(invalid)).status, 400);
    assert.equal((await r.run(invalid)).status, 400);
  }
  assert.equal((await route({ mode: 'exam' }).run(focus)).status, 400);
});

test('an ongoing exam day or its concurrent creation is a recoverable focused-start conflict', async () => {
  const focus = { kind: 'system', key: 'cardiovascular' };
  for (const status of ['tutorial', 'break']) {
    const r = route({ activeExam: { id: 'exam', status } });
    const response = await r.run(focus);
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'active_block');
    assert.deepEqual(r.calls.rosters, []);
  }
  const items = Array.from({ length: 10 }, (_, n) => explained(`cv${n}`, { status: 'live' }));
  const raced = await route({ items, insertError: { code: 'P0001' } }).run(focus);
  assert.equal(raced.status, 409);
  assert.equal((await raced.json()).code, 'active_block');
});

test('the planner is handed the history and the published discipline ranges', () => {
  const seen = [];
  const { planBlock } = planWith({
    EXAM_DAY: { blocks: 14, blockSize: 20 },
    planStudyBlock: (...args) => { seen.push(args); return ['planned']; },
  });
  const bank = [explained('q1')], history = [['q0']];
  assert.deepEqual(planBlock(bank, 20, history), ['planned']);
  const [gotBank, gotHistory, gotSize, spec] = seen[0];
  assert.deepEqual(gotBank, bank);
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
  planBlock([explained('q1')], 10);
  assert.deepEqual(seen[0][1], []);
});

// Logan, 2026-11-17: a study block deals only questions that have an
// explanation, so every question of a finished block can be studied on its
// review page. "Has an explanation" is the check the review page itself makes
// before it shows one, so a question is dealt only if its explanation would
// be shown.
test('a study block is planned only from questions whose explanation would be shown', () => {
  const seen = [];
  const { planBlock } = planWith({
    EXAM_DAY: { blocks: 14, blockSize: 20 },
    planStudyBlock: (...args) => { seen.push(args); return []; },
  });
  const good = explained('q1'), alsoGood = explained('q2');
  const bank = [
    good,
    { ...explained('q3'), explanation: null },                                                    // none
    explained('q4', { stem: 'The stem was edited after the review.' }),                           // reviewed as another question
    { ...explained('q5'), explanation: { ...explained('q5').explanation, status: 'draft' } },     // not approved
    { ...explained('q6'), explanation: { ...explained('q6').explanation, parts: { point: 'p' } } }, // damaged parts
    { id: 'q7', system: 'cardiovascular' },                                                       // not a whole question
    alsoGood,
  ];
  planBlock(bank, 10);
  assert.deepEqual(seen[0][0].map((q) => q.id), ['q1', 'q2']);
  assert.equal(seen[0][0][0], good, 'the rows themselves, not copies');
});

test('an exam-day block is still planned from the whole bank', () => {
  const seen = [];
  const { planExamBlock } = planWith({
    EXAM_DAY: { blocks: 14, blockSize: 20 },
    planExamBlock: (...args) => { seen.push(args); return []; },
  });
  const bank = [explained('q1'), { id: 'q2' }];
  planExamBlock(bank, []);
  assert.equal(seen[0][0], bank);
});

// The real file, the real planner and the shipped bank, end to end.
test('the wrapper, run for real on the shipped bank, deals only explained questions at every size', () => {
  // The bank as the seed stores it: each question with its approved
  // explanation from the manifest, or none.
  const questions = loadBank();
  const approved = validateManifest(questions, loadExplanations());
  const bank = questions.map((q) => ({ ...q, explanation: approved.get(q.id) ?? null }));
  const { planBlock } = loadTypeScript(new URL('../../lib/exam/plan.ts', import.meta.url), {
    'node:module': nodeModule, 'node:path': nodePath, './spec': { loadSpec },
    './explanations': explanations,
    './report-labels': { LABELS },
    '../../reference/step1-specifications.json': REFERENCE,
  });
  assert.ok(approved.size >= 120, 'the manifest held 120 when this was written');
  // A student who has already met questions that have no explanation (every
  // student before this rule) is planned for all the same.
  const before = questions.filter((q) => !approved.has(q.id)).slice(0, 40).map((q) => q.id);
  const history = [before];
  for (let b = 0; b < 3; b++) history.push(planBlock(bank, 20, history.slice()).map((q) => q.id));
  const dealt = history.slice(1).flat();
  assert.equal(dealt.length, 60);
  assert.ok(dealt.every((id) => approved.has(id)), 'every question dealt has an approved explanation');
  for (const block of history.slice(1)) assert.equal(new Set(block).size, 20, 'no question twice in one block');
  assert.ok(history[1].every((id) => !before.includes(id)));
  // How soon a question comes round again is the planner's business
  // (test/unit/studyblock.test.mjs); with this few explained questions it can
  // be within three blocks, because the planner holds the physician-task
  // ranges before it avoids a repeat.
  // Every size on the start screen can be filled.
  for (const size of [10, 20, 30, 40]) {
    const block = planBlock(bank, size, []);
    assert.equal(block.length, size);
    assert.ok(block.every((q) => approved.has(q.id)));
  }
});

test('compact metadata deals the identical ordered block for every size and the same history and randomness', () => {
  const questions = loadBank();
  const approved = validateManifest(questions, loadExplanations());
  const bank = questions.map(q => ({ ...q, explanation: approved.get(q.id) ?? null }))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const allocator = nodeModule.createRequire(import.meta.url)('../../js/blockplan.js');
  const { planBlock, planEligibleStudyBlock, studyBank } = planWith({
    ...allocator,
    planStudyBlock: (bank, history, size, spec) => allocator.planStudyBlock(bank, history, size, spec, allocator.seededRng(79)),
  });
  const compact = studyBank(bank).map(({ id, system, competency, disciplines }) => ({ id, system, competency, disciplines }));
  const ids = rows => rows.map(q => q.id);
  const history = [ids(compact.slice(0, 12)), ids(compact.slice(60, 88))];
  for (const size of [10, 20, 30, 40]) {
    assert.deepEqual(ids(planEligibleStudyBlock(compact, size, history)), ids(planBlock(bank, size, history)));
  }
});
