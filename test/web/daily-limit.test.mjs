// The daily question limit, on the real routes against the real database.
// The arithmetic is in test/unit/limits.test.mjs; this is the claim that the
// two routes which START work enforce it, that nothing is created when they
// refuse, and that an exam day already under way is never refused a block.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, forgetHistory, haveEnv } from './session.mjs';

// This file's OWN user: see the warning in session.mjs.
const EMAIL = 'firstpass-limit-test@mailinator.com';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';
const LIMIT = 600;

function service(path, init = {}) {
  return fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

async function api(path, cookie, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { cookie, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* the assertion reports the text */ }
  return { res, body, text };
}

// History as the limit sees it: finished blocks of 40, started an hour ago.
// Written straight to the table, because drawing 600 real questions through
// the API would take fifteen requests and hand this test the bank.
async function seedServed(userId, questions) {
  assert.equal(questions % 40, 0);
  const startedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const rows = Array.from({ length: questions / 40 }, () => ({
    user_id: userId, size: 40, seconds: 3600, item_ids: [], status: 'ended',
    started_at: startedAt, ended_at: startedAt,
  }));
  const res = await service('blocks', { method: 'POST', body: JSON.stringify(rows) });
  assert.ok(res.ok, `could not seed blocks: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return startedAt;
}

async function blockCount(userId) {
  const res = await service(`blocks?user_id=eq.${userId}&select=id`, { headers: { Prefer: 'count=exact' } });
  return Number(res.headers.get('content-range').split('/')[1]);
}

after(async () => { if (haveEnv) await forgetHistory(EMAIL); });

test('at the limit, a new study block is refused with the time it lifts, and nothing is created', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const userId = await userIdFor(EMAIL);
  await forgetHistory(EMAIL);
  const startedAt = await seedServed(userId, LIMIT);

  const refused = await api('/api/block', cookie, { method: 'POST', body: JSON.stringify({ size: 10 }) });
  assert.equal(refused.res.status, 429, refused.text.slice(0, 240));
  assert.equal(refused.body.code, 'daily_limit');
  assert.equal(refused.body.limit, LIMIT);
  // 24 hours after the seeded blocks started.
  assert.equal(Date.parse(refused.body.retryAt), Date.parse(startedAt) + 24 * 60 * 60 * 1000);
  const retryAfter = Number(refused.res.headers.get('retry-after'));
  assert.ok(retryAfter > 22 * 3600 && retryAfter <= 23 * 3600, `Retry-After was ${retryAfter}`);
  // The refusal carries no question.
  assert.equal(refused.body.items, undefined);
  assert.doesNotMatch(refused.text, /"stem"/);

  assert.equal(await blockCount(userId), LIMIT / 40, 'a refused request still created a block');
  const active = await api('/api/block', cookie);
  assert.equal(active.body.blockId, null);
});

test('at the limit, a new exam day is refused too, and no session is created', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const userId = await userIdFor(EMAIL);
  await forgetHistory(EMAIL);
  await seedServed(userId, LIMIT);

  const refused = await api('/api/exam-session', cookie, { method: 'POST' });
  assert.equal(refused.res.status, 429, refused.text.slice(0, 240));
  assert.equal(refused.body.code, 'daily_limit');
  assert.ok(Number(refused.res.headers.get('retry-after')) > 0);

  const current = await api('/api/exam-session', cookie);
  assert.equal(current.body.session, null, 'a refused request still started an exam day');
});

// The control for both tests above: the same account, the same requests, one
// block fewer in its history. If these were refused as well, the refusals
// above would be showing something other than the limit.
test('one block under the limit, the same requests are served', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const userId = await userIdFor(EMAIL);
  await forgetHistory(EMAIL);
  await seedServed(userId, LIMIT - 40);

  const created = await api('/api/block', cookie, { method: 'POST', body: JSON.stringify({ size: 10 }) });
  assert.equal(created.res.status, 200, created.text.slice(0, 240));
  assert.ok(created.body.blockId);
  assert.equal(created.body.items.length, 10);
  const abandoned = await api(`/api/block/${created.body.blockId}/abandon`, cookie, { method: 'POST' });
  assert.equal(abandoned.res.status, 200, abandoned.text.slice(0, 240));

  const day = await api('/api/exam-session', cookie, { method: 'POST' });
  assert.equal(day.res.status, 201, day.text.slice(0, 240));
});

test('an exam day that has started is served its blocks even after the limit is passed', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const userId = await userIdFor(EMAIL);
  await forgetHistory(EMAIL);
  await seedServed(userId, LIMIT - 40);

  const started = await api('/api/exam-session', cookie, { method: 'POST' });
  assert.equal(started.res.status, 201, started.text.slice(0, 240));
  const tutorial = started.body.session;
  const advanced = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
    method: 'POST',
    body: JSON.stringify({ action: 'finish-tutorial', expectedVersion: tutorial.version }),
  });
  assert.equal(advanced.res.status, 200, advanced.text.slice(0, 240));

  // The account goes over the limit while its day is under way.
  await seedServed(userId, 80);

  const block = await api('/api/block', cookie, {
    method: 'POST',
    body: JSON.stringify({ mode: 'exam', sessionId: tutorial.sessionId }),
  });
  assert.equal(block.res.status, 200, block.text.slice(0, 240));
  assert.ok(block.body.blockId, 'the exam day was refused its block');
  assert.equal(block.body.items.length, 20);
});
