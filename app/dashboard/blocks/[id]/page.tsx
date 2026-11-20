import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Wordmark } from '@/components/site/Wordmark';
import { loadBlockReview } from '@/lib/exam/block-review';
import {
  cellWord, clock, filterQuestions, offeredFilters, reviewHref, viewOf,
  type BlockQuestion, type BlockReview, type OptionMatrix, type ReviewFilter,
} from '@/lib/exam/block-review-core';
import { serviceClient } from '@/lib/exam/db';
import { EXAM_LINKS } from '@/lib/exam/launch-link';
import { percentOf } from '@/lib/exam/report-core';
import { LABELS } from '@/lib/exam/report-labels';
import { createClient } from '@/lib/supabase/server';
import { ReviewKeys } from './ReviewKeys';

// One finished study block, opened again to study from: one question at a
// time, drawn whole, with the answer given and the correct answer marked on
// its options, how long it was open and the answers it went through, and its
// explanation when it has one. A rail lists every question of the block with
// its result. Every word of the page is in this file. What each value means,
// and which question an address shows, is in lib/exam/block-review-core.ts;
// which rows are read, and whose, is in lib/exam/block-review.ts.
//
// It states what happened and nothing else: no advice, no prediction, and
// nothing about any other student.
//
// Design: docs/superpowers/specs/2026-11-16-block-review-study-page-design.md.

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// The block, read once for a request: the title and the page both need it,
// and React's cache() gives the second asker the first one's answer. `user`
// is null with nobody signed in, and then nothing else is read.
const load = cache(async (id: string): Promise<{ user: boolean; review: BlockReview | null }> => {
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) return { user: false, review: null };
  return { user: true, review: await loadBlockReview(serviceClient(), data.user.id, id) };
});

// The title names the question on the page. The page changes its question
// without leaving its address's path, and the title is what tells a tab, the
// history and a screen reader (which is read the new title when a link is
// followed) that it did.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const { show, q, view } = await searchParams;
  const { review } = await load(id);
  if (review && view === 'summary') return { title: 'Block summary · Study block', robots: { index: false, follow: false } };
  const current = review ? viewOf(review, show, q).current : null;
  return {
    title: current ? `Question ${current.number} of ${review!.questions.length} · Study block` : 'Study block',
    robots: { index: false, follow: false },
  };
}

// Where a link to a question lands: on the question, not on the top of the
// page. On a phone the rail of a long block is taller than the screen.
const QUESTION = 'question';
const toQuestion = (id: string, filter: ReviewFilter, number: number) => `${reviewHref(id, filter, number)}#${QUESTION}`;

const NAMES: Record<ReviewFilter, string> = {
  all: 'All',
  wrong: 'Missed',
  marked: 'Marked',
  slow: 'Over 90 seconds',
  changed: 'Changed answer',
};

const link = 'font-semibold text-chrome underline underline-offset-4';
const primary = 'inline-flex min-h-11 items-center justify-center rounded-md bg-chrome px-4 py-2 text-center font-semibold text-white hover:opacity-90';

const resultOf = (q: BlockQuestion) => q.chosen === null ? 'Not answered' : q.correct ? 'Correct' : 'Incorrect';

function BlockHeader() {
  return (
    <header className="border-b border-rule px-5 py-3 sm:px-8">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Wordmark href="/dashboard" className="text-chrome" />
        <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm font-semibold text-chrome hover:underline">Back to dashboard</Link>
      </div>
    </header>
  );
}

function BlockSummary({ id, review }: { id: string; review: BlockReview }) {
  const count = review.given;
  const answered = review.questions.filter((q) => q.chosen !== null).length;
  const missed = filterQuestions(review.questions, 'wrong').length;
  const marked = filterQuestions(review.questions, 'marked').length;
  const actions: { filter: ReviewFilter; label: string }[] = [];
  if (missed) actions.push({ filter: 'wrong', label: `Review ${missed} missed question${missed === 1 ? '' : 's'}` });
  if (marked) actions.push({ filter: 'marked', label: `Review ${marked} marked question${marked === 1 ? '' : 's'}` });
  if (count) actions.push({ filter: 'all', label: count === 1 ? 'Review the question' : `Review all ${count} questions` });

  return (
    <div className="min-h-dvh">
      <BlockHeader />
      <main className="mx-auto max-w-[38rem] px-5 py-8 sm:px-8 sm:py-14" aria-labelledby="studyScore">
        <p className="text-sm font-semibold text-chrome">Study block complete</p>
        <h1 id="studyScore" className="mt-2 font-display text-4xl leading-tight text-ink sm:text-5xl">
          {count ? `${review.correct} of ${count} correct` : 'No questions in this block'}
        </h1>
        {count > 0 && (
          <>
            <p className="mt-3 text-muted">{`${answered} of ${count} questions answered`}</p>
            <nav aria-label="Review this block" className="mt-7 grid gap-2.5">
              {actions.map(({ filter, label }, index) => (
                <Link key={filter}
                  id={index === 0 ? 'reviewBlock' : undefined}
                  autoFocus={index === 0}
                  href={`${reviewHref(id, filter, null)}${filter === 'all' ? '' : '#question'}`}
                  className={index === 0 ? primary : 'inline-flex min-h-11 items-center justify-center rounded-md border border-rule px-4 py-2 text-center font-semibold text-chrome hover:bg-mist'}
                >{label}</Link>
              ))}
            </nav>
            <details className="mt-7 border-y border-rule">
              <summary className="cursor-pointer py-3 font-semibold text-ink">Answer key</summary>
              <ol className="divide-y divide-rule">
                {review.questions.map((question) => {
                  const explanation = question.teaching?.point ?? question.explanation;
                  return (
                    <li key={question.number} className="space-y-2 py-4 leading-relaxed text-ink">
                      <div className="flex flex-wrap items-center justify-between gap-x-3">
                        <Link href={toQuestion(id, 'all', question.number)} prefetch={false} aria-label={`Review question ${question.number}`} className={`inline-flex min-h-11 items-center ${link}`}>
                          {`Question ${question.number}`}
                        </Link>
                        <span className="text-sm font-semibold">{resultOf(question)}{question.marked ? ' · Marked' : ''}</span>
                      </div>
                      {!question.correct && question.chosen && (
                        <p><span className="font-semibold">Your answer</span>{` · ${question.chosen}. ${question.chosenText ?? question.chosen}`}</p>
                      )}
                      <p><span className="font-semibold">Correct answer</span>{` · ${question.answer}. ${question.answerText}`}</p>
                      {explanation && <p className="whitespace-pre-line text-muted">{explanation}</p>}
                    </li>
                  );
                })}
              </ol>
            </details>
          </>
        )}
        <a href={EXAM_LINKS.study} className={`mt-3 inline-flex min-h-11 items-center ${link}`}>Start another block</a>
      </main>
    </div>
  );
}

// The rail: every question of the block, with its result as a sign beside
// its number. The sign is for the eye; the link is named in words.
function Rail({ id, review, filter, shown, current }: {
  id: string; review: BlockReview; filter: ReviewFilter; shown: BlockQuestion[]; current: BlockQuestion | null;
}) {
  return (
    <nav aria-label="Questions of this block" className="min-w-0">
      <ol className={filter === 'all'
        ? 'grid grid-cols-5 gap-1 sm:grid-cols-10 lg:grid-cols-2'
        : 'flex gap-1 overflow-x-auto py-1 lg:grid lg:grid-cols-2 lg:overflow-visible'}>
        {review.questions.map((q) => {
          const here = q === current;
          const within = shown.includes(q);
          const sign = q.chosen === null ? '–' : q.correct ? '✓' : '✗';
          return (
            <li key={q.number}>
              <Link
                // A question outside the filter is still a question of the
                // block: choosing it leaves the filter.
                href={toQuestion(id, within ? filter : 'all', q.number)}
                // Not fetched ahead of time. A link in view is, by default,
                // and the rail is in view the whole time: forty questions
                // would be forty requests, each with a sign-in check, for
                // every question read. Next and Previous are fetched ahead.
                prefetch={false}
                aria-label={`Question ${q.number}: ${resultOf(q).toLowerCase()}${q.marked ? ', marked' : ''}${within ? '' : ', open in all questions'}`}
                title={within ? undefined : `Open question ${q.number} in all questions`}
                aria-current={here ? 'true' : undefined}
                className={`flex min-h-11 min-w-11 items-center justify-center gap-1 rounded px-2 py-1 tabular-nums hover:bg-mist ${
                  here ? 'bg-mist font-semibold text-ink' : within ? 'text-ink' : 'text-muted'}`}
              >
                <span aria-hidden="true" className={q.chosen === null ? 'text-muted' : q.correct ? 'text-chrome' : 'text-alert'}>{sign}</span>
                {q.number}
                {q.marked && (
                  <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 fill-current">
                    <path d="M2 1h1.2v10H2zM4 1.5h6L8.6 3.75 10 6H4z" />
                  </svg>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function AnswerMatrix({ matrix, chosen, answer }: { matrix: OptionMatrix; chosen: string | null; answer: string }) {
  const selected = matrix.rows.find((row) => row.label === chosen);
  const correct = matrix.rows.find((row) => row.label === answer);
  const differs = matrix.headers.map((_, index) => selected && correct &&
    selected.cells[index].trim() !== correct.cells[index].trim());
  const heading = 'border-b border-rule bg-mist px-3 py-2.5 align-top text-left font-semibold sm:sticky sm:top-0';

  return (
    <div id="answer-matrix" tabIndex={-1} className="mt-6 max-w-full scroll-mt-4 overflow-x-auto sm:overflow-visible">
      <table aria-label="Answer options" className="w-full min-w-[30rem] table-fixed border-separate border-spacing-0 border border-rule text-base leading-snug text-ink sm:min-w-0">
        <thead>
          <tr>
            <th scope="col" className={`${heading} w-[6.5rem] sm:w-[8.5rem]`}>Answer</th>
            {matrix.headers.map((header, index) => (
              <th key={index} scope="col" className={`${heading} border-l border-rule`}>
                {header}
                {differs[index] && <span className="block text-sm font-medium text-chrome">Answers differ</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => {
            const given = row.label === chosen;
            const key = row.label === answer;
            return (
              <tr key={row.label}>
                <th scope="row" className="border-b border-rule px-3 py-2.5 text-left align-top font-semibold">
                  {row.label}
                  {given && <span className={`block text-sm ${key ? 'text-chrome' : 'text-alert'}`}>Your answer</span>}
                  {key && <span className="block text-sm text-chrome">Correct answer</span>}
                </th>
                {row.cells.map((cell, index) => (
                  <td key={index} className={`border-b border-l border-rule px-3 py-2.5 align-top ${(given || key) && differs[index] ? 'bg-mist font-semibold' : ''}`}>
                    {cellWord(cell) === cell ? cell : <><span aria-hidden="true">{cell}</span><span className="sr-only">{cellWord(cell)}</span></>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Question({ q, of, progress }: { q: BlockQuestion; of: number; progress: string | null }) {
  // The bank's own names for what the question is about. A key the names do
  // not know is not printed.
  const disciplines = q.disciplines.map((key) => LABELS.disciplines[key]).filter(Boolean).join(', ');
  const about = [q.system ? LABELS.systems[q.system] : null, disciplines].filter(Boolean).join(' · ');
  const firstRationale = progress && q.teaching ? q.teaching.given ?? q.teaching.right : null;
  return (
    <article id={QUESTION} tabIndex={-1} aria-labelledby="question-title" className="group/question min-w-0 scroll-mt-6 break-words focus-visible:outline-none">
      {progress && <p className="mb-1 text-sm font-semibold text-chrome">{progress}</p>}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="question-title" className="rounded-sm font-display text-2xl text-ink group-focus-visible/question:outline-2 group-focus-visible/question:outline-offset-2 group-focus-visible/question:outline-chrome">{`Question ${q.number} of ${of}`}</h2>
        <span className={`text-sm font-semibold ${q.chosen !== null && !q.correct ? 'text-alert' : 'text-ink'}`}>{resultOf(q)}</span>
        {q.marked && <span className="text-sm text-muted">Marked</span>}
      </div>
      {firstRationale && (
        <section aria-label="Answer reasoning" className="mt-4 max-w-[70ch] rounded-md border border-rule bg-mist px-4 py-3 leading-relaxed text-ink">
          <h3 className="font-semibold">
            {firstRationale.label === q.answer ? 'Correct answer' : 'Your answer'} · {firstRationale.label}
            {!q.matrix && `. ${firstRationale.label === q.answer ? q.answerText : q.chosenText ?? q.chosen}`}
          </h3>
          <p className="mt-1">{firstRationale.why}</p>
          {q.matrix && <a href="#answer-matrix" className={`mt-2 inline-block ${link}`}>See answer matrix</a>}
        </section>
      )}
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
      {q.matrix ? <AnswerMatrix matrix={q.matrix} chosen={q.chosen} answer={q.answer} /> : (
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
      )}

      {q.teaching
        // In parts, in the order they are read (teachingOf): the point, why
        // the answer given is not correct, why the key is, the other options.
        ? (
          <section aria-label="Explanation" className="mt-8 max-w-[70ch] space-y-3 leading-relaxed text-ink">
            <h3 className="font-semibold">Explanation</h3>
            <p>{q.teaching.point}</p>
            {q.teaching.given && firstRationale !== q.teaching.given && (
              <>
                <h4 className="pt-2 font-semibold">{`Why ${q.teaching.given.label} is not correct`}</h4>
                <p>{q.teaching.given.why}</p>
              </>
            )}
            {firstRationale !== q.teaching.right && (
              <>
                <h4 className="pt-2 font-semibold">{`Why ${q.teaching.right.label} is correct`}</h4>
                <p>{q.teaching.right.why}</p>
              </>
            )}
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

export default async function StudyBlockPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { show, q, view: screen } = await searchParams;
  const { user, review } = await load(id);
  if (!user) redirect('/login');
  if (!review) notFound();
  if (screen === 'summary') return <BlockSummary id={id} review={review} />;

  const view = viewOf(review, show, q);
  const percent = percentOf(review.correct, review.given);
  const previous = view.previous ? toQuestion(id, view.filter, view.previous.number) : null;
  const next = view.next ? toQuestion(id, view.filter, view.next.number) : null;
  const setName = view.filter === 'wrong' || view.filter === 'marked' ? NAMES[view.filter] : null;
  const progress = setName && view.position !== null
    ? `${setName} question ${view.position} of ${view.shown.length}`
    : null;

  return (
    <div className="min-h-dvh">
      <BlockHeader />
      <main className="mx-auto max-w-5xl px-5 py-5 sm:px-8 sm:py-10">
        <Link href={`${reviewHref(id, 'all', null)}?view=summary`} className={link}>Block summary</Link>
        <h1 className="mt-4 font-display text-3xl text-ink sm:mt-8">Study block</h1>
        <p className="mt-2 flex flex-wrap gap-x-6 leading-relaxed text-muted sm:mt-4">
          <LocalTime iso={review.endedAt} kind="date" />
          <span className="tabular-nums text-ink">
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
        <nav aria-label="Questions shown" className="mt-4">
          <ul className="flex gap-2 overflow-x-auto py-1 sm:flex-wrap">
            {offeredFilters(review).map((filter) => (
              <li key={filter}>
                <Link
                  href={reviewHref(id, filter, null)}
                  aria-current={filter === view.filter ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-md border px-3 text-sm font-semibold ${
                    filter === view.filter ? 'border-chrome bg-mist text-ink' : 'border-rule text-chrome hover:bg-mist'}`}
                >
                  {`${NAMES[filter]} (${filterQuestions(review.questions, filter).length})`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-4 grid min-w-0 gap-4 border-t border-rule pt-4 lg:mt-8 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-12 lg:pt-8">
          <Rail id={id} review={review} filter={view.filter} shown={view.shown} current={view.current} />
          {view.current === null
            ? (
              <div className="space-y-4">
                <p className="leading-relaxed text-muted">
                  {view.filter === 'wrong' ? 'You answered every question correctly.' :
                    view.filter === 'marked' ? 'You didn’t mark any questions in this block.' : 'No questions in this set.'}
                </p>
                <Link href={reviewHref(id, 'all', null)} className={link}>Review all questions</Link>
              </div>
            )
            : (
              <div className="min-w-0">
                <Question q={view.current} of={review.questions.length} progress={progress} />
                <nav aria-label="Previous and next question" className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                  {previous && <Link href={previous} className={`inline-flex min-h-11 items-center ${link}`}>{setName ? `Previous ${setName.toLowerCase()} question` : `Previous: question ${view.previous!.number}`}</Link>}
                  {next
                    ? <Link href={next} className={`ml-auto ${primary}`}>{setName ? `Next ${setName.toLowerCase()} question` : `Next: question ${view.next!.number}`}</Link>
                    : <Link href="/dashboard" className={`ml-auto ${primary}`}>Finish review</Link>}
                </nav>
                {(previous || next) && <p className="mt-4 hidden text-sm text-muted sm:block">The left and right arrow keys move between questions.</p>}
              </div>
            )}
        </div>
        <ReviewKeys previous={previous} next={next} />
      </main>
    </div>
  );
}
