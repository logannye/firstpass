'use client';

import { useEffect, type MouseEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Wordmark } from '@/components/site/Wordmark';
import { clock, filterQuestions, offeredFilters, reviewHref, viewOf,
  type BlockQuestion, type BlockReview, type ReviewFilter } from '@/lib/exam/block-review-core';
import { percentOf } from '@/lib/exam/report-core';
import { LABELS } from '@/lib/exam/report-labels';
import { ReviewKeys } from './ReviewKeys';

// Where a link to a question lands: on the question, not on the top of the
// page. On a phone the rail of a long block is taller than the screen.
const QUESTION = 'question';
const toQuestion = (id: string, filter: ReviewFilter, number: number) => `${reviewHref(id, filter, number)}#${QUESTION}`;

const NAMES: Record<ReviewFilter, string> = {
  all: 'All',
  wrong: 'Incorrect',
  marked: 'Marked',
  slow: 'Over 90 seconds',
  changed: 'Changed answer',
};

const link = 'font-semibold text-chrome underline underline-offset-4';

const resultOf = (q: BlockQuestion) => q.chosen === null ? 'Not answered' : q.correct ? 'Correct' : 'Incorrect';

// The rail: every question of the block, with its result as a sign beside
// its number. The sign is for the eye; the link is named in words.
function Rail({ id, review, filter, shown, current }: {
  id: string; review: BlockReview; filter: ReviewFilter; shown: BlockQuestion[]; current: BlockQuestion | null;
}) {
  return (
    <nav aria-label="Questions of this block">
      <ol className="grid grid-cols-5 gap-1 sm:grid-cols-10 lg:grid-cols-2">
        {review.questions.map((q) => {
          const here = q === current;
          const within = shown.includes(q);
          const sign = q.chosen === null ? '–' : q.correct ? '✓' : '✗';
          return (
            <li key={q.number}>
              <a
                // A question outside the filter is still a question of the
                // block: choosing it leaves the filter.
                href={toQuestion(id, within ? filter : 'all', q.number)}
                aria-label={`Question ${q.number}: ${resultOf(q).toLowerCase()}${q.marked ? ', marked' : ''}`}
                aria-current={here ? 'true' : undefined}
                className={`flex items-center gap-2 rounded px-2 py-1 tabular-nums hover:bg-mist ${
                  here ? 'bg-mist font-semibold text-ink' : within ? 'text-ink' : 'text-muted'}`}
              >
                <span aria-hidden="true" className={q.chosen === null ? 'text-muted' : q.correct ? 'text-chrome' : 'text-alert'}>{sign}</span>
                {q.number}
                {q.marked && (
                  <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 fill-current">
                    <path d="M2 1h1.2v10H2zM4 1.5h6L8.6 3.75 10 6H4z" />
                  </svg>
                )}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Question({ q, of }: { q: BlockQuestion; of: number }) {
  // The bank's own names for what the question is about. A key the names do
  // not know is not printed.
  const disciplines = q.disciplines.map((key) => LABELS.disciplines[key]).filter(Boolean).join(', ');
  const about = [q.system ? LABELS.systems[q.system] : null, disciplines].filter(Boolean).join(' · ');
  return (
    <article id={QUESTION} aria-labelledby="question-title" className="min-w-0 scroll-mt-6 break-words">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="question-title" tabIndex={-1} className="font-display text-2xl text-ink">{`Question ${q.number} of ${of}`}</h2>
        <span className={`text-sm font-semibold ${q.chosen !== null && !q.correct ? 'text-alert' : 'text-ink'}`}>{resultOf(q)}</span>
        {q.marked && <span className="text-sm text-muted">Marked</span>}
      </div>
      {about && <p className="mt-2 text-sm text-muted">{about}</p>}
      {(q.seconds !== null || q.changed) && (
        <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums text-muted">
          {q.seconds !== null && <span>{`Time open: ${clock(q.seconds)}`}</span>}
          {q.changed && <span>{`Changed answer: ${q.letters.join(', then ')}`}</span>}
        </p>
      )}

      <div className="mt-6 max-w-[70ch] space-y-3 leading-relaxed text-ink">
        {q.parts.map((part, index) => part.kind === 'text'
          ? <p key={index} className="whitespace-pre-line">{part.text}</p>
          : part.kind === 'heading' ? <h3 key={index} className="font-semibold">{part.text}</h3>
          : part.kind === 'table' ? (
            <div key={index} className="overflow-x-auto">
              <table className="text-left tabular-nums">
                {part.caption && <caption className="pb-2 text-left font-semibold">{part.caption}</caption>}
                <thead><tr>{part.headers.map((header, i) => <th key={i} scope="col" className="pr-6">{header}</th>)}</tr></thead>
                <tbody>{part.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 && part.rowHeaders
                  ? <th key={j} scope="row" className="pr-6 font-normal">{cell}</th>
                  : <td key={j} className="pr-6">{cell}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : (
            // A chart of the stem, as its numbers.
            <figure key={index}>
              <table>
                {part.title && <caption className="pb-2 text-left font-semibold">{part.title}</caption>}
                {part.columnHeaders && <thead><tr>{part.columnHeaders.map((header, column) => (
                  <th key={column} scope="col" className="pr-8 text-left">{header}</th>
                ))}</tr></thead>}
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
      </div>

      {/* The answer given and the correct answer, marked where they are: in
          words, with colour only beside them. */}
      <ul aria-label="Answer options" className="mt-6 max-w-[70ch] space-y-2 leading-relaxed text-ink">
        {q.options.map((option) => {
          const key = option.label === q.answer;
          const given = option.label === q.chosen;
          return (
            <li
              key={option.label}
              className={`flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded border px-3 py-2 ${
                key ? 'border-chrome bg-mist' : given ? 'border-alert' : 'border-rule'}`}
            >
              {/* The words take the room, so the marks sit together at the end. */}
              <span className="mr-auto min-w-0">{`${option.label}. ${option.text}`}</span>
              {given && <span className={`text-sm font-semibold ${key ? 'text-chrome' : 'text-alert'}`}>Your answer</span>}
              {key && <span className="text-sm font-semibold text-chrome">Correct answer</span>}
            </li>
          );
        })}
      </ul>

      {q.teaching
        // In parts, in the order they are read (teachingOf): the point, why
        // the answer given is not correct, why the key is, the other options.
        ? (
          <section aria-label="Explanation" className="mt-8 max-w-[70ch] space-y-3 leading-relaxed text-ink">
            <h3 className="font-semibold">Explanation</h3>
            <p>{q.teaching.point}</p>
            {q.teaching.given && (
              <>
                <h4 className="pt-2 font-semibold">{`Why ${q.teaching.given.label} is not correct`}</h4>
                <p>{q.teaching.given.why}</p>
              </>
            )}
            <h4 className="pt-2 font-semibold">{`Why ${q.teaching.right.label} is correct`}</h4>
            <p>{q.teaching.right.why}</p>
            {q.teaching.others.length > 0 && (
              <>
                <h4 className="pt-2 font-semibold">The other options</h4>
                <ul className="space-y-2">
                  {q.teaching.others.map((other) => (
                    <li key={other.label}>
                      <span className="font-semibold">{`${other.label}.`}</span>{` ${other.why}`}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )
        // A question without an explanation shows nothing in its place.
        : q.explanation && (
          <section aria-label="Explanation" className="mt-8 max-w-[70ch] space-y-3 leading-relaxed text-ink">
            <h3 className="font-semibold">Explanation</h3>
            {q.explanation.split(/\n\s*\n/).map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}
          </section>
        )}
    </article>
  );
}

export function BlockReviewReader({ id, review, initialShow, initialQuestion }: {
  id: string; review: BlockReview; initialShow?: string; initialQuestion?: string;
}) {
  const search = useSearchParams();
  const show = search ? search.get('show') : initialShow;
  const q = search ? search.get('q') : initialQuestion;
  const view = viewOf(review, show, q);
  const percent = percentOf(review.correct, review.given);
  const previous = view.previous ? toQuestion(id, view.filter, view.previous.number) : null;
  const next = view.next ? toQuestion(id, view.filter, view.next.number) : null;

  const title = view.current
    ? `Question ${view.current.number} of ${review.questions.length} · Study block | firstpass`
    : 'Study block | firstpass';
  useEffect(() => {
    document.title = title;
    if (window.location.hash === '#question') {
      const heading = document.getElementById('question-title');
      heading?.focus({ preventScroll: true });
      document.getElementById(QUESTION)?.scrollIntoView({ block: 'start' });
    }
  }, [title, show, q]);

  function followQuestion(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== location.origin || anchor.pathname !== location.pathname ||
        anchor.target || anchor.hasAttribute('download')) return;
    event.preventDefault();
    if (anchor.href !== location.href) window.history.pushState(null, '', anchor.href);
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule px-5 py-4 sm:px-8">
        <div className="mx-auto max-w-5xl"><Wordmark href="/dashboard" className="text-chrome" /></div>
      </header>
      <main onClick={followQuestion} className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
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
            {offeredFilters(review).map((filter) => (
              <li key={filter}>
                <a
                  href={reviewHref(id, filter, null)}
                  aria-current={filter === view.filter ? 'page' : undefined}
                  className={filter === view.filter ? 'font-semibold text-ink' : link}
                >
                  {`${NAMES[filter]} (${filterQuestions(review.questions, filter).length})`}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-8 grid gap-8 border-t border-rule pt-8 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-12">
          <Rail id={id} review={review} filter={view.filter} shown={view.shown} current={view.current} />
          {view.current === null
            ? <p className="leading-relaxed text-muted">No questions here.</p>
            : (
              <div className="min-w-0">
                <Question q={view.current} of={review.questions.length} />
                {(previous || next) && (
                  <>
                    <nav aria-label="Previous and next question" className="mt-10 flex flex-wrap justify-between gap-4 border-t border-rule pt-5">
                      {previous ? <a href={previous} className={link}>{`Previous: question ${view.previous!.number}`}</a> : <span />}
                      {next ? <a href={next} className={link}>{`Next: question ${view.next!.number}`}</a> : <span />}
                    </nav>
                    <p className="mt-4 hidden text-sm text-muted sm:block">The left and right arrow keys move between questions.</p>
                  </>
                )}
              </div>
            )}
        </div>
        <ReviewKeys previous={previous} next={next} />
      </main>
    </div>
  );
}
