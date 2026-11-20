import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { installApiStub } from './api-stub.mjs';

const index = new URL('../index.html?size=10', import.meta.url).href;
let browser, context, page;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page = await context.newPage();
  await installApiStub(page);
  await page.goto(index);
  await page.locator('#beginBlock').waitFor();
});
afterEach(async () => { await context?.close(); });

// The desktop toolbar can look plausible at phone widths even when the
// Next and Lab Values hit rectangles intersect. Measure every visible
// primary control, then exercise their actual click paths below.
async function assertSeparateControls(selectors) {
  const { viewport, boxes } = await page.evaluate((selectors) => ({
    viewport: { width: innerWidth, height: innerHeight },
    boxes: selectors.map((selector) => {
      const { left, top, right, bottom } = document.querySelector(selector).getBoundingClientRect();
      return { selector, left, top, right, bottom };
    }),
  }), selectors);
  for (const [index, box] of boxes.entries()) {
    assert.ok(box.right > box.left && box.bottom > box.top, `${box.selector} is hidden`);
    assert.ok(box.left >= 0 && box.right <= viewport.width && box.top >= 0 && box.bottom <= viewport.height,
      `outside ${JSON.stringify(viewport)}: ${JSON.stringify(box)}`);
    for (const other of boxes.slice(index + 1)) {
      assert.ok(box.right <= other.left || box.left >= other.right || box.bottom <= other.top || box.top >= other.bottom,
        `intersecting controls: ${JSON.stringify([box, other])}`);
    }
  }
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
  test(`Study at ${width} × ${height} keeps each control in its own hit area`, async () => {
    await page.setViewportSize({ width, height });
    assert.equal(await page.isVisible('#studyQuestions'), false, 'compact controls appeared on the launcher');
    await page.click('#beginBlock');
    await page.locator('#studyQuestions').waitFor();
    assert.deepEqual(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), [width, width]);
    await assertSeparateControls(['#studyQuestions', '#studyTime', '#studyTools', '#studyPrevious', '#studyMark', '#studyNext']);
    assert.equal(await page.isVisible('#Clock'), false, 'desktop clock is still visible');
    await page.click('#studyTools');
    await assertSeparateControls(['#LabValues', '#Note', '#Calculator', '#Tools', '#studyLock', '#studyEnd']);
    await page.click('#LabValues');
    await page.fill('#labSearch', 'sodium');
    assert.match(await page.innerText('#labBody mark'), /sodium/i);
    await page.click('#labsClose');
    assert.equal(await page.isVisible('#labsPane'), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'studyTools');
  });
}

test('marks and selections survive question jumps and a change of width', async () => {
  await page.click('#beginBlock');
  await page.locator('#studyQuestions').waitFor();
  assert.equal(await page.locator('.ITSStemText').evaluate((stem) => stem === document.activeElement), true);
  await page.click('[data-letter="B"] label');
  await page.click('#studyMark');
  assert.equal(await page.getAttribute('#studyMark', 'aria-pressed'), 'true');
  await page.click('#studyNext');
  await page.click('#studyQuestions');
  await page.getByRole('button', { name: 'Question 1, answered, marked', exact: true }).click();
  assert.equal(await page.getAttribute('#studyQuestions', 'aria-expanded'), 'false');
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="B"]'), true);
  assert.equal(await page.getAttribute('#studyMark', 'aria-pressed'), 'true');

  await page.click('#studyQuestions');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'studyQuestions');
  await page.click('#studyTools');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('#studyTools').waitFor({ state: 'hidden' });
  for (const selector of ['#railNav', '#LabValues', '#Clock', '#markBtn']) {
    assert.equal(await page.isVisible(selector), true, selector);
  }
  assert.equal(await page.isChecked('#markBtn'), true);
  await page.click('#Next');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#studyNext').waitFor();
  assert.equal(await page.getAttribute('#studyTools', 'aria-expanded'), 'false');
  assert.equal(await page.isVisible('#LabValues'), false);
  await page.click('#studyPrevious');
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="B"]'), true);

  await page.click('#studyQuestions');
  await page.getByRole('button', { name: 'Question 10, unanswered', exact: true }).click();
  assert.match(await page.innerText('#studyNext'), /end block/i);
  await page.click('#studyNext');
  await page.click('#modal button[data-action="end"]');
  await page.locator('#blockEnded').waitFor();
  assert.equal(await page.isVisible('#studyQuestions'), false);
  assert.equal(await page.isVisible('#studyNext'), false);
});

test('a full exam day keeps the exam controls at phone width', async () => {
  await page.click('#beginExam');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.locator('.ITSStemText').waitFor();
  assert.equal(await page.isVisible('#studyQuestions'), false);
  assert.equal(await page.isVisible('#studyNext'), false);
  assert.equal(await page.isVisible('#Clock'), true);
  assert.equal(await page.isVisible('#railNav'), true);
});
