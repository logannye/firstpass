// The rule the working sample of the exam screen keeps for one question's
// answer and its strikeouts (lib/site/preview-answer.ts): the chosen answer is
// never struck out. That is the exam's rule, and that file says where it was
// read and tried.
//
// test/web/exam-preview.test.mjs drives the sample itself in a browser, on
// the built site. This file holds the rule where that tier does not run.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { UNANSWERED, chooseAnswer, toggleStrikeout } = await import('../../lib/site/preview-answer.ts');

test('choosing an answer makes it the chosen one, and choosing another moves the choice', () => {
  assert.deepEqual(chooseAnswer(UNANSWERED, 'B'), { chosen: 'B', struck: [] });
  assert.deepEqual(chooseAnswer({ chosen: 'B', struck: [] }, 'D'), { chosen: 'D', struck: [] });
});

test('choosing a struck-out answer removes its strikeout and no other', () => {
  assert.deepEqual(chooseAnswer({ chosen: null, struck: ['A', 'C'] }, 'A'), { chosen: 'A', struck: ['C'] });
  assert.deepEqual(chooseAnswer({ chosen: 'D', struck: ['E', 'B'] }, 'E'), { chosen: 'E', struck: ['B'] });
});

test('the strikeout control crosses an answer out, and used again brings it back', () => {
  assert.deepEqual(toggleStrikeout(UNANSWERED, 'B'), { chosen: null, struck: ['B'] });
  assert.deepEqual(toggleStrikeout({ chosen: null, struck: ['B'] }, 'B'), { chosen: null, struck: [] });
  assert.deepEqual(toggleStrikeout({ chosen: null, struck: ['A', 'C'] }, 'A'), { chosen: null, struck: ['C'] });
  assert.deepEqual(toggleStrikeout({ chosen: null, struck: ['A'] }, 'C'), { chosen: null, struck: ['A', 'C'] });
});

test('the strikeout control does nothing on the chosen answer', () => {
  assert.deepEqual(toggleStrikeout({ chosen: 'D', struck: [] }, 'D'), { chosen: 'D', struck: [] });
  assert.deepEqual(toggleStrikeout({ chosen: 'D', struck: ['A'] }, 'D'), { chosen: 'D', struck: ['A'] });
});

test('striking out another answer leaves the chosen one chosen', () => {
  assert.deepEqual(toggleStrikeout({ chosen: 'D', struck: [] }, 'E'), { chosen: 'D', struck: ['E'] });
  assert.deepEqual(toggleStrikeout({ chosen: 'D', struck: ['E'] }, 'E'), { chosen: 'D', struck: [] });
});

// The sample keeps this in React state, which redraws only when it is handed
// a new value. A step that edited the list it was given would change what is
// on screen a click late, or not at all.
test('neither step edits the state it was given', () => {
  const frozen = (chosen, struck) => Object.freeze({ chosen, struck: Object.freeze(struck) });
  const before = frozen('D', ['A', 'C']);
  chooseAnswer(before, 'A');
  toggleStrikeout(before, 'A');
  toggleStrikeout(before, 'B');
  assert.deepEqual(before, { chosen: 'D', struck: ['A', 'C'] });
});
