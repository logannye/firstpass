// The working sample of the exam screen (components/site/ExamPreview.tsx), on
// the two pages that show it, driven in a real browser on the built site.
//
// Both pages introduce it as the exam screen, working, and invite the visitor
// to choose an answer and strike one out. So what happens when they do has to
// be what happens on the exam. As first built it was not: a crossed-out
// answer could not be chosen, and crossing out the chosen answer un-chose it.
// On the exam, choosing a crossed-out answer removes its strikeout, and the
// chosen answer cannot be crossed out (lib/site/preview-answer.ts has the
// rule and where it comes from; test/unit/preview-answer.test.mjs holds the
// rule itself). These tests hold the screen a visitor gets to it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';

const PAGES = ['/', '/step-1-exam-screen'];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// The page, once the sample on it is live: its clock only moves after the
// page's own script has taken the sample over.
async function open(path) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const first = await page.locator('.xp-clock').first().innerText();
  await page.waitForFunction(
    (was) => document.querySelector('.xp-clock').innerText !== was, first, { timeout: 5000 });
  return { context, page };
}

// What a visitor sees of each answer: whether it is the chosen one, and
// whether its text is crossed out. Read from the page as drawn, not from the
// component's own bookkeeping.
const answers = (page) => page.locator('.xp-option').evaluateAll((rows) => Object.fromEntries(rows.map((row) => {
  const letter = row.querySelector('.xp-text').textContent.trim()[0];
  const chosen = row.querySelector('input[type="radio"]').checked;
  const struck = getComputedStyle(row.querySelector('.xp-text')).textDecorationLine.includes('line-through');
  return [letter, (chosen ? 'chosen' : '') + (chosen && struck ? '+' : '') + (struck ? 'struck' : '') || '-'];
})));
const row = (letter) => `.xp-option:nth-of-type(${LETTERS.indexOf(letter) + 1})`;
// The two things a visitor does: click an answer's text, or the strikeout
// button beside it.
const choose = async (page, letter) => {
  // Nobody can click an answer that is switched off, and the browser driver
  // would wait half a minute for it to be switched on. Say so at once.
  assert.equal(await page.isDisabled(`${row(letter)} input[type="radio"]`), false,
    `answer ${letter} cannot be chosen: it is switched off`);
  await page.click(`${row(letter)} .xp-text`);
};
const strike = (page, letter) => page.click(`${row(letter)} .xp-strike`);

for (const path of PAGES) {
  test(`${path}: the strikeout button crosses an answer out and brings it back`, async () => {
    const { context, page } = await open(path);
    try {
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: '-', E: '-' });
      await strike(page, 'B');
      assert.deepEqual(await answers(page), { A: '-', B: 'struck', C: '-', D: '-', E: '-' });
      await strike(page, 'B');
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: '-', E: '-' });
    } finally { await context.close(); }
  });

  test(`${path}: a crossed-out answer can be chosen, and choosing it removes its strikeout and no other`, async () => {
    const { context, page } = await open(path);
    try {
      await strike(page, 'A');
      await strike(page, 'C');
      assert.deepEqual(await answers(page), { A: 'struck', B: '-', C: 'struck', D: '-', E: '-' });
      await choose(page, 'A');
      assert.deepEqual(await answers(page), { A: 'chosen', B: '-', C: 'struck', D: '-', E: '-' });
    } finally { await context.close(); }
  });

  test(`${path}: the strikeout button does nothing on the chosen answer`, async () => {
    const { context, page } = await open(path);
    try {
      await choose(page, 'D');
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: 'chosen', E: '-' });
      await strike(page, 'D');
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: 'chosen', E: '-' });
      // And the question still counts as answered in the question list: the
      // dot beside its number stays gone.
      assert.equal(await page.locator('.xp-rail li[data-current="true"] .xp-dot').innerText(), '');
    } finally { await context.close(); }
  });

  test(`${path}: crossing out another answer leaves the chosen one chosen`, async () => {
    const { context, page } = await open(path);
    try {
      await choose(page, 'D');
      await strike(page, 'E');
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: 'chosen', E: 'struck' });
      // Changing the answer to the crossed-out one moves the choice and
      // clears that strikeout.
      await choose(page, 'E');
      assert.deepEqual(await answers(page), { A: '-', B: '-', C: '-', D: '-', E: 'chosen' });
    } finally { await context.close(); }
  });
}
