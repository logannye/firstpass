import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { billingOffersLive } from '@/lib/billing/runtime';
import { LEGAL } from '@/lib/site/legal';
import { accessSentence, priceSentence, currencyDisclosure } from '@/lib/site/pricing-copy';
import { SiteFooter, SiteHeader, buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';

export const metadata: Metadata = { title: 'Plans', alternates: { canonical: '/pricing' } };
export const dynamic = 'force-dynamic';

export default function Pricing() {
  if (!billingOffersLive()) notFound();
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-12 sm:px-8 sm:pb-28 sm:pt-20">
        <h1 className="max-w-[18ch] text-balance font-display text-5xl font-medium leading-[1.05] tracking-tight text-ink sm:text-6xl">Practice through medical school. Rehearse the whole day.</h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-muted">Start free, with no card. Choose full access when you want to rehearse the full exam day.</p>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <section aria-labelledby="free-plan" className="rounded-md border border-rule p-7 sm:p-9">
            <h2 id="free-plan" className="font-display text-3xl font-medium text-ink">Free</h2>
            <p className="mt-4 text-lg text-ink">100 questions a week</p>
            <ul className="mt-6 space-y-3 leading-relaxed text-muted">
              <li>Timed study blocks with your score and answer key.</li>
              <li>Your dashboard and progress by subject.</li>
              <li>A sample block without an account.</li>
            </ul>
            <p className="mt-6 text-sm leading-relaxed text-muted">The allowance covers study questions served in the last seven days, including abandoned blocks. A block started below it can be finished in full.</p>
            <Link href="/signup" className={`${buttonQuiet} mt-6 !px-0`}>Create a free account</Link>
          </section>
          <section aria-labelledby="full-plan" className="rounded-md border-2 border-chrome p-7 sm:p-9">
            <h2 id="full-plan" className="font-display text-3xl font-medium text-ink">Full access</h2>
            <p className="mt-4 text-lg font-semibold text-chrome">{priceSentence()}</p>
            <p className="mt-3 leading-relaxed text-muted">{accessSentence()}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted">{currencyDisclosure()}</p>
            <ul className="mt-6 space-y-3 leading-relaxed text-muted">
              <li>The full exam day and a report when it is over.</li>
              <li>Study blocks without the weekly allowance.</li>
              <li>Your dashboard and every feature of the free plan.</li>
            </ul>
            <Link href="/dashboard" className={`${buttonPrimary} mt-7`}>Get full access</Link>
          </section>
        </div>
        <div className="mt-12 grid gap-10 border-t border-rule pt-10 md:grid-cols-2">
          <section aria-labelledby="stop-payment">
            <h2 id="stop-payment" className="font-display text-2xl font-medium text-ink">Stop any time</h2>
            <p className="mt-3 leading-relaxed text-muted">Choose Stop future payments on your dashboard. You keep all access you have already paid for and any complimentary access. An unfinished purchase keeps its payment count if you choose to resume it later.</p>
            <p className="mt-3 leading-relaxed text-muted">After the {LEGAL.payments.paidUpDays} days from a completed purchase end, you can choose to buy again on the same terms. A new purchase never starts automatically. You return to the free plan only when no paid or complimentary access remains.</p>
            <p className="mt-3 leading-relaxed text-muted">Reports for days you have already sat stay yours, whether or not you are paying. A day already in progress can be finished.</p>
          </section>
          <section aria-labelledby="refund-promise">
            <h2 id="refund-promise" className="font-display text-2xl font-medium text-ink">Time to decide, time to try again</h2>
            <p className="mt-3 leading-relaxed text-muted">Ask within {LEGAL.payments.refundDays} days of any payment and we refund it in full. A refunded payment no longer counts toward the last one.</p>
            <p className="mt-3 leading-relaxed text-muted">If you have made every payment, sit Step 1 and do not pass, write to us for a further year of full access free. This gives you more time; it does not promise a result.</p>
            <p className="mt-3 leading-relaxed text-muted">Students receiving AAMC fee assistance can ask for two years free. Your word is enough.</p>
            <a href={`mailto:${LEGAL.contactEmail}`} className="mt-4 inline-block font-semibold text-chrome underline underline-offset-4">{LEGAL.contactEmail}</a>
          </section>
        </div>
        <p className="mt-10 max-w-[68ch] leading-relaxed text-muted">Accounts created before paid plans begin receive a year of full access free from that date. Founding members have no reason to pay before that access ends. The dashboard shows your date.</p>
        <p className="mt-4 text-sm leading-relaxed text-muted">The daily fair-use limit applies to both plans. See the <Link href="/terms#paid-plans" className="underline underline-offset-4">paid-plan terms</Link>.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
