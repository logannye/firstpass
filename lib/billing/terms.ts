import { LEGAL } from '../site/legal.ts';

// Public terms and access arithmetic share these amounts. This file does not
// enable billing; the server's runtime switch is the only offer control.
export const PRICE_USD = LEGAL.payments.priceUsd;
export const PAYMENTS_TO_CAP = LEGAL.payments.paymentsToCap;
export const PAID_UP_DAYS = LEGAL.payments.paidUpDays;
export const REFUND_DAYS = LEGAL.payments.refundDays;
// The one-payment purchase (lib/billing/one-payment.ts): one charge, then a
// fixed number of days of full access from that payment.
export const ONE_PAYMENT_USD = LEGAL.payments.onePaymentUsd;
export const ONE_PAYMENT_DAYS = LEGAL.payments.onePaymentDays;
export const DAY_MS = 24 * 60 * 60 * 1000;
// The renewing plans (lib/billing/renewing.ts): charged again each period
// until the buyer cancels. Each payment buys full access for the period it
// pays for.
export type RenewingPlan = 'monthly' | 'annual';
export const RENEWING_PLANS = {
  monthly: { usd: LEGAL.payments.monthlyUsd, interval: 'month' },
  annual: { usd: LEGAL.payments.annualUsd, interval: 'year' },
} as const satisfies Record<RenewingPlan, { usd: number; interval: 'month' | 'year' }>;
export function renewingPlan(value: unknown): value is RenewingPlan {
  return value === 'monthly' || value === 'annual';
}
// Stripe drafts a renewal invoice when a period ends and charges it afterwards
// (about an hour later: https://docs.stripe.com/billing/invoices/subscription),
// so the access a payment buys runs this much past the end of its period. A
// buyer whose renewal is being charged is then not dropped to the free plan
// in between. It is the same for a buyer who cancelled: a little more than
// was paid for, never less.
export const RENEWAL_GRACE_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;
export const WEEKLY_QUESTION_LIMIT = 100;
export const GRANT_DAYS = { founding: 365, assistance: 730, promise: 365 } as const;

// The version names the exact wording a buyer agrees to before payment. v2
// added the US-dollar / optional conversion disclosure. v3 is the one-screen
// summary on /full-access, where pressing the button is the agreement
// (FullAccessPurchase in app/dashboard/PlanActions.tsx).
// test/unit/payment-actions.test.mjs holds that wording to this version:
// change the words and the version changes with them. Prior consent remains
// immutable evidence for servicing existing purchases.
//
// DEPLOY ORDER: the recovery worker (supabase/functions/billing-cap-recovery)
// is deployed on its own and bundles this file. A worker built before a new
// version does not know it, sends the first such purchase to manual review,
// and that one job makes billing_purchase_health() refuse every later
// Checkout. Redeploy the worker from the new revision first, then the site.
// See docs/CURRENCY_DISCLOSURE.md, "One-screen purchase (v3)".
export const PAYMENT_MANDATE_VERSION = 'firstpass-managed-step1-v3';
const EARLIER_PAYMENT_MANDATES: readonly unknown[] = ['firstpass-managed-step1-v1', 'firstpass-managed-step1-v2'];
export function supportedPaymentMandate(version: unknown): boolean {
  return version === PAYMENT_MANDATE_VERSION || EARLIER_PAYMENT_MANDATES.includes(version);
}

// The wording a buyer agrees to for the one-payment purchase
// (OnePaymentPurchase in app/dashboard/PlanActions.tsx);
// test/unit/one-payment-screens.test.mjs holds the two together.
//
// It is deliberately NOT a payment mandate and is not in the list above. A
// one-payment purchase has no cap to enforce, so it never writes the managed
// checkout columns, never creates a billing_cap_jobs row, and never reaches
// the recovery worker or billing_purchase_health(). A new version of THIS
// wording therefore needs no worker redeploy. test/database/one-payment.test.mjs
// proves the separation; docs/BILLING.md, "One-payment purchase", has the
// deploy order.
export const ONE_PAYMENT_TERMS_VERSION = 'firstpass-one-payment-step1-v1';

// The wording a buyer agrees to for a renewing plan (RenewingPurchase in
// app/dashboard/PlanActions.tsx); test/unit/renewing-screens.test.mjs holds
// the two together. Like the one-payment wording it is NOT a payment mandate:
// a renewing plan has no cap to enforce, never writes the managed checkout
// columns and never reaches the recovery worker, so a new version of this
// wording needs no worker redeploy. test/database/renewing.test.mjs proves
// the separation; docs/BILLING.md, "Renewing plans", has the deploy order.
export const RENEWING_TERMS_VERSION = 'firstpass-renewing-step1-v2';
