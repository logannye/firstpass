import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import Link from 'next/link';
import { GuidePage, guideRow, guideTable, guideTd, guideTh, type GuideSection } from '@/components/site/Guide';
import { GUIDES, NBME_SELF_ASSESSMENTS, USMLE_STEP1_MATERIALS, guideMetadata } from '@/lib/site/guides';
import { guideClosing } from '@/lib/site/pricing-copy';

export const generateMetadata = guideMetadata(GUIDES.fullRehearsal);

// How to take the whole Step 1 day once before it counts, for someone who
// searched for a full-length practice exam or a test-day simulation. Those
// are the words people type, so the description and one sentence of the
// opening carry them (docs/POSITIONING.md, "Words"). firstpass calls it a
// rehearsal, here and everywhere else, and test/unit/guides.test.mjs holds
// the page to that.
//
// Statements about the exam, each read on 2026-11-16. The format is the one
// at usmle.org/step-exams/step-1. That there is a block clock and a day
// clock, and that break time is one total spent between blocks, is from
// usmle.org/what-to-know/exam-day-information/break-time. What the USMLE and
// the NBME offer for practice: the tutorial, the sample test questions and
// the practice session "at Prometric to become more familiar with a real test
// center environment" at usmle.org/exam-resources/step-1-materials; that the
// session is for registered examinees, for a fee, and that the exam gives
// laminated writing surfaces and a marker at an assigned testing station, at
// usmle.org/common-questions; and the Comprehensive Basic Science
// Self-Assessment, "for students planning to take the USMLE Step 1", to
// "evaluate your readiness", at nbme.org/examinees/self-assessments. That
// the NBME co-sponsors the USMLE is the USMLE's own phrase, in its notice of
// 2026-05-14. test/unit/guide-pages.test.mjs holds the sentences a review
// found had said more than these pages do.
//
// The steps under "How to run one" are this page's suggestions, not the
// exam's rules, and the section says so before it gives them.

const MATCH: [string, string][] = [
  ['The screen', 'The question list, both clocks and every tool, where the exam has them.'],
  ['The blocks', '14 blocks of 30 minutes, with up to 20 questions in each. A block that is closed stays closed.'],
  ['Break time', 'One pool of at least 55 minutes, spent between blocks. It grows when you finish early.'],
  ['The tutorial', '5 minutes at the start, optional. What you do not use is added to your breaks.'],
  ['The day', '8 hours from the first screen to the last.'],
  ['The end', 'A last screen with no score on it.'],
];

const KINDS: [string, string][] = [
  [
    'The USMLE’s tutorial and sample questions',
    'The USMLE’s own sample test questions, in its own test software, on its site. A look at how the exam asks and how its screen works.',
  ],
  [
    'A practice session at a test center',
    'The test center itself. The USMLE offers registered examinees a practice session at a Prometric test center, for a fee, to become familiar with the place.',
  ],
  [
    'The NBME’s self-assessment',
    'A reading of your readiness. The NBME, which co-sponsors the USMLE, sells the Comprehensive Basic Science Self-Assessment for students planning to take Step 1.',
  ],
  ['A question bank', 'Learning the medicine, question by question, with explanations.'],
  ['firstpass', 'The day itself: the screen, the pace and the full eight hours, with original questions.'],
];

const sections: GuideSection[] = [
  {
    id: 'what-to-match',
    title: 'What a rehearsal has to match',
    body: (
      <>
        <p>
          A rehearsal is worth what it matches. These are the parts of the day that can be matched at a
          desk.
        </p>
        <table className={guideTable}>
          <thead className="sr-only"><tr><th>Part of the day</th><th>What to match</th></tr></thead>
          <tbody>
            {MATCH.map(([name, value]) => (
              <tr key={name} className={guideRow}>
                <th scope="row" className={`${guideTh} w-[7.5rem] sm:w-[10rem]`}>{name}</th>
                <td className={guideTd}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          These numbers are the format for exams taken on or after May 14, 2026. If what you have read
          says seven blocks of an hour:{' '}
          <Link href={GUIDES.changes2026.path}>what changed in 2026</Link>.
        </p>
        <p>
          Where each tool sits: <Link href={GUIDES.examScreen.path}>the exam screen, tool by tool</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'what-each-is-for',
    title: 'What each kind of practice is for',
    body: (
      <>
        <p>Each of these does a different job, and none of them does another&rsquo;s.</p>
        <table className={guideTable}>
          <thead className="sr-only"><tr><th>Kind of practice</th><th>What it is for</th></tr></thead>
          <tbody>
            {KINDS.map(([name, value]) => (
              <tr key={name} className={guideRow}>
                <th scope="row" className={`${guideTh} w-[9.5rem] sm:w-[13rem]`}>{name}</th>
                <td className={guideTd}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The first three come from the people who run the exam. Use them. The tutorial, the sample
          questions and the practice session are on{' '}
          <a href={USMLE_STEP1_MATERIALS}>the USMLE&rsquo;s Step 1 materials page</a>, and the
          self-assessment is on <a href={NBME_SELF_ASSESSMENTS}>the NBME&rsquo;s site</a>.
        </p>
        <p>
          A question bank is for learning the medicine, and the self-assessment is for judging your
          readiness. A rehearsal makes the day itself familiar.
        </p>
      </>
    ),
  },
  {
    id: 'how-to-run-one',
    title: 'How to run one',
    body: (
      <>
        <p>These are suggestions, not rules of the exam.</p>
        <ol>
          <li>Choose a day with eight free hours. If you have an appointment, start at its hour.</li>
          <li>Sit at a desk, at a laptop or a desktop computer. The exam is taken at a testing station in a test center.</li>
          <li>
            Decide where your breaks go before you start. One plan that uses all 55 minutes is in{' '}
            <Link href={`${GUIDES.testDay.path}#hour-by-hour`}>the test day, hour by hour</Link>.
          </li>
          <li>
            Take the fourteen blocks in order. When a block&rsquo;s time is up, or you close it, do not go
            back to it.
          </li>
          <li>Leave the screen for your breaks, and eat when you plan to eat on the day.</li>
          <li>
            For notes and arithmetic, the exam gives you laminated writing surfaces and a marker. A sheet
            of paper and a pen is close enough.
          </li>
          <li>Stop when the eight hours are up, as the day does.</li>
        </ol>
      </>
    ),
  },
  {
    id: 'afterwards',
    title: 'What to look at afterwards',
    body: (
      <>
        <p>
          The count of right answers is the least of it. A whole day tells you what a single block
          cannot: which block you tired in, where your break plan held and where it did not, and whether
          you reached the end of a block short of time or with minutes to spare.
        </p>
        <p>Write those down the same evening. They are what you change before the next one.</p>
      </>
    ),
  },
  {
    id: 'on-firstpass',
    title: 'A full rehearsal on firstpass',
    body: (
      <>
        <p>
          Exam day on firstpass runs the format above in full: the optional tutorial, fourteen 30-minute
          blocks of 20 questions, 55 minutes of break time that grows when you finish early, eight hours
          on the clock, and a last screen with no score on it. When the day is over, your dashboard has
          its report: how many you got right, block by block and subject by subject, and how you used the
          clock.
        </p>
        <p>
          No question repeats within the day, and your place is saved if you close the tab.
          {billingLive() && <> Full exam days require {billingOffersLive() ? <Link href="/pricing">full access</Link> : 'full access'}.</>}
        </p>
        <h3>A shorter rehearsal</h3>
        <p>
          For a shorter rehearsal, choose a 20-question mixed study block on the same screen. The clock
          gives you 30 minutes. Between lectures you can choose an organ system or subject instead.
          {billingLive() && <> The free plan includes 100 study questions a week.</>} To see the screen first, the five-question{' '}
          {/* A plain link: /sample is the exam shell, served by a route
              handler, and not a page the router can move to. */}
          <a href="/sample">sample block</a> needs no account.
        </p>
      </>
    ),
  },
];

export default function RehearsalGuide() {
  return (
    <GuidePage
      guide={GUIDES.fullRehearsal}
      title="A full Step 1 rehearsal, step by step"
      lede="A full rehearsal is the whole Step 1 day, taken once before the day that counts: fourteen 30-minute blocks, your own break plan, eight hours on the clock. You may have seen it called a full-length practice exam or a test-day simulation. Here is what it has to match, what each kind of practice is for, and how to run one."
      sections={sections}
      close={{
        title: 'Take the whole day once before it counts.',
        text: guideClosing(billingLive(), billingOffersLive()),
      }}
    />
  );
}
