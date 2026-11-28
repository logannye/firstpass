import Link from 'next/link';
import { LocalTime } from '@/components/site/LocalTime';
import { LEGAL } from '@/lib/site/legal';
import { CancelRenewal, ConfirmPayment, PlanAction, RefreshPlan } from './PlanActions';
import type { PaymentState } from '@/lib/billing/membership';
import { offerPriceSentence, weeklyQuestionAllowance } from '@/lib/site/pricing-copy';

export type PlanSummary = {
  full: boolean;
  until: string | null;
  paymentsLeft: number;
  source: 'stripe' | 'one_payment' | 'renewing' | 'founding' | 'assistance' | 'promise' | null;
  // Which purchase this account is offered. Absent means the monthly one.
  offer?: 'capped' | 'one_payment' | 'renewing';
  canManage: boolean;
  paymentState: PaymentState;
  initialInvoiceDelay: boolean;
  canCheckout: boolean;
  // A Checkout page that was opened and not paid on can be gone back to.
  canResumeCheckout?: boolean;
  // A one-payment page was opened and its outcome is not recorded yet, so
  // checking the payment status asks Stripe and confirms a payment made.
  onePaymentCheck?: boolean;
  // The same for a renewing plan's page, and for a plan whose renewal has not
  // been paid: the check also records a renewal payment made since.
  renewingCheck?: boolean;
  // The account's renewing plan, while it has not ended. `renewsAt` is the
  // next charge; a cancelled plan has none, and `endsAt` is when it stops.
  renewing?: { plan: 'monthly' | 'annual'; amountUsd: number; renewsAt: string | null; endsAt: string | null; unpaid: boolean };
  canCancelRenewal?: boolean;
  canRecover: boolean;
  canStop: boolean;
  weekly: { served: number; left: number; retryAt?: string };
};

// The purchase itself is one screen of its own (/full-access). From here it is
// a link, so the same step is one press from every place that offers it.
const purchaseLink = 'inline-flex items-center justify-center rounded-md bg-chrome px-5 py-3 font-semibold text-white hover:bg-chrome-deep';

// What a free account sees under the day's first action: what full access
// adds, what it costs, and the one step that buys it. The plan's own section
// stays lower down for the detail. `offer` is the plan's own: the price shown
// is the one this account would be asked to pay.
export function FullAccessPrompt({ offer }: { offer?: PlanSummary['offer'] }) {
  return (
    <aside aria-label="Full access" className="mt-12 flex flex-col gap-5 rounded-md border border-rule bg-mist p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <p className="max-w-[60ch] leading-relaxed text-muted">
        <strong className="font-semibold text-ink">You are on the free plan.</strong>{' '}
        {offer === 'renewing'
          ? `You can practice ${weeklyQuestionAllowance}. Full access lifts that limit and adds the eight-hour Step 1 rehearsal with a report by block and subject.`
          : 'Full access opens the full exam day and its report, and study blocks without the weekly allowance.'}{' '}
        {offerPriceSentence(offer)}
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/full-access" className={purchaseLink}>Get full access</Link>
        <Link href="/pricing" className="font-semibold text-chrome underline underline-offset-4">See the plans</Link>
      </div>
    </aside>
  );
}

// `first`: a payment that needs the reader's attention is shown above
// everything else on the dashboard, where it cannot be missed.
export function Plan({ plan, offersLive, accessLive = offersLive, canService, first = false }: { plan: PlanSummary | null; offersLive: boolean; accessLive?: boolean; canService: boolean; first?: boolean }) {
  const resume = offersLive && plan?.canResumeCheckout === true;
  // A renewing plan that will be charged again says when and how much, in
  // place of an end date: its access has none until it is cancelled.
  const renewing = plan?.renewing ?? null;
  const renews = renewing !== null && renewing.renewsAt !== null && !renewing.unpaid;
  // Which check "Check payment status" makes: the one that confirms a payment
  // at Stripe when a page or a renewal is waiting on one, a plain reread otherwise.
  const statusCheck = plan?.onePaymentCheck === true ? <ConfirmPayment />
    : plan?.renewingCheck === true ? <ConfirmPayment kind="renewing" /> : <RefreshPlan />;
  return (
    <section aria-labelledby="your-plan" className={first ? 'mb-12 border-b border-rule pb-10 sm:mb-16 sm:pb-12' : 'border-t border-rule py-10 sm:py-12'}>
      <h2 id="your-plan" className="font-display text-3xl font-medium tracking-tight text-ink">Your plan</h2>
      {!offersLive && <p className="mt-4 max-w-[62ch] leading-relaxed text-muted">New purchases are paused. If you have an existing purchase, its payments and access follow its terms. You can still manage or stop payments.</p>}
      {plan === null ? <div className="mt-4 space-y-4">
        <p className="max-w-[62ch] leading-relaxed text-muted">Your payment details could not be loaded. {canService ? 'You can still try Manage payment, or contact us for help.' : 'Please try again, or contact us for help.'}</p>
        {canService && <div className="flex flex-wrap items-start gap-3">
          <PlanAction action="portal">Manage payment</PlanAction>
          <PlanAction action="cancel">Stop future payments</PlanAction>
        </div>}
        <a href={`mailto:${LEGAL.contactEmail}`} className="inline-block font-semibold text-chrome underline underline-offset-4">Contact support</a>
      </div> : (
        <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-[62ch] space-y-3 leading-relaxed text-muted">
            <p className="font-semibold text-ink">{accessLive ? (plan.full ? 'Full access' : plan.paymentState === 'pending' ? 'Payment pending' : 'Free') : 'Payment settings'}</p>
            {plan.paymentState && <div role="status" className="space-y-3">
              {plan.paymentState === 'pending' && <p>We are waiting for payment confirmation. {plan.initialInvoiceDelay && 'The first payment can take about an hour after checkout. '}{plan.full ? 'Your current access remains available until the date below.' : 'Full access starts after a successful payment.'} You do not need to start another purchase.</p>}
              {plan.paymentState === 'pending' && resume && <p>If you did not finish paying, choose Continue to payment.</p>}
              {plan.paymentState === 'action_required' && <p>Your payment needs your confirmation. {plan.canRecover ? 'Choose Recover payment to finish securely on Stripe.' : 'Open Manage payment to review your payment details, or contact support for help.'}</p>}
              {plan.paymentState === 'failed' && <p>Your payment did not go through. {plan.canRecover && 'Choose Recover payment to pay this invoice. '}{plan.canManage ? 'Use Manage payment to change the card for future payments.' : 'Contact support for help.'}</p>}
              {plan.paymentState === 'stopping' && <p>We are still checking that future payments have stopped. Please try stopping them again. Your account and remaining access stay in place.</p>}
              {plan.paymentState === 'canceled' && <p>Future payments have stopped. Your remaining paid or complimentary access is unchanged.</p>}
              {(plan.paymentState === 'failed' || plan.paymentState === 'action_required') && !plan.canRecover && <a href={`mailto:${LEGAL.contactEmail}`} className="inline-block font-semibold text-chrome underline underline-offset-4">Contact support</a>}
              {plan.paymentState !== 'canceled' && statusCheck}
            </div>}
            {!plan.paymentState && plan.onePaymentCheck === true && !plan.full && <div role="status" className="space-y-3">
              <p>You opened a payment page earlier. If you paid on it, check your payment status and your access will show here. You do not need to pay again.</p>
              <ConfirmPayment />
            </div>}
            {!plan.paymentState && plan.renewingCheck === true && !renewing && !plan.full && <div role="status" className="space-y-3">
              <p>You opened a payment page earlier. If you paid on it, check your payment status and your plan will show here. You do not need to pay again.</p>
              <ConfirmPayment kind="renewing" />
            </div>}
            {plan.full && plan.until && !(renews && plan.source === 'renewing') && <p>Full access until <LocalTime iso={plan.until} kind="date" />.</p>}
            {renewing && renews && <p>Your {renewing.plan === 'monthly' ? 'monthly' : 'annual'} plan renews on <LocalTime iso={renewing.renewsAt!} kind="date" /> at US${renewing.amountUsd}, and each {renewing.plan === 'monthly' ? 'month' : 'year'} after that until you cancel. Cancel renewal before then and you are not charged again.</p>}
            {renewing && renewing.endsAt && <p>Your renewal is cancelled. You will not be charged again.</p>}
            {renewing && renewing.unpaid && <div role="status" className="space-y-3">
              <p>Your renewal payment did not go through, so your plan has not renewed. {plan.canManage && 'Choose Manage payment to check your card. '}If you have paid since, check your payment status.</p>
              {!plan.paymentState && <ConfirmPayment kind="renewing" />}
            </div>}
            {plan.source === 'founding' && plan.full && <p>You are a founding member. There is no reason to pay before your free access ends.</p>}
            {plan.source === 'assistance' && plan.full && <p>Your access is provided through fee assistance.</p>}
            {plan.source === 'promise' && plan.full && <p>Your access has been extended through the first-pass promise.</p>}
            {plan.source === 'one_payment' && plan.full && <p>You paid once for this access. No more payments will be taken.</p>}
            {plan.source === 'stripe' && (plan.full || plan.paymentsLeft < LEGAL.payments.paymentsToCap) && <p>{plan.paymentsLeft === 0 ? 'Every payment in this purchase is complete. No more payments will be taken automatically.' : `${plan.paymentsLeft} ${plan.paymentsLeft === 1 ? 'payment' : 'payments'} left in this purchase.`}</p>}
            {accessLive && !plan.full && <>
              <p>{plan.weekly.left} questions left in your rolling weekly allowance.</p>
              {plan.weekly.retryAt ? <p>You can start another study block on <LocalTime iso={plan.weekly.retryAt} kind="date" /> at <LocalTime iso={plan.weekly.retryAt} kind="time" />.</p> : <p>Questions leave the allowance seven days after their block starts. A block started below the allowance can be finished in full.</p>}
            </>}
            <p>Reports for exam days you have already sat remain available.</p>
            {offersLive && <Link href="/pricing" className="font-semibold text-chrome underline underline-offset-4">See the plans</Link>}
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3">
            {offersLive && plan.canCheckout && <Link href="/full-access" className={purchaseLink}>Get full access</Link>}
            {resume && <Link href="/full-access" className={purchaseLink}>Continue to payment</Link>}
            {canService && plan.canRecover && <PlanAction action="recover">Recover payment</PlanAction>}
            {plan.canManage && <PlanAction action="portal">Manage payment</PlanAction>}
            {canService && plan.canStop && <PlanAction action="cancel">{plan.paymentState === 'stopping' ? 'Retry stopping payments' : 'Stop future payments'}</PlanAction>}
            {canService && plan.canCancelRenewal === true && <CancelRenewal />}
          </div>
        </div>
      )}
    </section>
  );
}
