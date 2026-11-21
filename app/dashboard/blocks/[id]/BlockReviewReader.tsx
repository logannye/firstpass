'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Wordmark } from '@/components/site/Wordmark';
import { cellWord, clock, filterQuestions, offeredFilters, reviewHref, viewOf,
  type BlockQuestion, type BlockReview, type OptionMatrix, type ReviewFilter } from '@/lib/exam/block-review-core';
import { EXAM_LINKS } from '@/lib/exam/launch-link';
import { percentOf } from '@/lib/exam/report-core';
import { LABELS } from '@/lib/exam/report-labels';
import { MissedReviewWriter, type InitialMissedVisit } from './MissedReviewWriter';
import { ReviewKeys } from './ReviewKeys';
import { reviewParagraph, reviewText } from './ReviewHighlights';
import type { StudyHighlight } from '@/lib/exam/study-reasoning';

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
                <a key={filter}
                  id={index === 0 ? 'reviewBlock' : undefined}
                  autoFocus={index === 0}
                  href={`${reviewHref(id, filter, null)}#question`}
                  className={index === 0 ? primary : 'inline-flex min-h-11 items-center justify-center rounded-md border border-rule px-4 py-2 text-center font-semibold text-chrome hover:bg-mist'}
                >{label}</a>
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
                        <a href={toQuestion(id, 'all', question.number)} aria-label={`Review question ${question.number}`} className={`inline-flex min-h-11 items-center ${link}`}>
                          {`Question ${question.number}`}
                        </a>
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
              <a
                // A question outside the filter is still a question of the
                // block: choosing it leaves the filter.
                href={toQuestion(id, within ? filter : 'all', q.number)}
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
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type ReviewFinding = NonNullable<BlockQuestion['distinction']>['finding'];
type MatrixFinding = Extract<ReviewFinding['target'], { kind: 'matrix' }>;

// Native fragment navigation keeps the browser's focus, Back and copy-link
// behaviour; the annotation is shown only while its original evidence is targeted.
function FindingEvidence({ finding, children }: { finding: ReviewFinding; children: ReactNode }) {
  return (
    <section id="decisive-finding" tabIndex={-1} aria-label="Decisive finding" className="review-finding scroll-mt-5 rounded-sm">
      <div className="finding-caption mb-3 border-l-4 border-chrome bg-mist px-4 py-3 leading-snug">
        <h3 className="font-semibold text-chrome">Decisive finding</h3>
        <p className="mt-1 text-ink">{finding.why}</p>
        <a href="#review-reasoning" className={`mt-2 inline-block text-sm ${link}`}>Back to reasoning</a>
      </div>
      {children}
    </section>
  );
}

function StemParagraph({ text, finding, partIndex, highlights, plain, breaks }: {
  text: string; finding?: ReviewFinding; partIndex: number; highlights: StudyHighlight[]; plain: boolean; breaks?: number[];
}) {
  const target = finding?.target;
  const quote = target?.kind === 'phrase' && target.partIndex === partIndex ? target.quote : null;
  const start = quote ? text.indexOf(quote) : -1;
  const editorial = quote && start >= 0 ? { start, end: start + quote.length } : undefined;
  const paragraph = <p className="whitespace-pre-line">
    {reviewParagraph(text, `stem:${partIndex}`, highlights, plain, breaks, editorial)}
  </p>;
  return finding && editorial ? <FindingEvidence finding={finding}>{paragraph}</FindingEvidence> : paragraph;
}

function StemTable({ part, partIndex, highlights, finding }: {
  part: Extract<BlockQuestion['parts'][number], { kind: 'table' }>; partIndex: number;
  highlights: StudyHighlight[]; finding?: ReviewFinding;
}) {
  const target = finding?.target;
  const comparison = target?.kind === 'table' && target.partIndex === partIndex ? target : null;
  const root = `stem:${partIndex}`;
  const table = (
    <div className="overflow-x-auto">
      <table className={`text-left tabular-nums${comparison ? ' finding-table' : ''}`}>
        {part.caption && <caption className="pb-2 text-left font-semibold">{reviewText(part.caption, `${root}:caption`, highlights)}</caption>}
        <thead><tr>{part.headers.map((header, j) =>
          <th key={j} scope="col" className="pr-6">{reviewText(header, `${root}:header:${j}`, highlights)}</th>
        )}</tr></thead>
        <tbody>{part.rows.map((row, i) => {
          const selected = comparison?.rows.some(entry => entry.label === row[0]);
          return <tr key={i}>{row.map((cell, j) => {
            const text = reviewText(cell, `${root}:cell:${i}:${j}`, highlights);
            if (j === 0 && part.rowHeaders) {
              return <th key={j} scope="row" data-comparison-label={selected || undefined} className="pr-6 font-normal">{text}</th>;
            }
            return <td key={j} data-finding-mark={selected && comparison?.columns.includes(part.headers[j]) || undefined} className="pr-6">{text}</td>;
          })}</tr>;
        })}</tbody>
      </table>
    </div>
  );
  return comparison && finding ? <FindingEvidence finding={finding}>{table}</FindingEvidence> : table;
}

function StudentNote({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useLayoutEffect(() => {
    const element = paragraph.current;
    if (!element) return;
    let mounted = true;
    function measure() {
      if (!mounted || !element?.clientWidth) return;
      // scrollHeight retains the entire text when CSS clamps the preview.
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      const overFourLines = element.scrollHeight > 4 * lineHeight + 1;
      setLong(overFourLines);
      if (!overFourLines) setExpanded(false);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    document.fonts.ready.then(measure);
    return () => { mounted = false; observer.disconnect(); };
  }, [text]);

  return (
    <section aria-label="Your note" className="mt-3 border-l-2 border-amber-500 pl-3 text-ink">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h4 className="text-sm font-semibold leading-snug">Your note</h4>
        {long && <button type="button" aria-controls={id} aria-expanded={expanded}
          className={`cursor-pointer text-sm ${link}`} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : 'Show full note'}
        </button>}
      </div>
      <p id={id} ref={paragraph} className={`mt-1 whitespace-pre-wrap leading-snug${long && !expanded ? ' line-clamp-4' : ''}`}>{text}</p>
    </section>
  );
}

function AnswerMatrix({ matrix, chosen, answer, target, highlights }: {
  matrix: OptionMatrix; chosen: string | null; answer: string; target?: MatrixFinding; highlights: StudyHighlight[];
}) {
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
                {reviewText(header, `matrix:header:${index}`, highlights)}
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
                  <td key={index} data-finding-mark={target?.rowLabel === row.label && target.columnIndex === index || undefined} className={`border-b border-l border-rule px-3 py-2.5 align-top ${(given || key) && differs[index] ? 'bg-mist font-semibold' : ''}`}>
                    {cellWord(cell) === cell ? reviewText(cell, `option:${row.label}:cell:${index}`, highlights) : <><span aria-hidden="true">{reviewText(cell, `option:${row.label}:cell:${index}`, highlights)}</span><span className="sr-only">{cellWord(cell)}</span></>}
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

type FinishAction = { id: string; question: number; version: number; onSubmit: (event: FormEvent) => void };

function FinishLink({ action, className, children }: { action?: FinishAction; className: string; children: ReactNode }) {
  if (!action) return <Link href="/dashboard" className={className}>{children}</Link>;
  return <form method="post" action={`/api/block/${action.id}/missed-review`} onSubmit={action.onSubmit} className="ml-auto">
    <input type="hidden" name="question" value={action.question} />
    <input type="hidden" name="version" value={action.version} />
    <button type="submit" className={`cursor-pointer ${className}`}>{children}</button>
  </form>;
}

function OptionExplanation({ q, rationale }: { q: BlockQuestion; rationale: { label: string; why: string } }) {
  const { label, why } = rationale;
  const option = q.options.find(entry => entry.label === label);
  const wording = option?.reviewLabel ?? option?.text;
  const chosen = q.chosen === label;
  const correct = q.answer === label;
  return (
    <div className="py-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h4 className="min-w-0 font-semibold leading-snug">{wording ? `${label}. ${wording}` : `Option ${label}`}</h4>
        {chosen && <span className={`text-sm font-semibold ${correct ? 'text-chrome' : 'text-alert'}`}>
          {correct ? 'Your answer · Correct' : 'Your answer · Incorrect'}
        </span>}
        {correct && !chosen && <span className="text-sm font-semibold text-chrome">Correct answer</span>}
      </div>
      <p className="mt-1 leading-snug">{why}</p>
      {option?.reviewLabel && (
        <details className="mt-1.5">
          <summary className="w-fit cursor-pointer rounded-sm text-sm font-semibold text-chrome">
            Original wording<span className="sr-only"> for option {label}</span>
          </summary>
          <p className="mt-1.5 border-l-2 border-rule pl-3 leading-snug">{option.text}</p>
        </details>
      )}
    </div>
  );
}

function Question({ q, of, progress, next, nextLabel, finishMissed }: {
  q: BlockQuestion; of: number; progress: string | null; next: string | null; nextLabel: string; finishMissed?: FinishAction;
}) {
  // The bank's own names for what the question is about. A key the names do
  // not know is not printed.
  const disciplines = q.disciplines.map((key) => LABELS.disciplines[key]).filter(Boolean).join(', ');
  const about = [q.system ? LABELS.systems[q.system] : null, disciplines].filter(Boolean).join(' · ');
  const teaching = q.teaching;
  const rationale = teaching?.given ?? teaching?.right;
  const finding = q.distinction?.finding;
  const target = finding?.target;
  const highlights = q.reasoning?.highlights ?? [];
  const note = q.reasoning?.note.trim() ? q.reasoning.note : null;
  const matrix = q.matrix && <AnswerMatrix matrix={q.matrix} chosen={q.chosen} answer={q.answer} highlights={highlights}
    target={target?.kind === 'matrix' ? target : undefined} />;
  return (
    <article id={QUESTION} tabIndex={-1} aria-labelledby="question-title" className="group/question min-w-0 scroll-mt-6 break-words focus-visible:outline-none">
      {progress && <p className="mb-1 text-sm font-semibold text-chrome">{progress}</p>}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 id="question-title" tabIndex={-1} className="rounded-sm font-display text-2xl text-ink group-focus-visible/question:outline-2 group-focus-visible/question:outline-offset-2 group-focus-visible/question:outline-chrome">{`Question ${q.number} of ${of}`}</h2>
          <span className={`text-sm font-semibold ${q.chosen !== null && !q.correct ? 'text-alert' : 'text-ink'}`}>{resultOf(q)}</span>
          {q.marked && <span className="text-sm text-muted">Marked</span>}
        </div>
        {teaching && (next
          ? <a href={next} className={`inline-flex min-h-8 items-center text-sm ${link}`}>{nextLabel}<span aria-hidden="true" className="ml-1">→</span></a>
          : <FinishLink action={finishMissed} className={`inline-flex min-h-8 items-center text-sm ${link}`}>Finish this review</FinishLink>)}
      </div>
      {teaching && rationale && (
        <section aria-label="Answer reasoning" id="review-reasoning" tabIndex={-1} className="mt-4 grid min-w-0 scroll-mt-5 rounded-md border border-rule text-ink md:grid-cols-2">
          <div className="min-w-0 rounded-t-md border-b border-rule px-4 py-3 md:rounded-l-md md:rounded-tr-none md:border-r md:border-b-0">
            <h3 className="font-semibold leading-snug">
              {rationale.label === q.answer ? 'Correct answer' : 'Your answer'} · {rationale.label}
              {!q.matrix && `. ${rationale.label === q.answer ? q.answerText : q.chosenText ?? q.chosen}`}
            </h3>
            <p className="mt-1.5 leading-snug">{rationale.why}</p>
            {note && <StudentNote key={q.number} text={note} />}
            {q.distinction?.counterfactual && (
              <details className="mt-3 border-t border-rule pt-2">
                <summary className="cursor-pointer text-sm font-semibold text-chrome">When would my answer be right?</summary>
                <p className="mt-2 leading-snug">{q.distinction.counterfactual}</p>
              </details>
            )}
            {q.matrix && <a href="#answer-matrix" className={`mt-2 inline-block text-sm ${link}`}>See answer matrix</a>}
          </div>
          <div className="min-w-0 rounded-b-md bg-mist px-4 py-3 md:rounded-r-md md:rounded-bl-none">
            <h3 className="font-semibold leading-snug text-chrome">Teaching point</h3>
            {q.chosen !== null && !q.correct && (
              <p className="mt-1 text-sm font-semibold leading-snug">
                Correct answer · {q.matrix ? `Row ${q.answer}` : `${q.answer}. ${q.answerText}`}
              </p>
            )}
            <p className="mt-1.5 leading-snug">{teaching.point}</p>
            {finding && <a href="#decisive-finding" className={`mt-2 inline-block text-sm ${link}`}>Show the decisive finding</a>}
          </div>
        </section>
      )}
      {note && !(teaching && rationale) && <StudentNote key={q.number} text={note} />}
      {about && <p className="mt-2 text-sm text-muted">{about}</p>}
      {(q.seconds !== null || q.changed) && (
        <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums text-muted">
          {q.seconds !== null && <span>{`Time open: ${clock(q.seconds)}`}</span>}
          {q.changed && <span>{`Changed answer: ${q.letters.join(', then ')}`}</span>}
        </p>
      )}

      <div className="mt-6 max-w-[70ch] space-y-3 leading-relaxed text-ink">
        {q.parts.map((part, index) => part.kind === 'text'
          ? <StemParagraph key={index} text={part.text} finding={finding} partIndex={index} highlights={highlights} plain={!!q.plainStem} breaks={part.breaks} />
          : part.kind === 'heading' ? <h3 key={index} className="whitespace-pre-line font-semibold">{reviewText(part.text, `stem:${index}`, highlights, part.breaks)}</h3>
          : part.kind === 'list' ? (() => {
            const List = part.ordered ? 'ol' : 'ul';
            return <List key={index} className={part.ordered ? 'list-decimal pl-6' : 'list-disc pl-6'}>
              {part.items.map((item, row) => <li key={row} className="whitespace-pre-line">{reviewText(item.text, `stem:${index}:list:${row}`, highlights, item.breaks)}</li>)}
            </List>;
          })()
          : part.kind === 'table' ? <StemTable key={index} part={part} partIndex={index} highlights={highlights} finding={finding} /> : (
            // A chart of the stem, as its numbers.
            <figure key={index}>
              <table>
                {part.title && <caption className="pb-2 text-left font-semibold">{reviewText(part.title, `stem:${index}:title`, highlights)}</caption>}
                {part.columnHeaders && <thead><tr>{part.columnHeaders.map((header, column) => (
                  <th key={column} scope="col" className="pr-8 text-left">{reviewText(header, `stem:${index}:${column ? 'y-axis' : 'x-axis'}`, highlights)}</th>
                ))}</tr></thead>}
                <tbody>
                  {part.points.map((point, at) => (
                    <tr key={at}>
                      <th scope="row" className="pr-8 text-left font-normal">{reviewText(point.label, `stem:${index}:label:${at}`, highlights)}</th>
                      <td className="tabular-nums">{point.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {part.ticks && highlights.some(mark => mark.root.startsWith(`stem:${index}:tick:`)) && (
                <p className="mt-2 text-sm text-muted">Vertical axis ticks {part.ticks.map((value, tick) => (
                  <span key={tick}>{tick ? ', ' : ''}{reviewText(String(value), `stem:${index}:tick:${tick}`, highlights)}</span>
                ))}</p>
              )}
              {part.caption && <figcaption className="mt-2 text-sm text-muted">{reviewText(part.caption, `stem:${index}:caption`, highlights)}</figcaption>}
            </figure>
          ))}
        {q.figures.map((figure, index) => {
          if (!finding || target?.kind !== 'figure' || target.figureIndex !== index) {
            return <img key={figure.src} src={figure.src} alt={figure.alt} className="max-w-full" />;
          }
          const { x, y, width, height } = target.region;
          return <FindingEvidence key={figure.src} finding={finding}>
            <div className="relative w-fit max-w-full">
              <img src={figure.src} alt={figure.alt} className="block max-w-full" />
              <span aria-hidden="true" className="finding-region pointer-events-none absolute box-border rounded-sm border-2 border-chrome outline-2 outline-white"
                style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }} />
            </div>
          </FindingEvidence>;
        })}
      </div>

      {/* The answer given and the correct answer, marked where they are: in
          words, with colour only beside them. */}
      {matrix ? (finding && target?.kind === 'matrix'
        ? <FindingEvidence finding={finding}>{matrix}</FindingEvidence> : matrix) : (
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
                <span className="mr-auto min-w-0">{option.label}. {reviewText(option.text, `option:${option.label}`, highlights)}</span>
                {given && <span className={`text-sm font-semibold ${key ? 'text-chrome' : 'text-alert'}`}>Your answer</span>}
                {key && <span className="text-sm font-semibold text-chrome">Correct answer</span>}
              </li>
            );
          })}
        </ul>
      )}

      {teaching
        ? (
          <section aria-label="Explanation" className="mt-8 max-w-[70ch] text-ink">
            <h3 className="font-semibold">Explanation</h3>
            <div className="mt-2 divide-y divide-rule border-t border-rule">
              {teaching.given && <OptionExplanation q={q} rationale={teaching.given} />}
              <OptionExplanation q={q} rationale={teaching.right} />
              {teaching.others.map(other => <OptionExplanation key={other.label} q={q} rationale={other} />)}
            </div>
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

export function BlockReviewReader({ id, review, initialShow, initialQuestion, initialScreen, initialVisit, initialSave }: {
  id: string; review: BlockReview; initialShow?: string; initialQuestion?: string; initialScreen?: string; initialVisit?: InitialMissedVisit; initialSave?: string;
}) {
  const search = useSearchParams();
  const show = search ? search.get('show') : initialShow;
  const q = search ? search.get('q') : initialQuestion;
  const summary = (search ? search.get('view') : initialScreen) === 'summary';
  const view = viewOf(review, show, q);
  const [writer] = useState(() => new MissedReviewWriter(id, review.missedReview ?? null, initialVisit));
  const conflictOnLoad = useRef(initialVisit?.writer === null ? initialVisit.question : undefined);
  const formResult = search ? search.get('save') : initialSave;
  const [saveError, setSaveError] = useState<'place' | 'finish' | 'placeConflict' | 'finishConflict' | null>(
    formResult === 'failed' ? 'finish' : formResult === 'conflict' ? 'finishConflict' : null,
  );
  const leaving = useRef(false);
  const missedQuestion = !summary && view.filter === 'wrong' ? view.current?.number : undefined;

  // Start the keepalive request before paint. Mouse, keyboard, shared URLs
  // and browser history all arrive through this same resolved question.
  useLayoutEffect(() => {
    if (formResult === 'failed' || formResult === 'conflict') {
      setSaveError(formResult === 'failed' ? 'finish' : 'finishConflict');
      return;
    }
    if (missedQuestion && conflictOnLoad.current === missedQuestion) {
      setSaveError('placeConflict');
      return;
    }
    conflictOnLoad.current = undefined;
    setSaveError(null);
    if (!missedQuestion) return;
    let active = true;
    writer.move(missedQuestion).then(outcome => {
      if (active && outcome === 'conflict' && !leaving.current) setSaveError('placeConflict');
    }).catch(() => { if (active && !leaving.current) setSaveError('place'); });
    return () => { active = false; };
  }, [writer, missedQuestion, formResult]);

  useEffect(() => {
    const retry = () => { void writer.flush().catch(() => {}); };
    window.addEventListener('pagehide', retry);
    window.addEventListener('online', retry);
    return () => {
      window.removeEventListener('pagehide', retry);
      window.removeEventListener('online', retry);
    };
  }, [writer]);

  const percent = percentOf(review.correct, review.given);
  const previous = view.previous ? toQuestion(id, view.filter, view.previous.number) : null;
  const next = view.next ? toQuestion(id, view.filter, view.next.number) : null;
  const setName = view.filter === 'wrong' || view.filter === 'marked' ? NAMES[view.filter] : null;
  const progress = setName && view.position !== null
    ? `${setName} question ${view.position} of ${view.shown.length}`
    : null;

  const title = summary ? 'Block summary · Study block | firstpass' : view.current
    ? `Question ${view.current.number} of ${review.questions.length} · Study block | firstpass`
    : 'Study block | firstpass';
  useEffect(() => {
    document.title = title;
    const { pathname, search: renderedSearch } = window.location;
    function focusDestination(scroll: boolean) {
      const destination = window.location.hash.slice(1) || QUESTION;
      if (![QUESTION, 'decisive-finding', 'review-reasoning', 'answer-matrix'].includes(destination)) return;
      const section = document.getElementById(destination);
      if (!section) return;
      const focus = destination === QUESTION ? document.getElementById('question-title') ?? section : section;
      focus.focus({ preventScroll: true });
      if (scroll) section.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    if (!summary) focusDestination(true);

    function onPopState(event: PopStateEvent) {
      if (window.location.pathname !== pathname || !window.location.hash) return;
      // Native fragment links create entries with no router state. Sync that
      // entry in place so Back from a later question can restore this one.
      if (event.state === null) window.history.replaceState(null, '', window.location.href);
      // A different question receives focus after it renders. Within this
      // question, preserve the browser's scroll position on Back and Forward.
      if (!summary && window.location.search === renderedSearch) focusDestination(false);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [title, show, q, summary]);

  function followQuestion(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== location.origin || anchor.pathname !== location.pathname ||
        anchor.target || anchor.hasAttribute('download')) return;
    // A jump within the current question lets the browser scroll and focus
    // its named target, including the original answer matrix.
    if (anchor.search === location.search && anchor.hash) return;
    event.preventDefault();
    if (anchor.href !== location.href) window.history.pushState(null, '', anchor.href);
  }

  async function leaveReview(finish: boolean) {
    if (leaving.current) return;
    leaving.current = true;
    try {
      const outcome = finish && missedQuestion ? await writer.move(missedQuestion, true) : await writer.flush();
      if (finish && outcome === 'conflict') { setSaveError('finishConflict'); return; }
      // The previous dashboard may already be in the client router cache.
      // After a write, request a fresh dashboard with the acknowledged position.
      window.location.assign('/dashboard');
    } catch {
      setSaveError(finish ? 'finish' : 'place');
    } finally {
      leaving.current = false;
    }
  }

  function followDashboard(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== location.origin || anchor.pathname !== '/dashboard' ||
        anchor.target || anchor.hasAttribute('download') || anchor.hasAttribute('data-leave-unsaved')) return;
    if (!writer.wrote) return;
    event.preventDefault();
    void leaveReview(false);
  }

  const finishAction = missedQuestion ? {
    id, question: missedQuestion, version: review.missedReview?.version ?? 0,
    onSubmit(event: FormEvent) { event.preventDefault(); void leaveReview(true); },
  } : undefined;
  const problem = saveError && (
    <div role="alert" className="mb-3 rounded-md border border-rule px-4 py-3 text-sm text-ink">
      <p>{saveError === 'finishConflict' || saveError === 'placeConflict' ? 'A newer review place was saved in another tab.' : saveError === 'finish'
        ? 'Your review could not be marked finished.' : 'Your review place could not be saved.'}</p>
      <div className="mt-1 flex flex-wrap gap-x-4">
        <button type="button" className={link} onClick={() => {
          conflictOnLoad.current = undefined;
          if (saveError === 'finish' || saveError === 'finishConflict') void leaveReview(true);
          else if (missedQuestion) void writer.move(missedQuestion).then(result => {
            setSaveError(result === 'conflict' ? 'placeConflict' : null);
          }).catch(() => setSaveError('place'));
          else void writer.flush().then(() => setSaveError(null)).catch(() => setSaveError('place'));
        }}>{saveError === 'placeConflict' ? 'Save this place' : 'Try again'}</button>
        <a href="/dashboard" data-leave-unsaved className={link}>Return to dashboard</a>
      </div>
    </div>
  );

  if (summary) return <div onClickCapture={followDashboard} onClick={followQuestion}>{problem}<BlockSummary id={id} review={review} /></div>;

  return (
    <div className="min-h-dvh" onClickCapture={followDashboard}>
      <BlockHeader />
      <main onClick={followQuestion} className="mx-auto max-w-5xl px-5 py-5 sm:px-8 sm:py-10">
        <a href={`${reviewHref(id, 'all', null)}?view=summary`} className={link}>Block summary</a>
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
                <a
                  href={`${reviewHref(id, filter, null)}#question`}
                  aria-current={filter === view.filter ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-md border px-3 text-sm font-semibold ${
                    filter === view.filter ? 'border-chrome bg-mist text-ink' : 'border-rule text-chrome hover:bg-mist'}`}
                >
                  {`${NAMES[filter]} (${filterQuestions(review.questions, filter).length})`}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-4 grid min-w-0 gap-4 border-t border-rule pt-4 lg:mt-8 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-12 lg:pt-8">
          <Rail id={id} review={review} filter={view.filter} shown={view.shown} current={view.current} />
          {view.current === null
            ? (
              <div id={QUESTION} tabIndex={-1} className="scroll-mt-6 space-y-4">
                <p className="leading-relaxed text-muted">
                  {view.filter === 'wrong' ? 'You answered every question correctly.' :
                    view.filter === 'marked' ? 'You didn’t mark any questions in this block.' : 'No questions in this set.'}
                </p>
                <a href={`${reviewHref(id, 'all', null)}#question`} className={link}>Review all questions</a>
              </div>
            )
            : (
              <div className="min-w-0">
                {problem}
                <Question key={view.current.number} finishMissed={finishAction} q={view.current} of={review.questions.length} progress={progress}
                  next={next} nextLabel={view.filter === 'wrong' ? 'Next miss' : view.filter === 'marked' ? 'Next marked' : 'Next question'} />
                <nav aria-label="Previous and next question" className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                  {previous && <a href={previous} className={`inline-flex min-h-11 items-center ${link}`}>{setName ? `Previous ${setName.toLowerCase()} question` : `Previous: question ${view.previous!.number}`}</a>}
                  {next
                    ? <a href={next} className={`ml-auto ${primary}`}>{setName ? `Next ${setName.toLowerCase()} question` : `Next: question ${view.next!.number}`}</a>
                    : <FinishLink action={finishAction} className={`ml-auto ${primary}`}>Finish review</FinishLink>}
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
