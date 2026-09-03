import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let timer, state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }
  };
  for (const m of ['../../js/state.js', '../../js/timer.js']) delete require.cache[require.resolve(m)];
  state = require('../../js/state.js');
  globalThis.S1 = globalThis.S1 || {}; globalThis.S1.state = state;
  delete globalThis.S1.footer;
  delete globalThis.S1.overviews;
  state.create([{ id: 'q1', stem: 's', options: [] }]);
  timer = require('../../js/timer.js');
});

test('a tick decrements both clocks by one second', () => {
  const before = state.get().blockSecondsRemaining;
  timer.tick();
  assert.equal(state.get().blockSecondsRemaining, before - 1);
  assert.equal(state.get().daySecondsRemaining, before - 1);
});

test('clocks stop at zero and never go negative', () => {
  state.get().blockSecondsRemaining = 1;
  state.get().daySecondsRemaining = 1;
  timer.tick(); timer.tick(); timer.tick();
  assert.equal(state.get().blockSecondsRemaining, 0);
  assert.equal(state.get().daySecondsRemaining, 0);
});

test('tick reports expiry exactly once', () => {
  // Starts at 2, not 1: the tick that REACHES zero is the one that must
  // report true. With 2 seconds remaining that's the second tick (2->1,
  // then 1->0); starting at 1 would make the very first tick the
  // zero-reaching one and the sequence below would not exercise the
  // "later ticks must not re-report" branch at a third, post-expiry tick.
  state.get().blockSecondsRemaining = 2;
  assert.equal(timer.tick(), false, 'first tick (2->1) has not reached zero yet');
  assert.equal(timer.tick(), true, 'the tick that reaches zero (1->0) reports expiry');
  assert.equal(timer.tick(), false, 'later ticks must not re-report');
});

test('Exam Mode projects from the authoritative snapshot instead of decrementing a stale local clock', () => {
  const started = 1_000_000;
  state.beginExamBlock([{ id: 'q1', stem: 's', options: [] }], {
    mode: 'exam', blockId: 'b1', items: [],
    session: {
      mode: 'exam', phase: 'block', sessionId: 's1',
      block: { index: 1, total: 14, size: 20, secondsRemaining: 1800, completed: 0 },
      timing: { daySecondsRemaining: 28800 },
    },
  }, started);
  // Jump 17 seconds in one tick, as a throttled/backgrounded browser can.
  timer.tick(started + 17_000);
  assert.equal(state.get().blockSecondsRemaining, 1783);
  assert.equal(state.get().daySecondsRemaining, 28783);
});

test('start expires immediately when a server-issued block arrives at zero', () => {
  const observedAt = Date.now();
  state.beginExamBlock([{ id: 'q1', stem: 's', options: [] }], {
    mode: 'exam', blockId: 'b-zero', items: [],
    session: {
      mode: 'exam', phase: 'block', sessionId: 's-zero',
      block: { index: 1, total: 14, size: 20, secondsRemaining: 0, completed: 0 },
      timing: { phaseSecondsRemaining: 0, daySecondsRemaining: 100 },
    },
  }, observedAt);
  const originalSetInterval = globalThis.setInterval;
  let intervals = 0;
  let expirations = 0;
  globalThis.setInterval = () => { intervals++; return 1; };
  globalThis.S1.footer = { setTimes() {} };
  try {
    timer.start(() => { expirations++; });
    assert.equal(expirations, 1);
    assert.equal(intervals, 0, 'an already-expired block must not install a dead interval');
  } finally {
    timer.stop();
    globalThis.setInterval = originalSetInterval;
  }
});

// The next two tests exercise start()'s own wiring rather than tick()'s
// pure logic. Real timers are never used (no sleeping): setInterval and
// clearInterval are replaced with counting/capturing stubs for the
// duration of each test only, restored in `finally`.
test('a second start() stops the first interval instead of leaking a second one', () => {
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  let nextId = 1;
  const liveIds = new Set();
  globalThis.setInterval = () => { const id = nextId++; liveIds.add(id); return id; };
  globalThis.clearInterval = (id) => { liveIds.delete(id); };
  globalThis.S1.footer = { setTimes() {} };
  try {
    timer.start(function () {});
    timer.start(function () {});
    assert.equal(liveIds.size, 1,
      'calling start() twice must clearInterval() the first handle before creating a second, or the clock burns at 2x');
  } finally {
    timer.stop();
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});

test('every tick fired by the running interval persists via S1.state.save()', () => {
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  let intervalFn = null;
  globalThis.setInterval = (fn) => { intervalFn = fn; return 1; };
  globalThis.clearInterval = () => {};
  globalThis.S1.footer = { setTimes() {} };
  let saveCalls = 0;
  let overviewRefreshes = 0;
  state.save = () => { saveCalls++; };
  globalThis.S1.overviews = { refresh() { overviewRefreshes++; } };
  try {
    timer.start(function () {});
    assert.ok(intervalFn, 'start() must register an interval callback to fire ticks');
    intervalFn(); // simulate one tick firing, synchronously, no real waiting
    assert.equal(saveCalls, 1, 'the first tick must persist the decremented clocks');
    intervalFn();
    assert.equal(saveCalls, 2, 'every tick must persist, not just the first');
    assert.equal(overviewRefreshes, 2, 'an open timing overview must receive every clock update');
  } finally {
    timer.stop();
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});
