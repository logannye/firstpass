// THE ITEM BODY, HELD TO THE DRIVER ITSELF.
//
// test/item-geometry.test.mjs gates the item column's WIDTHS and a handful of
// relative positions. test/pixel.test.mjs gates the rail, header and footer and
// deliberately blanks the item ("only the chrome is gated, never the item
// body"). Between them, nothing checked WHERE anything inside the item is
// drawn — and it was wrong in nine places at once while every suite was green:
// Mark Question 8px right and 8px high with its flag and text spread apart,
// the stem 16-18px high, option rows 36.7px apart instead of 39.4px in a box
// 443px wide instead of 421px, the letter / full stop / text spacing, the
// strikeout control, and Proceed to Next Item drawn in the driver's HOVER
// colours at the wrong size, 9px left and 7px high.
//
// This file closes that with two independent checks.
//
// 1. A DIFFERENTIAL against the driver. reference/itd-item-frame.txt holds the
//    item frame's full inline stylesheet and its DOM. Put back together they
//    are the driver's own item, laid out by the same engine that runs this
//    test, so every element's rectangle can be read off it rather than
//    reasoned out of 3,000 lines of cascade. The same item is then rendered
//    by the app and the two are compared element by element. Nothing here is
//    a hand-typed coordinate.
//
// 2. PIXEL LANDMARKS against reference/step1-new-03.png. The rebuild is only
//    as good as the capture it came from, so the app's render of the captured
//    item is scanned for the same ink the screenshot shows: where the Mark
//    Question checkbox, flag and words are, which rows the stem's six lines
//    occupy, where the options box starts and ends, where option A's radio,
//    letter and text sit, and Proceed's rectangle and fill. Both sides are
//    measured by the same function; neither is a constant.
//
// The item is read out of the reference DOM at run time. Its text is NBME's
// and is not copied into this file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = readFileSync(join(root, 'reference/itd-item-frame.txt'), 'utf8');
const MEASURE = JSON.parse(readFileSync(join(root, 'reference/itd-measure.json'), 'utf8'));
const CAPTURE = PNG.sync.read(readFileSync(join(root, 'reference/step1-new-03.png')));

// The item iframe's rect, from the driver.
const FRAME = MEASURE['iframe#ElementDisplayFrame']._rect;
// The captures put the frame's CONTENT 2px right of and 2px below that rect:
// the rebuilt frame has Mark Question's checkbox at (127, 98) in window
// coordinates, and step1-new-03.png has it at (129, 100). The landmark tests
// below are what hold this number to the screenshot.
const RESIDUAL = 2;

// --- rebuilding the driver's item frame -----------------------------------

function driverFrame({ gallery }) {
  const css = SOURCE.slice(
    SOURCE.indexOf('\n', SOURCE.indexOf('===== IFRAME INLINE CSS')) + 1,
    SOURCE.indexOf('===== IFRAME DOM ====='));
  const dom = SOURCE.slice(SOURCE.indexOf('===== IFRAME DOM ====='));
  let body = dom.slice(dom.indexOf('<body')).replace(/<link[^>]*>/g, '');
  // The media gallery's stylesheet (TW_MG_styles.css) was never captured, so
  // the gallery cannot be rebuilt. Drop its markup: what is measured here is
  // the item column, which the gallery floats over rather than displaces.
  const from = body.indexOf('<div class="ITSStemRight">');
  const to = body.indexOf('</section>');
  assert.ok(from > 0 && to > from, 'reference DOM no longer has the shape this test cuts at');
  body = body.slice(0, from) + '<div class="ITSStemRight"></div></div></div></div>' + body.slice(to);
  // The captured root classes are `hasGallery ... labActive white-on-black`
  // (a dark-theme capture with Lab Values open). Default theme, panel shut,
  // and with or without the gallery class:
  const cls = (gallery ? 'hasGallery ' : '') + 'landscape zoom orientation zoom100 default';
  return `<!doctype html><html lang="en" class="${cls}"><head><meta charset="utf-8">` +
         `<style>${css}</style></head>${body}</html>`;
}

// [what it is, selector in the driver's DOM, selector in the app's DOM]
const ELEMENTS = [
  ['Mark Question container',  '.markBtnContainer', '.markBtnContainer'],
  ['Mark Question checkbox',   '#markBtn', '#markBtn'],
  ['Mark Question flag',       '.markBtnContainer svg', '.markBtnContainer svg'],
  ['stem',                     '.ITSStemText', '.ITSStemText'],
  ['options box',              '.optionOutline', '.optionOutline'],
  ['option A row',             '#mctbl11 > .its-item-tr', '.its-item-tr[data-letter="A"]'],
  ['option B row',             '#mctbl12 > .its-item-tr', '.its-item-tr[data-letter="B"]'],
  ['option E row',             '#mctbl15 > .its-item-tr', '.its-item-tr[data-letter="E"]'],
  ['option A radio',           '#chk11', '.its-item-tr[data-letter="A"] .ITSMCOptionMarker'],
  ['option A label',           '#itdacc11', '.its-item-tr[data-letter="A"] .ITSMCOptionACCLabel'],
  ['option A letter',          '#mctbl11 .ITSMCOptionLabelTextCell', '.its-item-tr[data-letter="A"] .ITSMCOptionLabelTextCell'],
  ['option A full stop',       '#mctbl11 .ITSMCOptionLabelSeparatorCell', '.its-item-tr[data-letter="A"] .ITSMCOptionLabelSeparatorCell'],
  ['option A text',            '#mctbl11 .ITSMCOptionTextCell', '.its-item-tr[data-letter="A"] .ITSMCOptionTextCell'],
  ['option C text',            '#mctbl13 .ITSMCOptionTextCell', '.its-item-tr[data-letter="C"] .ITSMCOptionTextCell'],
  ['option A strikeout cell',  '#mctbl11 .ITSMCOptionStrikeout', '.its-item-tr[data-letter="A"] .ITSMCOptionStrikeout'],
  ['option A strikeout button', '#mctbl11 .strikeout-btn', '.its-item-tr[data-letter="A"] .strikeout-btn'],
  ['Proceed container',        '.nextBtnContainer', '.nextBtnContainer'],
  ['Proceed button',           '#nextBtn', '#ProceedBtn'],
];

const rectsOf = (page, selectors) => page.evaluate((sels) => sels.map((s) => {
  const e = document.querySelector(s);
  if (!e) return null;
  const b = e.getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}), selectors);

// --- reading ink off a screenshot ------------------------------------------

const inkAt = (png, x, y) => {
  const i = (y * png.width + x) * 4;
  return png.data[i] + png.data[i + 1] + png.data[i + 2];
};
// Bounding box of everything that is not (near-)white inside a rectangle.
function inkBox(png, [x0, y0, x1, y1]) {
  let l = Infinity, t = Infinity, r = -1, b = -1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (inkAt(png, x, y) < 720) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); }
  }
  return `x ${l}-${r}, y ${t}-${b}`;
}
// The runs of consecutive pixel rows that carry any dark ink: one per line of text.
function inkRows(png, [x0, y0, x1, y1]) {
  const runs = [];
  let run = null;
  for (let y = y0; y < y1; y++) {
    let dark = false;
    for (let x = x0; x < x1 && !dark; x++) dark = inkAt(png, x, y) < 600;
    if (dark) { run = run || [y, y]; run[1] = y; } else if (run) { runs.push(run.join('-')); run = null; }
  }
  if (run) runs.push(run.join('-'));
  return runs.join(' ');
}

// Every region stops at x=535: the capture's media viewer and its shadow begin
// at x=536, and the app's stand-in viewer is not the thing under test.
const LANDMARKS = [
  ['Mark Question checkbox',       inkBox,  [110, 90, 144, 125]],
  ['Mark Question flag',           inkBox,  [144, 90, 160, 125]],
  ['the words "Mark Question"',    inkBox,  [160, 90, 300, 125]],
  ['the six lines of the stem',    inkRows, [110, 131, 536, 270]],
  ['options box, top to bottom',   inkRows, [110, 270, 536, 520]],
  ['option A radio',               inkBox,  [131, 296, 149, 325]],
  ['option A letter and full stop', inkBox, [149, 296, 166, 325]],
  ['option A text',                inkBox,  [166, 296, 500, 325]],
  ['Proceed to Next Item',         inkBox,  [110, 520, 400, 580]],
];

// --- fixtures ----------------------------------------------------------------

let browser, driver, app, item;

async function showInApp(q) {
  await app.evaluate((first) => {
    const items = [first];
    for (let i = 1; i < 20; i++) items.push({ id: 'stub' + i, stem: 'x', options: [] });
    S1.tools.apply({ theme: 'default', zoom: 'zoom100' });
    S1.state.create(items);
    S1.app.refresh();
    S1.timer.stop();
  }, q);
}

before(async () => {
  browser = await chromium.launch();

  driver = await browser.newPage({ viewport: { width: FRAME.w, height: FRAME.h } });
  await driver.setContent(driverFrame({ gallery: false }));
  // The captured item, read back out of the driver's own DOM.
  item = await driver.evaluate(() => ({
    id: 'captured',
    stem: document.querySelector('.ITSStemText').textContent.trim(),
    options: [...document.querySelectorAll('.ITSMCOptionTable')].map((t) => ({
      label: t.querySelector('.ITSMCOptionLabelText').textContent.trim(),
      text: t.querySelector('.ITSMCOptionText').textContent.trim(),
    })),
  }));

  app = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await installApiStub(app);
  await app.goto('file://' + join(root, 'index.html'));
  await app.waitForSelector('#beginBlock', { timeout: 5000 });
  await app.evaluate(() => S1.app.begin(40));
  await app.waitForSelector('#leftnav li', { timeout: 5000 });
});

after(async () => { await browser.close(); });

// --- 0. controls --------------------------------------------------------------

test('CONTROL: the reference still yields the captured five-option item', () => {
  assert.equal(item.options.length, 5, 'expected the capture\'s five options');
  assert.deepEqual(item.options.map((o) => o.label), ['A', 'B', 'C', 'D', 'E']);
  assert.ok(item.stem.length > 200, 'the stem read out of the reference DOM is implausibly short');
});

// The rebuild is the yardstick for everything below, so it is itself held to
// the screenshot: the options box is 421px wide in reference/step1-new-labs.png
// (x=128 to x=548, its 1px borders included) and its rows are 39.4px apart in
// step1-new-03.png (radio A at y=303, radio B 39 or 40 rows lower).
test('CONTROL: the rebuilt driver frame reproduces the capture\'s options box', async () => {
  const [box, a, b] = await rectsOf(driver, ['.optionOutline', '#chk11', '#chk12']);
  assert.ok(Math.abs(box.w - 421) < 0.6, `rebuilt options box is ${box.w.toFixed(1)}px wide; the capture's is 421px`);
  assert.ok(Math.abs((b.y - a.y) - 39.4) < 0.2, `rebuilt rows are ${(b.y - a.y).toFixed(1)}px apart; the capture's are 39.4px`);
});

// --- 1. the differential ------------------------------------------------------

test('a text-only item: every element lands where the driver puts it', async () => {
  await showInApp(item);
  const want = await rectsOf(driver, ELEMENTS.map((e) => e[1]));
  const got = await rectsOf(app, ELEMENTS.map((e) => e[2]));
  const off = [];
  ELEMENTS.forEach(([name], i) => {
    assert.ok(want[i], `the rebuilt driver frame has no ${name} — the reference DOM changed`);
    if (!got[i]) { off.push(`${name}: missing from the app`); return; }
    const d = {
      x: got[i].x - (want[i].x + FRAME.x + RESIDUAL),
      y: got[i].y - (want[i].y + FRAME.y + RESIDUAL),
      w: got[i].w - want[i].w,
      h: got[i].h - want[i].h,
    };
    const bad = Object.entries(d).filter(([, v]) => Math.abs(v) > 0.5)
      .map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v.toFixed(1)}px`);
    if (bad.length) off.push(`${name}: ${bad.join(', ')}`);
  });
  assert.deepEqual(off, [], 'the app differs from the driver:\n  ' + off.join('\n  '));
});

// A differential that compared the driver with itself would pass every line
// above. So would one whose selectors all missed. This breaks the app in the
// one way the bug that prompted this file did — row padding the driver does
// not have — and requires the comparison to notice.
test('the differential fails when a row is given padding the driver does not have', async () => {
  await showInApp(item);
  await app.addStyleTag({ content: '.its-item-tr { padding: 4px 10px !important; } /* gate-perturbation */' });
  const want = await rectsOf(driver, ['.optionOutline']);
  const got = await rectsOf(app, ['.optionOutline']);
  await app.evaluate(() => {
    for (const s of document.querySelectorAll('style')) if (s.textContent.includes('gate-perturbation')) s.remove();
  });
  assert.ok(Math.abs(got[0].w - want[0].w) > 5 && Math.abs(got[0].h - want[0].h) > 5,
    `perturbed box is ${got[0].w.toFixed(1)} x ${got[0].h.toFixed(1)} against the driver's ` +
    `${want[0].w.toFixed(1)} x ${want[0].h.toFixed(1)} — the comparison cannot see row padding`);
});

// --- 2. pixel landmarks -------------------------------------------------------

let shot;
test('the captured item, with its exhibit, renders', async () => {
  // A solid block stands in for the photograph: the item column is what is
  // measured, and it does not depend on what the picture shows.
  const block = new PNG({ width: 700, height: 476 });
  for (let i = 0; i < block.data.length; i += 4) {
    block.data[i] = 8; block.data[i + 1] = 8; block.data[i + 2] = 204; block.data[i + 3] = 255;
  }
  const src = 'data:image/png;base64,' + PNG.sync.write(block).toString('base64');
  await showInApp(Object.assign({}, item, { media: { src, alt: 'gate fixture' } }));
  await app.waitForSelector('.ITSStemRight img');
  shot = PNG.sync.read(await app.screenshot());
  assert.equal(shot.width, CAPTURE.width);
  assert.equal(shot.height, CAPTURE.height);
});

for (const [name, read, region] of LANDMARKS) {
  test(`${name}: same pixels as reference/step1-new-03.png`, () => {
    assert.ok(shot, 'no screenshot — the render test above failed');
    const want = read(CAPTURE, region);
    assert.ok(/\d/.test(want), `the capture has no ink in ${region} — the region is wrong`);
    assert.equal(read(shot, region), want);
  });
}

test('Proceed to Next Item is the driver\'s flat #0077C8, not its hover gradient', () => {
  assert.ok(shot, 'no screenshot — the render test above failed');
  const rgb = (png, x, y) => { const i = (y * png.width + x) * 4; return [...png.data.slice(i, i + 3)].join(','); };
  // Inside the button, clear of its border and of the label's glyphs: one
  // point near the top edge and one near the bottom. A gradient differs
  // between them; the driver's fill does not.
  for (const [x, y] of [[140, 540], [200, 537], [200, 561]]) {
    assert.equal(rgb(CAPTURE, x, y), '0,119,200', `capture pixel ${x},${y} is not the fill — the sample point is wrong`);
    assert.equal(rgb(shot, x, y), '0,119,200', `app pixel ${x},${y}`);
  }
});
