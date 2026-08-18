import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../js/icons.js');
const item = require('../../js/item.js');

const Q = {
  id: 'q1',
  stem: 'A 53-year-old woman comes to the office.',
  options: [
    { label: 'A', text: 'Anti-citrullinated peptide antibody' },
    { label: 'B', text: 'Antimitochondrial antibody assay' },
  ],
};

test('renders the mark control, stem and an option row per option', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: true });
  assert.match(html, /markBtnContainer/);
  assert.match(html, /Mark Question/);
  assert.match(html, /ITSStemText/);
  assert.match(html, /A 53-year-old woman/);
  assert.equal((html.match(/ITSMCOptionTable/g) || []).length, 2);
  assert.match(html, /optionOutline/);
});

test('the selected option is checked and no other is', () => {
  const html = item.markup(Q, { answer: 'B', struck: [], strikeoutVisible: true });
  const rows = html.split('ITSMCOptionTable');
  assert.ok(!/checked/.test(rows[1]), 'A must not be checked');
  assert.ok(/checked/.test(rows[2]), 'B must be checked');
});

test('struck options carry the struck class', () => {
  const html = item.markup(Q, { struck: ['A'], strikeoutVisible: true });
  assert.match(html, /class="[^"]*struck/);
});

test('hiding strikeout removes the buttons entirely', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: false });
  assert.ok(!/strikeout-btn/.test(html));
});

test('stem text is escaped, not injected as markup', () => {
  const html = item.markup(
    { id: 'x', stem: '<img src=x onerror=alert(1)>', options: [] },
    { struck: [], strikeoutVisible: true });
  assert.ok(!/<img/.test(html), 'stem must be escaped');
  assert.match(html, /&lt;img/);
});

test('option label and text are escaped, not injected as markup', () => {
  const html = item.markup(
    { id: 'x', stem: 'ok', options: [
      { label: '<b>A', text: '<img src=x onerror=alert(1)>' }
    ] },
    { struck: [], strikeoutVisible: true });
  assert.ok(!/<img/.test(html), 'option text must be escaped');
  assert.ok(!/<b>A/.test(html), 'option label must be escaped');
  assert.match(html, /&lt;img/);
});

test('a question id containing a quote cannot break out of an attribute', () => {
  const html = item.markup(
    { id: 'q" onload="evil()', stem: 'ok', options: [{ label: 'A', text: 'aa' }] },
    { struck: [], strikeoutVisible: true });
  // A raw (unescaped) `"` immediately before ` onload="` is what a real
  // breakout looks like: it closes the name="..."/id="..." attribute early
  // and opens onload="evil()" as a live attribute on the element. Escaped
  // output still contains the literal substring "onload=" as harmless text
  // (esc() only touches & < > " ', not the word itself) inside
  // `&quot; onload=&quot;`, so a bare /onload=/ match can't tell a real
  // breakout apart from safely-escaped text and fails on already-correct
  // output. Check for the actual attack shape instead.
  assert.ok(!html.includes('" onload="'), 'id must not escape its attribute context');
});
