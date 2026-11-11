import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { parseLabs, serialize } from '../../tools/gen-labs.mjs';
const require = createRequire(import.meta.url);
const labs = require('../../js/labs.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

// The shape data/labvalues.js has: the driver's rows, three [tag, class, text]
// cells each. A continuation row has an empty name cell.
const ROWS = [
  [['td', 'table-cell-1', 'Alanine aminotransferase (ALT)'], ['td', 'table-cell-2', '10–40 U/L'], ['td', 'table-cell-3', '10–40 U/L']],
  [['td', 'table-cell-1-indent1', 'Sodium (Na⁺)'], ['td', 'table-cell-2', '136–146 mEq/L'], ['td', 'table-cell-3', '136–146 mmol/L']],
  [['th', 'table-cell-header', 'Electrolytes, serum'], ['td', 'table-cell-2', ''], ['td', 'table-cell-3', '']],
  [['td', 'table-cell-1', 'Creatine kinase'], ['td', 'table-cell-2', 'Male: 25–90 U/L'], ['td', 'table-cell-3', '25–90 U/L']],
  [['td', 'table-cell-1', ''], ['td', 'table-cell-2', 'Female: 10–70 U/L'], ['td', 'table-cell-3', '10–70 U/L']],
];

test('matches returns row indices, case-insensitively', () => {
  assert.deepEqual(labs.matches(ROWS, 'sodium'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'SODIUM'), [1]);
});

test('an empty query marks nothing', () => {
  assert.deepEqual(labs.matches(ROWS, ''), []);
});

test('matches never removes rows — it only reports which to mark', () => {
  // The driver keeps every row visible and underlines hits. Guard against a
  // future change that reintroduces filtering.
  const before = ROWS.length;
  const hits = labs.matches(ROWS, 'alanine');
  assert.equal(ROWS.length, before, 'matches() must not mutate the row array');
  assert.deepEqual(hits, [0]);
  assert.equal(ROWS[hits[0]][0][2], 'Alanine aminotransferase (ALT)');
});

test('matches also hits the value text, section headers and continuation rows', () => {
  assert.deepEqual(labs.matches(ROWS, 'mEq'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'electrolytes'), [2]);
  assert.deepEqual(labs.matches(ROWS, 'female'), [4]);
});

// matches() reporting indices is necessary but not sufficient: the render
// path could still filter on its own. These assert on the rendered markup.
test('a search query never removes rows from the rendered table', () => {
  const all  = labs.tableMarkup(ROWS, []);
  const some = labs.tableMarkup(ROWS, labs.matches(ROWS, 'sodium'));
  assert.equal((all.match(/<tr/g) || []).length, ROWS.length);
  assert.equal((some.match(/<tr/g) || []).length, ROWS.length, 'searching must mark rows, never remove them');
  assert.match(some, /class="table-cell-1-indent1 searched"/);
});

test('a hit on a continuation row underlines its value, since it has no name', () => {
  const html = labs.tableMarkup(ROWS, labs.matches(ROWS, 'female'));
  assert.match(html, /<td class="table-cell-1"><\/td><td class="table-cell-2 searched">Female/);
});

test('the SI column is rendered in both checkbox states, only isVisible toggles', () => {
  const off = labs.tableMarkup(ROWS, [], false);
  const on  = labs.tableMarkup(ROWS, [], true);
  assert.equal((off.match(/table-cell-3/g) || []).length, ROWS.length, 'SI column must exist when the box is clear');
  assert.equal((on.match(/table-cell-3/g) || []).length, ROWS.length, 'SI column must exist when the box is checked');
  assert.ok(!/isVisible/.test(off), 'hidden when clear');
  assert.equal((on.match(/table-cell-3 isVisible/g) || []).length, ROWS.length, 'revealed when checked');
  // and conventional units survive in both — SI is alongside, never instead of
  assert.equal((off.match(/table-cell-2/g) || []).length, ROWS.length);
  assert.equal((on.match(/table-cell-2/g) || []).length, ROWS.length);
  assert.ok(!/table-cell-2[^"]*isVisible/.test(on), 'only the third column toggles');
});

test('tableMarkup keeps the driver\'s cell tags and classes, and its table attributes', () => {
  const html = labs.tableMarkup(ROWS, [], false, { cellspacing: '0', cellpadding: '5' });
  assert.match(html, /^<table id="labTable" cellspacing="0" cellpadding="5"><tbody>/);
  assert.match(html, /<tr><th class="table-cell-header">Electrolytes, serum<\/th><td class="table-cell-2"><\/td><td class="table-cell-3"><\/td><\/tr>/,
    'section rows keep all three columns so the grid stays aligned');
  // Only Serum carries the attributes in the driver; the other tabs must not get them.
  assert.match(labs.tableMarkup(ROWS, [], false, {}), /^<table id="labTable"><tbody>/);
});

// The defect this replaced: every " // " was turned into <br>, but the driver
// prints those slashes (reference/step1-new-labs.png, "Bilirubin, Total //
// Direct").
test('a " // " in a cell is printed as text, never turned into a line break', () => {
  const html = labs.tableMarkup([[['td', 'table-cell-1', 'A // B'], ['td', 'table-cell-2', 'c // d'], ['td', 'table-cell-3', 'e // f']]], []);
  assert.doesNotMatch(html, /<br/);
  assert.match(html, />A \/\/ B</);
  assert.match(html, />c \/\/ d</);
});

test('every cell is escaped, so data renders as text, not tags', () => {
  const rows = [[['td', 'table-cell-1', '<script>alert(1)</script>'], ['td', 'x" onmouseover="y', 'A & B "quoted" <tag>'], ['td', 'table-cell-3', '<br>']]];
  const html = labs.tableMarkup(rows, []);
  assert.doesNotMatch(html, /<script>|<br>|<tag>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /A &amp; B &quot;quoted&quot; &lt;tag&gt;/);
  assert.match(html, /class="x&quot; onmouseover=&quot;y"/, 'a class cannot break out of its attribute');
  assert.match(labs.tableMarkup([[['script', 'c', 'x'], ['td', 'c', ''], ['td', 'c', '']]], []), /<td class="c">x<\/td>/,
    'an unknown tag name falls back to td');
});

test('raised and lowered characters are drawn as the driver\'s shifted spans', () => {
  assert.equal(labs.cellMarkup('Bicarbonate (HCO₃⁻)'),
    'Bicarbonate (HCO<span class="labLowered">3</span><span class="labRaised">–</span>)');
  assert.equal(labs.cellMarkup('4.5–11.0 x 10⁹/L'), '4.5–11.0 x 10<span class="labRaised">9</span>/L');
  assert.equal(labs.cellMarkup('a < b'), 'a &lt; b');
});

test('tabsMarkup escapes a tab key so it cannot break out of the data-tab attribute', () => {
  const html = labs.tabsMarkup({ 'Serum" onmouseover="x': {} });
  assert.doesNotMatch(html, /data-tab="Serum" onmouseover="x"/, 'an unescaped quote would break out of the attribute');
  assert.match(html, /data-tab="Serum&quot; onmouseover=&quot;x"/);
});

test('tabs expose the active tab as the sole keyboard tab stop', () => {
  const html = labs.tabsMarkup({ Serum: {}, Blood: {} });
  assert.equal((html.match(/<li /g) || []).length, 2, 'tabs are list items, as in the driver');
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  assert.equal((html.match(/aria-controls="labBody"/g) || []).length, 2);
  assert.match(html, /role="tab" id="labTab-0" aria-controls="labBody"/);
  assert.match(html, /role="tab" id="labTab-1" aria-controls="labBody"/);
  assert.equal((html.match(/aria-selected="true"/g) || []).length, 1);
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1);
  assert.equal((html.match(/tabindex="-1"/g) || []).length, 1);
});

// --- the data file against the capture it is generated from ---------------

const capture = readFileSync(join(root, 'reference/itd-panels.txt'), 'utf8');
const shipped = readFileSync(join(root, 'data/labvalues.js'), 'utf8');

test('data/labvalues.js is exactly what tools/gen-labs.mjs produces from the capture', () => {
  assert.equal(shipped, serialize(parseLabs(capture)),
    'data/labvalues.js has drifted from reference/itd-panels.txt — run `node tools/gen-labs.mjs`');
});

test('the shipped data has the driver\'s four tabs, row for row', () => {
  const sandbox = { window: {} };
  vm.runInNewContext(shipped, sandbox);
  const data = JSON.parse(JSON.stringify(sandbox.window.STEP1_LABS)); // out of the vm's realm
  assert.deepEqual(Object.keys(data), ['Serum', 'Cerebrospinal', 'Blood', 'Urine and BMI']);
  // Counted independently of the generator: <tr> elements per table in the capture.
  const frame = capture.slice(capture.indexOf('### FRAME ExhibitFrame'), capture.indexOf('### FRAME UpToDateFrameID'));
  const tables = frame.split('<table class="').slice(1);
  assert.equal(tables.length, 4);
  Object.keys(data).forEach((label, i) => {
    assert.equal(data[label].rows.length, (tables[i].match(/<tr>/g) || []).length, `${label} row count`);
    for (const row of data[label].rows) {
      assert.equal(row.length, 3);
      for (const cell of row) {
        assert.match(cell[0], /^t[hd]$/);
        assert.match(cell[1], /^table-cell-[a-z0-9-]+$/);
        assert.doesNotMatch(cell[2], /<\/?[a-z]|&\w+;/i, 'cell text is plain text, with no markup or entities left in it');
      }
    }
  });
  assert.deepEqual(data.Serum.table, { cellspacing: '0', cellpadding: '5' });
  assert.deepEqual(data.Blood.table, {});
});
