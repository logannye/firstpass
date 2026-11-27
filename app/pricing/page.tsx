import type { Metadata, ResolvingMetadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { annualReferralOffered, billingOffersLive } from '@/lib/billing/runtime';
import { LEGAL } from '@/lib/site/legal';
import {
  accessSentence, priceSentence,
  onePaymentAccessSentence, onePaymentPriceSentence, onePaymentRefundLine, plansDescription, shownOffer,
  renewingAccessSentence, renewingPriceSentence, renewingRefundLine,
} from '@/lib/site/pricing-copy';
import { pageMetadata } from '@/lib/site/page-metadata';
import { SiteFooter, SiteHeader, buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';
import { Mark } from '@/components/site/Wordmark';
import { SIGNED_IN } from '@/lib/site/signed-in-copy';
import { ForPlan } from './PlanHeld';

// The page's own line in a search result names the exam and carries the price
// of the offer shown. While nothing is on sale the page answers "not found"
// (below), and that answer's tags must not carry a price, so it gets none.
export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Metadata | Promise<Metadata> {
  if (!billingOffersLive()) return {};
  return pageMetadata({ path: '/pricing', title: 'Plans', description: plansDescription(shownOffer()) }, parent);
}
export const dynamic = 'force-dynamic';

// Two plans, one button each, and the price in one line. Everything a buyer
// may want to check before paying is still on the page, folded under its own
// heading, so the first screen is the choice and nothing else. The purchase
// itself is /full-access, which sends a visitor without an account to make
// one and brings them back.
//
// Each card puts its button straight after its price, above what the plan
// includes, so the price and the button share the first screen. On a phone
// the cards stack and full access is shown first (CSS order only: the page
// still reads Free, then Full access, to a screen reader).
//
// A reader who is signed in is not invited to make an account, or sold what
// they have. The card for the plan they hold says it is theirs, with the
// site's mark beside it: the exam's radio button, filled in
// (components/site/Wordmark.tsx). Which plan that is comes from ./PlanHeld.tsx.
const held = 'flex items-center gap-2.5 font-semibold text-ink';
const heldMark = 'h-[1.05rem] w-[1.05rem] shrink-0 text-chrome';
const fold = 'group py-4';
const foldTitle = 'cursor-pointer font-semibold text-ink marker:text-muted';
const foldBody = 'mt-3 max-w-[68ch] space-y-3 leading-relaxed text-muted';

export default function Pricing() {
  if (!billingOffersLive()) notFound();
  // What a new buyer is offered: a renewing monthly or annual plan, or one
  // payment, while the server's switch for it is on (lib/billing/runtime.ts),
  // the earlier monthly purchase otherwise. Every heading keeps its place, and
  // says what is true of the offer shown.
  const offer = shownOffer();
  const onePayment = offer === 'one_payment';
  const renewing = offer === 'renewing';
  // The button a visitor, and a reader on the free plan, is offered. It leads
  // a signed-in reader straight to the purchase (app/full-access).
  const purchase = <>
    <Link href="/full-access" className={`${buttonPrimary} w-full sm:w-auto`}>Get full access</Link>
    {renewing
      ? <p className="mt-3 text-sm leading-relaxed text-muted">{renewingRefundLine()}</p>
      : onePayment
      ? <p className="mt-3 text-sm leading-relaxed text-muted">{onePaymentRefundLine()}</p>
      : <p className="mt-3 text-sm leading-relaxed text-muted">Stop any time. Any payment is refunded in full if you ask within {LEGAL.payments.refundDays} days of it.</p>}
  </>;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-14">
        <h1 className="text-balance font-display text-[2.5rem] font-medium leading-[1.06] tracking-[-0.02em] text-ink sm:text-6xl">
          <span className="block">Practice through medical school.</span>{' '}
          <span className="block">Rehearse the whole day.</span>
        </h1>
        <p className="mt-5 max-w-[58ch] text-lg leading-relaxed text-muted">Start with timed Step 1 questions on the subjects you’re studying. Full access lets you practice beyond the weekly allowance and rehearse the eight-hour exam day. No card needed to start.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <section aria-labelledby="free-plan" className="rounded-md border border-rule p-7 sm:p-9">
            <h2 id="free-plan" className="font-display text-3xl font-medium text-ink">Free</h2>
            <p className="mt-4 text-lg text-ink">100 questions a week</p>
            <ForPlan
              signedOut={
                <div className="mt-4">
                  <Link href="/signup" className={`${buttonQuiet} !px-0`}>Create a free account</Link>
                </div>
              }
              free={<p className={`mt-4 py-3 ${held}`}><Mark className={heldMark} />{SIGNED_IN.currentPlan}</p>}
              // Neither has an action here: one holds more than this plan, and
              // the other's plan could not be read. The header leads to the
              // dashboard for both.
              full={null}
              unknown={null}
            />
            <ul className="mt-5 space-y-3 border-t border-rule pt-6 leading-relaxed text-muted">
              <li>Timed study blocks with mixed questions or a focus on an organ system or subject.</li>
              <li>Answer feedback after each question or at the end of the block.</li>
              <li>Your scores, missed questions and progress by subject on your dashboard.</li>
            </ul>
          </section>
          <section aria-labelledby="full-plan" className="order-first rounded-md border-2 border-chrome p-7 sm:p-9 md:order-none">
            <h2 id="full-plan" className="font-display text-3xl font-medium text-ink">Full access</h2>
            {renewing ? <>
              <p className="mt-4 text-lg font-semibold text-chrome">{renewingPriceSentence()}</p>
              <p className="mt-3 leading-relaxed text-muted">{renewingAccessSentence()}</p>
            </> : onePayment ? <>
              <p className="mt-4 text-lg font-semibold text-chrome">{onePaymentPriceSentence()}</p>
              <p className="mt-3 leading-relaxed text-muted">{onePaymentAccessSentence()}</p>
            </> : <>
              <p className="mt-4 text-lg font-semibold text-chrome">{priceSentence()}</p>
              <p className="mt-3 leading-relaxed text-muted">{accessSentence()}</p>
            </>}
            <div className="mt-6">
              <ForPlan
                signedOut={purchase}
                free={purchase}
                unknown={purchase}
                full={<>
                  <p className={held}><Mark className={heldMark} />{SIGNED_IN.haveFull}</p>
                  <div className="mt-1">
                    <Link href="/dashboard#your-plan" className={`${buttonQuiet} !px-0`}>{SIGNED_IN.seePlan}</Link>
                  </div>
                </>}
              />
            </div>
            <ul className="mt-6 space-y-3 border-t border-rule pt-6 leading-relaxed text-muted">
              {renewing ? <>
                <li>Study blocks with no weekly allowance.</li>
                <li>The full exam day and a report when it is over.</li>
              </> : <>
                <li>The full exam day and a report when it is over.</li>
                <li>Study blocks without the weekly allowance.</li>
              </>}
              <li>Your dashboard and every feature of the free plan.</li>
            </ul>
          </section>
        </div>
        {renewing && annualReferralOffered() && <p className="mt-6 max-w-prose text-sm leading-relaxed text-muted">
          Refer a classmate who buys an eligible annual plan. They get US$10 back and you earn US$20. The first ten eligible purchases qualify.{' '}
          <Link href="/refer" className="font-semibold text-chrome underline underline-offset-4">Get your referral link</Link>{' · '}
          <Link href="/terms#annual-referrals" className="font-semibold text-chrome underline underline-offset-4">Referral details</Link>
        </p>}
        <section aria-labelledby="plan-details" className="mt-14 max-w-3xl">
          <h2 id="plan-details" className="font-display text-2xl font-medium text-ink">The details</h2>
          <div className="mt-4 divide-y divide-rule border-y border-rule">
            <details className={fold}>
              <summary className={foldTitle}>{renewing ? 'Renewal and cancelling' : onePayment ? 'When your access ends' : 'Stop any time'}</summary>
              {renewing ? <div className={foldBody}>
                <p>A new monthly plan is US${LEGAL.payments.monthlyUsd} when you buy and US${LEGAL.payments.monthlyUsd} each month after that. An annual plan is US${LEGAL.payments.annualUsd} when you buy and US${LEGAL.payments.annualUsd} each year after that. Each renews until you cancel. If you subscribed at US${LEGAL.payments.previousAnnualUsd} a year, your plan continues at that price until you cancel.</p>
                <p>Cancel any time with Cancel renewal on your dashboard. You are not charged again, and you keep full access to the end of the month or year you have paid for. You then return to the free plan unless other paid or complimentary access remains.</p>
                <p>Reports for days you have already sat stay yours, whether or not you have full access. A day already in progress can be finished.</p>
              </div> : onePayment ? <div className={foldBody}>
                <p>Your full access runs for {LEGAL.payments.onePaymentDays} days from your payment. Nothing renews and no further payment is taken.</p>
                <p>After those days end, you can buy again if you wish. A new purchase never starts automatically. You return to the free plan when no paid or complimentary access remains.</p>
                <p>Reports for days you have already sat stay yours, whether or not you have full access. A day already in progress can be finished.</p>
              </div> : <div className={foldBody}>
                <p>Choose Stop future payments on your dashboard. You keep all access you have already paid for and any complimentary access. An unfinished purchase keeps its payment count if you choose to resume it later.</p>
                <p>After the {LEGAL.payments.paidUpDays} days from a completed purchase end, you can choose to buy again on the same terms. A new purchase never starts automatically. You return to the free plan only when no paid or complimentary access remains.</p>
                <p>Reports for days you have already sat stay yours, whether or not you are paying. A day already in progress can be finished.</p>
              </div>}
            </details>
            <details className={fold}>
              <summary className={foldTitle}>{renewing ? `A full refund of your first payment within ${LEGAL.payments.refundDays} days` : `A full refund within ${LEGAL.payments.refundDays} days`}</summary>
              <div className={foldBody}>
                {renewing
                  ? <p>Ask within {LEGAL.payments.refundDays} days of your first payment and we refund it in full. Your plan and the full access it bought end when it is refunded. The refund covers the first payment only: a renewal payment is not refunded. Write to <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-chrome underline underline-offset-4">{LEGAL.contactEmail}</a>.</p>
                  : onePayment
                  ? <p>Ask within {LEGAL.payments.refundDays} days of your payment and we refund it in full. The full access it bought ends when it is refunded. Write to <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-chrome underline underline-offset-4">{LEGAL.contactEmail}</a>.</p>
                  : <p>Ask within {LEGAL.payments.refundDays} days of any payment and we refund it in full. A refunded payment no longer counts toward the last one. Write to <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-chrome underline underline-offset-4">{LEGAL.contactEmail}</a>.</p>}
              </div>
            </details>
            {/* The further year belongs to the two earlier purchases. A
                renewing plan does not carry it, so it is not offered beside one. */}
            {!renewing && <details className={fold}>
              <summary className={foldTitle}>More time if you sit Step 1 and do not pass</summary>
              <div className={foldBody}>
                {onePayment
                  ? <p>If you have paid for full access, sit Step 1 and do not pass, write to us for a further year of full access free. This gives you more time; it does not promise a result.</p>
                  : <p>If you have made every payment, sit Step 1 and do not pass, write to us for a further year of full access free. This gives you more time; it does not promise a result.</p>}
              </div>
            </details>}
            <details className={fold}>
              <summary className={foldTitle}>Fee assistance</summary>
              <div className={foldBody}>
                <p>Students receiving AAMC fee assistance can ask for two years free. Your word is enough. Write to <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-chrome underline underline-offset-4">{LEGAL.contactEmail}</a>.</p>
              </div>
            </details>
            <details className={fold}>
              <summary className={foldTitle}>How the weekly allowance is counted</summary>
              <div className={foldBody}>
                <p>The allowance covers study questions served in the last seven days, including abandoned blocks. A block started below it can be finished in full.</p>
              </div>
            </details>
            <details className={fold}>
              <summary className={foldTitle}>Founding members</summary>
              <div className={foldBody}>
                <p>Accounts created before paid plans began have a year of full access free from that date. Founding members have no reason to pay before that access ends. The dashboard shows your date.</p>
              </div>
            </details>
          </div>
          <p className="mt-6 text-sm leading-relaxed text-muted">The daily fair-use limit applies to both plans. See the <Link href="/terms#paid-plans" className="underline underline-offset-4">paid-plan terms</Link>.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
