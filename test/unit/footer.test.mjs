import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// setTimes() talks to real DOM nodes (document.getElementById +
// classList.toggle), and there's no jsdom in this project (rail.js's own
// unit tests sidestep the issue by exposing a pure markup() string
// function instead). setTimes's public signature is fixed by the Task 5
// brief, so rather than reshaping it, this stubs the minimum DOM surface
// it actually touches: getElementById returning objects with a
// textContent property and a classList.toggle/contains pair. That's
// enough to assert the real shipped function's behavior directly, instead
// of only testing the isWarning() predicate it delegates to.
function makeEl() {
  const classes = new Set();
  return {
    textContent: '',
    classList: {
      toggle(name, force) {
        const on = force === undefined ? !classes.has(name) : !!force;
        if (on) classes.add(name); else classes.delete(name);
        return on;
      },
      contains(name) { return classes.has(name); },
    },
  };
}

function stubDom() {
  // TimerDiv is stubbed too: setTimes toggles .warning on it (Task 9) to
  // reveal the .timeOverviewWarning triangle, alongside the pre-existing
  // bwarning/dwarning classes on #Clock.
  const els = { TimerDiv: makeEl(), Clock: makeEl(), timerText: makeEl(), dayTimerText: makeEl() };
  global.document = { getElementById: (id) => els[id] };
  return els;
}

beforeEach(() => {
  global.window = undefined;
  delete require.cache[require.resolve('../../js/footer.js')];
});

test('setTimes sets bwarning on #Clock when block time is below the threshold', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(299, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true);
  assert.equal(els.Clock.classList.contains('dwarning'), false);
});

test('setTimes removes bwarning once block time rises back above the threshold', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(299, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true, 'precondition: warning is on');
  footer.setTimes(301, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), false);
});

test('the two clocks warn independently: block low + day high sets bwarning only', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(100, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true);
  assert.equal(els.Clock.classList.contains('dwarning'), false);
});

test('the two clocks warn independently: day low + block high sets dwarning only', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(1800, 100);
  assert.equal(els.Clock.classList.contains('bwarning'), false);
  assert.equal(els.Clock.classList.contains('dwarning'), true);
});

test('setTimes toggles .warning on #TimerDiv to reveal the triangle whenever either clock warns', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');

  footer.setTimes(1800, 1800);
  assert.equal(els.TimerDiv.classList.contains('warning'), false,
    'both clocks well above threshold: no warning triangle');

  footer.setTimes(100, 1800);
  assert.equal(els.TimerDiv.classList.contains('warning'), true,
    'block low + day high: triangle must still show (either clock, not both)');

  footer.setTimes(1800, 100);
  assert.equal(els.TimerDiv.classList.contains('warning'), true,
    'day low + block high: triangle must still show (either clock, not both)');

  footer.setTimes(1800, 1800);
  assert.equal(els.TimerDiv.classList.contains('warning'), false,
    'both clocks recovered above threshold: triangle must hide again');
});

test('isWarning is the exact predicate setTimes uses (< 300s, unverified threshold)', () => {
  const footer = require('../../js/footer.js');
  assert.equal(footer.isWarning(299), true);
  assert.equal(footer.isWarning(300), false);
});
