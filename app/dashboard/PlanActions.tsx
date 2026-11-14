'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LEGAL } from '@/lib/site/legal';
import { PAYMENT_MANDATE_VERSION } from '@/lib/billing/terms';
import { currencyDisclosure } from '@/lib/site/pricing-copy';

type PaymentAction = 'checkout' | 'portal' | 'recover' | 'cancel';
type PlanActionProps = { children: React.ReactNode } & (
  { action: 'checkout'; paymentsLeft: number } |
  { action: Exclude<PaymentAction, 'checkout'>; paymentsLeft?: never }
);
const primary = 'bg-chrome text-white hover:bg-chrome-deep';
const quiet = 'border border-rule text-chrome hover:bg-paper';
const button = 'inline-flex items-center justify-center rounded-md px-5 py-3 font-semibold disabled:cursor-wait disabled:opacity-60';

export function RefreshPlan() {
  const router = useRouter();
  return <button type="button" onClick={() => router.refresh()} className="font-semibold text-chrome underline underline-offset-4">Check payment status</button>;
}

export function PlanAction({ action, children, paymentsLeft }: PlanActionProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [success, setSuccess] = useState('');
  const [acceptedPayments, setAcceptedPayments] = useState<number | null>(null);
  const validCount = typeof paymentsLeft === 'number' && Number.isInteger(paymentsLeft) && paymentsLeft >= 1 && paymentsLeft <= LEGAL.payments.paymentsToCap;
  const accepted = validCount && acceptedPayments === paymentsLeft;

  function reviewPayment() {
    setProblem('');
    if (action === 'checkout' && !validCount) {
      setProblem('Your plan could not be confirmed. Refresh your payment status and try again.');
      return;
    }
    setAcceptedPayments(null);
    setConfirming(true);
  }

  async function openPayment() {
    setProblem('');
    setSuccess('');
    if (action === 'checkout' && (!confirming || !accepted)) {
      setProblem('Review and agree to the payment terms before continuing.');
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/billing/${action}`, action === 'checkout'
        ? { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft }) }
        : { method: 'POST', headers: { Accept: 'application/json' } });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof result?.error === 'string' ? result.error : 'Payment settings are unavailable. Please try again.');
      if (action === 'cancel') {
        if (result?.stopped !== true) throw new Error('We could not confirm that future payments have stopped. Please try again.');
        setConfirming(false);
        setSuccess('Future payments have stopped. Your remaining access is unchanged.');
        setPending(false);
        router.refresh();
        return;
      }
      if (typeof result?.url !== 'string') throw new Error('Payment settings are unavailable. Please try again.');
      const destination = new URL(result.url);
      const hosts = action === 'checkout' ? ['checkout.stripe.com']
        : action === 'portal' ? ['billing.stripe.com'] : ['invoice.stripe.com', 'billing.stripe.com'];
      if (destination.protocol !== 'https:' || destination.username || destination.password || destination.port || !hosts.includes(destination.hostname)) {
        throw new Error('Payment settings are unavailable. Please try again.');
      }
      window.location.assign(destination.href);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Payment settings are unavailable. Please try again.');
      setPending(false);
    }
  }

  return (
    <div className="max-w-[26rem]">
      {confirming && action === 'checkout' ? <fieldset disabled={pending} className="space-y-3 text-sm leading-relaxed text-ink">
        <legend className="mb-3 font-semibold">Review your full-access purchase</legend>
        <p>{paymentsLeft} monthly {paymentsLeft === 1 ? 'payment' : 'payments'} of US${LEGAL.payments.priceUsd}, including tax. Maximum remaining FirstPass price: US${paymentsLeft * LEGAL.payments.priceUsd}.</p>
        <p>{currencyDisclosure()}</p>
        <p>The fourth qualifying payment in this purchase gives you {LEGAL.payments.paidUpDays} days (two years) of full access from that payment. Payments then stop automatically. No automatic fifth payment.</p>
        <p>You can stop future payments anytime from your FirstPass dashboard. You keep the access you have already paid for, any complimentary access, and your saved reports.</p>
        <label className="flex items-start gap-3">
          <input type="checkbox" autoFocus checked={accepted} onChange={event => setAcceptedPayments(event.target.checked ? paymentsLeft : null)} className="mt-1 size-4 shrink-0 accent-chrome" />
          <span>I agree to these payment terms and the <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-chrome underline underline-offset-4">Terms of Service (opens in a new tab)</a>.</span>
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={pending || !accepted} onClick={openPayment} className={`${button} ${primary}`}>
            {pending ? 'Opening secure checkout…' : 'Continue to secure checkout'}
          </button>
          <button type="button" disabled={pending} onClick={() => { setAcceptedPayments(null); setConfirming(false); setProblem(''); }} className={`${button} ${quiet}`}>Go back</button>
        </div>
      </fieldset> : confirming ? <div role="group" aria-label="Confirm stopping future payments" className="space-y-3">
        <p className="max-w-[42ch] text-sm leading-relaxed text-ink">Stop future payments? You keep the access you have already paid for, any complimentary access, and your saved reports.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus disabled={pending} onClick={openPayment} className={`${button} ${primary}`}>
            {pending ? 'Stopping payments…' : 'Yes, stop payments'}
          </button>
          <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={`${button} ${quiet}`}>Go back</button>
        </div>
      </div> : <button type="button" disabled={pending} onClick={action === 'cancel' || action === 'checkout' ? reviewPayment : openPayment}
        className={`${button} ${action === 'checkout' || action === 'recover' ? primary : quiet}`}>
        {pending ? 'Opening payment settings…' : children}
      </button>}
      {success && <p role="status" className="mt-3 text-sm text-ink">{success}</p>}
      {problem && <p role="alert" className="mt-3 max-w-[52ch] text-sm text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
    </div>
  );
}
