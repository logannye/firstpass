import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { publicQuestionHash } from '../../lib/exam/explanations.ts';
import * as reasoning from '../../lib/exam/study-reasoning.ts';

const id = '00000000-0000-4000-8000-000000000001';
const item = { id: 'q1', stem: 'Trace B12', options: [{ label: 'A', text: 'Deficiency' }] };
const revision = publicQuestionHash(item);
const mark = { root: 'stem:0', start: 6, end: 9, quote: 'B12' };
const patch = { revision, note: '<my own reasoning>\nLine two', highlights: [mark] };
function call(method, body) {
  return new Request('http://local.test/api/block', { method, body: JSON.stringify(body) });
}
function fixture({ owner = 'owner', status = 'saved', error = null } = {}) {
  const calls = [];
  const db = {
    async rpc(name, args) { calls.push({ name, args }); return { data: status, error }; },
    from(table) {
      const value = table === 'blocks' ? { id, status: calls.length ? 'ended' : 'active', mode: 'study', item_ids: ['q1'] }
        : table === 'items' ? [{ ...item, answer: 'A' }] : [{ item_id: 'q1', chosen: 'A' }];
      return { select() { return this; }, eq() { return this; }, in() { return this; },
        async maybeSingle() { return { data: value }; }, then(resolve) { resolve({ data: value }); } };
    },
  };
  const dependencies = {
    'next/server': { NextResponse: Response }, '@/lib/supabase/server': { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: owner ? { id: owner } : null } }) },
    }) }, '@/lib/exam/db': { serviceClient: () => db }, '@/lib/exam/study-reasoning': reasoning,
    '@/lib/exam/explanations': { approvedPoint: () => null }, '@/lib/exam/session': {},
    '@/lib/exam/report-core': { REPORTS_START: '2026-01-01' },
  };
  const patchRoute = loadTypeScript(new URL('../../app/api/block/[id]/reasoning/route.ts', import.meta.url), dependencies);
  const endRoute = loadTypeScript(new URL('../../app/api/block/[id]/end/route.ts', import.meta.url), dependencies);
  const ctx = { params: Promise.resolve({ id }) };
  return { calls, save: body => patchRoute.PATCH(call('PATCH', body), ctx), end: responses => endRoute.POST(call('POST', { responses }), ctx) };
}

test('reasoning revisions depend on visible content and never encode the answer or teaching', () => {
  assert.equal(revision, publicQuestionHash({ ...item, answer: 'B', explanation: 'private' }));
  assert.equal(revision, publicQuestionHash({ ...item, options: [{ text: 'Deficiency', label: 'A' }] }));
  for (const changed of [{ stem: 'Revised' }, { options: [] }, { stem_blocks: [{ type: 'heading', text: 'Changed' }] }, { option_headers: ['Profile'] }, { media: { src: 'img/updated.svg' } }]) {
    assert.notEqual(publicQuestionHash({ ...item, ...changed }), revision);
  }
});

test('only bounded, named, exact UTF-16 selections are accepted; an explicit empty field clears it', () => {
  assert.deepEqual(reasoning.reasoningPatch(patch), patch);
  for (const root of ['stem:2:cell:1:0','stem:0:list:2','stem:2:tick:0','matrix:header:1','option:B:cell:0','option:C']) {
    assert.ok(reasoning.reasoningPatch({revision, highlights: [{ ...mark, root }]}));
  }
  for (const value of [{}, { revision }, { ...patch, unknown: true }, { ...patch, note: 'a'.repeat(701) },
    { ...patch, revision: '123' }, { ...patch, note: 'bad\u0000text' }, { ...patch, note: '\ud800' },
    ...[{ start:-1 }, { end:10 }, { quote:'' }, { root:'scope' }, { extra:'wrong' }].map(wrong => ({ revision, highlights:[{ ...mark,...wrong }] })),
    { revision, highlights:Array(201).fill(mark) }]) assert.equal(reasoning.reasoningPatch(value),null);
  assert.deepEqual(reasoning.reasoningPatch({revision,note:''}), {revision,note:''});
  assert.deepEqual(reasoning.reasoningPatch({revision,highlights:[]}), {revision,highlights:[]});
  assert.equal(reasoning.savedReasoning({revision,note:'',highlights:[]},revision),undefined);
});

test('draft reasoning is owner-bound, restricted to an active Study item and returns no learner text or key', async () => {
  const f = fixture();
  assert.deepEqual(await (await f.save({itemId:'q1',...patch})).json(),{ok:true});
  assert.deepEqual(f.calls[0],{name:'save_study_reasoning_atomic',args:{p_block_id:id,p_user_id:'owner',p_patches:[{itemId:'q1',...patch}]}});
  for (const [opts, body, code] of [
    [{owner:null},{itemId:'q1',...patch},401], [{status:'missing'},{itemId:'q1',...patch},404],
    [{status:'ended'},{itemId:'q1',...patch},409], [{status:'invalid_item'},{itemId:'q1',...patch},400],
    [{},{itemId:'q1',...patch,owner:'foreign'},400], [{},{itemId:'q1',note:[]},400],
  ]) {
    const one=fixture(opts), response=await one.save(body);
    assert.equal(response.status,code);
    assert.deepEqual(Object.keys(await response.json()),['error']);
    if(!opts.status) assert.equal(one.calls.length,0);
  }
});

test('ending Study supplies changed annotations and answers to one locked operation, leaves omitted fields alone', async () => {
  const f = fixture();
  const body = [{itemId:'q1',chosen:'A',marked:true,reasoning:{revision,note:''}}];
  const response = await f.end(body);
  assert.equal(response.status,200);
  const { name, args } = f.calls[0];
  assert.equal(name,'save_study_reasoning_atomic');
  assert.deepEqual(args.p_patches,[{itemId:'q1',revision,note:''}]);
  assert.deepEqual(args.p_final_responses,[{item_id:'q1',chosen:'A',marked:true}]);
  assert.equal(f.calls.length,1);
  assert.equal((await f.end(body)).status,200);
  assert.equal(f.calls.length,1,'retry must not rewrite sealed reasoning');
  for(const reason of [{revision,note:123},{revision,highlights:[{...mark,root:'scope'}]}]){
    const invalid=fixture();
    assert.equal((await invalid.end([{itemId:'q1',reasoning:reason}])).status,400);
    assert.equal(invalid.calls.length,0);
  }
});
