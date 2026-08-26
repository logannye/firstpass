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
