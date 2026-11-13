// How the exam-day report says a length of time, a run of block numbers, a
// count and a date, and where it takes the names of the subjects from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { clockWords, spanWords, blockNumbers, tallyWords, tableRows } from '../../lib/exam/report-words.ts';
import { formatInstant, instantInUtc } from '../../lib/site/local-time.ts';
import { LABELS, ORDER } from '../../lib/exam/report-labels.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fromWindow = (rel, prop) => {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
};
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test('a block\'s clock time is minutes and seconds', () => {
  assert.equal(clockWords(1_690_000), '28:10');
  assert.equal(clockWords(1_800_000), '30:00');
  assert.equal(clockWords(605_000), '10:05');
  assert.equal(clockWords(59_999), '0:59');
  assert.equal(clockWords(0), '0:00');
});

test('a length of time is hours and whole minutes, and never "0 min"', () => {
  assert.equal(spanWords(0), 'none');
  assert.equal(spanWords(20_000), 'under 1 min');
  assert.equal(spanWords(59_999), 'under 1 min');
  assert.equal(spanWords(60_000), '1 min');
  assert.equal(spanWords(360_000), '6 min');
  assert.equal(spanWords(3_600_000), '1 h');
  assert.equal(spanWords(9_730_000), '2 h 42 min');
  assert.equal(spanWords(461 * 60_000), '7 h 41 min');
  assert.equal(spanWords(28_800_000), '8 h');
});

test('block numbers are said as a person would say them', () => {
  assert.equal(blockNumbers(range(6, 14)), '6 to 14');
  assert.equal(blockNumbers([3]), '3');
  assert.equal(blockNumbers([3, ...range(6, 14)]), '3 and 6 to 14');
  assert.equal(blockNumbers([2, 3, 5, ...range(7, 14)]), '2, 3, 5 and 7 to 14');
  assert.equal(blockNumbers([1, 3, 5]), '1, 3 and 5');
  assert.equal(blockNumbers([14]), '14');
});

// Rule 6: a block that was never opened is named in the table where it falls
// in the day, and a run of them is one row.
test('the block table follows the day: closed blocks, runs never opened, and the block a day was ended in', () => {
  const line = (index) => ({ index, correct: 12, given: 20, blank: 1, usedMs: 1_800_000, allowedMs: 1_800_000, breakAfterMs: null });
  const shape = (rows) => rows.map((row) => (row.kind === 'block' ? row.line.index : row.kind === 'not-opened' ? row.numbers : `open ${row.index}`));

  // A day left after block 5.
  assert.deepEqual(
    shape(tableRows({ blocks: range(1, 5).map(line), notOpened: range(6, 14), endedDuring: null })),
    [1, 2, 3, 4, 5, range(6, 14)]);
  // Block 3 never opened, in the middle of the day; 6 and 7 never opened either.
  assert.deepEqual(
    shape(tableRows({ blocks: [1, 2, 4, 5, ...range(8, 14)].map(line), notOpened: [3, 6, 7], endedDuring: null })),
    [1, 2, [3], 4, 5, [6, 7], ...range(8, 14)]);
  // A day ended through the API while block 3 was open.
  assert.deepEqual(
    shape(tableRows({ blocks: [1, 2].map(line), notOpened: range(4, 14), endedDuring: 3 })),
    [1, 2, 'open 3', range(4, 14)]);
  // Every block opened: nothing but the fourteen lines.
  assert.deepEqual(
    shape(tableRows({ blocks: range(1, 14).map(line), notOpened: [], endedDuring: null })),
    range(1, 14));
});

test('a count is always the two numbers, with the percent only when there is one', () => {
  assert.equal(tallyWords({ correct: 14, given: 22, percent: 64 }), '14 of 22 (64%)');
  assert.equal(tallyWords({ correct: 2, given: 3, percent: null }), '2 of 3');
});

// A reader west of UTC who began a day in their evening began it on their
// date, not the server's.
test('a date and a clock time are the reader\'s own', () => {
  assert.equal(formatInstant('2026-11-28T03:30:00.000Z', 'date', 'America/Los_Angeles'), 'November 27, 2026');
  assert.equal(formatInstant('2026-11-28T03:30:00.000Z', 'date', 'UTC'), 'November 28, 2026');
  assert.equal(formatInstant('2026-11-28T02:40:00.000Z', 'time', 'America/New_York'), '9:40 PM');
  assert.equal(formatInstant('2026-11-28T02:40:00.000Z', 'time', 'UTC'), '2:40 AM');
});

// The server cannot know the reader's zone, so the HTML it sends says UTC,
// and says that it is UTC: a date, too, is another day for a reader far enough
// from Greenwich, and it stays on the page if the page never comes alive.
test('what the server says before the page is live is in UTC, and says so for a date as for a time', () => {
  assert.equal(instantInUtc('2026-11-28T03:30:00.000Z', 'date'), 'November 28, 2026 UTC');
  assert.equal(instantInUtc('2026-11-28T02:40:00.000Z', 'time'), '2:40 AM UTC');
});

test('the names of systems and tasks are the ones the exam screen and the database use, in the outline\'s order', () => {
  const spec = fromWindow('data/step1-spec.js', 'STEP1_SPEC');
  const labelsOf = (table) => Object.fromEntries(Object.entries(table).map(([key, value]) => [key, value.label]));
  assert.deepEqual(LABELS.systems, labelsOf(spec.systems));
  assert.deepEqual(LABELS.competencies, labelsOf(spec.competencies));
  assert.deepEqual(ORDER.systems, Object.keys(spec.systems));
  assert.deepEqual(ORDER.competencies, Object.keys(spec.competencies));
  assert.equal(LABELS.systems.cardiovascular, 'Cardiovascular System');
  assert.equal(LABELS.competencies['patient-care-diagnosis'], 'Patient Care: Diagnosis');
});

test('every discipline a question carries has a name, and no note is taken for a discipline', () => {
  const bank = fromWindow('data/questions.js', 'STEP1_QUESTIONS');
  const carried = new Set(bank.flatMap((q) => q.disciplines ?? []));
  assert.ok(carried.size > 0);
  for (const key of carried) assert.equal(typeof LABELS.disciplines[key], 'string', key);
  assert.deepEqual(ORDER.disciplines, Object.keys(LABELS.disciplines));
  assert.equal(ORDER.disciplines.some((key) => key.startsWith('_')), false);
  assert.equal(LABELS.disciplines['gross-anatomy-embryology'], 'Gross Anatomy & Embryology');
});
