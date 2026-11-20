import Link from 'next/link';
import { LocalTime } from '@/components/site/LocalTime';
import { buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';
import { EXAM_LINKS } from '@/lib/exam/launch-link';
import { reviewHref } from '@/lib/exam/block-review-core';
import type { OpenBlock } from '@/lib/exam/progress';
import type { Progress, RecentBlock, SubjectRow, WeekRow } from '@/lib/exam/progress-core';
import type { DayList, DayListRow } from '@/lib/exam/report';
import { percentOf, type Tally } from '@/lib/exam/report-core';
import { LABELS } from '@/lib/exam/report-labels';
import { tallyWords } from '@/lib/exam/report-words';
import { StartTenQuestions } from './StartTenQuestions';
import { ReportPracticeAction, ReportPracticeAvailability } from './ReportPractice';

// The parts of the dashboard that say how a student is doing. Every word of
// them is in this file. The numbers and what they mean are in
// lib/exam/progress-core.ts, rule by rule. No question, answer or key reaches
// this file: lib/exam/progress.ts hands it counts, dates and the names of
// subjects, and test/web/dashboard.test.mjs reads the response to make sure.

const sectionTitle = 'font-display text-[1.75rem] font-medium leading-tight tracking-[-0.01em] text-ink';
const section = 'mt-16 border-t border-rule pt-10';
const rowLink = 'whitespace-nowrap font-semibold text-chrome underline-offset-4 hover:underline';

type Running = Extract<DayListRow, { kind: 'running' }>;

function StudyReviewRow({ block, marked, earlier = false, hasEarlierResume = false }: {
  block: RecentBlock; marked: number; earlier?: boolean; hasEarlierResume?: boolean;
}) {
  const missed = block.given - block.correct;
  const saved = missed ? block.review : undefined;
  const filter = missed > 0 ? 'wrong' : marked > 0 ? 'marked' : 'all';
  const count = missed || marked;
  let label = count > 0
    ? `Review ${count} ${missed ? 'missed' : 'marked'} question${count === 1 ? '' : 's'}`
    : 'Review block';
  if (saved?.finished) label = 'Review misses again';
  else if (saved) label = hasEarlierResume ? 'Review last block' : 'Resume missed review';
  const question = saved && !saved.finished ? saved.question : null;
  const href = reviewHref(block.id, filter, question) + (block.given ? '#question' : '?view=summary');
  const headingId = earlier ? 'earlier-study-block' : 'last-study-block';

  return (
    <section aria-labelledby={headingId} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div>
        <h2 id={headingId} className="text-sm font-medium text-muted">
          {earlier ? <>Earlier study block · <LocalTime iso={block.endedAt} kind="date" /></> : 'Last study block'}
        </h2>
        <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink">
          {block.given ? `${block.correct} of ${block.given} correct` : 'No questions scored'}
        </p>
        {saved && (
          <p id={`${headingId}-position`} className="mt-0.5 text-sm leading-snug text-muted">
            {saved.finished
              ? `Review finished · ${missed} missed question${missed === 1 ? '' : 's'}`
              : `Missed question ${saved.position} of ${missed}`}
          </p>
        )}
      </div>
      <a href={href} aria-describedby={saved ? `${headingId}-position` : undefined}
        className="inline-flex min-h-11 items-center justify-center justify-self-start rounded-md border border-rule bg-white px-4 text-sm font-semibold text-chrome hover:border-chrome">
        {label}
      </a>
    </section>
  );
}

// What to do today. The first of these that applies is the one shown: a
// running exam day, a study block left open, a student who has not finished a
// block yet, and everyone else. `started` is null when the figures could not
// be read; the way into the exam is still here then.
//
// The buttons use native links: /exam is the exam shell, served by a route
// handler, and not a page the router can move to. As a router link it was
// fetched ahead of time on every visit here, and that request never finished.
export function Today({ running, open, started, latest, latestMarked, earlierReview }: {
  running: Running | null;
  open: OpenBlock | null;
  started: boolean | null;
  latest: RecentBlock | null;
  latestMarked: number;
  earlierReview?: RecentBlock | null;
}) {
  const heading = 'font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl';
  const lead = 'mt-4 max-w-[56ch] text-lg leading-relaxed text-muted';

  if (running) {
    return (
      <>
        <h1 className={heading}>Your exam day is running.</h1>
        <p className={lead}>
          {running.phase === 'block' && (
            <>You are in block {running.blockIndex} of {running.blockCount}, on the clock until <LocalTime iso={running.phaseDeadlineAt} kind="time" />.</>
          )}
          {running.phase === 'break' && <>You are on a break after block {running.blockIndex} of {running.blockCount}.</>}
          {running.phase === 'tutorial' && <>You are in the tutorial.</>}
          {' '}The exam picks up where you stopped.
        </p>
        <a href={EXAM_LINKS.day} className={`${buttonPrimary} mt-8`}>Open the exam</a>
      </>
    );
  }
  const review = latest && (
    <div className="mt-6 max-w-[40rem] divide-y divide-rule rounded-md border border-rule bg-mist">
      {earlierReview && <StudyReviewRow block={earlierReview} marked={0} earlier />}
      <StudyReviewRow block={latest} marked={latestMarked}
        hasEarlierResume={!!earlierReview?.review && !earlierReview.review.finished} />
    </div>
  );
  if (open) {
    return (
      <>
        <h1 className={heading}>You have a block open.</h1>
        <p className={lead}>
          A {open.size}-question study block, started on <LocalTime iso={open.startedAt} kind="date" />,
          with {open.answered} of {open.size} answered. It picks up where you stopped.
        </p>
        <a href={EXAM_LINKS.study} className={`${buttonPrimary} mt-8`}>Resume your block</a>
        {review}
      </>
    );
  }
  return (
    <>
      <h1 className={heading}>{started === false ? 'Start with 10 questions.' : 'Ready when you are.'}</h1>
      <p id="study-block-timing" className={lead}>
        The 15-minute timer starts when you begin. Review your answers and explanations after you submit.
      </p>
      <div className="mt-6 flex flex-col items-stretch gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <StartTenQuestions />
        <a href={EXAM_LINKS.study} className={buttonQuiet}>Customize block</a>
        <a href={EXAM_LINKS.day} className="inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-muted underline-offset-4 hover:text-chrome hover:underline">Sit a full exam day</a>
      </div>
      {review}
    </>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="mt-1 font-display text-[1.75rem] font-medium leading-tight tracking-[-0.01em] tabular-nums text-ink">
        {children}
      </dd>
    </div>
  );
}

// "312 of 480 correct" with the percent beside it when there is one.
function Correct({ tally }: { tally: Tally }) {
  if (tally.given === 0) return <span className="text-muted">None yet</span>;
  return (
    <>
      {`${tally.correct} of ${tally.given} correct`}
      {tally.percent !== null && <span className="ml-2 text-chrome">{` ${tally.percent}%`}</span>}
    </>
  );
}

// A bar as wide as the percent. It repeats a number that is written beside
// it, so it is hidden from a screen reader.
function Bar({ percent }: { percent: number | null }) {
  if (percent === null) return null;
  return (
    <span aria-hidden="true" className="block h-2 w-full rounded-sm bg-mist">
      <span className="block h-2 rounded-sm bg-chrome" style={{ width: `${percent}%` }} />
    </span>
  );
}

const weekName = (weekStart: string) => new Date(`${weekStart}T00:00:00.000Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function Weeks({ weeks }: { weeks: WeekRow[] }) {
  if (weeks.length === 0) return null;
  return (
    <div className="mt-10 max-w-[46rem]">
      <h3 className="text-lg font-semibold text-ink">Week by week</h3>
      <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted">
        Questions you were given for the first time, by the week you finished them. Weeks begin on Monday.
      </p>
      <ul className="mt-4">
        {weeks.map((week) => (
          <li key={week.weekStart} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-6 gap-y-1 border-t border-rule py-2.5 last:border-b sm:grid-cols-[6.5rem_9rem_minmax(0,1fr)]">
            <span className="text-ink">{`Week of ${weekName(week.weekStart)}`}</span>
            <span className="text-right tabular-nums text-ink sm:text-left">{tallyWords(week)}</span>
            <span className="col-span-2 sm:col-span-1"><Bar percent={week.percent} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// How many full exam days, and how the latest went. A full day is one that is
// over and in which every block was opened; its figure is its report's own.
function ExamDaysSat({ examDays }: { examDays: DayList | null }) {
  if (examDays === null) return null;
  const full = examDays.days.filter(
    (day): day is Extract<DayListRow, { kind: 'report' }> => day.kind === 'report' && day.opened === day.blockCount,
  );
  if (full.length === 0) {
    return (
      <p className="mt-8 max-w-[62ch] leading-relaxed text-muted">
        {examDays.more ? 'None of your most recent exam days was a full day.' : 'You have not sat a full exam day yet.'}
      </p>
    );
  }
  const latest = full[0];
  return (
    <p className="mt-8 max-w-[62ch] leading-relaxed text-ink">
      {`Full exam days sat${examDays.more ? ', of your most recent' : ''}: ${full.length}.`}{' '}
      Latest: {tallyWords(latest.total)}, on <LocalTime iso={latest.startedAt} kind="date" />.{' '}
      <Link href={`/dashboard/exam-days/${latest.id}`} className={rowLink}>View report</Link>
    </p>
  );
}

export function HowYouAreDoing({ progress, examDays }: { progress: Progress | null; examDays: DayList | null }) {
  return (
    <section aria-labelledby="how-you-are-doing" className={section}>
      <h2 id="how-you-are-doing" className={sectionTitle}>How you are doing</h2>
      {progress === null && (
        <p className="mt-3 leading-relaxed text-muted">Your numbers are not available right now.</p>
      )}
      {progress !== null && !progress.started && (
        <p className="mt-3 leading-relaxed text-muted">Your numbers appear here after your first block.</p>
      )}
      {progress !== null && progress.started && (
        <>
          <dl className="mt-6 grid gap-x-12 gap-y-8 sm:grid-cols-3">
            <Figure label="All time"><Correct tally={progress.allTime} /></Figure>
            <Figure label="Last 7 days"><Correct tally={progress.last7Days} /></Figure>
          </dl>
          <p className="mt-6 max-w-[62ch] text-sm leading-relaxed text-muted">
            Each question counts once, the first time you were given it, and a question left blank counts
            as not correct. A percent is shown from ten questions up.
          </p>
          <Weeks weeks={progress.weeks} />
          <ExamDaysSat examDays={examDays} />
        </>
      )}
    </section>
  );
}

function SubjectTable({ title, column, rows, names, dimension, canPractice }: {
  title: string;
  column: string;
  rows: SubjectRow[];
  names: Record<string, string>;
  dimension: 'system' | 'discipline';
  canPractice: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <table className="w-full border-collapse self-start text-left">
      <caption className="pb-3 text-left text-lg font-semibold text-ink">{title}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{column}</th>
          <th scope="col">{canPractice ? 'Correct and practice' : 'Correct'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-rule last:border-b">
            <th scope="row" className="py-2.5 pr-4 align-top font-normal text-ink">
              {names[row.key] ?? row.key}
              {row.state === 'scored' && <span className="mt-1.5 block max-w-[16rem]"><Bar percent={row.percent} /></span>}
            </th>
            <td className={`py-2.5 text-right align-top tabular-nums ${row.state === 'none' ? 'text-muted' : 'text-ink'}`}>
              <span className="lg:whitespace-nowrap">{row.state === 'none' ? 'Not started' : <Correct tally={row} />}</span>
              {canPractice && <ReportPracticeAction dimension={dimension} topic={row.key} name={names[row.key] ?? row.key} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BySubject({ progress, canPractice }: { progress: Progress | null; canPractice: boolean }) {
  if (progress === null || !progress.started) return null;
  return (
    <section aria-labelledby="by-subject" className={section}>
      <h2 id="by-subject" className={sectionTitle}>By subject</h2>
      <p className="mt-3 max-w-[62ch] leading-relaxed text-muted">
        Weakest first. A subject with fewer than ten questions shows its counts and no percent.
      </p>
      <ReportPracticeAvailability enabled={canPractice}>
        <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-2">
          <SubjectTable dimension="system" canPractice={canPractice} title="By system" column="System" rows={progress.bySystem} names={LABELS.systems} />
          <div className="self-start">
            <SubjectTable dimension="discipline" canPractice={canPractice} title="By discipline" column="Discipline" rows={progress.byDiscipline} names={LABELS.disciplines} />
            <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-muted">
              A question can belong to more than one discipline, or to none, so these rows do not add up to
              your total.
            </p>
          </div>
        </div>
      </ReportPracticeAvailability>
    </section>
  );
}

export function RecentBlocks({ progress }: { progress: Progress | null }) {
  if (progress === null || progress.recent.length === 0) return null;
  return (
    <section aria-labelledby="recent-blocks" className={section}>
      <h2 id="recent-blocks" className={sectionTitle}>Recent study blocks</h2>
      <p className="mt-3 max-w-[62ch] leading-relaxed text-muted">
        Each block&rsquo;s own score, with any question you had been given before included.
      </p>
      <ul className="mt-5 max-w-[46rem]">
        {progress.recent.map((block) => (
          <li key={block.id} className="grid grid-cols-2 gap-x-8 gap-y-1 border-t border-rule py-3 last:border-b sm:grid-cols-[11rem_9rem_minmax(0,1fr)]">
            {/* The date is the way to the block's own page: every question of
                it, as it was answered. Rows of one day share a date, so the
                link is described by its row's score. */}
            <Link href={`/dashboard/blocks/${block.id}`} aria-describedby={`recent-score-${block.id}`} className={`${rowLink} underline`}>
              <LocalTime iso={block.endedAt} kind="date" />
            </Link>
            <span className="text-right text-muted sm:text-left">{`${block.size} questions`}</span>
            <span id={`recent-score-${block.id}`} className="col-span-2 tabular-nums text-ink sm:col-span-1">
              {`${block.correct} of ${block.given} correct`}
              {percentOf(block.correct, block.given) !== null && ` (${percentOf(block.correct, block.given)}%)`}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5">
        <Link href="/dashboard/blocks" className={rowLink}>All study blocks</Link>
      </p>
    </section>
  );
}
