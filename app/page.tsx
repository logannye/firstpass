import type { Metadata } from 'next';
import Link from 'next/link';
import { ExamPreview } from '@/components/site/ExamPreview';
import { BlueprintChart, DayRuler } from '@/components/site/Charts';
import { SiteFooter, SiteHeader, buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';
import { SITE_URL } from '@/lib/site/url';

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
      description: 'Step 1 practice on the exam screen.',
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

const h2 = 'font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.015em] text-ink sm:text-[2.5rem]';
const lede = 'mt-5 max-w-[58ch] text-lg leading-relaxed text-muted';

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
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-16">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
            <h1 className="font-display text-[2.625rem] font-medium leading-[1.04] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.5rem]">
              Practice Step 1 on the screen you&rsquo;ll test on.
            </h1>
            <div className="lg:pb-2">
              <p className="max-w-[46ch] text-lg leading-relaxed text-muted">
                firstpass rebuilds the Step 1 exam software in your browser, down to the timer, the question
                list and the lab values panel, and fills it with original questions weighted to the published
                content outline.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-2">
                <Link href="/signup" className={buttonPrimary}>Create account</Link>
                {/* A plain link: /sample is the exam shell, served by a route
                    handler, and not a page the router can move to. */}
                <a href="/sample" className={buttonQuiet}>Try a sample block</a>
              </div>
              {/* Phones only. The exam shell has one layout, the exam's own,
                  and a phone held upright shows it very small. */}
              <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-muted sm:hidden">
                The sample block opens the full exam screen, which is sized for a laptop like the exam
                itself. On a phone, turn it sideways.
              </p>
            </div>
          </div>

          <div className="mt-12 sm:mt-16">
            <ExamPreview />
            <p className="mt-4 max-w-[70ch] text-sm leading-relaxed text-muted">
              A working sample of the exam screen. Choose an answer, strike one out, or mark the question.
              To use the whole screen with the clock running,{' '}
              <a href="/sample" className="font-semibold text-chrome underline underline-offset-4 hover:text-chrome-deep">
                sit a five-question sample block
              </a>
              . It needs no account.
            </p>
          </div>
        </section>

        <section id="exam-screen" className="scroll-mt-8 border-t border-rule">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28">
            <div>
              <h2 className={h2}>Every tool is where it will be on test day.</h2>
              <p className={lede}>
                The software is part of the exam. Learn where everything lives now, and on the day your
                attention goes to the questions.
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

        <section id="exam-day" className="scroll-mt-8">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 className={`${h2} max-w-[22ch]`}>Rehearse the whole day, or fit a block between lectures.</h2>

            <div className="mt-14 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
              <div>
                <h3 className="text-xl font-semibold text-ink">Exam day</h3>
                <p className="mt-2 max-w-[58ch] leading-relaxed text-muted">
                  The full eight hours in the current format. No question repeats, your place is saved if
                  you close the tab, and the day ends the way the real one does: without a score.
                </p>
                <div className="mt-8"><DayRuler /></div>
              </div>

              <div>
                <h3 className="text-xl font-semibold text-ink">Study block</h3>
                <p className="mt-2 max-w-[46ch] leading-relaxed text-muted">
                  One timed block at exam pace. End it to see your score and the answer key.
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

        <section className="on-chrome bg-chrome text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
            <div>
              <h2 className="font-display text-[2.25rem] font-medium leading-[1.08] tracking-[-0.015em] sm:text-5xl">
                Walk in having done this before.
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/80">
                Create an account and sit your first block today.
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
