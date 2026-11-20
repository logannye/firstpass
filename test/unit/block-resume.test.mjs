import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';

function handler({ user = 'owner', block = null, day = null, responses = [] }) {
  const reads = [];
  const db = { from(table) {
    const q = {
      select() { return q; }, eq() { return q; },
      maybeSingle() { reads.push(table); return { data: block }; },
      then(resolve) { assert.equal(table, 'responses'); resolve({ data: responses }); },
      in() { return { data: [{ id: 'q1', stem: 'Stem', options: [] }] }; },
    };
    return q;
  } };
  const { GET } = loadTypeScript(new URL('../../app/api/block/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: user && { id: user } } }) } }) },
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': { serviceClient: () => db }, '@/lib/exam/plan': {}, '@/lib/exam/history': {},
    '@/lib/exam/planning-roster': {}, '@/lib/exam/limits': {}, '@/lib/billing/membership': {},
    '@/lib/billing/runtime': {}, '@/lib/billing/start-decision': {},
    '@/lib/exam/session': {
      findActiveExamSession: async (_db, owner) => { reads.push(owner + ':day'); return day; },
      normalizeExamSession: async (_, row) => row,
      examSessionSnapshot: row => ({ sessionId: row.id, phase: row.status, block: { secondsRemaining: 60 } }),
    },
  });
  return { reads, get: () => GET(new Request('http://local.test/api/block?resume=1')) };
}

test('startup returns the learner’s pending exam phase when there is no current block', async () => {
  for (const phase of ['tutorial', 'break', 'block']) {
    const h = handler({ day: { id: 'day', status: phase } });
    const body = await (await h.get()).json();
    assert.equal(body.blockId, null);
    assert.equal(body.session.phase, phase);
    assert.deepEqual(h.reads, ['blocks', 'owner:day']);
  }
});

test('startup reuses the owned active day and returns the existing exam block in one response', async () => {
  const block = { mode: 'exam', id: 'active', exam_session_id: 'day', block_index: 2, item_ids: ['q1'] };
  const h = handler({ block, day: { id: 'day', status: 'block', current_block_index: 2 } });
  const body = await (await h.get()).json();
  assert.equal(body.blockId, 'active');
  assert.equal(body.items[0].id, 'q1');
  assert.deepEqual(h.reads, ['blocks', 'owner:day']);
  const unsigned = handler({ user: null });
  assert.equal((await unsigned.get()).status, 401);
  assert.deepEqual(unsigned.reads, []);
});

test('a new browser receives the active student’s annotations on the displayed revision', async () => {
  const item = { id: 'q1', stem: 'Stem', options: [] }, block = { mode: 'study', id: 'active', item_ids: ['q1'] };
  const revision = studyReasoning.reasoningRevisions([item]).q1;
  const highlights = [{ root: 'stem:0', start: 0, end: 4, quote: 'Stem' }];
  const data = { item_id: 'q1', study_reasoning: { revision, note: 'My note', highlights } };
  const body = await (await handler({ block, responses: [data] }).get()).json();
  assert.deepEqual(body.reasoningRevisions, { q1: revision });
  assert.deepEqual(body.reasoningByItem, { q1: { note: 'My note', highlights } });
  const revised = { ...item, stem: 'Revised display' };
  const after = await (await handler({ block: { ...block, feedback_mode: 'item' }, responses: [
    { ...data, study_check: { question: revised, feedback: { answer: 'B' } } },
  ] }).get()).json();
  assert.deepEqual(after.items[0], revised);
  assert.deepEqual(after.reasoningByItem, { q1: { note: 'My note', highlights: [] } });
  assert.notEqual(after.reasoningRevisions.q1, revision);
});
