// Gates data/questions.js's content mix against the published USMLE Step 1
// test specifications in reference/step1-specifications.json.
//
// The expected counts are RECOMPUTED here from the JSON's percentage ranges
// rather than typed in, for the same reason test/geometry.test.mjs reads
// itd-measure.json instead of hand-typed constants: a hand-typed count cannot
// drift from the question file without someone noticing, but it can drift
// from the specification it is supposed to encode, silently, forever.
//
// Two independent checks run against every cell, and they fail differently:
//
//   1. IN RANGE — each system's and competency's share of the set falls
//      inside its own published min/max. This is the claim that actually
//      matters, and it is the one a reader of the README is being told.
//   2. MATCHES THE APPORTIONMENT — the counts equal a largest-remainder
//      apportionment of the set size over the range midpoints. This is
//      stricter than (1) and exists to catch a set that drifts to the edge of
//      every range while still technically qualifying.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SPEC = JSON.parse(readFileSync(join(root, 'reference/step1-specifications.json'), 'utf8'));

// data/questions.js is a browser file (`window.STEP1_QUESTIONS = ...`), not a
// module. Evaluate it against a stand-in `window` so this gate reads the
// SHIPPED file rather than a copy of it.
function loadQuestions() {
  const src = readFileSync(join(root, 'data/questions.js'), 'utf8');
  const win = {};
  new Function('window', src)(win);
  return win.STEP1_QUESTIONS;
}

const QUESTIONS = loadQuestions();

const keysOf = (table) => Object.keys(table).filter((k) => !k.startsWith('_'));

// Largest-remainder (Hamilton) apportionment of `n` seats over the midpoints
// of each range. Ties in the fractional remainder are broken by key name so
// the result is deterministic.
function apportion(table, n) {
  const keys = keysOf(table);
  const mid = Object.fromEntries(keys.map((k) => [k, (table[k].min + table[k].max) / 2]));
  const total = keys.reduce((s, k) => s + mid[k], 0);
  const quota = Object.fromEntries(keys.map((k) => [k, (mid[k] * n) / total]));
  const seats = Object.fromEntries(keys.map((k) => [k, Math.floor(quota[k])]));
  let left = n - keys.reduce((s, k) => s + seats[k], 0);
  const order = [...keys].sort((a, b) =>
    (quota[b] - seats[b]) - (quota[a] - seats[a]) || a.localeCompare(b));
  for (const k of order.slice(0, left)) seats[k] += 1;
  return seats;
}

const countBy = (field) => QUESTIONS.reduce((acc, q) => {
  acc[q[field]] = (acc[q[field]] || 0) + 1;
  return acc;
}, {});

test('the block is 40 items', () => {
  assert.equal(QUESTIONS.length, 40);
});

test('every item is well formed and uniquely identified', () => {
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(q.id, 'every item needs an id');
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(q.stem && q.stem.length > 80, `${q.id}: stem is too short to be a vignette`);
    assert.equal(q.options.length, 5, `${q.id}: Step 1 single-best-answer items have five options`);
    assert.deepEqual(q.options.map((o) => o.label), ['A', 'B', 'C', 'D', 'E'], `${q.id}: option labels`);
    assert.ok(q.options.some((o) => o.label === q.answer), `${q.id}: answer ${q.answer} is not an option`);
    for (const o of q.options) {
      assert.ok(o.text && o.text.trim().length > 0, `${q.id}: option ${o.label} is empty`);
    }
  }
});

test('every item carries a system and competency key the specification defines', () => {
  const systems = new Set(keysOf(SPEC.systems));
  const competencies = new Set(keysOf(SPEC.competencies));
  for (const q of QUESTIONS) {
    assert.ok(systems.has(q.system), `${q.id}: unknown system "${q.system}"`);
    assert.ok(competencies.has(q.competency), `${q.id}: unknown competency "${q.competency}"`);
  }
});

for (const [dimension, table, field] of [
  ['system', SPEC.systems, 'system'],
  ['competency', SPEC.competencies, 'competency'],
]) {
  test(`every ${dimension}'s share falls inside its published range`, () => {
    const counts = countBy(field);
    const n = QUESTIONS.length;
    const failures = [];
    for (const k of keysOf(table)) {
      const c = counts[k] || 0;
      const pct = (100 * c) / n;
      if (pct < table[k].min || pct > table[k].max) {
        failures.push(`${k}: ${c}/${n} = ${pct.toFixed(1)}%, published range ${table[k].min}-${table[k].max}%`);
      }
    }
    assert.deepEqual(failures, [], `out of range:\n  ${failures.join('\n  ')}`);
  });

  test(`every ${dimension} count equals the apportionment of ${QUESTIONS.length} over the published midpoints`, () => {
    const counts = countBy(field);
    const want = apportion(table, QUESTIONS.length);
    for (const k of keysOf(table)) {
      assert.equal(counts[k] || 0, want[k],
        `${k}: file has ${counts[k] || 0}, apportionment of the published range says ${want[k]}`);
    }
  });

  // Without this, a specification table that lost a row (or a question file
  // that never used one) would still satisfy both checks above for the rows
  // that remain.
  test(`every ${dimension} in the specification is actually represented`, () => {
    const counts = countBy(field);
    for (const k of keysOf(table)) {
      assert.ok((counts[k] || 0) > 0, `no item is tagged ${k}`);
    }
  });
}

// The apportionment check is only meaningful if apportion() is not simply
// returning whatever it is compared against. Pin it to a case computed by
// hand: three equal-midpoint categories over 10 seats must give 4/3/3, with
// the extra seat going to the alphabetically first on a remainder tie.
test('apportion() is a real largest-remainder calculation', () => {
  const flat = { bb: { min: 10, max: 30 }, aa: { min: 10, max: 30 }, cc: { min: 10, max: 30 } };
  assert.deepEqual(apportion(flat, 10), { aa: 4, bb: 3, cc: 3 });
  assert.deepEqual(apportion(flat, 9), { aa: 3, bb: 3, cc: 3 });
  const skewed = { big: { min: 70, max: 90 }, small: { min: 10, max: 30 } };
  assert.deepEqual(apportion(skewed, 10), { big: 8, small: 2 });
});

// README.md and data/questions.js's own header both print the mix as a table.
// A hand-typed table is a claim about computed data, and it goes stale in
// silence: someone re-tags an item, the gates above still pass because the
// apportionment still holds, and the documentation now says something the
// file no longer does. So the prose gets checked against the count too.
const DOCS = [
  ['README.md', readFileSync(join(root, 'README.md'), 'utf8')],
  ['data/questions.js', readFileSync(join(root, 'data/questions.js'), 'utf8')],
];

for (const [dimension, table, field] of [
  ['system', SPEC.systems, 'system'],
  ['competency', SPEC.competencies, 'competency'],
]) {
  for (const [docName, doc] of DOCS) {
    test(`${docName} states the right count for every ${dimension}`, () => {
      const counts = countBy(field);
      const wrong = [];
      for (const k of keysOf(table)) {
        const label = table[k].label;
        // Anchored at a table-cell boundary, not a bare substring match.
        // "Communication and Interpersonal Skills" is a SUFFIX of the system
        // label "Social Sciences: Communication and Interpersonal Skills",
        // and both happen to have the same count — a substring match found
        // the systems row and passed for the wrong reason.
        const cell = new RegExp('(^\\|\\s*|^//\\s+)' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s)');
        const line = doc.split('\n').find((l) => cell.test(l));
        if (!line) { wrong.push(`${label}: no table row names it`); continue; }
        // First integer after the label is the count in both formats.
        const m = line.slice(line.indexOf(label) + label.length).match(/\d+/);
        if (!m) { wrong.push(`${label}: no count on its line`); continue; }
        if (Number(m[0]) !== counts[k]) {
          wrong.push(`${label}: doc says ${m[0]}, file has ${counts[k]}`);
        }
      }
      assert.deepEqual(wrong, [], `stale documentation:\n  ${wrong.join('\n  ')}`);
    });
  }
}
