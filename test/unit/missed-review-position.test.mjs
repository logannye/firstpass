import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from '../load-typescript.mjs';
import * as positions from '../../lib/exam/missed-review.ts';

const id = '22222222-2222-4222-8222-222222222222';
const place = { question: 2, finished: false, version: 0 };
const stored = { ...place, version: 1, updatedAt: '2026-11-20T12:00:00Z', writer: id, sequence: 3 };

test('a missed-review position has a bounded question, boolean finish and server-controlled version and recency', () => {
  assert.deepEqual(positions.missedReviewUpdate(place), place);
  assert.deepEqual(positions.missedReviewUpdate({ ...place, writer: id, sequence: 2 }), { ...place, writer: id, sequence: 2 });
  for (const bad of [null, [], { ...place, finished: 'false' }, { ...place, question: 0 },
    { ...place, question: 41 }, { ...place, question: 2.5 }, { ...place, version: -1 },
    { ...place, version: Number.MAX_VALUE }, { ...place, updatedAt: 'spoofed' }, { ...place, writer: id },
    { ...place, sequence: 3 }, { ...place, writer: id, sequence: 0 }, { ...place, writer: 'bad', sequence: 1 }]) {
    assert.equal(positions.missedReviewUpdate(bad), null);
  }
  assert.deepEqual(positions.missedReviewState(stored), { ...place, version: 1, updatedAt: stored.updatedAt });
  for (const legacy of [null, {}, place, { ...stored, updatedAt: 'bad' }, { ...stored, updatedAt: '7' }]) assert.equal(positions.missedReviewState(legacy), null);
});

function fixture(user, reply, error = null) {
  const calls = [];
  const route = loadTypeScript(new URL('../../app/api/block/[id]/missed-review/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response }, '@/lib/exam/db': { serviceClient: () => ({
      rpc: async (name, args) => { calls.push({ name, args }); return { data: reply, error }; },
    }) },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
    '@/lib/exam/missed-review': positions, '@/lib/exam/report-core': { REPORTS_START: '2026-11-13' },
  });
  const send = (body = place, blockId = id) => route.PUT(new Request('http://local.test/api/block', {
    method: 'PUT', body: JSON.stringify(body),
  }), { params: Promise.resolve({ id: blockId }) });
  return { send, calls };
}

test('a missed-review save authenticates and strips the private writer token from both success and conflict', async () => {
  const signedOut = fixture(null, null);
  assert.equal((await signedOut.send()).status, 401);
  assert.equal(signedOut.calls.length, 0);
  const owner = { id: 'owner' };
  const saved = fixture(owner, { status: 'saved', state: stored });
  assert.equal((await saved.send(place, 'broken')).status, 404);
  assert.equal((await saved.send({ ...place, userId: 'another student' })).status, 400);
  assert.equal(saved.calls.length, 0);
  const response = await saved.send({ ...place, writer: id, sequence: 3 });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), { state: positions.missedReviewState(stored) });
  assert.deepEqual(saved.calls, [{ name: 'save_missed_review_position', args: {
    p_block_id: id, p_user_id: owner.id, p_question: 2, p_finished: false, p_version: 0,
    p_reports_start: '2026-11-13', p_writer: id, p_sequence: 3,
  } }]);
  const conflict = await fixture(owner, { status: 'conflict', state: stored }).send();
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), { state: positions.missedReviewState(stored) });
  for (const [status, http] of [['missing', 404], ['invalid', 400], ['unexpected', 500]]) {
    assert.equal((await fixture(owner, { status }).send()).status, http);
  }
  assert.equal((await fixture(owner, null, new Error('offline')).send()).status, 500);
});
