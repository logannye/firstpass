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
