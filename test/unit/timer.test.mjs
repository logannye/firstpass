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
