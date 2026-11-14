import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeklyAllowance } from '../../lib/billing/allowance-core.ts';
import { DAY_MS, WEEK_MS, WEEKLY_QUESTION_LIMIT } from '../../lib/billing/terms.ts';

const NOW = Date.parse('2026-11-14T12:00:00Z');
const block = (size, daysAgo = 1, mode = 'study') => ({ size, mode, started_at: new Date(NOW - daysAgo * DAY_MS).toISOString() });

test('the allowance is 100 questions over exactly seven sliding days', () => {
  assert.equal(WEEKLY_QUESTION_LIMIT, 100);
  assert.equal(WEEK_MS, 7 * DAY_MS);
  assert.deepEqual(weeklyAllowance([], NOW), { allowed: true, served: 0, left: 100 });
});

test('80 questions leaves 20, but a whole block may start at 99', () => {
  assert.deepEqual(weeklyAllowance([block(40), block(40)], NOW), { allowed: true, served: 80, left: 20 });
  assert.deepEqual(weeklyAllowance([block(99)], NOW), { allowed: true, served: 99, left: 1 });
  const over = weeklyAllowance([block(99), block(40, 0)], NOW);
  assert.equal(over.allowed, false);
  assert.equal(over.served, 139);
  assert.equal(over.left, 0);
});

test('exactly 100 refuses and opens at the oldest relevant block plus seven days', () => {
  const history = [block(40, 6), block(40, 3), block(20, 1)];
  const result = weeklyAllowance(history, NOW);
  assert.deepEqual(result, { allowed: false, served: 100, left: 0, retryAt: new Date(NOW + DAY_MS).toISOString() });
  const retry = Date.parse(result.retryAt);
  assert.equal(weeklyAllowance(history, retry - 1).allowed, false);
  assert.equal(weeklyAllowance(history, retry).allowed, true);
});

test('when removing one old block is insufficient, the retry waits for enough questions', () => {
  const result = weeklyAllowance([block(40, 6), block(40, 3), block(60, 1)], NOW);
  assert.equal(result.served, 140);
  assert.equal(result.retryAt, new Date(NOW + 4 * DAY_MS).toISOString());
});

test('exam blocks do not count; every study block counts, including abandoned ones', () => {
  const history = [block(280, 1, 'exam'), { ...block(40), status: 'abandoned' }, { ...block(40), status: 'active' }];
  assert.deepEqual(weeklyAllowance(history, NOW), { allowed: true, served: 80, left: 20 });
});

test('the exact seven-day boundary has left the window, independent of row order', () => {
  const history = [block(40, 7), block(40, 8), block(20, 1), block(10, 2)];
  assert.deepEqual(weeklyAllowance(history.reverse(), NOW), { allowed: true, served: 30, left: 70 });
});

test('unreadable dates and future rows do not count, but invalid sizes fail closed', () => {
  assert.deepEqual(weeklyAllowance([{ ...block(40), started_at: 'invalid' }, block(40, -1)], NOW), { allowed: true, served: 0, left: 100 });
  assert.throws(() => weeklyAllowance([block(-1)], NOW), /size/);
  assert.throws(() => weeklyAllowance([block(1.5)], NOW), /size/);
  assert.throws(() => weeklyAllowance([], NOW, 0), /limit/);
  assert.throws(() => weeklyAllowance([], NaN), /time/);
});
