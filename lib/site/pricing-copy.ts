import { LEGAL } from './legal.ts';
import { FREE_STUDY_QUESTIONS, PRACTICE_QUESTIONS, PIXEL_SCREEN } from './product-facts.ts';
import { fullAccessOffer, type FullAccessOffer } from '../billing/runtime.ts';
import type { RenewingPlan } from '../billing/terms.ts';

export const weeklyQuestionAllowance = `${FREE_STUDY_QUESTIONS} questions a week`;
export const freeAccountLead = `Get ${FREE_STUDY_QUESTIONS} free questions each week from a bank of ${PRACTICE_QUESTIONS} original Step 1 questions. Use the pixel-matched exam screen from your first block. No card needed.`;
export const fullAccessLead = `Practice from the same bank of ${PRACTICE_QUESTIONS} original Step 1 questions with no weekly limit. Rehearse the eight-hour exam and review your results by block and subject.`;

export function signupLead(live: boolean): string {
  return live ? `Practice ${FREE_STUDY_QUESTIONS} questions a week for free. No card needed.` : 'Free. No card needed.';
}

export function priceSentence(): string {
  const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][LEGAL.payments.paymentsToCap - 1];
  if (!ordinal) throw new Error('The payment cap needs a written ordinal.');
  return `US$${LEGAL.payments.priceUsd} a month, including tax. The ${ordinal} payment is the last.`;
}

export function currencyDisclosure(): string {
  return 'Stripe may offer payment in another currency. If you choose it, Stripe converts the US-dollar price and includes a conversion fee in its exchange rate. Review the currency, exchange rate and amount at checkout. The US-dollar limit is not a fixed total in another currency.';
}

export function accessSentence(): string {
  return `After it you have full access for ${LEGAL.payments.paidUpDays} days from that payment, with no further automatic payments.`;
}

// The purchase a buyer agrees to on /full-access, in the words they read
// there. These four lines and the button are the whole agreement, so they are
// short on purpose; the Terms carry the rest. `left` is what the server says
// is still owed in this purchase: all of them for a new one, fewer for one
// that was stopped and is being picked up again.
export function monthlyPriceLine(): string {
  return `US$${LEGAL.payments.priceUsd} a month, tax included`;
}

export function paymentsLine(left: number): string {
  const total = left * LEGAL.payments.priceUsd;
  if (left === LEGAL.payments.paymentsToCap) return `${left} at most. US$${total} in all.`;
  return left === 1 ? `1 left. US$${total}.` : `${left} left. US$${total} in all.`;
}

export function paidUpLine(): string {
  const years = ['One year', 'Two years', 'Three years'][LEGAL.payments.paidUpDays / 365 - 1];
  if (!years) throw new Error('The paid-up access needs a written length.');
  return `${years} of full access (${LEGAL.payments.paidUpDays} days). Nothing more to pay.`;
}

export function agreementLine(left: number): string {
  return left === 1
    ? `By continuing you agree to 1 payment of US$${LEGAL.payments.priceUsd}`
    : `By continuing you agree to ${left} monthly payments of US$${LEGAL.payments.priceUsd}, charged each month unless you stop first,`;
}

// The currency sentence on both purchase screens, in one place so the two
// cannot drift apart (docs/CURRENCY_DISCLOSURE.md).
const CHECKOUT_CURRENCY = 'Prices are in US dollars. If you choose another currency at checkout, Stripe converts the price at its own rate, which includes a conversion fee, so the total in that currency is not fixed.';

export function reassuranceLine(): string {
  return `Stop any time on your dashboard and keep the access you have paid for. Any payment is refunded in full if you ask within ${LEGAL.payments.refundDays} days of it. ${CHECKOUT_CURRENCY}`;
}

// THE ONE-PAYMENT PURCHASE. A new buyer is offered it instead of the monthly
// purchase while the server's BILLING_ONE_PAYMENT switch is on
// (lib/billing/runtime.ts). With the switch off none of this is shown.
//
// Which offer the public pages describe. Server pages only: it reads a server
// setting, which a browser does not have, so a client component is handed the
// offer as a prop and never calls this. A signed-in account's own screens use
// the offer its plan carries (planFor), because an account part-way through a
// monthly purchase keeps that purchase.
export function shownOffer(): FullAccessOffer {
  return fullAccessOffer();
}

export function onePaymentPriceSentence(): string {
  return `One payment of US$${LEGAL.payments.onePaymentUsd}, including tax, for ${LEGAL.payments.onePaymentDays} days of full access.`;
}

export function onePaymentAccessSentence(): string {
  return 'Your access runs from that payment. Nothing renews and no further payment is taken.';
}

export function onePaymentCurrencyDisclosure(): string {
  return 'Stripe may offer payment in another currency. If you choose it, Stripe converts the US-dollar price and includes a conversion fee in its exchange rate. Review the currency, exchange rate and amount at checkout. The US-dollar price is not a fixed total in another currency.';
}

// The purchase a buyer agrees to on /full-access when the offer is one
// payment, in the words they read there (OnePaymentPurchase in
// app/dashboard/PlanActions.tsx). These lines and the button are the whole
// agreement; ONE_PAYMENT_TERMS_VERSION in lib/billing/terms.ts names them and
// test/unit/one-payment-screens.test.mjs holds the two together.
export function onePaymentPriceLine(): string {
  return `US$${LEGAL.payments.onePaymentUsd}, tax included`;
}

export function onePaymentAccessLine(): string {
  const years = ['One year', 'Two years', 'Three years'][LEGAL.payments.onePaymentDays / 365 - 1];
  if (!years) throw new Error('The one-payment access needs a written length.');
  return `${years} of full access (${LEGAL.payments.onePaymentDays} days). Nothing more to pay.`;
}

export function onePaymentAgreementLine(): string {
  return `By continuing you agree to one payment of US$${LEGAL.payments.onePaymentUsd}`;
}

export function onePaymentRefundLine(): string {
  return `The payment is refunded in full if you ask within ${LEGAL.payments.refundDays} days of it.`;
}

export function onePaymentReassuranceLine(): string {
  return `${onePaymentRefundLine()} ${CHECKOUT_CURRENCY}`;
}

// THE RENEWING PLANS. A new buyer is offered them instead of either earlier
// purchase while the server's BILLING_RENEWING switch is on
// (lib/billing/runtime.ts). With the switch off none of this is shown.
//
// Two plans, one price each: a month or a year of full access, charged again
// at the end of each until the buyer cancels.
const RENEWING_USD: Record<RenewingPlan, number> = { monthly: LEGAL.payments.monthlyUsd, annual: LEGAL.payments.annualUsd };
const PERIOD: Record<RenewingPlan, string> = { monthly: 'month', annual: 'year' };

export function renewingPriceSentence(): string {
  return `US$${LEGAL.payments.monthlyUsd} a month, or US$${LEGAL.payments.annualUsd} a year. Tax included.`;
}

export function renewingAccessSentence(): string {
  return 'Your plan renews each month or each year until you cancel. Cancel any time on your dashboard.';
}

// Under the button on the plans page: the refund, in one line.
export function renewingRefundLine(): string {
  return `Your first payment is refunded in full if you ask within ${LEGAL.payments.refundDays} days of it. The refund covers the first payment only, not renewals.`;
}

export function renewingCancelLine(): string {
  return 'Cancel any time on your dashboard. You are not charged again, and you keep full access to the end of the time you have paid for.';
}

// The purchase a buyer agrees to on /full-access when the offer is a renewing
// plan, in the words they read there (RenewingPurchase in
// app/dashboard/PlanActions.tsx). The plan chosen, these lines and the button
// are the whole agreement; RENEWING_TERMS_VERSION in lib/billing/terms.ts
// names them and test/unit/renewing-screens.test.mjs holds the two together.
export function renewingPlanName(plan: RenewingPlan): string {
  return plan === 'monthly' ? 'Monthly' : 'Annual';
}

export function renewingPriceLine(plan: RenewingPlan): string {
  return `US$${RENEWING_USD[plan]} a ${PERIOD[plan]}, tax included`;
}

export function renewingRenewalLine(plan: RenewingPlan): string {
  return `Charged when you buy, then every ${PERIOD[plan]} until you cancel.`;
}

export function renewingAgreementLine(plan: RenewingPlan): string {
  return `By continuing you agree to pay US$${RENEWING_USD[plan]} now and US$${RENEWING_USD[plan]} every ${PERIOD[plan]} after that until you cancel,`;
}

export function renewingReassuranceLine(): string {
  return `${renewingCancelLine()} ${renewingRefundLine()} ${CHECKOUT_CURRENCY}`;
}

// The price sentence for the offer a page is describing.
export function offerPriceSentence(offer: FullAccessOffer | undefined): string {
  return offer === 'renewing' ? renewingPriceSentence() : offer === 'one_payment' ? onePaymentPriceSentence() : priceSentence();
}

export function searchDescription(live: boolean): string {
  const offer = live ? `Get ${FREE_STUDY_QUESTIONS} free questions each week.` : 'Practice free with no card.';
  return `Practice for USMLE Step 1 with ${PRACTICE_QUESTIONS} original questions on a pixel-matched recreation of the 2026 exam screen. ${offer}`;
}

// The free and paid plans both draw on the same bank and use the same exam screen.
export const plansHeadline = `${PRACTICE_QUESTIONS} original Step 1 practice questions.`;
export const plansLead = `Practice ${FREE_STUDY_QUESTIONS} questions a week for free on ${PIXEL_SCREEN}. Full access lifts the weekly allowance and adds the eight-hour exam rehearsal.`;

// The plans page's own line in a search result: which exam, the two plans,
// and the price of the offer a new buyer is shown. A result cuts it near 160
// characters; test/unit/about-page.test.mjs holds it to that.
export function plansDescription(offer: FullAccessOffer): string {
  return `${PRACTICE_QUESTIONS} original USMLE Step 1 questions on a pixel-matched exam screen. Get ${FREE_STUDY_QUESTIONS} a week free. ${offerPriceSentence(offer)}`;
}

// The words every guide closes on, above account
// creation (components/site/Guide.tsx). They follow the two billing switches,
// and live here so that a paused offer is paused on every guide at once.
export function guideClosing(live: boolean, offersLive: boolean): string {
  if (!live) return `Practice on the Step 1 exam screen with ${PRACTICE_QUESTIONS} original questions. Create a free account to start a block.`;
  const study = `Choose from ${PRACTICE_QUESTIONS} original practice questions on the pixel-matched Step 1 exam screen. A free account includes ${FREE_STUDY_QUESTIONS} questions a week.`;
  return offersLive ? study : `${study} New purchases of full access are paused.`;
}

export function paidTermsIntroduction(offersLive: boolean, servicing: boolean): string {
  if (offersLive) return 'These terms apply when you buy full access.';
  if (servicing) return 'New purchases are paused. These terms continue to apply to purchases already made. You can still manage or stop payments from your dashboard.';
  return 'No paid plan is offered yet. Everything on firstpass is free today, and nothing in this section applies until a paid plan is on sale. When one is, these are its terms.';
}
