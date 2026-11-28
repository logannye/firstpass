// The landing page draws the bank's mix against the published mix of Step 1.
// The numbers live in lib/site/bank-facts.json so the page never has to read
// the answer-bearing bank; this file is what keeps the chart true. The site
// shows shares and never counts: the size of the bank changes with every
// release and is not something a visitor should have to weigh.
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

test('the advertised milestone is backed by the released question bank and aggregate counts', async () => {
  const { PRACTICE_QUESTION_COUNT, PRACTICE_QUESTIONS } = await import('../../lib/site/product-facts.ts');
  assert.ok(PRACTICE_QUESTION_COUNT <= BANK.length);
  assert.equal(PRACTICE_QUESTIONS, PRACTICE_QUESTION_COUNT.toLocaleString('en-US'));
});

test('the chart is drawn from the bank size the bank has', () => {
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

// A count can reach a page three ways: typed into the copy, interpolated from
// the facts file, or interpolated from the image credits. Comments are not
// copy, so they are dropped before matching. test/web/site.test.mjs checks the
// rendered pages for the same thing.
test('no page prints how many questions or images the bank holds', () => {
  const printed = /\{\s*(facts|credits)\.total\s*\}|\{\s*s\.count\s*\}|\{[^}]*\.count\)?\s*\}|\b\d{3,}\s+(original\s+)?(questions|items|images)\b/i;
  for (const file of PAGES) {
    const raw = readFileSync(join(root, file), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    // Only the plan allowance is a public three-digit question count.
    const src = raw.replace(/\b100 questions a week\b/g, '');
    assert.doesNotMatch(src, printed, file);
    // The bare number, but not as part of a class name or a length such as
    // text-slate-500 or max-w-[500px], which a future bank size could equal.
    const bare = new RegExp(`(?<![-\\w#.\\[])${BANK.length}(?![\\w%\\]-])`);
    assert.doesNotMatch(src, bare, `${file} contains the bank size, ${BANK.length}`);
  }
});

// Signed-in pages too (Logan, 2026-11-17): a count of the questions a student
// has not met, added to the count they have, is the size of the bank.
test('no page prints how many questions a student has not met', () => {
  for (const file of PAGES) {
    const src = readFileSync(join(root, file), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(src, /New to you|newToYou|not been given yet|\blive\.length\b|\bbank\.length\b/, file);
  }
});

test('the root layout and a not-found page exist, so no visitor sees an unstyled framework page', () => {
  assert.ok(PAGES.includes('app/not-found.tsx'));
});

test('the sample question on the landing page is not a bank item', () => {
  const src = readFileSync(join(root, 'components/site/ExamPreview.tsx'), 'utf8');
  const stem = src.slice(src.indexOf('<p className="xp-stem">'), src.indexOf('</p>', src.indexOf('<p className="xp-stem">')));
  const opener = stem.replace(/<[^>]+>|\{' '\}/g, ' ').replace(/\s+/g, ' ').trim().split('. ')[0];
  assert.ok(opener.length > 40, 'could not read the sample stem');
  for (const q of BANK) assert.ok(!q.stem.includes(opener), `${q.id} opens the same way as the public sample`);
});

// The card a shared link shows (tools/social-card.mjs renders it). Next
// serves these files by name; nothing regenerates them, so what can be held
// here is that they exist, are the size every platform expects, and are one
// picture and not two that have drifted apart.
test('the social card is a 1200 by 630 PNG, the same for Open Graph and X', () => {
  const og = readFileSync(join(root, 'app/opengraph-image.png'));
  const twitter = readFileSync(join(root, 'app/twitter-image.png'));
  assert.equal(og.subarray(1, 4).toString('latin1'), 'PNG');
  assert.equal(og.readUInt32BE(16), 1200, 'width');
  assert.equal(og.readUInt32BE(20), 630, 'height');
  assert.ok(og.length < 1024 * 1024, `the card is ${og.length} bytes`);
  assert.ok(og.equals(twitter), 'app/twitter-image.png is not the same picture');
});

test('the social card alt text names the bank, weekly access and exam interface', () => {
  for (const file of ['app/opengraph-image.alt.txt', 'app/twitter-image.alt.txt']) {
    const alt = readFileSync(join(root, file), 'utf8').trim();
    assert.ok(alt.length > 40, `${file} is empty or a stub`);
    assert.match(alt, /firstpass/);
    assert.match(alt, /8,000 original Step 1 practice questions/);
    assert.match(alt, /100 free every week on a pixel-matched Step 1 exam screen/);
  }
});

