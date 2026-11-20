// The dashboard's figures, on the built site and the real database.
//
// The unit tier holds the arithmetic (test/unit/progress-core.test.mjs). What
// it cannot see is whose rows the server reads and what it sends. So this file
// writes blocks of its own with the service key and asks for the page as a
// browser would.
//
// The load-bearing assertions are on the RESPONSE BODY: the page carries no
// question id, no stem and no right answer, and another account's numbers are
// not on it.
//
// It sends no email, and it removes every row it writes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, forgetHistory, haveEnv } from './session.mjs';
import { LABELS } from '../../lib/exam/report-labels.ts';
import { percentOf } from '../../lib/exam/report-core.ts';

// This file's OWN two users: see the warning in session.mjs.
const OWNER = 'firstpass-dashboard-test@mailinator.com';
const OTHER = 'firstpass-dashboard-other-test@mailinator.com';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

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

const get = (path, cookie) => fetch(`${BASE}${path}`, { redirect: 'manual', headers: cookie ? { cookie } : {} });

// What a reader sees: no scripts, no markup, entities read back.
const textOf = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

const wrongLetter = (q) => q.options.map((o) => o.label).find((label) => label !== q.answer);
const studyBlock = (userId, questions, start, over = {}) => ({
  user_id: userId, mode: 'study', size: questions.length, seconds: questions.length * 90, status: 'ended',
  item_ids: questions.map((q) => q.id),
  started_at: new Date(start).toISOString(),
  ended_at: new Date(start + 15 * MIN).toISOString(),
  ...over,
});
const words = (correct, given) => {
  const percent = percentOf(correct, given);
  return percent === null ? `${correct} of ${given}` : `${correct} of ${given} (${percent}%)`;
};

const fixture = {};

before(async () => {
  if (!haveEnv) return;
  // Signing in clears each account's history, so the rows are written after it.
  fixture.ownerCookie = await sessionFor(OWNER);
  fixture.otherCookie = await sessionFor(OTHER);
  const owner = await userIdFor(OWNER);

  const bankRes = await rest('items?select=id,answer,stem,options,system&status=eq.live&order=id&limit=50');
  const bank = await bankRes.json();
  assert.ok(bank.length >= 50, 'the bank has fewer live questions than this test uses');
  fixture.questions = bank;
  const countRes = await rest('items?select=id&status=eq.live&limit=1', { headers: { Prefer: 'count=exact' } });
  fixture.live = Number(countRes.headers.get('content-range').split('/')[1]);
  assert.ok(fixture.live >= 50);

  const now = Date.now();
  // Block A, five hours ago: questions 1 to 20. Twelve match the key, six do
  // not, and the last two have no answer.
  const a = bank.slice(0, 20);
  // Block B, three hours ago: questions 11 to 30. The first ten were in block
  // A and are all answered with the key this time; of the ten new ones, five
  // match and five do not.
  const b = bank.slice(10, 30);
  // Block C, two hours ago, abandoned: questions 31 to 40, all with the key.
  const c = bank.slice(30, 40);
  // A block left open six hours ago, before the others: questions 41 to 50,
  // three answered and one row with nothing chosen.
  const open = bank.slice(40, 50);
  const [blockA, blockB, blockC, blockOpen] = await insert('blocks', [
    studyBlock(owner, a, now - 5 * HOUR),
    studyBlock(owner, b, now - 3 * HOUR),
    studyBlock(owner, c, now - 2 * HOUR, { status: 'abandoned' }),
    studyBlock(owner, open, now - 6 * HOUR, { status: 'active', ended_at: null }),
  ]);
  fixture.openStarted = new Date(now - 6 * HOUR);
  await insert('responses', [
    ...a.slice(0, 12).map((q) => ({ block_id: blockA.id, item_id: q.id, chosen: q.answer })),
    ...a.slice(12, 18).map((q) => ({ block_id: blockA.id, item_id: q.id, chosen: wrongLetter(q) })),
    ...b.slice(0, 15).map((q) => ({ block_id: blockB.id, item_id: q.id, chosen: q.answer })),
    ...b.slice(15).map((q) => ({ block_id: blockB.id, item_id: q.id, chosen: wrongLetter(q) })),
    ...c.map((q) => ({ block_id: blockC.id, item_id: q.id, chosen: q.answer })),
    ...open.slice(0, 3).map((q) => ({ block_id: blockOpen.id, item_id: q.id, chosen: q.answer })),
    { block_id: blockOpen.id, item_id: open[3].id, chosen: null },
  ]);

  // First attempts: all of block A, and block B's ten new questions.
  const right = new Set([...a.slice(0, 12), ...b.slice(10, 15)].map((q) => q.id));
  fixture.bySystem = new Map();
  for (const q of bank.slice(0, 30)) {
    const row = fixture.bySystem.get(q.system) ?? { given: 0, correct: 0 };
    row.given += 1;
    if (right.has(q.id)) row.correct += 1;
    fixture.bySystem.set(q.system, row);
  }

  const res = await get('/dashboard', fixture.ownerCookie);
  fixture.html = await res.text();
  fixture.status = res.status;
  fixture.text = textOf(fixture.html);
});

after(async () => {
  if (!haveEnv) return;
  await forgetHistory(OWNER);
  await forgetHistory(OTHER);
});

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

const says = (expected) => assert.ok(fixture.text.includes(expected),
  `the dashboard does not say "${expected}". It says: ${fixture.text.slice(0, 2400)}`);

test('a new account is told where to start, and has no figures', { skip }, async () => {
  const res = await get('/dashboard', fixture.otherCookie);
  const html = await res.text();
  const text = textOf(html);
  assert.equal(res.status, 200, text.slice(0, 300));
  for (const expected of [
    'Start with 10 questions.',
    'Start 10 questions',
    'The 15-minute timer starts when you begin.',
    'Customize block',
    'Your numbers appear here after your first block.',
    'Your exam-day reports appear here.',
  ]) {
    assert.ok(text.includes(expected), `a new account's dashboard does not say "${expected}". It says: ${text.slice(0, 1200)}`);
  }
  assert.ok(html.includes('href="/exam/index.html?size=10&amp;start=study"'), 'the direct quick start address is missing');
  assert.doesNotMatch(text, /\d+ of \d+/, 'a new account is shown a count');
  assert.doesNotMatch(text, /By subject|Recent study blocks|Week by week|New to you/);
});

test('each question counts once, the first time it was given, and a blank counts against the percent', { skip }, () => {
  assert.equal(fixture.status, 200, fixture.text.slice(0, 300));
  // Block A: 12 of 20. Block B's ten new questions: 5 of 10. Its ten repeats,
  // all answered with the key, add nothing.
  says('All time 17 of 30 correct 57%');
  says('Last 7 days 17 of 30 correct 57%');
  assert.doesNotMatch(fixture.text, /27 of 40/, 'the repeats were counted again');
  assert.doesNotMatch(fixture.text, /17 of 28/, 'the blanks were left out');
});

test('the dashboard prints no count from which the size of the bank can be worked out', { skip }, () => {
  // Fifty questions are in one of the account's blocks. Neither the number of
  // live questions nor the number the account has not met is on the page
  // (Logan, 2026-11-17: the size of the bank is disclosed nowhere).
  assert.doesNotMatch(fixture.text, /New to you/);
  for (const n of [fixture.live, fixture.live - 50]) {
    assert.doesNotMatch(fixture.text, new RegExp(`(?<![\\d,.])${n.toLocaleString('en-US')}(?![\\d,])`), `the dashboard prints ${n}`);
  }
});

test('the abandoned block and the open block add nothing to any figure', { skip }, () => {
  assert.doesNotMatch(fixture.text, /27 of 40|30 of 50|20 of 40|40 of 40|20 of 33|10 of 10/);
});

test('every system of the first attempts is listed by its name with its counts', { skip }, () => {
  says('By subject');
  says('By system');
  for (const [system, row] of fixture.bySystem) {
    says(`${LABELS.systems[system] ?? system} ${words(row.correct, row.given)}`);
  }
  // A system the bank has and these thirty questions do not.
  if (fixture.bySystem.size < Object.keys(LABELS.systems).length) says('Not started');
});

test('recent study blocks show their own scores, newest first, and not the abandoned one', { skip }, () => {
  says('Recent study blocks');
  const second = fixture.text.indexOf('20 questions 15 of 20 correct (75%)');
  const first = fixture.text.indexOf('20 questions 12 of 20 correct (60%)');
  assert.ok(second !== -1 && first !== -1, `the two blocks are not listed with their scores: ${fixture.text.slice(0, 2400)}`);
  assert.ok(second < first, 'the newer block is not listed first');
  assert.doesNotMatch(fixture.text, /10 questions/);
});

test('the week of the two blocks has one row that adds up to all time', { skip }, () => {
  says('Week by week');
  assert.equal((fixture.text.match(/Week of [A-Z][a-z]{2} \d+ 17 of 30 \(57%\)/g) ?? []).length, 1, fixture.text.slice(0, 2400));
});

test('a block left open is what today is about', { skip }, () => {
  says('You have a block open.');
  says('A 10-question study block, started on');
  says('with 3 of 10 answered.');
  says('Resume your block');
  assert.doesNotMatch(fixture.text, /Start with 10 questions|Ready when you are/);
});

test('no question id, stem, option or right answer is in the page', { skip }, () => {
  for (const q of fixture.questions) {
    assert.ok(!new RegExp(`\\b${q.id}\\b`).test(fixture.html), `question id ${q.id} is in the page`);
    assert.ok(!fixture.html.includes(q.stem.slice(0, 60)), `the stem of ${q.id} is in the page`);
    for (const option of q.options) {
      if (option.text.length >= 12) assert.ok(!fixture.html.includes(option.text), `an option of ${q.id} is in the page`);
    }
  }
  assert.doesNotMatch(fixture.html, /"answer"\s*:/);
});

test('another account sees none of these numbers', { skip }, async () => {
  const text = textOf(await (await get('/dashboard', fixture.otherCookie)).text());
  assert.doesNotMatch(text, /17 of 30|15 of 20|12 of 20|You have a block open/);
});

test('the link to a ten-question block keeps its size through the exam\'s redirect', { skip }, async () => {
  const kept = await get('/exam?size=10', fixture.otherCookie);
  assert.equal(kept.status, 307);
  assert.equal(kept.headers.get('location'), '/exam/index.html?size=10');
  const quick = await get('/exam?size=10&start=study', fixture.otherCookie);
  assert.equal(quick.status, 307);
  assert.equal(quick.headers.get('location'), '/exam/index.html?size=10&start=study');
  // A plain request from "Customize block" reaches the usual setup.
  const study = await get('/exam?start=study', fixture.otherCookie);
  assert.equal(study.status, 307);
  assert.equal(study.headers.get('location'), '/exam/index.html?start=study');
  // Nothing but one of the four sizes, or that one word, is carried over.
  for (const query of ['', '?size=15', '?size=10&next=//elsewhere.example', '?size=10%0d%0aSet-Cookie:x=1', '?other=10', '?start=exam', '?start=study%0d%0aSet-Cookie:x=1']) {
    const res = await get(`/exam${query}`, fixture.otherCookie);
    assert.equal(res.status, 307, query);
    const expected = query.startsWith('?size=10&') ? '/exam/index.html?size=10' : '/exam/index.html';
    assert.equal(res.headers.get('location'), expected, query);
  }
});

// The other way round: the exam's start screen has a link back here, for a
// reader who decides against a block (js/launcher.js). The other account has
// no block open, so the exam shows it the start screen.
test('in a browser: the start screen\'s link comes back to the dashboard', { skip }, async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies(fixture.otherCookie.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  }));
  const page = await context.newPage();
  try {
    await page.goto(`${BASE}/exam?start=study`);
    await page.waitForSelector('#beginBlock');
    assert.equal(await page.innerText('#toDashboard'), 'Back to your dashboard');
    await page.click('#toDashboard');
    await page.waitForURL(`${BASE}/dashboard`);
    assert.equal(new URL(page.url()).pathname, '/dashboard');
    assert.equal(await page.locator('h1').count(), 1);
  } finally { await context.close(); }
});

test('signed out, the dashboard sends a visitor to sign in', { skip }, async () => {
  const res = await get('/dashboard');
  assert.ok(res.status >= 300 && res.status < 400, `status ${res.status}`);
  assert.match(res.headers.get('location') ?? '', /\/login/);
});

test('in a browser: nothing scrolls sideways at a phone\'s width, and the open block\'s date is the reader\'s own', { skip }, async () => {
  const zone = 'America/Los_Angeles';
  const theDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: zone })
    .format(fixture.openStarted);
  for (const width of [375, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 812 }, timezoneId: zone, locale: 'en-US' });
    await context.addCookies(fixture.ownerCookie.split('; ').map((pair) => {
      const at = pair.indexOf('=');
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
    }));
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}/dashboard`);
      await page.waitForFunction(() => !document.querySelector('main').innerText.includes('UTC'));
      assert.ok((await page.innerText('main')).includes(`started on ${theDate}`), `the open block's date is not ${theDate} at ${width}px`);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.equal(sideways, 0, `the dashboard scrolls sideways at ${width}px`);
      const bar = await page.evaluate(() => {
        const fill = document.querySelector('#by-subject')?.closest('section')?.querySelector('span[aria-hidden] > span');
        return fill ? fill.getBoundingClientRect().width : null;
      });
      assert.ok(bar === null || bar >= 0);
    } finally { await context.close(); }
  }
});
