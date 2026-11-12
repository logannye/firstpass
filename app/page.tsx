import type { Metadata } from 'next';
import Link from 'next/link';
import { ExamPreview } from '@/components/site/ExamPreview';
import { BlueprintChart, DayRuler } from '@/components/site/Charts';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { GUIDES } from '@/lib/site/guides';
import { POSITIONING } from '@/lib/site/positioning';
import { SITE_URL } from '@/lib/site/url';
import { SignupForm } from './signup/SignupForm';

export const metadata: Metadata = { alternates: { canonical: '/' } };

// What a search engine is told the site is, in the vocabulary it reads
// (schema.org). Only what is true today: a name, an address and a mark. No
// price, rating or review is claimed, because there is none.
const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'firstpass',
      description: POSITIONING.tagline,
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'firstpass',
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
    },
  ],
};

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

// What a careful reader asks before trusting the word "exact": where it stops.
// Each answer is held to the product by the README's own list of what is and
// is not replicated.
const ANSWERS: [string, string][] = [
  ['Is this the real exam software?', 'No. firstpass is an independent rebuild, measured from the exam software so that the screen, the tools and the timing match. It is not affiliated with or endorsed by the FSMB or the NBME.'],
  ['Are these real Step 1 questions?', 'No. Real exam questions are confidential. Every question here is original, written in the form of the exam’s published sample questions and weighted to its published content outline.'],
  ['What does it cost?', 'Nothing. Create an account with an email address and a password, and start a block. There is no card to enter.'],
  ['Why is there no score at the end of an exam day?', 'Because test day does not give you one either. A study block does: end it and you see your score and the answer key.'],
  ['Can I practice on my phone?', 'You can look, but practice on a laptop or a desktop. The exam screen has one layout, the exam’s own, and test day is not on a phone.'],
];

const h2 = 'font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.015em] text-ink sm:text-[2.5rem]';
const lede = 'mt-5 max-w-[58ch] text-lg leading-relaxed text-muted';
const inlineLink = 'font-semibold text-chrome underline underline-offset-4 hover:text-chrome-deep';

export default function Home() {
  return (
    <>
      {/* A data block, not a program: nothing here runs. `<` is escaped so no
          value could ever close the tag. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, '\\u003c') }}
      />
      <SiteHeader />

      <main>
        {/* The top of the page does one thing: it says what this is, and it
            is where an account is made. Two fields and one button, in view
            without a click or a scroll. Everything that could compete with
            that is further down. */}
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
              {/* Framed like the exam's own answer box: a rule all round and
                  a heavier one underneath. */}
              <div className="rounded-md border border-b-[5px] border-chrome bg-white p-6 sm:p-7">
                <h2 className="text-xl font-semibold text-ink">Create your account</h2>
                <p className="mt-1 text-muted">Free. No card needed.</p>
                <div className="mt-6">
                  <SignupForm />
                </div>
              </div>
              <p className="mt-4 text-[0.9375rem] text-muted">
                Already have an account?{' '}
                <Link href="/login" className="font-semibold text-chrome underline-offset-4 hover:underline">Sign in</Link>
              </p>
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
                  The full eight hours in the current format, on the same clock. No question repeats, your
                  place is saved if you close the tab, and the day ends the way the real one does: without a
                  score.
                </p>
                <p className="mt-4">
                  <Link href={GUIDES.testDay.path} className={inlineLink}>{GUIDES.testDay.link}</Link>
                </p>
                <div className="mt-8"><DayRuler /></div>
              </div>

              <div>
                <h3 className="text-xl font-semibold text-ink">Study block</h3>
                <p className="mt-2 max-w-[46ch] leading-relaxed text-muted">
                  One timed block at exam pace, on the same screen. End it to see your score and the answer
                  key.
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

        <section id="answers" className="scroll-mt-8">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28">
            <h2 className={h2}>What it is, and what it isn&rsquo;t.</h2>
            <dl className="divide-y divide-rule border-y border-rule">
              {ANSWERS.map(([question, answer]) => (
                <div key={question} className="py-6">
                  <dt className="text-lg font-semibold text-ink">{question}</dt>
                  <dd className="mt-1.5 max-w-[62ch] leading-relaxed text-muted">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="on-chrome bg-chrome text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
            <div>
              <h2 className="font-display text-[2.25rem] font-medium leading-[1.08] tracking-[-0.015em] sm:text-5xl">
                Walk in having done this before.
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/80">
                Create an account and take your first block today.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md bg-white px-6 py-3.5 text-base font-semibold text-chrome transition-colors hover:bg-mist"
              >
                Create account
              </Link>
              <a href="/sample" className="whitespace-nowrap text-base font-semibold text-white underline underline-offset-4 hover:text-white/80">
                Try a sample block
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
