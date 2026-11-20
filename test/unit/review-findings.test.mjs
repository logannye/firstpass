import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildBlockReview } from '../../lib/exam/block-review-core.ts';
import { reviewFindings } from '../../lib/exam/review-findings-data.ts';
import { reviewDistinction } from '../../lib/exam/review-findings.ts';
import { questionHash } from '../../lib/exam/explanations.ts';
import { loadBank } from '../../tools/right-answers.mjs';

const bank = new Map(loadBank().map(q => [q.id, q]));
const explanations = new Map(JSON.parse(readFileSync(new URL('../../data/approved-explanations.json', import.meta.url)))
  .explanations.filter(e => Object.hasOwn(reviewFindings, e.id)).map(e => [e.id, e]));
function itemFor(id) {
  const { parts, text } = explanations.get(id);
  return { ...bank.get(id), parts, explanation: text };
}
function reviewFor(item, choice) {
  return buildBlockReview({
    block: { started_at: '2026-11-20T12:00:00Z', ended_at: '2026-11-20T12:15:00Z', item_ids: [item.id], size: 1 },
    items: [item], responses: [{ item_id: item.id, chosen: choice, marked: false }], activity: [],
  }, reviewDistinction).questions[0];
}

// Every editorial entry must apply to the actual display and published teaching
// revision. A diagram exchanged under the same filename invalidates its region.
test('published findings refer to an exact approved item, visible target and existing distractors', () => {
  for (const [id, record] of Object.entries(reviewFindings)) {
    const item = itemFor(id);
    assert.equal(record.questionHash, questionHash(item), id);
    assert.equal(record.questionHash, explanations.get(id).questionHash, id);
    assert.ok(record.finding.why.trim(), id);
    const q = reviewFor(item, null);
    assert.deepEqual(q.distinction, { finding: record.finding, counterfactual: null }, id);
    if (record.finding.target.kind === 'figure') {
      const src = q.figures[record.finding.target.figureIndex].src.slice('/exam/'.length);
      const bytes = readFileSync(new URL('../../' + src, import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), record.assetHash, id);
    }
    for (const [label, counterfactual] of Object.entries(record.counterfactuals)) {
      assert.ok(counterfactual.trim() && Object.hasOwn(item.parts.wrong, label), id + ' ' + label);
      assert.equal(reviewFor(item, label).distinction.counterfactual, counterfactual);
    }
    assert.equal(reviewFor(item, item.answer).distinction.counterfactual, null);
  }
});

test('obsolete findings, missing clues and unapproved teaching do not enter the review', () => {
  const item = itemFor('q7002');
  assert.equal(reviewFor({ ...item, stem: item.stem + ' Revised.' }, 'A').distinction, undefined);
  assert.equal(reviewFor({ ...item, parts: null }, 'A').distinction, undefined);
  assert.equal(reviewFor({ ...item, id: 'unannotated' }, 'A').distinction, undefined);
  const original = reviewFor(item, 'C');
  assert.equal(original.distinction.counterfactual, null);
  for (const text of ['another stem', 'tones at 600, 800, and 1000 Hz; tones at 600, 800, and 1000 Hz']) {
    assert.equal(reviewDistinction(item, { ...original, parts: [{ kind: 'text', text }] }), undefined);
  }
  const matrix = itemFor('q1071');
  assert.equal(reviewDistinction(matrix, { ...reviewFor(matrix, 'B'), matrix: null }), undefined);
  const plotted = itemFor('q969');
  assert.equal(reviewDistinction(plotted, { ...reviewFor(plotted, null), figures: [] }), undefined);
});

test('every annotated matrix distractor points to a cell where that choice differs from the key', () => {
  for (const [id, record] of Object.entries(reviewFindings)) {
    if (record.finding.target.kind !== 'matrix') continue;
    const item = itemFor(id);
    const key = item.options.find(option => option.label === item.answer);
    for (const [label, finding] of Object.entries(record.findingsByChoice ?? {})) {
      assert.ok(Object.hasOwn(item.parts.wrong, label) && finding.why.trim(), id + ' ' + label);
    }
    for (const choice of item.options.filter(option => option.label !== key.label)) {
      const q = reviewFor(item, choice.label);
      const expected = record.findingsByChoice?.[choice.label] ?? record.finding;
      assert.deepEqual(q.distinction?.finding, expected, id + ' ' + choice.label);
      const { rowLabel, columnIndex } = q.distinction.finding.target;
      assert.equal(rowLabel, key.label);
      assert.notEqual(choice.cells[columnIndex], key.cells[columnIndex], id + ' ' + choice.label);
      assert.equal(q.distinction.counterfactual, record.counterfactuals[choice.label] ?? null);
    }
  }
});
