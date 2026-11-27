import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import Link from 'next/link';
import { GuidePage, guideRow, guideTable, guideTd, guideTh, type GuideSection } from '@/components/site/Guide';
import {
  GUIDES, USMLE_2026_CHANGE, USMLE_STEP1_FORMAT, USMLE_STEP1_MATERIALS, guideMetadata,
} from '@/lib/site/guides';
import { guideClosing } from '@/lib/site/pricing-copy';

export const generateMetadata = guideMetadata(GUIDES.changes2026);

// What changed in Step 1 on May 14, 2026, for someone who searched for the
// new format, or who was told "seven blocks" and wants to know whether that
// is still true. Every statement about the exam here was read on 2026-11-16
// at the USMLE's own pages: its Step 1 page, which gives both formats side by
// side; its notice of 2026-05-14 that the new software is in place; its
// notice of 2026-03-10, which has the table of old and new and its advice on
// preparing (the first announcement was a notice of 2026-02-05); its sample
// test questions page; and its page on break time, which says breaks are the
// time spent between blocks. The words are this page's own, and they say no
// more than those pages do: the pull request that added the page lists the
// source of each fact, and test/unit/guide-pages.test.mjs holds the sentences
// a review found had said more.
//
// The "now" column is also the day firstpass runs. test/unit/guides.test.mjs
// holds the two together, so a change to one without the other fails there.

const CHANGES: [string, string, string][] = [
  ['Blocks', '7', '14'],
  ['Length of a block', '60 minutes', '30 minutes'],
  ['Questions in a block', 'Up to 40', 'Up to 20'],
  ['Break time', 'At least 45 minutes', 'At least 55 minutes'],
  ['Tutorial', '15 minutes, optional', '5 minutes, optional'],
  ['Questions in the day', 'At most 280', 'At most 280'],
  ['Length of the day', '8 hours', '8 hours'],
];

const sections: GuideSection[] = [
  {
    id: 'before-and-after',
    title: 'Before and after',
    body: (
      <>
        <p>The new format applies to every Step 1 exam taken on or after May 14, 2026.</p>
        <table className={guideTable}>
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="pb-2 pr-5 font-normal"><span className="sr-only">What changed</span></th>
              <th scope="col" className="pb-2 pr-5 font-normal">Before May 14, 2026</th>
              <th scope="col" className="pb-2 font-normal">Now</th>
            </tr>
          </thead>
          <tbody>
            {CHANGES.map(([name, before, now]) => (
              <tr key={name} className={guideRow}>
                <th scope="row" className={`${guideTh} w-[9.5rem] sm:w-[13rem]`}>{name}</th>
                <td className={`${guideTd} pr-5`}>{before}</td>
                <td className="py-3 align-top text-ink">{now}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The blocks are half as long and there are twice as many of them. The tutorial is ten minutes
          shorter and the minimum break time is ten minutes longer. The number of questions and the
          length of the day stayed where they were.
        </p>
      </>
    ),
  },
  {
    id: 'what-stayed-the-same',
    title: 'What stayed the same',
    body: (
      <>
        <p>
          The USMLE says the content of the exam, its total number of questions and the length of the day
          did not change. Its advice is that the update should not change how you study.
        </p>
        <p>
          The pace is the same too. A full block allowed 90 seconds a question when it was 40 questions in
          60 minutes, and it allows 90 seconds a question now, at 20 in 30.
        </p>
        <p>
          So are the rules inside a block. You can review its questions while it is open. Once a block is
          closed, it cannot be opened again.
        </p>
      </>
    ),
  },
  {
    id: 'the-new-screen',
    title: 'The new screen',
    body: (
      <>
        <p>
          The blocks changed along with the software. In 2026 the USMLE moved all three Step exams to new
          test delivery software, and Step 1 was the last of them to move.
        </p>
        <p>
          The USMLE describes the new screen as an updated design with improved keyboard navigation, a
          settings menu, and a way to adjust the contrast of each image. It is the software the NBME
          already used for its self-assessments, so those and the exam now run on the same one.
        </p>
        <p>
          Where each tool is on it: <Link href={GUIDES.examScreen.path}>the exam screen, tool by tool</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'shorter-blocks',
    title: 'What the shorter blocks change',
    body: (
      <>
        <p>None of what follows is in the USMLE&rsquo;s notice. It is arithmetic on the numbers above.</p>
        <ul>
          <li>
            There are thirteen gaps between fourteen blocks, where there were six between seven. Break
            time is spent in those gaps, so there are more places to take it and more decisions about
            when.
          </li>
          <li>
            A block closes for good every half hour. A question you left for later has to be settled
            within its own 30 minutes.
          </li>
          <li>
            A slow start costs more of a block. Five minutes lost is a sixth of a 30-minute block. It was
            a twelfth of a 60-minute one.
          </li>
          <li>
            Time you save still becomes break time. Finishing a block or the tutorial early adds what is
            left to your breaks, as it did before.
          </li>
        </ul>
        <p>
          How fourteen blocks and the break time fit into eight hours:{' '}
          <Link href={GUIDES.testDay.path}>the test day, hour by hour</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'older-advice',
    title: 'If what you read says seven blocks',
    body: (
      <>
        <p>
          A schedule, a break plan or timing advice that says seven blocks describes the earlier format:
          an hour a block, up to 40 questions. A plan built for six gaps does not fit a day with
          thirteen.
        </p>
        <p>
          Check the date of anything you rely on. The USMLE states the current format on{' '}
          <a href={USMLE_STEP1_FORMAT}>its Step 1 page</a>, and said the new software was in place in{' '}
          <a href={USMLE_2026_CHANGE}>a notice of May 14, 2026</a>.
        </p>
      </>
    ),
  },
  {
    id: 'practice',
    title: 'Practicing in the current format',
    body: (
      <>
        <h3>The exam&rsquo;s own materials</h3>
        <p>
          The USMLE publishes <a href={USMLE_STEP1_MATERIALS}>a tutorial and sample test questions</a> in
          the new software, and says anyone testing on or after May 14, 2026 should use them to become
          familiar with the 30-minute blocks. Do that first.
        </p>
        <h3>firstpass</h3>
        <p>
          firstpass runs the current format. Choose a 20-question study block to practice the new
          30-minute pace on the same screen. Exam day is the whole of it: the five-minute tutorial, fourteen 30-minute blocks, 55
          minutes of break time that grows when you finish early, and eight hours on the clock.
          {billingLive() && <> Full exam days require {billingOffersLive() ? <Link href="/pricing">full access</Link> : 'full access'}.</>}
        </p>
        <p>
          How to take the whole day once before it counts:{' '}
          <Link href={GUIDES.fullRehearsal.path}>a full rehearsal, step by step</Link>.
        </p>
        <p>
          To try the screen before anything else, the five-question{' '}
          {/* A plain link: /sample is the exam shell, served by a route
              handler, and not a page the router can move to. */}
          <a href="/sample">sample block</a> needs no account.
        </p>
      </>
    ),
  },
];

export default function ChangesGuide() {
  return (
    <GuidePage
      guide={GUIDES.changes2026}
      title="What changed in Step 1 in 2026"
      lede="Since May 14, 2026, Step 1 is fourteen 30-minute blocks in place of seven 60-minute ones, on new test software, with ten more minutes of break time and a shorter tutorial. The questions, their number and the eight-hour day are the same. Here is each change, and what it means for how you practice."
      sections={sections}
      close={{
        title: 'Practice the day as it runs now.',
        text: guideClosing(billingLive(), billingOffersLive()),
      }}
    />
  );
}
