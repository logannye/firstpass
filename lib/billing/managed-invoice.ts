import type Stripe from 'stripe';
import { objectId, type BillingConfig } from './stripe.ts';
import { PRICE_USD } from './terms.ts';

// User-confirmed classification and tax-inclusive price, 2026-11-14.
// https://docs.stripe.com/payments/managed-payments/eligibility
export const MANAGED_PAYMENTS_TAX_CODE = 'txcd_20060058';
const empty = (values: unknown[] | null | undefined) => values == null || values.length === 0;

// What an invoice is held to. The capped monthly purchase is the default, so
// every caller written before the renewing plans existed checks exactly what
// it always did. A renewing plan passes its own amount, price and interval
// (lib/billing/renewing.ts), fixed when its buyer agreed.
export type InvoiceTerms = { amount: number; priceId: string; interval: 'month' | 'year' };
const cappedTerms = (config: BillingConfig): InvoiceTerms => ({ amount: PRICE_USD * 100, priceId: config.priceId, interval: 'month' });

function inclusiveTaxes(taxes: Stripe.Invoice.TotalTax[] | Stripe.InvoiceLineItem.Tax[] | null, amount: number): number {
  let sum = 0;
  for (const tax of taxes ?? []) {
    if (!Number.isSafeInteger(tax.amount) || tax.amount < 0 || tax.tax_behavior !== 'inclusive' || tax.type !== 'tax_rate_details') throw new Error('unexpected managed tax');
    sum += tax.amount;
  }
  if (!Number.isSafeInteger(sum) || sum > amount) throw new Error('unexpected managed tax total');
  return sum;
}

// Adaptive Pricing leaves Invoice, PaymentIntent and Charge accounting in the
// integration currency. Local amounts live separately in presentment_details:
// https://docs.stripe.com/payments/checkout/localize-prices/adaptive-pricing
// https://docs.stripe.com/tax/calculating/adaptive-pricing
// Never infer a $15 payment from an arbitrary converted or tax-exclusive total.
export function verifyManagedInvoiceAmounts(invoice: Stripe.Invoice, price: Stripe.Price, config: BillingConfig,
  terms: InvoiceTerms = cappedTerms(config)): void {
  const line = invoice.lines.data[0], product = price.product, amount = terms.amount;
  if (config.integration !== 'managed_payments' || price.id !== terms.priceId || price.livemode !== (config.mode === 'live') ||
      price.currency !== 'usd' || price.unit_amount !== amount || price.tax_behavior !== 'inclusive' ||
      price.type !== 'recurring' || price.recurring?.interval !== terms.interval || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== 'licensed' || price.billing_scheme !== 'per_unit' ||
      typeof product === 'string' || product.deleted || product.livemode !== (config.mode === 'live') || objectId(product.tax_code) !== MANAGED_PAYMENTS_TAX_CODE ||
      invoice.livemode !== (config.mode === 'live') || invoice.status !== 'paid' || invoice.currency !== 'usd' ||
      invoice.amount_paid !== amount || invoice.amount_due !== amount || invoice.amount_remaining !== 0 || invoice.total !== amount || invoice.subtotal !== amount ||
      invoice.automatic_tax.enabled !== true || invoice.automatic_tax.status !== 'complete' ||
      invoice.lines.has_more || invoice.lines.data.length !== 1 || line.currency !== 'usd' || line.amount !== amount || line.quantity !== 1 ||
      line.pricing?.price_details?.price !== terms.priceId || Number(line.pricing.unit_amount_decimal ?? price.unit_amount) !== amount ||
      line.parent?.type !== 'subscription_item_details' || line.parent.subscription_item_details?.proration !== false ||
      !empty(invoice.discounts) || !empty(invoice.total_discount_amounts) || !empty(invoice.total_pretax_credit_amounts) ||
      !empty(line.discounts) || !empty(line.discount_amounts) || !empty(line.pretax_credit_amounts) ||
      invoice.starting_balance !== 0 || invoice.pre_payment_credit_notes_amount !== 0 || invoice.shipping_cost !== null ||
      !Number.isSafeInteger(invoice.post_payment_credit_notes_amount) || invoice.post_payment_credit_notes_amount < 0 || invoice.post_payment_credit_notes_amount > amount) {
    throw new Error('invoice does not match the managed plan');
  }
  const taxes = inclusiveTaxes(invoice.total_taxes, amount);
  if (inclusiveTaxes(line.taxes, amount) !== taxes || invoice.subtotal_excluding_tax !== amount - taxes || invoice.total_excluding_tax !== amount - taxes) {
    throw new Error('managed invoice tax breakdown mismatch');
  }
}

function validPresentment(value: Stripe.PaymentIntent.PresentmentDetails | undefined): boolean {
  return value === undefined || (Number.isSafeInteger(value.presentment_amount) && value.presentment_amount > 0 && /^[a-z]{3}$/.test(value.presentment_currency));
}
export function verifyManagedPayment(intent: Stripe.PaymentIntent, charge: Stripe.Charge, invoice: Stripe.Invoice, config: BillingConfig,
  amount: number = PRICE_USD * 100): void {
  if (intent.managed_payments?.enabled !== true || intent.livemode !== (config.mode === 'live') ||
      intent.currency !== 'usd' || intent.amount !== amount || intent.amount_received !== amount || intent.status !== 'succeeded' ||
      objectId(intent.customer) !== objectId(invoice.customer) || objectId(intent.latest_charge) !== charge.id ||
      charge.livemode !== (config.mode === 'live') || !charge.paid || charge.currency !== 'usd' || charge.amount !== amount ||
      objectId(charge.customer) !== objectId(invoice.customer) || objectId(charge.payment_intent) !== intent.id ||
      !validPresentment(intent.presentment_details) || !validPresentment(charge.presentment_details) ||
      (intent.presentment_details && charge.presentment_details &&
        (intent.presentment_details.presentment_amount !== charge.presentment_details.presentment_amount ||
         intent.presentment_details.presentment_currency !== charge.presentment_details.presentment_currency))) {
    throw new Error('payment does not match the managed invoice');
  }
}
