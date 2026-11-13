// What the exam-day report counts on from outside itself.
//
// The report shows old answers. An answer is stored as a letter and compared
// with today's key, so the report is right only while a live question's right
// answer stays the same option at the same letter (README.md, "Editing a
// question that is live"). And the privacy policy promises to name a new use of
// stored answers before it takes effect.
//
// Both were merged before the report: the rule in pull request #48, the
// policy's line in #47. Each has tests of its own. The tests here fail if the
// report is ever on a branch, or left on one, without them: a revert of either
// would otherwise take its own tests away with it and leave the suite green.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const REPORT_PAGE = 'app/dashboard/exam-days/[id]/page.tsx';
const RECORD = 'data/right-answers.json';
const TOOL = 'tools/right-answers.mjs';
const GATE = 'test/unit/right-answers.test.mjs';

test('the report page is where these tests expect it', () => {
  assert.ok(existsSync(join(root, REPORT_PAGE)), `${REPORT_PAGE} is gone; if the report moved, move this name with it`);
});

test('the record of right answers, its check and the tests that hold the bank to it are here', () => {
  for (const file of [RECORD, TOOL, GATE]) {
    assert.ok(existsSync(join(root, file)), `${file} is missing, and the report scores old answers against today's key`);
  }
  const gate = read(GATE);
  for (const name of [
    'the bank agrees with the record of right answers',
    'every recording is held by one of the digests in this file',
  ]) {
    assert.ok(gate.includes(`test('${name}'`), `${GATE} no longer has the test "${name}"`);
  }
  // The unit tier runs every file in this folder, so the gate runs wherever
  // this file does.
  assert.match(read('package.json'), /"test:unit": "[^"]*--test test\/unit\/\*\.test\.mjs"/);
});

test('every question in the bank has a recorded right answer', async () => {
  assert.ok(existsSync(join(root, TOOL)), `${TOOL} is missing`);
  const { loadBank, loadRecord } = await import(pathToFileURL(join(root, TOOL)).href);
  const recorded = new Set(Object.keys(loadRecord().first));
  const bank = loadBank();
  assert.ok(bank.length > 0, 'the bank read as empty');
  assert.deepEqual(bank.map((q) => q.id).filter((id) => !recorded.has(id)), []);
});

test('the privacy policy names the report among the uses of stored answers', () => {
  const policy = read('app/privacy/page.tsx').replace(/\s+/g, ' ');
  assert.match(policy, /show you a report of an exam day when it is over/,
    'the report puts stored answers to a use the privacy page does not name');
});

// The dashboard's figures are a second use of stored answers: counted across
// blocks and days, over time and by subject. Its line in the policy is its own
// pull request (#51), to be merged before the dashboard is.
test('the privacy policy names the dashboard\'s figures among the uses of stored answers', () => {
  assert.ok(existsSync(join(root, 'app/dashboard/Progress.tsx')), 'this test is about the dashboard\'s figures');
  const policy = read('app/privacy/page.tsx').replace(/\s+/g, ' ');
  assert.match(policy, /show you how you are doing across your blocks and exam days/,
    'the dashboard puts stored answers to a use the privacy page does not name');
});
