import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleBillingEvent } from '../../lib/billing/events.ts';
import { reconcileBilling } from '../../lib/billing/reconciliation.ts';
import { recoverPayment, refreshPaymentStatus } from '../../lib/billing/payment-status.ts';
import { PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';
import { beginCycle, entitlement } from '../../lib/billing/entitlement-core.ts';
import { fixture, config as baseConfig, invoice } from './billing-events-fixtures.mjs';
import { USER, CYCLE, ATTEMPT, T, iso, event } from './billing-fixtures.mjs';
const config = { ...baseConfig, integration: 'managed_payments' };
const clone = v => structuredClone(v);
function setup() {
  const f = fixture(), end = new Date(T); end.setUTCMonth(end.getUTCMonth() + 4);
  const next = new Date(T); next.setUTCMonth(next.getUTCMonth() + 1);
  f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) });
  Object.assign(f.row, { checkout_consent_version: PAYMENT_MANDATE_VERSION, checkout_consented_at: iso(T), stripe_subscription_id: 'sub_fixture', checkout_flow: 'managed', checkout_managed_terms: { cycleId: CYCLE, payments: 4 }, checkout_cancel_at: end.toISOString(), checkout_setup_pending: false });
  f.mandate = { consent_version: PAYMENT_MANDATE_VERSION, consented_at: iso(T), subscription_id: 'sub_fixture', user_id: USER, checkout_attempt: ATTEMPT, cycle_id: CYCLE, payments: 4, cancel_at: end.toISOString(), resolved: true, terminal: false };
  f.price.tax_behavior = 'inclusive'; f.price.product = { id: 'prod_fixture', active: true, livemode: false, tax_code: 'txcd_20060058' };
  Object.assign(f.subscription, { created: T / 1000, billing_cycle_anchor: T / 1000, billing_mode: { type: 'flexible' }, collection_method: 'charge_automatically', currency: 'usd',
    managed_payments: { enabled: true }, cancel_at: end.getTime() / 1000, trial_start: null, trial_end: null, schedule: null, discounts: [],
    metadata: { mandate_version: PAYMENT_MANDATE_VERSION, firstpass_plan: 'firstpass-step1-v1', firstpass_integration: 'managed_payments', user_id: USER, cycle_id: CYCLE, checkout_attempt: ATTEMPT, payments_left: '4' },
    items: { has_more: false, data: [{ price: clone(f.price), quantity: 1, current_period_start: T / 1000, current_period_end: next.getTime() / 1000 }] } });
  const i = invoice(); Object.assign(i, { billing_reason: 'subscription_create', amount_due: 1500, subtotal: 1500, subtotal_excluding_tax: 1250, total_excluding_tax: 1250,
    automatic_tax: { enabled: true, status: 'complete' }, total_taxes: [{ amount: 250, tax_behavior: 'inclusive', type: 'tax_rate_details' }],
    discounts: [], total_discount_amounts: [], total_pretax_credit_amounts: [], starting_balance: 0, pre_payment_credit_notes_amount: 0, post_payment_credit_notes_amount: 0, shipping_cost: null });
  Object.assign(i.lines.data[0], { discounts: [], discount_amounts: [], pretax_credit_amounts: [], taxes: clone(i.total_taxes),
    parent: { type: 'subscription_item_details', subscription_item_details: { proration: false, subscription: 'sub_fixture' } } });
  i.lines.data[0].pricing.unit_amount_decimal = '1500'; f.invoices.set(i.id, i);
  f.intent = { id: 'pi_fixture', latest_charge: 'ch_fixture', customer: 'cus_fixture', currency: 'usd', amount: 1500, amount_received: 1500, status: 'succeeded', livemode: false, managed_payments: { enabled: true }, presentment_details: { presentment_amount: 1425, presentment_currency: 'eur' } };
  f.stripe.paymentIntents.retrieve = async () => clone(f.intent);
  f.stripe.invoicePayments.list = async () => ({ has_more: false, data: [{ invoice: i.id, amount_paid: 1500, currency: 'usd', livemode: false, status: 'paid', payment: { type: 'payment_intent', payment_intent: f.intent.id } }] });
  const from = f.db.from.bind(f.db);
  f.db.from = table => table === 'billing_managed_mandates' ? { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: clone(f.mandate) }) } : from(table);
  const rpc = f.db.rpc;
  f.db.rpc = async (name, args) => {
    if (!['claim_billing_managed_cap','resolve_billing_managed_cap'].includes(name)) return rpc(name,args);
    if (name === 'claim_billing_managed_cap') { f.row.checkout_setup_pending = true; f.mandate.resolved = false; }
    else { f.row.checkout_setup_pending = false; f.row.checkout_expires_at = null; f.mandate.resolved = true; }
    f.row.version++; return { data: clone(f.row) };
  };
  f.session = { id: 'cs_managed', mode: 'subscription', status: 'complete', livemode: false, managed_payments: { enabled: true }, customer: 'cus_fixture', subscription: 'sub_fixture', invoice: i.id,
    client_reference_id: USER, consent: null, metadata: clone(f.subscription.metadata) };
  return f;
}

test('MPpaid delivery before durablecap resolution grantsnothing and stays retryable', async () => {
  for (const proof of [null, false]) {
    const f = setup(); if (proof === null) f.mandate = null; else f.mandate.resolved = false;
    await assert.rejects(handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' })));
    assert.equal(f.row.state.invoices.length, 0); assert.equal(f.events.size, 0);
  }
});

test('MPpaid delivery requires current finitecap, inclusiveprice and MPpaymentproof', async () => {
  const f = setup(); await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }));
  assert.equal(f.row.state.invoices.length, 1); assert.equal(entitlement(f.row.state, T, true).full, true);
  for (const mutate of [g => g.subscription.cancel_at = null, g => g.intent.managed_payments.enabled = false,
    g => g.price.tax_behavior = 'exclusive', g => g.invoices.get('in_fixture').total_excluding_tax = 1499,
    g => g.invoices.get('in_fixture').billing_reason = 'manual',
    g => g.invoices.get('in_fixture').lines.data[0].period.end = g.subscription.cancel_at + 1]) {
    const g = setup(); mutate(g);
    await assert.rejects(handleBillingEvent(g.db, g.stripe, config, event('invoice.paid', { id: 'in_fixture' })));
    assert.equal(g.row.state.invoices.length, 0); assert.equal(g.events.size, 0);
  }
});

test('completed MPCheckout resolves the cap then recovers an earlier paidinvoice delivery', async () => {
  const f = setup(); f.mandate.resolved = false;
  await assert.rejects(handleBillingEvent(f.db,f.stripe,config,event('invoice.paid',{id:'in_fixture'})));
  await handleBillingEvent(f.db,f.stripe,config,event('checkout.session.completed',f.session));
  assert.equal(f.row.state.invoices.length,1); assert.equal(f.mandate.resolved,true);
  await handleBillingEvent(f.db,f.stripe,config,event('invoice.paid',{id:'in_fixture'}));
  assert.equal(f.row.state.invoices.length,1);
});

test('historical MPrefund uses the immutable mandate after a newer checkout changes memberattempt', async () => {
  const f = setup(); await handleBillingEvent(f.db,f.stripe,config,event('invoice.paid',{id:'in_fixture'}));
  f.row.checkout_attempt = 'new-attempt'; f.charge.amount_refunded = 1500;
  f.invoices.get('in_fixture').post_payment_credit_notes_amount = 1500;
  await handleBillingEvent(f.db,f.stripe,config,event('charge.refunded',{id:'ch_fixture'}));
  assert.equal(f.row.state.invoices[0].status,'refunded'); assert.equal(entitlement(f.row.state,T,true).full,false);
});

test('MPpayment recovery stays unavailable until the finitecap is durably verified', async () => {
  const f = setup(); const i = f.invoices.get('in_fixture');
  Object.assign(i, { status: 'open', amount_paid: 0, amount_remaining: 1500, hosted_invoice_url: 'https://invoice.stripe.com/i/managed' });
  f.intent.status = 'requires_action'; f.mandate.resolved = false;
  await refreshPaymentStatus(f.db, f.stripe, config, USER);
  assert.equal(f.row.payment_status.recoverable, false);
  await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
  f.mandate.resolved = true;
  assert.equal(await recoverPayment(f.db, f.stripe, config, USER), i.hosted_invoice_url);
});

test('a removed or extended managed cap stops future collection while retaining earned access', async () => {
  for (const cap of [null, Date.parse('2030-01-01T00:00:00Z') / 1000]) {
    const f = setup();
    await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }));
    const ledger = clone(f.row.state);
    const unpaid = clone(f.invoices.get('in_fixture')); unpaid.id = 'in_pending';
    Object.assign(unpaid, { status: 'open', amount_paid: 0, amount_remaining: 1500 }); f.invoices.set(unpaid.id, unpaid);
    f.subscription.cancel_at = cap;
    f.stripe.subscriptions.cancel = async () => { f.subscription.status = 'canceled'; return clone(f.subscription); };
    await handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.updated', { id: f.subscription.id }, 'evt_uncapped'));
    assert.equal(f.subscription.status, 'canceled');
    assert.equal(f.invoices.get(unpaid.id).status, 'void');
    assert.deepEqual(f.row.state, ledger);
    assert.equal(entitlement(f.row.state, T, true).full, true);
    assert.equal(f.alerts.get('evt_uncapped')?.p_kind, 'managed_cap_violation');
  }
});

test('uncertain managed cap protection leaves the subscription event retryable', async () => {
  const f = setup(); f.subscription.cancel_at = null;
  f.stripe.subscriptions.cancel = async () => { throw new Error('provider unavailable'); };
  await assert.rejects(handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.updated', { id: f.subscription.id }, 'evt_uncertain_cap')));
  assert.equal(f.events.has('evt_uncertain_cap'), false);
  assert.equal(f.alerts.get('evt_uncertain_cap')?.p_kind, 'managed_cap_violation');
});

test('a canceled cap violation retries unpaid cleanup without losing its durable alert', async () => {
  const f = setup(); f.subscription.cancel_at = null;
  Object.assign(f.invoices.get('in_fixture'), { status: 'open', amount_paid: 0, amount_remaining: 1500 });
  f.stripe.subscriptions.cancel = async () => { f.subscription.status = 'canceled'; return clone(f.subscription); };
  f.failCancellation = true;
  const delivery = event('customer.subscription.updated', { id: f.subscription.id }, 'evt_cleanup_cap');
  await assert.rejects(handleBillingEvent(f.db, f.stripe, config, delivery));
  assert.equal(f.subscription.status, 'canceled'); assert.equal(f.events.has(delivery.id), false);
  assert.equal(f.alerts.size, 1);
  f.failCancellation = false;
  await handleBillingEvent(f.db, f.stripe, config, delivery);
  assert.equal(f.invoices.get('in_fixture').status, 'void'); assert.equal(f.events.has(delivery.id), true);
  assert.equal(f.alerts.size, 1);
});

test('alert storage failure cannot leave charges enabled and a signed post-cap snapshot recovers the alert on retry', async () => {
  const f = setup(), priorCap = f.subscription.cancel_at;
  f.subscription.cancel_at = null;
  const delivery = event('customer.subscription.updated', clone(f.subscription), 'evt_alert_retry');
  delivery.data.previous_attributes = { cancel_at: priorCap };
  f.stripe.subscriptions.cancel = async () => { f.subscription.status = 'canceled'; return clone(f.subscription); };
  f.failRpc = name => name === 'record_billing_alert';
  await assert.rejects(handleBillingEvent(f.db, f.stripe, config, delivery));
  assert.equal(f.subscription.status, 'canceled'); assert.equal(f.events.has(delivery.id), false);
  f.failRpc = null;
  await handleBillingEvent(f.db, f.stripe, config, delivery);
  assert.equal(f.alerts.get(delivery.id)?.p_kind, 'managed_cap_violation');
  assert.equal(f.events.has(delivery.id), true);
});

test('an old initial uncapped snapshot does not invent a violation after ordinary cancellation', async () => {
  const f = setup(); const snapshot = clone(f.subscription); snapshot.cancel_at = null;
  f.subscription.status = 'canceled';
  await handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.updated', snapshot, 'evt_initial_snapshot'));
  assert.equal(f.alerts.size, 0);
});

test('reconciliation detects a missing cap read-only and explicitly stops it after a missed event', async () => {
  const f = setup();
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }));
  const ledger = clone(f.row.state);
  f.subscription.cancel_at = null;
  f.stripe.subscriptions.cancel = async () => { f.subscription.status = 'canceled'; return clone(f.subscription); };
  f.stripe.subscriptions.list = () => (async function* () { yield clone(f.subscription); })();
  f.stripe.accounts = { retrieveCurrent: async () => ({ id: config.accountId }) };
  f.stripe.events = { list: () => (async function* () {})() };
  const from = f.db.from.bind(f.db);
  f.db.from = table => table === 'billing_configuration' ? { select() { return this; }, eq() { return this; },
    maybeSingle: async () => ({ data: { mode: 'test', stripe_account_id: config.accountId } }) } : from(table);
  const options = { customer: 'cus_fixture', from: T / 1000 - 60, to: T / 1000 + 1, now: T + 1000 };
  const dry = await reconcileBilling(f.db, f.stripe, config, options);
  assert.equal(dry.passed, false); assert.ok(dry.counts.failed > 0);
  assert.equal(f.subscription.status, 'active'); assert.equal(f.alerts.size, 0);
  const applied = await reconcileBilling(f.db, f.stripe, config, { ...options, apply: true });
  assert.equal(applied.passed, true); assert.equal(f.subscription.status, 'canceled');
  assert.deepEqual(f.row.state, ledger); assert.equal(f.alerts.size, 1);
  await reconcileBilling(f.db, f.stripe, config, { ...options, apply: true });
  assert.equal(f.alerts.size, 1);
});
