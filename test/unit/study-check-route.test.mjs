import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import * as approvals from '../../lib/exam/explanations.ts';

const id = '00000000-0000-4000-8000-000000000001';
const owned = { id, status: 'active', mode: 'study', feedback_mode: 'item', item_ids: ['q1','q2'] };
function fixture({ block = owned, includeParts = true, revisionMatches = true, user = 'owner' } = {}) {
  const item = { id: 'q1', stem: 'Reasoning question', answer: 'A',
    options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }, { label: 'C', text: 'Third' }] };
  const parts = { point: 'Learning point', right: 'Correct reasoning', wrong: { B: 'Why B differs', C: 'Why C differs' } };
  item.explanation = {
    status: 'approved', questionHash: approvals.questionHash(item), reviewedBy: 'Private reviewer',
    reviewedAt: '2026-11-01T00:00:00Z', source: 'Private source',
    text: includeParts ? approvals.textOf(parts, item) : 'Approved plain explanation',
    ...(includeParts ? { parts } : {}),
  };
  if (!revisionMatches) item.stem += ' (revised)';
  const other = { ...item, id: 'q2', answer: 'C', explanation: { text: 'Other question private rationale' } };
  const reads = [];
  const checked = new Map();
  const db = {
    from(table) {
      reads.push(table);
      const filters = {};
      return {
        select() { return this; }, eq(key, value) { filters[key] = value; return this; },
        in() { return this; }, not() { return this; },
        async maybeSingle() {
          if (table === 'blocks') return { data: filters.user_id === 'owner' ? block : null };
          assert.equal(filters.id, item.id);
          return { data: item };
        },
        then(resolve) { resolve({ data: table === 'items' ? [item, other] :
          [...checked].map(([item_id, study_check]) => ({ item_id, study_check })) }); },
      };
    },
    async rpc(name, args) {
      assert.equal(name, 'check_study_answer_atomic');
      assert.equal(args.p_block_id, id);
      assert.equal(args.p_user_id, 'owner');
      const prior = checked.get(args.p_item_id);
      if (prior) return { data: prior.feedback };
      if (!args.p_feedback) return { data: { error: 'feedback_unavailable' } };
      checked.set(args.p_item_id, { feedback: args.p_feedback, question: { id: item.id, stem: item.stem, options: item.options } });
      return { data: args.p_feedback };
    },
  };
  const deps = {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: {
      getUser: async () => ({ data: { user: user ? { id: user } : null } }),
    } }) },
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': { serviceClient: () => db }, '@/lib/exam/explanations': approvals,
  };
  const route = loadTypeScript(new URL('../../app/api/block/[id]/check/route.ts', import.meta.url), deps);
  const blockRoute = loadTypeScript(new URL('../../app/api/block/route.ts', import.meta.url), {
    ...deps, '@/lib/exam/planning-roster': {}, '@/lib/exam/plan': {}, '@/lib/exam/history': {}, '@/lib/exam/session': {}, '@/lib/exam/limits': {},
    '@/lib/billing/membership': {}, '@/lib/billing/runtime': {}, '@/lib/billing/start-decision': {},
  });
  const check = (chosen, itemId = item.id) => route.POST(new Request('http://localhost/check', {
    method: 'POST', body: JSON.stringify({ chosen, itemId }),
  }), { params: Promise.resolve({ id }) });
  return { check, resume: blockRoute.GET, reads, item };
}

test('checking reveals the published point and reasons for exactly the committed answer and its key', async () => {
  const f = fixture();
  const result = await f.check('B');
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  const feedback = await result.json();
  assert.deepEqual(feedback, { itemId:'q1', chosen:'B', answer:'A', correct:false, point:'Learning point',
    chosenRationale:'Why B differs', correctRationale:'Correct reasoning', explanation:null });
  assert.deepEqual(await (await f.check('A')).json(), feedback);
  f.item.stem = 'Changed after the commit';
  const resumed = await (await f.resume()).json();
  assert.deepEqual(resumed.checkedAnswers, { q1: feedback });
  assert.equal(resumed.items[0].stem, 'Reasoning question');
  assert.equal(resumed.items[1].answer, undefined);
  assert.doesNotMatch(JSON.stringify(resumed), /Why C differs|Private source|Private reviewer|questionHash|Other question private rationale/);
});

test('a legacy approved explanation is shown and an unapproved revision leaves the answer editable', async () => {
  const legacy = await (await fixture({ includeParts:false }).check('A')).json();
  assert.equal(legacy.explanation, 'Approved plain explanation');
  assert.equal(legacy.correct, true);
  assert.equal(legacy.point, null);
  const stale = fixture({ revisionMatches:false });
  assert.equal((await stale.check('B')).status, 409);
  assert.deepEqual((await (await stale.resume()).json()).checkedAnswers, {});
});

test('foreign, exam, deferred, ended, malformed and outside-block checks cannot read private content', async () => {
  for (const [options, chosen, itemId, status] of [
    [{user:null}, 'A', 'q1', 401], [{user:'someone'}, 'A', 'q1', 404],
    [{block:{...owned,mode:'exam'}}, 'A', 'q1', 409],
    [{block:{...owned,feedback_mode:'block'}}, 'A', 'q1', 409],
    [{block:{...owned,status:'ended'}}, 'A', 'q1', 409], [{}, 'A', 'outside', 400], [{}, '', 'q1', 400],
  ]) {
    const f = fixture(options);
    const result = await f.check(chosen, itemId);
    assert.equal(result.status, status);
    assert.ok(!f.reads.includes('items'));
    assert.deepEqual(Object.keys(await result.json()), ['error']);
  }
});
