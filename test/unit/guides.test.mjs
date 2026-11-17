// The two pages written to be found in a search: what the Step 1 screen looks
// like (/step-1-exam-screen) and how the test day runs (/step-1-test-day).
// docs/POSITIONING.md, "Search", says why they exist. These tests hold what
// has to stay true of them: the text a search result shows fits, each page is
// in the sitemap and ends at the sample block and at account creation, the
// copy keeps to the positioning's limits, and the example day adds up to the
// exam day firstpass runs. test/web/site.test.mjs reads the built pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as signedInCopy from '../../lib/site/signed-in-copy.ts';
import { viewerStandIn } from './viewer-stand-in.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const { GUIDES, USMLE_STEP1_MATERIALS, USMLE_STEP1_FORMAT, USMLE_2026_CHANGE, NBME_SELF_ASSESSMENTS, guideMetadata, longDate } = await import('../../lib/site/guides.ts');
const { guideClosing } = await import('../../lib/site/pricing-copy.ts');
const { sitemapEntries } = await import('../../lib/site/sitemap.ts');
const structured = await import('../../lib/site/structured-data.ts');
const { DAY_PLAN, BLOCK_MINUTES, dayRows } = await import('../../lib/site/day-plan.ts');
const { INDEXED_PATHS, indexedPaths } = await import('../../lib/site/url.ts');
const INDEXED_PATHS_OFF = indexedPaths(false);
const { POLICY } = createRequire(import.meta.url)('../../lib/exam/session-core.js');

const pageFile = (guide) => `app${guide.path}/page.tsx`;
// What a reader can see: comments are not copy.
const copy = (rel) => read(rel)
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/^\s*\/\/.*$/gm, '');
const COPY_FILES = [
  ...Object.values(GUIDES).map(pageFile),
  'components/site/Guide.tsx', 'lib/site/guides.ts', 'lib/site/day-plan.ts',
];
// The files held to the positioning's words. /about is not a guide, but it is
// read the same way: by someone who has never heard of firstpass.
const WORD_FILES = [
  ...COPY_FILES.filter((f) => f !== 'lib/site/guides.ts'),
  'app/about/page.tsx', 'lib/site/about.ts', 'lib/site/llms.ts',
];

test('each guide has a plain address, a title and a description that fit a results page', () => {
  for (const [key, guide] of Object.entries(GUIDES)) {
    assert.match(guide.path, /^\/[a-z0-9-]+$/, `${key}: ${guide.path}`);
    // The layout appends " | firstpass" to every page's title.
    const shown = `${guide.title} | firstpass`;
    assert.ok(shown.length <= 60, `${key}: the title is ${shown.length} characters as shown`);
    assert.ok(guide.description.length <= 160, `${key}: the description is ${guide.description.length} characters`);
    assert.ok(guide.description.length >= 110, `${key}: the description leaves most of its line unused`);
    assert.match(guide.title, /Step 1/, `${key}: the title does not name the exam`);
    assert.match(guide.description, /USMLE Step 1/, `${key}: the description does not name the exam`);
  }
});

test('each guide is a page, names itself as canonical, and is in the sitemap', () => {
  for (const [key, guide] of Object.entries(GUIDES)) {
    assert.ok(existsSync(join(root, pageFile(guide))), `${pageFile(guide)} does not exist`);
    assert.match(read(pageFile(guide)), new RegExp(`^export const generateMetadata = guideMetadata\\(GUIDES\\.${key}\\);$`, 'm'),
      `${pageFile(guide)} does not take its title, description and canonical address from GUIDES.${key}`);
    assert.ok(INDEXED_PATHS.includes(guide.path), `${guide.path} is not in the sitemap`);
  }
  // The canonical address itself is held in the next test, by what the
  // page's metadata returns.
});

// A page that sets `openGraph` replaces the layout's whole object, and the
// picture of the site's card goes with it unless it is carried over. The first
// version of these pages lost it. test/web/site.test.mjs checks the built
// pages; this is the same rule where every pull request runs it.
test('a shared link to a guide says what the guide is, and keeps the site’s picture', async () => {
  const card = { url: new URL('https://firstpass.test/opengraph-image.png'), width: 1200, height: 630, alt: 'the card' };
  const small = { url: new URL('https://firstpass.test/twitter-image.png'), width: 1200, height: 630, alt: 'the card' };
  const layout = Promise.resolve({
    openGraph: { title: { absolute: 'the landing page' }, siteName: 'firstpass', images: [card] },
    twitter: { card: 'summary_large_image', title: { absolute: 'the landing page' }, images: [small] },
  });
  for (const guide of Object.values(GUIDES)) {
    const meta = await guideMetadata(guide)({}, layout);
    assert.equal(meta.title, guide.title);
    assert.equal(meta.description, guide.description);
    assert.deepEqual(meta.alternates, { canonical: guide.path });
    assert.deepEqual(meta.openGraph, {
      title: guide.title, description: guide.description, url: guide.path,
      siteName: 'firstpass', type: 'article', modifiedTime: guide.checked, images: [card],
    });
    assert.deepEqual(meta.twitter, {
      card: 'summary_large_image', title: guide.title, description: guide.description, images: [small],
    });
  }
});

// /sample and /exam are served by route handlers. A router link to either
// starts a prefetch that never finishes, so the link has to be a plain one.
test('every guide ends at the sample block and at account creation, under the disclaimer', () => {
  const frame = read('components/site/Guide.tsx');
  const closing = frame.slice(frame.lastIndexOf('<section'));
  assert.match(closing, /<a\s+href="\/sample"/, 'the closing section has no plain link to the sample block');
  assert.match(closing, /<Link href="\/signup"[^>]*>\s*Create account\s*<\/Link>/, 'the closing section has no Create account link');
  assert.ok(closing.indexOf('"/sample"') < closing.indexOf('"/signup"'));
  assert.match(frame, /<SiteFooter \/>/, 'the frame lost the footer, which carries the disclaimer');
  for (const file of COPY_FILES.filter((f) => f.endsWith('.tsx'))) {
    assert.doesNotMatch(read(file), /<Link[^>]*href=["'{`]+\/(sample|exam)\b/, `${file} links to the exam shell through the router`);
  }
  for (const guide of Object.values(GUIDES)) {
    assert.match(read(pageFile(guide)), /<GuidePage\b/, `${pageFile(guide)} does not use the shared frame`);
  }
});

test('the landing page and the footer link to both guides', () => {
  for (const file of ['app/page.tsx', 'components/site/SiteChrome.tsx']) {
    for (const key of Object.keys(GUIDES)) {
      assert.ok(read(file).includes(`GUIDES.${key}.path`), `${file} does not link to GUIDES.${key}`);
    }
  }
});

// docs/POSITIONING.md, "Where the claim stops" and "Words". A guide is read by
// someone who has never heard of firstpass, with no one beside it to explain.
test('the guides keep to the limits of the positioning', () => {
  const banned = [
    [/\bofficial(ly)?\b|\bauthori[sz]ed\b|\bendorsed by\b/i, 'a tie to the exam’s owners'],
    [/\breal (exam )?questions\b|\bactual (exam )?questions\b|\bidentical\b|\brecalls?\b/i, 'the exam’s own questions'],
    [/\bguarantee|\bpass rates?\b|\bhigher score\b|\bscore (boost|increase)\b|\bimprove your score\b|\bpredicted score\b/i, 'a result'],
    // `sr-only` and `leading-snug` are class names, not claims.
    [/#1\b|(?<![-\w])(best|only|leading)(?![-\w])|\bmost (accurate|realistic)\b/i, 'a rank among other products'],
    [/\bsimulat\w*|\breplicas?\b|\bclones?\b|\bmock\b|\bquiz(zes)?\b/i, 'a word firstpass does not use for itself'],
    [/\bthousands?\b|\bhundreds?\b|\bstudents (use|trust|love)\b|\btestimonial/i, 'a count or praise'],
    [/\buworld\b|\bamboss\b|\bkaplan\b|\btruelearn\b|\busmle-?rx\b|\bboards and beyond\b|\bpathoma\b|\bsketchy\b|\banki\b/i, 'another product by name'],
    [/!(?![=\w(.[-])/, 'an exclamation mark'],
  ];
  for (const file of WORD_FILES) {
    // One sentence, on one page, says what other people call a full
    // rehearsal. It is set aside here and held to its place below.
    const text = copy(file).replace(CALLED_ELSEWHERE, ' ');
    for (const [pattern, what] of banned) {
      assert.doesNotMatch(text, pattern, `${file} has ${what}`);
    }
  }
  // lib/site/guides.ts is read by what it says, not by its source: a
  // description is where the words people search with belong
  // (docs/POSITIONING.md, "Words"), so a description may say "simulation".
  // Nothing else in a guide's entry may, and no entry may say the rest.
  const SEARCH_WORD = /\bsimulation\b/g;
  for (const [key, guide] of Object.entries(GUIDES)) {
    for (const field of ['title', 'description', 'link', 'short']) {
      const text = field === 'description' ? guide[field].replace(SEARCH_WORD, ' ') : guide[field];
      for (const [pattern, what] of banned) {
        assert.doesNotMatch(text, pattern, `GUIDES.${key}.${field} has ${what}`);
      }
      // The pages may say "the real day" of the exam. A line in a search
      // result has no room to say which is meant, so it does not say "real".
      assert.doesNotMatch(text, /\b(real|authentic)\b/i, `GUIDES.${key}.${field} has a word from the "Not" column`);
    }
  }
});

// What other people call a full rehearsal, said once so that someone who
// searched with those words knows they are in the right place. firstpass
// still calls it a rehearsal everywhere else.
const CALLED_ELSEWHERE = 'You may have seen it called a full-length practice exam or a test-day simulation.';
test('one sentence, on the rehearsal guide, says what others call a full rehearsal', () => {
  for (const file of WORD_FILES) {
    const count = copy(file).split(CALLED_ELSEWHERE).length - 1;
    assert.equal(count, file === pageFile(GUIDES.fullRehearsal) ? 1 : 0, `${file} says it ${count} times`);
  }
  for (const [key, guide] of Object.entries(GUIDES)) {
    const says = /simulation/.test(guide.description);
    assert.equal(says, key === 'fullRehearsal', `GUIDES.${key}.description ${says ? 'says' : 'does not say'} "simulation"`);
  }
});

// "Practice exam" is the other search word. It is in the rehearsal guide's
// address, title and description, which are what a search result, a shared
// link, the page's structured data and /llms.txt print, and in the one
// sentence above. docs/POSITIONING.md, "Words", says so in the same terms.
test('"practice exam" is said where a search result is built, in the one sentence, and nowhere else', () => {
  for (const file of WORD_FILES) {
    assert.doesNotMatch(copy(file).replace(CALLED_ELSEWHERE, ' '), /practice exams?/i, `${file} says "practice exam" in its own words`);
  }
  for (const [key, guide] of Object.entries(GUIDES)) {
    const rehearsal = key === 'fullRehearsal';
    assert.equal(/practice-exam/.test(guide.path), rehearsal, `GUIDES.${key}.path`);
    for (const field of ['title', 'description', 'link', 'short']) {
      const says = /practice exam/i.test(guide[field]);
      assert.equal(says, rehearsal && (field === 'title' || field === 'description'), `GUIDES.${key}.${field} ${says ? 'says' : 'does not say'} "practice exam"`);
    }
  }
  const words = read('docs/POSITIONING.md').replace(/\s+/g, ' ');
  assert.match(words, /`\/step-1-practice-exam` carries them in its address, its title and its description/);
  assert.match(words, /One sentence on that page says them to a reader/);
});

test('the guides send the reader to the exam’s own practice materials too', () => {
  assert.match(USMLE_STEP1_MATERIALS, /^https:\/\/www\.usmle\.org\//);
  for (const guide of Object.values(GUIDES)) {
    assert.ok(read(pageFile(guide)).includes('{USMLE_STEP1_MATERIALS}'), `${pageFile(guide)} does not link to them`);
  }
});

// The example on /step-1-test-day is arithmetic on the exam day's own numbers.
// If the format changes, this is the failure that says the page is out of date.
test('the example day is the exam day: every block, all of the break time, eight hours', () => {
  const minute = 60 * 1000;
  assert.equal(BLOCK_MINUTES * minute, POLICY.blockDurationMs);
  const sum = (kind) => DAY_PLAN.filter((s) => s.kind === kind).reduce((n, s) => n + (s.kind === 'blocks' ? s.count : s.minutes), 0);
  assert.equal(sum('blocks'), POLICY.blockCount);
  assert.equal(sum('break') * minute, POLICY.baseBreakDurationMs);
  assert.equal(sum('tutorial') * minute, POLICY.tutorialDurationMs);
  assert.equal(DAY_PLAN[0].kind, 'tutorial', 'the day starts with the tutorial');
  assert.equal(DAY_PLAN.at(-1).kind, 'blocks', 'a break after the last block would be break time nobody can spend');
  for (let i = 1; i < DAY_PLAN.length; i++) {
    assert.notEqual(DAY_PLAN[i].kind, DAY_PLAN[i - 1].kind, `steps ${i} and ${i + 1} are the same kind and should be one step`);
  }

  const rows = dayRows();
  assert.equal(rows.length, DAY_PLAN.length + 1);
  assert.deepEqual(rows[0], { kind: 'tutorial', start: '0:00', what: 'Tutorial, optional', length: '5 minutes', minutes: 5 });
  assert.deepEqual(rows[1], { kind: 'blocks', start: '0:05', what: 'Blocks 1 and 2', length: '1 hour', minutes: 60 });
  assert.equal(rows.reduce((n, r) => n + r.minutes, 0) * minute, POLICY.dayDurationMs);
  assert.deepEqual(rows.at(-2), { kind: 'blocks', start: '7:30', what: `Block ${POLICY.blockCount}`, length: '30 minutes', minutes: 30 });
  assert.deepEqual(rows.at(-1), { kind: 'end', start: '8:00', what: 'The day ends', length: '', minutes: 0 });
  assert.equal(new Set(rows.map((r) => r.start)).size, rows.length, 'two steps start at the same time');
});

test('the page about the test day says the format the exam day runs', () => {
  const page = copy(pageFile(GUIDES.testDay));
  const minutes = (ms) => ms / 60000;
  assert.match(page, new RegExp(`\\['Blocks', '${POLICY.blockCount}'\\]`));
  assert.match(page, new RegExp(`\\['Length of a block', '${minutes(POLICY.blockDurationMs)} minutes'\\]`));
  assert.match(page, new RegExp(`'Up to ${POLICY.blockSize}\\.`));
  assert.match(page, new RegExp(`'At least ${minutes(POLICY.baseBreakDurationMs)} minutes`));
  assert.match(page, new RegExp(`\\['Tutorial', '${minutes(POLICY.tutorialDurationMs)} minutes, optional'\\]`));
  assert.match(page, new RegExp(`\\['Length of the day', '${minutes(POLICY.dayDurationMs) / 60} hours'\\]`));
  // The exam's rule is "up to": a block on the day may hold fewer.
  assert.match(page, /perBlock="up to 20 questions"/);
});

// A guide says things about the exam, and the exam changes: it changed its
// blocks on 2026-05-14. So each guide records the day its statements were last
// read against what the USMLE publishes, and says so where a reader, a search
// engine and an assistant each look: on the page, in the page's structured
// data and card, and in the sitemap.
test('a date is written out in full, and a date that is not one is refused', () => {
  assert.equal(longDate('2026-11-12'), 'November 12, 2026');
  assert.equal(longDate('2026-05-04'), 'May 4, 2026');
  assert.equal(longDate('2028-02-29'), 'February 29, 2028');
  for (const bad of ['2026-02-30', '11/12/2026', '', '2026-11-12T00:00:00Z', '2026-13-01']) {
    assert.throws(() => longDate(bad), /Not a calendar date/, JSON.stringify(bad));
  }
});

test('each guide records the day its statements were last checked, and it is not in the future', () => {
  const today = new Date().toISOString().slice(0, 10);
  for (const [key, guide] of Object.entries(GUIDES)) {
    assert.doesNotThrow(() => longDate(guide.checked), `${key}: ${guide.checked}`);
    assert.ok(guide.checked <= today, `${key} was checked on ${guide.checked}, which has not come yet`);
    assert.ok(guide.checked >= '2026-11-12', `${key}: no guide existed before 2026-11-12`);
  }
  // The day the first two were written and sourced (commit 6ea04bd).
  assert.equal(GUIDES.examScreen.checked, '2026-11-12');
  assert.equal(GUIDES.testDay.checked, '2026-11-12');
});

test('the sitemap gives a guide the day it was checked, and gives no other page a date', () => {
  for (const live of [false, true]) {
    const entries = sitemapEntries(live, 'https://firstpass.test');
    assert.deepEqual(entries.map((e) => e.url.replace('https://firstpass.test', '') || '/'), [...(live ? [...INDEXED_PATHS_OFF, '/pricing'] : INDEXED_PATHS_OFF)]);
    assert.deepEqual(entries[0], { url: 'https://firstpass.test', priority: 1 });
    const dated = Object.fromEntries(entries.filter((e) => 'lastModified' in e).map((e) => [e.url, e.lastModified]));
    assert.deepEqual(dated, Object.fromEntries(Object.values(GUIDES).map((g) => [`https://firstpass.test${g.path}`, g.checked])));
  }
});

test('the frame says when the page was checked, to a reader and to a machine', () => {
  const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
  const JsonLd = ({ data }) => jsx.jsx('script', { type: 'application/ld+json', dangerouslySetInnerHTML: { __html: structured.jsonLdText(data) } });
  const { GuidePage } = loadTypeScript(new URL('../../components/site/Guide.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    './SiteChrome': { SiteFooter: () => jsx.jsx('footer', {}), SignedInLinks: () => null, buttonPrimary: '', buttonQuiet: '' },
    './Viewer': viewerStandIn(),
    './Wordmark': { Wordmark: () => jsx.jsx('span', { children: 'firstpass' }) },
    './JsonLd': { JsonLd },
    '@/lib/site/guides': { longDate, GUIDES },
    '@/lib/site/signed-in-copy': signedInCopy,
    '@/lib/site/structured-data': structured,
    '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
  });
  const guide = { ...GUIDES.testDay, checked: '2026-05-04' };
  const html = renderToStaticMarkup(jsx.jsx(GuidePage, {
    guide, title: 'A title', lede: 'A lede.', sections: [{ id: 'one', title: 'One', body: 'Body.' }],
    close: { title: 'Close', text: 'Text.' },
  }));
  assert.match(html, /Checked against what the USMLE publishes on <time dateTime="2026-05-04">May 4, 2026<\/time>\./);
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(block), structured.guideGraph(guide, 'https://firstpass.test'));
  for (const g of Object.values(GUIDES)) {
    const key = Object.keys(GUIDES).find((k) => GUIDES[k] === g);
    assert.match(read(pageFile(g)), new RegExp(`<GuidePage\\s+guide=\\{GUIDES\\.${key}\\}`), `${pageFile(g)} does not hand the frame its guide`);
  }
});

// /step-1-2026-changes. On 2026-05-14 the exam went from seven hour-long
// blocks to fourteen half-hour ones. The page's "now" column is the day
// firstpass runs; its "before" column is what the USMLE's Step 1 page says of
// exams before that date (read 2026-11-16). A number changed in one place and
// not the other fails here.
test('the page about the 2026 changes states both formats, and the current one is the day firstpass runs', () => {
  const guide = GUIDES.changes2026;
  assert.equal(guide.path, '/step-1-2026-changes');
  assert.equal(guide.checked, '2026-11-16');
  const page = copy(pageFile(guide));
  const minutes = (ms) => ms / 60000;
  for (const row of [
    ['Blocks', '7', String(POLICY.blockCount)],
    ['Length of a block', '60 minutes', `${minutes(POLICY.blockDurationMs)} minutes`],
    ['Questions in a block', 'Up to 40', `Up to ${POLICY.blockSize}`],
    ['Break time', 'At least 45 minutes', `At least ${minutes(POLICY.baseBreakDurationMs)} minutes`],
    ['Tutorial', '15 minutes, optional', `${minutes(POLICY.tutorialDurationMs)} minutes, optional`],
    ['Questions in the day', 'At most 280', `At most ${POLICY.blockCount * POLICY.blockSize}`],
    ['Length of the day', '8 hours', `${minutes(POLICY.dayDurationMs) / 60} hours`],
  ]) {
    assert.ok(page.includes(`['${row[0]}', '${row[1]}', '${row[2]}']`), `the table has no row ${row.join(' | ')}`);
  }
  assert.match(page, /on or after May 14, 2026/);
  // Thirteen gaps between fourteen blocks, six between seven.
  assert.match(page, /thirteen gaps between fourteen blocks/);
  assert.equal(POLICY.blockCount - 1, 13);
  // The reader is sent to where the USMLE says it.
  assert.equal(USMLE_STEP1_FORMAT, 'https://www.usmle.org/step-exams/step-1');
  assert.equal(USMLE_2026_CHANGE, 'https://www.usmle.org/test-delivery-software-updates-place-step-1');
  for (const name of ['USMLE_STEP1_FORMAT', 'USMLE_2026_CHANGE']) {
    assert.ok(page.includes(`href={${name}}`), `the page does not link to ${name}`);
  }
  for (const other of ['examScreen', 'testDay']) {
    assert.ok(page.includes(`GUIDES.${other}.path`), `the page does not link to GUIDES.${other}`);
  }
});

// Every guide closes on the same three sentences, which follow the billing
// switches. One place, so a paused offer is paused on every guide at once.
test('the guides\u2019 closing words follow the billing switches and come from one place', () => {
  assert.match(guideClosing(true, true), /choose full access for the whole day\.$/);
  assert.match(guideClosing(true, false), /New purchases of full access are paused\.$/);
  assert.doesNotMatch(guideClosing(false, false), /full access|paused/);
  for (const text of [guideClosing(true, true), guideClosing(true, false), guideClosing(false, false)]) {
    assert.match(text, /^Start with the sample block: five questions, no account\./);
  }
  for (const key of ['testDay', 'changes2026']) {
    const src = read(pageFile(GUIDES[key]));
    assert.match(src, /guideClosing\(billingLive\(\), billingOffersLive\(\)\)/, `${pageFile(GUIDES[key])} types its own closing words`);
    assert.doesNotMatch(src, /Start with the sample block/);
  }
});

// /step-1-practice-exam: how to take the whole day once before it counts.
// It is the page for the searches the other guides do not answer ("Step 1
// practice exam", "test day simulation", "free practice block"), so its
// description carries those words. What it says of the day is the day
// firstpass runs, and it sends the reader to every other kind of practice.
test('the rehearsal guide states the day firstpass runs, and names what each kind of practice is for', () => {
  const guide = GUIDES.fullRehearsal;
  assert.equal(guide.path, '/step-1-practice-exam');
  assert.equal(guide.checked, '2026-11-16');
  assert.match(guide.title, /^Step 1 practice exam/);
  assert.match(guide.description, /full-length USMLE Step 1 practice exam/);
  const page = copy(pageFile(guide));
  const minutes = (ms) => ms / 60000;
  assert.ok(page.includes(`${POLICY.blockCount} blocks of ${minutes(POLICY.blockDurationMs)} minutes, with up to ${POLICY.blockSize} questions in each.`));
  assert.ok(page.includes(`One pool of at least ${minutes(POLICY.baseBreakDurationMs)} minutes, spent between blocks.`));
  assert.ok(page.includes(`${minutes(POLICY.tutorialDurationMs)} minutes at the start, optional.`));
  assert.ok(page.includes(`${minutes(POLICY.dayDurationMs) / 60} hours from the first screen to the last.`));
  // Its paragraph about firstpass says what the landing page says of the day.
  const flat = page.replace(/\s+/g, ' ');
  assert.match(flat, /eight hours on the clock, and a last screen with no score on it\. When the day is over, your dashboard has its report/);
  assert.match(flat, /No question repeats within the day/);
  assert.doesNotMatch(flat, /No question repeats(?! within the day)/);
  // Each kind of practice, and where the exam's own is found.
  for (const kind of ['tutorial and sample questions', 'A practice session at a test center', 'self-assessment', 'A question bank', "'firstpass'"]) {
    assert.ok(page.includes(kind), `the page does not name ${kind}`);
  }
  assert.equal(NBME_SELF_ASSESSMENTS, 'https://www.nbme.org/examinees/self-assessments');
  assert.ok(page.includes('href={NBME_SELF_ASSESSMENTS}'));
  for (const other of ['examScreen', 'testDay', 'changes2026']) {
    assert.ok(page.includes(`GUIDES.${other}.path`), `the page does not link to GUIDES.${other}`);
  }
  assert.match(read(pageFile(guide)), /guideClosing\(billingLive\(\), billingOffersLive\(\)\)/);
  // The steps are suggestions, and the page says so before giving them.
  assert.match(flat, /These are suggestions, not rules of the exam\./);
  // And the guide that says what changed sends its reader here.
  assert.ok(copy(pageFile(GUIDES.changes2026)).includes('GUIDES.fullRehearsal.path'));
});

// The frame's styles start from a reset that takes the numbers and the
// indent off every list (app/globals.css). The rehearsal guide's steps are a
// numbered list, so the frame has to give a numbered list its numbers back,
// as it does the bullets of a plain one.
test('a numbered list in a guide is drawn with its numbers', () => {
  assert.match(read(pageFile(GUIDES.fullRehearsal)), /<ol>/, 'the rehearsal guide no longer has numbered steps');
  const css = read('app/globals.css');
  assert.match(css, /\.legal ol \{[^}]*list-style: decimal;[^}]*padding-left:/);
  assert.match(css, /\.legal p, \.legal ul, \.legal ol \{ margin-top: 1rem; max-width: 54ch; \}/);
});
