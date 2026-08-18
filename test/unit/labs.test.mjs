import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const labs = require('../../js/labs.js');

const ROWS = [
  { name: 'Alanine aminotransferase (ALT)', conv: '10–40 U/L', si: '10–40 U/L' },
  { name: 'Sodium (Na+)', conv: '136–146 mEq/L', si: '136–146 mmol/L' },
  { section: 'Electrolytes, serum' },
];

test('matches returns row indices, case-insensitively', () => {
  assert.deepEqual(labs.matches(ROWS, 'sodium'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'SODIUM'), [1]);
});

test('an empty query marks nothing', () => {
  assert.deepEqual(labs.matches(ROWS, ''), []);
});

test('matches never removes rows — it only reports which to mark', () => {
  // The driver keeps every row visible and underlines hits. Guard against a
  // future change that reintroduces filtering.
  const before = ROWS.length;
  const hits = labs.matches(ROWS, 'alanine');
  const after = ROWS.length;
  assert.equal(before, after, 'matches() must not mutate the row array');
  assert.equal(hits.length, 1);
  assert.ok(hits.every(i => i >= 0 && i < ROWS.length), 'indices must address the original rows');
  // The returned indices must address ROWS directly — not a filtered copy —
  // so the row they name is still the original row at that position.
  assert.equal(ROWS[hits[0]].name, 'Alanine aminotransferase (ALT)');
});

test('matches also hits the value text and section headers', () => {
  assert.deepEqual(labs.matches(ROWS, 'mEq'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'electrolytes'), [2]);
});
