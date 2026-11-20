// End-to-end gate for the public sample block: sample.html, as a visitor with
// no account meets it. test/unit/sample.test.mjs covers the pieces; this
// drives the real page, with no stub, because the sample has no server to
// stub. That is also the claim under test: the page must work, start to
// answer key, without one request leaving the browser.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE = require('../data/sample-items.js');
const KEY = SAMPLE.items.map((q) => q.answer);

let browser, page, requests;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  page.on('request', (request) => requests.push(request.url()));
});
after(async () => { await browser.close(); });

beforeEach(async () => {
  requests = [];
  await page.goto('file://' + join(root, 'sample.html'));
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await page.reload();
  await page.waitForSelector('#beginBlock');
});

const screens = () => page.evaluate(() => ({
  start: !document.getElementById('launcher').hidden,
  exam: !document.getElementById('mainUI').hidden,
}));

// Answers the block through the page's own radios; `letters[i]` null leaves
// question i unanswered.
async function answer(letters) {
  for (let i = 0; i < letters.length; i++) {
    await page.click(`#leftnav li[data-index="${i}"]`);
    if (letters[i]) await page.click(`.ITSMCOptionMarker[value="${letters[i]}"]`);
  }
}

async function endBlock() {
  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');
}

const keyRows = () => page.evaluate(() =>
  [...document.querySelectorAll('.answerKey tbody tr')].map((tr) =>
    [...tr.children].map((cell) => cell.textContent.trim())));

test('the sample opens on its own start screen, not the launcher', async () => {
  assert.deepEqual(await screens(), { start: true, exam: false });
  const text = await page.innerText('#launcher');
  assert.match(text, /Sample Block/);
  assert.match(text, /5 questions/);
  assert.match(text, /7 minutes 30 seconds/);
  assert.match(text, /Not affiliated with, endorsed by, or produced by the FSMB or the NBME/);
  assert.equal(await page.$('#beginExam'), null, 'the sample must not offer Exam Mode');
  assert.equal(await page.$('input[name="blockSize"]'), null, 'the sample must not offer block sizes');
  // A visitor has no account, so the sample has no link to a dashboard, and its first line is where it was.
  assert.equal(await page.$('#toDashboard'), null, 'the sample must not link to a dashboard');
  assert.equal(await page.evaluate(() => Math.round(document.querySelector('.launchLead').getBoundingClientRect().top)), 56);
  assert.equal(await page.getAttribute('#launcher a[href="/signup"]', 'href'), '/signup');
});

test('Begin Block starts five questions on a 7:30 clock', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await screens(), { start: false, exam: true });
  const state = await page.evaluate(() => ({
    items: S1.state.count(),
    rail: document.querySelectorAll('#leftnav li[data-index]').length,
    counter: document.querySelector('.ItemQuestionNumber').textContent.trim(),
    seconds: S1.state.get().blockSecondsRemaining,
    mode: S1.state.get().mode,
  }));
  assert.equal(state.items, 5);
  assert.equal(state.rail, 5);
  assert.equal(state.counter, 'Item: 1 of 5');
  assert.ok(state.seconds <= 450 && state.seconds >= 445, `clock started at ${state.seconds}`);
  assert.equal(state.mode, 'study');
  assert.equal(await page.locator('.ITSMCOptionMarker').first().evaluate((radio) => radio === document.activeElement), true);
  await page.click('#Next');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'Next');
});

// How a block is taken is recorded for a signed-in student's blocks only
// (js/activity.js). The sample has no account to record for.
test('the sample does not load the recorder, and works without it', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  assert.equal(await page.evaluate(() => typeof window.S1.activity), 'undefined');
  assert.equal(await page.evaluate(() => 'activity' in S1.state.get()), false);
  await page.click('.ITSMCOptionMarker[value="A"]');
  await page.click('#ProceedBtn');
  assert.equal(await page.evaluate(() => S1.state.get().currentIndex), 1);
  assert.equal(await page.evaluate(() => 'activity' in S1.state.get()), false);
});

test('the sample\'s last question ends the block from its own button', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  for (let i = 0; i < 4; i++) {
    assert.equal(await page.textContent('#ProceedBtn'), 'Proceed to Next Item');
    await page.click('#ProceedBtn');
  }
  assert.equal(await page.textContent('#ProceedBtn'), 'End Block');
  await page.click('#ProceedBtn');
  await page.waitForSelector('#modal button[data-action="end"]');
  assert.equal(await page.locator('#modal.studyEndConfirm').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Yes, End Block' }).isVisible(), true);
});

test('the question that is a table of changes renders as one', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const table = SAMPLE.items.findIndex((q) => q.optionHeaders);
  await page.click(`#leftnav li[data-index="${table}"]`);
  const text = await page.innerText('#itemBody');
  for (const heading of SAMPLE.items[table].optionHeaders) assert.match(text, new RegExp(heading));
  // The heading row carries a disabled marker of its own (js/item.js).
  assert.equal(await page.locator('.ITSMCOptionMarker:not([disabled])').count(),
    SAMPLE.items[table].options.length);
});

// --- the exam screen's own behaviour, on the sample ---------------------------
//
// The sample loads the same js/ files as the exam, so what the exam tiers hold
// (test/labs-driver.test.mjs, test/launcher-flow.test.mjs) is not repeated
// here. These ask one question each: does the page a visitor gets really behave
// as the exam screen does, or has sample.html fallen behind index.html?
test('the sample has the exam screen\'s lab search: every tab holding a match is underlined', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('#LabValues');
  await page.fill('#labSearch', 'Glucose');
  const seen = await page.evaluate(() => ({
    underlined: [...document.querySelectorAll('.labTab')]
      .filter((tab) => getComputedStyle(tab).textDecorationLine === 'underline').map((tab) => tab.textContent.trim()),
    marked: [...document.querySelectorAll('#labTable mark')].map((mark) => mark.textContent),
    open: document.querySelector('.labTab.active').textContent.trim(),
  }));
  assert.equal(seen.open, 'Serum');
  assert.deepEqual(seen.underlined, ['Serum', 'Cerebrospinal'], 'the tab that is not open is underlined too');
  assert.deepEqual(seen.marked, ['Glucose']);
});

test('the sample has the exam screen\'s strikeout rule: choosing a struck-out option clears it', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const [first, second] = SAMPLE.items[0].options.map((option) => option.label);
  const row = (letter) => `#itemBody .its-item-tr[data-letter="${letter}"]`;
  const struck = () => page.evaluate(() =>
    [...document.querySelectorAll('#itemBody .its-item-tr.struck')].map((r) => r.dataset.letter).join(''));
  await page.click(row(first) + ' .strikeout-btn');
  await page.click(row(second) + ' .strikeout-btn');
  assert.equal(await struck(), first + second, 'setup: two options struck out');
  await page.click(row(first) + ' .ITSMCOptionMarker');
  assert.equal(await struck(), second, 'the chosen option loses its strikeout; the other keeps it');
  await page.click(row(first) + ' .strikeout-btn');
  assert.equal(await struck(), second, 'and the chosen answer cannot be struck out');
});

// The two below need the page's clock in hand, so each takes a page of its
// own: a clock held on the shared page would stay held for every test after it.
async function sampleBlockOnAHeldClock(viewport = { width: 1280, height: 1024 }) {
  const context = await browser.newContext({ viewport });
  const held = await context.newPage();
  await held.clock.install();
  await held.goto('file://' + join(root, 'sample.html'));
  await held.waitForSelector('#beginBlock');
  await held.click('#beginBlock');
  await held.waitForSelector('.ITSStemText');
  await held.clock.pauseAt(await held.evaluate(() => Date.now() + 1000));
  return { context, held };
}

const warnings = (held) => held.evaluate(() => {
  const shown = (id) => { const el = document.getElementById(id); return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; };
  const clock = document.getElementById('Clock');
  return {
    left: S1.state.get().blockSecondsRemaining,
    fiveMinute: shown('timeWarning') ? document.getElementById('timeWarningTitle').textContent : null,
    inactivity: shown('inactivityWarning'),
    modal: S1.modals.isOpen() ? S1.modals.activeKind() : null,
    red: clock.classList.contains('bwarning') || clock.classList.contains('dwarning'),
  };
});

test('the sample gives the exam screen\'s five-minute warning at 5:00 of its 7:30: the block\'s, and no Day warning', async () => {
  const { context, held } = await sampleBlockOnAHeldClock();
  try {
    const start = (await warnings(held)).left;
    await held.clock.runFor((start - 301) * 1000);
    assert.deepEqual(await warnings(held), { left: 301, fiveMinute: null, inactivity: false, modal: null, red: false });
    await held.clock.runFor(1000);
    assert.deepEqual(await warnings(held), { left: 300, fiveMinute: 'Block Time Warning', inactivity: false, modal: null, red: false },
      'the dialog at 05:00; the clock is not red yet');
    await held.click('#timeWarning .returnToExam');
    await held.clock.runFor(240_000);
    assert.deepEqual(await warnings(held), { left: 60, fiveMinute: null, inactivity: false, modal: null, red: false },
      'no second warning on the way down, and 01:00 is still white');
    await held.clock.runFor(1000);
    assert.equal((await warnings(held)).red, true, '00:59 is red');
  } finally {
    await context.close();
  }
});

// The sample is the page a visitor on a phone can reach, and its 7:30 clock
// puts the warning in front of every one of them two and a half minutes in.
test('in a phone-width window the five-minute warning and its buttons stay inside the window', async () => {
  const { context, held } = await sampleBlockOnAHeldClock({ width: 390, height: 844 });
  try {
    const start = (await warnings(held)).left;
    await held.clock.runFor((start - 300) * 1000);
    const seen = await held.evaluate(() => {
      const rect = (selector) => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      };
      return {
        window: { width: innerWidth, height: innerHeight },
        parts: { dialog: rect('#timeWarning'), 'Return to Exam': rect('#timeWarning .returnToExam'), 'the close button': rect('#timeWarning .closeButton') },
      };
    });
    assert.deepEqual(seen.window, { width: 390, height: 844 }, 'setup: the window is phone-width');
    for (const [name, r] of Object.entries(seen.parts)) {
      assert.ok(r.left >= 0 && r.right <= seen.window.width && r.top >= 0 && r.bottom <= seen.window.height,
        `${name} runs outside the window: ${JSON.stringify(r)}`);
    }
    await held.click('#timeWarning .returnToExam');
    assert.equal((await warnings(held)).fiveMinute, null, 'and Return to Exam can be pressed');
  } finally {
    await context.close();
  }
});

test('the sample is not watched for inactivity: five idle minutes put nobody on a break screen', async () => {
  const { context, held } = await sampleBlockOnAHeldClock();
  try {
    const start = (await warnings(held)).left;
    await held.clock.runFor(271_000);
    assert.equal((await warnings(held)).inactivity, false, 'no warning after 4 minutes 31 seconds without a press or a key');
    await held.clock.runFor(31_000);
    const seen = await warnings(held);
    assert.deepEqual({ inactivity: seen.inactivity, modal: seen.modal }, { inactivity: false, modal: null }, 'and no break screen after five minutes');
    assert.equal(start - seen.left, 302, 'setup: those five minutes did pass on the block clock');
  } finally {
    await context.close();
  }
});

test('a perfect block scores 5 of 5 and prints the key with its wording', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await answer(KEY);
  await endBlock();

  assert.match(await page.innerText('#blockEnded'), /You answered 5 of 5 correctly\./);
  const rows = await keyRows();
  assert.equal(rows.length, 5);
  rows.forEach((row, i) => {
    const q = SAMPLE.items[i];
    const wording = `${q.answer}. ${q.options.find((o) => o.label === q.answer).text}`;
    assert.deepEqual(row, [String(i + 1), wording, wording, 'Correct']);
  });
});

test('wrong and unanswered questions are marked against the key', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const wrong = KEY[0] === 'A' ? 'B' : 'A';
  await answer([wrong, null, KEY[2], null, null]);
  await endBlock();

  assert.match(await page.innerText('#blockEnded'), /You answered 1 of 5 correctly\./);
  const rows = await keyRows();
  assert.equal(rows[0][3], 'Incorrect');
  assert.match(rows[0][1], new RegExp(`^${wrong}\\. `));
  assert.match(rows[0][2], new RegExp(`^${KEY[0]}\\. `));
  assert.equal(rows[1][1], 'Not answered');
  assert.equal(rows[1][3], 'Incorrect');
  assert.equal(rows[2][3], 'Correct');
});

test('a finished sample block offers an account, and Return goes back to the sample start', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await endBlock();

  assert.equal(await page.getAttribute('#blockEnded a.sampleSignup', 'href'), '/signup');
  assert.equal(await page.innerText('#blockEnded a.sampleSignup'), 'Create account');
  // The sample has no block on the server, so there is no review to offer:
  // its key's numbers are numbers.
  assert.equal(await page.$('#reviewBlock'), null);
  assert.equal(await page.$$eval('#blockEnded .answerKey a', (links) => links.length), 0);
  assert.equal(await page.$$eval('#blockEnded .answerKey tbody tr', (rows) => rows.length), 5);
  // The exam's footer must stay on screen however long the panel is.
  const footer = await page.evaluate(() => {
    const box = document.getElementById('ControlPanelFrameID').getBoundingClientRect();
    return { bottom: Math.round(box.bottom), viewport: window.innerHeight };
  });
  assert.ok(footer.bottom <= footer.viewport, `the footer ends at ${footer.bottom} in a ${footer.viewport}px window`);

  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { start: true, exam: false });
  assert.match(await page.innerText('#launcher'), /Sample Block/);
});

test('a reload in the middle of the block resumes it with its answers', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await answer(['B', null, 'D']);
  await page.reload();
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await screens(), { start: false, exam: true });
  assert.deepEqual(await page.evaluate(() => S1.state.get().answers),
    { 'sample-1': 'B', 'sample-3': 'D' });
});

test('a finished block is not resumed by a reload', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await endBlock();
  await page.reload();
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { start: true, exam: false });
});

test('the sample keeps its state apart from a real block', async () => {
  await page.evaluate(() => localStorage.setItem('step1:session', 'a real block'));
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await answer(['A']);
  await endBlock();
  assert.equal(await page.evaluate(() => localStorage.getItem('step1:session')), 'a real block');
});

test('the whole sample runs without one request leaving the page', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await answer(KEY);
  await page.click('#LabValues');
  await endBlock();
  const outside = requests.filter((url) => !url.startsWith('file://') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
