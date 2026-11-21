// The pages a finished study block is opened on again: the block's own page
// (app/dashboard/blocks/[id]/page.tsx), the list of every block
// (app/dashboard/blocks/page.tsx) and the links to them on the dashboard.
// Each page is run as it is, with stand-ins at its edges: who is signed in,
// the database, and the loader. The review itself is built by the real rules
// (lib/exam/block-review-core.ts), so what is asserted here is what a student
// would read.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md, and
// for the block's page, one question at a time,
// docs/superpowers/specs/2026-11-16-block-review-study-page-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import * as missedReview from '../../lib/exam/missed-review.ts';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as core from '../../lib/exam/block-review-core.ts';
import { EXAM_LINKS } from '../../lib/exam/launch-link.ts';
import * as reportCore from '../../lib/exam/report-core.ts';
import { LABELS } from '../../lib/exam/report-labels.ts';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';

const BLOCK_ID = '00000000-0000-4000-8000-0000000000b1';
const options = (first) => ['A', 'B', 'C', 'D', 'E'].map((label) => ({
  label, text: label === 'A' && first ? first : `Option ${label}`,
}));
const ITEMS = [
  { id: 'q1', answer: 'A', stem: 'Stem of q1', options: options('<script>x</script>'), media: null, explanation: 'Why A',
    system: 'behavioral-nervous', disciplines: ['pathology', 'pharmacology'] },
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
  '@/lib/exam/db': { serviceClient: () => { world.reads += 1; return { rpc: async (name, params) => {
    world.writes.push({ name, params });
    return world.writeReply ?? { data: null, error: 'unavailable' };
  } }; } },
  'next/headers': { headers: async () => new Headers(world.headers) },
  'node:crypto': { randomUUID },
  '@/lib/exam/missed-review': missedReview,
  '@/lib/exam/report-core': reportCore,
  '@/components/site/Wordmark': { Wordmark: () => React.createElement('span', null, 'firstpass') },
  '@/components/site/LocalTime': { LocalTime: ({ iso, kind }) => React.createElement('time', { dateTime: iso }, `${kind} ${iso}`) },
});

// The block's page, in a world where `user` is signed in and the loader
// gives `review`.
function blockPage(world) {
  const reader = loadTypeScript(new URL('../../app/dashboard/blocks/[id]/BlockReviewReader.tsx', import.meta.url), {
    ...edges(world),
    react: world.useEffect ? { ...React, useEffect: world.useEffect } : React,
    'next/navigation': { useSearchParams: () => null },
    '@/lib/exam/block-review-core': core,
    '@/lib/exam/launch-link': { EXAM_LINKS },
    '@/lib/exam/report-labels': { LABELS },
    './MissedReviewWriter': loadTypeScript(new URL('../../app/dashboard/blocks/[id]/MissedReviewWriter.ts', import.meta.url), {}),
    './ReviewHighlights': loadTypeScript(new URL('../../app/dashboard/blocks/[id]/ReviewHighlights.tsx', import.meta.url), {
      'react/jsx-runtime': jsx,
    }),
    './ReviewKeys': { ReviewKeys: (props) => { world.keys = props; return null; } },
  });
  const { default: Page, generateMetadata } = loadTypeScript(new URL('../../app/dashboard/blocks/[id]/page.tsx', import.meta.url), {
    ...edges(world),
    // React's cache() makes one read serve the title and the page of one
    // request. Here each is asked for alone, so it is the function itself.
    react: { cache: (fn) => fn },
    '@/lib/exam/block-review': { loadBlockReview: async (db, userId, blockId) => {
      world.asked.push({ userId, blockId });
      return world.review;
    } },
    '@/lib/exam/block-review-core': core,
    '@/lib/exam/launch-link': { EXAM_LINKS },
    '@/lib/exam/report-labels': { LABELS },
    './BlockReviewReader': { BlockReviewReader: (props) => { world.readerProps = props; return React.createElement(reader.BlockReviewReader, props); } },
  });
  const props = (searchParams) => ({ params: Promise.resolve({ id: BLOCK_ID }), searchParams: Promise.resolve(searchParams) });
  const render = async (searchParams = {}) => renderToStaticMarkup(await Page(props(searchParams)));
  // What the browser's tab, its history and a screen reader's announcement
  // of a new page are given.
  render.metadata = async (searchParams = {}) => generateMetadata(props(searchParams));
  return render;
}
const world = (over = {}) => ({ user: { id: 'owner' }, review: TIMED, reads: 0, asked: [], writes: [], ...over });

// The parts of the page, by the names they are given to a screen reader.
const navOf = (html, label) => {
  const found = html.match(new RegExp(`<nav aria-label="${label}"[^>]*>(.*?)</nav>`, 's'));
  assert.ok(found, `no "${label}" on the page`);
  return found[1];
};
const linksOf = (fragment) => [...fragment.matchAll(/<a ([^>]*)>(.*?)<\/a>/gs)].map(([, attributes, inside]) => ({
  href: attributes.match(/href="([^"]*)"/)?.[1].replaceAll('&amp;', '&'),
  label: attributes.match(/aria-label="([^"]*)"/)?.[1],
  current: attributes.match(/aria-current="([^"]*)"/)?.[1] ?? null,
  text: inside.replace(/<[^>]*>/g, '').trim(),
}));
// The options of the question on the page: each as its words and its marks.
const optionsOf = (html) => {
  const list = html.match(/<ul aria-label="Answer options"[^>]*>(.*?)<\/ul>/s);
  assert.ok(list, 'no options on the page');
  return [...list[1].matchAll(/<li[^>]*>(.*?)<\/li>/gs)].map(([, inside]) => {
    const words = [...inside.matchAll(/<span[^>]*>(.*?)<\/span>/gs)].map((m) => m[1].replace(/<[^>]*>/g, '').trim());
    return { text: words[0], marks: words.slice(1) };
  });
};
const at = (id, query = '') => `/dashboard/blocks/${id}${query}`;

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

test('the saved summary requires the same signed-in owner as a question', async () => {
  const signedOut = world({ user: null });
  const absent = world({ review: null });
  const summary = { view: 'summary' };
  await assert.rejects(blockPage(signedOut)(summary), /\/login/);
  assert.equal((await blockPage(signedOut).metadata(summary)).title, 'Study block');
  assert.equal(signedOut.reads, 0);
  await assert.rejects(blockPage(absent)(summary), /not found/);
  assert.deepEqual(absent.asked, [{ userId: 'owner', blockId: BLOCK_ID }]);
  assert.equal((await blockPage(absent).metadata(summary)).title, 'Study block');
  assert.deepEqual(await blockPage(world()).metadata(summary), {
    title: 'Block summary · Study block', robots: { index: false, follow: false },
  });
});

test('the saved summary counts blanks among misses and links to each explanation', async () => {
  const w = world();
  const html = await blockPage(w)({ view: 'summary' });
  assert.match(html, /<h1[^>]*>1 of 3 correct<\/h1>/);
  assert.match(html, />2 of 3 questions answered</);
  const actions = navOf(html, 'Review this block');
  assert.match(actions, /<a [^>]*id="reviewBlock"[^>]*autoFocus=""/i);
  assert.deepEqual(linksOf(actions).map((a) => [a.text, a.href]), [
    ['Review 2 missed questions', at(BLOCK_ID, '?show=wrong#question')],
    ['Review 1 marked question', at(BLOCK_ID, '?show=marked#question')],
    ['Review all 3 questions', at(BLOCK_ID, '#question')],
  ]);
  const key = html.match(/<details([^>]*)>(.*?)<\/details>/s);
  assert.ok(key);
  assert.doesNotMatch(key[1], /\bopen\b/);
  assert.match(key[2], /<summary[^>]*>Answer key<\/summary>/);
  const rows = [...key[2].matchAll(/<li[^>]*>(.*?)<\/li>/gs)].map((m) => m[1]);
  assert.equal(rows.length, 3);
  for (const [i, row] of rows.entries()) {
    const [a] = linksOf(row);
    assert.equal(a.label, 'Review question ' + (i + 1));
    assert.equal(a.href, at(BLOCK_ID, '?q=' + (i + 1) + '#question'));
  }
  assert.match(rows[0], />Correct</);
  assert.match(rows[0], /Why A/);
  assert.doesNotMatch(rows[0], /<script>/);
  assert.match(rows[1], /Incorrect · Marked/);
  assert.match(rows[1], /Your answer<\/span> · D\. Option D/);
  assert.match(rows[1], /Correct answer<\/span> · B\. Option B/);
  assert.match(rows[2], />Not answered</);
  assert.match(rows[2], /Why C/);
  assert.equal(w.keys, undefined);
  assert.equal(linksOf(html).find((a) => a.text === 'Start another block')?.href, EXAM_LINKS.study);
});

test('a perfect summary prioritizes marked questions, then all questions when none were marked', async () => {
  const responses = ITEMS.map((item) => ({ item_id: item.id, chosen: item.answer, marked: false }));
  for (const marked of [true, false]) {
    const review = core.buildBlockReview({
      block: BLOCK, items: ITEMS, activity: [],
      responses: [{ ...responses[0], marked }, ...responses.slice(1)],
    });
    const html = await blockPage(world({ review }))({ view: 'summary' });
    assert.match(html, /<h1[^>]*>3 of 3 correct<\/h1>/);
    assert.deepEqual(linksOf(navOf(html, 'Review this block')).map((a) => a.href),
      marked ? [at(BLOCK_ID, '?show=marked#question'), at(BLOCK_ID, '#question')] : [at(BLOCK_ID, '#question')]);
  }
});

test('a block with no reviewable questions gives a route back to study', async () => {
  const review = core.buildBlockReview({
    block: { ...BLOCK, size: 0, item_ids: [] }, items: [], activity: [], responses: [],
  });
  const html = await blockPage(world({ review }))({ view: 'summary' });
  assert.match(html, /<h1[^>]*>No questions in this block<\/h1>/);
  assert.doesNotMatch(html, /Review this block|Answer key|0 of 0/);
  assert.equal(linksOf(html).find((a) => a.text === 'Back to dashboard')?.href, '/dashboard');
  assert.equal(linksOf(html).find((a) => a.text === 'Start another block')?.href, EXAM_LINKS.study);
});

test('both the full review and the last miss link back to the saved summary', async () => {
  const page = blockPage(world());
  for (const query of [{}, { show: 'wrong', q: '3' }]) {
    const html = await page(query);
    assert.equal(linksOf(html).find((a) => a.text === 'Block summary')?.href, at(BLOCK_ID, '?view=summary'));
  }
  const finish = navOf(await page({ show: 'wrong', q: '3' }), 'Previous and next question');
  assert.match(finish, /<form[^>]+method="post"[^>]*>/);
  assert.match(finish, />Finish review<\/button>/);
});

// The page changes its question without changing its address's path, so the
// browser is told which question it is: the title is what a tab and the
// history show, and it is what a screen reader is read when a link is
// followed. A title that never changed left Next and Previous silent.
test('the title names the question on the page, and only a question that is on it', async () => {
  const page = blockPage(world());
  assert.equal((await page.metadata()).title, 'Question 1 of 3 · Study block');
  assert.equal((await page.metadata({ q: '3' })).title, 'Question 3 of 3 · Study block');
  assert.equal((await page.metadata({ show: 'wrong' })).title, 'Question 2 of 3 · Study block');
  // The address names a question the block has not: the one shown is named.
  assert.equal((await page.metadata({ q: '9' })).title, 'Question 1 of 3 · Study block');
  assert.equal((await page.metadata({ show: 'marked', q: '9' })).title, 'Question 2 of 3 · Study block');
  // No question is on the page.
  assert.equal((await blockPage(world({ review: { ...TIMED, questions: [] } })).metadata()).title, 'Study block');
  // Nobody's block, or nobody signed in: the page itself says so, the title
  // gives nothing away and asks the database nothing more.
  assert.equal((await blockPage(world({ review: null })).metadata()).title, 'Study block');
  const signedOut = world({ user: null });
  assert.equal((await blockPage(signedOut).metadata()).title, 'Study block');
  assert.equal(signedOut.reads, 0);
  for (const metadata of [await page.metadata(), await blockPage(world({ review: null })).metadata()]) {
    assert.deepEqual(metadata.robots, { index: false, follow: false });
  }
});

// A link to a question lands on the question, not on the top of the page: on
// a phone the rail of a long block is taller than the screen, and every Next
// would otherwise begin with a scroll past it.
test('question and filter links land on the current question', async () => {
  const w = world();
  const html = await blockPage(w)({ q: '2' });
  assert.match(html, /<article id="question"/);
  for (const a of [...linksOf(navOf(html, 'Questions of this block')), ...linksOf(navOf(html, 'Previous and next question'))]) {
    assert.match(a.href, /#question$/, a.href);
  }
  assert.match(w.keys.previous, /#question$/);
  assert.match(w.keys.next, /#question$/);
  for (const a of linksOf(navOf(html, 'Questions shown'))) assert.match(a.href, /#question$/, a.href);
});

test('the page shows one question, whole: its stem, its options, what happened and its explanation', async () => {
  const html = await blockPage(world())();
  assert.ok(html.includes('1 of 3 correct'));
  // A block of three has too few questions for a percent.
  assert.doesNotMatch(html, /\d%/);
  assert.match(html, /<h2[^>]*>Question 1 of 3<\/h2>/);
  assert.ok(html.includes('Stem of q1'));
  assert.ok(html.includes('Time open: 1:30'));
  assert.ok(html.includes('Why A'));
  assert.deepEqual(optionsOf(html).map((option) => option.text),
    ['A. &lt;script&gt;x&lt;/script&gt;', 'B. Option B', 'C. Option C', 'D. Option D', 'E. Option E']);
  assert.doesNotMatch(html, /<script/);
  // The question is open: nothing has to be pressed to read it.
  assert.doesNotMatch(html, /<details|Show the question/);
  // And it is the only one on the page.
  assert.ok(!html.includes('Stem of q2') && !html.includes('Stem of q3'));
  assert.equal(html.match(/<h2/g).length, 1);

  const second = await blockPage(world())({ q: '2' });
  assert.match(second, /<h2[^>]*>Question 2 of 3<\/h2>/);
  assert.ok(second.includes('Stem of q2') && second.includes('Its second paragraph'));
  assert.ok(second.includes('Time open: 1:31'));
  assert.ok(second.includes('Changed answer: B, then D'));
  assert.ok(!second.includes('Stem of q1'));
});

test('the answer given and the correct answer are marked on the options, in words', async () => {
  const page = blockPage(world());
  // Question 1: A was given, and A is the key.
  assert.deepEqual(optionsOf(await page({ q: '1' })).map((option) => option.marks),
    [['Your answer', 'Correct answer'], [], [], [], []]);
  // Question 2: D was given, and B is the key.
  assert.deepEqual(optionsOf(await page({ q: '2' })).map((option) => option.marks),
    [[], ['Correct answer'], [], ['Your answer'], []]);
  // Question 3: nothing was given, and C is the key.
  const third = await page({ q: '3' });
  assert.deepEqual(optionsOf(third).map((option) => option.marks), [[], [], ['Correct answer'], [], []]);
  assert.ok(!third.includes('Your answer'));
});

test('each question says once whether it was correct, incorrect or not answered, and whether it was marked', async () => {
  const page = blockPage(world());
  const question = async (q) => (await page({ q })).match(/<article.*<\/article>/s)[0];
  const first = await question('1');
  assert.match(first, />Correct</);
  assert.doesNotMatch(first, />Incorrect<|>Marked<|>Not answered</);
  const second = await question('2');
  assert.match(second, />Incorrect</);
  assert.match(second, />Marked</);
  assert.doesNotMatch(second, />Correct<|>Not answered</);
  const third = await question('3');
  assert.match(third, />Not answered</);
  assert.doesNotMatch(third, />Correct<|>Incorrect<|>Marked<|Time open|Changed answer/);
});

test('the question names its system and its disciplines, and one that has neither names neither', async () => {
  const page = blockPage(world());
  const first = await page({ q: '1' });
  assert.ok(first.includes(`${LABELS.systems['behavioral-nervous']} · ${LABELS.disciplines.pathology}, ${LABELS.disciplines.pharmacology}`
    .replaceAll('&', '&amp;')), 'question 1');
  const second = await page({ q: '2' });
  for (const label of [...Object.values(LABELS.systems), ...Object.values(LABELS.disciplines)]) {
    assert.ok(!second.includes(`>${label.replaceAll('&', '&amp;')}<`), label);
  }
  // A key the labels do not know is not printed.
  const odd = core.buildBlockReview({
    block: BLOCK, responses: RESPONSES, activity: ACTIVITY,
    items: [{ ...ITEMS[0], system: 'no-such-system', disciplines: ['no-such-discipline', 'pathology'] }, ITEMS[1], ITEMS[2]],
  });
  const html = await blockPage(world({ review: odd }))({ q: '1' });
  assert.ok(!html.includes('no-such'));
  assert.ok(html.includes(`>${LABELS.disciplines.pathology}<`));
});

test('the rail lists every question with its result, and names the one on the page', async () => {
  const page = blockPage(world());
  const rail = linksOf(navOf(await page(), 'Questions of this block'));
  assert.deepEqual(rail.map((a) => a.href), [at(BLOCK_ID, '?q=1#question'), at(BLOCK_ID, '?q=2#question'), at(BLOCK_ID, '?q=3#question')]);
  assert.deepEqual(rail.map((a) => a.label),
    ['Question 1: correct', 'Question 2: incorrect, marked', 'Question 3: not answered']);
  assert.deepEqual(rail.map((a) => a.current), ['true', null, null]);
  assert.deepEqual(linksOf(navOf(await page({ q: '3' }), 'Questions of this block')).map((a) => a.current),
    [null, null, 'true']);
});

test('under a filter, Previous and Next walk the filter, and a question outside it drops the filter', async () => {
  const w = world();
  const page = blockPage(w);
  const wrong = await page({ show: 'wrong' });
  assert.match(wrong, />Missed question 1 of 2</);
  assert.match(wrong, /<h2[^>]*>Question 2 of 3<\/h2>/, 'the first incorrect question');
  // The rail keeps every question. The one outside the filter leaves it.
  assert.deepEqual(linksOf(navOf(wrong, 'Questions of this block')).map((a) => a.href),
    [at(BLOCK_ID, '?q=1#question'), at(BLOCK_ID, '?show=wrong&q=2#question'), at(BLOCK_ID, '?show=wrong&q=3#question')]);
  assert.deepEqual(linksOf(navOf(wrong, 'Previous and next question')),
    [{ href: at(BLOCK_ID, '?show=wrong&q=3#question'), label: undefined, current: null, text: 'Next missed question' }]);
  assert.deepEqual(w.keys, { previous: null, next: at(BLOCK_ID, '?show=wrong&q=3#question') });

  const last = await page({ show: 'wrong', q: '3' });
  assert.match(last, />Missed question 2 of 2</);
  assert.deepEqual(linksOf(navOf(last, 'Previous and next question')),
    [
      { href: at(BLOCK_ID, '?show=wrong&q=2#question'), label: undefined, current: null, text: 'Previous missed question' },
    ]);
  assert.deepEqual(w.keys, { previous: at(BLOCK_ID, '?show=wrong&q=2#question'), next: null });

  // Every question: 2 lies between 1 and 3.
  const middle = await page({ q: '2' });
  assert.deepEqual(linksOf(navOf(middle, 'Previous and next question')).map((a) => [a.href, a.text]),
    [[at(BLOCK_ID, '?q=1#question'), 'Previous: question 1'], [at(BLOCK_ID, '?q=3#question'), 'Next: question 3']]);
  assert.deepEqual(w.keys, { previous: at(BLOCK_ID, '?q=1#question'), next: at(BLOCK_ID, '?q=3#question') });

  // Question 1 is not incorrect: it is shown, and the filter in force is All.
  const outside = await page({ show: 'wrong', q: '1' });
  assert.match(outside, /<h2[^>]*>Question 1 of 3<\/h2>/);
  assert.deepEqual(linksOf(navOf(outside, 'Questions shown')).map((a) => a.current), ['page', null, null, null, null]);
});

test('a filter the page does not know, or a question the block does not have, shows the first question of them all', async () => {
  const page = blockPage(world());
  for (const asked of [{ show: 'nonsense' }, { show: ['wrong', 'marked'] }, { q: '9' }, { q: ['2', '3'] }, { q: 'x' }, {}]) {
    const html = await page(asked);
    assert.match(html, /<h2[^>]*>Question 1 of 3<\/h2>/, JSON.stringify(asked));
    assert.deepEqual(linksOf(navOf(html, 'Questions shown')).map((a) => a.current), ['page', null, null, null, null]);
  }
});

test('the filters are links with their counts, and the current one is named as current', async () => {
  const page = blockPage(world());
  const all = linksOf(navOf(await page(), 'Questions shown'));
  assert.deepEqual(all.map((a) => a.text),
    ['All (3)', 'Missed (2)', 'Marked (1)', 'Over 90 seconds (1)', 'Changed answer (1)']);
  assert.deepEqual(all.map((a) => a.current), ['page', null, null, null, null]);
  assert.deepEqual(all.map((a) => a.href), [
    at(BLOCK_ID, '#question'), at(BLOCK_ID, '?show=wrong#question'), at(BLOCK_ID, '?show=marked#question'),
    at(BLOCK_ID, '?show=slow#question'), at(BLOCK_ID, '?show=changed#question'),
  ]);
  const slow = linksOf(navOf(await page({ show: 'slow' }), 'Questions shown'));
  assert.deepEqual(slow.map((a) => a.current), [null, null, null, 'page', null]);
});

test('a filter with no question says so, and the rail still lists the block', async () => {
  const none = core.buildBlockReview({
    block: BLOCK, items: ITEMS, responses: [{ item_id: 'q1', chosen: 'A', marked: false }], activity: [],
  });
  const w = world({ review: none });
  const html = await blockPage(w)({ show: 'marked' });
  assert.ok(html.includes('You didn’t mark any questions in this block.'));
  assert.equal(linksOf(html).find((link) => link.text === 'Review all questions')?.href, at(BLOCK_ID, '#question'));
  assert.doesNotMatch(html, /<article|<h2/);
  assert.deepEqual(linksOf(navOf(html, 'Questions of this block')).map((a) => [a.href, a.current]),
    [[at(BLOCK_ID, '?q=1#question'), null], [at(BLOCK_ID, '?q=2#question'), null], [at(BLOCK_ID, '?q=3#question'), null]]);
  assert.deepEqual(w.keys, { previous: null, next: null });
});

test('a block begun before recording did says when recording begins, and shows nothing of its record', async () => {
  const page = blockPage(world({ review: BEFORE }));
  for (const q of ['1', '2']) {
    const html = await page({ q });
    assert.ok(html.includes('Time on each question is recorded from'));
    assert.ok(html.includes(ACTIVITY_START), 'the date is the one recording began on');
    assert.ok(!html.includes('No time was recorded for this block.'));
    assert.ok(!html.includes('Over 90 seconds'));
    assert.ok(!html.includes('Changed answer'));
    assert.ok(!html.includes('Time open'));
  }
  // An address that names a filter this block does not have shows every question.
  const asked = await page({ show: 'slow' });
  assert.deepEqual(linksOf(navOf(asked, 'Questions shown')).map((a) => [a.text, a.current]),
    [['All (3)', 'page'], ['Missed (2)', null], ['Marked (1)', null]]);
  assert.match(asked, /<article/);
});

test('a later block with nothing recorded says so, and does not say when recording begins', async () => {
  const page = blockPage(world({ review: UNRECORDED }));
  for (const q of ['1', '2']) {
    const html = await page({ q });
    assert.ok(html.includes('No time was recorded for this block.'));
    assert.ok(!html.includes('Time on each question is recorded from'));
    assert.ok(!html.includes('Over 90 seconds'));
    assert.ok(!html.includes('Changed answer'));
    assert.ok(!html.includes('Time open'));
  }
});

test('matrix review keeps the original columns and identifies exactly where the chosen row differs', async () => {
  const headers = ['Serum Calcium', 'Serum Phosphorus', 'PTH'];
  const row = (label, cells) => ({ label, text: cells.join(', '), cells });
  const rows = [
    row('A', ['Normal', '↑', 'Normal']),
    row('B', ['Normal', '↓', 'Normal']),
    row('C', ['Low', '↓', 'High']),
  ];
  const matrixPage = (chosen, options = rows) => blockPage(world({ review: core.buildBlockReview({
    block: BLOCK, items: [{ ...ITEMS[0], answer: 'B', optionHeaders: headers, options }, ...ITEMS.slice(1)],
    responses: chosen ? [{ item_id: 'q1', chosen, marked: false }] : [], activity: [],
  }) }));
  const tableOf = (html) => {
    const table = html.match(/<table\b[^>]*aria-label="Answer options"[^>]*>(.*?)<\/table>/s);
    assert.ok(table, 'answer options must be a named table');
    return table[1];
  };
  const table = tableOf(await matrixPage('A')({ q: '1', show: 'wrong' }));
  const headings = [...table.matchAll(/<th\b[^>]*scope="col"[^>]*>(.*?)<\/th>/gs)].map(([, inside]) => inside);
  assert.equal(headings.length, headers.length + 1, 'one option heading and the original columns');
  for (const [index, heading] of headers.entries()) {
    assert.ok(headings[index + 1].includes(heading), heading);
    assert.equal(headings[index + 1].includes('Answers differ'), index === 1, heading);
  }

  const body = table.match(/<tbody\b[^>]*>(.*?)<\/tbody>/s)[1];
  const answerRows = [...body.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].map(([, inside]) => inside);
  assert.equal(answerRows.length, rows.length);
  for (const [index, source] of rows.entries()) {
    const result = answerRows[index];
    const rowHeader = result.match(/<th\b[^>]*scope="row"[^>]*>(.*?)<\/th>/s);
    assert.ok(rowHeader && rowHeader[1].includes(source.label), `row ${source.label}`);
    assert.equal(result.includes('Your answer'), source.label === 'A');
    assert.equal(result.includes('Correct answer'), source.label === 'B');
    const cells = [...result.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, inside]) => inside);
    assert.equal(cells.length, headers.length);
    for (const [column, value] of source.cells.entries()) assert.ok(cells[column].includes(value), value);
  }
  assert.match(answerRows[0], /increased/i, 'the up arrow has an accessible name');
  assert.match(answerRows[1], /decreased/i, 'the down arrow has an accessible name');

  const multiple = tableOf(await matrixPage('C')({ q: '1', show: 'wrong' }));
  const differences = [...multiple.matchAll(/<th\b[^>]*scope="col"[^>]*>(.*?)<\/th>/gs)]
    .map(([, heading]) => heading).filter((heading) => heading.includes('Answers differ'));
  assert.equal(differences.length, 2);
  assert.match(differences[0], /Serum Calcium/);
  assert.match(differences[1], /PTH/);

  const unanswered = tableOf(await matrixPage(null)({ q: '1', show: 'wrong' }));
  assert.doesNotMatch(unanswered, /Answers differ|Your answer/);
  assert.match(unanswered, /Correct answer/);
  const correct = tableOf(await matrixPage('B')({ q: '1' }));
  assert.doesNotMatch(correct, /Answers differ/);
  assert.match(correct, /Your answer/);
  assert.match(correct, /Correct answer/);

  const malformed = await matrixPage('A', [rows[0], rows[1], row('C', ['Low'])])({ q: '1', show: 'wrong' });
  assert.deepEqual(optionsOf(malformed), [
    { text: 'A. Serum Calcium: Normal; Serum Phosphorus: increased; PTH: Normal', marks: ['Your answer'] },
    { text: 'B. Serum Calcium: Normal; Serum Phosphorus: decreased; PTH: Normal', marks: ['Correct answer'] },
    { text: 'C. Low', marks: [] },
  ]);
});

test('a chart in a stem is shown in place as its numbers', async () => {
  const review = core.buildBlockReview({
    block: BLOCK,
    items: [
      ITEMS[0],
      { ...ITEMS[1], stemBlocks: [
        { type: 'paragraph', text: 'The results are shown.' },
        { type: 'chart', title: 'Stroke volume at each volume', labels: ['80', '100'], values: [38, 54], caption: 'Volume in mL',
          xAxisLabel: 'End-diastolic volume (mL)', yAxisLabel: 'Stroke volume (mL)' },
        { type: 'paragraph', text: 'Which of the following?' },
      ] },
      ITEMS[2],
    ],
    responses: RESPONSES, activity: ACTIVITY,
  });
  const page = blockPage(world({ review }));
  const html = await page({ q: '2' });
  assert.match(html, /<caption[^>]*>Stroke volume at each volume<\/caption>/);
  assert.match(html, /<thead><tr><th scope="col"[^>]*>End-diastolic volume \(mL\)<\/th><th scope="col"[^>]*>Stroke volume \(mL\)<\/th><\/tr><\/thead>/);
  assert.match(html, /<th scope="row"[^>]*>80<\/th><td[^>]*>38<\/td>/);
  assert.match(html, /<th scope="row"[^>]*>100<\/th><td[^>]*>54<\/td>/);
  assert.match(html, /<figcaption[^>]*>Volume in mL<\/figcaption>/);
  // In the order of the stem: words, the chart, words.
  const where = (text) => { const index = html.indexOf(text); assert.ok(index >= 0, text); return index; };
  assert.ok(where('The results are shown.') < where('<caption'));
  assert.ok(where('<caption') < where('Which of the following?'));
  // The plain stem of that question is not shown beside its parts.
  assert.ok(!html.includes('Its second paragraph'));
});

test('a timed block says neither', async () => {
  const html = await blockPage(world())();
  assert.ok(!html.includes('Time on each question is recorded from'));
  assert.ok(!html.includes('No time was recorded for this block.'));
});

test('a figure is shown from the exam image folder, with its question', async () => {
  const page = blockPage(world());
  const images = [...(await page({ q: '3' })).matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
  assert.equal(images.length, 1);
  assert.match(images[0], /src="\/exam\/img\/q281-rhythm-strip\.svg"/);
  assert.match(images[0], /alt="A rhythm strip"/);
  assert.doesNotMatch(await page({ q: '1' }), /<img/);
});

test('a question without an explanation says nothing about explanations, whatever the rest of its block has', async () => {
  const some = blockPage(world());
  const first = await some({ q: '1' });
  assert.match(first, /<h3[^>]*>Explanation<\/h3>/);
  assert.ok(first.includes('Why A'));
  // Logan, 2026-11-17: a question that has none is not pointed out.
  assert.doesNotMatch(await some({ q: '2' }), /[Ee]xplanation/);

  const none = core.buildBlockReview({
    block: BLOCK, items: ITEMS.map((q) => ({ ...q, explanation: null })), responses: RESPONSES, activity: ACTIVITY,
  });
  const page = blockPage(world({ review: none }));
  for (const q of ['1', '2', '3']) assert.doesNotMatch(await page({ q }), /[Ee]xplanation/, `question ${q}`);
});

// An explanation in parts. Question 2 (key B) was answered D; question 3
// (key C) was left blank.
const PARTS = { point: 'The point of it.', right: 'Why the key.', wrong: { A: 'Not A <b>x</b>.', C: 'Not C.', D: 'Not D.', E: 'Not E.' } };
const IN_PARTS = core.buildBlockReview({
  block: BLOCK, responses: RESPONSES, activity: ACTIVITY,
  items: [ITEMS[0], { ...ITEMS[1], explanation: 'The plain text of it', parts: PARTS },
    { ...ITEMS[2], parts: { ...PARTS, right: 'Why C.', wrong: { A: 'Not A.', B: 'Not B.', D: 'Not D.', E: 'Not E.' } } }],
});

test('review places the tailored rationale and teaching point before the vignette and keeps the full option reference below', async () => {
  const page = blockPage(world({ review: IN_PARTS }));
  const missed = await page({ show: 'wrong' });
  assert.match(missed, />Your answer · D\. Option D</);
  assert.equal(missed.split('>Not D.</p>').length - 1, 2);
  assert.equal(missed.split('>The point of it.</p>').length - 1, 1);
  assert.ok(missed.indexOf('The point of it.') < missed.indexOf('Stem of q2'));
  assert.doesNotMatch(missed, /Show the decisive finding|When would my answer be right/);
  assert.ok(linksOf(missed).some(a => a.text.startsWith('Next miss') && a.href.endsWith('#question')));
  assert.ok(missed.indexOf('>Not D.</p>') < missed.indexOf('Stem of q2'));
  const blank = await page({ show: 'wrong', q: '3' });
  assert.match(blank, />Correct answer · C\. Option C</);
  assert.equal(blank.split('>Why C.</p>').length - 1, 2);
  const onlyMark = await page({ show: 'marked' });
  assert.match(onlyMark, />Marked question 1 of 1</);
  assert.deepEqual(linksOf(navOf(onlyMark, 'Previous and next question')).map((a) => [a.text, a.href]),
    [['Finish review', '/dashboard']]);
});

const highlight = (root, start, quote) => ({ root, start, end: start + quote.length, quote });
async function questionWithReasoning(changes, q = 2) {
  const questions = IN_PARTS.questions.map(row => row.number === q ? { ...row, ...changes } : row);
  return blockPage(world({ review: { ...IN_PARTS, questions } }))({ q: String(q) });
}
const markedWords = html => [...html.matchAll(/<mark[^>]*>(.*?)<\/mark>/gs)].map(match => match[1]);

test('review places a saved student note beside their rationale and restores exact personal text on their question', async () => {
  const note = 'My thought <script>\nRecheck the small fraction.';
  const html = await questionWithReasoning({
    parts: [{ kind: 'text', text: 'one low, then low again' }],
    reasoning: { note, highlights: [highlight('stem:0', 14, 'low'), highlight('option:D', 0, 'Option')] },
  });
  assert.match(html, /Your answer · D[\s\S]+Not D\.[\s\S]+<h4[^>]*>Your note<\/h4>[\s\S]+My thought &lt;script&gt;\nRecheck the small fraction\.[\s\S]+<h3[^>]*>Teaching point/);
  assert.deepEqual(markedWords(html), ['low', 'Option']);
  assert.match(html, /one low, then <mark/);
  assert.equal(html.includes('<script>'), false);
  const empty = await questionWithReasoning({ reasoning: { note: '  ', highlights: [] } });
  assert.doesNotMatch(empty, /Your note|student-highlight/);
  const legacy = await questionWithReasoning({ teaching: null, reasoning: { note: 'My clue', highlights: [] } });
  assert.match(legacy, /Your note<\/h4>[\s\S]+My clue/);
});

test('student highlights retain their own identity when they overlap a decisive finding', async () => {
  const html = await questionWithReasoning({
    parts: [{ kind: 'text', text: 'The clue is right here.' }],
    distinction: { finding: { why: 'Explanation of the clue.', target: { kind: 'phrase', partIndex: 0, quote: 'clue is right' } }, counterfactual: null },
    reasoning: { note: '', highlights: [highlight('stem:0', 8, ' is right'), highlight('stem:0', 0, 'Bad')] },
  });
  assert.deepEqual(markedWords(html), [' is right']);
  assert.match(html, /<span data-finding-mark="true">clue<mark[^>]*> is right<\/mark><\/span>/);
  assert.match(html, /Show the decisive finding/);
});

test('original exam roots restore breaks, plain lab cells, lists, tables and matrix cells without marking other occurrences', async () => {
  const html = await questionWithReasoning({
    plainStem: true,
    parts: [{ kind: 'text', text: 'AA\nAA\nAA' }, { kind: 'text', text: 'Sodium: 40\nCalcium: 40' },
      { kind: 'list', ordered: false, items: [{ text: 'Same' }, { text: 'Same' }] },
      { kind: 'table', caption: 'Study data', headers: ['Change'], rows: [['Low'], ['Low']], rowHeaders: false }],
    matrix: { headers: ['X','Y'], rows: [{ label: 'B', cells: ['↑','↓'] }, { label: 'D', cells: ['↑','↑'] }] },
    reasoning: { note: '', highlights: [highlight('stem:0', 2, 'AA'), highlight('stem:1:cell:1:1', 0, '40'),
      highlight('stem:2:list:1', 0, 'Same'), highlight('stem:3:cell:1:0', 0, 'Low'), highlight('matrix:header:1', 0, 'Y'), highlight('option:D:cell:1', 0, '↑')] },
  });
  assert.deepEqual(markedWords(html), ['AA','40','Same','Low','Y','↑']);
  assert.match(html, /AA\n<mark[^>]*>AA<\/mark>\nAA/);
  assert.match(html, /Sodium: 40\nCalcium: <mark/);
  assert.match(html, /<span class="sr-only">increased<\/span>/);
});

test('the teaching point identifies the key beside an attempted miss, with just the row label for a matrix', async () => {
  const q = IN_PARTS.questions[1];
  const panelFor = async (question) => {
    const review = { ...IN_PARTS, questions: [IN_PARTS.questions[0], question, IN_PARTS.questions[2]] };
    const html = await blockPage(world({ review }))({ q: '2' });
    return html.match(/<section aria-label="Answer reasoning"[^>]*>(.*?)<\/section>/s)[1];
  };
  const standard = await panelFor(q);
  assert.match(standard, />Your answer · D\. Option D</);
  assert.match(standard, />Teaching point<\/h3>\s*<p[^>]*>Correct answer · B\. Option B<\/p>\s*<p[^>]*>The point of it\.<\/p>/);

  const matrix = await panelFor({ ...q, matrix: { headers: ['Value'], rows: [{ label: 'B', cells: ['High'] }, { label: 'D', cells: ['Low'] }] } });
  assert.match(matrix, />Correct answer · Row B</);
  assert.match(matrix, /href="#answer-matrix"[^>]*>See answer matrix</);
  assert.doesNotMatch(matrix, /Option B/);

  for (const chosen of [null, q.answer]) {
    const result = await panelFor({ ...q, chosen, correct: chosen === q.answer, teaching: { ...q.teaching, given: null } });
    assert.equal(result.split('Correct answer · B. Option B').length - 1, 1);
    assert.match(result, />Teaching point<\/h3>\s*<p[^>]*>The point of it\.<\/p>/);
  }
});

test('an editorial finding links to the specific original evidence and only its selected comparison', async () => {
  const base = IN_PARTS.questions[1];
  const fixture = (target, fields = {}, counterfactual = 'The readout would need to be lower.') => {
    const annotated = { ...base, ...fields, distinction: { finding: { target, why: 'The high readout is decisive.' }, counterfactual } };
    return blockPage(world({ review: { ...IN_PARTS, questions: [IN_PARTS.questions[0], annotated, IN_PARTS.questions[2]] } }))({ q: '2' });
  };
  const phrase = await fixture({ kind: 'phrase', partIndex: 1, quote: 'second' });
  assert.match(phrase, /href="#decisive-finding"[^>]*>Show the decisive finding</);
  assert.match(phrase, /id="decisive-finding"[^>]*aria-label="Decisive finding"/);
  assert.match(phrase, /Its <span data-finding-mark="true">second<\/span> paragraph/);
  assert.match(phrase, /href="#review-reasoning"[^>]*>Back to reasoning</);
  assert.match(phrase, /When would my answer be right\?<\/summary>.*The readout would need to be lower\./s);
  const matrix = await fixture({ kind: 'matrix', columnIndex: 0, rowLabel: 'B' }, {
    matrix: { headers: ['Value'], rows: [{ label: 'B', cells: ['High'] }, { label: 'D', cells: ['Low'] }] },
  });
  assert.match(matrix, /<td data-finding-mark="true"[^>]*>High<\/td>/);
  assert.doesNotMatch(matrix, /<td data-finding-mark="true"[^>]*>Low<\/td>/);
  const figure = await fixture({ kind: 'figure', figureIndex: 0, region: { x: 2, y: 4, width: 10, height: 15 } }, {
    figures: [{ src: '/exam/img/readout.svg', alt: 'Recorded readout' }],
  }, null);
  assert.match(figure, /<img[^>]*alt="Recorded readout"/);
  assert.match(figure, /left:2%;top:4%;width:10%;height:15%/);
  assert.doesNotMatch(figure, /When would my answer be right/);
});

test('a table finding preserves the original exhibit, labels the selected rows and marks only the selected measurements', async () => {
  const part = {
    kind: 'table', caption: 'Saturation (%)', headers: ['Site', 'Open', 'Closed', 'Repeat'],
    rows: [['Control', '72', '71', '71'], ['First site', '89', '38', '38'], ['Second site', '77', '70', '70']], rowHeaders: true,
  };
  const finding = { target: { kind: 'table', partIndex: 1, caption: part.caption, columns: ['Open', 'Closed'],
    rows: [{ label: 'First site', values: ['89', '38'] }, { label: 'Second site', values: ['77', '70'] }] },
    why: 'Compare the changes in the two sampling sites.' };
  const html = await questionWithReasoning({
    parts: [{ ...part, caption: 'Other exhibit' }, part],
    distinction: { finding, counterfactual: null },
    reasoning: { note: '', highlights: [highlight('stem:1:cell:1:2', 0, '38')] },
  });
  const evidence = html.match(/<section id="decisive-finding"[^>]*>(.*?)<\/section>/s)[1];
  assert.equal((html.match(/>Saturation \(%\)<\/caption>/g) || []).length, 1);
  assert.match(evidence, />Saturation \(%\)<\/caption>/);
  assert.ok(!evidence.includes('Other exhibit'));
  assert.match(evidence, /href="#review-reasoning"[^>]*>Back to reasoning</);
  assert.deepEqual([...evidence.matchAll(/<th scope="col"[^>]*>(.*?)<\/th>/gs)].map(m => m[1]), part.headers);
  assert.deepEqual([...evidence.matchAll(/<th scope="row" data-comparison-label="true"[^>]*>(.*?)<\/th>/gs)].map(m => m[1]), ['First site', 'Second site']);
  assert.deepEqual([...evidence.matchAll(/<td data-finding-mark="true"[^>]*>(.*?)<\/td>/gs)].map(m => m[1].replace(/<[^>]+>/g, '')), ['89', '38', '77', '70']);
  assert.deepEqual(markedWords(evidence), ['38']);
  assert.match(evidence, /<td data-finding-mark="true"[^>]*><mark[^>]*title="Your highlight"[^>]*>38<\/mark><\/td>/);
  assert.ok(evidence.includes('Control'), 'the untargeted control row remains in the original table');
});

test('browser traversal through a native finding link restores its question without adding a history entry', async () => {
  const saved = { window: globalThis.window, document: globalThis.document };
  const visit = suffix => new URL(at(BLOCK_ID, suffix), 'https://example.test');
  const writes = [], focused = [], scrolled = [];
  const listeners = new Map();
  const cleanups = [];
  globalThis.window = {
    location: visit('?show=wrong&q=2#question'),
    history: { replaceState: (data, title, href) => writes.push([data, title, href]) },
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name, fn) => { if (listeners.get(name) === fn) listeners.delete(name); },
  };
  globalThis.document = { getElementById: id => ({
    focus: () => focused.push(id), scrollIntoView: () => scrolled.push(id),
  }) };
  try {
    const page = blockPage(world({ review: IN_PARTS, useEffect: effect => { cleanups.push(effect()); } }));
    await page({ show: 'wrong', q: '2' });
    window.location.hash = '#decisive-finding';
    listeners.get('popstate')({ state: null });
    assert.deepEqual(writes, [[null, '', window.location.href]]);
    assert.deepEqual(focused, ['question-title', 'decisive-finding']);
    assert.deepEqual(scrolled, ['question']);
    window.location = visit('?show=wrong&q=3#review-reasoning');
    listeners.get('popstate')({ state: null });
    assert.equal(writes[1][2], window.location.href);
    assert.equal(focused.length, 2, 'wait for the restored question to render before moving focus');
    listeners.get('popstate')({ state: { router: true } });
    assert.equal(writes.length, 2, 'leave router-managed entries intact');
  } finally {
    for (const cleanup of cleanups) cleanup?.();
    Object.assign(globalThis, saved);
  }
  assert.equal(listeners.size, 0);
});

test('only an explicit Finish on the last missed question ends a missed-review pass', async () => {
  const page = blockPage(world({ review: IN_PARTS }));
  const first = await page({ show: 'wrong' });
  assert.doesNotMatch(first, /method="post"/);
  const last = await page({ show: 'wrong', q: '3' });
  assert.equal((last.match(/method="post"/g) ?? []).length, 2, 'top and bottom Finish actions');
  assert.ok(last.includes(`action="/api/block/${BLOCK_ID}/missed-review"`));
  assert.match(last, /type="hidden"[^>]*name="question"[^>]*value="3"/);
  assert.match(last, /type="hidden"[^>]*name="version"[^>]*value="0"/);
  for (const query of [{ q: '3' }, { show: 'marked' }, { view: 'summary' }]) {
    assert.doesNotMatch(await page(query), /method="post"/);
  }
});

const realDocument = { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' };
const cursor = { question: 3, finished: false, version: 2, updatedAt: '2026-11-20T11:40:00Z' };

test('an actual missed-question document commits the displayed miss before HTML and shares its acknowledged writer with hydration', async () => {
  const w = world({ headers: realDocument, writeReply: { data: { status: 'saved', state: cursor } } });
  const page = blockPage(w);
  await page.metadata({ show: 'wrong', q: '3' });
  assert.equal(w.writes.length, 0, 'the title never moves a bookmark');
  const html = await page({ show: 'wrong', q: '3' });
  assert.equal(w.writes.length, 1);
  const [{ name, params }] = w.writes;
  assert.equal(name, 'save_missed_review_position');
  assert.deepEqual({ ...params, p_writer: null }, { p_block_id: BLOCK_ID, p_user_id: 'owner', p_question: 3, p_finished: false, p_version: 0,
    p_reports_start: reportCore.REPORTS_START, p_writer: null, p_sequence: 1 });
  assert.deepEqual(w.readerProps.initialVisit, { question: 3, writer: params.p_writer });
  assert.deepEqual(w.readerProps.review.missedReview, cursor);
  assert.match(html, /name="version"[^>]*value="2"/);
});

test('prefetch, prerender, metadata, RSC, summaries and out-of-filter links never write a server bookmark', async () => {
  for (const headers of [
    {}, { ...realDocument, purpose: 'prefetch' }, { ...realDocument, 'sec-purpose': 'prefetch;prerender' },
    { ...realDocument, 'x-moz': 'prefetch' }, { ...realDocument, rsc: '1' }, { ...realDocument, 'next-router-prefetch': '1' },
    { ...realDocument, 'next-router-segment-prefetch': '/_tree' }, { 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' },
  ]) {
    const w = world({ headers });
    await blockPage(w)({ show: 'wrong', q: '3' });
    assert.equal(w.writes.length, 0, JSON.stringify(headers));
  }
  const w = world({ headers: realDocument });
  for (const query of [{ show: 'wrong', q: '1' }, {}, { show: 'marked' }, { show: 'wrong', view: 'summary' }, { show: 'wrong', q: '3', save: 'conflict' }]) {
    await blockPage(w)(query);
  }
  assert.equal(w.writes.length, 0);
});

test('a stale cold navigation leaves the newer account bookmark intact, and a server outage allows hydration to retry', async () => {
  const newer = { ...cursor, question: 2, version: 10 };
  const conflict = world({ headers: realDocument, writeReply: { data: { status: 'conflict', state: newer } } });
  await blockPage(conflict)({ show: 'wrong', q: '3' });
  assert.equal(conflict.writes.length, 1, 'no forced reversion');
  assert.deepEqual(conflict.readerProps.review.missedReview, newer);
  assert.deepEqual(conflict.readerProps.initialVisit, { question: 3, writer: null });
  const unavailable = world({ headers: realDocument });
  await blockPage(unavailable)({ show: 'wrong', q: '3' });
  assert.equal(unavailable.readerProps.initialVisit, undefined);
});

test('one miss can finish immediately, and a perfect block can return to all questions', async () => {
  const responses = ITEMS.map((item) => ({ item_id: item.id, chosen: item.answer, marked: false }));
  const pageFor = (responses) => blockPage(world({
    review: core.buildBlockReview({ block: BLOCK, items: ITEMS, responses, activity: [] }),
  }));
  const perfect = await pageFor(responses)({ show: 'wrong' });
  assert.match(perfect, />You answered every question correctly\.</);
  assert.equal(linksOf(perfect).find((link) => link.text === 'Review all questions')?.href, at(BLOCK_ID, '#question'));
  assert.doesNotMatch(perfect, /<article|>Finish review</);
  const oneMiss = await pageFor([...responses.slice(0, 2), { ...responses[2], chosen: null }])({ show: 'wrong' });
  assert.match(oneMiss, />Missed question 1 of 1</);
  assert.match(navOf(oneMiss, 'Previous and next question'), />Finish review<\/button>/);
});

test('a multi-item marked set names its navigation in both directions', async () => {
  const review = core.buildBlockReview({
    block: BLOCK, items: ITEMS, responses: RESPONSES.map((response) => ({ ...response, marked: true })), activity: ACTIVITY,
  });
  const page = blockPage(world({ review }));
  assert.deepEqual(linksOf(navOf(await page({ show: 'marked' }), 'Previous and next question')).map((a) => a.text),
    ['Next marked question']);
  assert.deepEqual(linksOf(navOf(await page({ show: 'marked', q: '2' }), 'Previous and next question')).map((a) => a.text),
    ['Previous marked question', 'Finish review']);
});
// The explanation on the page: its headings in order, and its words.
const explanationOf = (html) => {
  const found = html.match(/<section aria-label="Explanation"[^>]*>(.*?)<\/section>/s);
  assert.ok(found, 'no explanation on the page');
  return {
    headings: [...found[1].matchAll(/<h[34][^>]*>(.*?)<\/h[34]>/g)].map((m) => m[1]),
    words: found[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
    html: found[1],
  };
};

test('the detailed option reference starts with the selected distractor, then the key and other options', async () => {
  const shown = explanationOf(await blockPage(world({ review: IN_PARTS }))({ q: '2' }));
  assert.deepEqual(shown.headings, ['Explanation', 'D. Option D', 'B. Option B', 'A. Option A', 'C. Option C', 'E. Option E']);
  assert.equal(shown.words,
    'Explanation D. Option D Your answer · Incorrect Not D. B. Option B Correct answer Why the key. '
    + 'A. Option A Not A &lt;b&gt;x&lt;/b&gt;. C. Option C Not C. E. Option E Not E.');
  // The parts are shown, and the plain text written from them is not shown as well.
  assert.ok(!shown.html.includes('The plain text of it'));
  assert.doesNotMatch(shown.html, /<b>/);
});

test('with no wrong answer to explain first, the option reference shows the key and every other option', async () => {
  const blank = explanationOf(await blockPage(world({ review: IN_PARTS }))({ q: '3' }));
  assert.deepEqual(blank.headings, ['Explanation', 'C. Option C', 'A. Option A', 'B. Option B', 'D. Option D', 'E. Option E']);
  assert.equal(blank.words, 'Explanation C. Option C Correct answer Why C. A. Option A Not A. B. Option B Not B. D. Option D Not D. E. Option E Not E.');
  // An explanation that is not in parts is shown as its paragraphs, as before.
  const plain = explanationOf(await blockPage(world({ review: IN_PARTS }))({ q: '1' }));
  assert.deepEqual(plain.headings, ['Explanation']);
  assert.equal(plain.words, 'Explanation Why A');
});

test('a correct percentage choice keeps its exact wording and one combined status above its rationale', async () => {
  const item = { ...ITEMS[1], options: ['20%', '40%', '50%', '60%', '80%'].map((value, i) => ({
    label: 'ABCDE'[i], text: value + ' from W',
  })), parts: PARTS };
  const review = core.buildBlockReview({
    block: BLOCK, items: [ITEMS[0], item, ITEMS[2]], activity: ACTIVITY,
    responses: [{ item_id: item.id, chosen: 'B' }],
  });
  const shown = explanationOf(await blockPage(world({ review }))({ q: '2' }));
  assert.deepEqual(shown.headings, ['Explanation', 'B. 40% from W', 'A. 20% from W', 'C. 50% from W', 'D. 60% from W', 'E. 80% from W']);
  assert.match(shown.words, /B\. 40% from W Your answer · Correct Why the key\./);
  assert.doesNotMatch(shown.words, /Correct answer/);
});

test('editorial labels identify long responses and disclose their original wording only in the corresponding row', async () => {
  const original = '“Can we arrange delivery of your usual pen before tonight’s dose?”';
  const other = '“Can we wait until tomorrow’s appointment, then discuss this together?”';
  const opts = IN_PARTS.questions[1].options.map(o =>
    o.label === 'B' ? { ...o, text: original, reviewLabel: 'Confirm delivery before the next dose' }
      : o.label === 'C' ? { ...o, text: other } : o);
  const shown = explanationOf(await questionWithReasoning({ options: opts }));
  assert.ok(shown.headings.includes('B. Confirm delivery before the next dose'));
  assert.ok(shown.headings.includes('C. ' + other));
  assert.deepEqual([...shown.html.matchAll(/<details\b[^>]*>(.*?)<\/details>/gs)].map(m =>
    m[1].replace(/<[^>]*>/g, '').trim()), ['Original wording for option B' + original]);
  assert.equal(shown.html.split(original).length - 1, 1);
  assert.doesNotMatch(shown.html, /<details[^>]* open/);
});

test('deep matrix headings pair each value with its original column and keep legacy wording for incomplete rows', async () => {
  const rows = [
    { label: 'A', text: 'Both increase', cells: ['↑', '↑'] },
    { label: 'B', text: 'First increases', cells: ['↑', '↓'] },
    { label: 'C', text: 'An older response without two stored cells', cells: ['↓'] },
  ];
  const review = core.buildBlockReview({
    block: BLOCK, responses: RESPONSES, activity: ACTIVITY, items: [ITEMS[0], {
      ...ITEMS[1], optionHeaders: ['Cardiac output', 'Vascular resistance'], options: rows, parts: PARTS,
    }, ITEMS[2]],
  });
  const shown = explanationOf(await blockPage(world({ review }))({ q: '2' }));
  assert.deepEqual(shown.headings, ['Explanation', 'B. Cardiac output: increased; Vascular resistance: decreased',
    'A. Cardiac output: increased; Vascular resistance: increased', 'C. An older response without two stored cells']);
  assert.ok(!shown.words.includes('Your answer'), 'do not assign the retired D choice to another row');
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
    '@/lib/exam/block-review-core': core,
    '@/components/site/SiteChrome': {},
    '@/lib/exam/report-core': reportCore,
    '@/lib/exam/report-labels': { LABELS: {} },
    '@/lib/exam/report-words': { tallyWords: () => '' },
    './ReportPractice': {},
    './StartTenQuestions': { StartTenQuestions: () => null },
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
