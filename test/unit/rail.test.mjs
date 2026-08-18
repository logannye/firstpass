import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// Each test is self-sufficient: it resets the module cache and rebuilds
// global.S1.icons itself, rather than relying on a previous test having
// populated it. A failure in one test must not cascade into a misleading
// failure in the other.
beforeEach(() => {
  global.window = undefined;
  delete require.cache[require.resolve('../../js/icons.js')];
  delete require.cache[require.resolve('../../js/rail.js')];
  const icons = require('../../js/icons.js');
  global.S1 = { icons: icons };
});

test('rail marks the current item selected and reflects per-item state', () => {
  const rail = require('../../js/rail.js');

  const html = rail.markup([
    { id: 'q1', answered: true,  marked: false, hasNote: false },
    { id: 'q2', answered: false, marked: true,  hasNote: true  },
  ], 1);

  assert.match(html, /class="[^"]*selected/);
  assert.equal((html.match(/<li/g) || []).length, 3, 'two items plus the key row');
  // \b, not a bare substring match: "unanswered" contains "answered" as a
  // literal substring, so a plain /answered/ test passes on EITHER state
  // and cannot actually distinguish them (fix round 2, I2).
  assert.match(html, /class="[^"]*\banswered\b/, 'q1 (answered) must carry the answered class');
  assert.match(html, /class="[^"]*\bunanswered\b/, 'q2 (unanswered) must carry the unanswered class');
  // navmark/navnotes are wrapper spans rail.js emits unconditionally on
  // every row (see markup() below) -- their mere presence proves nothing
  // about whether q2 is actually marked or noted. Only q2 carries either
  // state here, so exactly one flag and one pencil icon must appear.
  assert.equal((html.match(/class="bi bi-flag-fill"/g) || []).length, 1,
    'exactly the one marked row (q2) must render the flag icon');
  assert.equal((html.match(/class="bi bi-pencil-fill"/g) || []).length, 1,
    'exactly the one row with a note (q2) must render the pencil icon');
  assert.match(html, /<li class="key">Key<\/li>/);
});

// Fix round 2, I2: the reviewer gutted rail.js to emit the navmark/navnotes
// wrapper spans with no icon inside and drop the marked/hasNote classes
// entirely, and the suite as it stood (checking only for the wrapper spans
// and for the bare substring "answered") stayed green. These two tests,
// written in the same two-sided shape as 'rail renders the status dot only
// while an item is unanswered' below, assert presence AND absence so that
// mutation cannot pass silently again.
test('rail shows the flag icon on a marked row and never on an unmarked one', () => {
  const rail = require('../../js/rail.js');
  const markedHtml = rail.markup([{ id: 'a', marked: true }], -1);
  const unmarkedHtml = rail.markup([{ id: 'a', marked: false }], -1);
  assert.match(markedHtml, /class="bi bi-flag-fill"/, 'a marked row must render the flag icon');
  assert.doesNotMatch(unmarkedHtml, /class="bi bi-flag-fill"/, 'an unmarked row must not render the flag icon');
  assert.match(markedHtml, /class="[^"]*\bmarked\b/, 'a marked row must carry the marked class');
  assert.doesNotMatch(unmarkedHtml, /class="[^"]*\bmarked\b/, 'an unmarked row must not carry the marked class');
});

test('rail shows the pencil icon on a row with a note and never on one without', () => {
  const rail = require('../../js/rail.js');
  const noteHtml = rail.markup([{ id: 'a', hasNote: true }], -1);
  const noNoteHtml = rail.markup([{ id: 'a', hasNote: false }], -1);
  assert.match(noteHtml, /class="bi bi-pencil-fill"/, 'a row with a note must render the pencil icon');
  assert.doesNotMatch(noNoteHtml, /class="bi bi-pencil-fill"/, 'a row without a note must not render the pencil icon');
  assert.match(noteHtml, /class="[^"]*\bhasNote\b/, 'a row with a note must carry the hasNote class');
  assert.doesNotMatch(noNoteHtml, /class="[^"]*\bhasNote\b/, 'a row without a note must not carry the hasNote class');
});

test('rail numbers items from 1', () => {
  const rail = require('../../js/rail.js');
  const html = rail.markup([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 0);
  assert.match(html, /class="navseq">1</);
  assert.match(html, /class="navseq">3</);
});

test('rail renders the status dot only while an item is unanswered', () => {
  // Matches the live driver (starttest.com), measured directly: circle-fill
  // is present in .navans before answering and the span is emptied after.
  const rail = require('../../js/rail.js');
  const answeredHtml = rail.markup([{ id: 'a', answered: true }], -1);
  const unansweredHtml = rail.markup([{ id: 'a', answered: false }], -1);
  assert.doesNotMatch(answeredHtml, /circle-fill/, 'answered item must have no dot');
  assert.match(unansweredHtml, /circle-fill/, 'unanswered item must show the dot');
});
