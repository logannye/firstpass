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

// A second and third tab, so a search can be asked about tabs that are not
// the open one.
const DATA = {
  Serum: { table: { cellspacing: '0', cellpadding: '5' }, rows: ROWS },
  Cerebrospinal: { table: {}, rows: [
    [['th', 'table-cell-header', 'Cerebrospinal Fluid'], ['th', 'table-cell-header2', 'Reference Range'], ['th', 'table-cell-header3', 'SI Reference Intervals']],
    [['td', 'table-cell-1', 'Glucose'], ['td', 'table-cell-2', '40–70 mg/dL'], ['td', 'table-cell-3', '2.2–3.9 mmol/L']],
  ] },
  Blood: { table: {}, rows: [
    [['td', 'table-cell-1', 'Leukocyte count (WBC)'], ['td', 'table-cell-2', '4500–11,000/mm³'], ['td', 'table-cell-3', '4.5–11.0 x 10⁹/L']],
    [['td', 'table-cell-1', 'Erythrocyte count'], ['td', 'table-cell-2', 'Male: 4.3–5.9 million/mm³'], ['td', 'table-cell-3', '4.3–5.9 x 10¹²/L']],
  ] },
};

// The text each <mark> in a piece of markup wraps, in order.
const marked = (html) => [...html.matchAll(/<mark>(.*?)<\/mark>/g)].map((m) => m[1]);

// --- which tabs hold a match -------------------------------------------------
//
// The USMLE's Step 1 tutorial (its Lab Values screen): results are highlighted
// in the category that is open AND the tabs of the other categories holding a
// result are highlighted too. Measured on the driver 2026-11-12: every tab
// whose table holds a match gets class `searched`, the open one included.

test('every tab that holds a match is reported, whichever tab is open', () => {
  assert.deepEqual(labs.tabHits(DATA, 'sodium'), ['Serum']);
  assert.deepEqual(labs.tabHits(DATA, 'glucose'), ['Cerebrospinal']);
  assert.deepEqual(labs.tabHits(DATA, 'WBC'), ['Blood']);
  assert.deepEqual(labs.tabHits(DATA, 'u/l'), ['Serum']);
  assert.deepEqual(labs.tabHits(DATA, 'count'), ['Blood']);
  assert.deepEqual(labs.tabHits(DATA, 'e'), ['Serum', 'Cerebrospinal', 'Blood']);
});

test('no query, or a query nothing matches, reports no tab', () => {
  assert.deepEqual(labs.tabHits(DATA, ''), []);
  assert.deepEqual(labs.tabHits(DATA, '   '), []);
  assert.deepEqual(labs.tabHits(DATA, 'zzzz'), []);
  assert.deepEqual(labs.tabHits(DATA, undefined), []);
});

test('a tab is reported for a match in its hidden SI column alone, as the driver does', () => {
  // "mmol" is only ever in the third column, which is display:none until the
  // SI box is ticked. The driver searches it all the same (measured: "1.0"
  // underlines Blood for "4.5–11.0 x 10⁹/L", an SI cell).
  assert.deepEqual(labs.tabHits(DATA, 'mmol'), ['Serum', 'Cerebrospinal']);
  assert.deepEqual(labs.tabHits(DATA, '1.0'), ['Blood']);
});

test('tabsMarkup underlines exactly the tabs it is told hold a match, open or not', () => {
  const html = labs.tabsMarkup(DATA, ['Cerebrospinal', 'Blood']);
  assert.match(html, /<li class="labTab active" [^>]*data-tab="Serum"/, 'the open tab holds no match here');
  assert.match(html, /<li class="labTab searched" [^>]*data-tab="Cerebrospinal"/);
  assert.match(html, /<li class="labTab searched" [^>]*data-tab="Blood"/);
  assert.match(labs.tabsMarkup(DATA, ['Serum']), /<li class="labTab active searched" [^>]*data-tab="Serum"/,
    'the open tab is underlined too when it holds a match');
  assert.doesNotMatch(labs.tabsMarkup(DATA), /searched/, 'no search, no underline');
  assert.doesNotMatch(labs.tabsMarkup(DATA, []), /searched/);
});

// --- what counts as a match ---------------------------------------------------
//
// The driver hands the field's text to mark.js with that library's defaults
// (read in the driver's own code, and each rule below seen on the driver
// 2026-11-12): case is ignored, a match may sit inside a word, the words of a
// query are looked for separately, and a match lies inside ONE text node.

test('the search ignores case and matches inside a word', () => {
  assert.deepEqual(marked(labs.cellMarkup('Glucose', 'GLUC')), ['Gluc']);
  assert.deepEqual(marked(labs.cellMarkup('Lactate dehydrogenase', 'Na')), ['na']);
  assert.deepEqual(marked(labs.cellMarkup('Leukocyte count (WBC)', 'wbc')), ['WBC']);
});

test('every occurrence in a cell is marked', () => {
  const text = 'Alanine aminotransferase (ALT)';
  assert.equal(marked(labs.cellMarkup(text, 'a')).length, text.match(/a/gi).length);
  assert.deepEqual(marked(labs.cellMarkup('0.1–1.0 mg/dL // 0.0–0.3 mg/dL', 'mg/dL')), ['mg/dL', 'mg/dL']);
});

test('each word of a query is looked for on its own', () => {
  assert.deepEqual(marked(labs.cellMarkup('Bilirubin, Total // Direct', 'total direct')), ['Total', 'Direct']);
  assert.deepEqual(marked(labs.cellMarkup('Sodium (Na⁺)', 'potassium  sodium')), ['Sodium']);
  assert.deepEqual(labs.terms('  sodium   potassium sodium '), ['potassium', 'sodium'],
    'distinct words, longest first, as mark.js orders them');
  assert.deepEqual(labs.terms(''), []);
  assert.deepEqual(labs.terms('   '), []);
});

test('characters that mean something in a pattern are searched for as themselves', () => {
  assert.deepEqual(marked(labs.cellMarkup('Leukocyte count (WBC)', '(WBC)')), ['(WBC)']);
  assert.deepEqual(marked(labs.cellMarkup('0.1–1.0 mg/dL', '1.0')), ['1.0']);
  assert.deepEqual(marked(labs.cellMarkup('0.1–110 mg/dL', '1.0')), [], 'a dot is a dot, not "any character"');
  assert.deepEqual(marked(labs.cellMarkup('a < b', '<')), ['&lt;'], 'and the mark wraps escaped text');
});

test('a match never runs across a raised or lowered character', () => {
  // In the driver each of those is a <span> of its own, so the text either
  // side of it is a separate text node and mark.js does not join them.
  assert.deepEqual(marked(labs.cellMarkup('Sodium (Na⁺)', 'na')), ['Na']);
  assert.deepEqual(marked(labs.cellMarkup('Sodium (Na⁺)', 'na+')), []);
  assert.equal(labs.cellMarkup('Sodium (Na⁺)', '+'), 'Sodium (Na<span class="labRaised"><mark>+</mark></span>)',
    'a raised character can itself be the match, and the mark sits inside its span');
  assert.deepEqual(marked(labs.cellMarkup('Pco₂', 'pco')), ['Pco']);
  assert.deepEqual(marked(labs.cellMarkup('Pco₂', 'pco2')), []);
});

test('a match never runs from one cell into the next', () => {
  // The first name cell ends "(ALT)" and the cell beside it starts "10": run
  // together that is in no single cell, so it is not found.
  assert.deepEqual(marked(labs.tableMarkup(ROWS, '(ALT)10')), []);
  // With a space it is two words, each found on its own, cell by cell.
  const html = labs.tableMarkup(ROWS, 'ALT) 10');
  assert.deepEqual([...new Set(marked(html))], ['ALT)', '10']);
  assert.doesNotMatch(html, /<mark>[^<]*<\/t[dh]>/, 'no mark is left open across a cell boundary');
});

// The table's markup is what is drawn, so these assert on it rather than on
// the helpers above.
test('a search query never removes rows from the rendered table', () => {
  const all  = labs.tableMarkup(ROWS, '');
  const some = labs.tableMarkup(ROWS, 'sodium');
  assert.equal((all.match(/<tr/g) || []).length, ROWS.length);
  assert.equal((some.match(/<tr/g) || []).length, ROWS.length, 'searching must mark matches, never remove rows');
  assert.doesNotMatch(all, /<mark>/);
});

test('the matched text itself is marked, and no cell is underlined', () => {
  const html = labs.tableMarkup(ROWS, 'sodium');
  assert.match(html, /<td class="table-cell-1-indent1"><mark>Sodium<\/mark> \(Na<span class="labRaised">\+<\/span>\)<\/td>/);
  assert.deepEqual(marked(html), ['Sodium']);
  // Measured on the driver: the `searched` underline goes on a TAB; no table
  // cell ever gets it. (This panel used to underline the row's name cell.)
  assert.doesNotMatch(html, /searched/);
});

test('a match in a value, a section header or a continuation row is marked where it is', () => {
  assert.match(labs.tableMarkup(ROWS, 'mEq'), /<td class="table-cell-2">136–146 <mark>mEq<\/mark>\/L<\/td>/);
  assert.match(labs.tableMarkup(ROWS, 'electrolytes'), /<th class="table-cell-header"><mark>Electrolytes<\/mark>, serum<\/th>/);
  assert.match(labs.tableMarkup(ROWS, 'female'), /<td class="table-cell-1"><\/td><td class="table-cell-2"><mark>Female<\/mark>: 10–70 U\/L<\/td>/);
});

test('the SI column is rendered in both checkbox states, only isVisible toggles', () => {
  const off = labs.tableMarkup(ROWS, '', false);
  const on  = labs.tableMarkup(ROWS, '', true);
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
  const html = labs.tableMarkup(ROWS, '', false, { cellspacing: '0', cellpadding: '5' });
  assert.match(html, /^<table id="labTable" cellspacing="0" cellpadding="5"><tbody>/);
  assert.match(html, /<tr><th class="table-cell-header">Electrolytes, serum<\/th><td class="table-cell-2"><\/td><td class="table-cell-3"><\/td><\/tr>/,
    'section rows keep all three columns so the grid stays aligned');
  // Only Serum carries the attributes in the driver; the other tabs must not get them.
  assert.match(labs.tableMarkup(ROWS, '', false, {}), /^<table id="labTable"><tbody>/);
});

// The defect this replaced: every " // " was turned into <br>, but the driver
// prints those slashes (reference/step1-new-labs.png, "Bilirubin, Total //
// Direct").
test('a " // " in a cell is printed as text, never turned into a line break', () => {
  const html = labs.tableMarkup([[['td', 'table-cell-1', 'A // B'], ['td', 'table-cell-2', 'c // d'], ['td', 'table-cell-3', 'e // f']]], '');
  assert.doesNotMatch(html, /<br/);
  assert.match(html, />A \/\/ B</);
  assert.match(html, />c \/\/ d</);
});

test('every cell is escaped, so data renders as text, not tags', () => {
  const rows = [[['td', 'table-cell-1', '<script>alert(1)</script>'], ['td', 'x" onmouseover="y', 'A & B "quoted" <tag>'], ['td', 'table-cell-3', '<br>']]];
  const html = labs.tableMarkup(rows, '');
  assert.doesNotMatch(html, /<script>|<br>|<tag>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /A &amp; B &quot;quoted&quot; &lt;tag&gt;/);
  assert.match(html, /class="x&quot; onmouseover=&quot;y"/, 'a class cannot break out of its attribute');
  assert.match(labs.tableMarkup([[['script', 'c', 'x'], ['td', 'c', ''], ['td', 'c', '']]], ''), /<td class="c">x<\/td>/,
    'an unknown tag name falls back to td');
});

test('raised and lowered characters are drawn as the driver\'s shifted spans', () => {
  assert.equal(labs.cellMarkup('Bicarbonate (HCO₃⁻)'),
    'Bicarbonate (HCO<span class="labLowered">3</span><span class="labRaised">–</span>)');
  assert.equal(labs.cellMarkup('4.5–11.0 x 10⁹/L'), '4.5–11.0 x 10<span class="labRaised">9</span>/L');
  assert.equal(labs.cellMarkup('a < b'), 'a &lt; b');
});

test('a run of raised digits is one span, and a raised sign is a span of its own, as the driver has them', () => {
  assert.equal(labs.cellMarkup('4.3–5.9 x 10¹²/L'), '4.3–5.9 x 10<span class="labRaised">12</span>/L');
  assert.equal(labs.cellMarkup('Magnesium (Mg²⁺)'),
    'Magnesium (Mg<span class="labRaised">2</span><span class="labRaised">+</span>)');
  assert.deepEqual(labs.textNodes('Thyroidal iodine (¹²³I) uptake'), ['Thyroidal iodine (', '123', 'I) uptake']);
  assert.deepEqual(labs.textNodes('Bicarbonate (HCO₃⁻)'), ['Bicarbonate (HCO', '3', '–', ')']);
  assert.deepEqual(labs.textNodes(''), []);
  // …which is what lets "12" find the exponent, as it does in the driver.
  assert.deepEqual(marked(labs.cellMarkup('4.3–5.9 x 10¹²/L', '12')), ['12']);
  assert.deepEqual(marked(labs.cellMarkup('Magnesium (Mg²⁺)', '2+')), []);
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

// The search works on text nodes, so the cells must be cut where the driver's
// are. Read straight off the captured DOM, independently of js/labs.js and of
// tools/gen-labs.mjs: a cell's text nodes are what lies between its tags.
test('every shipped cell is cut into the same text nodes as the driver\'s cell', () => {
  const sandbox = { window: {} };
  vm.runInNewContext(shipped, sandbox);
  const data = JSON.parse(JSON.stringify(sandbox.window.STEP1_LABS));
  const frame = capture.slice(capture.indexOf('### FRAME ExhibitFrame'), capture.indexOf('### FRAME UpToDateFrameID'));
  const decode = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const tables = frame.split('<table class="').slice(1).map((t) => t.slice(0, t.indexOf('</table>')));
  let cells = 0, cut = 0;
  Object.keys(data).forEach((label, i) => {
    const rows = [...tables[i].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((tr) =>
      [...tr[1].matchAll(/<t[hd] class="[^"]*">([\s\S]*?)<\/t[hd]>/g)].map((c) => c[1]));
    assert.equal(rows.length, data[label].rows.length, `${label} row count`);
    rows.forEach((row, r) => row.forEach((html, c) => {
      const nodes = html.split(/<[^>]+>/).map(decode);
      // The generator trims the cell; trim the same two ends here.
      nodes[0] = nodes[0].replace(/^\s+/, '');
      nodes[nodes.length - 1] = nodes[nodes.length - 1].replace(/\s+$/, '');
      const want = nodes.filter((t) => t !== '');
      assert.deepEqual(labs.textNodes(data[label].rows[r][c][2]), want, `${label} row ${r + 1} cell ${c + 1}`);
      cells++; if (want.length > 1) cut++;
    }));
  });
  assert.ok(cells > 300 && cut >= 20, `setup: ${cells} cells compared, ${cut} of them cut by a raised or lowered character`);
});

// MEASURED ON THE DRIVER, 2026-11-12 (the Lab Values panel of the USMLE's own
// public Step 1 practice software, driver 25.1.0.0): the number of highlighted
// matches in each tab's table, [Serum, Cerebrospinal, Blood, Urine and BMI],
// after typing the query. A tab was underlined exactly when its count was not
// zero. None of these numbers comes from this repository's code.
const DRIVER_MATCHES = {
  'Glucose':          [1, 1, 0, 0],
  'glucose':          [1, 1, 0, 0],
  'GLUCOSE':          [1, 1, 0, 0],
  'gluc':             [1, 1, 0, 0],
  'WBC':              [0, 0, 1, 0],
  'sodium':           [1, 0, 0, 0],
  'sodium potassium': [2, 0, 0, 0],
  'Na':               [4, 1, 0, 0],
  'so':               [2, 0, 1, 0],
  'mg/dL':            [20, 2, 0, 0],
  'hematocrit':       [0, 0, 1, 0],
  'total direct':     [5, 2, 0, 2],
  'pco':              [1, 0, 0, 0],
  '1.0':              [4, 0, 1, 0],
  'a':                [95, 6, 36, 13],
  'zzzz':             [0, 0, 0, 0],
};

test('the shipped tables give the driver\'s own match counts and underlined tabs, query by query', () => {
  const sandbox = { window: {} };
  vm.runInNewContext(shipped, sandbox);
  const data = JSON.parse(JSON.stringify(sandbox.window.STEP1_LABS));
  const names = Object.keys(data);
  const got = {}, tabs = {}, wantTabs = {};
  for (const [query, counts] of Object.entries(DRIVER_MATCHES)) {
    got[query] = names.map((name) => marked(labs.tableMarkup(data[name].rows, query)).length);
    tabs[query] = labs.tabHits(data, query);
    wantTabs[query] = names.filter((_, i) => counts[i] > 0);
  }
  assert.deepEqual(got, DRIVER_MATCHES);
  assert.deepEqual(tabs, wantTabs);
});
