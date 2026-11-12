// The daily question limit's arithmetic (lib/exam/limits.ts). The routes that
// enforce it against a real database are in test/web/daily-limit.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { dailyAllowance, limitRefusal, DAILY_QUESTION_LIMIT, WINDOW_MS } = await import('../../lib/exam/limits.ts');

const NOW = Date.parse('2026-11-12T18:00:00Z');
const HOUR = 60 * 60 * 1000;
const at = (hoursAgo) => new Date(NOW - hoursAgo * HOUR).toISOString();
const blocks = (count, size, hoursAgo) => Array.from({ length: count }, () => ({ size, started_at: at(hoursAgo) }));

test('the limit leaves room for a full exam day and more', () => {
  // The number is a judgement, but it has a floor: nobody sitting one exam
  // day (280 questions) and reviewing afterwards may ever meet it.
  assert.ok(DAILY_QUESTION_LIMIT >= 280 + 4 * 40, `a limit of ${DAILY_QUESTION_LIMIT} would stop a real day`);
  assert.equal(WINDOW_MS, 24 * HOUR);
});

test('an account with no history is allowed', () => {
  assert.deepEqual(dailyAllowance([], NOW), { allowed: true, served: 0 });
});

test('one question under the limit is allowed, and the limit itself is not', () => {
  const under = [...blocks(14, 40, 1), { size: 30, started_at: at(1) }];   // 590
  assert.deepEqual(dailyAllowance(under, NOW), { allowed: true, served: 590 });
  const exactly = blocks(15, 40, 1);                                         // 600
  const refused = dailyAllowance(exactly, NOW);
  assert.equal(refused.allowed, false);
  assert.equal(refused.served, 600);
});

test('blocks older than 24 hours do not count', () => {
  const old = blocks(20, 40, 25);            // 800 questions, all outside the window
  assert.deepEqual(dailyAllowance(old, NOW), { allowed: true, served: 0 });
  const boundary = [{ size: 40, started_at: at(24) }];   // exactly 24 hours: outside
  assert.deepEqual(dailyAllowance(boundary, NOW), { allowed: true, served: 0 });
});

test('the retry time is when the oldest blocks leave the window, and no sooner', () => {
  // 640 served: 40 twenty hours ago, 40 ten hours ago, 560 one hour ago. The
  // account is back under 600 only when BOTH of the two oldest blocks have
  // aged out (640 - 40 = 600 is still at the limit), so the answer is 24
  // hours after the second one.
  const history = [
    { size: 40, started_at: at(20) },
    { size: 40, started_at: at(10) },
    ...blocks(14, 40, 1),
  ];
  const refused = dailyAllowance(history, NOW);
  assert.equal(refused.allowed, false);
  assert.equal(refused.served, 640);
  assert.equal(refused.retryAt, new Date(NOW + 14 * HOUR).toISOString());

  // The claim under test: at that moment the same history is allowed, and a
  // second before it is not.
  const then = Date.parse(refused.retryAt);
  assert.equal(dailyAllowance(history, then).allowed, true);
  assert.equal(dailyAllowance(history, then - 1000).allowed, false);
});

test('order of the rows does not matter, and an unreadable date is ignored', () => {
  const history = [...blocks(14, 40, 1), { size: 40, started_at: at(20) }, { size: 40, started_at: 'not a date' }];
  const refused = dailyAllowance(history, NOW);
  assert.equal(refused.served, 600);
  assert.equal(refused.retryAt, new Date(NOW + 4 * HOUR).toISOString());
});

test('the refusal is a 429 that says when to come back, in the body and in Retry-After', () => {
  const refused = dailyAllowance(blocks(15, 40, 1), NOW);
  const refusal = limitRefusal(refused, NOW);
  assert.equal(refusal.status, 429);
  assert.equal(refusal.headers['Retry-After'], String(23 * 60 * 60));
  assert.deepEqual(refusal.body, {
    error: 'daily question limit reached', code: 'daily_limit',
    limit: DAILY_QUESTION_LIMIT, retryAt: refused.retryAt,
  });
});
