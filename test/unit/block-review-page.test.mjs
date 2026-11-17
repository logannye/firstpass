// The pages a finished study block is opened on again: the block's own page
// (app/dashboard/blocks/[id]/page.tsx), the list of every block
// (app/dashboard/blocks/page.tsx) and the links to them on the dashboard.
// Each page is run as it is, with stand-ins at its edges: who is signed in,
// the database, and the loader. The review itself is built by the real rules
// (lib/exam/block-review-core.ts), so what is asserted here is what a student
// would read.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as core from '../../lib/exam/block-review-core.ts';
import * as reportCore from '../../lib/exam/report-core.ts';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';

const BLOCK_ID = '00000000-0000-4000-8000-0000000000b1';
const options = (first) => ['A', 'B', 'C', 'D', 'E'].map((label) => ({
  label, text: label === 'A' && first ? first : `Option ${label}`,
}));
const ITEMS = [
  { id: 'q1', answer: 'A', stem: 'Stem of q1', options: options('<script>x</script>'), media: null, explanation: 'Why A' },
  { id: 'q2', answer: 'B', stem: 'Stem of q2\n\nIts second paragraph', options: options(), media: null, explanation: null },
  { id: 'q3', answer: 'C', stem: 'Stem of q3', options: options(),
    media: { src: 'img/q281-rhythm-strip.svg', alt: 'A rhythm strip' }, explanation: 'Why C' },
];
// The block began an hour after recording did, whenever that is set to be.
const RECORDING = Date.parse(ACTIVITY_START);
const BLOCK = {
  item_ids: ['q1', 'q2', 'q3'], size: 3,
  started_at: new Date(RECORDING + 60 * 60 * 1000).toISOString(),
  ended_at: new Date(RECORDING + 75 * 60 * 1000).toISOString(),
};
const RESPONSES = [
  { item_id: 'q1', chosen: 'A', marked: false },
  { item_id: 'q2', chosen: 'D', marked: true },
];
const ACTIVITY = [
  { item_id: 'q1', seconds_open: 90, answers: [[30, 'A']] },
  { item_id: 'q2', seconds_open: 91, answers: [[12, 'B'], [40, 'D']] },
];
const TIMED = core.buildBlockReview({ block: BLOCK, items: ITEMS, responses: RESPONSES, activity: ACTIVITY });
// The same block with nothing recorded for it.
const UNRECORDED = core.buildBlockReview({ block: BLOCK, items: ITEMS, responses: RESPONSES, activity: [] });
// The same block, record and all, begun a second before recording did.
const BEFORE = core.buildBlockReview({
  block: { ...BLOCK, started_at: new Date(RECORDING - 1000).toISOString() },
  items: ITEMS, responses: RESPONSES, activity: ACTIVITY,
});

const link = ({ children, ...props }) => React.createElement('a', props, children);
const edges = (world) => ({
  'react/jsx-runtime': jsx,
  'next/link': link,
  'next/navigation': { redirect: (path) => { throw Error(path); }, notFound: () => { throw Error('not found'); } },
  '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: world.user } }) } }) },
  '@/lib/exam/db': { serviceClient: () => { world.reads += 1; return {}; } },
  '@/lib/exam/report-core': reportCore,
  '@/components/site/Wordmark': { Wordmark: () => React.createElement('span', null, 'firstpass') },
  '@/components/site/LocalTime': { LocalTime: ({ iso, kind }) => React.createElement('time', { dateTime: iso }, `${kind} ${iso}`) },
});

// The block's page, in a world where `user` is signed in and the loader
// gives `review`.
function blockPage(world) {
  const { default: Page } = loadTypeScript(new URL('../../app/dashboard/blocks/[id]/page.tsx', import.meta.url), {
    ...edges(world),
    '@/lib/exam/block-review': { loadBlockReview: async (db, userId, blockId) => {
      world.asked.push({ userId, blockId });
      return world.review;
    } },
    '@/lib/exam/block-review-core': core,
  });
  return async (searchParams = {}) => renderToStaticMarkup(await Page({
    params: Promise.resolve({ id: BLOCK_ID }), searchParams: Promise.resolve(searchParams),
  }));
}
const world = (over = {}) => ({ user: { id: 'owner' }, review: TIMED, reads: 0, asked: [], ...over });

test('with nobody signed in the block page goes to sign-in before anything is read', async () => {
  const w = world({ user: null });
  await assert.rejects(blockPage(w)(), /\/login/);
  assert.equal(w.reads, 0, 'the database was asked before sign-in was checked');
  assert.deepEqual(w.asked, []);
});

test('a block that is not this student\'s to review is not found', async () => {
  const w = world({ review: null });
  await assert.rejects(blockPage(w)(), /not found/);
  assert.deepEqual(w.asked, [{ userId: 'owner', blockId: BLOCK_ID }]);
});

test('the page says how long a question was open and the answers it went through, as text', async () => {
  const html = await blockPage(world())();
  assert.ok(html.includes('Time open: 1:30'), 'question 1');
  assert.ok(html.includes('Time open: 1:31'), 'question 2');
  assert.ok(html.includes('Changed answer: B, then D'));
  assert.ok(html.includes('Over 90 seconds'));
  assert.ok(html.includes('1 of 3 correct'));
  assert.ok(html.includes('Your answer: A. &lt;script&gt;x&lt;/script&gt;'));
  assert.doesNotMatch(html, /<script/);
  assert.ok(html.includes('Your answer: D. Option D'));
  assert.ok(html.includes('Correct answer: B. Option B'));
  assert.ok(html.includes('Your answer: Not answered'));
  assert.ok(html.includes('Show the question'));
  assert.ok(html.includes('Its second paragraph'));
  assert.ok(html.includes('Why A'));
  assert.ok(html.includes('An explanation is not available for this question.'), 'question 2 has none');
  // A block of three has too few questions for a percent.
  assert.doesNotMatch(html, /\d%/);
});

test('each question says once whether it was correct, incorrect or not answered, and whether it was marked', async () => {
  const html = await blockPage(world())();
  const question = (n) => html.split(/(?=<li[ >])/).find((part) => part.includes(`>Question ${n}<`));
  assert.match(question(1), />Correct</);
  assert.doesNotMatch(question(1), />Incorrect<|>Marked</);
  assert.match(question(2), />Incorrect</);
  assert.match(question(2), />Marked</);
  assert.doesNotMatch(question(2), />Correct</);
  assert.match(question(3), />Not answered</);
  assert.doesNotMatch(question(3), />Correct<|>Incorrect<|Time open|Changed answer/);
});

test('a filter shows only its questions, and an address it does not know shows them all', async () => {
  const page = blockPage(world());
  const wrong = await page({ show: 'wrong' });
  assert.ok(wrong.includes('Question 2') && wrong.includes('Question 3'));
  assert.ok(!wrong.includes('Question 1'));
  for (const show of ['nonsense', ['wrong', 'marked'], undefined]) {
    const all = await page({ show });
    for (const n of [1, 2, 3]) assert.ok(all.includes(`Question ${n}`), `question ${n} with ${JSON.stringify(show)}`);
  }
});

test('the filters are links with their counts, and the current one is named as current', async () => {
  const page = blockPage(world());
  const links = (html) => [...html.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)]
    .map(([, attributes, text]) => ({ attributes, text })).filter((a) => /\?show=|href="\/dashboard\/blocks\/[0-9a-f-]+"/.test(a.attributes));
  const all = links(await page());
  assert.deepEqual(all.map((a) => a.text),
    ['All (3)', 'Incorrect (2)', 'Marked (1)', 'Over 90 seconds (1)', 'Changed answer (1)']);
  assert.deepEqual(all.map((a) => /aria-current="page"/.test(a.attributes)), [true, false, false, false, false]);
  assert.match(all[1].attributes, new RegExp(`href="/dashboard/blocks/${BLOCK_ID}\\?show=wrong"`));
  assert.match(all[0].attributes, new RegExp(`href="/dashboard/blocks/${BLOCK_ID}"`));

  const slow = links(await page({ show: 'slow' }));
  assert.deepEqual(slow.map((a) => /aria-current="page"/.test(a.attributes)), [false, false, false, true, false]);
});

test('a filter with no question says so', async () => {
  const none = core.buildBlockReview({
    block: BLOCK, items: ITEMS, responses: [{ item_id: 'q1', chosen: 'A', marked: false }], activity: [],
  });
  const html = await blockPage(world({ review: none }))({ show: 'marked' });
  assert.ok(html.includes('No questions here.'));
  assert.doesNotMatch(html, /Question \d/);
});

test('a block begun before recording did says when recording begins, and shows nothing of its record', async () => {
  const page = blockPage(world({ review: BEFORE }));
  const html = await page();
  assert.ok(html.includes('Time on each question is recorded from'));
  assert.ok(html.includes(ACTIVITY_START), 'the date is the one recording began on');
  assert.ok(!html.includes('No time was recorded for this block.'));
  assert.ok(!html.includes('Over 90 seconds'));
  assert.ok(!html.includes('Changed answer'));
  assert.ok(!html.includes('Time open'));
  // An address that names a filter this block does not have shows every question.
  const asked = await page({ show: 'slow' });
  for (const n of [1, 2, 3]) assert.ok(asked.includes(`Question ${n}`));
  assert.ok(!asked.includes('No questions here.'));
});

test('a later block with nothing recorded says so, and does not say when recording begins', async () => {
  const html = await blockPage(world({ review: UNRECORDED }))();
  assert.ok(html.includes('No time was recorded for this block.'));
  assert.ok(!html.includes('Time on each question is recorded from'));
  assert.ok(!html.includes('Over 90 seconds'));
  assert.ok(!html.includes('Changed answer'));
  assert.ok(!html.includes('Time open'));
});

test('a question whose options are rows of a table names their columns, and a chart in a stem is shown as its numbers', async () => {
  const headers = ['Serum Calcium', 'Serum Phosphorus'];
  const row = (label, cells) => ({ label, text: cells.join(', '), cells });
  const review = core.buildBlockReview({
    block: BLOCK,
    items: [
      { ...ITEMS[0], answer: 'B', optionHeaders: headers,
        options: [row('A', ['Increased', 'Decreased']), row('B', ['Decreased', 'Increased'])] },
      { ...ITEMS[1], stemBlocks: [
        { type: 'paragraph', text: 'The results are shown.' },
        { type: 'chart', title: 'Stroke volume at each volume', labels: ['80', '100'], values: [38, 54], caption: 'Volume in mL' },
        { type: 'paragraph', text: 'Which of the following?' },
      ] },
      ITEMS[2],
    ],
    responses: RESPONSES, activity: ACTIVITY,
  });
  const html = await blockPage(world({ review }))();
  assert.ok(html.includes('Your answer: A. Serum Calcium: Increased; Serum Phosphorus: Decreased'));
  assert.ok(html.includes('Correct answer: B. Serum Calcium: Decreased; Serum Phosphorus: Increased'));
  assert.ok(html.includes('<li>A. Serum Calcium: Increased; Serum Phosphorus: Decreased</li>'));

  assert.match(html, /<caption[^>]*>Stroke volume at each volume<\/caption>/);
  assert.match(html, /<th scope="row"[^>]*>80<\/th><td[^>]*>38<\/td>/);
  assert.match(html, /<th scope="row"[^>]*>100<\/th><td[^>]*>54<\/td>/);
  assert.match(html, /<figcaption[^>]*>Volume in mL<\/figcaption>/);
  // In the order of the stem: words, the chart, words.
  const at = (text) => { const index = html.indexOf(text); assert.ok(index >= 0, text); return index; };
  assert.ok(at('The results are shown.') < at('<caption'));
  assert.ok(at('<caption') < at('Which of the following?'));
  // The plain stem of that question is not shown beside its parts.
  assert.ok(!html.includes('Its second paragraph'));
});

test('a timed block says neither', async () => {
  const html = await blockPage(world())();
  assert.ok(!html.includes('Time on each question is recorded from'));
  assert.ok(!html.includes('No time was recorded for this block.'));
});

test('a figure is shown from the exam image folder', async () => {
  const html = await blockPage(world())();
  const images = [...html.matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
  assert.equal(images.length, 1);
  assert.match(images[0], /src="\/exam\/img\/q281-rhythm-strip\.svg"/);
  assert.match(images[0], /alt="A rhythm strip"/);
});

// --- The list of every finished study block -------------------------------

const LINES = [
  { id: '00000000-0000-4000-8000-0000000000c2', endedAt: '2026-11-21T15:00:00.000Z', size: 20, correct: 15, given: 20 },
  { id: '00000000-0000-4000-8000-0000000000c1', endedAt: '2026-11-20T15:00:00.000Z', size: 5, correct: 3, given: 5 },
];

function listPage(w) {
  const { default: Page } = loadTypeScript(new URL('../../app/dashboard/blocks/page.tsx', import.meta.url), {
    ...edges(w),
    '@/lib/exam/progress': { loadStudyBlocks: async (db, userId) => { w.asked.push({ userId }); return w.lines; } },
  });
  return async () => renderToStaticMarkup(await Page());
}

test('with nobody signed in the list goes to sign-in before anything is read', async () => {
  const w = world({ user: null, lines: LINES });
  await assert.rejects(listPage(w)(), /\/login/);
  assert.equal(w.reads, 0);
  assert.deepEqual(w.asked, []);
});

test('the list links each finished study block, with its date, size and score, in the order given', async () => {
  const w = world({ lines: LINES });
  const html = await listPage(w)();
  assert.deepEqual(w.asked, [{ userId: 'owner' }]);
  const rows = html.split(/(?=<li[ >])/).filter((part) => part.startsWith('<li'));
  assert.equal(rows.length, 2);
  assert.match(rows[0], new RegExp(`href="/dashboard/blocks/${LINES[0].id}"`));
  assert.ok(rows[0].includes('date 2026-11-21T15:00:00.000Z'));
  assert.ok(rows[0].includes('20 questions'));
  assert.ok(rows[0].includes('15 of 20 correct (75%)'));
  assert.match(rows[1], new RegExp(`href="/dashboard/blocks/${LINES[1].id}"`));
  assert.ok(rows[1].includes('5 questions'));
  assert.ok(rows[1].includes('3 of 5 correct'));
  assert.doesNotMatch(rows[1], /\d%/, 'five questions are too few for a percent');
  assert.ok(!html.includes('No finished study blocks yet.'));
});

test('an empty list says so', async () => {
  const html = await listPage(world({ lines: [] }))();
  assert.ok(html.includes('No finished study blocks yet.'));
  assert.doesNotMatch(html, /<li[ >]/);
});

// --- The links on the dashboard -------------------------------------------

test('the dashboard links each recent block to its page, and the whole list once', () => {
  const { RecentBlocks } = loadTypeScript(new URL('../../app/dashboard/Progress.tsx', import.meta.url), {
    'react/jsx-runtime': jsx,
    'next/link': link,
    '@/components/site/LocalTime': { LocalTime: ({ iso, kind }) => React.createElement('time', { dateTime: iso }, `${kind} ${iso}`) },
    '@/lib/exam/launch-link': { EXAM_LINKS: { day: '/exam', study: '/exam?start=study', firstBlock: '/exam?size=10' } },
    '@/components/site/SiteChrome': {},
    '@/lib/exam/report-core': reportCore,
    '@/lib/exam/report-labels': { LABELS: {} },
    '@/lib/exam/report-words': { tallyWords: () => '' },
  });
  const html = renderToStaticMarkup(React.createElement(RecentBlocks, { progress: { recent: LINES } }));
  const links = [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(([, href, inside]) => ({ href, inside }));
  assert.deepEqual(links.map((a) => a.href), [
    `/dashboard/blocks/${LINES[0].id}`, `/dashboard/blocks/${LINES[1].id}`, '/dashboard/blocks',
  ]);
  assert.ok(links[0].inside.includes('date 2026-11-21T15:00:00.000Z'), 'the date is the link');
  assert.equal(links[2].inside, 'All study blocks');
  assert.ok(html.includes('15 of 20 correct (75%)'));

  assert.equal(renderToStaticMarkup(React.createElement(RecentBlocks, { progress: { recent: [] } })), '');
});
