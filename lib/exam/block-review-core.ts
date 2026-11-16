// The rules of a finished study block's review: each question as it was
// answered, with its key, its explanation, how long it was open and the
// answers it went through. No database and no clock: rows in, a review out.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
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
  stem: string; options: { label: string; text: string }[];
  figures: { src: string; alt: string }[];
  explanation: string | null;
};

export type BlockReview = {
  endedAt: string; size: number; correct: number; given: number;
  // Whether any question of the block has a time. A block with none says so
  // instead of showing zeros.
  timed: boolean;
  // Whether the block began before recording did (ACTIVITY_START). Nothing
  // recorded for such a block is shown: see buildBlockReview.
  begunBefore: boolean; recordedFrom: string; questions: BlockQuestion[];
};

export type ReviewItem = {
  id: string; answer: string; stem: string;
  options: { label: string; text: string }[]; media: unknown; explanation: string | null;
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
  responses: { item_id: string; chosen: string | null; marked: boolean }[];
  activity: { item_id: string; seconds_open: number; answers: AnswerChange[] }[];
}): BlockReview {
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
    const text = (label: string | null) =>
      item?.options?.find((option) => option.label === label)?.text ?? null;
    const answerText = item ? text(item.answer) : null;
    // A review without its key would mark every answer wrong. Better none.
    if (!item || typeof answerText !== 'string') throw new Error('block review: key is incomplete');

    const response = responses.get(id);
    const chosen = response?.chosen ?? null;
    const recorded = activity.get(id);
    const seconds = recorded ? recorded.seconds_open : null;
    const letters = recorded ? lettersOf(recorded.answers, chosen) : [];
    return {
      number: index + 1,
      chosen, chosenText: text(chosen),
      answer: item.answer, answerText,
      correct: chosen !== null && chosen === item.answer,
      marked: !!response?.marked,
      seconds, letters,
      changed: letters.length > 1,
      slow: seconds !== null && seconds > SLOW_SECONDS,
      stem: item.stem, options: item.options,
      figures: figuresOf(item.media),
      explanation: item.explanation,
    };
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
