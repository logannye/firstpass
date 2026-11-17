// An explanation in parts (lib/exam/explanations.ts): the point of the
// question, why the key is right, and one entry for every wrong option. The
// parts ride beside the plain text the record already had, and the text is
// written from them, so neither can say something the other does not.
//
// Design: docs/superpowers/specs/2026-11-17-explanations-in-parts-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  questionHash, approvedExplanation, approvedParts, approvedPoint, validParts, textOf,
} from '../../lib/exam/explanations.ts';
import { validateManifest } from '../../tools/approved-explanations.mjs';

const question = () => ({
  id: 'fixture', stem: 'Fixture question', answer: 'B',
  options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }, { label: 'C', text: 'Third' }],
});
const PARTS = { point: 'The point.', right: 'Why the second.', wrong: { A: 'Not the first.', C: 'Not the third.' } };
const TEXT = 'The point.\n\nWhy B is correct: Why the second.\n\nWhy A is not correct: Not the first.\n\nWhy C is not correct: Not the third.';
const approval = (q, over = {}) => ({
  status: 'approved', questionHash: questionHash(q), text: TEXT, parts: PARTS,
  reviewedBy: 'Fixture reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'fixture-review-v1', ...over,
});

test('the plain text is written from the parts: the point, the key, then each wrong option in the question\'s order', () => {
  assert.equal(textOf(PARTS, question()), TEXT);
  // The order is the question's, not the order the entries were written in.
  assert.equal(textOf({ ...PARTS, wrong: { C: 'Not the third.', A: 'Not the first.' } }, question()), TEXT);
});

test('parts fit a question only with one entry for every wrong option and none for the key', () => {
  const q = question();
  assert.equal(validParts(PARTS, q), true);
  for (const [why, parts] of [
    ['an entry for the key', { ...PARTS, wrong: { ...PARTS.wrong, B: 'x' } }],
    ['a wrong option without an entry', { ...PARTS, wrong: { A: 'x' } }],
    ['an entry for an option the question does not have', { ...PARTS, wrong: { ...PARTS.wrong, D: 'x' } }],
    ['no point', { ...PARTS, point: ' ' }],
    ['no reason for the key', { right: undefined, point: 'x', wrong: PARTS.wrong }],
    ['an empty entry', { ...PARTS, wrong: { A: 'x', C: '' } }],
    ['an entry that is not words', { ...PARTS, wrong: { A: 'x', C: 3 } }],
    ['a part of more than one paragraph', { ...PARTS, right: 'One.\n\nTwo.' }],
    ['a part that is too long', { ...PARTS, point: 'x'.repeat(2001) }],
    ['a field the format does not have', { ...PARTS, note: 'x' }],
    ['a list', [PARTS]],
    ['nothing', null],
  ]) assert.equal(validParts(parts, q), false, why);
  assert.equal(validParts(PARTS, { ...q, answer: 'Z' }), false, 'a key that is not an option');
});

test('an approved explanation in parts gives its parts, its text and its point', () => {
  const q = question();
  const row = { ...q, explanation: approval(q) };
  assert.deepEqual(approvedParts(row), PARTS);
  assert.equal(approvedExplanation(row), TEXT);
  assert.equal(approvedPoint(row), 'The point.');
});

test('an explanation without parts is still shown whole, and its point is all of it', () => {
  const q = question();
  const row = { ...q, explanation: approval(q, { text: 'Reviewed words.', parts: undefined }) };
  assert.equal(approvedParts(row), null);
  assert.equal(approvedExplanation(row), 'Reviewed words.');
  assert.equal(approvedPoint(row), 'Reviewed words.');
});

test('parts that do not fit the question, or a text that is not theirs, show nothing at all', () => {
  const q = question();
  for (const [why, over] of [
    ['parts for another set of options', { parts: { ...PARTS, wrong: { A: 'x' } } }],
    ['a text that was not written from the parts', { text: 'Other words.' }],
    ['parts that are not an object', { parts: 'The point.' }],
  ]) {
    const row = { ...q, explanation: approval(q, over) };
    assert.equal(approvedParts(row), null, why);
    assert.equal(approvedExplanation(row), null, why);
    assert.equal(approvedPoint(row), null, why);
  }
  // And as before: a question changed since the review shows nothing.
  const changed = { ...q, stem: 'Changed', explanation: approval(q) };
  assert.equal(approvedParts(changed), null);
  assert.equal(approvedPoint(changed), null);
});

test('the manifest keeps the parts, and refuses parts that do not fit or a text that is not theirs', () => {
  const q = question();
  const entry = { id: q.id, ...approval(q) };
  const stored = validateManifest([q], { version: 1, explanations: [entry] }).get(q.id);
  assert.deepEqual(stored.parts, PARTS);
  assert.deepEqual(approvedParts({ ...q, explanation: stored }), PARTS);
  // What is stored is the record and nothing that rode along with it.
  assert.deepEqual(Object.keys(stored).sort(), ['parts', 'questionHash', 'reviewedAt', 'reviewedBy', 'source', 'status', 'text']);
  for (const over of [{ parts: { ...PARTS, wrong: { A: 'x' } } }, { text: 'Other words.' }, { parts: null }]) {
    assert.throws(() => validateManifest([q], { version: 1, explanations: [{ ...entry, ...over }] }), /fixture/);
  }
  // An entry without parts is stored without them, as it always was.
  const plain = validateManifest([q], { version: 1, explanations: [{ ...entry, text: 'Reviewed words.', parts: undefined }] }).get(q.id);
  assert.equal('parts' in plain, false);
});
