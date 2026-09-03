import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const labs = require('../../js/labs.js');

const ROWS = [
  { name: 'Alanine aminotransferase (ALT)', conv: '10–40 U/L', si: '10–40 U/L' },
  { name: 'Sodium (Na+)', conv: '136–146 mEq/L', si: '136–146 mmol/L' },
  { section: 'Electrolytes, serum' },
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
  const after = ROWS.length;
  assert.equal(before, after, 'matches() must not mutate the row array');
  assert.equal(hits.length, 1);
  assert.ok(hits.every(i => i >= 0 && i < ROWS.length), 'indices must address the original rows');
  // The returned indices must address ROWS directly — not a filtered copy —
  // so the row they name is still the original row at that position.
  assert.equal(ROWS[hits[0]].name, 'Alanine aminotransferase (ALT)');
});

test('matches also hits the value text and section headers', () => {
  assert.deepEqual(labs.matches(ROWS, 'mEq'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'electrolytes'), [2]);
});

// The two behaviours above (matches() reports indices, never filters) are
// necessary but not sufficient: the actual render path — tableMarkup() —
// could still filter or drop the SI cell on its own and every test above
// would keep passing. These two close that gap directly on the rendered
// markup, the same seam paint() uses.
test('a search query never removes rows from the rendered table', () => {
  const all  = labs.tableMarkup(ROWS, []);                       // no query
  const some = labs.tableMarkup(ROWS, labs.matches(ROWS, 'sodium'));
  assert.equal((all.match(/<tr/g)  || []).length,
               (some.match(/<tr/g) || []).length,
               'searching must mark rows, never remove them');
  assert.match(some, /class="[^"]*searched/);
});

// Replaces the single-state version of this test (fix round 1): that one
// only ever exercised si=false (tableMarkup() closes over the module-level
// `si`, and the tests never call mount() to flip it), since its 2-arg call
// falls back to that default. Its name promised both checkbox states but
// only checked the one the app happens to start in. Verified live (see
// task-14-report.md, fix round 2) that a bug conditioning the cell on
// `!si` — present when clear, gone when checked — passes the OLD test's
// exact assertion (it only ever looked at the clear/si=false state) but is
// caught here by the `on` branch below. The explicit third argument added
// to tableMarkup() lets this test drive both states directly, and the last
// two assertions pin "alongside conventional units, never instead of them"
// — measured on the driver, previously unasserted.
test('the SI column is rendered in both checkbox states, only isVisible toggles', () => {
  const off = labs.tableMarkup(ROWS, [], false);
  const on  = labs.tableMarkup(ROWS, [], true);
  assert.match(off, /table-cell-3/, 'SI column must exist when the box is clear');
  assert.match(on,  /table-cell-3/, 'SI column must exist when the box is checked');
  assert.ok(!/table-cell-3[^"]*isVisible/.test(off), 'hidden when clear');
  assert.match(on, /table-cell-3[^"]*isVisible/,     'revealed when checked');
  // and conventional units survive in both — SI is alongside, never instead of
  assert.match(off, /table-cell-2/);
  assert.match(on,  /table-cell-2/);
});

// Fix round 2, I7: data/labvalues.js is the other user-editable data file
// (alongside data/questions.js, which item.js escapes rigorously at all
// nine of its own interpolation points) and tableMarkup()/tabsMarkup()
// previously interpolated r.name/r.section/the tab key unescaped -- into a
// `data-tab="` attribute in the tab case, where an unescaped quote breaks
// out of the attribute entirely, not just mis-renders as text.
test('tableMarkup escapes a row name/section that contains markup, so it renders as text, not tags', () => {
  const rows = [
    { name: '<script>alert(1)</script>' },
    { section: 'A & B "quoted" <tag>' },
  ];
  const html = labs.tableMarkup(rows, []);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /A &amp; B &quot;quoted&quot; &lt;tag&gt;/);
});

test('tabsMarkup escapes a tab key so it cannot break out of the data-tab attribute', () => {
  const html = labs.tabsMarkup({ 'Serum" onmouseover="x': [] });
  assert.doesNotMatch(html, /data-tab="Serum" onmouseover="x"/, 'an unescaped quote would break out of the attribute');
  assert.match(html, /data-tab="Serum&quot; onmouseover=&quot;x"/);
});

test('tabs expose the active tab as the sole keyboard tab stop', () => {
  const html = labs.tabsMarkup({ Serum: [], Blood: [] });
  assert.equal((html.match(/role="tab"/g) || []).length, 2);
  assert.equal((html.match(/aria-controls="labBody"/g) || []).length, 2);
  assert.match(html, /role="tab" id="labTab-0" aria-controls="labBody"/);
  assert.match(html, /role="tab" id="labTab-1" aria-controls="labBody"/);
  assert.equal((html.match(/aria-selected="true"/g) || []).length, 1);
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1);
  assert.equal((html.match(/tabindex="-1"/g) || []).length, 1);
});

test('tableMarkup mirrors the lab iframe header and section-cell structure', () => {
  const html = labs.tableMarkup([{ section: 'Electrolytes' }], [], false);
  assert.match(html, />SI Reference<\/th>/);
  assert.match(html,
    /<tr class="labSection"><th class="table-cell-header">Electrolytes<\/th><td class="table-cell-2"><\/td><td class="table-cell-3"><\/td><\/tr>/,
    'section rows keep all three columns so the grid stays aligned');
});

// The other half of I7: conv/si stay unescaped ON PURPOSE (they carry a
// real "<br>" the " // " delimiter is turned into), so a raw "<br>" in
// either must survive verbatim rather than becoming "&lt;br&gt;".
test('tableMarkup leaves conv/si unescaped so their intentional <br> survives', () => {
  const html = labs.tableMarkup([{ name: 'X', conv: 'a // b', si: 'c // d' }], []);
  assert.match(html, /a<br>b/);
  assert.match(html, /c<br>d/);
});
