// The exam-day report, on the built site and the real database.
//
// The unit tier holds the arithmetic (test/unit/report-core.test.mjs). What it
// cannot see is the part that matters most here: whose rows the server reads,
// and what it sends. So this file writes days of its own with the service
// key and asks for the pages as a browser would.
//
// The load-bearing assertions are on the RESPONSE BODY: a report carries no
// question id, no stem and no right answer, and another account gets nothing.
//
// It sends no email, and it removes every row it writes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, forgetHistory, haveEnv } from './session.mjs';
import { LABELS } from '../../lib/exam/report-labels.ts';

// This file's OWN two users: see the warning in session.mjs.
const OWNER = 'firstpass-exam-report-test@mailinator.com';
const OTHER = 'firstpass-exam-report-other-test@mailinator.com';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const MISSING = 'q-not-in-the-bank';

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

const get = (path, cookie) => fetch(`${BASE}${path}`, {
  redirect: 'manual',
  headers: cookie ? { cookie } : {},
});

// What a reader sees: no scripts, no markup, entities read back.
const textOf = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

const fixture = {};

const wrongLetter = (q) => q.options.map((o) => o.label).find((label) => label !== q.answer);

async function patch(path, body) {
  const res = await rest(path, { method: 'PATCH', body: JSON.stringify(body) });
  const text = await res.text();
  assert.ok(res.ok, `could not change ${path.split('?')[0]}: ${res.status} ${text.slice(0, 240)}`);
  assert.equal(JSON.parse(text).length, 1, `${path.split('?')[0]}: one row was to change`);
}

async function stored(table, id, columns) {
  const res = await rest(`${table}?select=${columns}&id=eq.${id}`);
  const rows = await res.json();
  assert.equal(rows.length, 1, `${table} ${id} is not there`);
  return rows[0];
}

function finishedDay(userId, start, over = {}) {
  return {
    user_id: userId, status: 'completed', block_count: 14, block_size: 20, block_seconds: 1800,
    day_seconds: 28800, tutorial_seconds: 300, current_block_index: 14, completed_block_count: 14,
    break_milliseconds_remaining: 0, version: 20,
    started_at: new Date(start).toISOString(),
    day_deadline_at: new Date(start + 8 * HOUR).toISOString(),
    phase_started_at: new Date(start + 8 * HOUR).toISOString(),
    phase_deadline_at: new Date(start + 8 * HOUR).toISOString(),
    ended_at: new Date(start + 8 * HOUR).toISOString(),
    ...over,
  };
}

function examBlock(userId, dayId, index, itemIds, start, end) {
  return {
    user_id: userId, mode: 'exam', exam_session_id: dayId, block_index: index, size: 20, seconds: 1800,
    item_ids: itemIds, status: 'ended',
    started_at: new Date(start).toISOString(),
    deadline_at: new Date(start + 30 * MIN).toISOString(),
    ended_at: new Date(end).toISOString(),
  };
}

// A day as it is stored when its student has gone: in block 1 with the block
// open, twelve of its twenty questions answered with the key, six with another
// letter and two not at all, and nothing has read the day since. The database
// lets a block be opened only while its clock runs, so the day is written as
// it stood five minutes into block 1, and its times are then moved back nine
// hours. That is past the end of its eight.
async function leftInBlockOne(userId) {
  const start = Date.now() - 10 * MIN;
  const [day] = await insert('exam_sessions', [finishedDay(userId, start, {
    status: 'block', current_block_index: 1, completed_block_count: 0, version: 1,
    break_milliseconds_remaining: 55 * MIN, ended_at: null,
    phase_started_at: new Date(start + 5 * MIN).toISOString(),
    phase_deadline_at: new Date(start + 35 * MIN).toISOString(),
  })]);
  const questions = fixture.questions.slice(0, 20);
  const [block] = await insert('blocks', [{
    ...examBlock(userId, day.id, 1, questions.map((q) => q.id), start + 5 * MIN, 0),
    status: 'active', ended_at: null,
  }]);
  await insert('responses', [
    ...questions.slice(0, 12).map((q) => ({ block_id: block.id, item_id: q.id, chosen: q.answer })),
    ...questions.slice(12, 18).map((q) => ({ block_id: block.id, item_id: q.id, chosen: wrongLetter(q) })),
  ]);
  const earlier = (iso) => new Date(Date.parse(iso) - 9 * HOUR).toISOString();
  await patch(`exam_sessions?id=eq.${day.id}`, {
    started_at: earlier(day.started_at), day_deadline_at: earlier(day.day_deadline_at),
    phase_started_at: earlier(day.phase_started_at), phase_deadline_at: earlier(day.phase_deadline_at),
  });
  await patch(`blocks?id=eq.${block.id}`, {
    started_at: earlier(block.started_at), deadline_at: earlier(block.deadline_at),
  });
  return { dayId: day.id, blockId: block.id };
}

before(async () => {
  if (!haveEnv) return;
  // Signing in clears each account's history, so the rows are written after it.
  fixture.ownerCookie = await sessionFor(OWNER);
  fixture.otherCookie = await sessionFor(OTHER);
  const owner = await userIdFor(OWNER);

  const bankRes = await rest('items?select=id,answer,stem,options,system&status=eq.live&order=id&limit=80');
  const bank = await bankRes.json();
  assert.ok(bank.length >= 80, 'the bank has fewer live questions than this test uses');
  // Every question any row below holds. None of them may be on a page.
  fixture.questions = bank;
  const one = bank.slice(0, 20);
  const two = bank.slice(20, 40);

  const now = Date.now();
  const start = now - 9 * HOUR;

  // A study block from an hour before the day: five of block 1's questions,
  // and five that are in no block of the day.
  await insert('blocks', [{
    user_id: owner, mode: 'study', size: 10, seconds: 900, status: 'ended',
    item_ids: [...one.slice(0, 5), ...bank.slice(60, 65)].map((q) => q.id),
    started_at: new Date(start - HOUR).toISOString(),
    ended_at: new Date(start - 50 * MIN).toISOString(),
  }]);

  // The finished day. Two blocks opened of fourteen.
  const [finished] = await insert('exam_sessions', [finishedDay(owner, start)]);
  fixture.finishedId = finished.id;
  fixture.finishedStart = new Date(start);
  const b1Start = start + 5 * MIN;                         // the whole five-minute tutorial
  const b1End = b1Start + 28 * MIN + 10 * 1000;            // closed by the student at 28:10
  const b2Start = b1End + 6 * MIN;                         // a six-minute break
  const [b1, b2] = await insert('blocks', [
    examBlock(owner, finished.id, 1, one.map((q) => q.id), b1Start, b1End),
    // Closed by the clock with nobody there: stamped three hours after its deadline.
    examBlock(owner, finished.id, 2, two.map((q) => q.id), b2Start, b2Start + 30 * MIN + 3 * HOUR),
  ]);
  // Block 1: fifteen match the key (the five seen before among them), three
  // do not, one row has nothing chosen, and the last question has no row.
  // Block 2: ten match and ten do not.
  const right = [...one.slice(0, 15), ...two.slice(0, 10)];
  await insert('responses', [
    ...one.slice(0, 15).map((q) => ({ block_id: b1.id, item_id: q.id, chosen: q.answer })),
    ...one.slice(15, 18).map((q) => ({ block_id: b1.id, item_id: q.id, chosen: wrongLetter(q) })),
    { block_id: b1.id, item_id: one[18].id, chosen: null },
    ...two.slice(0, 10).map((q) => ({ block_id: b2.id, item_id: q.id, chosen: q.answer })),
    ...two.slice(10).map((q) => ({ block_id: b2.id, item_id: q.id, chosen: wrongLetter(q) })),
  ]);
  // The table by system, worked out here from the rows just written.
  fixture.bySystem = new Map();
  for (const q of [...one, ...two]) {
    const row = fixture.bySystem.get(q.system) ?? { given: 0, correct: 0 };
    row.given += 1;
    if (right.includes(q)) row.correct += 1;
    fixture.bySystem.set(q.system, row);
  }

  // A finished day one of whose questions is no longer in the bank.
  const brokenStart = start - 30 * MIN;
  const [broken] = await insert('exam_sessions', [finishedDay(owner, brokenStart)]);
  fixture.brokenId = broken.id;
  await insert('blocks', [examBlock(owner, broken.id, 1,
    [...bank.slice(40, 59).map((q) => q.id), MISSING],
    brokenStart + 5 * MIN, brokenStart + 35 * MIN)]);

  // Ten finished days in which no block was opened, all older. With the two
  // above and the running day below that is thirteen: one more than the
  // dashboard lists.
  await insert('exam_sessions', Array.from({ length: 10 }, (_, i) => finishedDay(owner, start - (40 + i) * MIN)));

  // A day that is still running, written last. Its first block is closed,
  // with every answer right, and it is five minutes into block 2. Until the
  // day is over, nothing of that block may be shown anywhere.
  const runningStart = now - 45 * MIN;
  const [running] = await insert('exam_sessions', [finishedDay(owner, runningStart, {
    status: 'block', current_block_index: 2, completed_block_count: 1, version: 3,
    break_milliseconds_remaining: 50 * MIN, ended_at: null,
    phase_started_at: new Date(now - 5 * MIN).toISOString(),
    phase_deadline_at: new Date(now + 25 * MIN).toISOString(),
  })]);
  fixture.runningId = running.id;
  fixture.runningDeadline = new Date(now + 25 * MIN);
  const runningQs = bank.slice(60, 80);
  const [r1] = await insert('blocks', [examBlock(owner, running.id, 1, runningQs.map((q) => q.id),
    runningStart + 5 * MIN, runningStart + 33 * MIN)]);
  await insert('responses', runningQs.map((q) => ({ block_id: r1.id, item_id: q.id, chosen: q.answer })));
});

after(async () => {
  if (!haveEnv) return;
  await forgetHistory(OWNER);
  await forgetHistory(OTHER);
});

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

test('signed out, a report leads to the sign-in page', { skip }, async () => {
  const res = await get(`/dashboard/exam-days/${fixture.finishedId}`);
  assert.equal(res.status, 307);
  assert.match(res.headers.get('location') ?? '', /\/login/);
});

test('a finished day shows its totals, how the day ran, and its repeats', { skip }, async () => {
  const res = await get(`/dashboard/exam-days/${fixture.finishedId}`, fixture.ownerCookie);
  const html = await res.text();
  assert.equal(res.status, 200, html.slice(0, 300));
  const text = textOf(html);
  for (const expected of [
    '25 of 40 correct',
    '63%',
    '2 of 14 blocks opened.',
    '38 answered, 2 left blank.',
    'Blocks 3 to 14 were not opened, so their questions are not counted here.',
    'the USMLE says an exam with an unopened block may not be scored.',
    'It is not a predicted Step 1 result.',
    'You had been given 5 of these questions before.',
    'On the 35 that were new to you: 20 correct (57%).',
    '28:10 of 30:00',
    '30:00 of 30:00',
    'Tutorial: 5 min.',
    'Breaks taken: 6 min.',
    'Your last block ended 1 h 9 min after the day began.',
    'This is your percent correct on this day\u2019s questions.',
    'How the day ran',
    'Blocks 3 to 14 were not opened.',
    'By system', 'By discipline', 'By physician task',
    'A question can count under more than one discipline, and a few count under none.',
  ]) {
    assert.ok(text.includes(expected), `the report does not say "${expected}". It says: ${text.slice(0, 1800)}`);
  }
  // Every system of the day's forty questions, by its name, with the counts
  // worked out in this file. They add up to the forty.
  let given = 0;
  for (const [system, row] of fixture.bySystem) {
    given += row.given;
    const percent = row.given >= 10 ? ` (${Math.round((100 * row.correct) / row.given)}%)` : '';
    const expected = `${LABELS.systems[system]} ${row.correct} of ${row.given}${percent} `;
    assert.ok(text.includes(expected), `the table by system does not say "${expected}". It says: ${text.slice(text.indexOf('By system'))}`);
  }
  assert.equal(given, 40);
  assert.match(res.headers.get('x-robots-tag') ?? '', /noindex/);
});

test('NO page carries a question id, a stem or a right answer', { skip }, async () => {
  const pages = await Promise.all([
    get(`/dashboard/exam-days/${fixture.finishedId}`, fixture.ownerCookie).then((r) => r.text()),
    get('/dashboard', fixture.ownerCookie).then((r) => r.text()),
  ]);
  // A run of plain letters long enough to be found again wherever it was put,
  // however the page escaped the characters around it.
  const probe = (s) => (String(s).match(/[A-Za-z][A-Za-z ]{23,}[A-Za-z]/) ?? [''])[0];
  const stems = fixture.questions.map((q) => probe(q.stem)).filter(Boolean);
  const answers = fixture.questions.map((q) => probe(q.options.find((o) => o.label === q.answer).text)).filter(Boolean);
  assert.ok(stems.length >= 70, `only ${stems.length} stems were long enough to look for`);
  assert.ok(answers.length >= 10, `only ${answers.length} right answers were long enough to look for`);

  for (const html of pages) {
    assert.ok(html.length > 5000, 'the page came back');
    assert.doesNotMatch(html, /"answer"|"chosen"|item_ids|"stem"/, 'a field of a question reached the browser');
    for (const q of fixture.questions) {
      assert.doesNotMatch(html, new RegExp(`(^|[^A-Za-z0-9])${q.id}([^A-Za-z0-9]|$)`), `question id ${q.id} is in the page`);
    }
    for (const stem of stems) assert.ok(!html.includes(stem), `a stem is in the page: ${stem}`);
    for (const answer of answers) assert.ok(!html.includes(answer), `a right answer is in the page: ${answer}`);
  }
});

test('another account cannot read the report', { skip }, async () => {
  const res = await get(`/dashboard/exam-days/${fixture.finishedId}`, fixture.otherCookie);
  assert.equal(res.status, 404);
  assert.ok(!textOf(await res.text()).includes('25 of 40'));
});

test('a day that is still running has no report, though a block of it is closed', { skip }, async () => {
  const res = await get(`/dashboard/exam-days/${fixture.runningId}`, fixture.ownerCookie);
  assert.equal(res.status, 404);
  assert.doesNotMatch(textOf(await res.text()), /\d+ of \d+ correct/);
});

test('an address that is not a day is not found', { skip }, async () => {
  for (const id of ['not-an-id', '00000000-0000-4000-8000-000000000000']) {
    const res = await get(`/dashboard/exam-days/${id}`, fixture.ownerCookie);
    assert.equal(res.status, 404, id);
  }
});

test('a day with a question that is gone from the bank fails, and prints no total', { skip }, async () => {
  const res = await get(`/dashboard/exam-days/${fixture.brokenId}`, fixture.ownerCookie);
  assert.equal(res.status, 500);
  assert.doesNotMatch(textOf(await res.text()), /\d+ of \d+ correct/);
});

test('the dashboard lists the days: a score for the finished one, none for the running one', { skip }, async () => {
  const res = await get('/dashboard', fixture.ownerCookie);
  const html = await res.text();
  assert.equal(res.status, 200, html.slice(0, 300));
  const text = textOf(html);
  for (const expected of [
    'Your exam days',
    '2 of 14 blocks opened',
    '25 of 40 correct (63%)',
    'View report',
    'In progress: block 2 of 14, on the clock until',
    'Its report will be here when the day is over.',
    'This day\u2019s report cannot be shown right now.',
    'No block was opened.',
    'These are your 12 most recent exam days.',
    'Open the exam',
  ]) {
    assert.ok(text.includes(expected), `the dashboard does not say "${expected}". It says: ${text.slice(0, 1800)}`);
  }
  // The running day has a closed block with twenty right answers in it.
  assert.equal((text.match(/\bcorrect\b/g) ?? []).length, 1, 'only the finished day shows a score');
  assert.doesNotMatch(text, /20 of 20|100%/, 'nothing of the running day is counted');
  // Thirteen days are stored and twelve are listed: the oldest is left out.
  assert.equal((text.match(/No block was opened\./g) ?? []).length, 9);
  assert.ok(html.includes(`/dashboard/exam-days/${fixture.finishedId}`), 'the finished day links to its report');
  assert.ok(!html.includes(`/dashboard/exam-days/${fixture.runningId}`), 'the running day links to no report');
  assert.ok(!html.includes(`/dashboard/exam-days/${fixture.brokenId}`), 'the broken day links to no report');
  // Newest first: the running day, the finished day, the day that cannot be shown.
  const order = ['In progress', '25 of 40 correct', 'cannot be shown right now', 'No block was opened.'].map((words) => text.indexOf(words));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'the days are listed newest first');
});

test('an account with no exam day is told where its reports will be', { skip }, async () => {
  const res = await get('/dashboard', fixture.otherCookie);
  const text = textOf(await res.text());
  assert.equal(res.status, 200);
  assert.ok(text.includes('Your exam-day reports appear here.'), text.slice(0, 600));
  assert.ok(!text.includes('most recent exam days'), text.slice(0, 600));
});

// A day's clock runs whether or not anyone is there, but its row says it is
// running until something reads it. The report and the dashboard bring a day
// up to date before they say anything about it, so the first request after a
// day's time ran out finds a finished day, and writes that down.
test('a day whose clock ran out with nobody there is finished by the first request for its report', { skip }, async () => {
  try {
    const { dayId, blockId } = await leftInBlockOne(await userIdFor(OTHER));
    assert.equal((await stored('exam_sessions', dayId, 'status')).status, 'block', 'the day is stored as running');

    const res = await get(`/dashboard/exam-days/${dayId}`, fixture.otherCookie);
    const text = textOf(await res.text());
    assert.equal(res.status, 200, text.slice(0, 300));
    for (const expected of [
      '12 of 20 correct',
      '60%',
      '1 of 14 blocks opened.',
      '18 answered, 2 left blank.',
      // The block's row was stamped nine hours late; it is still a 30-minute block.
      '30:00 of 30:00',
      'Tutorial: 5 min.',
      'Your last block ended 35 min after the day began.',
      'Blocks 2 to 14 were not opened.',
    ]) {
      assert.ok(text.includes(expected), `the report does not say "${expected}". It says: ${text.slice(0, 1800)}`);
    }

    const day = await stored('exam_sessions', dayId, 'status,started_at,ended_at');
    assert.equal(day.status, 'completed');
    assert.equal(Date.parse(day.ended_at) - Date.parse(day.started_at), 8 * HOUR, 'the day ended at its eight hours, not when it was read');
    assert.equal((await stored('blocks', blockId, 'status')).status, 'ended', 'the block the clock closed is closed in the database');
  } finally { await forgetHistory(OTHER); }
});

test('the dashboard finishes such a day too, and lists it with its score', { skip }, async () => {
  try {
    const { dayId } = await leftInBlockOne(await userIdFor(OTHER));

    const res = await get('/dashboard', fixture.otherCookie);
    const html = await res.text();
    const text = textOf(html);
    assert.equal(res.status, 200, text.slice(0, 300));
    assert.ok(!text.includes('In progress'), `a day whose time ran out is listed as running: ${text.slice(0, 900)}`);
    for (const expected of ['1 of 14 blocks opened', '12 of 20 correct (60%)', 'View report']) {
      assert.ok(text.includes(expected), `the dashboard does not say "${expected}". It says: ${text.slice(0, 900)}`);
    }
    assert.ok(html.includes(`/dashboard/exam-days/${dayId}`), 'the day links to its report');
    assert.equal((await stored('exam_sessions', dayId, 'status')).status, 'completed');
  } finally { await forgetHistory(OTHER); }
});

// The server cannot know the reader's time zone, so what it sends is in UTC,
// and it says so: for a reader west of Greenwich an evening's date in UTC is
// the next day's, and it stays on the page if the page never comes alive.
test('the HTML the server sends says its dates and times in UTC, and labels them', { skip }, async () => {
  const utc = (date, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date).replace(/\u202f/g, ' ');
  const theDate = utc(fixture.finishedStart, { year: 'numeric', month: 'long', day: 'numeric' });
  const theTime = utc(fixture.runningDeadline, { hour: 'numeric', minute: '2-digit' });

  const report = textOf(await (await get(`/dashboard/exam-days/${fixture.finishedId}`, fixture.ownerCookie)).text());
  assert.ok(report.includes(`Exam day, ${theDate} UTC`), `the report's heading is not "Exam day, ${theDate} UTC": ${report.slice(0, 400)}`);

  const dashboard = textOf(await (await get('/dashboard', fixture.ownerCookie)).text());
  assert.ok(dashboard.includes(`${theDate} UTC`), `the dashboard does not say "${theDate} UTC": ${dashboard.slice(0, 900)}`);
  assert.ok(dashboard.includes(`on the clock until ${theTime} UTC`), `the dashboard does not say "on the clock until ${theTime} UTC": ${dashboard.slice(0, 900)}`);
});

// The report is the first page of the site made to be read on a phone. And a
// date is the reader's, not the server's: the HTML says it in UTC, and the
// page replaces it once it is live in the browser.
test('in a browser: a phone is not scrolled sideways, the block table stacks, and times are the reader\'s own', { skip }, async () => {
  const zone = 'America/Los_Angeles';
  const said = (date, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone }).format(date).replace(/\u202f/g, ' ');
  const theDate = said(fixture.finishedStart, { year: 'numeric', month: 'long', day: 'numeric' });
  const theTime = said(fixture.runningDeadline, { hour: 'numeric', minute: '2-digit' });

  for (const [width, row, cell] of [[375, 'block', 'flex'], [1280, 'table-row', 'table-cell']]) {
    const context = await browser.newContext({ viewport: { width, height: 812 }, timezoneId: zone, locale: 'en-US' });
    await context.addCookies(fixture.ownerCookie.split('; ').map((pair) => {
      const at = pair.indexOf('=');
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
    }));
    const page = await context.newPage();
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    try {
      await page.goto(`${BASE}/dashboard`);
      await page.waitForFunction(() => !document.querySelector('main').innerText.includes('UTC'));
      assert.ok((await page.innerText('main')).includes(`on the clock until ${theTime}.`), `the running day's clock time is not ${theTime} at ${width}px`);
      assert.ok((await page.innerText('main')).includes(theDate), `the finished day's date is not ${theDate}`);
      assert.equal(await sideways(), 0, `the dashboard scrolls sideways at ${width}px`);

      await page.click(`a[href="/dashboard/exam-days/${fixture.finishedId}"]`);
      await page.waitForURL(`${BASE}/dashboard/exam-days/${fixture.finishedId}`);
      await page.waitForFunction((date) => document.querySelector('h1').innerText.includes(date), theDate);
      assert.equal((await page.innerText('h1')).replace(/\s+/g, ' ').trim(), `Exam day, ${theDate}`);
      assert.equal(await sideways(), 0, `the report scrolls sideways at ${width}px`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('tbody tr')).display), row);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('tbody td')).display), cell);
      assert.match(await page.getAttribute('meta[name="robots"]', 'content'), /noindex/);

      // The sentence that says what the number is not is read whole: it is
      // never broken in the middle of "Step 1".
      const lines = await page.evaluate((words) => {
        const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const at = node.data.indexOf(words);
          if (at < 0) continue;
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, at + words.length);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        }
        return 0;
      }, 'It is not a predicted Step 1 result.');
      assert.equal(lines, 1, `"It is not a predicted Step 1 result." is set on ${lines} lines at ${width}px`);
    } finally { await context.close(); }
  }
});
