// Which rows a block's review is read from, and whose
// (lib/exam/block-review.ts). The loader is run as it is against a stand-in
// database that holds two students' blocks and remembers every table it was
// asked for. The rules that turn rows into a review are the real ones.
//
// The loader is given a client that can read every account's rows and the
// answer key, so each test here is about a read that must not happen, or a
// row that must not be let through.
import { test } from 'node:test';
import { reviewDistinction } from '../../lib/exam/review-findings.ts';
import { loadBank } from '../../tools/right-answers.mjs';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { readAll, inPieces, REPORTS_START } from '../../lib/exam/report-core.ts';
import { questionHash, publicQuestionHash, approvedExplanation, approvedParts, textOf } from '../../lib/exam/explanations.ts';
import { reviewOptionLabels } from '../../lib/exam/review-option-labels.ts';
import * as missedReview from '../../lib/exam/missed-review.ts';
import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import * as core from '../../lib/exam/block-review-core.ts';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';

const OWNED = '00000000-0000-4000-8000-0000000000a1';
const OTHERS = '00000000-0000-4000-8000-0000000000a2';
// An hour after recording began, whenever that is set to be.
const AFTER = new Date(Date.parse(ACTIVITY_START) + 60 * 60 * 1000).toISOString();
const ENDED = new Date(Date.parse(ACTIVITY_START) + 80 * 60 * 1000).toISOString();

const options = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, text: `Option ${label}` }));
const question = (id, answer, explanation) => {
  const q = { id, answer, stem: `Stem of ${id}`, options, stem_blocks: null, option_headers: null, media: null };
  q.explanation = explanation === 'approved'
    ? { status: 'approved', questionHash: questionHash(q), text: `Why ${answer}`, reviewedBy: 'Fixture reviewer', reviewedAt: REPORTS_START, source: 'test-only' }
    : explanation;
  return q;
};

function fixture() {
  const tables = {
    blocks: [
      { id: OWNED, user_id: 'owner', mode: 'study', status: 'ended', size: 3, item_ids: ['q1', 'q2', 'q3'],
        started_at: AFTER, ended_at: ENDED },
      { id: OTHERS, user_id: 'other', mode: 'study', status: 'ended', size: 3, item_ids: ['q1', 'q2', 'q3'],
        started_at: AFTER, ended_at: ENDED },
    ],
    items: [
      question('q1', 'A', 'approved'),
      // Written, and not approved: it is not shown.
      question('q2', 'B', { status: 'draft', text: 'NOT APPROVED' }),
      question('q3', 'C', null),
      question('q9', 'E', 'approved'),
    ],
    responses: [
      { block_id: OWNED, item_id: 'q1', chosen: 'A', marked: false },
      { block_id: OWNED, item_id: 'q2', chosen: 'D', marked: true },
      // The other student's answers to the same questions.
      { block_id: OTHERS, item_id: 'q1', chosen: 'E', marked: true },
      { block_id: OTHERS, item_id: 'q3', chosen: 'C', marked: true },
    ],
    block_item_activity: [
      { block_id: OWNED, item_id: 'q1', seconds_open: 84, answers: [[30, 'A']] },
      { block_id: OWNED, item_id: 'q2', seconds_open: 91, answers: [[12, 'B'], [40, 'D']] },
      { block_id: OTHERS, item_id: 'q3', seconds_open: 300, answers: [[5, 'A'], [9, 'C']] },
    ],
  };
  const reads = [];
  const state = { errorTable: null };
  const db = { from(table) {
    const filters = [];
    reads.push(table);
    const result = () => {
      const rows = tables[table].filter((row) => filters.every((keep) => keep(row)));
      return { data: rows, error: state.errorTable === table ? Error('database unavailable') : null, count: rows.length };
    };
    return {
      select() { return this; },
      eq(key, value) { filters.push((row) => row[key] === value); return this; },
      in(key, values) { filters.push((row) => values.includes(row[key])); return this; },
      order() { return this; },
      range() { return this; },
      maybeSingle: async () => { const r = result(); return { ...r, data: r.data[0] ?? null }; },
      then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
    };
  } };
  const { loadBlockReview } = loadTypeScript(new URL('../../lib/exam/block-review.ts', import.meta.url), {
    './report': { pageOf: async (query) => { const r = await query; if (r.error) throw r.error; return { rows: r.data ?? [], total: r.count }; } },
    './report-core': { readAll, inPieces, REPORTS_START },
    './study-reasoning': studyReasoning,
    './missed-review': missedReview,
    './review-option-labels': { reviewOptionLabels },
    './explanations': { approvedExplanation, approvedParts, publicQuestionHash },
    './block-review-core': core,
    './review-findings': { reviewDistinction },
  });
  return { tables, reads, state, load: (user = 'owner', id = OWNED) => loadBlockReview(db, user, id) };
}

test('an id that is not a block id reads nothing', async () => {
  for (const id of ['x', '', `${OWNED}'--`, 'undefined']) {
    const f = fixture();
    assert.equal(await f.load('owner', id), null);
    assert.deepEqual(f.reads, [], JSON.stringify(id));
  }
});

test('a block that is not this student\'s finished study block is no block, and nothing private is read', async () => {
  const cases = {
    'another student\'s block': (f) => f.load('owner', OTHERS),
    'a block that is still open': (f) => { f.tables.blocks[0].status = 'active'; return f.load(); },
    'a block that was abandoned': (f) => { f.tables.blocks[0].status = 'abandoned'; return f.load(); },
    'an exam block': (f) => { f.tables.blocks[0].mode = 'exam'; return f.load(); },
    'a block from before reports began': (f) => { f.tables.blocks[0].started_at = '2026-11-12T23:59:59.000Z'; return f.load(); },
    'a block that does not exist': (f) => f.load('owner', '00000000-0000-4000-8000-0000000000ff'),
  };
  for (const [name, run] of Object.entries(cases)) {
    const f = fixture();
    assert.equal(await run(f), null, name);
    assert.deepEqual(f.reads, ['blocks'], `${name}: questions, answers or records were read`);
  }
});

test('the owner\'s finished study block is reviewed from its own rows only', async () => {
  const f = fixture();
  const review = await f.load();
  assert.deepEqual([...f.reads].sort(), ['block_item_activity', 'blocks', 'items', 'responses']);
  assert.equal(review.endedAt, ENDED);
  assert.equal(review.begunBefore, false);
  assert.equal(review.size, 3);
  assert.equal(review.correct, 1);
  assert.equal(review.given, 3);
  assert.equal(review.timed, true);
  const column = (key) => review.questions.map((q) => q[key]);
  assert.deepEqual(column('chosen'), ['A', 'D', null], 'the other student\'s answers are not this block\'s');
  assert.deepEqual(column('marked'), [false, true, false]);
  assert.deepEqual(column('answer'), ['A', 'B', 'C']);
  assert.deepEqual(column('seconds'), [84, 91, null], 'the other student\'s times are not this block\'s');
  assert.deepEqual(column('letters'), [['A'], ['B', 'D'], []]);
  assert.deepEqual(column('explanation'), ['Why A', null, null], 'only an approved explanation is shown');
  assert.deepEqual(column('stem'), ['Stem of q1', 'Stem of q2', 'Stem of q3']);
  assert.doesNotMatch(JSON.stringify(review), /questionHash|reviewedBy|test-only|NOT APPROVED|q9|Why E/);
});

test('an approved explanation in parts is read in its order; parts that do not fit the question show nothing', async () => {
  const parts = { point: 'The point.', right: 'Why B.', wrong: { A: 'Not A.', C: 'Not C.', D: 'Not D.', E: 'Not E.' } };
  const inParts = (f, over = {}) => {
    const q = f.tables.items.find((row) => row.id === 'q2');
    q.explanation = { status: 'approved', questionHash: questionHash(q), text: textOf(parts, q), parts,
      reviewedBy: 'Fixture reviewer', reviewedAt: REPORTS_START, source: 'test-only', ...over };
  };
  const f = fixture();
  inParts(f);
  // The owner answered D to question 2, whose key is B.
  const second = (await f.load()).questions[1];
  assert.deepEqual(second.teaching, {
    point: 'The point.', given: { label: 'D', why: 'Not D.' }, right: { label: 'B', why: 'Why B.' },
    others: [{ label: 'A', why: 'Not A.' }, { label: 'C', why: 'Not C.' }, { label: 'E', why: 'Not E.' }],
  });
  assert.equal(second.explanation, textOf(parts, f.tables.items.find((row) => row.id === 'q2')));

  const damaged = fixture();
  inParts(damaged, { parts: { ...parts, wrong: { A: 'Not A.' } } });
  const shown = (await damaged.load()).questions[1];
  assert.equal(shown.teaching, null);
  assert.equal(shown.explanation, null);
});

test('the names of a table\'s columns and the parts of a stem are read with the question', async () => {
  const f = fixture();
  const third = f.tables.items.find((q) => q.id === 'q3');
  third.option_headers = ['Calcium', 'Phosphorus'];
  third.options = ['A', 'B', 'C'].map((label) => ({ label, text: 'Increased, Decreased', cells: ['Increased', 'Decreased'] }));
  third.stem_blocks = [{ type: 'paragraph', text: 'Shown.' }, { type: 'chart', labels: ['x'], values: [3] }];
  const q = (await f.load()).questions[2];
  assert.equal(q.answerText, 'Calcium: Increased; Phosphorus: Decreased');
  assert.deepEqual(q.options[0], { label: 'A', text: 'Calcium: Increased; Phosphorus: Decreased' });
  assert.deepEqual(q.parts, [
    { kind: 'text', text: 'Shown.' },
    { kind: 'chart', title: '', caption: '', points: [{ label: 'x', value: 3 }] },
  ]);
});

test('the system and the disciplines of a question are read with it', async () => {
  const f = fixture();
  const first = f.tables.items.find((q) => q.id === 'q1');
  first.system = 'behavioral-nervous';
  first.disciplines = ['pathology', 'pharmacology'];
  const questions = (await f.load()).questions;
  assert.equal(questions[0].system, 'behavioral-nervous');
  assert.deepEqual(questions[0].disciplines, ['pathology', 'pharmacology']);
  // A row with neither says neither.
  assert.equal(questions[1].system, null);
  assert.deepEqual(questions[1].disciplines, []);
});

test('a block the server closed without a stamp is dated by when it began', async () => {
  const f = fixture();
  f.tables.blocks[0].ended_at = null;
  assert.equal((await f.load()).endedAt, AFTER);
});

test('a block that began before recording did is reviewed without its record', async () => {
  const f = fixture();
  f.tables.blocks[0].started_at = new Date(Date.parse(ACTIVITY_START) - 1000).toISOString();
  const review = await f.load();
  assert.equal(review.begunBefore, true);
  assert.equal(review.timed, false);
  assert.deepEqual(review.questions.map((q) => q.seconds), [null, null, null]);
  assert.deepEqual(review.questions.map((q) => q.letters), [[], [], []]);
  assert.deepEqual(review.questions.map((q) => q.chosen), ['A', 'D', null]);
});

test('a block with nothing recorded is reviewed without times', async () => {
  const f = fixture();
  f.tables.block_item_activity = [];
  const review = await f.load();
  assert.equal(review.timed, false);
  assert.deepEqual(review.questions.map((q) => q.seconds), [null, null, null]);
  assert.deepEqual(review.questions.map((q) => q.chosen), ['A', 'D', null]);
});

test('a read that fails is a failure, not a review with something missing', async () => {
  for (const table of ['blocks', 'items', 'responses', 'block_item_activity']) {
    const f = fixture();
    f.state.errorTable = table;
    await assert.rejects(f.load(), /database unavailable/, table);
  }
  const f = fixture();
  f.tables.items = f.tables.items.filter((q) => q.id !== 'q2');
  await assert.rejects(f.load(), /key is incomplete/);
});

test('the finished review preserves the displayed revision and approved reasoning of a checked item', async () => {
  const f = fixture();
  f.tables.responses[0].study_check = {
    feedback: { answer: 'B' }, text: 'Originally approved rationale', parts: null,
    question: { id: 'q1', stem: 'Original vignette', options, media: null },
  };
  const first = (await f.load()).questions[0];
  assert.equal(first.stem, 'Original vignette');
  assert.equal(first.chosen, 'A');
  assert.equal(first.answer, 'B');
  assert.equal(first.correct, false);
  assert.equal(first.explanation, 'Originally approved rationale');
});

test('a finding for a checked answer stays with the version that student saw', async () => {
  const original = loadBank().find(q => q.id === 'q1071');
  const f = fixture();
  f.tables.blocks[0].item_ids[0] = original.id;
  f.tables.items[0] = { ...original, stem: 'A different question revision.', explanation: null };
  Object.assign(f.tables.responses[0], {
    item_id: original.id, chosen: 'B', study_check: {
      question: original, feedback: { answer: original.answer }, text: 'Checked explanation',
      parts: { point: 'Checked teaching point.', right: 'Why D.', wrong: { A: 'Why A.', B: 'Why B.', C: 'Why C.' } },
    },
  });
  const checked = (await f.load()).questions[0];
  assert.equal(checked.distinction.finding.target.rowLabel, original.answer);
  assert.ok(checked.distinction.counterfactual);
  f.tables.responses[0].study_check.question = { ...original, stem: 'An earlier, unannotated revision.' };
  f.tables.items[0] = original;
  assert.equal((await f.load()).questions[0].distinction, undefined);
});

test('the completed owner sees original notes and highlights bound to the displayed item', async () => {
  const f = fixture(), item = f.tables.items[0];
  const mark = { root: 'stem:0', start: 0, end: 4, quote: 'Stem' };
  const stored = { note: 'Check this mechanism.', highlights: [mark], revision: publicQuestionHash(item) };
  f.tables.responses[0].study_reasoning = stored;
  f.tables.responses.find(row => row.block_id === OTHERS).study_reasoning = { note: 'Private to another student' };

  let review = await f.load();
  assert.deepEqual(review.questions[0].reasoning, { note: stored.note, highlights: [mark] });
  assert.equal(review.questions[0].plainStem, true);
  assert.equal(review.questions[1].reasoning, undefined);
  assert.doesNotMatch(JSON.stringify(review), /Private to another student/);

  item.stem = 'Stem of a changed question';
  review = await f.load();
  assert.deepEqual(review.questions[0].reasoning, { note: stored.note, highlights: [] });
  // An explicitly checked question reuses the originally displayed snapshot.
  f.tables.responses[0].study_check = { question: { id: item.id, options: item.options, stem: 'Stem of q1' },
    feedback: { answer: item.answer }, text: 'Stored explanation', parts: null };
  assert.deepEqual((await f.load()).questions[0].reasoning, { note: stored.note, highlights: [mark] });
});


test('missed-review position belongs to the completed block and does not affect the score', async () => {
  const f = fixture();
  const original = await f.load();
  assert.equal(original.missedReview, null);
  const state = { question: 3, version: 2, finished: false, updatedAt: ENDED };
  f.tables.blocks[0].missed_review = state;
  f.tables.blocks[1].missed_review = { ...state, question: 1 };
  const loaded = await f.load();
  assert.deepEqual(loaded.missedReview, state);
  assert.deepEqual(loaded.questions, original.questions);
  assert.equal(loaded.correct, original.correct);
  f.tables.blocks[0].missed_review = { ...state, question: -1 };
  assert.equal((await f.load()).missedReview, null);
});


test('the explanation heading follows the exact displayed checked quote while retaining its original words', async () => {
  const q = loadBank().find(item => item.id === 'q7434');
  const f = fixture();
  f.tables.blocks[0].item_ids[0] = q.id;
  f.tables.items[0] = { ...q, stem: 'Current bank revision.' };
  const stored = { question: q, feedback: { answer: q.answer }, text: 'Checked explanation',
    parts: { point: 'Checked teaching point.', right: 'Why D.', wrong: { A: 'Why A.', B: 'Why B.', C: 'Why C.', E: 'Why E.' } } };
  Object.assign(f.tables.responses[0], { item_id: q.id, chosen: 'B', study_check: stored });
  const option = async () => (await f.load()).questions[0].options[1];
  assert.deepEqual(await option(), { ...q.options[1], reviewLabel: 'Suggest using the thawed pen tonight and sending a replacement to the next stop' });
  stored.question = { ...q, options: q.options.map(o => o.label === 'B' ? { ...o, text: 'An older response.' } : o) };
  f.tables.items[0] = q;
  assert.deepEqual(await option(), { label: 'B', text: 'An older response.' });
});
