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
// of only testing the isFinalMinute() predicate it delegates to.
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
  // TimerDiv is stubbed too, so a test can say that setTimes leaves it alone:
  // its .warning class is what reveals the caution triangle, and the clocks do
  // not own that (see the triangle test below).
  const els = { TimerDiv: makeEl(), Clock: makeEl(), timerText: makeEl(), dayTimerText: makeEl() };
  global.document = { getElementById: (id) => els[id] };
  return els;
}

beforeEach(() => {
  global.window = undefined;
  delete require.cache[require.resolve('../../js/footer.js')];
});

// WHEN THE CLOCK TURNS RED. Measured on the driver (25.1.0.0, 2026-11-12,
// docs/FINDINGS.md) by handing its own clock function chosen remaining times:
// a clock's digits turn red and flash while that clock reads under one minute
// (0 hours and 0 minutes), block and day each by their own time, and go back
// to white if the time is higher again. At 5:00 the driver does something
// else: it puts up a dialog (js/timewarning.js). The 300 seconds this file
// used to hold was a placeholder that nothing had measured.
test('the block time turns red under one minute, and not at one minute', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(60, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), false, '01:00 is still white');
  footer.setTimes(59, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true, '00:59 is red');
  assert.equal(els.Clock.classList.contains('dwarning'), false);
});

test('five minutes is not the red clock: 04:59 is still white', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(299, 299);
  assert.equal(els.Clock.classList.contains('bwarning'), false);
  assert.equal(els.Clock.classList.contains('dwarning'), false);
});

test('the red goes away if the time is above a minute again', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(30, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true, 'precondition: red');
  footer.setTimes(61, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), false);
});

test('the clock is still red at 00:00', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(0, 0);
  assert.equal(els.Clock.classList.contains('bwarning'), true);
  assert.equal(els.Clock.classList.contains('dwarning'), true);
});

test('the two clocks turn red independently: block low + day high is bwarning only', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(45, 1800);
  assert.equal(els.Clock.classList.contains('bwarning'), true);
  assert.equal(els.Clock.classList.contains('dwarning'), false);
});

test('the two clocks turn red independently: day low + block high is dwarning only', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  footer.setTimes(1800, 60);
  assert.equal(els.Clock.classList.contains('dwarning'), false, 'the day clock at 01:00 is still white');
  footer.setTimes(1799, 59);
  assert.equal(els.Clock.classList.contains('bwarning'), false);
  assert.equal(els.Clock.classList.contains('dwarning'), true);
});

// The caution triangle beside the clock is the driver's sign of a block with
// REDUCED TIME (break time overdrawn), which this build does not have. It is
// not a low-time signal: on the driver #TimerDiv carried no `warning` class at
// 5:00 or at 0:59, for either clock. setTimes used to switch it on with the red
// clock.
test('the caution triangle is not a clock warning: no remaining time switches it on', () => {
  const els = stubDom();
  const footer = require('../../js/footer.js');
  for (const [block, day] of [[1800, 1800], [300, 300], [299, 299], [59, 1800], [1800, 59], [1, 1], [0, 0]]) {
    footer.setTimes(block, day);
    assert.equal(els.TimerDiv.classList.contains('warning'), false, `block ${block}s / day ${day}s`);
  }
});

test('isFinalMinute is the exact predicate setTimes uses (under 60 seconds)', () => {
  const footer = require('../../js/footer.js');
  assert.equal(footer.FINAL_MINUTE, 60);
  assert.equal(footer.isFinalMinute(59), true);
  assert.equal(footer.isFinalMinute(60), false);
  assert.equal(footer.isWarning, undefined, 'the unverified five-minute predicate is gone, not kept beside the measured one');
  assert.equal(footer.WARNING_THRESHOLD, undefined);
});
