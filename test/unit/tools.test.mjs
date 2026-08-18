import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const tools = require('../../js/tools.js');

test('classList() always yields exactly one theme and one zoom class', () => {
  const cl = tools.classList({ theme: 'white-on-black', zoom: 'zoom150' });
  assert.deepEqual(cl.sort(), ['white-on-black', 'zoom150']);
});

test('classList() falls back to defaults for unknown values', () => {
  const cl = tools.classList({ theme: 'chartreuse', zoom: 'zoom999' });
  assert.deepEqual(cl.sort(), ['default', 'zoom100']);
});

test('ZOOMS are the four the driver offers, in order', () => {
  assert.deepEqual(tools.ZOOMS, ['zoom100', 'zoom125', 'zoom150', 'zoom200']);
});

test('THEMES are the two the driver offers', () => {
  assert.deepEqual(tools.THEMES, ['default', 'white-on-black']);
});

// apply() is the sole implementation of the Color Theme and Resize Text
// features -- it is what actually writes the theme/zoom classes onto
// <html> that css/tokens.css keys its palette and --zoom off of. Unlike
// classList() above (a pure function of a state object, exercised since
// this file's first draft), apply()'s own DOM surface -- reading and
// rewriting document.documentElement.classList -- had never been unit
// tested (fix round 2, I5): a `document` stand-in is enough since apply()
// only ever reads classList as an array-like and writes className, the
// same "no jsdom" pattern the rest of this project's unit tests follow.
function stubHtml(initialClasses) {
  const el = { classList: initialClasses.slice(), className: '' };
  global.document = { documentElement: el };
  return el;
}

test('apply() always leaves exactly one theme class and one zoom class on <html>', () => {
  stubHtml(['default', 'zoom100']);
  tools.apply({ theme: 'white-on-black', zoom: 'zoom150' });
  const classes = global.document.documentElement.className.split(' ');
  assert.deepEqual(classes.filter((c) => tools.THEMES.includes(c)), ['white-on-black']);
  assert.deepEqual(classes.filter((c) => tools.ZOOMS.includes(c)), ['zoom150']);
});

test('apply() preserves classes on <html> it does not itself own', () => {
  stubHtml(['default', 'zoom100', 'some-unrelated-class']);
  tools.apply({ theme: 'default', zoom: 'zoom100' });
  const classes = global.document.documentElement.className.split(' ');
  assert.ok(classes.includes('some-unrelated-class'), 'a class apply() does not manage must survive untouched');
});

test('apply() falls back to defaults when the persisted theme/zoom is corrupt', () => {
  // The exact failure mode this guards: a hand-edited or stale
  // localStorage session carrying a theme/zoom value that no longer
  // exists (e.g. after ZOOMS/THEMES changed) must not leave <html> with
  // no theme/zoom class at all, or with the corrupt string as a class.
  stubHtml(['white-on-black', 'zoom200']);
  tools.apply({ theme: 'not-a-real-theme', zoom: 'zoom-bogus' });
  const classes = global.document.documentElement.className.split(' ');
  assert.ok(classes.includes('default'), 'an unrecognised theme must fall back to default');
  assert.ok(classes.includes('zoom100'), 'an unrecognised zoom must fall back to zoom100');
  assert.equal(classes.filter((c) => tools.THEMES.includes(c)).length, 1);
  assert.equal(classes.filter((c) => tools.ZOOMS.includes(c)).length, 1);
});
