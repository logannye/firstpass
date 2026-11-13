// THE INACTIVITY TIMEOUT (js/inactivity.js), as a state machine with the clock
// handed in. What these hold comes from two places, recorded in
// docs/FINDINGS.md:
//
//   - the USMLE Step 1 tutorial states the rule: five minutes with no activity
//     puts up the unauthorized-break screen, and a warning comes 30 seconds
//     before it;
//   - the driver itself (25.1.0.0, read and exercised 2026-11-12) gives the
//     numbers: its one-second clock loop warns once MORE than 270 000 ms have
//     passed since the last activity, the warning reads 29 for two seconds and
//     then drops one a second, and the break begins 30 seconds after the
//     warning. Moving the mouse or pressing a key takes the warning down and
//     starts the five minutes again; mouse movement alone, with no warning up,
//     does not count as activity.
//
//     Before it shows the warning the driver clears its other alerts: an open
//     End Block question and an open five-minute warning are closed and do not
//     come back, while Lab Values, the calculator, Notes and Help stay open.
//
// No public session of the driver is timed, so the warning was produced by
// calling the driver's own function, not by sitting idle for 4½ minutes.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const S = 1000;
const T0 = 1_700_000_000_000;

let inactivity, st, modal, shown, hidden, fiveMinute;

beforeEach(() => {
  delete require.cache[require.resolve('../../js/inactivity.js')];
  st = { strictProctoring: true };
  modal = { open: false, kind: null, submitting: false };
  shown = [];
  hidden = [];
  fiveMinute = { up: false, closed: 0 };
  globalThis.S1 = {
    state: { get: () => st },
    modals: {
      isOpen: () => modal.open,
      activeKind: () => modal.kind,
      isSubmitting: () => modal.submitting,
      show(kind) { shown.push(kind); modal.open = true; modal.kind = kind; },
      hide() { hidden.push(modal.kind); modal.open = false; modal.kind = null; },
    },
    // js/timewarning.js, as far as this module uses it.
    timewarning: { close() { if (fiveMinute.up) fiveMinute.closed++; fiveMinute.up = false; } },
  };
  inactivity = require('../../js/inactivity.js');
});

// One tick a second from `from` up to and including `to`, as js/timer.js calls it.
function run(from, to) {
  const seen = [];
  for (let t = from; t <= to; t += S) seen.push(inactivity.tick(t));
  return seen;
}

test('the limits are the driver\'s: 270 seconds to the warning, 30 more to the break', () => {
  assert.equal(inactivity.LIMIT_MS, 270_000);
  assert.equal(inactivity.COUNTDOWN_SECONDS, 30);
  assert.equal(inactivity.LIMIT_MS + inactivity.COUNTDOWN_SECONDS * S, 5 * 60 * S, 'together: the tutorial\'s five minutes');
});

test('nothing shows through 270 seconds without activity; the warning comes on the next tick', () => {
  inactivity.start(T0);
  assert.deepEqual(run(T0 + S, T0 + 270 * S).filter(Boolean), [], 'not at 270 000 ms: the driver asks for MORE than that');
  assert.equal(inactivity.isWarning(), false);
  assert.equal(inactivity.tick(T0 + 271 * S), 'warning');
  assert.equal(inactivity.isWarning(), true);
  assert.deepEqual(shown, [], 'the warning is not the break screen');
});

test('the countdown reads 29 for two seconds, then drops one a second down to 1', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 270 * S);
  const w = T0 + 271 * S;
  inactivity.tick(w);
  const read = [inactivity.secondsLeft(w)];
  for (let k = 1; k <= 29; k++) { inactivity.tick(w + k * S); read.push(inactivity.secondsLeft(w + k * S)); }
  assert.deepEqual(read.slice(0, 4), [29, 29, 28, 27]);
  assert.equal(read[29], 1, 'one second before the break it reads 1');
  assert.deepEqual(read.slice(1), Array.from({ length: 29 }, (_, i) => 29 - i), '29 down to 1, one a second');
  assert.equal(inactivity.isWarning(), true, 'still only a warning at 29 seconds');
  assert.deepEqual(shown, []);
});

test('thirty seconds after the warning the unauthorized break begins, once', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 270 * S);
  const w = T0 + 271 * S;
  assert.deepEqual(run(w, w + 29 * S), Array(30).fill('warning'));
  assert.equal(inactivity.tick(w + 30 * S), 'break');
  assert.deepEqual(shown, ['unauthorizedbreak']);
  assert.equal(inactivity.isWarning(), false, 'the warning comes down when the break screen goes up');
  assert.equal(inactivity.secondsLeft(w + 30 * S), null);
  run(w + 31 * S, w + 400 * S);
  assert.deepEqual(shown, ['unauthorizedbreak'], 'nothing more while the break screen is up');
});

test('a press, a key or the wheel starts the five minutes again', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 200 * S);
  inactivity.activity(T0 + 200 * S);
  assert.deepEqual(run(T0 + 201 * S, T0 + 470 * S).filter(Boolean), [], 'no warning 270 seconds after the START');
  assert.equal(inactivity.tick(T0 + 471 * S), 'warning', 'it comes 270 seconds after the last ACTIVITY');
});

test('moving the mouse is not activity while no warning is up', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 200 * S);
  inactivity.moved(T0 + 200 * S);
  run(T0 + 201 * S, T0 + 270 * S);
  assert.equal(inactivity.tick(T0 + 271 * S), 'warning', 'the move at 200 seconds changed nothing');
});

test('while the warning is up, moving the mouse takes it down and starts the five minutes again', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  assert.equal(inactivity.isWarning(), true);
  inactivity.moved(T0 + 280 * S);
  assert.equal(inactivity.isWarning(), false);
  assert.equal(inactivity.secondsLeft(T0 + 280 * S), null);
  assert.deepEqual(run(T0 + 281 * S, T0 + 550 * S).filter(Boolean), [], 'the break does not follow a dismissed warning');
  assert.deepEqual(shown, []);
  assert.equal(inactivity.tick(T0 + 551 * S), 'warning', 'the next warning is 270 seconds after the move');
});

test('so does a key press', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  inactivity.activity(T0 + 275 * S);
  assert.equal(inactivity.isWarning(), false);
  assert.deepEqual(run(T0 + 276 * S, T0 + 545 * S).filter(Boolean), []);
});

test('only a proctored block is watched: Study Mode and the sample never warn', () => {
  st.strictProctoring = false;
  inactivity.start(T0);
  assert.deepEqual(run(T0 + S, T0 + 900 * S).filter(Boolean), []);
  assert.equal(inactivity.isWarning(), false);
  assert.deepEqual(shown, []);
});

test('nothing is watched before a block starts or after it stops', () => {
  assert.deepEqual(run(T0 + S, T0 + 400 * S).filter(Boolean), [], 'never started');
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  assert.equal(inactivity.isWarning(), true);
  inactivity.stop();
  assert.equal(inactivity.isWarning(), false, 'stopping takes a warning down');
  assert.deepEqual(run(T0 + 272 * S, T0 + 700 * S).filter(Boolean), []);
  assert.deepEqual(shown, []);
});

test('a new block starts its five minutes from its own start', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 260 * S);
  inactivity.stop();
  inactivity.start(T0 + 265 * S);
  assert.deepEqual(run(T0 + 266 * S, T0 + 535 * S).filter(Boolean), []);
  assert.equal(inactivity.tick(T0 + 536 * S), 'warning');
});

test('a block that starts while a warning is still up starts clean', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  assert.equal(inactivity.isWarning(), true);
  inactivity.start(T0 + 280 * S);                     // no stop() between: the module does not depend on one
  assert.equal(inactivity.isWarning(), false);
  assert.deepEqual(run(T0 + 281 * S, T0 + 550 * S).filter(Boolean), [], 'the old countdown does not end in a break');
  assert.deepEqual(shown, []);
});

for (const kind of ['lock', 'unauthorizedbreak', 'timeout']) {
  test(`no warning is put up over the ${kind} screen`, () => {
    inactivity.start(T0);
    modal.open = true; modal.kind = kind;
    assert.deepEqual(run(T0 + S, T0 + 400 * S).filter(Boolean), []);
    assert.equal(inactivity.isWarning(), false);
    assert.deepEqual(shown, []);
  });
}

test('a warning that is up comes down when the break screen appears some other way', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  assert.equal(inactivity.isWarning(), true);
  modal.open = true; modal.kind = 'unauthorizedbreak';   // the window lost focus
  assert.equal(inactivity.tick(T0 + 272 * S), null);
  assert.equal(inactivity.isWarning(), false);
  assert.deepEqual(shown, [], 'and it does not ask for a second break screen');
});

// Produced on the driver 2026-11-12: its inactivity function clears the other
// alerts before it shows its own.
for (const kind of ['incomplete', 'complete']) {
  test(`an open End Block question (${kind}) is closed for the warning, and the break still follows`, () => {
    inactivity.start(T0);
    modal.open = true; modal.kind = kind;
    run(T0 + S, T0 + 270 * S);
    assert.deepEqual(hidden, [], 'not before the warning');
    assert.equal(inactivity.tick(T0 + 271 * S), 'warning');
    assert.deepEqual(hidden, [kind]);
    run(T0 + 272 * S, T0 + 300 * S);
    assert.equal(inactivity.tick(T0 + 301 * S), 'break');
    assert.deepEqual(shown, ['unauthorizedbreak']);
    assert.deepEqual(hidden, [kind], 'closed once, by the warning');
  });
}

test('Help stays open under the warning, and does not hold the break back', () => {
  inactivity.start(T0);
  modal.open = true; modal.kind = 'help';
  run(T0 + S, T0 + 270 * S);
  assert.equal(inactivity.tick(T0 + 271 * S), 'warning');
  assert.deepEqual(hidden, [], 'the driver closes its alerts for the warning, not Help or the tools');
  run(T0 + 272 * S, T0 + 300 * S);
  assert.equal(inactivity.tick(T0 + 301 * S), 'break');
  assert.deepEqual(shown, ['unauthorizedbreak']);
});

test('a five-minute warning that is up when the warning appears is closed', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 270 * S);
  fiveMinute.up = true;                               // came up a while ago; nobody answered it
  assert.equal(inactivity.tick(T0 + 271 * S), 'warning');
  assert.deepEqual(fiveMinute, { up: false, closed: 1 });
});

test('a five-minute warning that arrives during the countdown is left alone', () => {
  inactivity.start(T0);
  run(T0 + S, T0 + 271 * S);
  assert.equal(inactivity.isWarning(), true);
  fiveMinute.up = true;                               // 5:00 on the block clock, nine seconds into the countdown
  assert.deepEqual(run(T0 + 272 * S, T0 + 300 * S), Array(29).fill('warning'));
  assert.deepEqual(fiveMinute, { up: true, closed: 0 }, 'on the driver the two are then up together, the countdown going on');
});

test('a block that is being submitted is left alone', () => {
  inactivity.start(T0);
  modal.open = true; modal.kind = 'incomplete'; modal.submitting = true;
  assert.deepEqual(run(T0 + S, T0 + 400 * S).filter(Boolean), []);
  assert.deepEqual(shown, []);
});

test('a clock that jumps (a sleeping laptop) still gets the warning first, not the break', () => {
  inactivity.start(T0);
  assert.equal(inactivity.tick(T0 + 3600 * S), 'warning');
  assert.deepEqual(shown, []);
  assert.equal(inactivity.secondsLeft(T0 + 3600 * S), 29);
  inactivity.moved(T0 + 3601 * S);
  assert.equal(inactivity.isWarning(), false);
});
