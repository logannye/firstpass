import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let overviews;
beforeEach(() => {
  delete require.cache[require.resolve('../../js/overviews.js')];
  global.S1 = { footer: { fmt: (n) => `t${n}` } };
  overviews = require('../../js/overviews.js');
});

test('exam overview renders every block and identifies the current block', () => {
  const html = overviews.examMarkup({
    mode: 'exam', blockNumber: 2, totalBlocks: 3, blockSize: 20,
    answers: { q1: 'A', q2: 'B' },
    session: { blocks: [{ status: 'Complete' }, { status: 'In Progress' }, { status: 'Not Started' }] },
  });
  assert.match(html, /Block 1/);
  assert.match(html, /Block 2/);
  assert.match(html, /Block 3/);
  assert.match(html, /2 of 20 items answered/);
  assert.match(html, /class="current"/);
});

test('timing overview adds break time only in exam mode', () => {
  const exam = overviews.timeMarkup({
    mode: 'exam', blockSecondsRemaining: 120, daySecondsRemaining: 3600,
    breakSecondsRemaining: 900,
  });
  assert.match(exam, /Block Time Remaining/);
  assert.match(exam, /t120/);
  assert.match(exam, /Break Time Remaining/);
  assert.match(exam, /t900/);

  const study = overviews.timeMarkup({
    mode: 'study', blockSecondsRemaining: 120, daySecondsRemaining: 120,
    breakSecondsRemaining: 900,
  });
  assert.doesNotMatch(study, /Break Time Remaining/);
});

test('overview markup escapes session-provided status text', () => {
  const html = overviews.examMarkup({
    blockNumber: 1, totalBlocks: 1, blockSize: 20, answers: {},
    session: { blocks: [{ status: '<img src=x onerror=alert(1)>' }] },
  });
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});
