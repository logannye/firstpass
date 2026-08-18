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
  assert.match(html, /answered/);
  assert.match(html, /unanswered/);
  assert.match(html, /navmark/);
  assert.match(html, /navnotes/);
  assert.match(html, /<li class="key">Key<\/li>/);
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
