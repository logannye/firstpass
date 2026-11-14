import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { boundedEventBody, verifiedEvent, handleBillingEvent, MAX_EVENT_BYTES } from '../../lib/billing/events.ts';
import { beginCycle, applyGrant, entitlement } from '../../lib/billing/entitlement-core.ts';
import { T, USER, CYCLE, iso, event } from './billing-fixtures.mjs';
import { fixture, config, invoice } from './billing-events-fixtures.mjs';
const withInvoice = () => { const f = fixture(); f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) }); f.invoices.set('in_fixture', invoice()); return f; };

test('the official Stripe verifier accepts exact signed raw bytes and rejects tampering, age, missing signatures, and live events', () => {
  const stripe = new Stripe('sk_test_fixture');
  const raw = JSON.stringify(event('invoice.paid', { id: 'in_fixture' }));
  const signature = stripe.webhooks.generateTestHeaderString({ payload: raw, secret: config.webhookSecret });
  assert.equal(verifiedEvent(stripe, config, raw, signature).id, 'evt_invoice.paid');
  assert.throws(() => verifiedEvent(stripe, config, raw + ' ', signature));
  assert.throws(() => verifiedEvent(stripe, config, raw, null));
  const expired = stripe.webhooks.generateTestHeaderString({ payload: raw, secret: config.webhookSecret, timestamp: 1 });
  assert.throws(() => verifiedEvent(stripe, config, raw, expired));
  const live = JSON.stringify({ ...event('invoice.paid', {}), livemode: true });
  const signedLive = stripe.webhooks.generateTestHeaderString({ payload: live, secret: config.webhookSecret });
  assert.throws(() => verifiedEvent(stripe, config, live, signedLive));
  assert.equal(verifiedEvent(stripe, { ...config, mode: 'live' }, live, signedLive).livemode, true);
  assert.throws(() => verifiedEvent(stripe, { ...config, mode: 'live' }, raw, signature));
});

test('cancellation cleans the current owned unpaid invoice before consuming the event', async () => {
  const f = withInvoice(); const i = f.invoices.get('in_fixture'); i.status = 'open';
  f.subscription.status = 'canceled';
  const e = event('customer.subscription.deleted', f.subscription);
  await handleBillingEvent(f.db, f.stripe, config, e);
  assert.equal(i.status, 'void'); assert.equal(f.row.payment_status.state, 'canceled');
  assert.equal(f.events.has(e.id), true); assert.equal(f.row.state.invoices.length, 0);
});

test('an out-of-order cancellation snapshot cannot cancel an active current subscription', async () => {
  const f = withInvoice(); const i = f.invoices.get('in_fixture'); i.status = 'open';
  await handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.deleted', { ...f.subscription, status: 'canceled' }));
  assert.equal(i.status, 'open'); assert.ok(!f.calls.some(c => c.method === 'invoices.void'));
});

test('event body limits apply to both content-length and actual streamed bytes', async () => {
  assert.equal(await boundedEventBody(new Request('http://localhost', { method: 'POST', body: '{"exact":true}' })), '{"exact":true}');
  await assert.rejects(boundedEventBody(new Request('http://localhost', { method: 'POST', headers: { 'content-length': String(MAX_EVENT_BYTES + 1) }, body: '{}' })));
  await assert.rejects(boundedEventBody(new Request('http://localhost', { method: 'POST', body: 'a'.repeat(MAX_EVENT_BYTES + 1) })));
});

test('verified paid invoice completes access and status before consuming its event; duplicate delivery does not re-read Stripe', async () => {
  const f = withInvoice(); const e = event('invoice.paid', { id: 'in_fixture' });
  await handleBillingEvent(f.db, f.stripe, config, e);
  assert.equal(f.row.state.invoices[0].status, 'paid');
  assert.equal(entitlement(f.row.state, T, true).full, true);
  assert.equal(f.events.has(e.id), true);
  f.calls.length = 0;
  await handleBillingEvent(f.db, f.stripe, config, e);
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0].method, 'db.select.billing_events');
});

test('wrong price, amount, currency or customer never records an invoice or consumes its event', async () => {
  for (const mutate of [i => i.lines.data[0].pricing.price_details.price = 'price_other', i => i.amount_paid = 1400, i => i.currency = 'eur', i => i.customer = 'cus_other', i => i.lines.has_more = true]) {
    const f = withInvoice(); mutate(f.invoices.get('in_fixture'));
    await assert.rejects(handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' })));
    assert.equal(f.row.state.invoices.length, 0); assert.equal(f.events.size, 0);
  }
});

test('refund-before-paid and paid-refund-paid remain terminal and preserve independent assistance grants', async () => {
  for (const paidFirst of [false, true]) {
    const f = withInvoice();
    f.row.state = applyGrant(f.row.state, { id: 'grant_assistance', source: 'assistance', from: T });
    if (paidFirst) await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }, 'evt_first_paid'));
    f.charge.amount_refunded = 1500;
    await handleBillingEvent(f.db, f.stripe, config, event('charge.refunded', { id: 'ch_fixture' }));
    f.charge.amount_refunded = 0; // Even a stale provider read cannot resurrect the tombstone.
    await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }, 'evt_late_paid'));
    assert.equal(f.row.state.invoices[0].status, 'refunded');
    assert.equal(f.row.state.grants.length, 1);
    assert.equal(entitlement(f.row.state, T, true).paymentsLeft, 4);
    assert.equal(entitlement(f.row.state, T, true).full, true);
  }
});

test('a delayed paid event reads the current full refund and cannot briefly restore access', async () => {
  const f = withInvoice(); f.charge.amount_refunded = 1500;
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }));
  assert.equal(f.row.state.invoices[0].status, 'refunded');
  assert.equal(entitlement(f.row.state, T, true).full, false);
});

test('partial refunds preserve the paid invoice; dispute permanently invalidates it', async () => {
  const f = withInvoice();
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: 'in_fixture' }));
  f.charge.amount_refunded = 500;
  await handleBillingEvent(f.db, f.stripe, config, event('charge.refunded', { id: 'ch_fixture' }));
  assert.equal(f.row.state.invoices[0].status, 'paid');
  await handleBillingEvent(f.db, f.stripe, config, event('charge.dispute.created', { charge: 'ch_fixture' }));
  assert.equal(f.row.state.invoices[0].status, 'disputed');
  assert.equal(entitlement(f.row.state, T, true).full, false);
});

test('fourth paid invoice buys 730 days from that invoice, and subscription deletion preserves it', async () => {
  const f = withInvoice();
  for (let n = 1; n <= 4; n++) {
    const i = invoice(`in_${n}`); i.status_transitions.paid_at += n;
    f.invoices.set(i.id, i);
    await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: i.id }, `evt_paid_${n}`));
  }
  const access = entitlement(f.row.state, T + 5000, true);
  assert.equal(access.paymentsLeft, 0);
  assert.equal(access.until, iso(T + 4000 + 730 * 86400000));
  f.subscription.status = 'canceled';
  await handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.deleted', f.subscription));
  assert.deepEqual(entitlement(f.row.state, T + 5000, true), access);
});

test('failure and required-authentication events persist current recovery status without granting access', async () => {
  for (const [type, status, expected] of [['invoice.payment_failed', 'requires_payment_method', 'failed'], ['invoice.payment_action_required', 'requires_action', 'action_required']]) {
    const f = withInvoice(); const i = f.invoices.get('in_fixture');
    Object.assign(i, { status: 'open', amount_paid: 0, amount_remaining: 1500 }); f.intentStatus = status;
    await handleBillingEvent(f.db, f.stripe, config, event(type, { id: i.id }));
    assert.equal(f.row.payment_status.state, expected); assert.equal(f.row.payment_status.invoiceId, i.id);
    assert.equal(f.row.state.invoices.length, 0); assert.equal(entitlement(f.row.state, T, true).full, false);
    assert.equal(f.events.has(`evt_${type}`), true);
  }
});

test('old resolved failure delivery cannot overwrite a newer paid invoice and CAS conflicts reread Stripe', async () => {
  const f = withInvoice(); const old = f.invoices.get('in_fixture'); old.status = 'open'; f.intentStatus = 'requires_payment_method';
  const newer = { ...invoice('in_newer'), created: old.created + 10 };
  f.statusConflict = () => { old.status = 'void'; f.invoices.set(newer.id, newer); };
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.payment_failed', { id: old.id }));
  assert.equal(f.row.payment_status.state, null); assert.equal(f.row.payment_status.invoiceId, newer.id);
  assert.ok(f.calls.filter(c => c.method === 'invoices.list').length >= 2);
});

test('status persistence failure leaves paid delivery retryable after idempotent access commit', async () => {
  const f = withInvoice(); f.failRpc = name => name === 'commit_billing_payment_status';
  const e = event('invoice.paid', { id: 'in_fixture' });
  await assert.rejects(handleBillingEvent(f.db, f.stripe, config, e));
  assert.equal(f.events.size, 0); assert.equal(f.row.state.invoices.length, 1);
  f.failRpc = null; await handleBillingEvent(f.db, f.stripe, config, e);
  assert.equal(f.row.state.invoices.length, 1); assert.equal(f.events.size, 1);
});

test('unrelated customer invoices are acknowledged without poisoning access or recovery status', async () => {
  const f = withInvoice(); const i = f.invoices.get('in_fixture'); i.customer = 'cus_unrelated';
  i.parent = null;
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.paid', { id: i.id }));
  assert.equal(f.row.state.invoices.length, 0); assert.equal(f.row.payment_status, null);
});

test('finalization failures and early fraud warnings produce durable alerts without changing access', async () => {
  const f = withInvoice(); const i = f.invoices.get('in_fixture');
  i.status = 'draft'; i.last_finalization_error = { code: 'tax_location_invalid' };
  await handleBillingEvent(f.db, f.stripe, config, event('invoice.finalization_failed', { id: i.id }));
  assert.equal(f.row.payment_status.state, 'failed'); assert.equal(f.alerts.size, 1);
  await handleBillingEvent(f.db, f.stripe, config, event('radar.early_fraud_warning.created', { id: 'issfr_fixture', charge: 'ch_fixture' }));
  assert.equal(f.alerts.size, 2); assert.equal(f.row.state.invoices.length, 0);
});

test('failed atomic ledger commit leaves the event retryable and all access unchanged', async () => {
  const f = withInvoice(); f.failRpc = name => name === 'commit_billing_state';
  const e = event('invoice.paid', { id: 'in_fixture' });
  await assert.rejects(handleBillingEvent(f.db, f.stripe, config, e));
  assert.equal(f.events.size, 0); assert.equal(f.row.state.invoices.length, 0);
  f.failRpc = null;
  await handleBillingEvent(f.db, f.stripe, config, e);
  assert.equal(f.events.size, 1); assert.equal(f.row.state.invoices.length, 1);
});
