// A finished study block, opened again, on the built site and the real
// database: /dashboard/blocks/<id>, the list at /dashboard/blocks, and the
// address the exam screen sends its recordings to.
//
// The unit tier holds the rules (test/unit/block-review-core.test.mjs), which
// rows the loader reads (block-review-loader.test.mjs) and what the pages say
// (block-review-page.test.mjs). What it cannot see is the real database: whose
// block a signed-in request is allowed to open, and whether a recording made
// on the exam screen arrives and is shown. So this file writes blocks of its
// own with the service key and asks for the pages as a browser would, and its
// last test runs the whole chain in a browser: screen, request, database, page.
//
// The page holds the key and the explanations, so the load-bearing assertions
// are the 404s: another account's block, a block that is still open and an
// exam block are not there, and their questions are not in the response.
//
// It needs supabase/migrations/20261116000000_block_activity.sql in the
// database the web tier uses. It sends no email, and it removes every row it
// writes (a block's recordings go with the block).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, forgetHistory, haveEnv } from './session.mjs';
import { ACTIVITY_START } from '../../lib/exam/activity-core.ts';
import { LABELS } from '../../lib/exam/report-labels.ts';

// This file's OWN two users: see the warning in session.mjs.
const OWNER = 'firstpass-blockreview-test@mailinator.com';
const OTHER = 'firstpass-blockreview-other-test@mailinator.com';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
// Nothing recorded is shown for a block that began before this instant
// (lib/exam/block-review-core.ts), so the blocks whose record this file
// reads back begin after it, whenever it is set to be.
const RECORDING = Date.parse(ACTIVITY_START);

const rest = (path, init = {}) => fetch(`${URL_}/rest/v1/${path}`, {
  ...init,
  headers: {
    apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json',
    Prefer: 'return=representation', ...(init.headers ?? {}),
  },
});

async function insert(table, rows) {
  const res = await rest(table, { method: 'POST', body: JSON.stringify(rows) });
  const text = await res.text();
  assert.ok(res.ok, `could not write ${table}: ${res.status} ${text.slice(0, 240)}`);
  return JSON.parse(text);
}

async function rowsOf(path) {
  const res = await rest(path);
  const text = await res.text();
  assert.ok(res.ok, `could not read ${path}: ${res.status} ${text.slice(0, 240)}`);
  return JSON.parse(text);
}

const get = (path, cookie) => fetch(`${BASE}${path}`, { redirect: 'manual', headers: cookie ? { cookie } : {} });

async function record(blockId, cookie, body) {
  const res = await fetch(`${BASE}/api/block/${blockId}/activity`, {
    method: 'PATCH', redirect: 'manual',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* the assertion reports the text */ }
  return { status: res.status, json, text };
}

// What a reader sees: no scripts, no markup, entities read back.
const textOf = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

const studyBlock = (userId, questions, start, over = {}) => ({
  user_id: userId, mode: 'study', size: questions.length, seconds: questions.length * 90, status: 'ended',
  item_ids: questions.map((q) => q.id),
  started_at: new Date(start).toISOString(),
  ended_at: new Date(start + 15 * MIN).toISOString(),
  ...over,
});

// None of these questions' option texts is in the response. Short options
// ("Yes", a number) are left out: they are on any page.
function holdsNoneOf(html, questions, what) {
  for (const q of questions) {
    for (const option of q.options) {
      if (option.text.length >= 12) assert.ok(!html.includes(option.text), `${what}: an option of ${q.id} is in the response`);
    }
    assert.ok(!html.includes(q.stem.slice(0, 60)), `${what}: the stem of ${q.id} is in the response`);
  }
}

const fixture = {};
const reviewNotes = [
  'I chose the first finding. Next time I will compare the timing and the second result before committing. '.repeat(8).slice(0, 700),
  'One\ntwo\nthree\nfour\nfive\nsix',
  'Compare the timing.',
];

before(async () => {
  if (!haveEnv) return;
  // Signing in clears each account's history, so the rows are written after it.
  fixture.ownerCookie = await sessionFor(OWNER);
  fixture.otherCookie = await sessionFor(OTHER);
  const owner = await userIdFor(OWNER);
  fixture.owner = owner;

  // Questions with options B and D: the first one's recorded history is
  // "B, then D".
  // An option that is a row of a table is shown with the names of its
  // columns, not as it is stored, so the questions here have plain options:
  // what this file expects to read, and expects not to read, is the stored text.
  const bank = (await rowsOf('items?select=id,answer,stem,options,option_headers,system,disciplines&status=eq.live&order=id&limit=200'))
    .filter((q) => !q.option_headers)
    .filter((q) => ['B', 'D'].every((label) => q.options.some((o) => o.label === label)));
  assert.ok(bank.length >= 40, 'the bank has fewer live questions with options B and D than this test uses');

  const now = Date.now();
  const done = bank.slice(0, 10);
  const open = bank.slice(10, 20);
  const exam = bank.slice(20, 40);
  const [finished, active] = await insert('blocks', [
    studyBlock(owner, done, Math.max(now - 3 * HOUR, RECORDING + MIN)),
    studyBlock(owner, open, now - 1 * HOUR, { status: 'active', ended_at: null }),
  ]);
  const dayStart = now - 30 * HOUR;
  const [day] = await insert('exam_sessions', [{
    user_id: owner, status: 'completed', block_count: 14, block_size: 20, block_seconds: 1800,
    day_seconds: 28800, tutorial_seconds: 300, current_block_index: 14, completed_block_count: 14,
    break_milliseconds_remaining: 0, version: 20,
    started_at: new Date(dayStart).toISOString(),
    day_deadline_at: new Date(dayStart + 8 * HOUR).toISOString(),
    phase_started_at: new Date(dayStart + 8 * HOUR).toISOString(),
    phase_deadline_at: new Date(dayStart + 8 * HOUR).toISOString(),
    ended_at: new Date(dayStart + 8 * HOUR).toISOString(),
  }]);
  const [examBlock] = await insert('blocks', [{
    user_id: owner, mode: 'exam', exam_session_id: day.id, block_index: 1, size: 20, seconds: 1800,
    item_ids: exam.map((q) => q.id), status: 'ended',
    started_at: new Date(dayStart + 5 * MIN).toISOString(),
    deadline_at: new Date(dayStart + 35 * MIN).toISOString(),
    ended_at: new Date(dayStart + 30 * MIN).toISOString(),
  }]);

  // Question 1: answered B, then D, and open for 84 seconds. Question 2:
  // answered with its key. The other eight were left blank.
  await insert('responses', [
    { block_id: finished.id, item_id: done[0].id, chosen: 'D', study_reasoning: { note: reviewNotes[0] } },
    { block_id: finished.id, item_id: done[1].id, chosen: done[1].answer, study_reasoning: { note: reviewNotes[1] } },
    { block_id: finished.id, item_id: done[2].id, chosen: null, study_reasoning: { note: reviewNotes[2] } },
  ]);
  await insert('block_item_activity', [{
    block_id: finished.id, item_id: done[0].id, rev: 3, seconds_open: 84,
    visits: [[0, 84]], answers: [[12, 'B'], [40, 'D']], marks: [],
    struck: 0, highlights: 0, has_note: false, lab_opens: 0, calc_opens: 0,
  }]);

  Object.assign(fixture, { done, open, exam, finished, active, examBlock });
});

after(async () => {
  if (!haveEnv) return;
  await forgetHistory(OWNER);
  await forgetHistory(OTHER);
});

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// An option of a question, as the page prints it: its letter, its words, and
// the marks beside it.
const optionLine = (q, label, marks) => `${label}. ${q.options.find((o) => o.label === label).text} ${marks}`;

test('the owner\'s finished block: one question at a time, what was answered, how long it was open, and the answers it went through', { skip }, async () => {
  const res = await get(`/dashboard/blocks/${fixture.finished.id}`, fixture.ownerCookie);
  const html = await res.text();
  const text = textOf(html);
  assert.equal(res.status, 200, text.slice(0, 300));
  const [first, second, third] = fixture.done;
  const correct = (first.answer === 'D' ? 1 : 0) + 1;
  for (const expected of [
    'Study block',
    `${correct} of 10 correct`,
    'Question 1 of 10',
    first.answer === 'D' ? 'Correct' : 'Incorrect',
    'Changed answer: B, then D',
    'Time open: 1:24',
    // The answer given and the key, marked on the options themselves.
    first.answer === 'D'
      ? optionLine(first, 'D', 'Your answer Correct answer')
      : optionLine(first, 'D', 'Your answer'),
    optionLine(first, first.answer, 'Correct answer'),
    // The question's system, read from its own row and named as the report names it.
    LABELS.systems[first.system],
    'Over 90 seconds (0)',
    'Changed answer (1)',
    'Missed (',
    'Next: question 2',
  ]) {
    assert.ok(text.includes(expected), `the block's page does not say "${expected}". It says: ${text.slice(0, 1600)}`);
  }
  assert.ok(LABELS.systems[first.system], `the bank's system "${first.system}" has no name`);
  // The rail names every question of the block and its result.
  for (const label of [
    `Question 1: ${first.answer === 'D' ? 'correct' : 'incorrect'}`, 'Question 2: correct',
    'Question 3: not answered', 'Question 10: not answered',
  ]) {
    assert.ok(html.includes(`aria-label="${label}"`), `the rail does not name "${label}"`);
  }
  // One question is on the page. The others are a link away.
  assert.ok(!text.includes('Question 2 of 10'));
  assert.ok(!text.includes(optionLine(second, second.answer, 'Your answer Correct answer')));
  assert.ok(!text.includes('Time on each question is recorded from'), 'a block with a time says recording had not begun');
  // No question has an approved explanation, so the page says nothing about one.
  assert.doesNotMatch(text, /[Ee]xplanation/);
  assert.match(res.headers.get('cache-control') ?? '', /no-store|private/, 'a private page may be kept by a cache');

  const next = await get(`/dashboard/blocks/${fixture.finished.id}?q=2`, fixture.ownerCookie);
  const nextText = textOf(await next.text());
  assert.equal(next.status, 200);
  for (const expected of [
    'Question 2 of 10', optionLine(second, second.answer, 'Your answer Correct answer'),
    'Previous: question 1', 'Next: question 3',
  ]) {
    assert.ok(nextText.includes(expected), `question 2's page does not say "${expected}". It says: ${nextText.slice(0, 1600)}`);
  }
  assert.ok(!nextText.includes('Changed answer: B, then D'), 'question 1 is on question 2\'s page');

  // A question left blank: its key is marked, and nothing is marked as given.
  const blank = textOf(await (await get(`/dashboard/blocks/${fixture.finished.id}?show=wrong&q=3`, fixture.ownerCookie)).text());
  assert.ok(blank.includes('Question 3 of 10') && blank.includes('Not answered'));
  assert.ok(blank.includes(optionLine(third, third.answer, 'Correct answer')));
  assert.ok(!blank.includes('Your answer'));
});

test('another account asking for the same page is told there is no such page', { skip }, async () => {
  const res = await get(`/dashboard/blocks/${fixture.finished.id}`, fixture.otherCookie);
  const html = await res.text();
  assert.equal(res.status, 404);
  holdsNoneOf(html, fixture.done, 'another account');
  assert.ok(!html.includes(reviewNotes[0].slice(0, 40)), 'another account received the student note');
  assert.ok(!html.includes('Changed answer: B, then D'));
});

test('nobody signed in is sent to sign in, and is given nothing of the block', { skip }, async () => {
  const res = await get(`/dashboard/blocks/${fixture.finished.id}`);
  assert.ok([302, 303, 307, 308].includes(res.status), `status ${res.status}`);
  assert.match(res.headers.get('location') ?? '', /\/login/);
  holdsNoneOf(await res.text(), fixture.done, 'signed out');
});

test('the owner\'s block that is still open is not there, and none of its questions is sent', { skip }, async () => {
  const res = await get(`/dashboard/blocks/${fixture.active.id}`, fixture.ownerCookie);
  const html = await res.text();
  assert.equal(res.status, 404);
  holdsNoneOf(html, fixture.open, 'an open block');
});

test('an exam block of the owner is not there', { skip }, async () => {
  const res = await get(`/dashboard/blocks/${fixture.examBlock.id}`, fixture.ownerCookie);
  const html = await res.text();
  assert.equal(res.status, 404);
  holdsNoneOf(html, fixture.exam, 'an exam block');
});

test('an address that is not a block id is not there', { skip }, async () => {
  for (const id of ['x', '00000000-0000-4000-8000-000000000000', `${fixture.finished.id}x`]) {
    const res = await get(`/dashboard/blocks/${encodeURIComponent(id)}`, fixture.ownerCookie);
    assert.equal(res.status, 404, id);
  }
});

test('a recording is stored for the block\'s owner, and for nobody else', { skip }, async () => {
  const first = fixture.open[0];
  const body = { items: [{
    itemId: first.id, rev: 1, visits: [[0, 20]], answers: [[5, 'B']], marks: [],
    struck: 0, highlights: 0, note: false, labs: 0, calc: 0,
  }] };
  const stored = () => rowsOf(`block_item_activity?select=item_id,rev,seconds_open,answers&block_id=eq.${fixture.active.id}`);

  const refused = await record(fixture.active.id, fixture.otherCookie, body);
  assert.equal(refused.status, 404, refused.text.slice(0, 200));
  assert.deepEqual(await stored(), [], 'another account\'s recording was stored');

  const kept = await record(fixture.active.id, fixture.ownerCookie, body);
  assert.equal(kept.status, 200, kept.text.slice(0, 200));
  assert.deepEqual(kept.json, { ok: true, stored: 1 });
  assert.deepEqual(await stored(), [{ item_id: first.id, rev: 1, seconds_open: 20, answers: [[5, 'B']] }]);

  // A question that is not in the block is not stored, and the request is
  // still answered: recording never refuses in a way the exam screen would
  // have to handle.
  const stray = await record(fixture.active.id, fixture.ownerCookie, {
    items: [{ ...body.items[0], itemId: fixture.done[0].id }],
  });
  assert.equal(stray.status, 200, stray.text.slice(0, 200));
  assert.deepEqual(stray.json, { ok: true, stored: 0 });
  assert.equal((await stored()).length, 1);
});

test('deleting a block removes what was recorded for it', { skip }, async () => {
  // A block is 10, 20, 30 or 40 questions: the table refuses any other size.
  const questions = fixture.done;
  const [block] = await insert('blocks', [studyBlock(fixture.owner, questions, Date.now() - 10 * HOUR)]);
  await insert('block_item_activity', [{
    block_id: block.id, item_id: questions[0].id, rev: 1, seconds_open: 9,
    visits: [[0, 9]], answers: [], marks: [], struck: 0, highlights: 0, has_note: false, lab_opens: 0, calc_opens: 0,
  }]);
  await insert('block_activity', [{ block_id: block.id, ended_by: 'student', seconds_used: 9 }]);

  const gone = await rest(`blocks?id=eq.${block.id}`, { method: 'DELETE' });
  assert.ok(gone.ok, `could not delete the block: ${gone.status}`);
  assert.deepEqual(await rowsOf(`block_item_activity?select=item_id&block_id=eq.${block.id}`), []);
  assert.deepEqual(await rowsOf(`block_activity?select=block_id&block_id=eq.${block.id}`), []);
});

test('the dashboard and the list link the finished block, and only it', { skip }, async () => {
  const dashboard = await get('/dashboard', fixture.ownerCookie);
  const html = await dashboard.text();
  assert.equal(dashboard.status, 200);
  assert.ok(html.includes(`href="/dashboard/blocks/${fixture.finished.id}"`), 'the dashboard has no link to the finished block');
  assert.ok(html.includes('href="/dashboard/blocks"'), 'the dashboard has no link to the list of blocks');
  assert.ok(textOf(html).includes('All study blocks'));

  const list = await get('/dashboard/blocks', fixture.ownerCookie);
  const listHtml = await list.text();
  assert.equal(list.status, 200, textOf(listHtml).slice(0, 300));
  assert.ok(listHtml.includes(`href="/dashboard/blocks/${fixture.finished.id}"`));
  for (const block of [fixture.active, fixture.examBlock]) {
    assert.ok(!listHtml.includes(block.id), 'a block that cannot be reviewed is in the list');
  }
  assert.ok(textOf(listHtml).includes('10 questions'));

  const empty = await get('/dashboard/blocks', fixture.otherCookie);
  const emptyText = textOf(await empty.text());
  assert.equal(empty.status, 200);
  assert.ok(emptyText.includes('No finished study blocks yet.'), emptyText.slice(0, 300));
  assert.ok(!emptyText.includes('10 questions'), 'another account\'s block is in the list');

  const signedOut = await get('/dashboard/blocks');
  assert.ok([302, 303, 307, 308].includes(signedOut.status), `status ${signedOut.status}`);
});

// The only test that runs the whole chain: the exam screen makes a record,
// the request carries it, the database keeps it, and the page shows it.
// A phone, and a small one: the rail and what is above it fill most of the
// screen, so a link that landed on the top of the page would begin every
// question with a scroll. And the page keeps its path while its question
// changes, so its title is what says that it changed.
test('on a phone, Next and the rail land on their question, and the tab names it', { skip, timeout: 60_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 } });
  await context.addCookies(fixture.ownerCookie.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const id = fixture.finished.id;
  const headingTop = () => page.evaluate(() => Math.round(document.querySelector('main article h2').getBoundingClientRect().top));
  try {
    await page.goto(`${BASE}/dashboard/blocks/${id}`);
    assert.equal(await page.title(), 'Question 1 of 10 · Study block | firstpass');
    await page.click('main nav[aria-label="Previous and next question"] a');
    await page.waitForURL(`${BASE}/dashboard/blocks/${id}?q=2#question`);
    await page.waitForFunction(() => document.querySelector('main article h2')?.textContent === 'Question 2 of 10');
    await page.waitForFunction(() => document.title === 'Question 2 of 10 · Study block | firstpass');
    await page.waitForTimeout(500);
    const top = await headingTop();
    assert.ok(top >= 0 && top <= 80, `question 2's heading is ${top}px from the top of the screen`);

    // The rail lands on its question too.
    await page.click('main nav[aria-label="Questions of this block"] a[aria-label^="Question 7:"]');
    await page.waitForURL(`${BASE}/dashboard/blocks/${id}?q=7#question`);
    await page.waitForFunction(() => document.querySelector('main article h2')?.textContent === 'Question 7 of 10');
    await page.waitForTimeout(500);
    const railTop = await headingTop();
    assert.ok(railTop >= 0 && railTop <= 80, `question 7's heading is ${railTop}px from the top of the screen`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'the page scrolls sideways');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('the dashboard resumes the exact second miss in a fresh browser and repeats an explicitly finished pass', { skip, timeout: 90_000 }, async () => {
  const questions = fixture.done;
  const misses = new Set([2, 5, 7, 10]);
  const [block] = await insert('blocks', [studyBlock(fixture.owner, questions,
    Math.max(Date.now() - 15 * MIN, Date.parse(fixture.finished.ended_at)))]);
  const contexts = [];
  async function openDashboard() {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    contexts.push(context);
    await context.addCookies(fixture.ownerCookie.split('; ').map(pair => {
      const at = pair.indexOf('=');
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
    }));
    const page = await context.newPage();
    await (await context.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 20 } });
    await page.goto(`${BASE}/dashboard`);
    await page.getByRole('region', { name: 'Last study block' }).waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '20px');
    return page;
  }
  async function atMiss(page, original, position) {
    const article = page.locator('#question');
    await article.getByRole('heading', { name: `Question ${original} of 10`, exact: true }).waitFor();
    await article.getByText(`Missed question ${position} of 4`, { exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('show'), 'wrong');
    assert.equal(new URL(page.url()).pathname, `/dashboard/blocks/${block.id}`);
  }
  try {
    await insert('responses', questions.map((q, index) => ({
      block_id: block.id, item_id: q.id,
      chosen: misses.has(index + 1) ? q.options.find(o => o.label !== q.answer).label : q.answer,
    })));
    const first = await openDashboard();
    await first.getByRole('region', { name: 'Last study block' }).getByRole('link', { name: 'Review 4 missed questions', exact: true }).click();
    await atMiss(first, 2, 1);
    await first.getByRole('link', { name: 'Next missed question', exact: true }).click();
    await atMiss(first, 5, 2);
    await first.getByRole('link', { name: 'Back to dashboard', exact: true }).click();
    await first.waitForURL(`${BASE}/dashboard`);
    await contexts.pop().close();

    // Only the owner's authentication cookie is reintroduced. No review URL,
    // sessionStorage, localStorage or browser history is carried across.
    const next = await openDashboard();
    const card = next.getByRole('region', { name: 'Last study block' });
    const resume = card.getByRole('link', { name: 'Resume missed review', exact: true });
    await card.getByText('6 of 10 correct', { exact: true }).waitFor();
    await card.getByText('Missed question 2 of 4', { exact: true }).waitFor();
    const bounds = await resume.boundingBox();
    assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 720, 'resume is visible without scrolling');
    await resume.click();
    await atMiss(next, 5, 2);
    assert.equal(new URL(next.url()).searchParams.get('q'), '5');
    for (const [original, position] of [[7, 3], [10, 4]]) {
      await next.getByRole('link', { name: 'Next missed question', exact: true }).click();
      await atMiss(next, original, position);
    }
    await next.getByRole('button', { name: 'Finish review', exact: true }).click();
    await next.waitForURL(`${BASE}/dashboard`);
    await card.getByText('6 of 10 correct', { exact: true }).waitFor();
    await card.getByText('Review finished · 4 missed questions', { exact: true }).waitFor();
    await card.getByRole('link', { name: 'Review misses again', exact: true }).click();
    await atMiss(next, 2, 1);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
    const gone = await rest(`blocks?id=eq.${block.id}&user_id=eq.${fixture.owner}`, { method: 'DELETE' });
    assert.ok(gone.ok, `could not remove this test's block: ${gone.status}`);
  }
});

test('long notes preview four rendered lines and disclose the exact note by keyboard', { skip, timeout: 60_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    await context.addCookies(fixture.ownerCookie.split('; ').map(pair => {
      const at = pair.indexOf('=');
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
    }));
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 20 } });
    for (const [index, text] of reviewNotes.entries()) {
      await page.goto(`${BASE}/dashboard/blocks/${fixture.finished.id}?q=${index + 1}#question`);
      const section = page.getByRole('region', { name: 'Your note' });
      const para = section.locator('p');
      assert.equal(await para.textContent(), text);
      if (index === 2) {
        assert.equal(await section.getByRole('button').count(), 0, 'short note should be fully visible');
        assert.equal(await para.evaluate(p => p.scrollHeight <= p.clientHeight + 1), true);
      } else {
        const toggle = section.getByRole('button');
        await toggle.waitFor();
        assert.equal(await toggle.innerText(), 'Show full note');
        assert.equal(await toggle.getAttribute('aria-controls'), await para.getAttribute('id'));
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(await para.evaluate(p => Math.round(p.clientHeight / parseFloat(getComputedStyle(p).lineHeight))), 4);
        await toggle.focus();
        await page.keyboard.press('Enter');
        await section.getByRole('button', { name: 'Show less' }).waitFor();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        assert.equal(await para.evaluate(p => p.scrollHeight <= p.clientHeight + 1), true);
        await page.keyboard.press('Space');
        await section.getByRole('button', { name: 'Show full note' }).waitFor();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      }
    }
  } finally { await context.close(); }
});

// The authenticated page already has this completed block. Its links stay
// shareable and keyboard-accessible while navigation uses those same rows.
test('a completed review changes questions locally and restores the previous question on Back', { skip, timeout: 60_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1024 } });
  await context.addCookies(fixture.ownerCookie.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  }));
  const page = await context.newPage();
  const ahead = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/dashboard/blocks/') && url.searchParams.has('_rsc')) ahead.push(url.searchParams.get('q'));
  });
  try {
    await page.goto(`${BASE}/dashboard/blocks/${fixture.finished.id}?q=4`);
    await page.waitForSelector('main nav[aria-label="Questions of this block"] a[aria-current="true"]');
    await page.getByRole('link', { name: 'Next: question 5' }).click();
    await page.waitForFunction(() => document.querySelector('#question-title')?.textContent === 'Question 5 of 10');
    assert.match(await page.title(), /Question 5 of 10/);
    await page.keyboard.press('ArrowRight');
    await page.waitForURL(url => url.searchParams.get('q') === '6' && url.hash === '#question');
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('#question-title')?.textContent === 'Question 5 of 10');
    assert.deepEqual(ahead, [], 'review navigation requested a second copy of the block');
  } finally {
    await context.close();
  }
});

test('in a browser, from the exam screen to the page', { skip, timeout: 120_000 }, async () => {
  // One study block can be open at a time, and the exam screen would resume
  // the one this file wrote.
  const cleared = await rest(`blocks?user_id=eq.${fixture.owner}&status=eq.active`, { method: 'DELETE' });
  assert.ok(cleared.ok, `could not remove the open block: ${cleared.status}`);

  const context = await browser.newContext({ viewport: { width: 1280, height: 1024 } });
  await context.addCookies(fixture.ownerCookie.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  }));
  const page = await context.newPage();
  const errors = [], grades = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && path.endsWith('/end')) grades.push(path);
  });
  try {
    await page.goto(`${BASE}/exam?size=10`);
    await page.waitForSelector('#beginBlock');
    // The dashboard's first button lands here: through the exam's redirect,
    // the start screen confirms the block that was asked for.
    assert.deepEqual(await page.evaluate(() => ({
      focus: document.activeElement.id,
      button: document.getElementById('beginBlock').textContent,
      chosen: document.querySelector('input[name="blockSize"]:checked').value,
      studyFirst: document.getElementById('beginBlock').getBoundingClientRect().top < document.getElementById('beginExam').getBoundingClientRect().top,
    })), { focus: 'beginBlock', button: 'Begin 10-question block', chosen: '10', studyFirst: true });
    await page.check('input[name="blockSize"][value="10"]');
    await page.click('#beginBlock');
    await page.waitForSelector('.ITSStemText');
    const blockId = await page.evaluate(() => S1.state.get().blockId);
    assert.match(blockId, /^[0-9a-f-]{36}$/);

    await page.click('.ITSMCOptionMarker[value="A"]');
    await page.waitForTimeout(3000);
    await page.click('.ITSMCOptionMarker[value="B"]');
    await page.click('#EndBlock');
    await page.click('#modal button[data-action="end"]');
    const review = `/dashboard/blocks/${blockId}`;
    const receipt = `${BASE}${review}?view=summary`;
    await page.waitForURL(receipt);
    const score = await page.getByRole('heading', { level: 1 }).innerText();
    assert.match(score, /^[01] of 10 correct$/);

    // The record is sent as the block ends, and nothing on the screen waits
    // for it. So this waits for the row.
    const deadline = Date.now() + 15_000;
    let rows = [];
    while (Date.now() < deadline) {
      rows = await rowsOf(`block_item_activity?select=item_id,seconds_open,answers&block_id=eq.${blockId}`);
      if (rows.length && rows[0].answers.length === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(rows.length, 1, 'the record of question 1 did not arrive');
    assert.deepEqual(rows[0].answers.map(([, letter]) => letter), ['A', 'B']);
    assert.ok(rows[0].seconds_open >= 3, `question 1 was open for 3 seconds and is recorded as ${rows[0].seconds_open}`);
    const [ending] = await rowsOf(`block_activity?select=ended_by,seconds_used&block_id=eq.${blockId}`);
    assert.equal(ending?.ended_by, 'student');
    assert.ok(ending.seconds_used >= 3);

    // The block was begun a moment ago. If that is before the instant
    // recording begins, the page would show none of its record, so the block
    // is moved past that instant. Nothing but its two times changes.
    const [taken] = await rowsOf(`blocks?select=started_at&id=eq.${blockId}`);
    if (Date.parse(taken.started_at) < RECORDING) {
      const moved = await rest(`blocks?id=eq.${blockId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          started_at: new Date(RECORDING + MIN).toISOString(),
          ended_at: new Date(RECORDING + 2 * MIN).toISOString(),
        }),
      });
      assert.ok(moved.ok, `could not move the block past the start of recording: ${moved.status}`);
    }

    // For a person to look at the finished-block panel: BLOCK_END_SHOT names
    // a file to save a picture of it to. Nothing is saved unless it is set.
    if (process.env.BLOCK_END_SHOT) await page.screenshot({ path: process.env.BLOCK_END_SHOT });
    // Nine blanks guarantee a missed-question set regardless of the random
    // first question's key. The full set still opens the original first item.
    assert.equal(await page.getAttribute('#reviewBlock', 'href'), review + '?show=wrong#question');
    await page.getByText('Answer key', { exact: true }).first().click();
    assert.equal(await page.getByRole('link', { name: 'Review question 2', exact: true }).getAttribute('href'), review + '?q=2#question');
    await page.click('#reviewBlock');
    await page.waitForURL(`${BASE}${review}?show=wrong#question`);
    await page.waitForSelector('main article');
    await page.goBack();
    await page.waitForURL(receipt);
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), score);
    await page.reload();
    assert.equal(page.url(), receipt);
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), score);
    assert.deepEqual(grades, [`/api/block/${blockId}/end`], 'returning to the receipt must not grade again');
    await page.click('#reviewBlock');
    await page.waitForURL(`${BASE}${review}?show=wrong#question`);
    await page.getByRole('navigation', { name: 'Questions shown' }).getByRole('link', { name: 'All (10)' }).click();
    await page.waitForURL(`${BASE}/dashboard/blocks/${blockId}`);
    const first = await page.locator('main article').innerText();
    assert.ok(first.includes('Question 1 of 10'), first.slice(0, 300));
    assert.ok(first.includes('Changed answer: A, then B'), first.slice(0, 300));
    // At least the three seconds waited, and well under a minute.
    assert.match(first, /Time open: 0:(0[3-9]|[1-5]\d)/);
    // B was given: it is marked on its option.
    assert.match(await page.locator('main ul[aria-label="Answer options"] li', { hasText: 'Your answer' }).innerText(), /^B\. /);

    // The right arrow is Next and the left arrow is Previous.
    await page.keyboard.press('ArrowRight');
    await page.waitForURL(`${BASE}/dashboard/blocks/${blockId}?q=2#question`);
    await page.waitForFunction(() => document.querySelector('main article h2')?.textContent === 'Question 2 of 10');
    assert.equal(await page.getAttribute('main nav[aria-label="Questions of this block"] a[aria-current="true"]', 'aria-label'),
      'Question 2: not answered');
    await page.keyboard.press('ArrowLeft');
    await page.waitForURL(`${BASE}/dashboard/blocks/${blockId}?q=1#question`);
    await page.waitForFunction(() => document.querySelector('main article h2')?.textContent === 'Question 1 of 10');
    // With a modifier the key is the browser's: nothing moves.
    await page.keyboard.press('Shift+ArrowRight');
    await page.waitForTimeout(300);
    assert.equal(page.url(), `${BASE}/dashboard/blocks/${blockId}?q=1#question`);

    // The dashboard still leads to the same page.
    await page.goto(`${BASE}/dashboard`);
    await page.click(`a[href="/dashboard/blocks/${blockId}"]`);
    await page.waitForURL(`${BASE}/dashboard/blocks/${blockId}`);
    await page.waitForSelector('main article h2');
    // For a person to look at the page: BLOCK_REVIEW_SHOT names a file to
    // save a picture of it to. Nothing is saved unless it is set.
    if (process.env.BLOCK_REVIEW_SHOT) await page.screenshot({ path: process.env.BLOCK_REVIEW_SHOT, fullPage: true });
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
