// The rules of a finished study block's review (lib/exam/block-review-core.ts),
// each against a block built by hand with every expected value written out.
// The module reads no database and no clock.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlockReview, filterQuestions, asFilter, clock, FILTERS,
} from '../../lib/exam/block-review-core.ts';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';

const options = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, text: `Option ${label}` }));
const item = (id, answer, over = {}) => ({
  id, answer, stem: `Stem of ${id}`, options, media: null, explanation: `Why ${answer}`, ...over,
});
// Three questions, keyed A, B, C.
const ITEMS = [item('q1', 'A'), item('q2', 'B'), item('q3', 'C')];
const BLOCK = { item_ids: ['q1', 'q2', 'q3'], size: 3, ended_at: '2026-11-20T15:00:00.000Z' };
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
  assert.equal(review.endedAt, '2026-11-20T15:00:00.000Z');
  assert.equal(review.recordedFrom, ACTIVITY_START);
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
