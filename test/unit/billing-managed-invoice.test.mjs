import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyManagedInvoiceAmounts, verifyManagedPayment, MANAGED_PAYMENTS_TAX_CODE } from '../../lib/billing/managed-invoice.ts';
import { invoice, config } from './billing-events-fixtures.mjs';

function fixture(tax = 0) {
  const i = invoice();
  Object.assign(i, { amount_due: 1500, subtotal: 1500, subtotal_excluding_tax: 1500 - tax, total_excluding_tax: 1500 - tax,
    automatic_tax: { enabled: true, status: 'complete' }, total_taxes: tax ? [{ amount: tax, tax_behavior: 'inclusive', type: 'tax_rate_details' }] : [],
    discounts: [], total_discount_amounts: [], total_pretax_credit_amounts: [], starting_balance: 0, pre_payment_credit_notes_amount: 0, post_payment_credit_notes_amount: 0, shipping_cost: null });
  Object.assign(i.lines.data[0], { discounts: [], discount_amounts: [], pretax_credit_amounts: [], taxes: structuredClone(i.total_taxes),
    parent: { type: 'subscription_item_details', subscription_item_details: { proration: false, subscription: 'sub_fixture' } } });
  i.lines.data[0].pricing.unit_amount_decimal = '1500';
  const price = { id: config.priceId, currency: 'usd', unit_amount: 1500, livemode: false, tax_behavior: 'inclusive',
    type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }, billing_scheme: 'per_unit',
    product: { id: 'prod_fixture', livemode: false, active: true, tax_code: MANAGED_PAYMENTS_TAX_CODE } };
  const intent = { id: 'pi_fixture', currency: 'usd', amount: 1500, amount_received: 1500, status: 'succeeded', customer: 'cus_fixture',
    livemode: false, managed_payments: { enabled: true }, latest_charge: 'ch_fixture' };
  const charge = { id: 'ch_fixture', currency: 'usd', amount: 1500, customer: 'cus_fixture', livemode: false, paid: true, payment_intent: intent.id };
  return { i, price, intent, charge, config: { ...config, integration: 'managed_payments' } };
}

test('Managed Payments accepts zero or inclusive tax while preserving the exact15USD installment', () => {
  for (const tax of [0, 250]) {
    const f = fixture(tax); assert.doesNotThrow(() => verifyManagedInvoiceAmounts(f.i, f.price, f.config));
    assert.doesNotThrow(() => verifyManagedPayment(f.intent, f.charge, f.i, f.config));
  }
});

test('Adaptive Pricing presentment is separate from the unchanged originalUSD payment identity', () => {
  const f = fixture(250);
  f.intent.presentment_details = { presentment_amount: 1425, presentment_currency: 'eur' };
  f.charge.presentment_details = { ...f.intent.presentment_details };
  assert.doesNotThrow(() => verifyManagedPayment(f.intent, f.charge, f.i, f.config));
  f.intent.amount = 1425; f.intent.currency = 'eur';
  assert.throws(() => verifyManagedPayment(f.intent, f.charge, f.i, f.config));
});

test('wrongplan, exclusivetax, discounts, credits, proration, unverifiedtax and subtotal drift failclosed', () => {
  for (const mutate of [
    f => f.price.tax_behavior = 'exclusive', f => f.price.product.tax_code = 'txcd_unrelated',
    f => f.price.unit_amount = 1400, f => f.price.currency = 'eur', f => f.price.id = 'price_other',
    f => f.i.total = 1750, f => f.i.total_taxes[0].tax_behavior = 'exclusive',
    f => f.i.total_excluding_tax = 1400, f => f.i.subtotal = 1499,
    f => f.i.automatic_tax.status = 'failed', f => f.i.automatic_tax.enabled = false,
    f => f.i.lines.data[0].pricing.unit_amount_decimal = '1000', f => f.i.lines.data[0].taxes = [],
    f => f.i.lines.data[0].parent.subscription_item_details.proration = true,
    f => f.i.discounts = ['di_other'], f => f.i.starting_balance = -500,
    f => f.i.pre_payment_credit_notes_amount = 100, f => f.i.amount_paid = 1499,
  ]) { const f = fixture(250); mutate(f); assert.throws(() => verifyManagedInvoiceAmounts(f.i, f.price, f.config)); }
});

test('Managed Payments proof requires matching provider objects and never accepts missingMPstatus', () => {
  for (const mutate of [f => f.intent.managed_payments.enabled = false, f => f.intent.amount_received = 1499,
    f => f.charge.amount = 1499, f => f.charge.currency = 'eur', f => f.charge.payment_intent = 'pi_other',
    f => f.intent.customer = 'cus_other', f => f.intent.status = 'processing',
    f => f.intent.presentment_details = { presentment_currency: 'eur', presentment_amount: -1 }]) {
    const f = fixture(); mutate(f); assert.throws(() => verifyManagedPayment(f.intent, f.charge, f.i, f.config));
  }
});
