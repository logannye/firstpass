import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { shownOffer, signupLead } from '@/lib/site/pricing-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardLink } from '@/components/site/DashboardLink';
import { ExamPreview } from '@/components/site/ExamPreview';
import { JsonLd } from '@/components/site/JsonLd';
import { BlueprintChart, DayRuler } from '@/components/site/Charts';
import { SignOut, SiteFooter, SiteHeader, buttonPrimary } from '@/components/site/SiteChrome';
import { ForViewer, SignedInAs } from '@/components/site/Viewer';
import { GUIDES } from '@/lib/site/guides';
import { POSITIONING } from '@/lib/site/positioning';
import { SIGNED_IN } from '@/lib/site/signed-in-copy';
import { siteGraph } from '@/lib/site/structured-data';
import { SITE_URL } from '@/lib/site/url';
import { SignupForm } from './signup/SignupForm';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const TOOLS: [string, string][] = [
  ['Question list', 'Every question in the block runs down the left edge. Unanswered and marked questions stand out, so you can find them before the clock does.'],
  ['The clock', 'Time remaining sits in the bottom corner and counts down at exam pace: 90 seconds a question.'],
  ['Lab values', 'The reference ranges open in a panel beside the question, laid out the way the exam lays them out.'],
  ['Calculator and notes', 'A four-function calculator with memory and square root, and a notes pad, one click away in the header.'],
  ['Highlight, strike out, mark', 'Highlight the stem as you read it, strike out the options you have ruled out, and flag a question to come back to.'],
  ['Text size and contrast', 'Enlarge the text or switch to light-on-dark from Settings, as you can on test day.'],
];

const STUDY: [string, string][] = [
  ['10 questions', '15 minutes'],
  ['20 questions', '30 minutes'],
  ['30 questions', '45 minutes'],
  ['40 questions', '1 hour'],
];

const h2 ='font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.015em] text-ink sm:text-[2.5rem]';
const lede = 'mt-5 max-w-[58ch] text-lg leading-relaxed text-muted';
const inlineLink = 'font-semibold text-chrome underline underline-offset-4 hover:text-chrome-deep';
// The box at the top of the page, and the filled button on the closing band.
const answerBox = 'rounded-md border border-b-[5px] border-chrome bg-white p-6 sm:p-7';
const onChromeButton =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md bg-white px-6 py-3.5 text-base font-semibold text-chrome transition-colors hover:bg-mist';

export default function Home() {
  return (
    <>
      <JsonLd data={siteGraph(SITE_URL, billingOffersLive() ? shownOffer() : 'none')} />
      <SiteHeader />

      <main>
        {/* The top of the page does one thing: it says what this is, and it
            is where an account is made. Two fields and one button, in view
            without a click or a scroll. Everything that could compete with
            that is further down.

            A reader who is already signed in has no use for that form. In
            its place they get a box of the same shape that says which
            account this is and leads to the dashboard (ForViewer draws it on
            the server, so the form is never shown to them first). */}
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:px-8 sm:pt-12">
          <div className="grid gap-8 sm:gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
            <div className="lg:pt-8">
              <h1 className="text-balance font-display text-[2.625rem] font-medium leading-[1.04] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.25rem]">
                {POSITIONING.headline}
              </h1>
              <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-muted sm:mt-6 sm:text-xl sm:leading-relaxed">
                {POSITIONING.promise}
              </p>
            </div>

            <div id="create-account" className="scroll-mt-8">
              <ForViewer
                signedIn={<>
                  <div className={answerBox}>
                    <h2 className="text-xl font-semibold text-ink">{SIGNED_IN.welcome}</h2>
                    <SignedInAs className="mt-1 break-words text-muted" />
                    <div className="mt-6">
                      <DashboardLink className={`${buttonPrimary} w-full`}>{SIGNED_IN.go}</DashboardLink>
                    </div>
                  </div>
                  {/* A form may not sit inside a paragraph, so this line is a div. */}
                  <div className="mt-4 text-[0.9375rem] text-muted">
                    {SIGNED_IN.notYou}{' '}
                    <SignOut className="cursor-pointer font-semibold text-chrome underline-offset-4 hover:underline" />
                  </div>
                </>}
                signedOut={<>
                  {/* Framed like the exam's own answer box: a rule all round and
                      a heavier one underneath. */}
                  <div className={answerBox}>
                    <h2 className="text-xl font-semibold text-ink">Create your account</h2>
                    <p className="mt-1 text-muted">{signupLead(billingLive())}</p>
                    <div className="mt-6">
                      <SignupForm />
                    </div>
                  </div>
                  <p className="mt-4 text-[0.9375rem] text-muted">
                    Already have an account?{' '}
                    <Link href="/login" className="font-semibold text-chrome underline-offset-4 hover:underline">Sign in</Link>
                  </p>
                </>}
              />
            </div>
          </div>

          <div className="mt-14 sm:mt-20">
            <ExamPreview />
            <p className="mt-4 max-w-[70ch] text-sm leading-relaxed text-muted">
              This is the exam screen, working. Choose an answer, strike one out, or mark the question. To use
              the whole screen with the clock running,{' '}
              {/* A plain link: /sample is the exam shell, served by a route
                  handler, and not a page the router can move to. */}
              <a href="/sample" className={inlineLink}>take a five-question sample block</a>
              . It needs no account.
            </p>
            {/* Phones only. The exam shell has one layout, the exam's own,
                and a phone held upright shows it very small. */}
            <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-muted sm:hidden">
              The sample block opens the full exam screen, which is sized for a laptop like the exam itself.
              On a phone, turn it sideways.
            </p>
          </div>
        </section>

        <section className="bg-mist">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28">
            <h2 className={h2}>How you practice is how you test.</h2>
            <div className="max-w-[58ch] text-lg leading-relaxed text-muted sm:text-xl sm:leading-relaxed">
              <p>
                Test day asks two things of you at once. One is the medicine. The other is the exam itself: an
                unfamiliar screen, a clock in the corner, and eight hours of both.
              </p>
              <p className="mt-5">
                firstpass takes care of the second. Practice on the same screen, at the same pace, for the
                same length of day, until it is habit.{' '}
                <span className="text-ink">Then all that is left to think about is the medicine.</span>
              </p>
            </div>
          </div>
        </section>

        <section id="exam-screen" className="scroll-mt-8">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28">
            <div>
              <h2 className={h2}>Every tool is where it will be on test day.</h2>
              <p className={lede}>
                The colors, the type and the dimensions were measured from the exam software itself, not
                estimated. Learn where everything lives now, and on the day your attention goes to the
                questions.
              </p>
              <p className="mt-5">
                <Link href={GUIDES.examScreen.path} className={inlineLink}>{GUIDES.examScreen.link}</Link>
              </p>
            </div>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {TOOLS.map(([term, text]) => (
                <div key={term} className="border-t-2 border-chrome pt-4">
                  <dt className="text-lg font-semibold text-ink">{term}</dt>
                  <dd className="mt-1.5 leading-relaxed text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="exam-day" className="scroll-mt-8 border-t border-rule">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 className={`${h2} max-w-[22ch]`}>Rehearse the whole day, or fit a block between lectures.</h2>

            <div className="mt-14 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
              <div>
                <h3 className="text-xl font-semibold text-ink">Exam day</h3>
                <p className="mt-2 max-w-[58ch] leading-relaxed text-muted">
                  The full eight hours in the current format, on the same clock. No question repeats within
                  the day, your place is saved if you close the tab, and the day ends the way the real one
                  does, with no score on the last screen. When the day is over, your dashboard has its
                  report: how many you got right, block by block and subject by subject, and how you used
                  the clock.
                </p>
                <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                  <Link href={GUIDES.testDay.path} className={inlineLink}>{GUIDES.testDay.link}</Link>
                  <Link href={GUIDES.changes2026.path} className={inlineLink}>{GUIDES.changes2026.link}</Link>
                  <Link href={GUIDES.fullRehearsal.path} className={inlineLink}>{GUIDES.fullRehearsal.link}</Link>
                </p>
                {billingLive() && <p className="mt-3 text-sm leading-relaxed text-muted">Full exam days require {billingOffersLive()
                  ? <Link href="/pricing" className="font-semibold text-chrome underline underline-offset-4">full access</Link> : 'full access'}.</p>}
                <div className="mt-8"><DayRuler /></div>
              </div>

              <div>
                <h3 className="text-xl font-semibold text-ink">Study block</h3>
                <p className="mt-2 max-w-[46ch] leading-relaxed text-muted">
                  Practice the organ system or subject you’re covering in class, or choose a mixed block.
                  See feedback after each question or save it until the end. Every finished block has a score and answer key.
                  {billingLive() && <> The free plan includes 100 study questions a week.</>}
                </p>
                <table className="mt-8 w-full border-collapse text-left">
                  <thead className="sr-only"><tr><th>Block length</th><th>Time allowed</th></tr></thead>
                  <tbody>
                    {STUDY.map(([size, time]) => (
                      <tr key={size} className="border-t border-rule last:border-b">
                        <th scope="row" className="py-3 font-semibold text-ink">{size}</th>
                        <td className="py-3 text-right tabular-nums text-muted">{time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section id="question-bank" className="scroll-mt-8 bg-mist">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28">
            <div>
              <h2 className={h2}>Original questions, weighted like the exam.</h2>
              <p className={lede}>
                Step 1 publishes how much of the exam comes from each organ system. The bank is built to
                those ranges, and a 40-question block is dealt to them too, so a block feels like a slice
                of the exam and not a topic quiz.
              </p>
              <p className="mt-4 max-w-[58ch] text-lg leading-relaxed text-muted">
                Every question is a clinical vignette with one best answer, written in the form of the
                exam&rsquo;s own sample questions. That includes lab tables, graphs, and the tables that ask
                which set of changes you would expect.
              </p>
            </div>
            <BlueprintChart />
          </div>
        </section>

        <section className="on-chrome bg-chrome text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
            <div>
              <h2 className="font-display text-[2.25rem] font-medium leading-[1.08] tracking-[-0.015em] sm:text-5xl">
                Walk in having done this before.
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/80">
                <ForViewer signedIn={SIGNED_IN.nextBlock} signedOut="Create an account and take your first block today." />
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <ForViewer
                signedIn={<DashboardLink className={onChromeButton}>{SIGNED_IN.go}</DashboardLink>}
                signedOut={<>
                  <Link href="/signup" className={onChromeButton}>
                    Create account
                  </Link>
                  <a href="/sample" className="whitespace-nowrap text-base font-semibold text-white underline underline-offset-4 hover:text-white/80">
                    Try a sample block
                  </a>
                </>}
              />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
