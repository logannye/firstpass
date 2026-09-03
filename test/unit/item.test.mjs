import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../js/icons.js');
require('../../js/media.js');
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

test('Mark Question has one native checkbox tab stop, not a duplicate container stop', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: true });
  assert.match(html, /<div class="markBtnContainer">/);
  assert.doesNotMatch(html, /<div class="markBtnContainer"[^>]*tabindex=/);
  assert.match(html, /<input type="checkbox" id="markBtn"/);
  assert.match(html, /<label class="markBtnLabel" for="markBtn">/);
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

test('a blank line in the stem starts a new paragraph; a single newline is a break', () => {
  const html = item.markup(
    { id: 'x', stem: 'Serologic studies show:\n\nHBsAg: negative\nanti-HBs: positive\n\nWhich of the following?', options: [] },
    { struck: [], strikeoutVisible: true });
  const stem = html.slice(html.indexOf('ITSStemText'), html.indexOf('optionOutline') >>> 0 || undefined);
  assert.equal((stem.match(/<p>/g) || []).length, 3, 'three blank-line-separated paragraphs');
  assert.equal((stem.match(/<br>/g) || []).length, 1, 'one single-newline break, inside the middle paragraph');
  assert.match(stem, /HBsAg: negative<br>anti-HBs: positive/);
});

test('a stem with no newlines is still exactly one paragraph', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: true });
  const stem = html.slice(html.indexOf('ITSStemText'), html.indexOf('optionOutline'));
  assert.equal((stem.match(/<p>/g) || []).length, 1);
  assert.ok(!/<br>/.test(stem));
});

test('paragraph splitting cannot be used to inject markup', () => {
  const html = item.markup(
    { id: 'x', stem: 'first\n\n<script>alert(1)</script>\n<img src=x onerror=alert(1)>', options: [] },
    { struck: [], strikeoutVisible: true });
  assert.ok(!/<script/.test(html), 'script tag must be escaped');
  assert.ok(!/<img/.test(html), 'img tag must be escaped');
  assert.match(html, /&lt;script&gt;/);
});

test('structured stems render tables, lists, and charts without accepting raw HTML', () => {
  const html = item.markup({
    id: 'rich',
    stem: 'fallback',
    stemBlocks: [
      { type: 'paragraph', content: [
        { text: 'Serum ' }, { text: 'Na+', superscript: true }, { text: '<script>bad</script>' },
      ] },
      { type: 'table', headers: ['Test', 'Result'], rows: [['Glucose', '90 mg/dL']] },
      { type: 'list', items: ['first', 'second'] },
      { type: 'chart', title: 'Pressure <img src=x>', labels: ['Rest', 'Exercise'], values: [90, 150] },
    ],
    options: [],
  }, { struck: [], strikeoutVisible: true });

  assert.match(html, /<table class="s1-stem-table">/);
  assert.match(html, /<ul class="s1-stem-list">/);
  assert.match(html, /<svg viewBox=/);
  assert.match(html, /<sup>Na\+<\/sup>/);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img src=x>'));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Pressure &lt;img src=x&gt;/);
});

test('a safe media gallery replaces the old bare image seam', () => {
  const html = item.markup({ ...Q, media: { src: 'scan.png', alt: 'Chest radiograph' } },
    { struck: [], strikeoutVisible: true });
  assert.match(html, /data-media-host/);
  assert.match(html, /class="s1-media-viewer"/);
  assert.match(html, /class="s1-media-image"/);
});

test('unsafe media URLs do not put an item into viewer layout', () => {
  const question = { ...Q, media: { src: 'javascript:alert(1)' } };
  assert.equal(item.hasMedia(question), false);
  assert.ok(!item.markup(question, { struck: [], strikeoutVisible: true }).includes('ITSStemRight'));
});
