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
