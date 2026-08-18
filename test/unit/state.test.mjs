import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const QS = [
  { id: 'q1', stem: 'Stem one', options: [{ label: 'A', text: 'aa' }, { label: 'B', text: 'bb' }] },
  { id: 'q2', stem: 'Stem two', options: [{ label: 'A', text: 'cc' }, { label: 'B', text: 'dd' }] },
];

let state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  delete require.cache[require.resolve('../../js/state.js')];
  state = require('../../js/state.js');
  state.create(QS);
});

test('starts on the first item with nothing answered', () => {
  assert.equal(state.get().currentIndex, 0);
  assert.deepEqual(state.railItems().map(r => r.answered), [false, false]);
});

test('answering flips the rail row to answered', () => {
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
  assert.deepEqual(state.railItems().map(r => r.answered), [true, false]);
});

test('answering again replaces rather than appends', () => {
  state.setAnswer('q1', 'A');
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
});

test('mark toggles both ways', () => {
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, true);
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, false);
});

test('a note sets hasNote, and clearing it unsets', () => {
  state.setNote('q1', 'hello');
  assert.equal(state.railItems()[0].hasNote, true);
  state.setNote('q1', '');
  assert.equal(state.railItems()[0].hasNote, false);
});

test('strikeout is per item and per letter, and toggles', () => {
  state.toggleStrikeout('q1', 'B');
  state.toggleStrikeout('q2', 'A');
  assert.deepEqual(state.get().strikeouts.q1, ['B']);
  assert.deepEqual(state.get().strikeouts.q2, ['A']);
  state.toggleStrikeout('q1', 'B');
  assert.deepEqual(state.get().strikeouts.q1, []);
});

test('goto clamps to the valid range', () => {
  state.goto(99); assert.equal(state.get().currentIndex, 1);
  state.goto(-5); assert.equal(state.get().currentIndex, 0);
});

test('state survives a save/load round trip', () => {
  state.setAnswer('q1', 'A');
  state.toggleMark('q2');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const fresh = require('../../js/state.js');
  fresh.create(QS);
  fresh.load();
  assert.equal(fresh.get().answers.q1, 'A');
  assert.equal(fresh.railItems()[1].marked, true);
});

test('load ignores a payload whose question ids do not match', () => {
  state.setAnswer('q1', 'A');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const other = require('../../js/state.js');
  other.create([{ id: 'zzz', stem: 's', options: [] }]);
  other.load();
  assert.deepEqual(other.get().answers, {}, 'stale session must not bleed across question sets');
});

test('load rejects a same-length payload whose ids are reordered', () => {
  // Guards the order comparison specifically: the length check alone cannot
  // catch this, so removing the per-index loop must fail here.
  state.setAnswer('q1', 'A');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const swapped = require('../../js/state.js');
  swapped.create([QS[1], QS[0]]);          // same two ids, opposite order
  swapped.load();
  assert.deepEqual(swapped.get().answers, {},
    'a reordered question set must not inherit the saved session');
});
