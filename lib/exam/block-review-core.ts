// The rules of a finished study block's review: each question as it was
// answered, with its key, its explanation, how long it was open and the
// answers it went through. No database and no clock: rows in, a review out.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md, and
// for which question an address shows (viewOf, at the foot of this file),
// docs/superpowers/specs/2026-11-16-block-review-study-page-design.md.
// What "correct" means is the dashboard's rule 2 (progress-core.ts): an
// answer was given and it is the key. test/unit/block-review-core.test.mjs
// holds every rule here with a block built by hand.
//
// It states what happened and nothing else: no advice, no prediction, and
// nothing about any other student.
//
// It is imported with its ending so that the unit tests, which run this file
// in Node as it is, can follow the import.
import { ACTIVITY_START, SLOW_SECONDS, type AnswerChange } from './activity-core.ts';

import type { MissedReviewState } from './missed-review';
import type { StudyReasoning } from './study-reasoning';

export type ReviewFilter = 'all' | 'wrong' | 'marked' | 'slow' | 'changed';
export const FILTERS: ReviewFilter[] = ['all', 'wrong', 'marked', 'slow', 'changed'];

export type BlockQuestion = {
  number: number;
  chosen: string | null; chosenText: string | null;
  answer: string; answerText: string;
  correct: boolean; marked: boolean;
  // null: nothing was recorded for this question.
  seconds: number | null;
  // The answers in order. [] when nothing was recorded, or when what was
  // recorded does not end at the answer that was stored.
  letters: string[];
  changed: boolean; slow: boolean;
  // The stem as it is shown: see stemPartsOf. `stem` is its plain words.
  stem: string; parts: StemPart[];
  // Each option as it is shown: a row of a table is written with the names
  // of its columns (see optionsOf).
  options: { label: string; text: string; reviewLabel?: string }[];
  matrix: OptionMatrix | null;
  figures: { src: string; alt: string }[];
  explanation: string | null;
  // The explanation in the order it is read, when it is one written in
  // parts: see teachingOf. null when it is not, or when there is none.
  teaching: Teaching | null;
  distinction?: ReviewDistinction;
  reasoning?: StudyReasoning;
  plainStem?: true;
  // The bank's own keys for the question's system and disciplines. null and
  // [] when the row carries none.
  system: string | null; disciplines: string[];
};

// Rows and columns are addressed by their visible labels, not by an offset.
export type TableFindingTarget = {
  kind: 'table'; partIndex: number; caption: string;
  columns: string[];
  rows: { label: string; values: string[] }[];
};

export type ReviewDistinction = {
  finding: {
    why: string;
    target: { kind: 'phrase'; partIndex: number; quote: string }
      | { kind: 'matrix'; rowLabel: string; columnIndex: number }
      | TableFindingTarget
      | { kind: 'figure'; figureIndex: number; region: { x: number; y: number; width: number; height: number } };
  };
  counterfactual: string | null;
};

export type OptionMatrix = {
  headers: string[];
  rows: { label: string; cells: string[] }[];
};

// An explanation in parts, as it is read after the question was answered.
export type Teaching = {
  point: string;
  // The answer that was given, when it was a wrong one: why it is not correct.
  given: { label: string; why: string } | null;
  right: { label: string; why: string };
  // Every other wrong option, in the question's order.
  others: { label: string; why: string }[];
};

// Plain text, clinical record headings, a data table, or a chart given as its numbers.
export type StemPart =
  | { kind: 'text'; text: string; breaks?: number[] }
  | { kind: 'heading'; text: string; breaks?: number[] }
  | { kind: 'list'; ordered: boolean; items: { text: string; breaks?: number[] }[] }
  | { kind: 'table'; caption: string; headers: string[]; rows: string[][]; rowHeaders: boolean }
  | { kind: 'chart'; title: string; caption: string; ticks?: number[]; columnHeaders?: [string, string]; points: { label: string; value: number }[] };

export type BlockReview = {
  missedReview?: MissedReviewState | null;
  endedAt: string; size: number; correct: number; given: number;
  // Whether any question of the block has a time. A block with none says so
  // instead of showing zeros.
  timed: boolean;
  // Whether the block began before recording did (ACTIVITY_START). Nothing
  // recorded for such a block is shown: see buildBlockReview.
  begunBefore: boolean; recordedFrom: string;
  questions: BlockQuestion[];
};

export type ReviewItem = {
  id: string; answer: string; stem: string;
  reviewLabels?: Record<string, string>;
  options: { label: string; text: string; cells?: unknown }[]; media: unknown; explanation: string | null;
  // The explanation's parts, when it has them (lib/exam/explanations.ts,
  // which has checked that they are this question's).
  parts?: { point: string; right: string; wrong: Record<string, string> } | null;
  // The bank's own `stemBlocks` and `optionHeaders`, as stored.
  stemBlocks?: unknown; optionHeaders?: unknown;
  // The bank's own `system` and `disciplines`, as stored.
  system?: unknown; disciplines?: unknown;
};

// A picture is shown only if it is a file of the exam's own image folder,
// named by letters, digits, dots, dashes and underscores. The bank is the
// only source of these names, and this is the check that would matter if it
// ever were not.
const FIGURE = /^img\/[A-Za-z0-9._-]+$/;

function figuresOf(media: unknown): { src: string; alt: string }[] {
  const holder = media as { items?: unknown } | null;
  const list: unknown[] = Array.isArray(media) ? media
    : holder && typeof holder === 'object' && Array.isArray(holder.items) ? holder.items
    : holder && typeof holder === 'object' ? [holder] : [];
  const out: { src: string; alt: string }[] = [];
  for (const entry of list) {
    const figure = entry as { src?: unknown; alt?: unknown } | null;
    if (!figure || typeof figure !== 'object' || typeof figure.src !== 'string') continue;
    if (!FIGURE.test(figure.src) || figure.src.includes('..')) continue;
    out.push({ src: `/exam/${figure.src}`, alt: typeof figure.alt === 'string' ? figure.alt : '' });
  }
  return out;
}

// The exam screen draws at most this many points of a chart (js/item.js).
const CHART_POINTS = 12;

// The exam's fixed inline vocabulary contributes text nodes and <br> elements.
// A break is represented as a newline in review, but has no offset in a DOM Range.
function reviewInline(value: unknown): { text: string; breaks?: number[] } | null {
  const pieces = Array.isArray(value) ? value.flat(Infinity) : [value];
  let text = '';
  const breaks: number[] = [];
  for (const piece of pieces) {
    if (piece && typeof piece === 'object' && piece.type === 'break') {
      breaks.push(text.length);
      text += '\n';
    } else if (typeof piece === 'string' || (piece && typeof piece.text === 'string')) {
      text += typeof piece === 'string' ? piece : piece.text;
    } else {
      return null;
    }
  }
  return breaks.length ? { text, breaks } : { text };
}

// A stem as it is shown. Most stems are plain words, shown paragraph by
// paragraph. A stem written in parts (the bank's `stemBlocks`) is shown in
// those parts, and a chart among them as its numbers: the plain stem beside
// it holds the words and none of the numbers, so without this the question
// could not be read again.
//
// Preserve supported text, tables and chart data. If any block contains an
// unsupported format, the plain stem remains the fallback for the whole item.
export function stemPartsOf(stem: string, blocks: unknown): StemPart[] {
  const plain = (): StemPart[] => String(stem ?? '').split(/\n[ \t]*\n+/).map((text) => ({ kind: 'text', text }));
  if (!Array.isArray(blocks) || !blocks.length) return plain();
  const parts: StemPart[] = [];
  for (const entry of blocks) {
    const block = entry as Record<string, unknown> | null;
    if (!block || typeof block !== 'object') return plain();
    if (block.type === 'paragraph' || block.type === 'heading') {
      const content = reviewInline(block.content ?? block.text);
      if (!content) return plain();
      parts.push({ kind: block.type === 'heading' ? 'heading' : 'text', ...content });
    } else if (block.type === 'list' && Array.isArray(block.items)) {
      const items = [];
      for (const item of block.items.slice(0, 50)) {
        const content = reviewInline(item?.content ?? item);
        if (!content) return plain();
        items.push(content);
      }
      parts.push({ kind: 'list', ordered: block.ordered === true, items });
    } else if (block.type === 'table' && Array.isArray(block.headers) && block.headers.length > 0
      && block.headers.length <= 20 && block.headers.every((header) => typeof header === 'string')
      && Array.isArray(block.rows) && block.rows.length > 0 && block.rows.length <= 100
      && (block.caption == null || typeof block.caption === 'string')) {
      const headers = block.headers as string[];
      const rows = block.rows;
      if (!rows.every((row) => Array.isArray(row) && row.length === headers.length
        && row.every((cell) => typeof cell === 'string' || (typeof cell === 'number' && Number.isFinite(cell))))) return plain();
      parts.push({ kind: 'table', caption: typeof block.caption === 'string' ? block.caption : '',
        headers, rows: rows.map((row) => row.map(String)), rowHeaders: block.rowHeaders === true });
    } else if (block.type === 'chart' && Array.isArray(block.values) && block.values.length
      && block.values.every((value) => typeof value === 'number' && Number.isFinite(value))) {
      const labels = Array.isArray(block.labels) ? block.labels : [];
      const xAxis = typeof block.xAxisLabel === 'string' ? block.xAxisLabel.trim() : '';
      const yAxis = typeof block.yAxisLabel === 'string' ? block.yAxisLabel.trim() : '';
      parts.push({
        kind: 'chart',
        title: typeof block.title === 'string' ? block.title : '',
        caption: typeof block.caption === 'string' ? block.caption : '',
        ...(Array.isArray(block.yTicks) ? { ticks: block.yTicks.slice(0, 12).filter((v): v is number =>
          typeof v === 'number' && Number.isFinite(v) && v >= 0) } : {}),
        ...(xAxis || yAxis ? { columnHeaders: [xAxis || 'Point', yAxis || 'Value'] as [string, string] } : {}),
        points: (block.values as number[]).slice(0, CHART_POINTS).map((value, index) => ({
          // A point with no label is numbered, as on the exam screen.
          label: typeof labels[index] === 'string' && labels[index] ? labels[index] as string : String(index + 1),
          value,
        })),
      });
    } else {
      return plain();
    }
  }
  return parts;
}

// An arrow in a table is read aloud as a word on the exam screen (js/item.js).
export const cellWord = (cell: string) => cell === '\u2191' ? 'increased' : cell === '\u2193' ? 'decreased' : cell;

// Each option as it is shown. An option that is a row of a table (the
// bank's `optionHeaders`, and one cell for each) is written with the names of
// its columns, as the exam screen reads it aloud: "Increased, Decreased"
// alone says nothing once the table's heading is gone. Any other option is
// as it was written.
function optionsOf(item: ReviewItem): Pick<BlockQuestion, 'options' | 'matrix'> {
  const headers = Array.isArray(item.optionHeaders) ? item.optionHeaders : [];
  const named = headers.length > 0 && headers.every((name) => typeof name === 'string' && name.trim());
  const rows: OptionMatrix['rows'] = [];
  const options = (Array.isArray(item.options) ? item.options : []).map(({ label, text, cells }) => {
    if (!named || !Array.isArray(cells) || cells.length !== headers.length ||
      !cells.every((cell) => typeof cell === 'string' || Number.isFinite(cell))) {
      const reviewLabel = item.reviewLabels?.[label];
      return reviewLabel ? { label, text, reviewLabel } : { label, text };
    }
    const values = cells.map(String);
    rows.push({ label, cells: values });
    return { label, text: values.map((cell, index) => `${headers[index]}: ${cellWord(cell)}`).join('; ') };
  });
  // Earlier blocks may have incomplete table metadata. Keep their readable
  // options without assigning a value to the wrong column.
  const matrix = rows.length > 0 && rows.length === options.length ? { headers, rows } : null;
  return { options, matrix };
}

// The order an explanation in parts is read in: the point of the question;
// if a wrong answer was given, why that answer is wrong; why the key is
// right; then every other wrong option, in the question's order. With a
// right answer, or none, every wrong option is among the others.
function teachingOf(item: ReviewItem, chosen: string | null): Teaching | null {
  const parts = item.parts;
  if (!parts) return null;
  const why = (label: string) => ({ label, why: parts.wrong[label] });
  const wrong = item.options.map((option) => option.label)
    .filter((label) => label !== item.answer && typeof parts.wrong[label] === 'string');
  const given = chosen !== null && wrong.includes(chosen) ? chosen : null;
  return {
    point: parts.point,
    given: given === null ? null : why(given),
    right: { label: item.answer, why: parts.right },
    others: wrong.filter((label) => label !== given).map(why),
  };
}

// The answers a question went through, if the record of them can be
// trusted. It can when it ends where the stored answer is: a record that
// stops short (a block open before recording began, an answer given on
// another device, a record that never arrived) would show a history that is
// not the one that happened, so it shows none.
function lettersOf(answers: unknown, chosen: string | null): string[] {
  const history = Array.isArray(answers) ? answers as AnswerChange[] : [];
  const last = history.length ? history[history.length - 1]?.[1] ?? null : null;
  if (last !== chosen) return [];
  const letters: string[] = [];
  for (const entry of history) {
    const letter = entry?.[1];
    // A cleared answer is not a letter, and choosing the same letter again
    // is not a change.
    if (typeof letter !== 'string' || letter === letters[letters.length - 1]) continue;
    letters.push(letter);
  }
  return letters;
}

export function buildBlockReview(input: {
  block: { item_ids: string[]; size: number; started_at: string; ended_at: string };
  items: ReviewItem[];
  responses: { item_id: string; chosen: string | null; marked: boolean; reasoning?: StudyReasoning }[];
  activity: { item_id: string; seconds_open: number; answers: AnswerChange[] }[];
}, distinctionFor?: (item: ReviewItem, question: BlockQuestion) => ReviewDistinction | undefined): BlockReview {
  const items = new Map(input.items.map((row) => [row.id, row]));
  const responses = new Map(input.responses.map((row) => [row.item_id, row]));
  // A block that was open when recording was turned on has a record that
  // begins part-way through it: its times are too short, and its histories
  // can be missing their first answers. So nothing recorded is shown unless
  // the block began at ACTIVITY_START or later. A start that cannot be read
  // counts as before: better no time than a wrong one.
  const begunBefore = !(Date.parse(input.block.started_at) >= Date.parse(ACTIVITY_START));
  const activity = new Map((begunBefore ? [] : input.activity).map((row) => [row.item_id, row]));

  const questions = input.block.item_ids.map((id, index): BlockQuestion => {
    const item = items.get(id);
    if (!item) throw new Error('block review: key is incomplete');
    const { options, matrix } = optionsOf(item);
    const text = (label: string | null) =>
      options.find((option) => option.label === label)?.text ?? null;
    const answerText = text(item.answer);
    // A review without its key would mark every answer wrong. Better none.
    if (typeof answerText !== 'string') throw new Error('block review: key is incomplete');

    const response = responses.get(id);
    const chosen = response?.chosen ?? null;
    const recorded = activity.get(id);
    const seconds = recorded ? recorded.seconds_open : null;
    const letters = recorded ? lettersOf(recorded.answers, chosen) : [];
    const question: BlockQuestion = {
      number: index + 1,
      chosen, chosenText: text(chosen),
      answer: item.answer, answerText,
      correct: chosen !== null && chosen === item.answer,
      marked: !!response?.marked,
      seconds, letters,
      changed: letters.length > 1,
      slow: seconds !== null && seconds > SLOW_SECONDS,
      stem: item.stem, parts: stemPartsOf(item.stem, item.stemBlocks),
      options, matrix,
      figures: figuresOf(item.media),
      explanation: item.explanation,
      teaching: teachingOf(item, chosen),
      system: typeof item.system === 'string' && item.system ? item.system : null,
      disciplines: Array.isArray(item.disciplines)
        ? item.disciplines.filter((key): key is string => typeof key === 'string' && key !== '')
        : [],
    };
    if (response?.reasoning) {
      question.reasoning = response.reasoning;
      if (response.reasoning.highlights.length && !(Array.isArray(item.stemBlocks) && item.stemBlocks.length)) {
        question.plainStem = true;
      }
    }
    const distinction = distinctionFor?.(item, question);
    if (distinction) question.distinction = distinction;
    return question;
  });

  return {
    endedAt: input.block.ended_at,
    size: input.block.size,
    correct: questions.filter((q) => q.correct).length,
    given: questions.length,
    timed: questions.some((q) => q.seconds !== null),
    begunBefore,
    recordedFrom: ACTIVITY_START,
    questions,
  };
}

// The order of the block is kept. "wrong" is every question that was not
// answered correctly, the ones left blank included.
export function filterQuestions(questions: BlockQuestion[], filter: ReviewFilter): BlockQuestion[] {
  if (filter === 'wrong') return questions.filter((q) => !q.correct);
  if (filter === 'marked') return questions.filter((q) => q.marked);
  if (filter === 'slow') return questions.filter((q) => q.slow);
  if (filter === 'changed') return questions.filter((q) => q.changed);
  return questions;
}

// What a page address asked for. Anything it does not know is every question.
export function asFilter(value: unknown): ReviewFilter {
  return typeof value === 'string' && (FILTERS as string[]).includes(value) ? value as ReviewFilter : 'all';
}

// Seconds as the exam's clock shows them: minutes, then two digits.
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

// --- Which question an address shows ----------------------------------------
//
// The page shows one question at a time. Its address can name a filter
// (`show`) and a question (`q`), and this is the whole of how they are read.

// The filters a block has. One about time is offered only when a time was
// recorded for the block: there is nothing to filter by otherwise.
export function offeredFilters(review: BlockReview): ReviewFilter[] {
  return FILTERS.filter((filter) => review.timed || (filter !== 'slow' && filter !== 'changed'));
}

// What an address named as its question: a whole number from 1 to the size
// of the block, written the way the page writes it. Anything else is no
// question.
export function asQuestion(value: unknown, count: number): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  return number <= count ? number : null;
}

export type ReviewView = {
  // The filter in force, which is not always the one the address named.
  filter: ReviewFilter;
  // The questions of that filter, in the order of the block.
  shown: BlockQuestion[];
  // The question on the page. null when the filter holds none.
  current: BlockQuestion | null;
  // One-based position in this filter, independent of the original item number.
  position: number | null;
  // Its neighbours within the filter: what Previous and Next go to.
  previous: BlockQuestion | null; next: BlockQuestion | null;
};

// 1. A filter the block does not have is every question.
// 2. A named question is the one shown. If its filter does not hold it, the
//    question wins and the filter is dropped: a link to question 6 shows
//    question 6.
// 3. With no question named, the first question of the filter is shown.
// 4. Previous and Next walk the filter, not the block.
export function viewOf(review: BlockReview, show: unknown, q: unknown): ReviewView {
  const asked = asFilter(show);
  let filter: ReviewFilter = offeredFilters(review).includes(asked) ? asked : 'all';
  let shown = filterQuestions(review.questions, filter);
  const number = asQuestion(q, review.questions.length);
  if (number !== null && !shown.some((question) => question.number === number)) {
    filter = 'all';
    shown = review.questions;
  }
  const at = number === null ? 0 : shown.findIndex((question) => question.number === number);
  return {
    filter, shown,
    current: shown[at] ?? null,
    position: shown[at] ? at + 1 : null,
    previous: at > 0 ? shown[at - 1] : null,
    next: shown[at + 1] ?? null,
  };
}

// The address of a block's review: of a filter (its first question), or of
// one question within a filter. The page reads it back with viewOf.
export function reviewHref(blockId: string, filter: ReviewFilter, question: number | null): string {
  const asked = [
    filter === 'all' ? null : `show=${filter}`,
    question === null ? null : `q=${question}`,
  ].filter((part) => part !== null);
  return `/dashboard/blocks/${blockId}${asked.length ? `?${asked.join('&')}` : ''}`;
}
