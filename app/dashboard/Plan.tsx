import Link from 'next/link';
import { LocalTime } from '@/components/site/LocalTime';
import { LEGAL } from '@/lib/site/legal';
import { PlanAction } from './PlanActions';

export type PlanSummary = {
  full: boolean;
  until: string | null;
  paymentsLeft: number;
  source: 'stripe' | 'founding' | 'assistance' | 'promise' | null;
  canManage: boolean;
  weekly: { served: number; left: number; retryAt?: string };
};

export function Plan({ plan }: { plan: PlanSummary | null }) {
  return (
    <section aria-labelledby="your-plan" className="border-t border-rule py-10 sm:py-12">
      <h2 id="your-plan" className="font-display text-3xl font-medium tracking-tight text-ink">Your plan</h2>
      {plan === null ? <p className="mt-4 text-muted">Your plan is unavailable right now. Please try again.</p> : (
        <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-[62ch] space-y-3 leading-relaxed text-muted">
            <p className="font-semibold text-ink">{plan.full ? 'Full access' : 'Free'}</p>
            {plan.full && plan.until && <p>Full access until <LocalTime iso={plan.until} kind="date" />.</p>}
            {plan.source === 'founding' && plan.full && <p>You are a founding member. There is no reason to pay before your free access ends.</p>}
            {plan.source === 'assistance' && plan.full && <p>Your access is provided through fee assistance.</p>}
            {plan.source === 'promise' && plan.full && <p>Your access has been extended through the first-pass promise.</p>}
            {plan.source === 'stripe' && (plan.full || plan.paymentsLeft < LEGAL.payments.paymentsToCap) && <p>{plan.paymentsLeft === 0 ? 'Every payment in this purchase is complete. No more payments will be taken automatically.' : `${plan.paymentsLeft} ${plan.paymentsLeft === 1 ? 'payment' : 'payments'} left in this purchase.`}</p>}
            {!plan.full && <>
              <p>{plan.weekly.left} questions left in your rolling weekly allowance.</p>
              {plan.weekly.retryAt ? <p>You can start another study block on <LocalTime iso={plan.weekly.retryAt} kind="date" /> at <LocalTime iso={plan.weekly.retryAt} kind="time" />.</p> : <p>Questions leave the allowance seven days after their block starts. A block started below the allowance can be finished in full.</p>}
            </>}
            <p>Reports for exam days you have already sat remain available.</p>
            <Link href="/pricing" className="font-semibold text-chrome underline underline-offset-4">See the plans</Link>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3">
            {!plan.full && <PlanAction action="checkout">Get full access</PlanAction>}
            {plan.canManage && <PlanAction action="portal">Manage payment</PlanAction>}
          </div>
        </div>
      )}
    </section>
  );
}
