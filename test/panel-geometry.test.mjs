// Calculator display gate.
//
// The driver's rule (reference/itd-panels.txt:3058):
//
//   .calculator .top .output { height: 1.7rem; padding: 2px 0.625rem;
//     margin: .25rem; overflow: hidden; font-size: 1.5rem;
//     letter-spacing: 1px; display: flex; flex-direction: row-reverse;
//     align-items: flex-end; ... }
//
// `height: 1.7rem` is 27.2px of CONTENT there, because the driver ships no
// box-sizing reset. This project does (css/shell.css:1), so the same
// declaration made 27.2px the OUTER height and left a 21.2px well for a 29px
// line box: `overflow: hidden` sheared 7.8px off the bottom of every digit.
// reference/step1-new-dark-calc.png shows the driver's own display with the
// value clear of both borders, which is what this file asserts.
//
// The assertion is on the CLIPPING, not on a pixel height: a height alone
// would pass whatever the font did inside it, and the defect was that the
// glyphs did not fit — not that the box was the wrong size.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// 1.7rem content + 2px padding + 1px border, top and bottom.
const DISPLAY_OUTER_PX = 1.7 * 16 + 2 * 2 + 2 * 1;
// A 24px font's normal line box is ~29px in a 27.2px well, so ~1.8px of pure
// LEADING sits outside it. Leading carries no ink; digits do. Anything beyond
// this is cutting glyphs.
const LEADING_SLACK_PX = 2.5;

let browser, page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await installApiStub(page);
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#beginBlock', { timeout: 5000 });
  // The app now opens on the launcher (js/launcher.js), so this gate has to
  // start a block before there is an item to measure. 40 items keeps the
  // shipped bank's full mix on screen, which is what every reference capture
  // this file cites was taken against.
  await page.evaluate(() => S1.app.begin(40));
  await page.waitForSelector('.ITSStemText', { timeout: 5000 });
  await page.click('#Calculator');
  await page.waitForSelector('#calcDisplay');
});

after(async () => { await browser.close(); });

// Measure the value's own ink box against the display's content box.
const probe = (value) => page.evaluate((v) => {
  const d = document.getElementById('calcDisplay');
  d.textContent = v;
  const cs = getComputedStyle(d);
  const box = d.getBoundingClientRect();
  const rng = document.createRange();
  rng.selectNodeContents(d);
  const t = rng.getBoundingClientRect();
  const inset = (side) => parseFloat(cs['border' + side + 'Width']) + parseFloat(cs['padding' + side]);
  const contentTop = box.top + inset('Top');
  const contentBottom = box.bottom - inset('Bottom');
  const contentRight = box.right - inset('Right');
  return {
    boxSizing: cs.boxSizing,
    outerH: box.height,
    overflowY: cs.overflowY,
    clipTop: contentTop - t.top,
    clipBottom: t.bottom - contentBottom,
    rightGap: contentRight - t.right,
    textW: t.width,
  };
}, value);

test('the display is the driver\'s content-box height, not a border-box squeeze', async () => {
  const m = await probe('0');
  assert.equal(m.boxSizing, 'content-box',
    'the driver has no box-sizing reset, so its height: 1.7rem is a CONTENT height');
  assert.ok(Math.abs(m.outerH - DISPLAY_OUTER_PX) < 0.5,
    `display measures ${m.outerH.toFixed(1)}px outer, expected ${DISPLAY_OUTER_PX}px ` +
    `(1.7rem content + 2px padding + 1px border, each side)`);
});

for (const value of ['0', '563', '1234567890', '0.0000001', '-8888888888']) {
  test(`"${value}" is not clipped by the display's borders`, async () => {
    const m = await probe(value);
    assert.equal(m.overflowY, 'hidden', 'setup: the driver clips, so clipping is what must be avoided');
    assert.ok(m.clipBottom <= 0.5,
      `${m.clipBottom.toFixed(1)}px of "${value}" is cut off below the display's inner edge`);
    assert.ok(m.clipTop <= LEADING_SLACK_PX,
      `${m.clipTop.toFixed(1)}px of "${value}" sits above the display's inner edge — more ` +
      `than the ~1.8px of leading a 24px font puts there, so this is cutting glyphs`);
  });
}

test('the value is seated on the display floor and flush right, as the driver sets it', async () => {
  const m = await probe('563');
  // align-items:flex-end -> the digits rest on the content box floor.
  assert.ok(Math.abs(m.clipBottom) < 0.5,
    `value floats ${(-m.clipBottom).toFixed(1)}px above the floor; align-items:flex-end seats it`);
  // flex-direction:row-reverse -> the value ends at the content box's right edge.
  assert.ok(Math.abs(m.rightGap) < 1,
    `value's right edge is ${m.rightGap.toFixed(1)}px from the display's inner right edge`);
});

// Making the display 6px taller could have pushed the bottom key row out of a
// dialog whose height is fixed at 301px. It did not, and this says so.
test('the taller display does not push the keypad out of the dialog', async () => {
  const m = await page.evaluate(() => {
    const dlg = document.getElementById('calculator').getBoundingClientRect();
    const rows = [...document.querySelectorAll('.calcRow')];
    const last = rows[rows.length - 1].getBoundingClientRect();
    return { overflow: last.bottom - dlg.bottom, rows: rows.length };
  });
  assert.ok(m.rows >= 6, `setup: expected the full keypad, found ${m.rows} rows`);
  assert.ok(m.overflow < 0,
    `the bottom key row overflows #calculator by ${m.overflow.toFixed(1)}px`);
});

test('Notes and Calculator dialogs own their close controls and restore trigger focus', async () => {
  if (await page.locator('#calculator').isHidden()) await page.click('#Calculator');
  let relation = await page.evaluate(() => {
    const dialog = document.getElementById('calculator');
    const close = dialog.querySelector('.closeButton');
    return {
      role: dialog.getAttribute('role'),
      labelledBy: dialog.getAttribute('aria-labelledby'),
      titleId: dialog.querySelector('h2').id,
      closeOwner: close.closest('[role="dialog"]')?.id,
    };
  });
  assert.deepEqual(relation, {
    role: 'dialog', labelledBy: 'calculatorTitle', titleId: 'calculatorTitle', closeOwner: 'calculator',
  });
  await page.click('#calculator .closeButton');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'Calculator');

  await page.click('#Note');
  relation = await page.evaluate(() => {
    const dialog = document.getElementById('notes');
    const close = dialog.querySelector('.closeButton');
    return {
      role: dialog.getAttribute('role'),
      labelledBy: dialog.getAttribute('aria-labelledby'),
      titleId: dialog.querySelector('h2').id,
      closeOwner: close.closest('[role="dialog"]')?.id,
    };
  });
  assert.deepEqual(relation, {
    role: 'dialog', labelledBy: 'notesTitle', titleId: 'notesTitle', closeOwner: 'notes',
  });
  await page.click('#notes .closeButton');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'Note');
});

test('Lab Values stays in the middle band and scrolls independently', async () => {
  await page.click('#LabValues');
  const m = await page.evaluate(() => {
    const rect = (id) => {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom,
               overflowY: getComputedStyle(el).overflowY,
               scrollHeight: el.scrollHeight, clientHeight: el.clientHeight };
    };
    return {
      main: rect('MainContainerID'), frame: rect('ElementDisplayFrameID'),
      pane: rect('labsPane'), body: rect('labBody'), footer: rect('ControlPanelFrameID'),
      search: rect('labSearch'), close: rect('labsClose'), table: rect('labTable'),
    };
  });

  assert.ok(Math.abs(m.main.height - 905) < 1 && Math.abs(m.main.bottom - 966) < 1,
    `middle band must remain y=61…966; got height=${m.main.height}, bottom=${m.main.bottom}`);
  assert.ok(Math.abs(m.footer.y - 966) < 1,
    `opening Lab Values pushed the footer to y=${m.footer.y}; it must stay at y=966`);
  assert.ok(Math.abs(m.frame.width - 819.4) < 1,
    `item side is ${m.frame.width.toFixed(1)}px; driver 69.8% split is 819.4px`);
  // The numbers below were first written from the panel as it then stood and
  // were each 1-3px off the capture; they are now read off reference/
  // step1-new-labs.png itself (wrapper border at x=925 and x=1278, y=965;
  // search field ink at x=936..1088, y=120..140; close button at x=1237,
  // y=69 inside its focus ring). test/labs-driver.test.mjs holds the whole
  // panel to the driver; this test is about the BAND — that opening the panel
  // neither moves the footer nor lets the table grow the page.
  assert.ok(Math.abs(m.pane.x - 925.4) < 1 && Math.abs(m.pane.x + m.pane.width - 1279) < 1,
    `lab pane is x=${m.pane.x.toFixed(1)}, right=${(m.pane.x + m.pane.width).toFixed(1)}; expected x≈925.4, right≈1279`);
  assert.equal(m.body.overflowY, 'auto');
  assert.ok(m.body.scrollHeight > m.body.clientHeight,
    `lab table must scroll inside its ${m.body.clientHeight}px body (scrollHeight=${m.body.scrollHeight})`);
  assert.ok(Math.abs(m.body.bottom - 965) < 1,
    `lab scroller ends at ${m.body.bottom}; it must stop at the wrapper's bottom border, y=965`);

  assert.ok(Math.abs(m.search.x - 936) < 1 && Math.abs(m.search.y - 120) < 1 &&
            Math.abs(m.search.width - 153) < 1 && Math.abs(m.search.height - 21) < 1,
    `compact search rect is ${JSON.stringify(m.search)}`);
  assert.ok(Math.abs(m.close.x - 1237) < 1 && Math.abs(m.close.y - 69) < 1 &&
            Math.abs(m.close.width - 25) < 1 && Math.abs(m.close.height - 25) < 1,
    `close button rect is ${JSON.stringify(m.close)}`);
  assert.ok(Math.abs(m.table.y - 213) < 1,
    `lab table starts at y=${m.table.y}; reference starts at y=213`);
});

test('Lab Values provides focus, search-clear, tabs, and close behavior', async () => {
  if (await page.locator('#labsPane').isHidden()) await page.click('#LabValues');
  // Opening the pane hands focus to its close control, matching the supplied
  // driver's focused-open capture.
  assert.equal(await page.evaluate(() => document.activeElement.id), 'labsClose');
  assert.equal(await page.getAttribute('#LabValues', 'aria-expanded'), 'true');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('labActive')), true);

  const rowCount = await page.locator('#labTable tbody tr').count();
  await page.fill('#labSearch', 'sodium');
  assert.equal(await page.locator('#labTable tbody tr').count(), rowCount,
    'search marks matches without filtering any lab row');
  assert.equal(await page.locator('#labTable mark').count(), 1, 'the match is marked where it is');
  assert.deepEqual(await page.locator('.labTab.searched').allTextContents(), ['Serum'],
    'and the tab that holds it is underlined');
  await page.click('#labSearchClear');
  assert.equal(await page.inputValue('#labSearch'), '');
  assert.equal(await page.locator('#labTable mark').count(), 0);
  assert.equal(await page.locator('.labTab.searched').count(), 0);

  await page.locator('.labTab.active').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.labTab.active').textContent(), 'Cerebrospinal');
  assert.equal(await page.getAttribute('.labTab.active', 'aria-selected'), 'true');
  const tabRelation = await page.evaluate(() => {
    const tab = document.querySelector('.labTab.active');
    const panel = document.getElementById('labBody');
    return {
      tabId: tab.id,
      controls: tab.getAttribute('aria-controls'),
      panelRole: panel.getAttribute('role'),
      labelledBy: panel.getAttribute('aria-labelledby'),
    };
  });
  assert.equal(tabRelation.controls, 'labBody');
  assert.equal(tabRelation.panelRole, 'tabpanel');
  assert.equal(tabRelation.labelledBy, tabRelation.tabId);

  await page.click('#labsClose');
  assert.equal(await page.locator('#labsPane').isHidden(), true);
  assert.equal(await page.getAttribute('#LabValues', 'aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'LabValues');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('labActive')), false);
});

// ---- The two warnings, where the typefaces are the real ones -----------------
//
// test/launcher-flow.test.mjs holds when the five-minute dialog and the
// inactivity warning appear, and everything about them that the stylesheet
// fixes in pixels. It runs on the Linux runner, which has neither Arial nor
// Verdana, so what depends on how wide a letter is is measured here instead.
// Both were measured on the driver in a 1280x1024 window on 2026-11-12
// (docs/FINDINGS.md).

test('the five-minute dialog: Return to Exam is the size the driver draws it', async () => {
  // Study Mode counts its clock down from the state, so handing it 5:01 puts
  // the warning up on the next second. The clock is put back afterwards.
  const kept = await page.evaluate(() => {
    const st = S1.state.get();
    const was = { block: st.blockSecondsRemaining, day: st.daySecondsRemaining };
    st.blockSecondsRemaining = 301;
    st.daySecondsRemaining = 301;
    return was;
  });
  try {
    await page.waitForSelector('#timeWarning:not([hidden])', { timeout: 5000 });
    const seen = await page.evaluate(() => {
      const box = document.getElementById('timeWarning');
      const b = box.querySelector('.returnToExam').getBoundingClientRect();
      const sentence = box.querySelector('p');
      const range = document.createRange();
      range.selectNodeContents(sentence);
      return {
        title: document.getElementById('timeWarningTitle').textContent,
        button: { x: b.x, y: b.y, width: b.width, height: b.height },
        sentenceLines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size,
      };
    });
    assert.equal(seen.title, 'Block Time Warning');
    // The driver's: 179x41 at (551.5, 320), in the middle of a 530px row.
    assert.ok(Math.abs(seen.button.width - 179) < 0.5, `the button is ${seen.button.width}px wide; the driver's is 179`);
    assert.ok(Math.abs(seen.button.x - 551.5) < 0.5, `the button starts at x=${seen.button.x}; the driver's at 551.5`);
    assert.ok(Math.abs(seen.button.y - 320) < 0.5, `the button starts at y=${seen.button.y}; the driver's at 320`);
    assert.ok(Math.abs(seen.button.height - 41) < 0.5, `the button is ${seen.button.height}px high; the driver's is 41`);
    assert.equal(seen.sentenceLines, 1, 'the sentence is one line, as the driver\'s is');
  } finally {
    await page.evaluate((was) => {
      if (S1.timewarning.showing()) S1.timewarning.close();
      const st = S1.state.get();
      st.blockSecondsRemaining = was.block;
      st.daySecondsRemaining = was.day;
    }, kept);
  }
  assert.equal(await page.locator('#timeWarning').isHidden(), true);
});

test('the inactivity warning: its sentence takes three lines, as the driver\'s does, and ends inside the border', async () => {
  // Study Mode is not watched (js/inactivity.js). This switches the watch on
  // for the length of the measurement and hands the module a last activity
  // four and a half minutes old, so its own tick puts the warning up.
  await page.evaluate(() => {
    S1.state.get().strictProctoring = true;
    S1.inactivity.start(Date.now() - 270_500);
    S1.inactivity.tick();
  });
  try {
    const seen = await page.evaluate(() => {
      const box = document.getElementById('inactivityWarning');
      const text = box.querySelector('p');
      const range = document.createRange();
      range.selectNodeContents(text);
      const b = box.getBoundingClientRect(), t = text.getBoundingClientRect();
      return {
        up: !box.hidden,
        box: { x: b.x, y: Math.round(b.y), width: b.width, height: b.height },
        textWidth: t.width,
        lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size,
        overBorder: t.bottom - (b.bottom - 3),
      };
    });
    assert.equal(seen.up, true, 'setup: the warning is up');
    assert.deepEqual(seen.box, { x: 430, y: 205, width: 466, height: 102 });
    assert.equal(seen.textWidth, 420);
    assert.equal(seen.lines, 3);
    assert.ok(seen.overBorder <= 0, `the sentence runs ${seen.overBorder}px past the inside of the border`);
  } finally {
    await page.evaluate(() => {
      S1.inactivity.start();
      S1.state.get().strictProctoring = false;
    });
  }
  assert.equal(await page.locator('#inactivityWarning').isHidden(), true);
});
