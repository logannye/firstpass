import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { boundedEventBody, verifiedEvent, handleBillingEvent, MAX_EVENT_BYTES } from '../../lib/billing/events.ts';
import { beginCycle, applyGrant, entitlement } from '../../lib/billing/entitlement-core.ts';
import { fixture, config, T, USER, CYCLE, iso, invoice, event } from './billing-fixtures.mjs';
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
});

test('event body limits apply to both content-length and actual streamed bytes', async () => {
  assert.equal(await boundedEventBody(new Request('http://localhost', { method: 'POST', body: '{"exact":true}' })), '{"exact":true}');
  await assert.rejects(boundedEventBody(new Request('http://localhost', { method: 'POST', headers: { 'content-length': String(MAX_EVENT_BYTES + 1) }, body: '{}' })));
  await assert.rejects(boundedEventBody(new Request('http://localhost', { method: 'POST', body: 'a'.repeat(MAX_EVENT_BYTES + 1) })));
});

test('verified paid invoice commits its identity and event atomically; duplicate delivery does not re-read Stripe', async () => {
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
  await handleBillingEvent(f.db, f.stripe, config, event('customer.subscription.deleted', { id: 'sub_fixture', customer: 'cus_fixture', metadata: { user_id: USER } }));
  assert.deepEqual(entitlement(f.row.state, T + 5000, true), access);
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
