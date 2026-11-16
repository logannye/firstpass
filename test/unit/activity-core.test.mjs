// What the server accepts as a record of how a block was taken
// (lib/exam/activity-core.ts). The module reads no database and no clock.
//
// The rule it holds: a question's record is kept whole or dropped whole, and
// a kept record carries exactly the ten keys it may carry. Design:
// docs/superpowers/specs/2026-11-15-student-analytics-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanActivity, secondsOpen } from '../../lib/exam/activity-core.ts';

const B = {
  itemIds: ['q1', 'q2'], seconds: 900,
  labels: { q1: ['A', 'B', 'C', 'D', 'E'], q2: ['A', 'B', 'C', 'D'] },
};
const ok = {
  itemId: 'q1', rev: 2, visits: [[0, 30], [300, 24]], answers: [[12, 'B'], [310, 'D']],
  marks: [[50, true]], struck: 2, highlights: 1, note: false, labs: 1, calc: 0,
};
const none = { items: [], block: null };

test('a well-formed record is kept as it is', () => {
  assert.deepEqual(cleanActivity({ items: [ok] }, B), { items: [ok], block: null });
  assert.equal(secondsOpen(ok.visits), 54);
});

test('one value out of bounds drops the whole record', () => {
  const changes = {
    'a question not in the block': { itemId: 'q9' },
    'rev below 0': { rev: -1 },
    'rev not whole': { rev: 1.5 },
    'rev above 1000000': { rev: 1000001 },
    'one visit longer than the block': { visits: [[0, 901]] },
    'visits that sum past the block': { visits: [[0, 500], [600, 401]] },
    'a visit after the clock ran out': { visits: [[901, 1]] },
    'a visit of negative length': { visits: [[0, -1]] },
    '41 visits': { visits: Array.from({ length: 41 }, () => [0, 1]) },
    'a visit with three parts': { visits: [[0, 30, 1]] },
    'an answer that is not an option': { answers: [[12, 'F']] },
    'an answer in lower case': { answers: [[12, 'b']] },
    'an answer after the clock ran out': { answers: [[901, 'B']] },
    '41 answers': { answers: Array.from({ length: 41 }, () => [1, 'A']) },
    'a mark that is not true or false': { marks: [[50, 1]] },
    '41 marks': { marks: Array.from({ length: 41 }, () => [1, true]) },
    'struck 27': { struck: 27 },
    'highlights 201': { highlights: 201 },
    'labs 1000': { labs: 1000 },
    'calc 1000': { calc: 1000 },
    'a note that is not true or false': { note: 'yes' },
    'visits that are not a list': { visits: 'x' },
    'a missing list': { marks: undefined },
  };
  for (const [name, change] of Object.entries(changes)) {
    assert.deepEqual(cleanActivity({ items: [{ ...ok, ...change }] }, B), none, name);
  }
  // The edges themselves are inside.
  const edge = { ...ok, rev: 1000000, visits: [[900, 0], [0, 900]], struck: 26, highlights: 200, labs: 999, calc: 999 };
  assert.deepEqual(cleanActivity({ items: [edge] }, B).items, [edge]);
});

test('a cleared answer is kept, and an answer is judged by its own question', () => {
  const cleared = { ...ok, answers: [[12, null]] };
  assert.deepEqual(cleanActivity({ items: [cleared] }, B).items, [cleared]);
  const four = { ...ok, itemId: 'q2', answers: [[1, 'D']] };
  assert.deepEqual(cleanActivity({ items: [four] }, B).items, [four]);
  assert.deepEqual(cleanActivity({ items: [{ ...four, answers: [[1, 'E']] }] }, B), none);
});

test('nothing but the ten keys is passed on', () => {
  const [kept] = cleanActivity({ items: [{ ...ok, text: 'SECRET', noteText: 'SECRET' }] }, B).items;
  assert.deepEqual(Object.keys(kept).sort(),
    ['answers', 'calc', 'highlights', 'itemId', 'labs', 'marks', 'note', 'rev', 'struck', 'visits']);
  assert.doesNotMatch(JSON.stringify(cleanActivity({ items: [{ ...ok, text: 'SECRET' }], block: { endedBy: 'student', secondsUsed: 1, text: 'SECRET' } }, B)), /SECRET/);
  // Nor a third part smuggled into a pair: that record is dropped (above),
  // and the lists that are kept are rebuilt, not passed through.
  const input = { ...ok };
  const [rebuilt] = cleanActivity({ items: [input] }, B).items;
  assert.notEqual(rebuilt.visits, input.visits);
  assert.notEqual(rebuilt.visits[0], input.visits[0]);
});

test('the later of two records for one question is kept, and no more entries are read than the block has questions', () => {
  const out = cleanActivity({ items: [ok, { ...ok, rev: 5 }] }, B).items;
  assert.equal(out.length, 1);
  assert.equal(out[0].rev, 5);
  const third = cleanActivity({ items: [{ ...ok, rev: -1 }, { ...ok, rev: -1 }, ok] }, B);
  assert.deepEqual(third, none, 'the third entry of a two-question block was read');
});

test('how the block ended is kept only when it is well formed', () => {
  assert.deepEqual(cleanActivity({ items: [], block: { endedBy: 'student', secondsUsed: 512 } }, B),
    { items: [], block: { endedBy: 'student', secondsUsed: 512 } });
  assert.deepEqual(cleanActivity({ block: { endedBy: 'clock', secondsUsed: 900 } }, B).block,
    { endedBy: 'clock', secondsUsed: 900 });
  for (const block of [
    { endedBy: 'student', secondsUsed: 901 }, { endedBy: 'other', secondsUsed: 5 },
    { endedBy: 'student', secondsUsed: 1.5 }, { endedBy: 'student', secondsUsed: -1 },
    { endedBy: 'student' }, 'student', 7, [],
  ]) {
    assert.equal(cleanActivity({ items: [], block }, B).block, null, JSON.stringify(block));
  }
});

test('a body that is not a record of activity gives nothing', () => {
  for (const body of [null, 'x', 7, [], { items: 7 }, { items: 'x' }, { items: [null, 7, 'x', []] }, undefined]) {
    assert.deepEqual(cleanActivity(body, B), none, JSON.stringify(body));
  }
});
