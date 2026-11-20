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
    const labOffset = await page.locator('#labBody').evaluate((body) => body.scrollTop);
    await page.fill('#labSearch', 'sodium');
    assert.match(await page.innerText('#labBody mark'), /sodium/i);
    assert.equal(await page.locator('#labBody').evaluate((body) => body.scrollTop), labOffset);
    await page.click('#labsClose');
    assert.equal(await page.isVisible('#labsPane'), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'studyTools');
    await page.click('#studyTools');
    await page.click('#LabValues');
    await page.locator('#labSearch').press('Escape');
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

async function openStudyConfirmation() {
  if (await page.isVisible('#studyTools')) {
    await page.click('#studyTools');
    await page.click('#studyEnd');
  } else {
    await page.click('#EndBlock');
  }
  await page.locator('#modal.studyEndConfirm').waitFor();
}

test('the submission check fits narrow portrait, short landscape and desktop in both themes', async () => {
  await page.check('#size40');
  await page.click('#beginBlock');
  await page.locator('.ITSStemText').waitFor();
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 900]]) {
    await page.setViewportSize({ width, height });
    await openStudyConfirmation();
    const dialog = page.getByRole('dialog', { name: '40 unanswered questions', exact: true });
    assert.equal(await dialog.isVisible(), true);
    for (const dark of [false, true]) {
      await page.evaluate((enabled) => document.documentElement.classList.toggle('white-on-black', enabled), dark);
      await assertSeparateControls(['.studyConfirmPrimary', '.studyConfirmSecondary', '.studyConfirmCancel']);
      const result = await dialog.evaluate((el) => {
        const primary = el.querySelector('.studyConfirmPrimary');
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(primary);
        return {
          inside: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
          overflowX: el.scrollWidth - el.clientWidth, overflowY: el.scrollHeight - el.clientHeight,
          targets: [...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height),
          primaryColor: style.color, primaryFill: style.backgroundColor,
        };
      });
      assert.ok(result.inside && result.overflowX <= 1 && result.overflowY <= 1, JSON.stringify({ width, height, dark, result }));
      assert.ok(result.targets.every((h) => h >= 44));
      assert.deepEqual([result.primaryColor, result.primaryFill], dark
        ? ['rgb(0, 0, 0)', 'rgb(148, 234, 255)']
        : ['rgb(255, 255, 255)', 'rgb(25, 62, 96)']);
    }
    await page.keyboard.press('Shift+Tab');
    assert.equal(await dialog.getByRole('button', { name: 'Keep studying' }).evaluate((b) => b === document.activeElement), true);
    await page.keyboard.press('Tab');
    assert.equal(await dialog.getByRole('button', { name: 'Go to question 1' }).evaluate((b) =>
      b === document.activeElement && b.matches(':focus-visible') && getComputedStyle(b).outlineStyle !== 'none'), true);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  }
});

test('Enter returns to the first blank without sending a grade, and submit anyway grades once', async () => {
  await page.click('#beginBlock');
  await page.locator('.ITSStemText').waitFor();
  await page.click('[data-letter="B"] label');
  await page.click('#studyMark');
  await page.click('#studyQuestions');
  await page.getByRole('button', { name: 'Question 10, unanswered', exact: true }).click();
  await page.evaluate(() => {
    window.confirmSubmitRequests = 0;
    const endBlock = S1.api.endBlock;
    S1.api.endBlock = (...args) => { window.confirmSubmitRequests++; return endBlock(...args); };
  });
  await page.click('#studyNext');
  const dialog = page.getByRole('dialog', { name: '9 unanswered questions' });
  assert.equal(await dialog.isVisible(), true);
  assert.match(await dialog.innerText(), /Unanswered questions count as incorrect\. 1 marked for review\./);
  const firstBlank = dialog.getByRole('button', { name: 'Go to question 2' });
  assert.equal(await firstBlank.evaluate((b) => b === document.activeElement), true);
  await page.keyboard.press('Enter');
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await page.innerText('#studyQuestions'), /Question 2 of 10/);
  assert.equal(await page.locator('.ITSStemText').evaluate((stem) => stem === document.activeElement), true);
  assert.equal(await page.evaluate(() => window.confirmSubmitRequests), 0);
  await openStudyConfirmation();
  await page.getByRole('button', { name: 'Submit anyway' }).click();
  await page.locator('#blockEnded').waitFor();
  assert.equal(await page.evaluate(() => window.confirmSubmitRequests), 1);
});

test('a fully answered block shows the mark count, reopens its first mark, and can be submitted', async () => {
  await page.click('#beginBlock');
  await page.locator('.ITSStemText').waitFor();
  for (let n = 1; n <= 10; n++) {
    await page.click('[data-letter="B"] label');
    if (n === 3 || n === 9) await page.click('#studyMark');
    await page.click('#studyNext');
  }
  const dialog = page.getByRole('dialog', { name: 'Submit your study block?' });
  assert.equal(await dialog.isVisible(), true);
  assert.match(await dialog.innerText(), /You answered all 10 questions\. 2 marked for review\./);
  assert.equal(await dialog.getByRole('button', { name: 'Submit block' }).evaluate((b) => b === document.activeElement), true);
  await dialog.getByRole('button', { name: 'Review marked questions' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await page.innerText('#studyQuestions'), /Question 3 of 10/);
  assert.equal(await page.getAttribute('#studyMark', 'aria-pressed'), 'true');
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="B"]'), true);
  await openStudyConfirmation();
  await dialog.getByRole('button', { name: 'Submit block' }).click();
  await page.locator('#blockEnded').waitFor();
});

test('time expiry supersedes the unfinished-question prompt and prevents a return to answering', async () => {
  await page.click('#beginBlock');
  await page.locator('.ITSStemText').waitFor();
  await openStudyConfirmation();
  await page.evaluate(() => {
    const endBlock = S1.api.endBlock;
    S1.api.endBlock = (...args) => new Promise((resolve) => {
      window.finishTimeoutRequest = () => resolve(endBlock(...args));
    });
    S1.state.get().blockSecondsRemaining = 1;
  });
  await page.locator('#modal.timeout').waitFor();
  assert.equal(await page.locator('#modal .studyConfirmPrimary').count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#modal.timeout'), true);
  assert.equal(await page.locator('#mainUI').evaluate((main) => main.inert), true);
  await page.waitForFunction(() => typeof window.finishTimeoutRequest === 'function');
  await page.evaluate(() => window.finishTimeoutRequest());
  await page.locator('#blockEnded').waitFor();
});
