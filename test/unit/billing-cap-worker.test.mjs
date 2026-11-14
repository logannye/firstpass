import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCapWorkerHandler, capWorkerConfiguration } from '../../supabase/functions/billing-cap-recovery/handler.ts';
const secret='a'.repeat(48);
const env={BILLING_CAP_WORKER_TOKEN:secret,BILLING_PROVIDER_MODE:'test',BILLING_INTEGRATION:'managed_payments',BILLING_ORIGIN:'https://billing-preview.example.test',
 STRIPE_SECRET_KEY:'rk_test_fixture',STRIPE_ACCOUNT_ID:'acct_fixture',STRIPE_PRICE_ID:'price_fixture',SUPABASE_URL:'https://fixture.supabase.co',
 BILLING_CAP_DATABASE_URL:'https://fixture.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'service-fixture'};
const request=(options={})=>new Request('https://fixture.supabase.co/functions/v1/billing-cap-recovery',{method:'POST',headers:{authorization:`Bearer ${secret}`},body:'{}',...options});
function fixture(overrides={}){const calls=[];const handler=createCapWorkerHandler({...env,...overrides},{createServices:async config=>{calls.push({config});return{db:{},stripe:{}};},
 run:async(db,stripe,config,options)=>{calls.push({options});return{passed:true,coverageComplete:true,counts:{inspected:0}};}});return{handler,calls};}
test('worker authentication and fixed request shape reject before creating service clients',async()=>{
 const f=fixture();for(const req of [request({headers:{}}),request({headers:{authorization:'Bearer wrong'}}),request({method:'GET',body:null}),request({body:'{"apply":true}'}),new Request('https://fixture.supabase.co/functions/v1/billing-cap-recovery?apply=1',{method:'POST',headers:{authorization:`Bearer ${secret}`}})])assert.notEqual((await f.handler(req)).status,200);
 assert.equal(f.calls.length,0);assert.equal((await fixture({BILLING_CAP_WORKER_TOKEN:''}).handler(request())).status,503);
});
test('worker is dry by default; only server configuration can select applying or live servicing',async()=>{
 const dry=fixture();assert.equal((await dry.handler(request())).status,200);assert.equal(dry.calls[1].options.apply,false);
 const apply=fixture({BILLING_CAP_WORKER_APPLY:'1'});assert.equal((await apply.handler(request())).status,200);assert.equal(apply.calls[1].options.apply,true);
 const live={...env,BILLING_PROVIDER_MODE:'live',BILLING_ORIGIN:'https://firstpassmd.com',STRIPE_SECRET_KEY:'rk_live_fixture',BILLING_CAP_WORKER_APPLY:'1'};
 assert.throws(()=>capWorkerConfiguration(live),/live servicing/);assert.equal(capWorkerConfiguration({...live,BILLING_CAP_WORKER_LIVE_SERVICING:'1'}).config.mode,'live');
});
test('configuration refuses account/key mode, origin, and database binding ambiguity',()=>{
 for(const bad of [{STRIPE_SECRET_KEY:'rk_live_wrong'},{BILLING_ORIGIN:'https://firstpassmd.com'},{SUPABASE_URL:'https://other.supabase.co'},
 {BILLING_CAP_DATABASE_URL:'https://fixture.supabase.co/path'},{BILLING_CAP_WORKER_APPLY:'true'},{BILLING_INTEGRATION:'standard'},
 {BILLING_CAP_WORKER_BATCH_SIZE:'0'},{BILLING_CAP_WORKER_BATCH_SIZE:'101'},{BILLING_CAP_WORKER_BATCH_SIZE:'1.5'}])assert.throws(()=>capWorkerConfiguration({...env,...bad}));
 assert.equal(capWorkerConfiguration({...env,BILLING_CAP_WORKER_BATCH_SIZE:'100'}).options.limit,100);
});
test('incomplete coverage or runtime failures return retryable counts without provider details or credentials',async()=>{
 const failed=createCapWorkerHandler(env,{createServices:async()=>{throw Error('secret provider detail '+secret);}});const response=await failed(request());assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/secret provider detail|aaaa/);
 const partial=createCapWorkerHandler({...env,BILLING_CAP_WORKER_APPLY:'1'},{createServices:async()=>({db:{},stripe:{}}),run:async()=>({passed:true,coverageComplete:false,counts:{inspected:1}})});
 assert.equal((await partial(request())).status,503);
});
