import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startManagedCheckout, completeManagedCheckout, verifyManagedSubscription, settleManagedCheckoutForStop, enforceManagedCap } from '../../lib/billing/managed-checkout.ts';
import { fixture, env, config as baseConfig, USER, CYCLE, ATTEMPT, T, iso, subscription } from './billing-fixtures.mjs';
import { beginCycle, applyPayment, entitlement } from '../../lib/billing/entitlement-core.ts';
import Stripe from 'stripe';
import { loadTypeScript } from '../load-typescript.mjs';
import { billingConfig, assertBillingBinding } from '../../lib/billing/stripe.ts';
import { serviceConfigured } from '../../lib/billing/runtime.ts';
import { boundedEventBody, verifiedEvent, handleBillingEvent } from '../../lib/billing/events.ts';
import { PAYMENT_MANDATE_VERSION, supportedPaymentMandate } from '../../lib/billing/terms.ts';
const consent = { version: PAYMENT_MANDATE_VERSION, payments: 4 };
const config = { ...baseConfig, integration: 'managed_payments' };
const clone = value => structuredClone(value);
function setup(mode = 'test') {
  const f = fixture(); f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  f.price.livemode = mode === 'live';
  f.row.checkout_flow='managed'; f.row.checkout_cancel_at=null; f.row.checkout_consent_version=consent.version; f.row.checkout_consented_at=iso(T); f.row.checkout_managed_terms={cycleId:CYCLE,payments:4};
  Object.assign(f.price,{tax_behavior:'inclusive',product:'prod_fixture'});
  f.product={id:'prod_fixture',active:true,livemode:mode === 'live',tax_code:'txcd_20060058'};
  f.stripe.products={retrieve:async()=>clone(f.product)};
  const start = T/1000, end = new Date(T); end.setUTCMonth(end.getUTCMonth()+1);
  f.sub={...subscription(),livemode:mode === 'live',created:start,billing_cycle_anchor:start,billing_mode:{type:'flexible'},collection_method:'charge_automatically',currency:'usd',
    managed_payments:{enabled:true},cancel_at:null,trial_start:null,trial_end:null,schedule:null,discounts:[],
    metadata:{mandate_version:consent.version,firstpass_plan:'firstpass-step1-v1',firstpass_integration:'managed_payments',user_id:USER,cycle_id:CYCLE,checkout_attempt:ATTEMPT,payments_left:'4'},
    items:{has_more:false,data:[{id:'si_fixture',price:clone(f.price),quantity:1,current_period_start:start,current_period_end:Math.floor(end.getTime()/1000)}]}};
  f.session={id:'cs_managed',mode:'subscription',status:'complete',livemode:mode === 'live',managed_payments:{enabled:true},customer:'cus_fixture',subscription:'sub_fixture',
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

const liveConfig = { ...config, mode: 'live', origin: 'https://firstpassmd.com', livePurchasesEnabled: true };
function liveStartFixture() {
  const f = setup('live'); f.row.checkout_managed_terms = null; f.row.checkout_flow = 'setup_schedule';
  const createSession = f.stripe.checkout.sessions.create;
  f.stripe.checkout.sessions.create = async (...args) => ({ ...await createSession(...args), livemode: true });
  const createCustomer = f.stripe.customers.create;
  f.stripe.customers.create = async (...args) => ({ ...await createCustomer(...args), livemode: true });
  return f;
}

// A purchase agreed to under wording that has since been replaced. Both
// earlier versions stay recorded exactly as they were consented to.
const EARLIER = ['firstpass-managed-step1-v1', 'firstpass-managed-step1-v2'];
function legacy(f, version = EARLIER[0]) {
  f.row.checkout_consent_version = version;
  f.session.metadata.mandate_version = version;
  f.sub.metadata.mandate_version = version;
  return f;
}

test('new consent records the one-screen wording and refuses a submission under either earlier version', async () => {
  assert.equal(PAYMENT_MANDATE_VERSION, 'firstpass-managed-step1-v3');
  for (const version of [...EARLIER, 'firstpass-managed-step1-v4', '']) {
    const f = liveStartFixture();
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, { version, payments: 4 }), /consent/);
    assert.equal(f.calls.length, 0);
  }
});

test('every recorded wording stays serviceable and nothing else is recognized', () => {
  for (const version of [...EARLIER, PAYMENT_MANDATE_VERSION]) assert.equal(supportedPaymentMandate(version), true, version);
  for (const version of ['firstpass-managed-step1-v4', 'unknown-consent', '', null, undefined, 3]) assert.equal(supportedPaymentMandate(version), false, String(version));
});

test('fresh consent expires an owned unpaid Checkout opened under earlier wording before creating its replacement', async () => {
  for (const [earlier, pending] of EARLIER.flatMap(version => [[version, false], [version, true]])) {
    const f = legacy(setup('live'), earlier); f.row.checkout_session_pending = pending;
    const createSession = f.stripe.checkout.sessions.create;
    f.stripe.checkout.sessions.create = async (...args) => ({ ...await createSession(...args), livemode: true });
    f.sessions.push({ ...f.session, status: 'open', subscription: null, url: 'https://checkout.stripe.com/c/legacy' });
    const originalAttempt = f.row.checkout_attempt;
    const result = await startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent);
    assert.notEqual(result.url, f.sessions[0].url); assert.equal(f.sessions[0].status, 'expired');
    const expired = f.calls.findIndex(c => c.method === 'checkout.expire');
    const abandoned = f.calls.findIndex(c => c.method === 'db.abandon_billing_managed_checkout');
    const created = f.calls.findIndex(c => c.method === 'checkout.create');
    assert.ok(expired >= 0 && abandoned > expired && created > abandoned);
    assert.notEqual(f.row.checkout_attempt, originalAttempt);
    assert.equal(f.row.checkout_consent_version, PAYMENT_MANDATE_VERSION);
    assert.equal(f.calls[created].args[0].metadata.mandate_version, PAYMENT_MANDATE_VERSION);
  }
});

test('a completed purchase under earlier wording remains protective and keeps its recorded consent after the version upgrade', async () => {
  for (const earlier of EARLIER) {
    const f = legacy(setup('live'), earlier); f.row.checkout_session_pending = true; f.sessions.push(f.session);
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent), /already in progress/);
    assert.ok(f.sub.cancel_at); assert.equal(f.row.checkout_setup_pending, false);
    assert.equal(f.row.checkout_consent_version, earlier);
    assert.equal(f.calls.some(c => ['checkout.create', 'checkout.expire'].includes(c.method)), false);
  }
});

test('v1 expiry replacement refuses altered ownership or unrecognized recorded consent before mutation', async () => {
  for (const bad of ['owner', 'version']) {
    const f = legacy(setup('live')); f.row.checkout_session_pending = true;
    if (bad === 'version') f.row.checkout_consent_version = f.session.metadata.mandate_version = f.sub.metadata.mandate_version = 'unknown-consent';
    f.sessions.push({ ...f.session, status: 'open', customer: bad === 'owner' ? 'cus_other' : f.session.customer });
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
    assert.equal(f.calls.some(c => ['checkout.create', 'checkout.expire', 'db.link_billing_managed_checkout'].includes(c.method)), false);
  }
});

test('explicit live Managed release creates the correct mode and retains consent, DB health and finite mandate', async () => {
  const f = liveStartFixture(); f.row.stripe_customer_id = null;
  const result = await startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent);
  assert.equal(result.url, 'https://checkout.stripe.com/c/fixture');
  const body = f.calls.find(c => c.method === 'checkout.create').args[0];
  assert.equal(body.mode, 'subscription'); assert.deepEqual(body.managed_payments, { enabled: true });
  assert.equal(body.subscription_data.metadata.payments_left, '4');
  assert.equal(body.metadata.mandate_version, consent.version);
  assert.equal(body.success_url, 'https://firstpassmd.com/dashboard?billing=processing');
  assert.equal(body.cancel_url, 'https://firstpassmd.com/full-access', 'stepping back from Stripe returns to the purchase screen');
  assert.ok(f.calls.some(c => c.method === 'db.assert_billing_purchase_health'));
  assert.equal(f.row.state.invoices.length, 0);
});

test('live release rejects wrong-mode customer or Checkout responses without linking them', async () => {
  const customer = liveStartFixture(); customer.row.stripe_customer_id = null;
  customer.stripe.customers.create = async () => ({ id: 'cus_wrong', livemode: false });
  await assert.rejects(startManagedCheckout(customer.db, customer.stripe, liveConfig, USER, T, consent), /mode mismatch/);
  assert.equal(customer.calls.some(c => c.method === 'db.link_billing_provider'), false);
  const session = liveStartFixture();
  session.stripe.checkout.sessions.create = async () => ({ id: 'cs_wrong', livemode: false, url: 'https://checkout.stripe.com/c/wrong' });
  await assert.rejects(startManagedCheckout(session.db, session.stripe, liveConfig, USER, T, consent));
  assert.equal(session.calls.some(c => c.method === 'db.link_billing_managed_checkout'), false);
});

test('live lost-response replay reuses its owned open session and rejects wrong mode before linking', async () => {
  for (const mode of [true, false]) {
    const f = setup('live'); f.row.checkout_session_pending = true;
    f.sessions.push({ ...f.session, status: 'open', livemode: mode, url: 'https://checkout.stripe.com/c/recovered' });
    if (mode) assert.deepEqual(await startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent), { url: f.sessions[0].url });
    else await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
    assert.equal(f.calls.some(c => c.method === 'checkout.create'), false);
    assert.equal(f.calls.some(c => c.method === 'db.link_billing_managed_checkout'), mode);
  }
});

test('reused live sessions retain the exact durable payment mandate before the student can pay', async () => {
  for (const metadata of [{ payments_left: '5' }, { mandate_version: 'old' }, { firstpass_plan: 'other' }, { firstpass_integration: 'standard' }]) {
    const f = setup('live'); f.row.checkout_session_pending = true;
    f.sessions.push({ ...f.session, metadata: { ...f.session.metadata, ...metadata }, status: 'open', url: 'https://checkout.stripe.com/c/recovered' });
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
    assert.equal(f.calls.some(c => ['checkout.create', 'checkout.expire', 'db.link_billing_managed_checkout'].includes(c.method)), false);
  }
  const f = setup('live'); f.row.checkout_session_pending = true; f.row.checkout_consented_at = null;
  f.sessions.push({ ...f.session, status: 'open', url: 'https://checkout.stripe.com/c/recovered' });
  await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
  assert.equal(f.calls.some(c => c.method === 'db.link_billing_managed_checkout'), false);
});

test('completed live attempts are capped during pending or expired replay without creating another Checkout', async () => {
  for (const expired of [false, true]) {
    const f = setup('live'); f.row.checkout_session_pending = true;
    if (expired) f.row.checkout_expires_at = iso(T - 1000);
    f.sessions.push(f.session);
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent), /already in progress/);
    assert.ok(f.sub.cancel_at); assert.equal(f.row.checkout_setup_pending, false);
    assert.equal(f.calls.some(c => ['checkout.create', 'checkout.expire'].includes(c.method)), false);
    assert.equal(f.row.state.invoices.length, 0);
  }
});

test('expired-attempt recovery validates live ownership before expiring or replacing a session', async () => {
  for (const patch of [{ livemode: false }, { customer: 'cus_other' }, { metadata: { checkout_attempt: ATTEMPT, user_id: 'other', cycle_id: CYCLE } }]) {
    const f = setup('live'); f.row.checkout_expires_at = iso(T - 1000);
    f.sessions.push({ ...f.session, status: 'open', ...patch });
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
    assert.equal(f.calls.some(c => ['checkout.expire', 'db.abandon_billing_managed_checkout', 'checkout.create'].includes(c.method)), false);
  }
  const f = liveStartFixture(); f.row.checkout_flow = 'managed'; f.row.checkout_managed_terms = { cycleId: CYCLE, payments: 4 }; f.row.checkout_expires_at = iso(T - 1000);
  f.sessions.push({ ...f.session, status: 'open' });
  await startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent);
  assert.equal(f.sessions[0].status, 'expired');
  const abandoned = f.calls.findIndex(c => c.method === 'db.abandon_billing_managed_checkout');
  assert.ok(abandoned > f.calls.findIndex(c => c.method === 'checkout.expire'));
  assert.ok(f.calls.findIndex(c => c.method === 'checkout.create') > abandoned);
});

test('signed live v1 completion and replay service owned purchases even with archived catalog and offers off', async () => {
  for (const archived of ['neither', 'price', 'product', 'both']) {
  const f = legacy(setup('live')); f.row.payment_status_version = 0;
  f.price.active = !['price', 'both'].includes(archived);
  f.product.active = !['product', 'both'].includes(archived);
  const rpc = f.db.rpc.bind(f.db);
  f.db.rpc = async (name, args) => {
    if (name !== 'commit_billing_payment_status') return rpc(name, args);
    f.row.payment_status = args.p_status; f.row.payment_status_version++;
    return { data: { applied: true, row: clone(f.row) } };
  };
  const from = f.db.from.bind(f.db);
  f.db.from = table => table === 'billing_configuration' ? {
    select() { return this; }, eq() { return this; },
    maybeSingle: async () => ({ data: { mode: 'live', stripe_account_id: 'acct_fixture' } }),
  } : from(table);
  const settings = { ...env, BILLING_PROVIDER_MODE: 'live', BILLING_INTEGRATION: 'managed_payments',
    BILLING_LIVE: '0', BILLING_LIVE_PURCHASES: '0', STRIPE_SECRET_KEY: 'rk_live_fixture',
    BILLING_ORIGIN: liveConfig.origin, NODE_ENV: 'production', VERCEL_ENV: 'production' };
  const signer = new Stripe('sk_test_fixture'); f.stripe.webhooks = signer.webhooks;
  let serviceReads = 0;
  const { POST } = loadTypeScript(new URL('../../app/billing/events/route.ts', import.meta.url), {
    '@/lib/exam/db': { serviceClient: () => { serviceReads++; return f.db; } },
    '@/lib/billing/runtime': { serviceConfigured: () => serviceConfigured(settings) },
    '@/lib/billing/stripe': { billingConfig: url => billingConfig(url, settings), billingStripe: () => f.stripe, assertBillingBinding },
    '@/lib/billing/events': { boundedEventBody, verifiedEvent, handleBillingEvent },
  });
  const raw = JSON.stringify({ id: 'evt_live_completed', object: 'event', type: 'checkout.session.completed', livemode: true, data: { object: f.session } });
  const signature = signer.webhooks.generateTestHeaderString({ payload: raw, secret: settings.STRIPE_WEBHOOK_SECRET });
  const request = (body = raw) => new Request(`${liveConfig.origin}/billing/events`, { method: 'POST', body, headers: { 'stripe-signature': signature } });
  assert.equal((await POST(request(raw + ' '))).status, 400); assert.equal(serviceReads, 0);
  assert.equal((await POST(request())).status, 200);
  assert.equal(f.row.checkout_setup_pending, false); assert.ok(f.sub.cancel_at);
  assert.equal(f.row.state.invoices.length, 0, 'Checkout alone must not grant paid access');
  const updates = f.calls.filter(c => c.method === 'subscriptions.update').length;
  assert.equal((await POST(request())).status, 200);
  assert.equal(f.calls.filter(c => c.method === 'subscriptions.update').length, updates);
  assert.equal(f.events.has('evt_live_completed'), true);
  assert.equal(f.calls.some(c => ['checkout.create', 'customers.create'].includes(c.method)), false);
  }
});

test('archived catalog still refuses new live purchases before creating a customer or Checkout', async () => {
  for (const target of ['price', 'product']) {
    const f = liveStartFixture(); f[target].active = false;
    await assert.rejects(startManagedCheckout(f.db, f.stripe, liveConfig, USER, T, consent));
    assert.equal(f.calls.some(c => ['checkout.create', 'customers.create'].includes(c.method)), false);
  }
});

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
