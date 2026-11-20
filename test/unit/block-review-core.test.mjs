// The rules of a finished study block's review (lib/exam/block-review-core.ts),
// each against a block built by hand with every expected value written out.
// The module reads no database and no clock.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md, and
// for which question an address shows,
// docs/superpowers/specs/2026-11-16-block-review-study-page-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  buildBlockReview, filterQuestions, asFilter, clock, stemPartsOf, FILTERS,
  offeredFilters, asQuestion, viewOf, reviewHref,
} from '../../lib/exam/block-review-core.ts';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';

const options = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, text: `Option ${label}` }));
const item = (id, answer, over = {}) => ({
  id, answer, stem: `Stem of ${id}`, options, media: null, explanation: `Why ${answer}`, ...over,
});
// Three questions, keyed A, B, C.
const ITEMS = [item('q1', 'A'), item('q2', 'B'), item('q3', 'C')];
// The block began an hour after recording did, whenever that is set to be.
const RECORDING = Date.parse(ACTIVITY_START);
const iso = (ms) => new Date(ms).toISOString();
const BEGAN = iso(RECORDING + 60 * 60 * 1000);
const ENDED = iso(RECORDING + 75 * 60 * 1000);
const BLOCK = { item_ids: ['q1', 'q2', 'q3'], size: 3, started_at: BEGAN, ended_at: ENDED };
const answer = (item_id, chosen, marked = false) => ({ item_id, chosen, marked });
const timed = (item_id, seconds_open, answers = []) => ({ item_id, seconds_open, answers });
const build = (over = {}) => buildBlockReview({ block: BLOCK, items: ITEMS, responses: [], activity: [], ...over });
const column = (review, key) => review.questions.map((q) => q[key]);

const PLAIN = { responses: [answer('q1', 'A'), answer('q2', 'D', true)] };

test('what was answered, what was right, what was marked', () => {
  const review = build(PLAIN);
  assert.deepEqual(column(review, 'number'), [1, 2, 3]);
  assert.deepEqual(column(review, 'chosen'), ['A', 'D', null]);
  assert.deepEqual(column(review, 'chosenText'), ['Option A', 'Option D', null]);
  assert.deepEqual(column(review, 'answer'), ['A', 'B', 'C']);
  assert.deepEqual(column(review, 'answerText'), ['Option A', 'Option B', 'Option C']);
  assert.deepEqual(column(review, 'correct'), [true, false, false]);
  assert.deepEqual(column(review, 'marked'), [false, true, false]);
  assert.deepEqual(column(review, 'seconds'), [null, null, null]);
  assert.deepEqual(column(review, 'letters'), [[], [], []]);
  assert.deepEqual(column(review, 'changed'), [false, false, false]);
  assert.deepEqual(column(review, 'slow'), [false, false, false]);
  assert.deepEqual(column(review, 'stem'), ['Stem of q1', 'Stem of q2', 'Stem of q3']);
  assert.deepEqual(column(review, 'explanation'), ['Why A', 'Why B', 'Why C']);
  assert.deepEqual(review.questions[0].options, options);
  assert.equal(review.timed, false);
  assert.equal(review.correct, 1);
  assert.equal(review.given, 3);
  assert.equal(review.size, 3);
  assert.equal(review.endedAt, ENDED);
  assert.equal(review.recordedFrom, ACTIVITY_START);
  // Nothing was recorded for it, and it did not begin before recording did.
  assert.equal(review.begunBefore, false);
});

// A block that was open when recording was turned on has a record that
// begins part-way through it. A time from such a record is too short, and a
// history from it can be missing its first answers, so none of it is shown.
test('nothing recorded is shown for a block that began before recording did', () => {
  const record = { ...PLAIN, activity: [timed('q1', 90), timed('q2', 91, [[12, 'B'], [40, 'D']])] };
  const before = build({ ...record, block: { ...BLOCK, started_at: iso(RECORDING - 1000) } });
  assert.equal(before.begunBefore, true);
  assert.equal(before.timed, false);
  assert.deepEqual(column(before, 'seconds'), [null, null, null]);
  assert.deepEqual(column(before, 'letters'), [[], [], []]);
  assert.deepEqual(column(before, 'slow'), [false, false, false]);
  assert.deepEqual(column(before, 'changed'), [false, false, false]);
  // What was answered is the block's own, and is shown as ever.
  assert.deepEqual(column(before, 'chosen'), ['A', 'D', null]);
  assert.equal(before.correct, 1);

  // The instant itself is not before.
  const onTheInstant = build({ ...record, block: { ...BLOCK, started_at: ACTIVITY_START } });
  assert.equal(onTheInstant.begunBefore, false);
  assert.equal(onTheInstant.timed, true);
  assert.deepEqual(column(onTheInstant, 'seconds'), [90, 91, null]);
  assert.deepEqual(column(onTheInstant, 'letters'), [[], ['B', 'D'], []]);

  // A start that cannot be read is treated as before: better no time than a wrong one.
  for (const started_at of [undefined, null, 'x']) {
    const unknown = build({ ...record, block: { ...BLOCK, started_at } });
    assert.equal(unknown.begunBefore, true, String(started_at));
    assert.equal(unknown.timed, false, String(started_at));
  }
});

test('how long each question was open, and which were slow', () => {
  const review = build({ ...PLAIN, activity: [timed('q1', 90), timed('q2', 91)] });
  assert.deepEqual(column(review, 'seconds'), [90, 91, null]);
  assert.deepEqual(column(review, 'slow'), [false, true, false], 'slow is over 90 seconds, not 90');
  assert.equal(review.timed, true);
});

test('the answers a question went through', () => {
  const q2 = (chosen, answers) => build({
    responses: [answer('q2', chosen)], activity: [timed('q2', 40, answers)],
  }).questions[1];

  let q = q2('D', [[12, 'B'], [20, 'B'], [40, 'D']]);
  assert.deepEqual(q.letters, ['B', 'D']);
  assert.equal(q.changed, true);

  q = q2('D', [[12, 'D'], [20, 'D']]);
  assert.deepEqual(q.letters, ['D']);
  assert.equal(q.changed, false);

  q = q2('D', [[5, 'B'], [9, null], [12, 'D']]);
  assert.deepEqual(q.letters, ['B', 'D']);
  assert.equal(q.changed, true);

  // Back to where it started is still a change.
  q = q2('B', [[5, 'B'], [9, 'D'], [12, 'B']]);
  assert.deepEqual(q.letters, ['B', 'D', 'B']);
  assert.equal(q.changed, true);
});

test('a history that does not end at the stored answer is not shown', () => {
  const q2 = (chosen, answers, seconds = 40) => build({
    responses: chosen === undefined ? [] : [answer('q2', chosen)], activity: [timed('q2', seconds, answers)],
  }).questions[1];

  // The record stops before the answer that was stored.
  let q = q2('D', [[12, 'B']]);
  assert.deepEqual(q.letters, []);
  assert.equal(q.changed, false);

  // A block open before recording began, or answered on a second device.
  q = q2('D', []);
  assert.deepEqual(q.letters, []);
  assert.equal(q.changed, false);
  assert.equal(q.seconds, 40);

  // Chosen and then cleared: the record ends where the stored answer is.
  q = q2(null, [[12, 'B'], [20, null]]);
  assert.deepEqual(q.letters, ['B']);
  assert.equal(q.changed, false);
  assert.equal(q.chosen, null);

  // No response row at all, and nothing recorded: complete, and empty.
  q = q2(undefined, []);
  assert.deepEqual(q.letters, []);
  assert.equal(q.changed, false);

  // A history that is not a list is no history.
  q = q2('D', 'x');
  assert.deepEqual(q.letters, []);
});

test('a figure is shown only from the exam image folder', () => {
  const figures = (media) => buildBlockReview({
    block: BLOCK, items: [item('q1', 'A', { media }), ITEMS[1], ITEMS[2]], responses: [], activity: [],
  }).questions[0].figures;

  assert.deepEqual(figures({ src: 'img/q281-rhythm-strip.svg', alt: 'A strip' }),
    [{ src: '/exam/img/q281-rhythm-strip.svg', alt: 'A strip' }]);
  assert.deepEqual(figures([{ src: 'img/a.png', alt: 'One' }, { src: 'img/b.png', alt: 'Two' }]),
    [{ src: '/exam/img/a.png', alt: 'One' }, { src: '/exam/img/b.png', alt: 'Two' }]);
  assert.deepEqual(figures({ items: [{ src: 'img/a.png', alt: 'One' }] }), [{ src: '/exam/img/a.png', alt: 'One' }]);
  assert.deepEqual(figures({ src: 'img/a.png' }), [{ src: '/exam/img/a.png', alt: '' }]);
  for (const media of [
    { src: 'https://x.test/a.png' }, { src: 'img/../secret' }, { src: '/img/a.png' }, { src: 'img/a b.png' },
    { src: 7 }, null, undefined, 'img/a.png', 7, [null, 'x'], { items: 'x' },
  ]) {
    assert.deepEqual(figures(media), [], JSON.stringify(media));
  }
});

// An option that is a row of a table. Its columns are named once for the
// question, and "Increased, Decreased, Increased" alone says nothing.
test('an option that is a row of a table is written with the names of its columns', () => {
  const headers = ['Serum Calcium', 'Serum Phosphorus', 'Serum Parathyroid Hormone'];
  const row = (label, cells) => ({ label, text: cells.join(', '), cells });
  const rows = [
    row('A', ['Increased', 'Increased', 'Decreased']),
    // The exam screen reads an arrow aloud as a word, and so does this.
    row('B', ['\u2191', '\u2193', 'Normal']),
    // Not a row of the table: a cell too few. It is left as it was written.
    { label: 'C', text: 'Normal, Normal', cells: ['Normal', 'Normal'] },
    { label: 'D', text: 'None of these' },
  ];
  const first = (over) => build({
    items: [item('q1', 'B', { options: rows, ...over }), ITEMS[1], ITEMS[2]],
    responses: [answer('q1', 'A')],
  }).questions[0];

  const named = first({ optionHeaders: headers });
  assert.equal(named.matrix, null, 'a short or missing row cannot stand in for the full matrix');
  const A = 'Serum Calcium: Increased; Serum Phosphorus: Increased; Serum Parathyroid Hormone: Decreased';
  const B = 'Serum Calcium: increased; Serum Phosphorus: decreased; Serum Parathyroid Hormone: Normal';
  assert.deepEqual(named.options, [
    { label: 'A', text: A },
    { label: 'B', text: B },
    { label: 'C', text: 'Normal, Normal' },
    { label: 'D', text: 'None of these' },
  ]);
  assert.equal(named.chosenText, A);
  assert.equal(named.answerText, B);

  // Without names that are names, every option is as it was written.
  const written = rows.map(({ label, text }) => ({ label, text }));
  for (const optionHeaders of [undefined, null, [], 'Serum Calcium', ['Serum Calcium', 7, 'x'], ['', '', '']]) {
    const question = first({ optionHeaders });
    assert.equal(question.matrix, null);
    assert.deepEqual(question.options, written, JSON.stringify(optionHeaders));
  }

  // Preserve the values as seen during the block, independently of how the
  // stand-alone answer summaries read them aloud.
  const complete = first({ optionHeaders: headers, options: rows.slice(0, 2) });
  assert.deepEqual(complete.matrix, {
    headers,
    rows: [
      { label: 'A', cells: ['Increased', 'Increased', 'Decreased'] },
      { label: 'B', cells: ['↑', '↓', 'Normal'] },
    ],
  });
  assert.equal(complete.chosenText, A);
  assert.equal(complete.answerText, B);

  const numeric = (value) => first({ optionHeaders: ['Pressure'], options: [row('A', [value]), row('B', [15])] });
  assert.deepEqual(numeric(0).matrix.rows, [{ label: 'A', cells: ['0'] }, { label: 'B', cells: ['15'] }]);
  for (const value of [Infinity, null, { text: 'Normal' }]) assert.equal(numeric(value).matrix, null);
});

// A stem can be written in parts, one of them a chart. The plain stem beside
// it holds the words and none of the chart's numbers.
test('a stem in parts is shown in its parts, a chart as its numbers', () => {
  const chart = {
    type: 'chart', variant: 'line', title: 'Stroke volume at increasing end-diastolic volume',
    labels: ['80', '100', '120'], values: [38, 54, 67],
    caption: 'Stroke volume (vertical axis) at each end-diastolic volume in mL (horizontal axis)',
  };
  const parts = (over) => build({ items: [item('q1', 'A', over), ITEMS[1], ITEMS[2]] }).questions[0].parts;
  assert.deepEqual(parts({ stemBlocks: [
    { type: 'paragraph', text: 'The results are shown.' }, chart, { type: 'paragraph', text: 'Which of the following?' },
  ] }), [
    { kind: 'text', text: 'The results are shown.' },
    { kind: 'chart', title: chart.title, caption: chart.caption,
      points: [{ label: '80', value: 38 }, { label: '100', value: 54 }, { label: '120', value: 67 }] },
    { kind: 'text', text: 'Which of the following?' },
  ]);
  assert.deepEqual(parts({ stemBlocks: [
    { type: 'heading', text: 'Physical examination' }, { type: 'paragraph', text: 'The lungs are clear.' },
  ] }), [{ kind: 'heading', text: 'Physical examination' }, { kind: 'text', text: 'The lungs are clear.' }]);
  // A point with no label is numbered, as on the exam screen.
  assert.deepEqual(parts({ stemBlocks: [{ type: 'chart', values: [12, 8] }] }), [
    { kind: 'chart', title: '', caption: '', points: [{ label: '1', value: 12 }, { label: '2', value: 8 }] },
  ]);
  assert.deepEqual(parts({ stemBlocks: [{ ...chart, yAxisLabel: 'Stroke volume (mL)' }] })[0].columnHeaders,
    ['Point', 'Stroke volume (mL)']);

  assert.deepEqual(parts({ stemBlocks: [{ type: 'table', caption: 'Hemodynamics',
    headers: ['Measurement', 'Rest'], rows: [['Mean arterial pressure', 88]], rowHeaders: true }] }), [
    { kind: 'table', caption: 'Hemodynamics', headers: ['Measurement', 'Rest'],
      rows: [['Mean arterial pressure', '88']], rowHeaders: true },
  ]);

  assert.deepEqual(parts({ stemBlocks: [
    { type: 'paragraph', content: [{ text: 'First', bold: true }, { type: 'break' }, { text: 'second' }] },
    { type: 'list', ordered: true, items: [{ content: [{ text: 'one', italic: true }] }, 'two'] },
  ] }), [
    { kind: 'text', text: 'First\nsecond', breaks: [5] },
    { kind: 'list', ordered: true, items: [{ text: 'one' }, { text: 'two' }] },
  ]);
  // No parts: the plain stem, paragraph by paragraph.
  const plain = [{ kind: 'text', text: 'One.' }, { kind: 'text', text: 'Two.' }];
  for (const stemBlocks of [undefined, null, [], 'x']) {
    assert.deepEqual(parts({ stem: 'One.\n\nTwo.', stemBlocks }), plain, JSON.stringify(stemBlocks));
  }

  // A part this page cannot show: the plain stem, whole, and not half of the parts.
  for (const part of [
    { type: 'table', headers: ['a', 'b'], rows: [['1']] },
    { type: 'list', items: [null] },
    { type: 'heading', text: 17 },
    { type: 'paragraph', content: [{ unexpected: true }] },
    { type: 'chart', values: [] },
    { type: 'chart', values: [1, 'x'] },
    { type: 'chart', data: [1, 2] },
    'words', null,
  ]) {
    assert.deepEqual(parts({ stem: 'The plain stem.', stemBlocks: [{ type: 'paragraph', text: 'First.' }, part] }),
      [{ kind: 'text', text: 'The plain stem.' }], JSON.stringify(part));
  }
});

// The bank as it is today. A question added tomorrow with a part this page
// cannot show would be shown as its plain stem,
// without the table. This fails on that day, and says which question.
test('every question in the bank is one this page shows whole', () => {
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../../data/questions.js', import.meta.url), 'utf8'), { window });
  const bank = window.STEP1_QUESTIONS;
  let charts = 0;
  let tables = 0;
  for (const q of bank) {
    if (Array.isArray(q.stemBlocks)) {
      const parts = stemPartsOf(q.stem, q.stemBlocks);
      assert.equal(parts.length, q.stemBlocks.length, `${q.id}: a part of its stem is not shown`);
      const drawn = q.stemBlocks.filter((part) => part.type === 'chart').length;
      assert.equal(parts.filter((part) => part.kind === 'chart').length, drawn, `${q.id}: a chart of its stem is not shown`);
      charts += drawn;
    }
    if (q.optionHeaders) {
      for (const option of q.options) {
        assert.ok(Array.isArray(option.cells) && option.cells.length === q.optionHeaders.length,
          `${q.id} option ${option.label}: not a row of its table`);
      }
      tables += 1;
    }
  }
  // The bank has both kinds, so this test is about something.
  assert.ok(charts > 0 && tables > 0);
});

test('the filters', () => {
  assert.deepEqual(FILTERS, ['all', 'wrong', 'marked', 'slow', 'changed']);
  const plain = build(PLAIN).questions;
  const numbers = (questions, filter) => filterQuestions(questions, filter).map((q) => q.number);
  assert.deepEqual(numbers(plain, 'all'), [1, 2, 3]);
  assert.deepEqual(numbers(plain, 'wrong'), [2, 3], 'a question left blank is not right');
  assert.deepEqual(numbers(plain, 'marked'), [2]);
  assert.deepEqual(numbers(plain, 'slow'), []);
  assert.deepEqual(numbers(plain, 'changed'), []);

  const slow = build({ ...PLAIN, activity: [timed('q1', 90), timed('q2', 91)] }).questions;
  assert.deepEqual(numbers(slow, 'slow'), [2]);
  const changed = build({
    responses: [answer('q3', 'C')], activity: [timed('q3', 10, [[1, 'A'], [5, 'C']])],
  }).questions;
  assert.deepEqual(numbers(changed, 'changed'), [3]);

  assert.equal(asFilter('wrong'), 'wrong');
  assert.equal(asFilter('changed'), 'changed');
  for (const value of ['x', '', 'WRONG', undefined, null, 7, ['wrong'], {}]) assert.equal(asFilter(value), 'all');
});

test('a clock reading, and a block whose key cannot be read', () => {
  assert.equal(clock(84), '1:24');
  assert.equal(clock(5), '0:05');
  assert.equal(clock(600), '10:00');
  assert.equal(clock(0), '0:00');
  assert.equal(clock(3600), '60:00');

  assert.throws(() => buildBlockReview({ block: BLOCK, items: ITEMS.slice(0, 2), responses: [], activity: [] }),
    /block review: key is incomplete/);
  assert.throws(() => buildBlockReview({
    block: BLOCK, items: [item('q1', 'F'), ITEMS[1], ITEMS[2]], responses: [], activity: [],
  }), /block review: key is incomplete/);
  // A response or a record for a question that is not in the block is not shown.
  const review = build({ responses: [answer('zz', 'A')], activity: [timed('zz', 50)] });
  assert.equal(review.questions.length, 3);
  assert.equal(review.timed, false);
});

// --- Which question an address shows ----------------------------------------
// docs/superpowers/specs/2026-11-16-block-review-study-page-design.md.

// Question 1 right, 2 wrong and marked, 3 blank; 2 was open for 91 seconds
// and went from B to D.
const WALKED = {
  responses: [answer('q1', 'A'), answer('q2', 'D', true)],
  activity: [timed('q1', 30, [[5, 'A']]), timed('q2', 91, [[12, 'B'], [40, 'D']])],
};
const shownOf = (view) => ({
  filter: view.filter,
  shown: view.shown.map((q) => q.number),
  current: view.current?.number ?? null,
  previous: view.previous?.number ?? null,
  next: view.next?.number ?? null,
});

test('a question says its system and its disciplines, as the bank names them', () => {
  const review = build({
    items: [item('q1', 'A', { system: 'behavioral-nervous', disciplines: ['pathology', 'pharmacology'] }), ITEMS[1],
      item('q3', 'C', { system: 7, disciplines: ['pathology', 3, null] })],
  });
  assert.deepEqual(column(review, 'system'), ['behavioral-nervous', null, null]);
  assert.deepEqual(column(review, 'disciplines'), [['pathology', 'pharmacology'], [], ['pathology']]);
});

test('a review carries no word on which of its questions lack an explanation', () => {
  // Nothing is shown for a question without one, so nothing has to be known
  // about the block as a whole.
  assert.equal('explained' in build(), false);
});

// An explanation in parts (lib/exam/explanations.ts), in the order it is read.
const PARTS = { point: 'The point.', right: 'Why B.', wrong: { A: 'Not A.', C: 'Not C.', D: 'Not D.', E: 'Not E.' } };
const IN_PARTS = [ITEMS[0], item('q2', 'B', { parts: PARTS }), ITEMS[2]];
const teaching = (responses) => build({ items: IN_PARTS, responses }).questions[1].teaching;
const others = (...labels) => labels.map((label) => ({ label, why: `Not ${label}.` }));

test('an explanation in parts is read in order: the point, why the answer given is wrong, why the key is right, the other options', () => {
  assert.deepEqual(teaching([answer('q2', 'D')]), {
    point: 'The point.',
    given: { label: 'D', why: 'Not D.' },
    right: { label: 'B', why: 'Why B.' },
    others: others('A', 'C', 'E'),
  });
});

test('a right answer, and a question left blank, have no wrong answer to explain first: every wrong option is among the others', () => {
  const whole = { point: 'The point.', given: null, right: { label: 'B', why: 'Why B.' }, others: others('A', 'C', 'D', 'E') };
  assert.deepEqual(teaching([answer('q2', 'B')]), whole);
  assert.deepEqual(teaching([]), whole);
});

test('a question whose explanation is not in parts has none to order, and still has its words', () => {
  const review = build({ items: IN_PARTS, responses: [answer('q1', 'B')] });
  assert.equal(review.questions[0].teaching, null);
  assert.equal(review.questions[0].explanation, 'Why A');
  // An item given no `parts` at all is the same.
  assert.deepEqual(column(build(), 'teaching'), [null, null, null]);
});

test('the filters a block has: those about time only when a time was recorded', () => {
  assert.deepEqual(offeredFilters(build(WALKED)), ['all', 'wrong', 'marked', 'slow', 'changed']);
  assert.deepEqual(offeredFilters(build(PLAIN)), ['all', 'wrong', 'marked']);
});

test('a question number in an address is a whole number of the block, or nothing', () => {
  assert.equal(asQuestion('1', 3), 1);
  assert.equal(asQuestion('3', 3), 3);
  assert.equal(asQuestion('10', 40), 10);
  for (const value of ['0', '4', '-1', '1.5', '1e0', ' 2', '2 ', '02', 'two', '', undefined, null, 2, ['2'], {}]) {
    assert.equal(asQuestion(value, 3), null, JSON.stringify(value));
  }
});

test('with no question named, an address shows the first question of its filter', () => {
  const review = build(WALKED);
  assert.deepEqual(shownOf(viewOf(review, undefined, undefined)),
    { filter: 'all', shown: [1, 2, 3], current: 1, previous: null, next: 2 });
  assert.deepEqual(shownOf(viewOf(review, 'wrong', undefined)),
    { filter: 'wrong', shown: [2, 3], current: 2, previous: null, next: 3 });
  assert.deepEqual(shownOf(viewOf(review, 'marked', undefined)),
    { filter: 'marked', shown: [2], current: 2, previous: null, next: null });
});

test('a named question is shown, and Previous and Next walk the filter', () => {
  const review = build(WALKED);
  assert.deepEqual(shownOf(viewOf(review, undefined, '2')),
    { filter: 'all', shown: [1, 2, 3], current: 2, previous: 1, next: 3 });
  assert.deepEqual(shownOf(viewOf(review, undefined, '3')),
    { filter: 'all', shown: [1, 2, 3], current: 3, previous: 2, next: null });
  assert.deepEqual(shownOf(viewOf(review, 'wrong', '3')),
    { filter: 'wrong', shown: [2, 3], current: 3, previous: 2, next: null });
});

test('a named question that its filter does not hold is shown, and the filter is dropped', () => {
  const review = build(WALKED);
  assert.deepEqual(shownOf(viewOf(review, 'wrong', '1')),
    { filter: 'all', shown: [1, 2, 3], current: 1, previous: null, next: 2 });
  assert.deepEqual(shownOf(viewOf(review, 'marked', '3')),
    { filter: 'all', shown: [1, 2, 3], current: 3, previous: 2, next: null });
});

test('review progress uses the ordinal within the selected set', () => {
  const review = build(PLAIN);
  assert.equal(viewOf(review, 'wrong', undefined).position, 1); // question 2
  assert.equal(viewOf(review, 'wrong', '3').position, 2);       // question 3, left blank
  assert.equal(viewOf(review, 'marked', '2').position, 1);      // the only marked item
  assert.equal(viewOf(review, 'marked', '3').position, 3);      // explicitly opened in All
  const perfect = build({ responses: ITEMS.map((q) => answer(q.id, q.answer)) });
  assert.equal(viewOf(perfect, 'wrong', undefined).position, null);
  assert.equal(viewOf(perfect, 'marked', undefined).position, null);
});

test('a filter with no question shows none, and what an address does not know is ignored', () => {
  const none = build({ responses: [answer('q1', 'A')] });
  assert.deepEqual(shownOf(viewOf(none, 'marked', undefined)),
    { filter: 'marked', shown: [], current: null, previous: null, next: null });

  const review = build(WALKED);
  const first = { filter: 'all', shown: [1, 2, 3], current: 1, previous: null, next: 2 };
  assert.deepEqual(shownOf(viewOf(review, 'nonsense', undefined)), first);
  assert.deepEqual(shownOf(viewOf(review, ['wrong', 'marked'], undefined)), first);
  assert.deepEqual(shownOf(viewOf(review, undefined, '9')), first, 'a number that is not a question of the block');
  assert.deepEqual(shownOf(viewOf(review, undefined, ['2', '3'])), first);
  // A filter about time, asked of a block with no time recorded.
  assert.deepEqual(shownOf(viewOf(build(PLAIN), 'slow', undefined)), first);
  // A question number that is not one, beside a filter that is: the filter stands.
  assert.deepEqual(shownOf(viewOf(review, 'wrong', 'x')),
    { filter: 'wrong', shown: [2, 3], current: 2, previous: null, next: 3 });
});

test('the address of a question, of a filter, and of the block', () => {
  const id = '00000000-0000-4000-8000-0000000000b1';
  assert.equal(reviewHref(id, 'all', null), `/dashboard/blocks/${id}`);
  assert.equal(reviewHref(id, 'wrong', null), `/dashboard/blocks/${id}?show=wrong`);
  assert.equal(reviewHref(id, 'all', 6), `/dashboard/blocks/${id}?q=6`);
  assert.equal(reviewHref(id, 'slow', 12), `/dashboard/blocks/${id}?show=slow&q=12`);
  // Each address is read back as what it was written for.
  const review = build(WALKED);
  const read = (href) => { const p = new URL(href, 'http://x').searchParams; return shownOf(viewOf(review, p.get('show') ?? undefined, p.get('q') ?? undefined)); };
  assert.equal(read(reviewHref(id, 'wrong', 3)).current, 3);
  assert.equal(read(reviewHref(id, 'wrong', 3)).filter, 'wrong');
  assert.equal(read(reviewHref(id, 'all', 2)).current, 2);
  assert.equal(read(reviewHref(id, 'marked', null)).current, 2);
});
