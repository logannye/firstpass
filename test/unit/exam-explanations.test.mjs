import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { readAll, inPieces, REPORTS_START, isOver } from '../../lib/exam/report-core.ts';
import { questionHash, approvedExplanation } from '../../lib/exam/explanations.ts';
const dayId = '00000000-0000-4000-8000-000000000001';

function fixture() {
  const q = { id: 'q1', stem: 'Fixture', answer: 'B', options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }] };
  q.explanation = { status: 'approved', questionHash: questionHash(q), text: 'Approved fixture', reviewedBy: 'Fixture reviewer', reviewedAt: REPORTS_START, source: 'test-only' };
  const tables = {
    exam_sessions: [{ id: dayId, user_id: 'owner', status: 'completed', started_at: REPORTS_START }],
    blocks: [{ id: 'b1', user_id: 'owner', exam_session_id: dayId, block_index: 0, status: 'ended', item_ids: ['q1'] },
      { id: 'b2', user_id: 'owner', exam_session_id: dayId, block_index: 1, status: 'abandoned', item_ids: ['q2'] }],
    responses: [{ block_id: 'b1', item_id: 'q1', chosen: 'A' }], items: [q],
  };
  const reads = [], state = { errorTable: null, normalizedStatus: null };
  const db = { from(table) {
    const filters = []; reads.push(table);
    const result = () => ({ data: tables[table].filter(row => filters.every(f => f(row))), error: state.errorTable === table ? Error('database unavailable') : null, count: tables[table].filter(row => filters.every(f => f(row))).length });
    const query = { select() { return this; }, eq(k,v) { filters.push(r=>r[k]===v); return this; }, in(k,v) { filters.push(r=>v.includes(r[k])); return this; }, order() { return this; }, range() { return this; },
      maybeSingle: async () => { const r=result(); return { ...r, data:r.data[0]??null }; }, then(resolve,reject) { return Promise.resolve(result()).then(resolve,reject); } };
    return query;
  }};
  const { loadExamReview } = loadTypeScript(new URL('../../lib/exam/review.ts', import.meta.url), {
    './report': { upToDate: async (_db,row)=>({...row,status:state.normalizedStatus??row.status}), pageOf: async q => { const r=await q;if(r.error)throw r.error;return{rows:r.data,total:r.count}; } },
    './report-core': { readAll, inPieces, REPORTS_START, isOver }, './explanations': { approvedExplanation },
  });
  return { tables, reads, state, load: (owner='owner',id=dayId) => loadExamReview(db,owner,id) };
}

test('foreign, invalid and active days never query private questions or answers', async () => {
  for (const status of ['tutorial','block','break']) {
    const f=fixture();f.tables.exam_sessions[0].status=status;
    assert.equal(await f.load(),null);assert.deepEqual(f.reads,['exam_sessions']);
  }
  const foreign=fixture();assert.equal(await foreign.load('other'),null);assert.deepEqual(foreign.reads,['exam_sessions']);
  const invalid=fixture();assert.equal(await invalid.load('owner','invalid'),null);assert.deepEqual(invalid.reads,[]);
});

test('only owned ended blocks enter review after authoritative day normalization', async () => {
  const f=fixture();f.tables.exam_sessions[0].status='block';f.state.normalizedStatus='completed';
  const review=await f.load();assert.equal(review.blocks.length,1);assert.equal(review.blocks[0].number,1);
  assert.deepEqual(review.blocks[0].questions,[{number:1,chosen:'A',chosenText:'First',answer:'B',answerText:'Second',explanation:'Approved fixture'}]);
  assert.doesNotMatch(JSON.stringify(review),/questionHash|reviewedBy|q2|test-only/);
  f.tables.responses=[];assert.equal((await f.load()).blocks[0].questions[0].chosen,null);
  f.tables.items[0].status='retired';assert.equal((await f.load()).blocks[0].questions[0].explanation,'Approved fixture');
});

test('a failed or incomplete private query is unavailable, not an empty successful review', async () => {
  for (const table of ['blocks','items','responses']) { const f=fixture();f.state.errorTable=table;await assert.rejects(f.load()); }
  const f=fixture();f.tables.items=[];await assert.rejects(f.load(),/incomplete/);
});
