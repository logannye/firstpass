import { LEGAL } from '../site/legal.ts';

// Public terms and access arithmetic share these amounts. This file does not
// enable billing; the server's runtime switch is the only offer control.
export const PRICE_USD = LEGAL.payments.priceUsd;
export const PAYMENTS_TO_CAP = LEGAL.payments.paymentsToCap;
export const PAID_UP_DAYS = LEGAL.payments.paidUpDays;
export const REFUND_DAYS = LEGAL.payments.refundDays;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;
export const WEEKLY_QUESTION_LIMIT = 100;
export const GRANT_DAYS = { founding: 365, assistance: 730, promise: 365 } as const;

// New purchases record the explicit US-dollar / optional conversion disclosure.
// Prior consent remains immutable evidence for servicing existing purchases.
export const PAYMENT_MANDATE_VERSION = 'firstpass-managed-step1-v2';
export function supportedPaymentMandate(version: unknown): boolean {
  return version === 'firstpass-managed-step1-v1' || version === PAYMENT_MANDATE_VERSION;
}
