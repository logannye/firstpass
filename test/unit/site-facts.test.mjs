// The landing page states numbers about the bank and about Step 1. They live
// in lib/site/bank-facts.json so the page never has to read the answer-bearing
// bank; this file is what keeps that copy true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}
const BANK = loadWindowFile('data/questions.js', 'STEP1_QUESTIONS');
const SPEC = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');
const FACTS = JSON.parse(readFileSync(join(root, 'lib/site/bank-facts.json'), 'utf8'));

test('the site states the bank size the bank has', () => {
  assert.equal(FACTS.total, BANK.length);
});

test('the site lists every system once, with the bank\'s count and the published range', () => {
  assert.deepEqual(FACTS.systems.map((s) => s.key), Object.keys(SPEC.systems));
  for (const s of FACTS.systems) {
    const count = BANK.filter((q) => q.system === s.key).length;
    assert.equal(s.count, count, `${s.key}: site says ${s.count}, bank has ${count}`);
    assert.equal(s.min, SPEC.systems[s.key].min, `${s.key}: published minimum`);
    assert.equal(s.max, SPEC.systems[s.key].max, `${s.key}: published maximum`);
  }
  assert.equal(FACTS.systems.reduce((n, s) => n + s.count, 0), FACTS.total);
});

test('the chart can be drawn honestly: every bank share sits inside its published range', () => {
  for (const s of FACTS.systems) {
    const share = (s.count / FACTS.total) * 100;
    assert.ok(share >= s.min && share <= s.max, `${s.key}: ${share.toFixed(1)}% is outside ${s.min}-${s.max}%`);
  }
});

// Every .tsx under app/ and components/ that a visitor can see.
function sources(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx$/.test(e.name) ? [join(dir, e.name)] : []);
}
const PAGES = [...sources('app'), ...sources('components')];

test('no page says the product is unfinished or closed', () => {
  for (const file of PAGES) {
    const src = readFileSync(join(root, file), 'utf8');
    assert.doesNotMatch(src, /invite-only|in development|\bbeta\b|coming soon|under construction/i, file);
  }
});

test('the sample question on the landing page is not a bank item', () => {
  const src = readFileSync(join(root, 'components/site/ExamPreview.tsx'), 'utf8');
  const stem = src.slice(src.indexOf('<p className="xp-stem">'), src.indexOf('</p>', src.indexOf('<p className="xp-stem">')));
  const opener = stem.replace(/<[^>]+>|\{' '\}/g, ' ').replace(/\s+/g, ' ').trim().split('. ')[0];
  assert.ok(opener.length > 40, 'could not read the sample stem');
  for (const q of BANK) assert.ok(!q.stem.includes(opener), `${q.id} opens the same way as the public sample`);
});
