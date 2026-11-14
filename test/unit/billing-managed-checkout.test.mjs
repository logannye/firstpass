import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startManagedCheckout, completeManagedCheckout, verifyManagedSubscription, settleManagedCheckoutForStop, enforceManagedCap } from '../../lib/billing/managed-checkout.ts';
import { fixture, env, config as baseConfig, USER, CYCLE, ATTEMPT, T, iso, subscription } from './billing-fixtures.mjs';
import { beginCycle, applyPayment, entitlement } from '../../lib/billing/entitlement-core.ts';
const consent = { version: 'firstpass-managed-step1-v1', payments: 4 };
const config = { ...baseConfig, integration: 'managed_payments' };
const clone = value => structuredClone(value);
function setup() {
  const f = fixture(); f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  f.row.checkout_flow='managed'; f.row.checkout_cancel_at=null; f.row.checkout_consent_version=consent.version; f.row.checkout_consented_at=iso(T); f.row.checkout_managed_terms={cycleId:CYCLE,payments:4};
  Object.assign(f.price,{tax_behavior:'inclusive',product:'prod_fixture'});
  f.stripe.products={retrieve:async()=>({id:'prod_fixture',active:true,livemode:false,tax_code:'txcd_20060058'})};
  const start = T/1000, end = new Date(T); end.setUTCMonth(end.getUTCMonth()+1);
  f.sub={...subscription(),created:start,billing_cycle_anchor:start,billing_mode:{type:'flexible'},collection_method:'charge_automatically',currency:'usd',
    managed_payments:{enabled:true},cancel_at:null,trial_start:null,trial_end:null,schedule:null,discounts:[],
    metadata:{mandate_version:consent.version,firstpass_plan:'firstpass-step1-v1',firstpass_integration:'managed_payments',user_id:USER,cycle_id:CYCLE,checkout_attempt:ATTEMPT,payments_left:'4'},
    items:{has_more:false,data:[{id:'si_fixture',price:clone(f.price),quantity:1,current_period_start:start,current_period_end:Math.floor(end.getTime()/1000)}]}};
  f.session={id:'cs_managed',mode:'subscription',status:'complete',livemode:false,managed_payments:{enabled:true},customer:'cus_fixture',subscription:'sub_fixture',
    client_reference_id:USER,consent:{terms_of_service:'accepted'},metadata:clone(f.sub.metadata)};
  f.stripe.subscriptions.retrieve=async()=>clone(f.sub);
  f.stripe.subscriptions.update=async(id,args)=>{f.calls.push({method:'subscriptions.update',args:[id,clone(args)]}); if(f.failCap)throw Error('cap unavailable'); Object.assign(f.sub,args); return clone(f.sub);};
  f.stripe.subscriptions.cancel=async(id,args)=>{f.calls.push({method:'subscriptions.cancel',args:[id,args]});if(f.failCancel)throw Error('cancel unavailable');f.sub.status='canceled';return clone(f.sub);};
  const rpc=f.db.rpc.bind(f.db);
  f.db.rpc=async(name,args)=>{
    if(!['prepare_billing_managed_checkout','link_billing_managed_checkout','claim_billing_managed_cap','resolve_billing_managed_cap'].includes(name))return rpc(name,args);
    f.calls.push({method:`db.${name}`,args:clone(args)});
    if(f.failRpc?.(name,args))return{error:Error('write failed')};
    if(args.p_attempt!==f.row.checkout_attempt||f.row.deleting)return{error:Error('identity changed')};
    if(name==='prepare_billing_managed_checkout'){f.row.checkout_flow='managed';f.row.checkout_session_pending=true;f.row.checkout_managed_terms={cycleId:args.p_cycle_id,payments:args.p_payments};f.row.checkout_consent_version=args.p_consent_version;f.row.checkout_consented_at=iso(T);}
    if(name==='link_billing_managed_checkout'){f.row.checkout_session_pending=false;f.row.checkout_session_id=args.p_session_id;}
    if(name==='claim_billing_managed_cap'){
      Object.assign(f.row,{checkout_setup_pending:true,checkout_setup_started_at:iso(T),checkout_cycle_id:args.p_cycle_id,checkout_payment_count:args.p_payments,checkout_cancel_at:args.p_cancel_at,stripe_subscription_id:args.p_subscription_id});
    }
    if(name==='resolve_billing_managed_cap'){
      if(args.p_subscription_id!==f.row.stripe_subscription_id||args.p_cancel_at!==f.row.checkout_cancel_at)return{error:Error('cap mismatch')};
      f.row.checkout_setup_pending=false;f.row.checkout_expires_at=null;
    }
    f.row.version++;return{data:clone(f.row)};
  };
  return f;
}

test('Managed Checkout uses hosted subscription mode with immutable terms and no direct payment-method updates',async()=>{
  const f=setup();f.row.checkout_managed_terms=null;f.row.checkout_flow='setup_schedule';
  await startManagedCheckout(f.db,f.stripe,config,USER,T,consent);
  const body=f.calls.find(c=>c.method==='checkout.create').args[0];
  assert.equal(body.mode,'subscription');assert.deepEqual(body.managed_payments,{enabled:true});
  assert.equal(body.subscription_data.metadata.payments_left,'4');assert.equal(body.custom_text,undefined);assert.equal(body.consent_collection,undefined);assert.equal(body.automatic_tax,undefined);assert.equal(body.payment_method_types,undefined);
  assert.equal(f.calls.some(c=>c.method==='customers.update'),false);
});

test('a health outage after preparation refuses the provider POST; the successful check is bound to the exact attempt',async()=>{
  const f=setup();f.row.checkout_managed_terms=null;f.row.checkout_flow='setup_schedule';
  f.failRpc=name=>name==='assert_billing_purchase_health';
  await assert.rejects(startManagedCheckout(f.db,f.stripe,config,USER,T,consent));
  assert.equal(f.calls.some(c=>c.method==='db.prepare_billing_managed_checkout'),true);
  assert.equal(f.calls.some(c=>c.method==='checkout.create'),false);
  const g=setup();g.row.checkout_managed_terms=null;g.row.checkout_flow='setup_schedule';
  await startManagedCheckout(g.db,g.stripe,config,USER,T,consent);
  const check=g.calls.findIndex(c=>c.method==='db.assert_billing_purchase_health');
  assert.deepEqual(g.calls[check].args,{p_attempt:g.row.checkout_attempt,p_user_id:USER});
  assert.equal(g.calls[check+1].method,'checkout.create');
});

test('completion verifies an exact finite bound before resolving the durable pending cap',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);
  const update=f.calls.find(c=>c.method==='subscriptions.update');
  assert.equal(update.args[1].proration_behavior,'none');assert.equal(f.sub.cancel_at,Date.parse(f.row.checkout_cancel_at)/1000);
  assert.equal(f.row.checkout_setup_pending,false);assert.equal(f.row.state.invoices.length,0);
  assert.equal(verifyManagedSubscription(f.sub,config,f.row).payments,4);
});

test('an already-paid first invoice does not reduce the original four-period mandate to three',async()=>{
  const f=setup();f.row.state=applyPayment(f.row.state,{id:'in_first',cycleId:CYCLE,paidAt:iso(T),periodStart:iso(T),periodEnd:iso(T+86400000)});
  await completeManagedCheckout(f.db,f.stripe,config,f.session,T);assert.equal(f.row.checkout_payment_count,4);
});

test('a lost cap-update response is reconciled from the current subscription without cancellation',async()=>{
  const f=setup();const update=f.stripe.subscriptions.update;f.stripe.subscriptions.update=async(...args)=>{await update(...args);throw Error('response lost');};
  await completeManagedCheckout(f.db,f.stripe,config,f.session,T);
  assert.equal(f.row.checkout_setup_pending,false);assert.equal(f.calls.some(c=>c.method==='subscriptions.cancel'),false);
});

test('failed cap update cancels the known owned subscription; uncertain cancellation retains the barrier',async()=>{
  for(const uncertain of [false,true]){
    const f=setup();f.failCap=true;f.failCancel=uncertain;
    await assert.rejects(completeManagedCheckout(f.db,f.stripe,config,f.session,T));
    assert.equal(f.calls.some(c=>c.method==='subscriptions.cancel'),true);
    assert.equal(f.row.checkout_setup_pending,uncertain);
    assert.equal(f.row.state.invoices.length,0);
  }
});

test('foreign ownership, missing Managed Payments, unexpected tax, or live purchases fail closed',async()=>{
  for(const mutate of [f=>f.sub.customer='cus_other',f=>f.sub.managed_payments.enabled=false,f=>f.sub.items.data[0].price.tax_behavior='exclusive']){
    const f=setup();mutate(f);await assert.rejects(completeManagedCheckout(f.db,f.stripe,config,f.session,T));assert.equal(f.row.state.invoices.length,0);
  }
  const f=setup();await assert.rejects(startManagedCheckout(f.db,f.stripe,{...config,mode:'live'},USER,T,consent));assert.equal(f.calls.length,0);
});


test('delayed completion after the original term cancels instead of extending the charge window',async()=>{
  const f=setup();const future=T+170*86400000;
  f.sub.items.data[0].current_period_start=Math.floor((future-10*86400000)/1000);
  f.sub.items.data[0].current_period_end=Math.floor((future+20*86400000)/1000);
  await completeManagedCheckout(f.db,f.stripe,config,f.session,future);
  assert.equal(f.sub.status,'canceled');assert.equal(f.calls.some(c=>c.method==='subscriptions.update'),false);
  assert.equal(f.row.checkout_setup_pending,false);
});

test('a changed renewal anchor cannot turn a delayed replay into another four months',async()=>{
  const f=setup();f.sub.billing_cycle_anchor+=86400;
  await assert.rejects(completeManagedCheckout(f.db,f.stripe,config,f.session,T));
  assert.equal(f.calls.some(c=>c.method==='subscriptions.update'),false);
});


test('unknown chargeable Checkout creation prevents stop from reporting success',async()=>{
  const f=setup();f.row.billing_stopping=true;f.row.checkout_session_pending=true;
  await assert.rejects(settleManagedCheckoutForStop(f.db,f.stripe,config,f.row,T));
  assert.equal(f.row.checkout_session_pending,true);
});

test('stop settles and cancels a completed Managed Checkout before releasing its pending marker',async()=>{
  const f=setup();f.row.billing_stopping=true;f.row.checkout_session_pending=true;f.sessions.push(f.session);
  const row=await settleManagedCheckoutForStop(f.db,f.stripe,config,f.row,T);
  assert.equal(f.sub.status,'canceled');assert.equal(row.checkout_session_pending,false);assert.equal(row.checkout_setup_pending,false);
  assert.equal(f.calls.some(c=>c.method==='subscriptions.update'),false);
});


test('a lost Checkout response recovers the existing open hosted page without another create',async()=>{
  const f=setup();f.row.checkout_session_pending=true;
  f.sessions.push({...f.session,status:'open',url:'https://checkout.stripe.com/c/recovered'});
  assert.deepEqual(await startManagedCheckout(f.db,f.stripe,config,USER,T,consent),{url:'https://checkout.stripe.com/c/recovered'});
  assert.equal(f.row.checkout_session_pending,false);assert.equal(f.calls.some(c=>c.method==='checkout.create'),false);
});

test('remaining-payment cap uses original calendar anchor across a short month',async()=>{
  const f=setup();const start=Date.parse('2027-01-31T12:00:00Z')/1000;
  f.row.checkout_managed_terms.payments=3;f.session.metadata.payments_left='3';f.sub.metadata.payments_left='3';
  Object.assign(f.sub,{created:start,billing_cycle_anchor:start});
  Object.assign(f.sub.items.data[0],{current_period_start:start,current_period_end:Date.parse('2027-02-28T12:00:00Z')/1000});
  await completeManagedCheckout(f.db,f.stripe,config,f.session,start*1000);
  assert.equal(f.sub.cancel_at,Date.parse('2027-04-30T12:00:00Z')/1000);
  assert.equal(f.row.checkout_payment_count,3);
});


test('deletion settles a linked completed Managed Checkout before marking the account deleted',async()=>{
  const f=setup();f.row.checkout_expires_at=iso(T-1000);f.row.checkout_session_pending=false;f.row.checkout_session_id=f.session.id;f.sessions.push(f.session);
  await prepareBillingDeletion(f.db,USER,env.BILLING_ORIGIN,{...env,BILLING_INTEGRATION:'managed_payments'},f.stripe);
  assert.equal(f.sub.status,'canceled');assert.equal(f.row.deleting,true);
  const canceled=f.calls.findIndex(c=>c.method==='subscriptions.cancel'),deleted=f.calls.findIndex(c=>c.method==='db.mark_billing_deleting');
  assert.ok(canceled>=0&&deleted>canceled);
});

test('deletion refuses an uncertain Managed Checkout create even after local expiration',async()=>{
  const f=setup();f.row.checkout_expires_at=iso(T-1000);f.row.checkout_session_pending=true;
  await assert.rejects(prepareBillingDeletion(f.db,USER,env.BILLING_ORIGIN,{...env,BILLING_INTEGRATION:'managed_payments'},f.stripe));
  assert.equal(f.row.deleting,false);assert.equal(f.row.billing_stopping,true);
});


test('Managed Checkout requires explicit versioned consent with the current remaining payment count',async()=>{
  for(const consent of [undefined,{version:'old',payments:4},{version:'firstpass-managed-step1-v1',payments:3}]){
    const f=setup();f.row.checkout_managed_terms=null;f.row.checkout_flow='setup_schedule';
    await assert.rejects(startManagedCheckout(f.db,f.stripe,config,USER,T,consent));
    assert.equal(f.calls.some(c=>!c.method.startsWith('db.')),false);
    assert.equal(f.calls.some(c=>c.method==='db.prepare_billing_managed_checkout'),false);
  }
});


test('Managed completion uses persisted first-party consent rather than Stripe session customization',async()=>{
  const f=setup();f.session.consent=null;
  await completeManagedCheckout(f.db,f.stripe,config,f.session,T);
  assert.equal(f.row.checkout_setup_pending,false);
  for(const mutate of [g=>g.row.checkout_consent_version=null,g=>g.row.checkout_consented_at=null,g=>g.session.metadata.mandate_version='another-version']){
    const g=setup();mutate(g);
    await assert.rejects(completeManagedCheckout(g.db,g.stripe,config,g.session,T));
    assert.equal(g.calls.some(c=>c.method==='subscriptions.update'),false);
  }
});


function installMandate(f) {
  const from=f.db.from.bind(f.db);
  const proof={subscription_id:f.sub.id,user_id:USER,checkout_attempt:ATTEMPT,cycle_id:CYCLE,payments:4,cancel_at:f.row.checkout_cancel_at,
    consent_version:consent.version,consented_at:iso(T),resolved:true};
  f.db.from=table=>table==='billing_managed_mandates'?{select(){return this;},eq(){return this;},maybeSingle:async()=>({data:clone(proof)})}:from(table);
  return proof;
}

test('a removed or extended resolved cap cancels the exact subscription without erasing access',async()=>{
  for(const extended of [false,true]){
    const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);
    const before=clone(f.row.state);f.sub.cancel_at=extended?f.sub.cancel_at+86400:null;
    const result=await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id);
    assert.equal(result.canceledForCapViolation,true);assert.equal(result.subscription.status,'canceled');
    assert.deepEqual(f.row.state,before);
  }
});

test('an earlier customer cancellation is preserved without extending its date',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);
  f.sub.cancel_at=f.sub.items.data[0].current_period_end;
  const updates=f.calls.filter(c=>c.method==='subscriptions.update').length;
  const result=await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id);
  assert.equal(result.canceledForCapViolation,false);verifyManagedSubscription(result.subscription,config,f.row);
  await completeManagedCheckout(f.db,f.stripe,config,f.session,T);
  assert.equal(f.calls.filter(c=>c.method==='subscriptions.update').length,updates);
});

test('cap-removal defense keeps uncertain cancellation retryable and confirms a lost response',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);f.sub.cancel_at=null;f.failCancel=true;
  await assert.rejects(enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id));
  f.failCancel=false;const cancel=f.stripe.subscriptions.cancel;
  f.stripe.subscriptions.cancel=async(...args)=>{await cancel(...args);throw Error('response lost');};
  assert.equal((await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id)).subscription.status,'canceled');
});

test('cap-removal defense never mutates an unclaimed or foreign purchase',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);const proof=installMandate(f);f.sub.cancel_at=null;
  proof.resolved=false;assert.equal((await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id)).canceledForCapViolation,false);
  proof.resolved=true;proof.user_id='foreign';await assert.rejects(enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id));
  assert.equal(f.calls.some(c=>c.method==='subscriptions.cancel'),false);
});

test('cap violation attempts its alert first but an alert outage cannot prevent the financial stop',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);f.sub.cancel_at=null;
  const before=clone(f.row.state);
  await assert.rejects(enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id,async()=>{throw Error('alert unavailable');}),/alert unavailable/);
  assert.equal(f.sub.status,'canceled');assert.deepEqual(f.row.state,before);
  const g=setup();await completeManagedCheckout(g.db,g.stripe,config,g.session,T);installMandate(g);g.sub.cancel_at=null;
  await enforceManagedCap(g.db,g.stripe,config,g.row,g.sub.id,async()=>{
    assert.equal(g.calls.some(c=>c.method==='subscriptions.cancel'),false);
    g.calls.push({method:'alert'});
  });
  assert.ok(g.calls.findIndex(c=>c.method==='alert')<g.calls.findIndex(c=>c.method==='subscriptions.cancel'));
});

test('a provider period beyond the original cap is canceled despite an unchanged cancellation field',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);
  f.sub.items.data[0].current_period_end=f.sub.cancel_at+86400;
  assert.equal((await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id)).canceledForCapViolation,true);
});

test('Stripe cancellation approval requirements remain retryable and preserve paid access through approval',async()=>{
  const f=setup();await completeManagedCheckout(f.db,f.stripe,config,f.session,T);installMandate(f);
  f.row.state=applyPayment(f.row.state,{id:'in_paid',cycleId:CYCLE,paidAt:iso(T),periodStart:iso(T),periodEnd:iso(T+86400000)});
  const before=clone(f.row.state);f.sub.cancel_at=null;
  let attempts=0;
  f.stripe.subscriptions.cancel=async()=>{attempts++;throw Object.assign(Error('There is already an approval request waiting to be reviewed by an administrator for this action.'),{type:'StripeInvalidRequestError',code:'approval_required',statusCode:400});};
  for(let retry=0;retry<2;retry++){
    await assert.rejects(enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id),/cancellation is unresolved/);
    assert.equal(f.sub.status,'active');assert.deepEqual(f.row.state,before);assert.equal(entitlement(f.row.state,T,true).full,true);
  }
  assert.equal(attempts,2);
  // Stripe executes an approved action asynchronously. A later replay accepts
  // that terminal provider state without another cancellation or access edit.
  f.sub.status='canceled';
  assert.equal((await enforceManagedCap(f.db,f.stripe,config,f.row,f.sub.id)).subscription.status,'canceled');
  assert.equal(attempts,2);assert.deepEqual(f.row.state,before);assert.equal(entitlement(f.row.state,T,true).full,true);
});
