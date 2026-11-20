// THE LAB VALUES PANEL, HELD TO THE DRIVER ITSELF.
//
// test/pixel.test.mjs compares this panel with reference/step1-new-labs.png
// at a 12% threshold, and it passed at 8.29% while the panel was visibly not
// the driver's: a different typeface, section rows in bold, sub-rows flush
// left where the driver indents them, rows 20px apart instead of 20.7px, and
// every " // " the driver prints literally turned into a line break, with
// the driver's separate continuation rows merged into the row above. A
// percentage of differing pixels cannot tell "the text is anti-aliased
// differently" from "the text is somewhere else".
//
// Same two independent checks as test/item-driver.test.mjs.
//
// 1. A DIFFERENTIAL against the driver. reference/itd-panels.txt holds the
//    Lab Values frame's stylesheet and DOM. Put back together and rendered
//    at the frame's size they ARE the driver's panel, so every box can be
//    read off it. All four tabs, every row of every table, with the SI column
//    hidden and shown. No coordinate below is typed by hand.
//
// 2. PIXEL LANDMARKS against reference/step1-new-labs.png, because the
//    rebuild is only as good as the capture it came from: where the frame's
//    border is, the close button, the search field, the tab strip, the rule
//    above each row, and which pixel rows carry text in each column. Capture
//    and app are measured by the same function.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = readFileSync(join(root, 'reference/itd-panels.txt'), 'utf8');
const CAPTURE = PNG.sync.read(readFileSync(join(root, 'reference/step1-new-labs.png')));

// The frame's box in the 1280x1024 capture, read off its pixels: the
// wrapper's 1px black border is at x=925 and x=1278, y=62 and y=965; the
// frame is 99.7% of the 352px between the side borders. The landmark tests
// are what hold these four numbers to the screenshot.
const FRAME = { x: 926, y: 63, w: 351, h: 902 };
const TOL = 0.5;

// The capture was taken with classic (space-taking) scrollbars; headless
// Chromium draws overlay ones. Give the rebuilt frame the same 15px gutter
// the capture has (table background ends at x=1261, frame at x=1276).
const CLASSIC_SCROLLBAR = '.container::-webkit-scrollbar{width:15px;height:15px}';

function driverFrame() {
  const lines = SOURCE.split('\n');
  const start = lines.findIndex((l) => l.startsWith('### FRAME ExhibitFrame'));
  const end = lines.findIndex((l, i) => i > start && l.startsWith('### '));
  assert.ok(start >= 0 && end > start, 'reference/itd-panels.txt no longer has an ExhibitFrame section');
  const section = lines.slice(start, end);
  const split = section.findIndex((l) => l.startsWith('--- DOM ---'));
  const css = section.slice(2, split).join('\n');
  const dom = section.slice(split + 1).join('\n');
  assert.ok(dom.includes('</head>'), 'reference DOM no longer has the shape this test cuts at');
  return '<!doctype html>\n' + dom.replace('</head>', `<style>${css}\n${CLASSIC_SCROLLBAR}</style></head>`);
}

// [what it is, selector in the driver's frame, selector in the app]
const HEAD = [
  ['close button',         '.closeButton', '#labsClose'],
  ['search wrapper',       '.search-wrapper', '.search-wrapper'],
  ['search field',         '#searchText', '#labSearch'],
  ['SI checkbox',          '#intervals', '#labSIBox'],
  ['SI checkbox label',    '.interval label', '#labSI label'],
  ['tab strip',            'ul', '#labTabs'],
  ['tab 1',                'ul li:nth-child(1)', '.labTab:nth-child(1)'],
  ['tab 2',                'ul li:nth-child(2)', '.labTab:nth-child(2)'],
  ['tab 3',                'ul li:nth-child(3)', '.labTab:nth-child(3)'],
  ['tab 4',                'ul li:nth-child(4)', '.labTab:nth-child(4)'],
  ['table scroller',       '.container', '#labBody'],
];

// Rects of the head elements plus every cell of the visible table, relative
// to `originSel` (the frame). Hidden cells report null.
const measure = (page, selectors, tableSel, originSel) => page.evaluate(([sels, tableSel, originSel]) => {
  const o = originSel ? document.querySelector(originSel).getBoundingClientRect() : { x: 0, y: 0 };
  const rect = (e) => {
    if (!e || getComputedStyle(e).display === 'none') return null;
    const b = e.getBoundingClientRect();
    const out = { x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height };
    // Where the TEXT starts, for table cells. A cell's own box does not move
    // when its padding changes — the indent on a sub-row is invisible to the
    // four numbers above — so the first line's ink origin is measured too.
    if (/^T[HD]$/.test(e.tagName) && e.textContent) {
      const range = document.createRange();
      range.selectNodeContents(e);
      const first = range.getClientRects()[0];
      if (first) { out.tx = first.x - o.x; out.ty = first.y - o.y; }
    }
    return out;
  };
  const table = document.querySelector(tableSel);
  return {
    head: sels.map((s) => rect(document.querySelector(s))),
    table: rect(table),
    rows: [...table.querySelectorAll('tr')].map((tr) => [...tr.children].map(rect)),
  };
}, [selectors, tableSel, originSel]);

function differences(driver, app) {
  const out = [];
  const cmp = (name, d, a) => {
    if (!d && !a) return;
    if (!d || !a) { out.push(`${name}: ${d ? 'missing from the app' : 'drawn by the app but hidden in the driver'}`); return; }
    for (const k of ['x', 'y', 'w', 'h', 'tx', 'ty']) {
      if ((d[k] === undefined) !== (a[k] === undefined)) { out.push(`${name}: has text in one and not the other`); continue; }
      if (d[k] === undefined) continue;
      if (Math.abs(d[k] - a[k]) > TOL) out.push(`${name}: ${k} is ${a[k].toFixed(1)}, the driver's is ${d[k].toFixed(1)}`);
    }
  };
  HEAD.forEach(([name], i) => cmp(name, driver.head[i], app.head[i]));
  cmp('table', driver.table, app.table);
  if (driver.rows.length !== app.rows.length) out.push(`table has ${app.rows.length} rows, the driver's has ${driver.rows.length}`);
  driver.rows.forEach((cells, r) => cells.forEach((d, c) => cmp(`row ${r + 1} cell ${c + 1}`, d, app.rows[r] && app.rows[r][c])));
  return out;
}

let browser, driver, app, tabs;

// Show one tab in the rebuilt frame the way the driver's own script does:
// the <li>'s id is the class of the table it reveals.
const driverShow = (id, si) => driver.evaluate(([id, si]) => {
  document.querySelectorAll('ul li').forEach((li) => li.classList.toggle('active', li.id === id));
  document.querySelectorAll('.container table').forEach((t) => { t.style.display = t.classList.contains(id) ? '' : 'none'; });
  document.querySelectorAll('tr > :nth-child(3)').forEach((c) => c.classList.toggle('isVisible', si));
  document.getElementById('intervals').checked = si;
}, [id, si]);

const appShow = async (label, si) => {
  await app.click(`.labTab[data-tab="${label}"]`);
  await app.setChecked('#labSIBox', si);
  await app.mouse.move(600, 500);
};

before(async () => {
  // Playwright starts headless Chromium with --hide-scrollbars, which also
  // suppresses the styled 15px gutter this panel depends on (and the one the
  // rebuilt frame is given above). Without it the table is 351px wide on both
  // sides and the comparison passes for a layout no visible browser draws.
  browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  driver = await browser.newPage({ viewport: { width: FRAME.w, height: FRAME.h } });
  await driver.setContent(driverFrame());
  tabs = await driver.evaluate(() => [...document.querySelectorAll('ul li')].map((li) => ({ id: li.id, label: li.textContent.trim() })));

  app = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await installApiStub(app);
  await app.goto('file://' + join(root, 'index.html'));
  // This suite compares the calibrated full-exam panel against the driver.
  // Desktop Study deliberately brings its nearest search result into view.
  await app.click('#beginExam');
  await app.click('[data-session-action="finish-tutorial"]');
  await app.waitForSelector('.ITSStemText', { timeout: 5000 });
  assert.equal(await app.evaluate(() => S1.state.get().mode), 'exam');
  await app.evaluate(() => S1.timer.stop());
  await app.click('#LabValues');
  await app.waitForSelector('#labTable');
});

after(async () => { await browser.close(); });

test('the rebuilt driver frame is the panel in the capture, and has all four tabs', async () => {
  assert.equal(await driver.evaluate(() => document.compatMode), 'CSS1Compat');
  assert.deepEqual(tabs.map((t) => t.label), ['Serum', 'Cerebrospinal', 'Blood', 'Urine and BMI']);
  const m = await measure(driver, HEAD.map((e) => e[1]), 'table.Serum', null);
  assert.ok(m.rows.length > 60, `Serum should have its full table, got ${m.rows.length} rows`);
  for (const [i, e] of HEAD.entries()) assert.ok(m.head[i], `the driver frame has no ${e[0]} (${e[1]})`);
});

test('the frame sits where the capture has it', async () => {
  const b = await app.evaluate(() => { const r = document.querySelector('.labFrame').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  for (const k of ['x', 'y', 'w', 'h']) {
    assert.ok(Math.abs(b[k] - FRAME[k]) <= TOL, `frame ${k} is ${b[k].toFixed(2)}, the capture's is ${FRAME[k]}`);
  }
});

for (const si of [false, true]) {
  for (const label of ['Serum', 'Cerebrospinal', 'Blood', 'Urine and BMI']) {
    test(`${label}, SI ${si ? 'shown' : 'hidden'}: every box matches the driver's within ${TOL}px`, async () => {
      const tab = tabs.find((t) => t.label === label);
      await driverShow(tab.id, si);
      await appShow(label, si);
      const d = await measure(driver, HEAD.map((e) => e[1]), `table.${tab.id}`, null);
      const a = await measure(app, HEAD.map((e) => e[2]), '#labTable', '.labFrame');
      const diff = differences(d, a);
      assert.deepEqual(diff.slice(0, 12), [], `${diff.length} boxes differ from the driver's`);
    });
  }
}

// The differential has to be able to FAIL. Each of these re-creates one of the
// defects this file was written for and requires that it is reported.
const BREAKS = [
  ['sub-rows flush left (the indent overridden)', '#labTable td { padding: 2px !important; }', /cell 1: tx is/],
  ['a 15px line box',                              '#labTable td, #labTable th { line-height: 15px; }', /: [yh] is/],
  ['the shell typeface',                           '.labFrame { font-family: "Open Sans", Verdana, sans-serif; }', /: [xywh] is/],
  ['an overlay scrollbar',                         '#labBody { scrollbar-width: none; }', /table: w is/],
];
for (const [what, css, expected] of BREAKS) {
  test(`the differential reports ${what}`, async () => {
    const tab = tabs.find((t) => t.label === 'Serum');
    await driverShow(tab.id, false);
    await appShow('Serum', false);
    const style = await app.addStyleTag({ content: css });
    try {
      const d = await measure(driver, HEAD.map((e) => e[1]), `table.${tab.id}`, null);
      const a = await measure(app, HEAD.map((e) => e[2]), '#labTable', '.labFrame');
      const diff = differences(d, a);
      assert.ok(diff.length > 0, `nothing was reported with ${what}`);
      assert.ok(diff.some((line) => expected.test(line)), `reported, but not as expected: ${diff.slice(0, 3).join('; ')}`);
    } finally {
      await style.evaluate((el) => el.remove());
    }
  });
}

test('a " // " inside a value is printed, and a multi-line entry is separate rows', async () => {
  await appShow('Serum', false);
  const rows = await app.evaluate(() => [...document.querySelectorAll('#labTable tr')].map((tr) =>
    ({ cells: [...tr.children].map((c) => c.textContent), breaks: tr.querySelectorAll('br').length })));
  assert.equal(rows.reduce((n, r) => n + r.breaks, 0), 0, 'no cell carries a line break in the driver');
  assert.ok(rows.some((r) => / \/\/ /.test(r.cells[0]) && / \/\/ /.test(r.cells[1])),
    'at least one row prints " // " in both its name and its value, as the capture shows');
  assert.ok(rows.some((r) => r.cells[0] === '' && r.cells[1] !== ''),
    'continuation rows (empty name, own value) exist');
});

// --- search -----------------------------------------------------------------
//
// What the driver does with a search was measured on the driver itself on
// 2026-11-12 (docs/FINDINGS.md): the matched text is wrapped in a <mark>, and
// every tab whose table holds a match gets class `searched` — the open tab or
// not. What those two LOOK like is in the captured stylesheet, so the rebuilt
// frame is given exactly that markup and the app is read by the same function.
// No colour or thickness below is typed by hand.

const searchLook = (page, tabSel, tableSel) => page.evaluate(([tabSel, tableSel]) => {
  const tabs = [...document.querySelectorAll(tabSel)].map((li) => {
    const cs = getComputedStyle(li);
    return {
      label: li.textContent.trim(), searched: li.classList.contains('searched'),
      line: cs.textDecorationLine, colour: cs.textDecorationColor, thickness: cs.textDecorationThickness,
    };
  });
  const marks = [...document.querySelectorAll(tableSel + ' mark')].map((m) => {
    const cs = getComputedStyle(m);
    return {
      text: m.textContent, background: cs.backgroundColor, colour: cs.color, line: cs.textDecorationLine,
      weight: cs.fontWeight, size: cs.fontSize, display: cs.display,
      padding: cs.paddingLeft + ' ' + cs.paddingRight, margin: cs.marginLeft + ' ' + cs.marginRight,
    };
  });
  return { tabs, marks, underlinedCells: document.querySelectorAll(tableSel + ' .searched').length };
}, [tabSel, tableSel]);

// Do to the rebuilt frame what the driver's own script was seen to do: mark
// `word` wherever a cell's text is exactly it, and underline those tabs.
const driverSearch = (word, tabIds) => driver.evaluate(([word, tabIds]) => {
  document.querySelectorAll('mark').forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
  document.querySelectorAll('ul li').forEach((li) => li.classList.toggle('searched', tabIds.includes(li.id)));
  if (!word) return 0;
  let n = 0;
  document.querySelectorAll('.container td, .container th').forEach((cell) => {
    if (cell.textContent.trim() !== word) return;
    cell.innerHTML = '<mark data-markjs="true">' + word + '</mark>';
    n++;
  });
  return n;
}, [word, tabIds]);

test('a search underlines every tab holding a match and paints the match, as the driver\'s stylesheet draws them', async () => {
  await driverShow('Serum', false);
  await appShow('Serum', false);
  // The tutorial's own example: "Glucose" is in Serum and in Cerebrospinal.
  assert.equal(await driverSearch('Glucose', ['Serum', 'Cerebrospinal']), 2, 'setup: the capture has a Glucose row in two tables');
  await app.fill('#labSearch', 'Glucose');
  try {
    const d = await searchLook(driver, 'ul li', 'table.Serum');
    const a = await searchLook(app, '.labTab', '#labTable');
    assert.deepEqual(a.tabs.filter((t) => t.searched).map((t) => t.label), ['Serum', 'Cerebrospinal'],
      'both tabs holding "Glucose" are underlined, not only the open one');
    assert.deepEqual(a.tabs, d.tabs, 'each tab is drawn as the driver\'s stylesheet draws it');
    assert.equal(d.tabs[0].line, 'underline', 'setup: the captured stylesheet underlines a searched tab');
    assert.equal(d.tabs[2].line, 'none', 'setup: and leaves the others alone');
    assert.deepEqual(a.marks, d.marks, 'the match is drawn as the driver\'s <mark> is');
    assert.equal(a.marks.length, 1);
    assert.equal(a.underlinedCells, 0, 'no table cell is underlined in the driver; the underline is the tab\'s');

    // Opening the other tab keeps both underlines and shows its own match.
    await driverShow('Cerebrospinal', false);
    await app.click('.labTab[data-tab="Cerebrospinal"]');
    const d2 = await searchLook(driver, 'ul li', 'table.Cerebrospinal');
    const a2 = await searchLook(app, '.labTab', '#labTable');
    assert.deepEqual(a2.tabs, d2.tabs);
    assert.deepEqual(a2.marks, d2.marks);
    assert.equal(a2.marks.length, 1);
  } finally {
    await driverSearch('', []);
    await app.click('#labSearchClear');
  }
  const cleared = await searchLook(app, '.labTab', '#labTable');
  assert.deepEqual(cleared.tabs.filter((t) => t.searched), [], 'clearing the field removes every underline');
  assert.equal(cleared.marks.length, 0);
});

test('a result that is only in another category still shows: its tab is underlined', async () => {
  await appShow('Serum', false);
  await app.fill('#labSearch', 'WBC');
  try {
    const a = await searchLook(app, '.labTab', '#labTable');
    assert.equal(a.marks.length, 0, 'setup: Serum has no "WBC"');
    assert.deepEqual(a.tabs.filter((t) => t.searched).map((t) => t.label), ['Blood']);
  } finally {
    await app.click('#labSearchClear');
  }
});

test('a search does not scroll the table: a match below the fold stays below it', async () => {
  // Measured on the driver 2026-11-12: with the Serum table at the top, typing
  // "Glucose" (its row is below the fold) leaves the table at the top, and a
  // table scrolled 400px down is still 400px down after a search.
  await appShow('Serum', false);
  const top = () => app.evaluate(() => document.getElementById('labBody').scrollTop);
  try {
    await app.fill('#labSearch', 'Glucose');
    assert.equal(await top(), 0);
    assert.equal(await app.evaluate(() => {
      const box = document.getElementById('labBody').getBoundingClientRect();
      return document.querySelector('#labTable mark').getBoundingClientRect().top >= box.bottom;
    }), true, 'setup: the one match in this table is below the fold');
    await app.fill('#labSearch', '');
    await app.evaluate(() => { document.getElementById('labBody').scrollTop = 400; });
    await app.fill('#labSearch', 'Glucose');
    assert.equal(await top(), 400);
    // …and both readings can change: a table moved to its match reports it.
    // (Only this scroller is moved: scrollIntoView would scroll the page too.)
    assert.equal(await app.evaluate(() => {
      const body = document.getElementById('labBody');
      body.scrollTop = 0;
      const mark = document.querySelector('#labTable mark');
      body.scrollTop = mark.getBoundingClientRect().top - body.getBoundingClientRect().top;
      const box = body.getBoundingClientRect(), at = mark.getBoundingClientRect();
      return body.scrollTop > 0 && at.top >= box.top - 1 && at.bottom <= box.bottom;
    }), true, 'a table scrolled to its match was not seen as scrolled');
  } finally {
    await app.click('#labSearchClear');
    await app.evaluate(() => { document.getElementById('labBody').scrollTop = 0; });
  }
});

// Wrap every occurrence of one word in the rebuilt frame's table, text node by
// text node, as the driver's search library does (it never joins two nodes).
// Written apart from js/labs.js on purpose: it walks the DRIVER's own nodes.
const driverMarkAll = (tableSel, word) => driver.evaluate(([tableSel, word]) => {
  const walker = document.createTreeWalker(document.querySelector(tableSel), NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  const cut = new RegExp('(' + word.replace(/[^\w\s]/g, '\\$&') + ')', 'i');
  let n = 0;
  texts.forEach((node) => {
    const parts = node.nodeValue.split(cut);
    if (parts.length < 2) return;
    const frag = document.createDocumentFragment();
    parts.forEach((part, i) => {
      if (!part) return;
      if (i % 2 === 0) { frag.appendChild(document.createTextNode(part)); return; }
      const mark = document.createElement('mark');
      mark.setAttribute('data-markjs', 'true');
      mark.textContent = part;
      frag.appendChild(mark);
      n++;
    });
    node.replaceWith(frag);
  });
  return n;
}, [tableSel, word]);

const driverUnmark = () => driver.evaluate(() => {
  document.querySelectorAll('mark').forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
  document.querySelectorAll('.container td, .container th, .container span').forEach((el) => el.normalize());
});

test('with 95 matches marked, every box is where the driver has it with the same 95 marked', async () => {
  const tab = tabs.find((t) => t.label === 'Serum');
  await driverShow(tab.id, true);
  await appShow('Serum', true);
  await app.fill('#labSearch', 'a');
  try {
    // 95 is the driver's own count for "a" in the Serum table (measured
    // 2026-11-12), so the rebuilt frame marked this way is the driver's table.
    assert.equal(await driverMarkAll(`table.${tab.id}`, 'a'), 95, 'setup: the rebuilt frame holds the 95 matches the driver reported');
    assert.equal(await app.locator('#labTable mark').count(), 95);
    assert.equal(await app.locator('.labTab.searched').count(), 4);
    const d = await measure(driver, HEAD.map((e) => e[1]), `table.${tab.id}`, null);
    const a = await measure(app, HEAD.map((e) => e[2]), '#labTable', '.labFrame');
    const diff = differences(d, a);
    assert.deepEqual(diff.slice(0, 12), [], `${diff.length} boxes differ from the driver's with the matches marked`);

    // …and that comparison can fail: a mark that takes up room is reported.
    const style = await app.addStyleTag({ content: '#labTable mark { padding: 0 3px; }' });
    try {
      const moved = differences(d, await measure(app, HEAD.map((e) => e[2]), '#labTable', '.labFrame'));
      assert.ok(moved.length > 0, 'nothing was reported for a mark with padding');
    } finally {
      await style.evaluate((el) => el.remove());
    }
  } finally {
    await driverUnmark();
    await app.click('#labSearchClear');
    await appShow('Serum', false);
  }
});

// --- pixel landmarks --------------------------------------------------------
//
// Every landmark is read off the capture and off the app's screenshot by the
// same function and compared number for number. Geometry (borders, rules,
// boxes) must agree to the pixel. Text is allowed 2px: the capture is from a
// windowed browser and the test from a headless one, rows are 20.7px apart so
// baselines land on fractional pixels, and the two anti-alias the same glyph
// run slightly differently — the tail of a "q" is dark enough to count as ink
// in one and not in the other. (Measured: three of 35 value lines end 2px
// apart, all on a descender; every line STARTS on the same row.) The rules
// between rows, which are what place the text, get no tolerance at all.

const px = (png, x, y) => { const i = (y * png.width + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
const near = (c, t, d) => Math.abs(c[0] - t[0]) <= d && Math.abs(c[1] - t[1]) <= d && Math.abs(c[2] - t[2]) <= d;
const PANEL = [215, 220, 237], RULE = [187, 187, 204], CHROME = [0, 73, 118], BLACK = [0, 0, 0];

// Bounding box [l, t, r, b] of every pixel within `d` of `colour` inside a rectangle.
function colourBox(png, colour, d, [x0, y0, x1, y1]) {
  let l = Infinity, t = Infinity, r = -1, b = -1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (near(px(png, x, y), colour, d)) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); }
  }
  return [l, t, r, b];
}
// The y of every horizontal line of `colour`: rows where it covers at least
// 80% of x0..x1. A single column would also catch grey anti-aliasing in text.
function hLines(png, colour, d, [x0, x1], [y0, y1]) {
  const ys = [];
  for (let y = y0; y < y1; y++) {
    let n = 0;
    for (let x = x0; x < x1; x++) if (near(px(png, x, y), colour, d)) n++;
    if (n >= 0.8 * (x1 - x0)) ys.push(y);
  }
  return ys;
}
// The x of every pixel in one row that matches `colour`.
function columnsAt(png, colour, d, y, [x0, x1]) {
  const xs = [];
  for (let x = x0; x < x1; x++) if (near(px(png, x, y), colour, d)) xs.push(x);
  return xs;
}
// One [top, bottom, left] per line of text: runs of pixel rows carrying dark
// ink, with the leftmost inked x. Runs a row or two apart are one line (a
// subscript's tail, a comma's).
function textLines(png, [x0, y0, x1, y1]) {
  const runs = [];
  let run = null;
  for (let y = y0; y < y1; y++) {
    let left = Infinity;
    for (let x = x0; x < x1; x++) { const c = px(png, x, y); if (c[0] + c[1] + c[2] < 300) { left = x; break; } }
    if (left < Infinity) {
      if (run && y - run[1] <= 3) { run[1] = y; run[2] = Math.min(run[2], left); }
      else { run = [y, y, left]; runs.push(run); }
    }
  }
  return runs.flat();
}

// [what, how to read it, pixels of tolerance]
const LANDMARKS = [
  ['the frame\'s left and right border',      (p) => columnsAt(p, BLACK, 30, 110, [918, 1280]), 0],
  ['the frame\'s top border',                 (p) => hLines(p, BLACK, 30, [930, 1270], [56, 70]), 0],
  ['the frame\'s bottom border',              (p) => hLines(p, BLACK, 30, [930, 1270], [955, 966]), 0],
  ['the close button and its focus ring',     (p) => colourBox(p, CHROME, 10, [1180, 64, 1277, 120]), 0],
  ['the search field',                        (p) => colourBox(p, [118, 118, 118], 30, [926, 110, 1100, 146]), 0],
  ['the SI checkbox',                         (p) => colourBox(p, [118, 118, 118], 30, [926, 150, 946, 176]), 0],
  ['the words "SI Reference Intervals"',      (p) => textLines(p, [948, 150, 1100, 180]), 2],
  ['the tab strip',                           (p) => colourBox(p, RULE, 6, [926, 185, 1277, 214]), 1],
  ['the table background',                    (p) => colourBox(p, PANEL, 2, [900, 150, 1280, 966]), 0],
  ['the rule above each row, name column',    (p) => hLines(p, RULE, 8, [930, 1120], [214, 965]), 0],
  ['the rule above each row, value column',   (p) => hLines(p, RULE, 8, [1140, 1255], [214, 965]), 0],
  ['each line of text in the name column',    (p) => textLines(p, [927, 214, 1125, 965]), 2],
  ['each line of text in the value column',   (p) => textLines(p, [1130, 214, 1262, 965]), 2],
  ['the scrollbar gutter',                    (p) => columnsAt(p, [250, 250, 250], 1, 700, [1255, 1280]), 0],
  ['the scrollbar thumb',                     (p) => columnsAt(p, [193, 193, 193], 4, 300, [1255, 1280]), 0],
  ['the Lab Values button under the pointer', (p) => colourBox(p, [50, 91, 119], 2, [900, 0, 1100, 62]), 0],
];

test('the app draws the panel where reference/step1-new-labs.png has it', async () => {
  await appShow('Serum', false);
  // The capture's state: just opened from the header, so the pointer is on
  // the Lab Values button and focus is on the close button.
  await app.click('#labsClose');
  await app.click('#LabValues');
  await app.waitForSelector('#labTable');
  const shot = PNG.sync.read(await app.screenshot());
  const wrong = [];
  for (const [name, read, tol] of LANDMARKS) {
    const want = read(CAPTURE), got = read(shot);
    if (!want.length || want.some((n) => !Number.isFinite(n) || n < 0)) {
      wrong.push(`${name}: not found in the capture — the landmark itself is broken`);
    } else if (want.length !== got.length || want.some((n, i) => Math.abs(n - got[i]) > tol)) {
      wrong.push(`${name}:\n      capture ${want.join(',')}\n      app     ${got.join(',')}`);
    }
  }
  assert.deepEqual(wrong, [], `${wrong.length} of ${LANDMARKS.length} landmarks differ`);
});
