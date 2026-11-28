'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LEGAL } from '@/lib/site/legal';
import { ONE_PAYMENT_TERMS_VERSION, PAYMENT_MANDATE_VERSION, RENEWING_TERMS_VERSION, type RenewingPlan } from '@/lib/billing/terms';
import {
  agreementLine, monthlyPriceLine, paidUpLine, paymentsLine, reassuranceLine,
  onePaymentAccessLine, onePaymentAgreementLine, onePaymentPriceLine, onePaymentReassuranceLine,
  renewingAgreementLine, renewingPlanName, renewingPriceLine, renewingReassuranceLine, renewingRenewalLine,
} from '@/lib/site/pricing-copy';

// The pages of Stripe's own that an action can lead to.
type StripeAction = 'checkout' | 'portal' | 'recover';
type PaymentAction = StripeAction | 'cancel' | 'one-payment' | 'one-payment/confirm' | 'renewing' | 'renewing/confirm' | 'renewing/cancel';
type PlanActionProps = { children: React.ReactNode; action: 'portal' | 'recover' | 'cancel' };
const primary = 'bg-chrome text-white hover:bg-chrome-deep';
const quiet = 'border border-rule text-chrome hover:bg-paper';
const button = 'inline-flex items-center justify-center rounded-md px-5 py-3 font-semibold disabled:cursor-wait disabled:opacity-60';
const UNAVAILABLE = 'Payment settings are unavailable. Please try again.';

// One same-origin request to the signed-in account's own billing route. The
// reply is the server's, or an Error whose message can be shown as it is.
async function billingRequest(action: PaymentAction, body?: Record<string, unknown>) {
  const response = await fetch(`/api/billing/${action}`, body
    ? { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { method: 'POST', headers: { Accept: 'application/json' } });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof result?.error === 'string' ? result.error : UNAVAILABLE);
  return result;
}

// The browser leaves for Stripe's own page for that action and nowhere else,
// whatever the reply says.
function stripeDestination(action: StripeAction, result: { url?: unknown } | null): string {
  if (typeof result?.url !== 'string') throw new Error(UNAVAILABLE);
  let destination: URL;
  try { destination = new URL(result.url); } catch { throw new Error(UNAVAILABLE); }
  const hosts = action === 'checkout' ? ['checkout.stripe.com']
    : action === 'portal' ? ['billing.stripe.com'] : ['invoice.stripe.com', 'billing.stripe.com'];
  if (destination.protocol !== 'https:' || destination.username || destination.password || destination.port || !hosts.includes(destination.hostname)) {
    throw new Error(UNAVAILABLE);
  }
  return destination.href;
}

export function RefreshPlan() {
  const router = useRouter();
  return <button type="button" onClick={() => router.refresh()} className="font-semibold text-chrome underline underline-offset-4">Check payment status</button>;
}

// "Check payment status" for an account with a one-payment page whose outcome
// is not recorded yet. It asks the server to look the payment up at Stripe and
// confirm it, then reads the page again, so a buyer whose payment went through
// never presses a purchase button a second time. Nothing is charged by it.
// `kind`: which purchase is asked about. A renewing plan has its own check,
// which also records a renewal payment made since the page was drawn.
export function ConfirmPayment({ kind = 'one-payment' }: { kind?: 'one-payment' | 'renewing' } = {}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');

  async function check() {
    if (pending) return;
    setProblem('');
    setPending(true);
    try { await billingRequest(`${kind}/confirm`); }
    catch (error) { setProblem(error instanceof Error ? error.message : UNAVAILABLE); }
    setPending(false);
    router.refresh();
  }
  return (
    <div>
      <button type="button" disabled={pending} onClick={check} className="font-semibold text-chrome underline underline-offset-4 disabled:cursor-wait disabled:opacity-60">
        {pending ? 'Checking…' : 'Check payment status'}
      </button>
      {problem && <p role="alert" className="mt-3 text-sm leading-relaxed text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
    </div>
  );
}

// The purchase, on one screen (/full-access): what is paid, how many times,
// what the last payment buys, and one button. Pressing it is the agreement,
// so there is nothing to tick and nothing to open first. The words here are
// the ones PAYMENT_MANDATE_VERSION names; test/unit/payment-actions.test.mjs
// holds the two together.
export function FullAccessPurchase({ paymentsLeft }: { paymentsLeft: number }) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const known = typeof paymentsLeft === 'number' && Number.isInteger(paymentsLeft) && paymentsLeft >= 1 && paymentsLeft <= LEGAL.payments.paymentsToCap;

  async function pay() {
    if (pending || !known) return;
    setProblem('');
    setPending(true);
    try {
      const result = await billingRequest('checkout', { termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft });
      // Held until the browser has left, so a second press cannot ask twice.
      window.location.assign(stripeDestination('checkout', result));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : UNAVAILABLE);
      setPending(false);
    }
  }

  if (!known) {
    return (
      <p role="alert" className="text-sm leading-relaxed text-red-800">
        Your plan could not be confirmed. Go back to your dashboard and try again.{' '}
        <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>
    );
  }
  const row = 'px-4 py-3';
  const label = 'text-sm text-muted';
  const value = 'mt-0.5 font-semibold text-ink';
  return (
    <div>
      <dl aria-label="Your payments" className="divide-y divide-rule rounded-md border border-rule">
        <div className={row}><dt className={label}>Price</dt><dd className={value}>{monthlyPriceLine()}</dd></div>
        <div className={row}><dt className={label}>Payments</dt><dd className={value}>{paymentsLine(paymentsLeft)}</dd></div>
        <div className={row}><dt className={label}>After the last payment</dt><dd className={value}>{paidUpLine()}</dd></div>
      </dl>
      <button type="button" disabled={pending} onClick={pay} className={`${button} ${primary} mt-6 w-full text-base`}>
        {pending ? 'Opening secure payment…' : 'Agree and continue to payment'}
      </button>
      {problem && <p role="alert" className="mt-3 text-sm leading-relaxed text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
      <p className="mt-5 text-sm leading-relaxed text-muted">
        {agreementLine(paymentsLeft)} and to the{' '}
        <a href="/terms#paid-plans" target="_blank" rel="noopener noreferrer" className="font-semibold text-chrome underline underline-offset-4">terms of use<span className="sr-only"> (opens in a new tab)</span></a>.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{reassuranceLine()}</p>
    </div>
  );
}

// The one-payment purchase, on the same one screen: the price, what it buys
// and one button. Pressing it is the agreement. /full-access shows this in
// place of FullAccessPurchase when the account's plan says its offer is one
// payment, which the server decides (planFor); this component is never told a
// price or a number of days by the page, and the server charges its own.
// The words here are the ones ONE_PAYMENT_TERMS_VERSION names;
// test/unit/one-payment-screens.test.mjs holds the two together.
export function OnePaymentPurchase() {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');

  async function pay() {
    if (pending) return;
    setProblem('');
    setPending(true);
    try {
      const result = await billingRequest('one-payment', { termsAccepted: true, termsVersion: ONE_PAYMENT_TERMS_VERSION });
      // `settled`: a payment already made on an earlier page has just been
      // confirmed, so there is nothing to pay and the dashboard shows the
      // access. Either way the button is held until the browser has left, so
      // a second press cannot ask twice.
      window.location.assign(result?.settled === true ? '/dashboard#your-plan' : stripeDestination('checkout', result));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : UNAVAILABLE);
      setPending(false);
    }
  }

  const row = 'px-4 py-3';
  const label = 'text-sm text-muted';
  const value = 'mt-0.5 font-semibold text-ink';
  return (
    <div>
      <dl aria-label="Your payment" className="divide-y divide-rule rounded-md border border-rule">
        <div className={row}><dt className={label}>Price</dt><dd className={value}>{onePaymentPriceLine()}</dd></div>
        <div className={row}><dt className={label}>What you get</dt><dd className={value}>{onePaymentAccessLine()}</dd></div>
      </dl>
      <button type="button" disabled={pending} onClick={pay} className={`${button} ${primary} mt-6 w-full text-base`}>
        {pending ? 'Opening secure payment…' : 'Agree and continue to payment'}
      </button>
      {problem && <p role="alert" className="mt-3 text-sm leading-relaxed text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
      <p className="mt-5 text-sm leading-relaxed text-muted">
        {onePaymentAgreementLine()} and to the{' '}
        <a href="/terms#paid-plans" target="_blank" rel="noopener noreferrer" className="font-semibold text-chrome underline underline-offset-4">terms of use<span className="sr-only"> (opens in a new tab)</span></a>.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{onePaymentReassuranceLine()}</p>
    </div>
  );
}

// The renewing purchase, on the same one screen: the two plans, what the one
// chosen costs and when it is charged, and one button. Pressing it is the
// agreement to the plan selected, so the sentence under the button names that
// plan's price and how often it is charged, and changes with the choice.
// /full-access shows this when the account's plan says its offer is a
// renewing plan, which the server decides (planFor). The component is never
// told a price by the page, and the server charges its own for the plan named.
// The words here are the ones RENEWING_TERMS_VERSION names;
// test/unit/renewing-screens.test.mjs holds the two together.
const RENEWING_CHOICES: readonly RenewingPlan[] = ['monthly', 'annual'];

export function RenewingPurchase({ referralCode }: { referralCode?: string } = {}) {
  const [plan, setPlan] = useState<RenewingPlan>(referralCode ? 'annual' : 'monthly');
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');

  async function pay() {
    if (pending) return;
    setProblem('');
    setPending(true);
    try {
      const result = await billingRequest('renewing', { termsAccepted: true, termsVersion: RENEWING_TERMS_VERSION, plan, ...(referralCode && { referralCode, usReferralEligible: true }) });
      // `settled`: a payment already made on an earlier page has just been
      // confirmed, so there is nothing to pay and the dashboard shows the
      // plan. Either way the button is held until the browser has left, so a
      // second press cannot ask twice.
      window.location.assign(result?.settled === true ? '/dashboard#your-plan' : stripeDestination('checkout', result));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : UNAVAILABLE);
      setPending(false);
    }
  }

  return (
    <div>
      <fieldset disabled={pending}>
        <legend className="text-sm text-muted">{referralCode ? 'Your referral plan' : 'Choose your plan'}</legend>
        <div className="mt-2 divide-y divide-rule rounded-md border border-rule">
          {(referralCode ? ['annual'] as const : RENEWING_CHOICES).map(choice => (
            <label key={choice} className="flex cursor-pointer items-start gap-3 px-4 py-3">
              <input type="radio" name="renewing-plan" value={choice} checked={plan === choice} onChange={() => setPlan(choice)}
                className="mt-1 h-4 w-4 shrink-0 accent-chrome" />
              <span>
                <span className="block text-sm text-muted">{renewingPlanName(choice)}</span>
                <span className="mt-0.5 block font-semibold text-ink">{renewingPriceLine(choice)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p aria-live="polite" className="mt-4 font-semibold text-ink">{renewingRenewalLine(plan)}</p>
      {referralCode && <p className="mt-3 text-sm leading-relaxed text-muted">By continuing to payment, you confirm you can receive a US PayPal or Venmo payout.</p>}
      <button type="button" disabled={pending} onClick={pay} className={`${button} ${primary} mt-6 w-full text-base`}>
        {pending ? 'Opening secure payment…' : 'Agree and continue to payment'}
      </button>
      {problem && <p role="alert" className="mt-3 text-sm leading-relaxed text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
      <p className="mt-5 text-sm leading-relaxed text-muted">
        {renewingAgreementLine(plan)} and to the{' '}
        <a href="/terms#paid-plans" target="_blank" rel="noopener noreferrer" className="font-semibold text-chrome underline underline-offset-4">terms of use<span className="sr-only"> (opens in a new tab)</span></a>.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{renewingReassuranceLine()}</p>
    </div>
  );
}

// "Cancel renewal" on the dashboard: one button, one confirmation, and the
// plan is not charged again. It is always a request to this site's own route,
// never a page of Stripe's, so cancelling takes no more steps than buying did.
export function CancelRenewal() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [success, setSuccess] = useState('');

  async function cancel() {
    if (pending) return;
    setProblem('');
    setPending(true);
    try {
      const result = await billingRequest('renewing/cancel');
      if (result?.stopped !== true) throw new Error('We could not confirm that your renewal is cancelled. Please try again.');
      setConfirming(false);
      setSuccess('Your renewal is cancelled. You will not be charged again.');
      router.refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : UNAVAILABLE);
    }
    setPending(false);
  }

  return (
    <div className="max-w-[26rem]">
      {confirming ? <div role="group" aria-label="Confirm cancelling renewal" className="space-y-3">
        <p className="max-w-[42ch] text-sm leading-relaxed text-ink">Cancel renewal? You are not charged again. You keep full access to the end of the time you have paid for, and your saved reports.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus disabled={pending} onClick={cancel} className={`${button} ${primary}`}>
            {pending ? 'Cancelling renewal…' : 'Yes, cancel renewal'}
          </button>
          <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={`${button} ${quiet}`}>Go back</button>
        </div>
      </div> : !success && <button type="button" onClick={() => { setProblem(''); setConfirming(true); }} className={`${button} ${quiet}`}>Cancel renewal</button>}
      {success && <p role="status" className="mt-3 text-sm text-ink">{success}</p>}
      {problem && <p role="alert" className="mt-3 max-w-[52ch] text-sm text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
    </div>
  );
}

export function PlanAction({ action, children }: PlanActionProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [success, setSuccess] = useState('');

  async function openPayment() {
    setProblem('');
    setSuccess('');
    setPending(true);
    try {
      const result = await billingRequest(action);
      if (action === 'cancel') {
        if (result?.stopped !== true) throw new Error('We could not confirm that future payments have stopped. Please try again.');
        setConfirming(false);
        setSuccess('Future payments have stopped. Your remaining access is unchanged.');
        setPending(false);
        router.refresh();
        return;
      }
      window.location.assign(stripeDestination(action, result));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : UNAVAILABLE);
      setPending(false);
    }
  }

  return (
    <div className="max-w-[26rem]">
      {confirming ? <div role="group" aria-label="Confirm stopping future payments" className="space-y-3">
        <p className="max-w-[42ch] text-sm leading-relaxed text-ink">Stop future payments? You keep the access you have already paid for, any complimentary access, and your saved reports.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus disabled={pending} onClick={openPayment} className={`${button} ${primary}`}>
            {pending ? 'Stopping payments…' : 'Yes, stop payments'}
          </button>
          <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={`${button} ${quiet}`}>Go back</button>
        </div>
      </div> : <button type="button" disabled={pending} onClick={action === 'cancel' ? () => { setProblem(''); setConfirming(true); } : openPayment}
        className={`${button} ${action === 'recover' ? primary : quiet}`}>
        {pending ? 'Opening payment settings…' : children}
      </button>}
      {success && <p role="status" className="mt-3 text-sm text-ink">{success}</p>}
      {problem && <p role="alert" className="mt-3 max-w-[52ch] text-sm text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
    </div>
  );
}
