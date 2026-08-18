import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const icons = require('../../js/icons.js');

test('svg() returns a 16x16 viewBox for a bootstrap icon', () => {
  const out = icons.svg('gear-fill');
  assert.match(out, /viewBox="0 0 16 16"/);
  assert.match(out, /<path/);
  assert.match(out, /class="bi bi-gear-fill"/);
});

test('svg() uses the Font Awesome viewBox for the flask', () => {
  assert.match(icons.svg('flask'), /viewBox="0 0 448 512"/);
});

test('svg() applies an extra class name', () => {
  assert.match(icons.svg('lock-fill', 'navicon'), /class="bi bi-lock-fill navicon"/);
});

test('svg() throws on an unknown icon rather than rendering nothing', () => {
  assert.throws(() => icons.svg('no-such-icon'), /unknown icon/);
});

test('every icon the UI references is present', () => {
  // circle-fill's captured markup is a <circle> element, not a <path> — that
  // matches the real Bootstrap Icons source (bi-circle-fill.svg is
  // <circle cx="8" cy="8" r="8"/>) and reference/icons.json, which this
  // module must render byte-for-byte. So this checks for real icon markup
  // (path or circle) rather than assuming every icon is a <path>.
  for (const n of ['arrow-left-circle-fill','arrow-right-circle-fill','pencil-fill',
                   'calculator-fill','gear-fill','caret-down-fill','caret-right-fill',
                   'lock-fill','x-octagon-fill','circle-fill','flag-fill','flask','x']) {
    assert.match(icons.svg(n), /<(path|circle)/, `${n} missing`);
  }
});
