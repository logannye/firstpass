// The rules of the exam-day report (lib/exam/report-core.ts), each against a
// day built by hand with every expected number written out, so a rule that is
// wrong fails by an amount that can be read. The module reads no database and
// no clock; a day here is plain rows.
//
// The rule numbers are the design's: docs/superpowers/specs/
// 2026-11-13-exam-day-report-design.md, "What the numbers mean".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  REPORTS_START, percentOf, hasReport, summarizeDay, buildReport, readAll, inPieces,
} from '../../lib/exam/report-core.ts';

const require = createRequire(import.meta.url);
const engine = require('../../lib/exam/session-core.js');

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const START = Date.parse('2026-11-20T15:00:00.000Z');
const at = (ms) => new Date(START + ms).toISOString();

// 300 questions. Question n has key 'ABCDE'[n % 5], one of three systems, one
// of two tasks, and no discipline, two, or one, by n % 4.
const SYSTEMS = ['cardiovascular', 'gastrointestinal', 'multisystem'];
const TASKS = ['medical-knowledge', 'patient-care-diagnosis'];
const ORDER = { systems: SYSTEMS, competencies: TASKS, disciplines: ['pathology', 'physiology'] };
const id = (n) => `t${String(n).padStart(3, '0')}`;
const keyOf = (n) => 'ABCDE'[n % 5];
const wrongOf = (n) => 'ABCDE'[(n + 1) % 5];
const item = (n) => ({
  id: id(n),
  answer: keyOf(n),
  system: SYSTEMS[n % 3],
  competency: TASKS[n % 2],
  disciplines: n % 4 === 0 ? [] : n % 4 === 1 ? ['pathology', 'physiology'] : ['pathology'],
});
const ITEMS = Array.from({ length: 300 }, (_, i) => item(i + 1));

// A block of the questions from `first` on, one for each letter of `marks`:
//   c  answered with the key          w  answered with another letter
//   b  no answer row at all           n  an answer row with nothing chosen
// It starts `startMs` into the day, on a 30-minute clock. `usedMs` is when it
// was closed; `lateMs` is how long after that its row was stamped.
function block(index, first, marks, startMs, { usedMs = 30 * MIN, lateMs = 0, status = 'ended', dayId = 'day-1' } = {}) {
  const row = {
    id: `${dayId}-b${index}`,
    block_index: index,
    status,
    item_ids: Array.from({ length: marks.length }, (_, i) => id(first + i)),
    started_at: at(startMs),
    deadline_at: at(startMs + 30 * MIN),
    ended_at: at(startMs + usedMs + lateMs),
  };
  const answers = [];
  [...marks].forEach((mark, i) => {
    const n = first + i;
    if (mark === 'c') answers.push({ block_id: row.id, item_id: id(n), chosen: keyOf(n) });
    if (mark === 'w') answers.push({ block_id: row.id, item_id: id(n), chosen: wrongOf(n) });
    if (mark === 'n') answers.push({ block_id: row.id, item_id: id(n), chosen: null });
  });
  return { row, answers };
}

const day = (over = {}) => ({
  id: 'day-1',
  status: 'completed',
  block_count: 14,
  started_at: at(0),
  ended_at: at(8 * HOUR),
  break_milliseconds_remaining: 0,
  ...over,
});

const input = (d, parts, extra = {}) => ({
  day: d,
  blocks: parts.map((p) => p.row),
  answers: parts.flatMap((p) => p.answers),
  items: ITEMS,
  seenBlocks: [],
  order: ORDER,
  ...extra,
});
const report = (d, parts, extra) => buildReport(input(d, parts, extra));

// One block of t001 to t020: twelve right, six wrong, one with no answer row,
// one with a row and nothing chosen.
const oneBlock = () => [block(1, 1, 'ccccccccccccwwwwwwbn', 5 * MIN)];

// --- rule 8: percent ----------------------------------------------------------

test('a percent is whole, rounds a half up, and is not given for fewer than 10 questions', () => {
  for (const [correct, given, percent] of [
    [25, 40, 63], [189, 280, 68], [61, 100, 61], [108, 168, 64],
    [1, 40, 3], [3, 40, 8], [125, 1000, 13],
    [5, 10, 50], [0, 10, 0], [10, 10, 100],
  ]) {
    assert.equal(percentOf(correct, given), percent, `${correct} of ${given}`);
  }
  for (const [correct, given] of [[1, 8], [9, 9], [0, 0]]) {
    assert.equal(percentOf(correct, given), null, `${correct} of ${given}`);
  }
});

// --- rules 3, 4, 5: given, correct, left blank --------------------------------

test('a question is correct when the letter chosen is the key, and a blank stays in the total', () => {
  const r = report(day(), oneBlock());
  assert.deepEqual(r.total, { correct: 12, given: 20, percent: 60, answered: 18, blank: 2 });
  assert.deepEqual(r.blocks.map((b) => [b.index, b.correct, b.given, b.blank]), [[1, 12, 20, 2]]);
});

// --- rules 9, 10: the three tables --------------------------------------------

test('systems and tasks add up to the questions given; a discipline counts every question that carries it', () => {
  const r = report(day(), oneBlock());
  assert.deepEqual(r.bySystem, [
    { key: 'cardiovascular', correct: 4, given: 6, percent: null },
    { key: 'gastrointestinal', correct: 4, given: 7, percent: null },
    { key: 'multisystem', correct: 4, given: 7, percent: null },
  ]);
  assert.deepEqual(r.byCompetency, [
    { key: 'medical-knowledge', correct: 6, given: 10, percent: 60 },
    { key: 'patient-care-diagnosis', correct: 6, given: 10, percent: 60 },
  ]);
  // Five of the twenty carry no discipline and five carry two, so the rows
  // add up to 20 only by accident of the fixture; they are counted per row.
  assert.deepEqual(r.byDiscipline, [
    { key: 'pathology', correct: 9, given: 15, percent: 60 },
    { key: 'physiology', correct: 3, given: 5, percent: null },
  ]);
});

test('the tables follow the order they are given, and a key outside it comes last', () => {
  const r = report(day(), oneBlock(), {
    order: { systems: ['multisystem', 'cardiovascular'], competencies: TASKS, disciplines: ['physiology'] },
  });
  assert.deepEqual(r.bySystem.map((row) => row.key), ['multisystem', 'cardiovascular', 'gastrointestinal']);
  assert.deepEqual(r.byDiscipline.map((row) => row.key), ['physiology', 'pathology']);
});

// --- rule 11: seen before -----------------------------------------------------

test('a question was seen before if another block of the student held it earlier, on or after the first day of reports', () => {
  const seenBlocks = [
    // A study block the day before: t001 to t005 count. t030 is not in this day.
    { id: 'study-1', started_at: '2026-11-19T15:00:00.000Z', item_ids: [1, 2, 3, 4, 5, 30].map(id) },
    // A block from before reports began: question numbers meant other questions then.
    { id: 'old-1', started_at: '2026-11-10T15:00:00.000Z', item_ids: [6, 7, 8, 9, 10].map(id) },
    // A block that started after this one: not "before".
    { id: 'later-1', started_at: at(2 * HOUR), item_ids: [11].map(id) },
  ];
  const r = report(day(), oneBlock(), { seenBlocks });
  assert.deepEqual(r.repeats, { seenBefore: 5, fresh: { correct: 7, given: 15, percent: 47 } });
});

test('seen before is exact at both ends: a block that started at the same instant is not earlier, and reports begin with the first instant of 2026-11-13', () => {
  const seenBlocks = [
    // Started at the very instant this day's block did: not before it.
    { id: 'same-instant', started_at: at(5 * MIN), item_ids: [1].map(id) },
    // The first instant of reports: it counts.
    { id: 'first-instant', started_at: '2026-11-13T00:00:00.000Z', item_ids: [2].map(id) },
    // One millisecond earlier: it does not.
    { id: 'just-before', started_at: '2026-11-12T23:59:59.999Z', item_ids: [3].map(id) },
  ];
  const r = report(day(), oneBlock(), { seenBlocks });
  assert.deepEqual(r.repeats, { seenBefore: 1, fresh: { correct: 11, given: 19, percent: 58 } });
});

test('with nothing seen before, the report says nothing about repeats', () => {
  assert.equal(report(day(), oneBlock()).repeats, null);
});

test('a question given twice in one day counts both times, and the second time as seen before', () => {
  const parts = [
    block(1, 1, 'c'.repeat(20), 5 * MIN),
    block(2, 21, 'c'.repeat(19), 40 * MIN),
  ];
  parts[1].row.item_ids.push(id(1));                       // t001 again, unanswered this time
  const r = report(day(), parts);
  assert.equal(r.total.given, 40);
  assert.equal(r.total.correct, 39);
  assert.deepEqual(r.repeats, { seenBefore: 1, fresh: { correct: 39, given: 39, percent: 100 } });
});

// --- rules 6, 12, 13, 14, 15: a day left after block 5 ------------------------

function fiveBlocks() {
  return [
    block(1, 1, 'c'.repeat(13) + 'w'.repeat(7), 5 * MIN, { usedMs: 28 * MIN + 10 * 1000 }),
    block(2, 21, 'c'.repeat(12) + 'w'.repeat(8), 39 * MIN + 10 * 1000),
    block(3, 41, 'c'.repeat(12) + 'w'.repeat(7) + 'b', 72 * MIN + 10 * 1000),
    block(4, 61, 'c'.repeat(12) + 'w'.repeat(7) + 'n', 102 * MIN + 10 * 1000),
    // Closed by the clock with nobody there: its row was stamped three hours late.
    block(5, 81, 'c'.repeat(12) + 'w'.repeat(6) + 'bb', 132 * MIN + 10 * 1000, { lateMs: 3 * HOUR }),
  ];
}

test('a day left after block 5 counts five blocks and names the nine that were not opened', () => {
  const r = report(day(), fiveBlocks());
  assert.equal(r.opened, 5);
  assert.equal(r.blockCount, 14);
  assert.deepEqual(r.notOpened, [6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.equal(r.endedDuring, null);
  assert.deepEqual(r.total, { correct: 61, given: 100, percent: 61, answered: 96, blank: 4 });
  assert.deepEqual(summarizeDay(input(day(), fiveBlocks())), {
    opened: 5, blockCount: 14, total: { correct: 61, given: 100, percent: 61 },
  });
});

test('clock time used runs from the start of the block\'s clock to the earlier of its closing and its deadline', () => {
  const r = report(day(), fiveBlocks());
  assert.deepEqual(r.blocks[0], {
    index: 1, correct: 13, given: 20, blank: 0,
    usedMs: 1_690_000, allowedMs: 1_800_000, breakAfterMs: 360_000,
  });
  assert.equal(r.blocks[4].usedMs, 1_800_000, 'a row stamped three hours late is still a 30-minute block');
  assert.equal(r.lastBlockEndedAfterMs, 9_730_000);
});

test('a break is counted only where the next block was opened, and the tutorial only where block 1 was', () => {
  const r = report(day(), fiveBlocks());
  assert.deepEqual(r.blocks.map((b) => b.breakAfterMs), [360_000, 180_000, 0, 0, null]);
  assert.equal(r.breaksMs, 540_000);
  assert.equal(r.tutorialMs, 300_000);
  assert.equal(r.fullDay, null, 'the clock ran with nobody there, so nothing is said about break time left');
});

test('a break runs from the end of the block\'s clock, not from a late stamp on its row', () => {
  const parts = [
    // The clock closed it at 35 minutes; its row was stamped ten minutes later.
    block(1, 1, 'c'.repeat(20), 5 * MIN, { lateMs: 10 * MIN }),
    block(2, 21, 'c'.repeat(20), 47 * MIN),
  ];
  const r = report(day(), parts);
  assert.equal(r.blocks[0].usedMs, 30 * MIN);
  assert.equal(r.blocks[0].breakAfterMs, 12 * MIN);
  assert.equal(r.breaksMs, 12 * MIN);
});

test('a block that was never opened is named wherever in the day it falls', () => {
  const parts = [
    block(1, 1, 'c'.repeat(20), 5 * MIN),
    block(2, 21, 'c'.repeat(20), 40 * MIN),
    block(4, 41, 'c'.repeat(20), 140 * MIN),
  ];
  const r = report(day({ block_count: 5 }), parts);
  assert.deepEqual(r.notOpened, [3, 5]);
  assert.equal(r.opened, 3);
  assert.deepEqual(r.blocks.map((b) => b.breakAfterMs), [5 * MIN, null, null]);

  const late = report(day({ block_count: 5 }), parts.slice(1));
  assert.deepEqual(late.notOpened, [1, 3, 5]);
  assert.equal(late.tutorialMs, null);
});

// --- rule 7: a day ended through the API --------------------------------------

test('a day ended during a block reports its closed blocks and names the block that was open', () => {
  const parts = [
    block(1, 1, 'ccccccccccccwwwwwwbn', 5 * MIN),
    block(2, 21, 'c'.repeat(20), 40 * MIN, { status: 'abandoned', usedMs: 10 * MIN }),
  ];
  const d = day({ status: 'abandoned', ended_at: at(50 * MIN) });
  const r = report(d, parts);
  assert.equal(r.opened, 2);
  assert.equal(r.endedDuring, 2);
  assert.equal(r.total.given, 20);
  assert.equal(r.total.correct, 12);
  assert.deepEqual(r.blocks.map((b) => b.index), [1]);
  assert.deepEqual(r.notOpened, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.equal(r.fullDay, null);
  assert.equal(hasReport(d, parts.map((p) => p.row)), true);
  // Rule 15: the last block opened is the one that was open, and it ended with the day.
  assert.equal(r.lastBlockEndedAfterMs, 50 * MIN);
  // The dashboard's line for the day: two blocks opened, one of them counted.
  assert.deepEqual(summarizeDay(input(d, parts)), {
    opened: 2, blockCount: 14, total: { correct: 12, given: 20, percent: 60 },
  });
});

// --- rule 1: which days have a report -----------------------------------------

test('a day has a report when it is over, started on or after 2026-11-13, and has a closed block', () => {
  const rows = oneBlock().map((p) => p.row);
  assert.equal(REPORTS_START, '2026-11-13T00:00:00.000Z');
  assert.equal(hasReport(day(), rows), true);
  for (const status of ['tutorial', 'block', 'break']) {
    assert.equal(hasReport(day({ status }), rows), false, `a day in ${status} is still running`);
  }
  assert.equal(hasReport(day({ started_at: '2026-11-12T23:59:59.999Z' }), rows), false);
  assert.equal(hasReport(day({ started_at: '2026-11-13T00:00:00.000Z' }), rows), true);
  assert.equal(hasReport(day(), []), false, 'no block was opened');
  assert.equal(hasReport(day({ status: 'abandoned' }), [{ ...rows[0], status: 'abandoned' }]), false,
    'the only block was open when the day was ended');
});

// --- rule 15: the eight hours --------------------------------------------------

test('for a day in which every block was opened, the tutorial, the blocks, the breaks and the break time left add up to eight hours', () => {
  // The day is driven through the engine that runs real days, so the break
  // time left is the engine's own figure and not this test's arithmetic.
  let state = engine.initial(START);
  state = engine.transition(state, 'finish-tutorial', START + 2 * MIN).state;
  const parts = [];
  for (let index = 1; index <= 14; index += 1) {
    const started = Date.parse(state.phaseStartedAt);
    const part = block(index, (index - 1) * 20 + 1, 'c'.repeat(20), started - START, { usedMs: 25 * MIN });
    assert.equal(part.row.deadline_at, state.phaseDeadlineAt);
    parts.push(part);
    state = engine.transition(state, 'end-block', started + 25 * MIN).state;
    if (index < 14) state = engine.transition(state, 'end-break', started + 28 * MIN).state;
  }
  assert.equal(state.phase, 'completed');

  const r = report(day({ ended_at: state.endedAt, break_milliseconds_remaining: state.breakRemainingMs }), parts);
  const used = r.blocks.reduce((sum, b) => sum + b.usedMs, 0);
  assert.equal(r.opened, 14);
  assert.deepEqual(r.notOpened, []);
  assert.equal(r.tutorialMs, 2 * MIN);
  assert.equal(used, 350 * MIN);
  assert.equal(r.breaksMs, 39 * MIN);
  assert.deepEqual(r.fullDay, { breakLeftMs: 89 * MIN, dayMs: 391 * MIN });
  assert.equal(r.tutorialMs + used + r.breaksMs + r.fullDay.breakLeftMs, 8 * HOUR);
  assert.equal(r.lastBlockEndedAfterMs, 391 * MIN);
});

// --- answers that do not belong, and questions that are gone ------------------

test('an answer for a question that is not in its block, or for another day\'s block, is not counted', () => {
  const parts = oneBlock();
  parts[0].answers.push(
    { block_id: 'day-1-b1', item_id: id(250), chosen: keyOf(250) },
    { block_id: 'day-9-b1', item_id: id(19), chosen: keyOf(19) },
  );
  parts[0].answers.find((a) => a.item_id === id(1)).chosen = 'Z';   // a letter t001 has no option for
  const r = report(day(), parts);
  assert.deepEqual(r.total, { correct: 11, given: 20, percent: 55, answered: 18, blank: 2 });
});

test('a given question that is missing from the bank stops the report: no total is printed', () => {
  const without = ITEMS.filter((i) => i.id !== 't007');
  assert.throws(() => buildReport({ ...input(day(), oneBlock()), items: without }), /t007/);
  assert.throws(() => summarizeDay({ ...input(day(), oneBlock()), items: without }), /t007/);
});

// --- reading more rows than one page holds ------------------------------------

// The database hands back at most a page of rows for one request, and the
// size of that page is the database's setting, not the caller's. So the reader
// is told how many rows there are and goes on until it holds them all.
test('reading every row goes on until it holds as many rows as the database says there are', async () => {
  const rows = Array.from({ length: 2300 }, (_, i) => i);
  const asked = [];
  // A database that gives at most `cap` rows for a request, whatever was asked.
  const database = (all, cap, counted = true) => async (from, to) => {
    asked.push([from, to]);
    return { rows: all.slice(from, Math.min(to, from + cap - 1) + 1), total: counted ? all.length : null };
  };

  assert.deepEqual(await readAll(database(rows, 1000), 1000), rows);
  assert.deepEqual(asked, [[0, 999], [1000, 1999], [2000, 2999]]);

  // Exactly one full page: the count says there is nothing more to ask for.
  asked.length = 0;
  assert.equal((await readAll(database(rows.slice(0, 1000), 1000), 1000)).length, 1000);
  assert.deepEqual(asked, [[0, 999]]);

  // A database whose page is smaller than the page asked for. Stopping at the
  // first page that came back short would lose 2,000 rows without a word.
  asked.length = 0;
  assert.deepEqual(await readAll(database(rows, 300), 1000), rows);
  assert.equal(asked.length, 8);
  assert.deepEqual(asked[1], [300, 1299], 'the next request starts after the rows that came, not after the rows asked for');

  // No rows at all, and a database that does not say how many there are.
  assert.deepEqual(await readAll(database([], 1000), 1000), []);
  asked.length = 0;
  assert.deepEqual(await readAll(database(rows, 1000, false), 1000), rows);
  assert.deepEqual(asked.at(-1), [2300, 3299], 'with no count, the end is a request that brings nothing');
});

test('a read that never ends is stopped', async () => {
  const forever = async () => ({ rows: [1], total: null });
  await assert.rejects(readAll(forever, 1000), /more rows than can be read/);
});

// --- a long list of ids -------------------------------------------------------

test('a long list of ids is read in pieces, all of them at once, and the rows come back in the order of the ids', async () => {
  const asked = [];
  let reading = 0;
  let most = 0;
  const read = async (piece) => {
    asked.push(piece);
    reading += 1;
    most = Math.max(most, reading);
    // The first piece is the last to be answered.
    await new Promise((done) => setTimeout(done, asked.length === 1 ? 30 : 1));
    reading -= 1;
    return piece.map((id) => ({ id }));
  };
  const rows = await inPieces(['a', 'b', 'c', 'd', 'e'], 2, read);
  assert.deepEqual(asked, [['a', 'b'], ['c', 'd'], ['e']]);
  assert.deepEqual(rows.map((row) => row.id), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(most, 3, 'the pieces were read one after another');
  assert.deepEqual(await inPieces([], 2, read), []);
  assert.equal(asked.length, 3, 'an empty list asks for nothing');
});

test('one piece that cannot be read fails the whole reading', async () => {
  const read = async (piece) => {
    if (piece.includes('c')) throw new Error('the database said no');
    return piece.map((id) => ({ id }));
  };
  await assert.rejects(inPieces(['a', 'b', 'c', 'd'], 2, read), /the database said no/);
});
