import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { resolveAsset, resolveSampleAsset } from '../../lib/exam-assets.ts';

test('actual active/resumed item delivery strips explanation content and audit fields', async () => {
  const privateItem = { id:'q1', stem:'Fixture', options:[{label:'A',text:'First'}], answer:'A', explanation:{text:'PRIVATE',source:'PRIVATE'} };
  const db={from(table){const query={select(){return this;},eq(){return this;},in(){return this;},
    maybeSingle:async()=>({data:{id:'block',mode:'study',item_ids:['q1'],size:10,seconds:900}}),
    then(resolve,reject){return Promise.resolve({data:table==='items'?[privateItem]:[]}).then(resolve,reject);}};return query;}};
  const { GET, POST }=loadTypeScript(new URL('../../app/api/block/route.ts',import.meta.url),{
    'next/server':{NextResponse:Response},'@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'owner'}}})}})},
    '@/lib/exam/study-reasoning':studyReasoning,'@/lib/exam/db':{serviceClient:()=>db},'@/lib/exam/planning-roster': {}, '@/lib/exam/plan':{},'@/lib/exam/history':{},'@/lib/exam/session':{},'@/lib/exam/limits':{},
    '@/lib/billing/membership':{accessFor:()=>{throw Error('resume must not read membership');},weeklyFor:()=>{throw Error('resume must not read allowance');}},
    '@/lib/billing/runtime':{billingLive:()=>{throw Error('resume must not consult new-purchase settings');}},
    '@/lib/billing/start-decision':{startDecision:()=>{throw Error('resume must not admit a new block');}},
  });
  for(const response of [await GET(),await POST(new Request('http://local.test/api/block',{method:'POST',body:'{}'}))]){
    const body=await response.json();assert.deepEqual(body.items,[{id:'q1',stem:'Fixture',options:privateItem.options}]);
    assert.doesNotMatch(JSON.stringify(body),/PRIVATE|explanation|answer/);
  }
});

test('private explanation manifest is never a signed-in or sample asset',()=>{
  assert.equal(resolveAsset(['data','approved-explanations.json']),null);
  assert.equal(resolveSampleAsset(['data','approved-explanations.json']),null);
});

test('ending an Exam block during a running day never reads or returns keys or explanations', async()=>{
  const id='00000000-0000-4000-8000-000000000001';let privateReads=0;
  const block={id,item_ids:['q1'],status:'ended',mode:'exam',exam_session_id:'day',block_index:0};
  const day={id:'day',status:'break',current_block_index:1,phase_deadline_at:'2099-01-01T00:00:00Z',day_deadline_at:'2099-01-01T00:00:00Z'};
  const db={from(table){if(['items','responses'].includes(table))privateReads++;return{select(){return this;},eq(){return this;},maybeSingle:async()=>({data:table==='blocks'?block:day})};}};
  const { POST }=loadTypeScript(new URL('../../app/api/block/[id]/end/route.ts',import.meta.url),{
    'next/server':{NextResponse:Response},'@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'owner'}}})}})},
    '@/lib/exam/study-reasoning':studyReasoning,'@/lib/exam/db':{serviceClient:()=>db},'@/lib/exam/session':{examSessionSnapshot:()=>({phase:'break'})},
    '@/lib/exam/explanations':{approvedPoint:()=>{throw Error('must not read explanation');}},
    '@/lib/exam/report-core':{REPORTS_START:'2026-11-13T00:00:00.000Z'},
  });
  const response=await POST(new Request('http://local.test/end',{method:'POST',body:'{}'}),{params:Promise.resolve({id})});
  assert.equal(response.status,200);assert.equal(privateReads,0);
  assert.doesNotMatch(await response.text(),/answer|explanation|score|correct/);
});

test('review page authenticates before private reads and renders text without executable markup', async()=>{
  let user=null,reads=0;
  const {default:Page}=loadTypeScript(new URL('../../app/dashboard/exam-days/[id]/review/page.tsx',import.meta.url),{
    'react/jsx-runtime':jsx,'next/link':({children,...props})=>React.createElement('a',props,children),
    'next/navigation':{redirect:path=>{throw Error(path);},notFound:()=>{throw Error('not found');}},
    '@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user}})}})},
    '@/lib/exam/study-reasoning':studyReasoning,'@/lib/exam/db':{serviceClient:()=>{reads++;return{};}},
    '@/lib/exam/review':{loadExamReview:async()=>({blocks:[{number:1,questions:[{number:1,chosen:null,answer:'B',answerText:'<script>fixture</script>',explanation:'<img src=x onerror=alert(1)>\n\nFixture paragraph'},{number:2,chosen:'A',chosenText:'First',answer:'B',answerText:'Second',explanation:null}]}]})},
    '@/components/site/Wordmark':{Wordmark:()=>React.createElement('span',null,'firstpass')},
  });
  await assert.rejects(Page({params:Promise.resolve({id:'day'})}),/login/);assert.equal(reads,0);
  user={id:'owner'};const html=renderToStaticMarkup(await Page({params:Promise.resolve({id:'day'})}));
  assert.ok(html.includes('&lt;script&gt;fixture&lt;/script&gt;'));assert.ok(html.includes('&lt;img'));
  assert.doesNotMatch(html,/<script|<img/);assert.ok(html.includes('Not answered'));
  // A question without an explanation is not pointed out (Logan, 2026-11-17).
  assert.equal(html.match(/<h4[^>]*>Explanation<\/h4>/g).length,1);assert.doesNotMatch(html,/not available/);
});
