import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Disclaimer } from '@/components/site/SiteChrome';
import { Wordmark } from '@/components/site/Wordmark';
import { serviceClient } from '@/lib/exam/db';
import { loadExamDayReport } from '@/lib/exam/report';
import type { CategoryRow, ExamDayReport } from '@/lib/exam/report-core';
import { LABELS } from '@/lib/exam/report-labels';
import { blockNumbers, clockWords, spanWords, tableRows, tallyWords } from '@/lib/exam/report-words';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Exam-day report', robots: { index: false, follow: false } };

// The report of one exam day that is over: how many questions were correct,
// and how the day ran. Totals only. No question, no answer and no key is on
// this page or in anything it sends: lib/exam/report.ts hands it counts,
// times and the names of subjects, and test/web/exam-report.test.mjs reads
// the response to make sure.
//
// Every word of the report is in this file. The numbers and what they mean
// are in lib/exam/report-core.ts, rule by rule.

const sentence = 'max-w-[62ch] text-pretty leading-relaxed';
const sectionTitle = 'font-display text-[1.75rem] font-medium leading-tight tracking-[-0.01em] text-ink';
const headCell = 'pb-2 pr-6 text-sm font-semibold text-muted last:pr-0';
// Under the `sm` width a table row is a small stack: the block's number, then
// each figure on its own line beside the name of its column.
const stackedCell =
  'flex items-baseline justify-between gap-6 py-0.5 tabular-nums text-ink ' +
  'before:font-normal before:text-muted before:content-[attr(data-label)] ' +
  'sm:table-cell sm:py-3 sm:pr-6 sm:last:pr-0 sm:before:content-none';

// "Blocks 6 to 14 were", "Block 3 was".
function blocksWere(numbers: number[]) {
  return numbers.length === 1 ? `Block ${numbers[0]} was` : `Blocks ${blockNumbers(numbers)} were`;
}

function Head({ report }: { report: ExamDayReport }) {
  const { total, notOpened, repeats } = report;
  const every = report.opened === report.blockCount;
  return (
    <>
      <p className="mt-8 flex flex-wrap items-baseline gap-x-6 gap-y-1 font-display font-medium tracking-[-0.015em]">
        <span className="text-[2.25rem] leading-tight text-ink sm:text-5xl">
          {`${total.correct} of ${total.given} correct`}
        </span>
        {total.percent !== null && (
          <span className="text-[2.25rem] leading-tight text-chrome sm:text-5xl">{`${total.percent}%`}</span>
        )}
      </p>

      <div className="mt-6 space-y-3 text-lg text-ink">
        <p className={sentence}>
          {every
            ? `All ${report.blockCount} blocks opened.`
            : `${report.opened} of ${report.blockCount} blocks opened.`}{' '}
          {`${total.answered} answered, ${total.blank} left blank.`}
        </p>
        {notOpened.length > 0 && (
          <p className={sentence}>
            {`${blocksWere(notOpened)} not opened, so ${notOpened.length === 1 ? 'its' : 'their'} questions are not counted here.`}{' '}
            On test day, the USMLE says an exam with an unopened block may not be scored.
          </p>
        )}
        {report.endedDuring !== null && (
          <p className={sentence}>
            {`The day was ended during block ${report.endedDuring}, so that block is not counted here.`}
          </p>
        )}
        {/* Each sentence on a line of its own, so that neither is broken in
            the middle of "Step 1". */}
        <p className={`${sentence} text-muted`}>
          {total.percent !== null && (
            <span className="block">This is your percent correct on this day&rsquo;s questions.</span>
          )}{' '}
          <span className="block">It is not a predicted Step 1 result.</span>
        </p>
      </div>

      {repeats && (
        <div className="mt-8 max-w-[62ch] text-pretty border-l-2 border-rule pl-4 text-lg leading-relaxed text-ink">
          <p>
            {repeats.seenBefore === total.given
              ? 'You had been given every one of these questions before.'
              : `You had been given ${repeats.seenBefore} of these questions before.`}
          </p>
          {repeats.fresh.given > 0 && (
            <p>
              {`On the ${repeats.fresh.given} that ${repeats.fresh.given === 1 ? 'was' : 'were'} new to you: `}
              {`${repeats.fresh.correct} correct${repeats.fresh.percent === null ? '' : ` (${repeats.fresh.percent}%)`}.`}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function HowTheDayRan({ report }: { report: ExamDayReport }) {
  return (
    <section aria-labelledby="how-the-day-ran" className="mt-16 border-t border-rule pt-10">
      <h2 id="how-the-day-ran" className={sectionTitle}>How the day ran</h2>

      {/* A table at every width, for a screen reader as much as for the eye.
          Under `sm` its rows are restyled into stacks, and the roles are
          written out because a browser may drop a table's meaning once its
          rows are no longer displayed as rows. */}
      <table role="table" className="mt-6 block w-full max-w-[46rem] border-collapse text-left sm:table">
        <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
          <tr role="row">
            <th role="columnheader" scope="col" className={headCell}>Block</th>
            <th role="columnheader" scope="col" className={headCell}>Correct</th>
            <th role="columnheader" scope="col" className={headCell}>Left blank</th>
            <th role="columnheader" scope="col" className={headCell}>Clock time used</th>
            <th role="columnheader" scope="col" className={headCell}>Break afterwards</th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="block sm:table-row-group">
          {tableRows(report).map((row) => {
            if (row.kind === 'block') {
              const { line } = row;
              return (
                <tr key={line.index} role="row" className="block border-t border-rule py-3 sm:table-row sm:py-0">
                  <th
                    role="rowheader"
                    scope="row"
                    className="block pb-1 font-semibold tabular-nums text-ink before:content-['Block_'] sm:table-cell sm:py-3 sm:pr-6 sm:font-normal sm:before:content-none"
                  >
                    {line.index}
                  </th>
                  <td role="cell" data-label="Correct" className={stackedCell}>{`${line.correct} of ${line.given}`}</td>
                  <td role="cell" data-label="Left blank" className={stackedCell}>{line.blank}</td>
                  <td role="cell" data-label="Clock time used" className={stackedCell}>
                    {`${clockWords(line.usedMs)} of ${clockWords(line.allowedMs)}`}
                  </td>
                  {/* Empty where the next block was never opened: the clock
                      ran on with nobody there, and that is not a break. */}
                  <td
                    role="cell"
                    data-label="Break afterwards"
                    className={line.breakAfterMs === null ? 'hidden sm:table-cell' : stackedCell}
                  >
                    {line.breakAfterMs === null ? '' : spanWords(line.breakAfterMs)}
                  </td>
                </tr>
              );
            }
            const words = row.kind === 'not-opened'
              ? `${blocksWere(row.numbers)} not opened.`
              : `Block ${row.index} was open when the day was ended. It is not counted.`;
            return (
              <tr
                key={row.kind === 'not-opened' ? row.numbers[0] : row.index}
                role="row"
                className="block border-t border-rule py-3 sm:table-row sm:py-0"
              >
                <td role="cell" colSpan={5} className="block text-muted sm:table-cell sm:py-3">{words}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-6 space-y-1 text-ink">
        <p className={sentence}>
          {report.tutorialMs !== null && `Tutorial: ${spanWords(report.tutorialMs)}. `}
          {`Breaks taken: ${spanWords(report.breaksMs)}.`}
          {report.fullDay && ` Break time left unused: ${spanWords(report.fullDay.breakLeftMs)}.`}
        </p>
        <p className={sentence}>
          {report.fullDay
            ? `The day took ${spanWords(report.fullDay.dayMs)} of the 8 hours.`
            : `Your last block ended ${spanWords(report.lastBlockEndedAfterMs)} after the day began.`}
        </p>
      </div>
    </section>
  );
}

function SubjectTable({ title, column, rows, names, className = '' }: {
  title: string;
  column: string;
  rows: CategoryRow[];
  names: Record<string, string>;
  className?: string;
}) {
  if (rows.length === 0) return null;
  return (
    <table className={`w-full border-collapse self-start text-left ${className}`}>
      <caption className="pb-3 text-left text-lg font-semibold text-ink">{title}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{column}</th>
          <th scope="col">Correct</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-rule last:border-b">
            <th scope="row" className="py-2.5 pr-4 align-top font-normal text-ink">{names[row.key] ?? row.key}</th>
            <td className="whitespace-nowrap py-2.5 text-right align-top tabular-nums text-ink">{tallyWords(row)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ExamDayReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // As on the dashboard: proxy.ts proves that a session exists, and this asks
  // the sign-in service whose it is.
  if (!data.user) redirect('/login');

  // Not this student's day, not a day, still running, or nothing to show: all
  // of them are "not found", so that the address says nothing about a day
  // that is not the reader's.
  const report = await loadExamDayReport(serviceClient(), data.user.id, id);
  if (!report) notFound();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Wordmark href="/dashboard" className="text-chrome" />
          <div className="flex items-center gap-4 text-[0.9375rem]">
            <span className="hidden text-muted sm:inline">{data.user.email}</span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="font-semibold text-chrome underline-offset-4 hover:underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-[0.9375rem]">
          <Link href="/dashboard" className="font-semibold text-chrome underline-offset-4 hover:underline">
            Back to your dashboard
          </Link>
        </p>
        <h1 className="mt-6 font-display text-[1.625rem] font-medium leading-[1.15] tracking-[-0.01em] text-muted sm:text-[2rem]">
          Exam day, <LocalTime iso={report.startedAt} kind="date" />
        </h1>

        <Head report={report} />
        <p className="mt-6"><Link href={`/dashboard/exam-days/${id}/review`} className="font-semibold text-chrome underline underline-offset-4">Review completed answers</Link></p>
        <HowTheDayRan report={report} />

        <section aria-labelledby="by-subject" className="mt-16 border-t border-rule pt-10">
          <h2 id="by-subject" className={sectionTitle}>By subject</h2>
          <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-2">
            <SubjectTable title="By system" column="System" rows={report.bySystem} names={LABELS.systems} />
            <div className="self-start lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <SubjectTable title="By discipline" column="Discipline" rows={report.byDiscipline} names={LABELS.disciplines} />
              <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-muted">
                A question can count under more than one discipline, and a few count under none.
              </p>
            </div>
            <SubjectTable
              title="By physician task"
              column="Physician task"
              rows={report.byCompetency}
              names={LABELS.competencies}
              className="lg:col-start-1 lg:row-start-2"
            />
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-6 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Disclaimer className="max-w-[70ch] text-xs leading-relaxed text-muted" />
          <nav aria-label="Footer" className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link href="/privacy" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
            <Link href="/terms" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
