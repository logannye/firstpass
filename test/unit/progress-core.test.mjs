// The rules of the dashboard's figures (lib/exam/progress-core.ts), each
// against blocks built by hand with every expected number written out. The
// module reads no database and no clock.
//
// The rule numbers are the design's: docs/superpowers/specs/
// 2026-11-13-study-dashboard-design.md, "What the numbers mean".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProgress, studyBlockLines } from '../../lib/exam/progress-core.ts';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
// A Friday. Its week began on Monday 2026-11-16.
const START = Date.parse('2026-11-20T15:00:00.000Z');
const at = (ms) => new Date(START + ms).toISOString();

// Question n has key 'ABCDE'[n % 5], one of three systems, and no discipline,
// two, or one, by n % 4.
const SYSTEMS = ['cardiovascular', 'gastrointestinal', 'multisystem'];
const ORDER = { systems: SYSTEMS, disciplines: ['pathology', 'physiology'] };
const id = (n) => `t${String(n).padStart(3, '0')}`;
const keyOf = (n) => 'ABCDE'[n % 5];
const wrongOf = (n) => 'ABCDE'[(n + 1) % 5];
const item = (n, over = {}) => ({
  id: id(n),
  answer: keyOf(n),
  system: SYSTEMS[n % 3],
  competency: 'medical-knowledge',
  disciplines: n % 4 === 0 ? [] : n % 4 === 1 ? ['pathology', 'physiology'] : ['pathology'],
  ...over,
});
const ITEMS = Array.from({ length: 300 }, (_, i) => item(i + 1));
const liveOf = (items) => items.map((i) => ({ id: i.id, system: i.system, disciplines: i.disciplines }));

// A block of the questions from `first` on, one for each letter of `marks`:
//   c  answered with the key          w  answered with another letter
//   b  no answer row at all           n  an answer row with nothing chosen
// It starts `startMs` after START and, unless told otherwise, is a finished
// study block that ended 15 minutes later.
function block(name, first, marks, startMs, over = {}) {
  const numbers = [...marks].map((_, i) => first + i);
  const row = {
    id: name,
    mode: 'study',
    status: 'ended',
    size: marks.length,
    item_ids: numbers.map(id),
    started_at: at(startMs),
    ended_at: at(startMs + 15 * MIN),
    deadline_at: null,
    dayOver: true,
    ...over,
  };
  const answers = [];
  [...marks].forEach((mark, i) => {
    const n = numbers[i];
    if (mark === 'c') answers.push({ block_id: name, item_id: id(n), chosen: keyOf(n) });
    if (mark === 'w') answers.push({ block_id: name, item_id: id(n), chosen: wrongOf(n) });
    if (mark === 'n') answers.push({ block_id: name, item_id: id(n), chosen: null });
  });
  return { row, answers };
}

function progressOf(made, { items = ITEMS, live = liveOf(ITEMS), order = ORDER, now = START + DAY } = {}) {
  return buildProgress({
    blocks: made.map((m) => m.row),
    answers: made.flatMap((m) => m.answers),
    items,
    live,
    order,
    now,
  });
}

const tally = (correct, given, percent) => ({ correct, given, percent });

test('rule 1: a finished study block counts, and an abandoned or open one does not', () => {
  const p = progressOf([
    block('a', 1, 'ccccccwwbn', 0),
    block('b', 11, 'cccccccccc', HOUR, { status: 'abandoned' }),
    block('c', 21, 'cccccccccc', 2 * HOUR, { status: 'active', ended_at: null }),
  ]);
  assert.deepEqual(p.allTime, tally(6, 10, 60));
  assert.equal(p.started, true);
});

test('rule 1: nothing has started for a student with no finished block', () => {
  const p = progressOf([block('b', 11, 'cccccccccc', HOUR, { status: 'abandoned' })]);
  assert.equal(p.started, false);
  assert.deepEqual(p.allTime, tally(0, 0, null));
  assert.deepEqual(p.recent, []);
  assert.equal(p.latestMarked, 0);
  assert.deepEqual(p.weeks, []);
});

test('rule 1: a finished block of an exam day counts only when the day is over', () => {
  const exam = { mode: 'exam', deadline_at: at(30 * MIN) };
  const running = progressOf([block('e', 1, 'cccccccccc', 0, { ...exam, dayOver: false })]);
  assert.deepEqual(running.allTime, tally(0, 0, null));
  assert.equal(running.started, false);
  const over = progressOf([block('e', 1, 'cccccccccc', 0, { ...exam, dayOver: true })]);
  assert.deepEqual(over.allTime, tally(10, 10, 100));
});

test('rule 2: a blank is given and not correct, with a row or without one', () => {
  const p = progressOf([block('a', 1, 'cccccbbbnn', 0)]);
  assert.deepEqual(p.allTime, tally(5, 10, 50));
});

test('rule 3: a question given twice counts once, by the block that started first', () => {
  const p = progressOf([
    block('later', 1, 'cccccccccc', HOUR),
    block('first', 1, 'wwwwwwwwww', 0),
  ]);
  assert.deepEqual(p.allTime, tally(0, 10, 0));
});

test('rule 3: two blocks that started at the same instant are taken in order of their ids', () => {
  const p = progressOf([
    block('b', 1, 'cccccccccc', 0),
    block('a', 1, 'wwwwwwwwww', 0),
  ]);
  assert.deepEqual(p.allTime, tally(0, 10, 0));
});

test('rule 3: a question first met in an abandoned block never counts', () => {
  const p = progressOf([
    block('seen', 1, 'bbbbbbbbbb', 0, { status: 'abandoned' }),
    block('done', 1, 'cccccccccccccccccccc', HOUR),     // questions 1 to 20
  ]);
  // Questions 1 to 10 were met in the abandoned block. Only 11 to 20 are new.
  assert.deepEqual(p.allTime, tally(10, 10, 100));
});

test('rule 4: a recent block shows its own score, repeats included, newest first', () => {
  const p = progressOf([
    block('first', 1, 'wwwwwwwwww', 0),
    block('again', 1, 'ccccccccwb', HOUR),
    block('left', 11, 'cccccccccc', 2 * HOUR, { status: 'abandoned' }),
    block('exam', 21, 'cccccccccc', 3 * HOUR, { mode: 'exam', deadline_at: at(3 * HOUR + 30 * MIN) }),
  ]);
  assert.deepEqual(p.recent, [
    { id: 'again', endedAt: at(HOUR + 15 * MIN), size: 10, correct: 8, given: 10 },
    { id: 'first', endedAt: at(15 * MIN), size: 10, correct: 0, given: 10 },
  ]);
});

test('rule 4: only the last eight study blocks are listed', () => {
  const made = Array.from({ length: 10 }, (_, k) => block(`b${k}`, 1 + 10 * k, 'cccccccccc', k * HOUR));
  const p = progressOf(made);
  assert.deepEqual(p.recent.map((r) => r.id), ['b9', 'b8', 'b7', 'b6', 'b5', 'b4', 'b3', 'b2']);
});

test('the latest review counts omitted questions as misses and only its own marked questions', () => {
  const earlier = block('earlier', 1, 'ccccc', 0);
  const latest = block('latest', 1, 'cwnbc', HOUR);
  const open = block('open', 1, 'ccccc', 2 * HOUR, { status: 'active', ended_at: null });
  const exam = block('exam', 1, 'ccccc', 3 * HOUR, { mode: 'exam', deadline_at: at(3 * HOUR + 30 * MIN) });
  for (const answer of [...earlier.answers, ...open.answers, ...exam.answers]) answer.marked = true;
  latest.answers.find((answer) => answer.item_id === id(1)).marked = true;
  latest.answers.find((answer) => answer.item_id === id(3)).marked = true;
  // A saved response for an item outside this block's actual item list never reaches block review.
  latest.answers.push({ block_id: 'latest', item_id: id(9), chosen: 'A', marked: true });
  const progress = progressOf([earlier, open, latest, exam]);
  assert.equal(progress.recent[0].id, 'latest');
  assert.equal(progress.recent[0].given - progress.recent[0].correct, 3, 'wrong, blank record and missing record');
  assert.equal(progress.latestMarked, 2);
});

test('rule 4: every finished study block has a line, and the dashboard shows the first eight of them', () => {
  const made = [
    ...Array.from({ length: 10 }, (_, k) => block(`b${k}`, 1 + 10 * k, k === 9 ? 'ccccccccwb' : 'cccccccccc', k * HOUR)),
    block('left', 101, 'cccccccccc', 11 * HOUR, { status: 'abandoned' }),
    block('exam', 111, 'cccccccccc', 12 * HOUR, { mode: 'exam', deadline_at: at(12 * HOUR + 30 * MIN) }),
    block('old', 121, 'cccccccccc', -400 * DAY),
  ];
  const lines = studyBlockLines({
    blocks: made.map((m) => m.row), answers: made.flatMap((m) => m.answers), items: ITEMS,
  });
  assert.deepEqual(lines.map((r) => r.id), ['b9', 'b8', 'b7', 'b6', 'b5', 'b4', 'b3', 'b2', 'b1', 'b0']);
  assert.deepEqual(lines[0], { id: 'b9', endedAt: at(9 * HOUR + 15 * MIN), size: 10, correct: 8, given: 10 });
  assert.deepEqual(lines[9], { id: 'b0', endedAt: at(15 * MIN), size: 10, correct: 10, given: 10 });

  const p = progressOf(made);
  assert.equal(p.recent.length, 8);
  assert.deepEqual(p.recent, lines.slice(0, 8));
});

test('the missed review uses the original question and includes blanks in its filtered position', () => {
  const made = block('graded', 1, 'cwnbc', 0, {
    missedReview: { question: 4, finished: false, version: 2, updatedAt: at(HOUR) },
  });
  // The second question was checked against a different historical answer.
  made.answers.find(answer => answer.item_id === id(2)).checked_answer = wrongOf(2);
  const p = progressOf([made]);
  assert.equal(p.recent[0].correct, 3);
  assert.deepEqual(p.recent[0].review, { question: 4, position: 2, finished: false, updatedAt: at(HOUR) });
  assert.equal(p.earlierReview, null);
  for (const question of [2, 6, 0]) {
    made.row.missedReview.question = question;
    assert.equal(progressOf([made]).recent[0].review, undefined);
  }
});

test('resuming chooses the most recently interrupted review, including older blocks outside Recent', () => {
  const made = Array.from({ length: 10 }, (_, k) => block(`b${k}`, 1 + 10 * k, 'ccww', k * HOUR));
  const cursor = (updated, finished = false) => ({ question: 4, finished, version: 2, updatedAt: at(updated * HOUR) });
  made[0].row.missedReview = cursor(16);
  made[1].row.missedReview = cursor(14);
  made[9].row.missedReview = cursor(17, true);
  let p = progressOf(made);
  assert.equal(p.recent[0].id, 'b9');
  assert.equal(p.recent.length, 8);
  assert.equal(p.earlierReview.id, 'b0');
  assert.equal(p.earlierReview.review.position, 2);
  made[9].row.missedReview = cursor(18);
  assert.equal(progressOf(made).earlierReview, null, 'the latest block already shows its own resume action');
  made[9].row.missedReview = cursor(15, true);
  made[0].row.missedReview = cursor(16, true);
  made[1].row.missedReview = cursor(14, true);
  p = progressOf(made);
  assert.equal(p.earlierReview.id, 'b0', 'an explicitly finished older pass can be revisited');
  assert.equal(p.earlierReview.review.finished, true);
  const next = block('next', 101, 'ccww', 17 * HOUR);
  assert.equal(progressOf([...made, next]).earlierReview, null, 'a finished older review does not displace a new block');
});

test('rule 5: the last 7 days is 168 hours back from now, by when the block ended', () => {
  const now = START + 7 * DAY + HOUR;                   // so the line is at START + 1 hour
  const p = progressOf([
    block('before', 1, 'cccccccccc', 0, { ended_at: at(HOUR - 1) }),
    block('onTheLine', 11, 'wwwwwwwwww', 0, { ended_at: at(HOUR) }),
    block('after', 21, 'cccccccccc', 2 * HOUR),
  ], { now });
  assert.deepEqual(p.allTime, tally(20, 30, 67));
  assert.deepEqual(p.last7Days, tally(10, 20, 50));
});

test('rule 5: an exam block ended at its deadline, whatever was stamped on its row later', () => {
  const now = START + 7 * DAY + HOUR;
  const late = block('exam', 1, 'cccccccccc', 0, {
    mode: 'exam', deadline_at: at(30 * MIN), ended_at: at(9 * HOUR),
  });
  const p = progressOf([late], { now });
  assert.deepEqual(p.allTime, tally(10, 10, 100));
  assert.deepEqual(p.last7Days, tally(0, 0, null));
});

test('rules 6 and 7: new to you is the live questions in none of the blocks, and a retired one stays counted', () => {
  const live = liveOf(ITEMS.slice(0, 40)).filter((q) => q.id !== id(5));     // 39 live; question 5 is retired
  const p = progressOf([
    block('done', 1, 'cccccccccc', 0),
    block('left', 11, 'bbbbb', HOUR, { status: 'abandoned' }),
    block('open', 16, 'bbbbb', 2 * HOUR, { status: 'active', ended_at: null }),
    block('exam', 21, 'ccccc', 3 * HOUR, { mode: 'exam', deadline_at: at(4 * HOUR), dayOver: false }),
  ], { live });
  assert.deepEqual(p.allTime, tally(10, 10, 100));       // question 5 among them
});

test('rule 8: fewer than ten given shows no percent', () => {
  assert.deepEqual(progressOf([block('a', 1, 'ccccccccc', 0)]).allTime, tally(9, 9, null));
  assert.deepEqual(progressOf([block('a', 1, 'cccccccccw', 0)]).allTime, tally(9, 10, 90));
});

test('rule 9: subjects are weakest first, then more given, then the outline, then the few, then not started', () => {
  const order = { systems: ['cardio', 'gi', 'neuro', 'multi', 'renal', 'skin'], disciplines: [] };
  const systems = [
    ...Array(10).fill('cardio'), ...Array(20).fill('gi'), ...Array(20).fill('neuro'),
    ...Array(10).fill('multi'), ...Array(4).fill('renal'),
  ];
  const items = systems.map((system, i) => item(i + 1, { system, disciplines: [] }));
  const live = [...liveOf(items), { id: 'never', system: 'skin', disciplines: [] }];
  const marks = [
    'cccccwwwww',                    // cardio 5 of 10
    'ccccccccccwwwwwwwwww',          // gi 10 of 20
    'ccccccccccwwwwwwwwww',          // neuro 10 of 20
    'cccwwwwwww',                    // multi 3 of 10
    'cccc',                          // renal 4 of 4
  ].join('');
  const p = progressOf([block('a', 1, marks, 0)], { items, live, order });
  assert.deepEqual(p.bySystem, [
    { key: 'multi', correct: 3, given: 10, percent: 30, state: 'scored' },
    { key: 'gi', correct: 10, given: 20, percent: 50, state: 'scored' },
    { key: 'neuro', correct: 10, given: 20, percent: 50, state: 'scored' },
    { key: 'cardio', correct: 5, given: 10, percent: 50, state: 'scored' },
    { key: 'renal', correct: 4, given: 4, percent: null, state: 'few' },
    { key: 'skin', correct: 0, given: 0, percent: null, state: 'none' },
  ]);
});

test('a question with two disciplines counts in both, and one with none in neither', () => {
  // Questions 1 to 12: three with two disciplines, six with one, three with none.
  const p = progressOf([block('a', 1, 'cccccccccccc', 0)], { live: liveOf(ITEMS.slice(0, 12)) });
  assert.deepEqual(p.byDiscipline, [
    { key: 'pathology', correct: 9, given: 9, percent: null, state: 'few' },
    { key: 'physiology', correct: 3, given: 3, percent: null, state: 'few' },
  ]);
  assert.equal(p.allTime.given, 12);
});

test('rule 10: a block that began before reports did is not there at all', () => {
  const early = Date.parse('2026-11-12T23:00:00.000Z') - START;
  const p = progressOf([block('old', 1, 'cccccccccc', early)], { live: liveOf(ITEMS.slice(0, 20)) });
  assert.equal(p.started, false);
  assert.deepEqual(p.allTime, tally(0, 0, null));
  assert.deepEqual(p.recent, []);
});

test('rule 11: weeks begin on Monday in UTC and add up to all time', () => {
  const sunday = Date.parse('2026-11-22T23:59:59.000Z') - START;
  const monday = Date.parse('2026-11-23T00:00:00.000Z') - START;
  const p = progressOf([
    block('fri', 1, 'cccccccccc', 0),
    block('sun', 11, 'wwwwwwwwww', sunday - 15 * MIN),            // ends on the last second of Sunday
    block('mon', 21, 'cccccwwwww', monday - 15 * MIN),            // ends on the first instant of Monday
  ], { now: START + 10 * DAY });
  assert.deepEqual(p.weeks, [
    { weekStart: '2026-11-16', correct: 10, given: 20, percent: 50 },
    { weekStart: '2026-11-23', correct: 5, given: 10, percent: 50 },
  ]);
  assert.equal(p.weeks.reduce((sum, w) => sum + w.given, 0), p.allTime.given);
});

test('rule 11: only the last eight weeks with a finished block are kept, oldest first', () => {
  const made = Array.from({ length: 10 }, (_, k) => block(`w${k}`, 1 + 10 * k, 'cccccccccc', k * 7 * DAY));
  const p = progressOf(made, { now: START + 80 * DAY });
  assert.equal(p.weeks.length, 8);
  assert.equal(p.weeks[0].weekStart, '2026-11-30');
  assert.equal(p.weeks[7].weekStart, '2027-01-18');
  assert.equal(p.allTime.given, 100);
});

test('a week in which only repeats were given has no row', () => {
  const p = progressOf([
    block('first', 1, 'cccccccccc', 0),
    block('again', 1, 'cccccccccc', 7 * DAY),
  ], { now: START + 10 * DAY });
  assert.deepEqual(p.weeks.map((w) => w.weekStart), ['2026-11-16']);
});

test('a question that is not in the bank stops the figures: there is no total that leaves one out', () => {
  const made = [block('a', 1, 'cccccccccc', 0)];
  assert.throws(() => progressOf(made, { items: ITEMS.slice(1) }), /t001/);
});

// The size of the bank is not disclosed anywhere on the site, signed-in pages
// included (Logan, 2026-11-17). A count of the questions a student has not
// met, added to the count they have, is the size of the bank.
test('no figure depends on how many questions the bank holds', () => {
  const made = [
    block('a', 1, 'ccwwbcccwwcc', 0),
    block('b', 13, 'cwcwcwcwcwcw', 2 * HOUR),
    block('exam', 25, 'ccccc', 3 * HOUR, { mode: 'exam', deadline_at: at(4 * HOUR), dayOver: true }),
  ];
  const small = progressOf(made, { live: liveOf(ITEMS.slice(0, 39)) });
  const large = progressOf(made, { live: liveOf(ITEMS) });
  assert.equal(small.started, true);
  assert.deepEqual(small, large);
  assert.equal('newToYou' in small, false);
});


test('the dashboard score uses the key a student saw when they checked a Study answer', () => {
  const made = block('checked', 1, 'cw', 0);
  made.answers[0].checked_answer = wrongOf(1);
  made.answers[1].checked_answer = made.answers[1].chosen;
  const p = progressOf([made]);
  assert.deepEqual(p.allTime, tally(1, 2, null));
  made.answers[1].checked_answer = keyOf(2);
  assert.deepEqual(progressOf([made]).allTime, tally(0, 2, null));
});
