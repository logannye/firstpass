import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import Link from 'next/link';
import { DayRuler } from '@/components/site/Charts';
import { GuidePage, guideRow, guideTable, guideTd, guideTh, type GuideSection } from '@/components/site/Guide';
import { dayRows } from '@/lib/site/day-plan';
import { GUIDES, USMLE_STEP1_MATERIALS, guideMetadata } from '@/lib/site/guides';

export const generateMetadata = guideMetadata(GUIDES.testDay);

// How the Step 1 test day runs, for someone who searched for its schedule,
// its break time or its number of blocks. The format is the one recorded in
// docs/STEP1-BLUEPRINT.md for exams on or after 2026-05-14; everything else
// said about the exam here was checked against what the USMLE publishes. The
// words are this page's own; the pull request that added the page lists the
// source of each fact.

const FORMAT: [string, string][] = [
  ['Blocks', '14'],
  ['Length of a block', '30 minutes'],
  ['Questions in a block', 'Up to 20. The number varies with the exam form.'],
  ['Break time', 'At least 55 minutes, spent between blocks'],
  ['Tutorial', '5 minutes, optional'],
  ['Length of the day', '8 hours'],
];

const sections: GuideSection[] = [
  {
    id: 'format',
    title: 'The day in numbers',
    body: (
      <>
        <p>This is the format the USMLE publishes for exams taken on or after May 14, 2026.</p>
        <table className={guideTable}>
          <thead className="sr-only"><tr><th>Part of the day</th><th>What the format says</th></tr></thead>
          <tbody>
            {FORMAT.map(([name, value]) => (
              <tr key={name} className={guideRow}>
                <th scope="row" className={`${guideTh} w-[9.5rem] sm:w-[13rem]`}>{name}</th>
                <td className={guideTd}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Fourteen 30-minute blocks are seven hours. The tutorial and the break time make up the eighth.
        </p>
        <p>
          At up to 20 questions a block, the day holds at most 280. A full block allows 90 seconds a
          question.
        </p>
      </>
    ),
  },
  {
    id: 'hour-by-hour',
    title: 'The day, hour by hour',
    body: (
      <>
        <p>
          The exam fixes three things: the length of a block, the amount of break time, and the eight
          hours. Where the breaks go is your decision. Here is one plan that uses all 55 minutes: a short
          break after every second block, and a longer one in the middle of the day.
        </p>
        <table className={`${guideTable} tabular-nums`}>
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="w-[5.5rem] pb-2 pl-2 pr-5 font-normal sm:w-[8rem]">Hours in</th>
              <th scope="col" className="pb-2 pr-5 font-normal">What happens</th>
              <th scope="col" className="pb-2 pr-2 text-right font-normal">Length</th>
            </tr>
          </thead>
          <tbody>
            {dayRows().map((row) => (
              <tr key={row.start} className={`${guideRow} ${row.kind === 'break' ? 'bg-mist' : ''}`}>
                <td className="py-2.5 pl-2 pr-5 align-top text-muted">{row.start}</td>
                <th scope="row" className={`py-2.5 pr-5 align-top ${row.kind === 'break' ? 'font-normal text-muted' : 'font-semibold text-ink'}`}>
                  {row.what}
                </th>
                <td className="py-2.5 pr-2 text-right align-top text-muted">{row.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          This plan assumes you use every minute of the tutorial and of every block. Finish any of them
          early and the time you save is added to your breaks.
        </p>
        <p>
          It is one example, not the exam&rsquo;s schedule. Some people prefer fewer, longer breaks, and
          the way to find out which suits you is to try a plan before test day.
        </p>
      </>
    ),
  },
  {
    id: 'before-the-first-block',
    title: 'Before the first block',
    body: (
      <>
        <p>
          The USMLE asks you to arrive about 30 minutes before your appointment, with your scheduling
          permit and an unexpired, government-issued photo ID. Your belongings go in a locker. Before you
          go into the testing room you are given laminated writing surfaces and markers for notes and
          calculations.
        </p>
        <p>
          firstpass does not rehearse this part. It is not a test center, and it starts where the screen
          does.
        </p>
      </>
    ),
  },
  {
    id: 'tutorial',
    title: 'The tutorial',
    body: (
      <>
        <p>
          The day opens with a short tutorial about the screen. It is optional, and it has five minutes on
          the clock. The USMLE asks you to check your headphones before the exam begins or during the
          tutorial.
        </p>
        <p>
          Whatever you do not use is added to your break time. If you already know the screen, you can end
          the tutorial early and begin the day with up to five more minutes of break. To know it before
          then: <Link href={GUIDES.examScreen.path}>the exam screen, tool by tool</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'blocks',
    title: 'Fourteen blocks',
    body: (
      <>
        <p>
          Each block is 30 minutes and holds up to 20 questions. Inside a block you can move between its
          questions as you like, change your answers, and go back to the ones you marked.
        </p>
        <p>
          A block ends in one of two ways. Its time runs out and it closes by itself, or you close it early
          with End Block. Either way, a block that has been closed cannot be opened again.
        </p>
        <p>
          There is no break inside a block. Leaving the room during one is for emergencies, and both clocks
          keep running while you are gone. The screen also locks itself after five minutes with no
          activity, with a warning 30 seconds before.
        </p>
      </>
    ),
  },
  {
    id: 'break-time',
    title: 'Break time',
    body: (
      <>
        <p>
          Break time is not a schedule. It is one pool of at least 55 minutes, and you spend it between
          blocks in whatever pieces you choose.
        </p>
        <ul>
          <li>
            After each block, the screen offers a break or the next block, and shows how much break time
            and day time you have left.
          </li>
          <li>
            The pool grows when you finish early. Time left over from the tutorial, or from any block, is
            added to it.
          </li>
          <li>The same pool covers the changeover from one block to the next.</li>
          <li>
            A break can be spent at your seat or outside the testing room. Each time you leave the room you
            sign out, and on the way back you sign in with your ID and pass a security check. That takes
            break time too.
          </li>
          <li>
            If you use more break time than you have, the extra comes out of the time for your remaining
            blocks.
          </li>
          <li>To see what is left at any point, click the clock for the time summary.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'end-of-the-day',
    title: 'The end of the day',
    body: (
      <>
        <p>
          The day is over when you have opened and closed every block, or when the eight hours run out.
          Make sure every block gets opened: the USMLE says an exam with an unopened block may not be
          scored.
        </p>
        <p>
          After the last block there is a short optional survey, if you have time left, and then a screen
          that says the day is complete.
        </p>
        <p>
          There is no score on that screen. Step 1 is reported as pass or fail, and results usually arrive
          within four weeks.
        </p>
      </>
    ),
  },
  {
    id: 'rehearse',
    title: 'What you can rehearse beforehand',
    body: (
      <>
        <h3>The screen</h3>
        <p>
          Where every tool is: <Link href={GUIDES.examScreen.path}>the exam screen, tool by tool</Link>.
          Then use it in the five-question{' '}
          {/* A plain link: /sample is the exam shell, served by a route
              handler, and not a page the router can move to. */}
          <a href="/sample">sample block</a>, which needs no account.
        </p>
        <h3>The pace</h3>
        <p>
          A study block on firstpass runs at exam pace on the same screen: 20 questions in 30 minutes. Take
          enough of them and the pace becomes habit.
        </p>
        <h3>The whole day</h3>
        <p>
          Exam day on firstpass runs this format in full: the optional tutorial, fourteen 30-minute blocks
          of 20 questions, 55 minutes of break time that grows when you finish early, eight hours on the
          clock, and a last screen with no score on it. When the day is over, your dashboard has its
          report. Run it once on a free day and you will know how long eight hours feels, when you want to
          eat, and how you like to spend your breaks.{' '}
          <Link href="/signup">An account is free</Link>.
          {billingOffersLive() && <> Full exam days require <Link href="/pricing">full access</Link>.</>}
        </p>
        <h3>The exam&rsquo;s own practice materials</h3>
        <p>
          The USMLE publishes <a href={USMLE_STEP1_MATERIALS}>a tutorial and practice blocks</a> in its own
          software, and asks every examinee to run them before test day. Do that as well.
        </p>
        <h3>What a website cannot rehearse</h3>
        <p>
          Check-in, the locker, the proctor and the room. firstpass is not a test center. For that part,
          the USMLE offers a practice run at a test center.
        </p>
      </>
    ),
  },
];

export default function TestDayGuide() {
  return (
    <GuidePage
      guide={GUIDES.testDay}
      title="The Step 1 test day, hour by hour"
      lede="Step 1 is one eight-hour day: fourteen 30-minute blocks of questions, at least 55 minutes of break time to spend between them, and no score at the end. Here is how the day runs, how break time works, and what you can rehearse before it comes."
      note="This is the format for exams taken on or after May 14, 2026."
      figure={<DayRuler perBlock="up to 20 questions" />}
      sections={sections}
      close={{
        title: 'By test day, you will have done this before.',
        text: billingLive()
          ? (billingOffersLive()
            ? 'Start with the sample block: five questions, no account. Create a free account for study blocks, or choose full access for the whole day.'
            : 'Start with the sample block: five questions, no account. Create a free account for study blocks. New purchases of full access are paused.')
          : 'Start with the sample block: five questions, no account. Then create a free account and run a full block, or the whole day.',
      }}
    />
  );
}
