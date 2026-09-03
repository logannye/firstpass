import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const session = require('../../lib/exam/session-core.js');
const T0 = Date.parse('2026-09-02T16:00:00.000Z');
const minute = 60 * 1000;

test('the post-May-14-2026 policy fills one eight-hour day exactly', () => {
  const p = session.POLICY;
  assert.deepEqual(p, {
    blockCount: 14,
    blockSize: 20,
    blockDurationMs: 30 * minute,
    dayDurationMs: 8 * 60 * minute,
    baseBreakDurationMs: 55 * minute,
    tutorialDurationMs: 5 * minute,
  });
  assert.equal(
    p.blockCount * p.blockDurationMs + p.baseBreakDurationMs + p.tutorialDurationMs,
    p.dayDurationMs
  );
});

test('a new exam starts in the optional five-minute tutorial', () => {
  const state = session.initial(T0);
  const view = session.snapshot(state, T0);
  assert.equal(view.phase, 'tutorial');
  assert.equal(view.block.index, 0);
  assert.equal(view.block.total, 14);
  assert.equal(view.block.size, 20);
  assert.equal(view.timing.tutorialSecondsRemaining, 300);
  assert.equal(view.timing.breakSecondsRemaining, 3300);
  assert.equal(view.timing.daySecondsRemaining, 28800);
});

test('unused tutorial time is credited to the shared break bank', () => {
  const state = session.initial(T0);
  const next = session.transition(state, 'finish-tutorial', T0 + 2 * minute).state;
  const view = session.snapshot(next, T0 + 2 * minute);
  assert.equal(view.phase, 'block');
  assert.equal(view.block.index, 1);
  assert.equal(view.block.secondsRemaining, 1800);
  assert.equal(view.timing.breakSecondsRemaining, 3300 + 180);
});

test('unused block time is credited and break time is consumed authoritatively', () => {
  let state = session.transition(session.initial(T0), 'finish-tutorial', T0).state;
  state = session.transition(state, 'end-block', T0 + 20 * minute).state;
  let view = session.snapshot(state, T0 + 20 * minute);
  assert.equal(view.phase, 'break');
  // Five tutorial minutes plus ten block minutes were unused.
  assert.equal(view.timing.breakSecondsRemaining, 55 * 60 + 15 * 60);

  state = session.transition(state, 'end-break', T0 + 27 * minute).state;
  view = session.snapshot(state, T0 + 27 * minute);
  assert.equal(view.phase, 'block');
  assert.equal(view.block.index, 2);
  assert.equal(view.block.completed, 1);
  assert.equal(view.timing.breakSecondsRemaining, 63 * 60);
});

test('resume derives remaining clocks from deadlines, never a saved countdown', () => {
  const state = session.transition(session.initial(T0), 'finish-tutorial', T0).state;
  const view = session.snapshot(state, T0 + 12 * minute + 345);
  assert.equal(view.block.secondsRemaining, 1080);
  assert.equal(view.timing.daySecondsRemaining, 28080);
  assert.equal(view.timing.serverNow, new Date(T0 + 12 * minute + 345).toISOString());
});

test('normalization crosses expired block and break deadlines while disconnected', () => {
  // Let tutorial, block 1 and the full 55-minute break expire. At t=90m the
  // second block begins; ten minutes later its authoritative clock has 20m.
  const initial = session.initial(T0);
  const view = session.snapshot(initial, T0 + 100 * minute);
  assert.equal(view.phase, 'block');
  assert.equal(view.block.index, 2);
  assert.equal(view.block.completed, 1);
  assert.equal(view.block.secondsRemaining, 20 * 60);
  assert.equal(view.timing.breakSecondsRemaining, 0);
});

test('a day-capped non-final block completes the day without crediting unattempted blocks', () => {
  const state = session.transition(session.initial(T0), 'finish-tutorial', T0).state;
  // Reproduce a late-day block whose nominal 30-minute clock extends beyond
  // the day cap. Its stored visible deadline is necessarily clamped to the day.
  state.dayDeadlineAt = new Date(T0 + 10 * minute).toISOString();
  state.phaseDeadlineAt = state.dayDeadlineAt;

  const normalized = session.normalize(state, T0 + 10 * minute).state;
  assert.equal(normalized.phase, 'completed');
  assert.equal(normalized.currentBlockIndex, 1);
  assert.equal(normalized.completedBlockCount, 0,
    'the day boundary must not count the truncated or later blocks as completed');
});

test('a fully unattended session completes at the eight-hour deadline', () => {
  const initial = session.initial(T0);
  const normalized = session.normalize(initial, T0 + 8 * 60 * minute).state;
  const view = session.snapshot(normalized, T0 + 8 * 60 * minute);
  assert.equal(view.phase, 'completed');
  assert.equal(view.block.index, 14);
  assert.equal(view.block.completed, 14);
  assert.equal(view.timing.daySecondsRemaining, 0);
});

test('ending block 14 completes the session without any grading payload', () => {
  let state = session.initial(T0);
  // Drive with immediate tutorial/block/break endings so the test does not
  // wait; unused time simply accumulates in the break bank.
  state = session.transition(state, 'finish-tutorial', T0).state;
  for (let block = 1; block <= 14; block += 1) {
    state = session.transition(state, 'end-block', T0).state;
    if (block < 14) state = session.transition(state, 'end-break', T0).state;
  }
  const view = session.snapshot(state, T0);
  assert.equal(view.phase, 'completed');
  assert.equal(view.block.completed, 14);
  assert.doesNotMatch(JSON.stringify(view), /"score"|"results"|"answer"/i);
});

test('invalid phase actions are rejected and abandon is terminal', () => {
  const initial = session.initial(T0);
  assert.throws(() => session.transition(initial, 'end-block', T0), /not valid during tutorial/);
  const abandoned = session.transition(initial, 'abandon', T0 + minute).state;
  assert.equal(abandoned.phase, 'abandoned');
  assert.equal(session.normalize(abandoned, T0 + 10 * 60 * minute).state.phase, 'abandoned');
});
