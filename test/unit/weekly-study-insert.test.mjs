import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { startDecision } from '../../lib/billing/start-decision.ts';

function fixture({ live = true, full = false, allowed = true, rpcError = null, itemFeedback = false } = {}) {
  const calls = { rpc: 0, insert: 0 };
  const items = Array.from({ length: 10 }, (_, n) => ({ id: `q${n}`, stem: 'stem', options: [] }));
  const db = {
    async rpc(name, args) {
      calls.rpc++;
      assert.equal(name, itemFeedback ? 'create_item_feedback_block_atomic' : 'create_study_block_atomic');
      assert.equal(args.p_user_id, 'owner');
      assert.equal(args.p_size, 10);
      assert.equal(args.p_seconds, 900);
      assert.deepEqual(args.p_item_ids, items.map((item) => item.id));
      return { error: rpcError, data: allowed ? { allowed: true, block: { id: 'atomic' } }
        : { allowed: false, served: 120, retryAt: new Date(Date.now() + 10000).toISOString() } };
    },
    from(table) {
      const query = {
        select() { return query; }, eq() { return query; },
        order() { return query; }, limit() { return query; },
        insert(row) { calls.insert++; assert.equal(row.feedback_mode, itemFeedback ? 'item' : undefined); return query; },
        async maybeSingle() { return { data: null }; },
        async single() { return { data: { id: 'direct' } }; },
        then(resolve) { resolve({ data: table === 'items' ? items : [], count: items.length }); },
      };
      return query;
    },
  };
  const { POST } = loadTypeScript(new URL('../../app/api/block/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } }) },
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': { serviceClient: () => db },
    '@/lib/exam/session': { findActiveExamSession: async () => null },
    '@/lib/exam/limits': { allowanceFor: async () => ({ allowed: true }) },
    '@/lib/exam/planning-roster': { planningRoster: async () => items, chosenRows: async (_, rows) => rows },
    '@/lib/exam/plan': { planEligibleStudyBlock: () => items, blockSeconds: () => 900 },
    '@/lib/exam/history': { blocksGiven: async () => [] },
    '@/lib/billing/runtime': { billingLive: () => live, billingOffersLive: () => live },
    '@/lib/billing/start-decision': { startDecision },
    '@/lib/billing/membership': { accessFor: async () => ({ full }), weeklyFor: async () => ({ allowed: true, served: 80, left: 20 }) },
  });
  return { calls, run: () => POST(new Request('http://localhost/api/block', { method: 'POST', body: JSON.stringify({ size: 10, ...(itemFeedback ? { feedbackMode: 'item' } : {}) }) })) };
}

test('free Study insertion uses the decisive atomic result after a successful early check', async () => {
  const f = fixture();
  const response = await f.run();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).blockId, 'atomic');
  assert.deepEqual(f.calls, { rpc: 1, insert: 0 });
});

test('a race consuming the allowance returns 429 without a fallback insertion', async () => {
  const f = fixture({ allowed: false });
  const response = await f.run();
  assert.equal(response.status, 429);
  assert.equal((await response.json()).code, 'weekly_allowance');
  assert.ok(Number(response.headers.get('Retry-After')) > 0);
  assert.deepEqual(f.calls, { rpc: 1, insert: 0 });
});

test('billing-off and full-access Study creation never call the allowance RPC', async () => {
  for (const options of [{ live: false }, { full: true }]) {
    const f = fixture(options);
    assert.equal((await f.run()).status, 200);
    assert.deepEqual(f.calls, { rpc: 0, insert: 1 });
  }
});

test('a failed atomic insertion fails closed without trying a direct insert', async () => {
  const f = fixture({ rpcError: { code: 'unavailable' } });
  assert.equal((await f.run()).status, 500);
  assert.deepEqual(f.calls, { rpc: 1, insert: 0 });
});

test('opted-in starts return an empty set of committed answers for free and full-access accounts', async () => {
  for (const full of [false, true]) {
    const f = fixture({ full, itemFeedback: true });
    const response = await f.run();
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.feedbackMode, 'item');
    assert.deepEqual(body.checkedAnswers, {});
    assert.deepEqual(f.calls, full ? { rpc: 0, insert: 1 } : { rpc: 1, insert: 0 });
  }
});
