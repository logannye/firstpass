import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Wordmark } from '@/components/site/Wordmark';
import { loadBlockReview } from '@/lib/exam/block-review';
import {
  FILTERS, asFilter, clock, filterQuestions,
  type BlockQuestion, type ReviewFilter,
} from '@/lib/exam/block-review-core';
import { serviceClient } from '@/lib/exam/db';
import { percentOf } from '@/lib/exam/report-core';
import { createClient } from '@/lib/supabase/server';

// One finished study block, opened again: each question as it was answered,
// its key and explanation, how long it was open and the answers it went
// through. Every word of the page is in this file. What each value means is
// in lib/exam/block-review-core.ts, and which rows are read, and whose, is in
// lib/exam/block-review.ts.
//
// It states what happened and nothing else: no advice, no prediction, and
// nothing about any other student.

export const metadata: Metadata = { title: 'Study block', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const NAMES: Record<ReviewFilter, string> = {
  all: 'All',
  wrong: 'Incorrect',
  marked: 'Marked',
  slow: 'Over 90 seconds',
  changed: 'Changed answer',
};

const link = 'font-semibold text-chrome underline underline-offset-4';

function Question({ q }: { q: BlockQuestion }) {
  return (
    <li className="break-words border-t border-rule pt-5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-semibold text-ink">Question {q.number}</h2>
        <span className="text-sm font-semibold text-ink">{q.chosen === null ? 'Not answered' : q.correct ? 'Correct' : 'Incorrect'}</span>
        {q.marked && <span className="text-sm text-muted">Marked</span>}
      </div>
      <p className="mt-3 leading-relaxed text-muted">Your answer: {q.chosen ? `${q.chosen}. ${q.chosenText ?? ''}` : 'Not answered'}</p>
      <p className="mt-2 leading-relaxed text-ink">Correct answer: {q.answer}. {q.answerText}</p>
      {q.seconds !== null && <p className="mt-2 leading-relaxed tabular-nums text-muted">Time open: {clock(q.seconds)}</p>}
      {q.changed && <p className="mt-2 leading-relaxed text-muted">Changed answer: {q.letters.join(', then ')}</p>}
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-chrome underline-offset-4 hover:underline">Show the question</summary>
        <div className="mt-3 space-y-3 leading-relaxed text-ink">
          {q.parts.map((part, index) => part.kind === 'text'
            ? <p key={index} className="whitespace-pre-line">{part.text}</p>
            : (
              // A chart of the stem, as its numbers.
              <figure key={index}>
                <table>
                  {part.title && <caption className="pb-2 text-left font-semibold">{part.title}</caption>}
                  <tbody>
                    {part.points.map((point, at) => (
                      <tr key={at}>
                        <th scope="row" className="pr-8 text-left font-normal">{point.label}</th>
                        <td className="tabular-nums">{point.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {part.caption && <figcaption className="mt-2 text-sm text-muted">{part.caption}</figcaption>}
              </figure>
            ))}
          {q.figures.map((figure) => (
            // A plain image: the file is the exam's own, behind the same sign-in.
            <img key={figure.src} src={figure.src} alt={figure.alt} className="max-w-full" />
          ))}
          <ul className="space-y-1">
            {q.options.map((option) => <li key={option.label}>{option.label}. {option.text}</li>)}
          </ul>
        </div>
      </details>
      {q.explanation
        ? (
          <div className="mt-4 space-y-3 leading-relaxed text-ink">
            <h3 className="font-semibold">Explanation</h3>
            {q.explanation.split(/\n\s*\n/).map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}
          </div>
        )
        : <p className="mt-4 text-sm text-muted">An explanation is not available for this question.</p>}
    </li>
  );
}

export default async function StudyBlockPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const { show } = await searchParams;
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) redirect('/login');
  const review = await loadBlockReview(serviceClient(), data.user.id, id);
  if (!review) notFound();

  // A block with no time recorded has nothing to filter by time, so an
  // address that asks for such a filter shows every question.
  const offered = FILTERS.filter((filter) => review.timed || (filter !== 'slow' && filter !== 'changed'));
  const asked = asFilter(show);
  const current = offered.includes(asked) ? asked : 'all';
  const shown = filterQuestions(review.questions, current);
  const percent = percentOf(review.correct, review.given);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule px-5 py-4 sm:px-8">
        <div className="mx-auto max-w-3xl"><Wordmark href="/dashboard" className="text-chrome" /></div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <Link href="/dashboard" className={link}>Back to your dashboard</Link>
        <h1 className="mt-8 font-display text-3xl text-ink">Study block</h1>
        <p className="mt-4 leading-relaxed text-muted">
          <LocalTime iso={review.endedAt} kind="date" />
          <span className="ml-6 tabular-nums text-ink">
            {`${review.correct} of ${review.given} correct${percent === null ? '' : ` (${percent}%)`}`}
          </span>
        </p>
        {review.begunBefore && (
          <p className="mt-4 leading-relaxed text-muted">
            Time on each question is recorded from <LocalTime iso={review.recordedFrom} kind="date" />.
          </p>
        )}
        {!review.timed && !review.begunBefore && (
          <p className="mt-4 leading-relaxed text-muted">No time was recorded for this block.</p>
        )}
        <nav aria-label="Questions shown" className="mt-8">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {offered.map((filter) => (
              <li key={filter}>
                <Link
                  href={filter === 'all' ? `/dashboard/blocks/${id}` : `/dashboard/blocks/${id}?show=${filter}`}
                  aria-current={filter === current ? 'page' : undefined}
                  className={filter === current ? 'font-semibold text-ink' : link}
                >
                  {`${NAMES[filter]} (${filterQuestions(review.questions, filter).length})`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {shown.length === 0
          ? <p className="mt-8 leading-relaxed text-muted">No questions here.</p>
          : <ol className="mt-8 space-y-6">{shown.map((q) => <Question key={q.number} q={q} />)}</ol>}
      </main>
    </div>
  );
}
