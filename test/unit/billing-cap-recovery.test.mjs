import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runCapRecovery} from '../../lib/billing/cap-recovery.ts';
import {parseArguments,runCli} from '../../tools/billing-cap-recovery.mjs';
import {fixture,config as baseConfig,invoice} from './billing-events-fixtures.mjs';
import {USER,CYCLE,ATTEMPT,T,iso} from './billing-fixtures.mjs';
import {beginCycle} from '../../lib/billing/entitlement-core.ts';
import {PAYMENT_MANDATE_VERSION} from '../../lib/billing/terms.ts';
const config={...baseConfig,integration:'managed_payments'},worker='44444444-4444-4444-8444-444444444444',clone=v=>structuredClone(v);
function setup(){
 const f=fixture(),end=new Date(T),next=new Date(T);end.setUTCMonth(end.getUTCMonth()+4);next.setUTCMonth(next.getUTCMonth()+1);
 f.row.state=beginCycle(f.row.state,{id:CYCLE,startedAt:iso(T-1000)});
 Object.assign(f.row,{checkout_flow:'managed',checkout_managed_terms:{cycleId:CYCLE,payments:4},checkout_consent_version:'firstpass-managed-step1-v1',checkout_consented_at:iso(T),checkout_cancel_at:end.toISOString(),checkout_setup_started_at:iso(T),checkout_setup_pending:false,stripe_subscription_id:'sub_fixture',checkout_session_id:'cs_managed'});
 f.mandate={subscription_id:'sub_fixture',user_id:USER,checkout_attempt:ATTEMPT,cycle_id:CYCLE,payments:4,cancel_at:end.toISOString(),consent_version:f.row.checkout_consent_version,consented_at:iso(T),resolved:true};
 f.job={checkout_attempt:ATTEMPT,user_id:USER,customer_id:'cus_fixture',cycle_id:CYCLE,payments:4,consent_version:f.row.checkout_consent_version,consented_at:iso(T),session_id:'cs_managed',subscription_id:'sub_fixture',cancel_at:end.toISOString(),status:'verified',next_attempt_at:iso(T-1),lease_generation:0,lease_owner:null,attempts:0};
 f.price.tax_behavior='inclusive';f.price.product={id:'prod_fixture',active:true,livemode:false,tax_code:'txcd_20060058'};
 Object.assign(f.subscription,{created:T/1000,billing_cycle_anchor:T/1000,billing_mode:{type:'flexible'},collection_method:'charge_automatically',currency:'usd',managed_payments:{enabled:true},cancel_at:end.getTime()/1000,trial_start:null,trial_end:null,schedule:null,discounts:[],
 metadata:{firstpass_plan:'firstpass-step1-v1',firstpass_integration:'managed_payments',user_id:USER,cycle_id:CYCLE,checkout_attempt:ATTEMPT,payments_left:'4',mandate_version:f.row.checkout_consent_version},
 items:{has_more:false,data:[{quantity:1,price:clone(f.price),current_period_start:T/1000,current_period_end:next.getTime()/1000}]}});
 f.session={id:'cs_managed',mode:'subscription',status:'complete',livemode:false,managed_payments:{enabled:true},customer:'cus_fixture',subscription:'sub_fixture',client_reference_id:USER,metadata:clone(f.subscription.metadata)};
 f.sessions.push(f.session);
 f.stripe.checkout.sessions.retrieve=async id=>{if(f.failRead)throw Error('provider unavailable');assert.equal(id,f.session.id);return clone(f.session);};
 f.stripe.subscriptions.update=async(id,args)=>{f.calls.push({method:'subscriptions.update',args:[id,clone(args)]});if(f.failUpdate)throw Error('update unavailable');Object.assign(f.subscription,args);if(f.lostUpdate)throw Error('lost response');return clone(f.subscription);};
 f.stripe.subscriptions.cancel=async(id,args)=>{f.calls.push({method:'subscriptions.cancel',args:[id,args]});if(f.failCancel)throw Object.assign(Error('approval required'),{code:'approval_required'});f.subscription.status='canceled';return clone(f.subscription);};
 const from=f.db.from.bind(f.db);f.db.from=table=>{
  if(table==='billing_managed_mandates')return{select(){return this;},eq(){return this;},maybeSingle:async()=>({data:clone(f.mandate)})};
  if(table==='billing_cap_jobs')return{select(){return this;},in(){return this;},lte(){return this;},order(){return this;},limit:async()=>({data:['pending','verified'].includes(f.job.status)&&Date.parse(f.job.next_attempt_at)<=T?[clone(f.job)]:[]})};
  return from(table);
 };
 const rpc=f.db.rpc.bind(f.db);f.db.rpc=async(name,args)=>{
  if(name==='claim_billing_cap_jobs'){f.calls.push({method:'db.claim',args});if(!['pending','verified'].includes(f.job.status)||Date.parse(f.job.next_attempt_at)>T||f.failLease&&f.job.lease_owner)return{data:[]};f.job.lease_generation++;f.job.lease_owner=args.p_worker_id;return{data:[clone(f.job)]};}
  if(name==='check_billing_cap_lease'){if(f.failLease)return{error:Error('lease changed')};return{data:clone(f.job)};}
  if(name==='mark_billing_cap_violation'){f.job.cap_violation_detected=true;return{data:clone(f.job)};}
  if(name==='finish_billing_cap_job'){if(f.failLease)return{error:Error('lease changed')};Object.assign(f.job,{status:args.p_status,next_attempt_at:args.p_next_attempt_at,last_error:args.p_error});if(args.p_error==='cap_alert_pending')f.job.cap_violation_detected=true;return{data:clone(f.job)};}
  if(name==='record_billing_cap_worker_run'){f.heartbeat=clone(args);return{data:{healthy:args.p_healthy&&!f.heartbeatBlocked,coverage_complete:f.newDueAtHeartbeat!==true}};}
  if(name==='link_billing_managed_checkout'){f.row.checkout_session_pending=false;f.row.checkout_session_id=args.p_session_id;f.job.session_id=args.p_session_id;return{data:clone(f.row)};}
  if(name==='claim_billing_managed_cap'){Object.assign(f.row,{stripe_subscription_id:args.p_subscription_id,checkout_setup_pending:true,checkout_setup_started_at:iso(T),checkout_cancel_at:args.p_cancel_at});Object.assign(f.job,{subscription_id:args.p_subscription_id,cancel_at:args.p_cancel_at});f.mandate={...f.mandate,resolved:false};return{data:clone(f.row)};}
  if(name==='resolve_billing_managed_cap'){if(f.failLink)return{error:Error('database unavailable')};f.row.checkout_setup_pending=false;f.mandate.resolved=true;return{data:clone(f.row)};}
  return rpc(name,args);
 };
 return f;
}
const run=(f,options={})=>runCapRecovery(f.db,f.stripe,config,{apply:true,now:T,workerId:worker,...options});
function pending(f){f.job.status='pending';f.job.subscription_id=null;f.job.cancel_at=null;f.mandate.resolved=false;f.row.checkout_setup_started_at=null;f.row.checkout_setup_pending=false;f.row.checkout_cancel_at=null;f.subscription.cancel_at=null;}
test('dropped completion webhook is recovered from the durable session without creating another purchase',async()=>{
 const f=setup();pending(f);const result=await run(f);assert.equal(result.passed,true);assert.equal(f.mandate.resolved,true);assert.equal(f.job.status,'verified');
 assert.equal(f.calls.filter(c=>c.method==='subscriptions.update').length,1);assert.equal(f.calls.some(c=>/\.create$/.test(c.method)),false);
});
test('archived catalog cannot strand an owned pending purchase before worker cap installation',async()=>{
 for(const target of ['price','product']){
  const f=setup();pending(f);if(target==='price')f.price.active=false;else f.price.product.active=false;
  const result=await run(f);assert.equal(result.passed,true);assert.equal(f.mandate.resolved,true);assert.equal(f.job.status,'verified');
  assert.ok(f.subscription.cancel_at);assert.equal(f.calls.filter(c=>c.method==='subscriptions.update').length,1);
  assert.equal(f.calls.some(c=>/\.create$/.test(c.method)),false);
 }
});
test('lost create response uses exact attempt discovery; absent session stays unresolved and never recreates',async()=>{
 const f=setup();pending(f);f.job.session_id=null;assert.equal((await run(f)).passed,true);
 const g=setup();pending(g);g.job.session_id=null;g.sessions.length=0;const result=await run(g);assert.equal(result.passed,false);assert.equal(g.job.status,'pending');assert.equal(g.job.last_error,'unknown_session');
 assert.equal(g.calls.some(c=>c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
});
test('dry run performs no lease, provider, ledger or heartbeat mutation',async()=>{
 const f=setup();pending(f);const before=clone(f.row);const result=await run(f,{apply:false});assert.equal(result.apply,false);assert.deepEqual(f.row,before);assert.equal(f.heartbeat,undefined);
 assert.equal(f.calls.some(c=>c.method==='db.claim'||c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
});
test('unknown identity is quarantined without provider writes or automatic identity repair',async()=>{
 const f=setup();pending(f);f.session.metadata.user_id='foreign';const result=await run(f);assert.equal(result.counts.manualReview,1);assert.equal(f.job.status,'manual_review');assert.equal(f.job.next_attempt_at,null);
 assert.equal(f.calls.some(c=>c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
});
// The worker is deployed on its own and carries its own copy of the accepted
// consent versions, so these two hold the deploy order: it must be built from
// a revision that lists a version before the site starts sending it.
function under(f,version){f.row.checkout_consent_version=version;f.mandate.consent_version=version;f.job.consent_version=version;f.subscription.metadata.mandate_version=version;f.session.metadata.mandate_version=version;}
test('the worker recovers a purchase under every consent version the site has sent, the current one included',async()=>{
 for(const version of ['firstpass-managed-step1-v1','firstpass-managed-step1-v2',PAYMENT_MANDATE_VERSION]){
  const f=setup();under(f,version);pending(f);const result=await run(f);
  assert.equal(result.passed,true,version);assert.equal(f.job.status,'verified',version);assert.equal(f.mandate.resolved,true,version);
  assert.equal(f.calls.filter(c=>c.method==='subscriptions.update').length,1,version);
 }
});
test('a purchase under a consent version this build does not list is quarantined, never capped or cancelled on a guess',async()=>{
 const f=setup();under(f,`${PAYMENT_MANDATE_VERSION}-next`);pending(f);const result=await run(f);
 assert.equal(result.passed,false);assert.equal(result.counts.manualReview,1);
 assert.equal(f.job.status,'manual_review');assert.equal(f.job.last_error,'identity');assert.equal(f.job.next_attempt_at,null);
 assert.equal(f.mandate.resolved,false);
 assert.equal(f.calls.some(c=>c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
});
test('expired lease refuses provider mutation and cannot finish another worker claim',async()=>{
 const f=setup();pending(f);f.failLease=true;assert.equal((await run(f)).passed,false);assert.equal(f.job.status,'pending');assert.equal(f.calls.some(c=>c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
});
test('lost cap response verifies provider state, while failed cap and approval-required cancellation remain unresolved',async()=>{
 const f=setup();pending(f);f.lostUpdate=true;assert.equal((await run(f)).passed,true);assert.equal(f.calls.some(c=>c.method==='subscriptions.cancel'),false);
 const g=setup();pending(g);g.failUpdate=true;g.failCancel=true;assert.equal((await run(g)).passed,false);assert.equal(g.row.checkout_setup_pending,true);assert.equal(g.subscription.status,'active');assert.equal(g.row.state.invoices.length,0);
});
test('provider success followed by database failure is retried with the same count and original anchor',async()=>{
 const f=setup();pending(f);f.failLink=true;assert.equal((await run(f)).passed,false);const cap=f.subscription.cancel_at;f.failLink=false;assert.equal((await run(f)).passed,true);
 assert.equal(f.subscription.cancel_at,cap);assert.equal(f.job.payments,4);assert.equal(f.subscription.billing_cycle_anchor,T/1000);
});
test('current provider cap scan finds a removed historical cap without its webhook and preserves paid state',async()=>{
 const f=setup();f.subscription.cancel_at=null;const before=clone(f.row.state);f.row.checkout_attempt='new-attempt';
 const result=await run(f);assert.equal(result.passed,true);assert.equal(f.subscription.status,'canceled');assert.equal(f.job.status,'closed');assert.deepEqual(f.row.state,before);assert.equal(f.alerts.size,1);
});
test('invalid CLI flags and live apply fail before any provider or database mutation',async()=>{
 for(const args of [['--limit','0'],['--apply','--apply'],['--unknown'],['--limit','101']]){let created=false;assert.equal(await runCli(args,{createServices:async()=>{created=true;},write:()=>{}}),1);assert.equal(created,false);}
 assert.deepEqual(parseArguments([]),{apply:false,limit:20});const f=setup();await assert.rejects(runCapRecovery(f.db,f.stripe,{...config,mode:'live'},{apply:true}));assert.equal(f.calls.length,0);
});
test('a paid first invoice missed before cap resolution is reconciled once after the cap is verified',async()=>{
 const f=setup();pending(f);const bill=invoice();Object.assign(bill,{billing_reason:'subscription_create',amount_due:1500,subtotal:1500,subtotal_excluding_tax:1250,total_excluding_tax:1250,
 automatic_tax:{enabled:true,status:'complete'},total_taxes:[{amount:250,tax_behavior:'inclusive',type:'tax_rate_details'}],discounts:[],total_discount_amounts:[],total_pretax_credit_amounts:[],starting_balance:0,pre_payment_credit_notes_amount:0,post_payment_credit_notes_amount:0,shipping_cost:null});
 Object.assign(bill.lines.data[0],{discounts:[],discount_amounts:[],pretax_credit_amounts:[],taxes:clone(bill.total_taxes),parent:{type:'subscription_item_details',subscription_item_details:{proration:false,subscription:'sub_fixture'}}});bill.lines.data[0].pricing.unit_amount_decimal='1500';f.invoices.set(bill.id,bill);
 f.stripe.paymentIntents.retrieve=async()=>({id:'pi_fixture',latest_charge:'ch_fixture',customer:'cus_fixture',currency:'usd',amount:1500,amount_received:1500,status:'succeeded',livemode:false,managed_payments:{enabled:true}});
 f.stripe.invoicePayments.list=async()=>({has_more:false,data:[{invoice:bill.id,amount_paid:1500,currency:'usd',livemode:false,status:'paid',payment:{type:'payment_intent',payment_intent:'pi_fixture'}}]});
 assert.equal((await run(f)).passed,true);assert.equal(f.row.state.invoices.length,1);const before=clone(f.row.state);f.job.next_attempt_at=iso(T-1);assert.equal((await run(f)).passed,true);assert.deepEqual(f.row.state,before);
});
test('an expired abandoned or replaced attempt closes from immutable session proof without touching the current purchase',async()=>{
 for(const replaced of [false,true]){const f=setup();pending(f);f.session.status='expired';f.session.subscription=null;f.row.checkout_flow='setup_schedule';f.row.checkout_managed_terms=null;if(replaced)f.row.checkout_attempt='new-attempt';
  const before=clone(f.row);const result=await run(f);assert.equal(result.passed,true);assert.equal(f.job.status,'closed');assert.deepEqual(f.row,before);assert.equal(f.calls.some(c=>c.method==='subscriptions.update'||c.method==='subscriptions.cancel'),false);
 }
});
test('database coverage overrides a clean client scan when work becomes due during the run',async()=>{
 const f=setup();f.newDueAtHeartbeat=true;const result=await run(f);assert.equal(result.coverageComplete,false);
});
test('an empty run reports unhealthy when a durable quarantined incident remains',async()=>{
 const f=setup();f.job.status='closed';f.heartbeatBlocked=true;const result=await run(f);assert.equal(result.counts.inspected,0);assert.equal(result.passed,false);
});
test('a canceled cap violation retains incident intent until an alert outage is repaired',async()=>{
 const f=setup();f.subscription.cancel_at=null;const before=clone(f.row.state);f.failRpc=name=>name==='record_billing_alert';
 assert.equal((await run(f)).passed,false);assert.equal(f.subscription.status,'canceled');assert.equal(f.alerts.size,0);assert.equal(f.job.cap_violation_detected,true);
 f.failRpc=null;f.job.next_attempt_at=iso(T-1);assert.equal((await run(f)).passed,true);assert.equal(f.job.status,'closed');assert.equal(f.alerts.size,1);assert.deepEqual(f.row.state,before);
 f.job.next_attempt_at=iso(T-1);assert.equal((await run(f)).passed,true);assert.equal(f.alerts.size,1);
});
test('explicit live servicing only recovers the existing owned purchase and rejects foreign identity',async()=>{
 for(const foreign of [false,true]){const f=setup();pending(f);f.session.livemode=true;f.subscription.livemode=true;f.price.livemode=true;f.price.product.livemode=true;f.subscription.items.data[0].price=clone(f.price);
  const from=f.db.from.bind(f.db);f.db.from=table=>table==='billing_configuration'?{select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{mode:'live',stripe_account_id:'acct_fixture'}})}:from(table);
  if(foreign)f.session.metadata.user_id='foreign';
  const result=await runCapRecovery(f.db,f.stripe,{...config,mode:'live'},{apply:true,allowLiveServicing:true,now:T,workerId:worker});
  assert.equal(result.passed,!foreign);assert.equal(f.calls.some(c=>/\.create$/.test(c.method)),false);
  assert.equal(f.calls.filter(c=>c.method==='subscriptions.update').length,foreign?0:1);
 }
});
