import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refreshPaymentStatus, recoverPayment } from '../../lib/billing/payment-status.ts';
import { beginCycle } from '../../lib/billing/entitlement-core.ts';
import { fixture, config, invoice } from './billing-events-fixtures.mjs';
import { USER, CYCLE, T, iso } from './billing-fixtures.mjs';
function setup() { const f = fixture(); f.row.state = beginCycle(f.row.state, { id: CYCLE, startedAt: iso(T - 1000) }); f.row.stripe_subscription_id = 'sub_fixture'; f.row.checkout_expires_at = null; return f; }

test('a newly established subscription stays pending until a verified payment arrives', async () => {
  const f = setup(); await refreshPaymentStatus(f.db, f.stripe, config, USER);
  assert.equal(f.row.payment_status.state, 'pending'); assert.equal(f.row.state.invoices.length, 0);
});

test('a new setup does not inherit the canceled status or invoice of a previous subscription', async () => {
  const f = setup(); const old = invoice(); f.invoices.set(old.id, old);
  f.row.payment_status = { state: 'canceled', invoiceId: old.id, updatedAt: iso(T - 1000) };
  f.subscription.id = 'sub_new'; f.row.stripe_subscription_id = 'sub_new';
  await refreshPaymentStatus(f.db, f.stripe, config, USER);
  assert.equal(f.row.payment_status.state, 'pending'); assert.equal(f.row.payment_status.invoiceId, undefined);
});

test('recovery retrieves the owned current invoice and returns only a trusted hosted payment URL', async () => {
  const f = setup(); const i = { ...invoice(), status: 'open', hosted_invoice_url: 'https://invoice.stripe.com/i/fixture', amount_paid: 0, amount_remaining: 1500 };
  f.invoices.set(i.id, i); f.intentStatus = 'requires_action';
  assert.equal(await recoverPayment(f.db, f.stripe, config, USER), i.hosted_invoice_url);
  assert.equal(f.row.payment_status.recoverable, true);
  for (const bad of ['https://invoice.stripe.com.attacker.test/i/x', 'http://invoice.stripe.com/i/x', 'https://user:password@invoice.stripe.com/i/x']) {
    i.hosted_invoice_url = bad; await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
  }
  i.hosted_invoice_url = 'https://invoice.stripe.com/i/fixture'; f.subscription.status = 'canceled';
  await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
  assert.equal(f.row.payment_status.state, 'canceled');
});

test('earlier unpaid invoices remain recoverable after a newer paid renewal', async () => {
  const f = setup(); const old = { ...invoice('in_old'), status: 'open', hosted_invoice_url: 'https://invoice.stripe.com/i/old', created: T / 1000 - 30 * 86400 };
  f.invoices.set(old.id, old); f.invoices.set('in_new', invoice('in_new')); f.intentStatus = 'requires_action';
  assert.equal(await recoverPayment(f.db, f.stripe, config, USER), old.hosted_invoice_url);
  assert.equal(f.row.payment_status.invoiceId, old.id); assert.equal(f.row.payment_status.state, 'action_required');
});

test('recover refuses an existing or concurrently acquired stop barrier', async () => {
  const f = setup(); const i = { ...invoice(), status: 'open', hosted_invoice_url: 'https://invoice.stripe.com/i/fixture' };
  f.invoices.set(i.id, i); f.intentStatus = 'requires_action'; f.row.billing_stopping = true;
  await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
  assert.equal(f.calls.filter(c => c.method === 'invoices.list').length, 0);
  f.row.billing_stopping = false;
  const rpc = f.db.rpc;
  f.db.rpc = async (...args) => { const result = await rpc(...args); if (args[0] === 'commit_billing_payment_status') f.row.billing_stopping = true; return result; };
  await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
});

test('draft finalization errors are failed but do not advertise an unavailable payment link', async () => {
  const f = setup(); const i = { ...invoice(), status: 'draft', last_finalization_error: { code: 'invalid_tax_location' } };
  f.invoices.set(i.id, i); await refreshPaymentStatus(f.db, f.stripe, config, USER);
  assert.equal(f.row.payment_status.state, 'failed'); assert.equal(f.row.payment_status.recoverable, false);
  await assert.rejects(recoverPayment(f.db, f.stripe, config, USER));
});
