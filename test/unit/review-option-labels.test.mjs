import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { questionHash } from '../../lib/exam/explanations.ts';
import { reviewOptionHeadings, reviewOptionLabels } from '../../lib/exam/review-option-labels.ts';
import { loadBank } from '../../tools/right-answers.mjs';

const bank = new Map(loadBank().map(q => [q.id, q]));
const explanations = JSON.parse(readFileSync(
  new URL('../../data/approved-explanations.json', import.meta.url),
)).explanations;
const approved = new Map(explanations.map(entry => [entry.id, entry]));

test('each editorial summary is shorter than its original quote and bound to the same approved revision', () => {
  for (const [id, entry] of Object.entries(reviewOptionHeadings)) {
    const item = bank.get(id);
    const { parts, questionHash: approvedHash } = approved.get(id);
    assert.equal(entry.revision, questionHash(item), id);
    assert.equal(entry.revision, approvedHash, id);
    assert.deepEqual(reviewOptionLabels({ ...item, parts }), entry.labels, id);
    assert.equal(new Set(Object.values(entry.labels)).size, Object.keys(entry.labels).length, id);
    for (const [letter, summary] of Object.entries(entry.labels)) {
      const original = item.options.find(option => option.label === letter)?.text;
      assert.match(original, /^[“"].+[”"]$/s, id + ' ' + letter);
      assert.ok(summary.trim().length > 0 && summary.length < original.length, id + ' ' + letter);
    }
  }
});

test('unknown questions, changed option order or wording, and unstructured explanations keep the full original', () => {
  const item = bank.get('q7434');
  const parts = approved.get(item.id).parts;
  assert.equal(reviewOptionLabels({ ...item, parts: null }), undefined);
  assert.equal(reviewOptionLabels({ ...item, parts, id: 'toString' }), undefined);
  assert.equal(reviewOptionLabels({ ...item, parts, options: item.options.toReversed() }), undefined);
  assert.equal(reviewOptionLabels({ ...item, parts, options: item.options.map(option =>
    option.label === 'B' ? { ...option, text: '“A changed response.”' } : option) }), undefined);
  assert.equal(reviewOptionLabels({ ...item, parts, stem: 'Earlier wording.' }), undefined);

  const ordinary = bank.get('q5855');
  assert.equal(reviewOptionLabels({ ...ordinary, parts: approved.get(ordinary.id).parts }), undefined);
});
