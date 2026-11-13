// THE FIVE-MINUTE WARNINGS (js/timewarning.js), as a state machine with the
// clocks handed in. What these hold comes from two places that agree, both
// recorded in docs/FINDINGS.md:
//
//   - the USMLE Step 1 tutorial states the rule and pictures the dialog: a
//     warning when under five minutes of block time remain, and the same
//     warning five minutes before the day's time runs out;
//   - the driver itself (25.1.0.0, read and exercised 2026-11-12) gives the
//     behaviour. Its clock function puts up a dialog when the block clock reads
//     5:00, once a block, and another when the day clock reads 5:00. If both
//     come due in the same second the Day warning is the one left on screen and
//     the block's is spent. While the unauthorized break is up a block warning
//     waits for Return to Exam and a day warning is not given. An alert that is
//     open (the End Block question) is closed for it; tools stay open.
//
// No public session of the driver is timed, so its clock never runs by itself:
// these were produced by calling the driver's own clock function with chosen
// remaining times, not by watching a block run down.
//
// One rule here is this build's own, because the driver's does not survive a
// browser tab: the driver asks "does the clock read exactly 5:00?", and a
// throttled or sleeping tab can skip that second. This asks "did the clock
// cross five minutes since the last tick?", which is the same thing for a
// clock that counts every second and still warns when one is skipped.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let warning, st, modal, hidden;

beforeEach(() => {
  delete require.cache[require.resolve('../../js/timewarning.js')];
  st = { mode: 'exam', blockSecondsRemaining: 1800, daySecondsRemaining: 28800 };
  modal = { open: false, kind: null, submitting: false };
  hidden = [];
  globalThis.S1 = {
    state: { get: () => st },
    modals: {
      isOpen: () => modal.open,
      activeKind: () => modal.kind,
      isSubmitting: () => modal.submitting,
      hide() { hidden.push(modal.kind); modal.open = false; modal.kind = null; },
    },
  };
  warning = require('../../js/timewarning.js');
});

// A block that starts with these times on its clocks.
function begin(block, day) {
  st.blockSecondsRemaining = block;
  st.daySecondsRemaining = day == null ? 28800 : day;
  warning.start();
}
// One second of the block clock as js/timer.js runs it: the clocks move, then
// the question is asked. Returns what tick() reports.
function second(block, day) {
  st.blockSecondsRemaining = block;
  if (day != null) st.daySecondsRemaining = day;
  return warning.tick();
}

test('the limit is five minutes', () => {
  assert.equal(warning.LIMIT_SECONDS, 300);
});

test('the block warning comes when the block clock reaches 5:00, and not a second before', () => {
  begin(303);
  assert.equal(second(302), null);
  assert.equal(second(301), null);
  assert.equal(warning.showing(), null);
  assert.equal(second(300), 'block');
  assert.equal(warning.showing(), 'block');
});

test('it stays up until it is closed, and is given once a block', () => {
  begin(301);
  second(300);
  assert.equal(second(299), null, 'nothing new to report while it is up');
  assert.equal(warning.showing(), 'block', 'the clock running on does not take it down');
  warning.close();
  assert.equal(warning.showing(), null);
  for (let s = 298; s >= 1; s--) assert.equal(second(s), null, `not again at ${s}s`);
  assert.equal(warning.showing(), null);
});

test('a block clock that is corrected above five minutes and comes back does not warn twice', () => {
  begin(301);
  assert.equal(second(300), 'block');
  warning.close();
  second(299);
  assert.equal(second(304), null, 'a fresh server reading can put time back');
  assert.equal(second(300), null, 'once a block, as the driver latches it');
  assert.equal(warning.showing(), null);
});

test('the next block gets a warning of its own', () => {
  begin(301);
  second(300);
  warning.close();
  warning.stop();
  begin(1800);
  assert.equal(second(301), null);
  assert.equal(second(300), 'block');
});

test('a block that starts while the last one\'s warning is still up starts with none', () => {
  begin(301);
  second(300);
  assert.equal(warning.showing(), 'block');
  begin(1800);                                       // no stop() between: the module does not depend on one
  assert.equal(warning.showing(), null);
  assert.equal(second(1799), null);
});

test('a block that starts at or under five minutes gets none', () => {
  begin(240);
  for (let s = 239; s >= 1; s--) assert.equal(second(s), null);
  warning.stop();
  begin(300);
  assert.equal(second(299), null, 'there was no moment at which more than five minutes became five');
  assert.equal(warning.showing(), null);
});

test('a clock that skips 5:00 (a throttled or sleeping tab) still warns', () => {
  begin(400);
  assert.equal(second(250), 'block');
  assert.equal(warning.showing(), 'block');
});

test('a clock that skips straight to zero does not warn: Time Expired is what comes next', () => {
  begin(400);
  assert.equal(second(0), null);
  assert.equal(warning.showing(), null);
});

test('Exam Mode: the day warning comes when the day clock reaches 5:00', () => {
  begin(1800, 302);
  assert.equal(second(1799, 301), null);
  assert.equal(second(1798, 300), 'day');
  assert.equal(warning.showing(), 'day');
  warning.close();
  assert.equal(second(1797, 299), null);
  assert.equal(warning.showing(), null);
});

test('a block can have both: the day warning replaces a block warning that is still up', () => {
  begin(301, 321);
  assert.equal(second(300, 320), 'block');
  for (let k = 1; k < 20; k++) second(300 - k, 320 - k);
  assert.equal(warning.showing(), 'block', 'setup: nobody has closed the block warning');
  assert.equal(second(280, 300), 'day');
  assert.equal(warning.showing(), 'day');
});

test('and a block warning replaces a day warning that is still up', () => {
  begin(321, 301);
  assert.equal(second(320, 300), 'day');
  for (let k = 1; k < 20; k++) second(320 - k, 300 - k);
  assert.equal(second(300, 280), 'block');
  assert.equal(warning.showing(), 'block');
});

test('both due in the same second: the Day warning is the one shown, and the block\'s is spent', () => {
  begin(301, 301);
  assert.equal(second(300, 300), 'day');
  assert.equal(warning.showing(), 'day');
  warning.close();
  for (let s = 299; s >= 290; s--) assert.equal(second(s, s), null, 'no block warning follows it');
  assert.equal(warning.showing(), null);
});

// In Study Mode and in the public sample the "day" is not a second clock: it is
// set to the block's time and counts down with it. By the driver's rule that
// would make every block's warning the Day one. One clock, one warning, and it
// is the block's.
test('Study Mode has one clock, so only the block warning is given', () => {
  st.mode = 'study';
  begin(301, 301);
  assert.equal(second(300, 300), 'block');
  assert.equal(warning.showing(), 'block');
  warning.close();
  for (let s = 299; s >= 1; s--) assert.equal(second(s, s), null);
});

for (const kind of ['lock', 'unauthorizedbreak']) {
  test(`a block warning that comes due under the ${kind} screen waits, and is given on return`, () => {
    begin(303);
    second(302);
    modal.open = true; modal.kind = kind;
    assert.equal(second(301), null);
    assert.equal(second(300), null, 'not over the locked exam');
    assert.equal(warning.showing(), null);
    for (let s = 299; s >= 281; s--) assert.equal(second(s), null);
    modal.open = false; modal.kind = null;         // Return to Exam
    assert.equal(second(280), 'block');
    assert.equal(warning.showing(), 'block');
    warning.close();
    assert.equal(second(279), null, 'and once only');
  });

  test(`a day warning that comes due under the ${kind} screen is not given`, () => {
    begin(1800, 302);
    modal.open = true; modal.kind = kind;
    assert.equal(second(1799, 301), null);
    assert.equal(second(1798, 300), null);
    modal.open = false; modal.kind = null;
    for (let k = 1; k <= 10; k++) assert.equal(second(1798 - k, 300 - k), null, 'the driver gives it at 5:00 or not at all');
    assert.equal(warning.showing(), null);
  });
}

for (const kind of ['incomplete', 'complete']) {
  test(`an open End Block question (${kind}) is closed for the warning`, () => {
    begin(301);
    modal.open = true; modal.kind = kind;
    assert.equal(second(300), 'block');
    assert.deepEqual(hidden, [kind]);
    assert.equal(warning.showing(), 'block');
  });
}

test('Help stays open under the warning', () => {
  begin(301);
  modal.open = true; modal.kind = 'help';
  assert.equal(second(300), 'block');
  assert.deepEqual(hidden, [], 'the driver closes alerts for it, not Help or the tools');
  assert.equal(modal.kind, 'help');
});

test('a block that is being submitted is left alone; if the submission fails the warning is given then', () => {
  begin(301);
  modal.open = true; modal.kind = 'incomplete'; modal.submitting = true;
  assert.equal(second(300), null);
  assert.deepEqual(hidden, [], 'the dialog that is waiting on the server is not closed under it');
  assert.equal(warning.showing(), null);
  modal.submitting = false;                          // the request failed; the question is still up
  assert.equal(second(299), 'block');
  assert.deepEqual(hidden, ['incomplete']);
});

test('Time Expired gets no warning over it, then or later', () => {
  begin(302);
  modal.open = true; modal.kind = 'timeout';
  assert.equal(second(300), null);
  modal.open = false; modal.kind = null;
  assert.equal(second(299), null, 'it does not wait for a block that is over');
  assert.equal(warning.showing(), null);
});

test('a warning that is up comes down when the block clock reaches zero', () => {
  begin(301);
  second(300);
  assert.equal(warning.showing(), 'block');
  assert.equal(second(0), null);
  assert.equal(warning.showing(), null);
});

test('stopping the block clock takes a warning down and forgets one that was waiting', () => {
  begin(301);
  second(300);
  warning.stop();
  assert.equal(warning.showing(), null);

  begin(301);
  modal.open = true; modal.kind = 'unauthorizedbreak';
  second(300);                                       // waiting
  warning.stop();
  modal.open = false; modal.kind = null;
  assert.equal(second(299), null, 'nothing is asked of a block that has stopped');
  begin(1800);
  assert.equal(second(1799), null, 'and the next block does not inherit it');
  assert.equal(warning.showing(), null);
});

test('nothing is asked of a block clock that has stopped', () => {
  begin(302);
  second(301);
  warning.stop();
  assert.equal(second(300), null, 'the clocks may still move (a finished block being cleared away)');
  assert.equal(warning.showing(), null);
});

test('a day clock that skips straight to zero does not warn', () => {
  begin(1800, 400);
  assert.equal(second(1799, 0), null);
  assert.equal(warning.showing(), null);
});

test('the dialog names which clock it is about, in this build\'s own words', () => {
  assert.equal(warning.COPY.block.title, 'Block Time Warning');
  assert.equal(warning.COPY.day.title, 'Day Time Warning');
  for (const kind of ['block', 'day']) {
    assert.match(warning.COPY[kind].body, /5 minutes/);
    assert.equal(warning.COPY[kind].button, 'Return to Exam');
  }
  assert.notEqual(warning.COPY.block.body, warning.COPY.day.body);
});
