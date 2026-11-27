import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import Link from 'next/link';
import { ExamPreview } from '@/components/site/ExamPreview';
import { GuidePage, guideRow, guideTable, guideTd, guideTh, type GuideSection } from '@/components/site/Guide';
import { ForViewer } from '@/components/site/Viewer';
import { GUIDES, USMLE_STEP1_MATERIALS, guideMetadata } from '@/lib/site/guides';

export const generateMetadata = guideMetadata(GUIDES.examScreen);

// What the Step 1 screen looks like and where each tool is, for someone who
// searched for exactly that. Every statement about the exam here was checked
// against what the USMLE publishes: its Step 1 tutorial, its common questions
// and docs/STEP1-BLUEPRINT.md. The words are this page's own; the pull request
// that added the page lists the source of each fact. What is shown is
// firstpass's own screen, never the exam's.
//
// A sentence here about what a tool does is read as a promise about firstpass,
// which the reader opens next. Five such sentences are held to the rules of
// the exam shell by test/unit/exam-screen-page.test.mjs, which also says where
// each was read. Four of them were added on 2026-11-12, when firstpass came to
// do what they say. Change one and that test fails, on purpose: read its
// source again first.

const LAYOUT: [string, string][] = [
  ['Left edge', 'The question list: every question in the block, with a sign beside the ones that are unanswered, marked or carry a note.'],
  ['Top bar', 'From left to right: the item and block number, Previous and Next, then Lab Values, Notes, Calculator and Settings.'],
  ['Middle', 'Mark Question, the question itself, and the answers, each with a strikeout button beside it.'],
  ['Bottom bar', 'From left to right: the block clock and the day clock, Lock, and End Block.'],
];

// Where on the screen a tool is, said before anything else about it.
function Where({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-chrome">{children}</p>;
}

const sections: GuideSection[] = [
  {
    id: 'layout',
    title: 'Where everything is',
    body: (
      <>
        <p>The screen has four parts, and they stay where they are from one question to the next.</p>
        <table className={guideTable}>
          <thead className="sr-only"><tr><th>Part of the screen</th><th>What is there</th></tr></thead>
          <tbody>
            {LAYOUT.map(([where, what]) => (
              <tr key={where} className={guideRow}>
                <th scope="row" className={`${guideTh} w-[7.5rem] sm:w-[10rem]`}>{where}</th>
                <td className={guideTd}>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          You can work the whole screen from the keyboard as well as with the mouse. Tab moves from one
          control to the next, Enter selects, and a letter key chooses the answer with that letter.
        </p>
      </>
    ),
  },
  {
    id: 'question-list',
    title: 'The question list',
    body: (
      <>
        <Where>Left edge</Where>
        <p>
          Every question in the block is listed by number down the left edge of the screen. Click a number
          to go to that question.
        </p>
        <p>The list also shows where you stand:</p>
        <ul>
          <li>A dot beside a number means that question has no answer yet. The dot goes when you choose one.</li>
          <li>A red flag means you marked the question to come back to.</li>
          <li>A pencil means you wrote a note on it.</li>
        </ul>
        <p>
          Near the end of a block, the list is the quickest way to see what is left: the dots first, then
          the flags.
        </p>
      </>
    ),
  },
  {
    id: 'moving',
    title: 'Item number, Previous and Next',
    body: (
      <>
        <Where>Top bar, left and middle</Where>
        <p>
          The box at the left of the top bar shows the question you are on and the block you are in. Click
          it for an overview of the day: each block, its time and its number of questions, with a check
          mark beside the blocks you have finished.
        </p>
        <p>Previous and Next, in the middle of the top bar, move one question at a time.</p>
      </>
    ),
  },
  {
    id: 'mark',
    title: 'Mark',
    body: (
      <>
        <Where>Above the question</Where>
        <p>
          Mark Question is a checkbox above the question. Check it and a red flag appears beside that
          question in the list. Uncheck it and the flag goes.
        </p>
        <p>
          Marking is not answering. A question left blank is counted as wrong, so choose an answer first,
          then mark the question if you want another look at it.
        </p>
      </>
    ),
  },
  {
    id: 'strikeout',
    title: 'Strikeout',
    body: (
      <>
        <Where>Beside each answer</Where>
        <p>
          Each answer has a strikeout button beside it. Click the button to cross that answer out, and
          click it again to bring the answer back. Right-clicking an answer does the same thing.
        </p>
        <p>If you choose an answer you had crossed out, its strikeout is removed.</p>
        <p>The buttons are shown unless you hide them, which you can do from Settings.</p>
      </>
    ),
  },
  {
    id: 'highlighting',
    title: 'Highlighting',
    body: (
      <>
        <Where>In the question</Where>
        <p>
          Drag across text in the question to highlight it in yellow. Click a highlight to remove it.
          In Study Mode, your highlighted passages also appear when you review the completed block.
        </p>
      </>
    ),
  },
  {
    id: 'notes',
    title: 'Notes',
    body: (
      <>
        <Where>Top bar, right</Where>
        <p>
          Notes opens a small pad for the question you are on. Type your note and choose Save and Close. A
          pencil then appears beside that question in the list. Open Notes again to change the note or to
          delete it. In Study Mode, your saved note appears beside your answer rationale in block review.
        </p>
      </>
    ),
  },
  {
    id: 'lab-values',
    title: 'Lab values',
    body: (
      <>
        <Where>Top bar, right</Where>
        <p>
          Lab Values opens the table of reference ranges in a panel on the right side of the screen, beside
          the question. Click Lab Values again to close it.
        </p>
        <h3>Tabs</h3>
        <p>
          The ranges are in four tabs: Serum, Cerebrospinal, Blood, and Urine and BMI. Click a tab to see
          its table.
        </p>
        <h3>Search</h3>
        <p>
          Type a name into the search box and the matches are highlighted in the table. Search looks
          through all four tabs at once and underlines each tab that holds a match, so you can see where
          else to look.
        </p>
        <p>
          Type more than one word and each word is looked for on its own. Search finds text as it is
          printed in the tables. It does not know other names for the same thing, so if an abbreviation
          finds nothing, type the full name.
        </p>
        <h3>Both unit systems</h3>
        <p>
          The table opens in conventional units. Check SI Reference Intervals to see the SI ranges beside
          them.
        </p>
      </>
    ),
  },
  {
    id: 'calculator',
    title: 'The calculator',
    body: (
      <>
        <Where>Top bar, right</Where>
        <p>
          Calculator opens a basic calculator: add, subtract, multiply and divide, with square root,
          reciprocal, a sign change and a memory. Click Calculator again to close it.
        </p>
      </>
    ),
  },
  {
    id: 'text-size-and-contrast',
    title: 'Text size and contrast',
    body: (
      <>
        <Where>Top bar, far right</Where>
        <p>
          Settings holds the display options. Resize Text enlarges the text of the screen and of the
          questions. Color Theme switches between the default theme and a dark one, with light text on a
          dark background.
        </p>
        <p>
          Both are built into the exam for every examinee. Neither needs a request for accommodations.
          Settings is also where the strikeout buttons are shown or hidden.
        </p>
      </>
    ),
  },
  {
    id: 'block-clock',
    title: 'The block clock',
    body: (
      <>
        <Where>Bottom bar, left</Where>
        <p>
          Block Time Remaining counts down the 30 minutes of the block you are in. Under it, Day Time
          Remaining counts down the eight hours of the day. A block holds up to 20 questions, so a full
          block allows 90 seconds a question.
        </p>
        <p>
          Click the clock for a time summary. For the block it shows the time remaining, the time elapsed
          and the length of the block. For the day it shows the time remaining, the break time remaining,
          the time elapsed and the total.
        </p>
        <p>
          A warning appears when less than five minutes remain in a block. Another appears five minutes
          before the day&rsquo;s time runs out. When a block&rsquo;s time runs out the block closes,
          whether or not the question in front of you has an answer.
        </p>
      </>
    ),
  },
  {
    id: 'end-block',
    title: 'Lock and End Block',
    body: (
      <>
        <Where>Bottom bar, middle and right</Where>
        <p>
          End Block closes the block before its time runs out. You are asked to confirm first, because a
          block that has been closed cannot be opened again.
        </p>
        <p>
          Lock is for an emergency in the middle of a block. It starts an unauthorized break, and the clock
          keeps running. Breaks between blocks work differently:{' '}
          <Link href={`${GUIDES.testDay.path}#break-time`}>how break time works</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'practice',
    title: 'Where to practice',
    body: (
      <>
        <p>Reading about a screen is not the same as using one. There are three places to use this one.</p>
        <ul>
          <li>
            {/* A plain link: /sample is the exam shell, served by a route
                handler, and not a page the router can move to. */}
            <a href="/sample">The sample block</a> on firstpass: five questions on the full screen, with the
            clock running. It needs no account.
          </li>
          <li>
            A study block on firstpass: 10 to 40 questions at exam pace, with every tool on this page.
            {/* Said to a visitor only: a reader who is signed in has one. */}
            <ForViewer signedIn={null} signedOut={<>{' '}<Link href="/signup">An account is free</Link>.</>} />
            {billingLive() && <> Full exam days require {billingOffersLive() ? <Link href="/pricing">full access</Link> : 'full access'}.</>}
          </li>
          <li>
            The USMLE&rsquo;s own <a href={USMLE_STEP1_MATERIALS}>Step 1 practice materials</a>. It
            publishes a tutorial and practice blocks in its own software, and asks every examinee to run
            them before test day. Do that as well.
          </li>
        </ul>
        <p>
          firstpass is not the exam software, and it has no tie to the people who run the exam. It is an
          independent rebuild of the screen, the tools and the timing, with original questions. Some dialog
          wording is reconstructed, and the screen has one layout, the exam&rsquo;s, so a phone shows it
          small.
        </p>
      </>
    ),
  },
];

export default function ExamScreenGuide() {
  return (
    <GuidePage
      guide={GUIDES.examScreen}
      title="The Step 1 exam screen, tool by tool"
      lede="On test day, Step 1 is one screen: a question list down the left, a toolbar across the top, and a clock along the bottom. Here is where each tool is and what it does, so that the first time you reach for one is not during the exam."
      figure={
        <figure>
          {/* A block of test day, part-way through: the third of fourteen,
              10 minutes 48 seconds in, with no break taken yet. So the day's
              clock is 8:00:00 less the tutorial, two blocks and that. */}
          <ExamPreview total={20} block="3 of 14" blockSeconds={19 * 60 + 12} daySeconds={6 * 3600 + 44 * 60 + 12} />
          <figcaption className="mt-4 max-w-[70ch] text-sm leading-relaxed text-muted">
            This is the firstpass exam screen, working. firstpass is an independent rebuild, measured from
            the exam software, so each part sits where it does on test day. Choose an answer, strike one
            out, or mark the question. For the whole screen with the clock running,{' '}
            <a href="/sample" className="font-semibold text-chrome underline underline-offset-4 hover:text-chrome-deep">
              take a five-question sample block
            </a>
            . It needs no account.
          </figcaption>
          {/* Phones only. The sample above drops the question list and the
              toolbar buttons under 760px so that it fits. */}
          <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-muted sm:hidden">
            On a phone, this sample leaves out the question list and the toolbar buttons so that it fits.
            The sample block opens the full screen. Turn the phone sideways to read it.
          </p>
        </figure>
      }
      sections={sections}
      close={{
        title: 'Step 1, exactly as you will take it.',
        text: 'Open the whole screen with the clock running. The sample block is five questions and needs no account.',
      }}
    />
  );
}
