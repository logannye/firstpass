import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionHash, approvedExplanation } from '../../lib/exam/explanations.ts';
import { validateManifest } from '../../tools/approved-explanations.mjs';

const question = () => ({ id: 'fixture', stem: 'Fixture question', answer: 'B', options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }] });
const entry = q => ({ id: q.id, status: 'approved', questionHash: questionHash(q), text: 'Reviewed fixture explanation.\n\nSecond paragraph.', reviewedBy: 'Fixture reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'fixture-review-v1' });

test('approved text is bound to the exact displayed question and key, independent of JSON property order', () => {
  const q = question(), e = entry(q);
  const stored = validateManifest([q], { version: 1, explanations: [e] }).get(q.id);
  assert.equal(approvedExplanation({ ...q, explanation: stored }), e.text);
  assert.equal(questionHash({ ...q, options: q.options.map(({ label, text }) => ({ text, label })), stem_blocks: null }), questionHash(q));
  for (const patch of [{ stem: 'Changed' }, { answer: 'A' }, { options: q.options.toReversed() }, { media: { src: 'img/changed.svg', alt: 'changed' } }, { stemBlocks: [{ type: 'paragraph', text: 'changed' }] }, { optionHeaders: ['changed'] }]) {
    assert.equal(approvedExplanation({ ...q, ...patch, explanation: stored }), null);
  }
});

test('unknown, duplicate, unapproved, stale or unaudited content is refused before import', () => {
  const q = question(), e = entry(q);
  for (const explanations of [[{ ...e, id: 'other' }], [e, e], [{ ...e, status: 'draft' }], [{ ...e, questionHash: '0'.repeat(64) }], [{ ...e, reviewedBy: '' }], [{ ...e, reviewedAt: 'not a date' }], [{ ...e, source: '' }], [{ ...e, text: '' }], [{ ...e, text: 'x'.repeat(20001) }]]) {
    assert.throws(() => validateManifest([q], { version: 1, explanations }));
  }
  assert.throws(() => validateManifest([q], { version: 2, explanations: [] }));
  assert.throws(() => validateManifest([q], { version: 1, explanations: [] }, true), /missing/);
});

test('missing or invalid stored approval never manufactures an explanation', () => {
  const q = question();
  for (const explanation of [null, undefined, 'plain unreviewed text', {}, { ...entry(q), reviewedBy: '' }]) {
    assert.equal(approvedExplanation({ ...q, explanation }), null);
  }
  assert.equal(validateManifest([q], { version: 1, explanations: [] }).size, 0);
});

test('approval timestamps require exact UTC calendar dates without silent normalization', () => {
  const q = question(), e = entry(q);
  for (const reviewedAt of ['2026-02-31T00:00:00Z', '2025-02-29T00:00:00Z', '2026-11-14T24:00:00Z', '2026-11-14T00:00:00+00:00', '2026-11-14T00:00:00Z extra', '2026-11-14T00:00:00.1234Z']) {
    assert.throws(() => validateManifest([q], { version: 1, explanations: [{ ...e, reviewedAt }] }), reviewedAt);
    assert.equal(approvedExplanation({ ...q, explanation: { ...e, reviewedAt } }), null, reviewedAt);
  }
  for (const reviewedAt of ['2024-02-29T23:59:59Z', '2026-11-14T00:00:00.123Z']) {
    assert.equal(validateManifest([q], { version: 1, explanations: [{ ...e, reviewedAt }] }).size, 1);
  }
});
