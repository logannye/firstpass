// The rules of the dashboard's figures: how a student is doing across their
// blocks and exam days. No database and no clock: plain rows in, counts out.
//
// The rule numbers are the design's: docs/superpowers/specs/
// 2026-11-13-study-dashboard-design.md, "What the numbers mean". What "given"
// and "correct" mean, and how a percent is rounded, are the exam-day report's
// (report-core.ts), so the two can never disagree. It is imported with its
// ending so that the unit tests, which run this file in Node as it is, can
// follow the import.
import type { MissedReviewState } from './missed-review.ts';
import {
  REPORTS_START, percentOf,
  type AnswerRow, type ItemRow, type Tally,
} from './report-core.ts';

export type ProgressBlock = {
  id: string;
  mode: 'study' | 'exam';
  status: string;
  size: number;
  item_ids: string[];
  started_at: string;
  ended_at: string | null;
  // An exam block's clock. A study block has none on the server: its clock
  // runs in the browser.
  deadline_at: string | null;
  // For a block of an exam day: whether that day is over. True for a study block.
  dayOver: boolean;
  missedReview?: MissedReviewState | null;
};

// A question that can be dealt today, with the subjects it belongs to.
export type LiveItem = { system: string; disciplines: string[] | null };

// 'scored' has a percent, 'few' has counts and no percent, 'none' was never given.
export type SubjectRow = Tally & { key: string; state: 'scored' | 'few' | 'none' };
// weekStart is a Monday, as YYYY-MM-DD, in UTC.
export type WeekRow = Tally & { weekStart: string };
export type RecentBlock = {
  id: string; endedAt: string; size: number; correct: number; given: number;
  review?: { question: number; position: number; finished: boolean; updatedAt: string };
};

export type Progress = {
  // Whether any block counts yet. Until one does there are no figures to show.
  started: boolean;
  allTime: Tally;
  last7Days: Tally;
  weeks: WeekRow[];
  bySystem: SubjectRow[];
  byDiscipline: SubjectRow[];
  recent: RecentBlock[];
  latestMarked: number;
  earlierReview: RecentBlock | null;
};

export const RECENT_LIMIT = 8;
export const WEEK_LIMIT = 8;

const DAY_MS = 24 * 60 * 60 * 1000;
const ms = (iso: string): number => Date.parse(iso);

type Outcome = { item: ItemRow; correct: boolean; endedAt: number };

const tally = (outcomes: { correct: boolean }[]): Tally => {
  const correct = outcomes.filter((o) => o.correct).length;
  return { correct, given: outcomes.length, percent: percentOf(correct, outcomes.length) };
};

// Rule 1. A block that was finished, and for an exam day's block, a day that
// is over: no count of a running day is shown anywhere.
const counts = (b: ProgressBlock): boolean => b.status === 'ended' && b.dayOver;

// Rule 5. An exam block the clock closed with nobody there is stamped when the
// day was next read, which can be hours later; its deadline is its end.
function endOf(b: ProgressBlock): number {
  const stamped = b.ended_at ? ms(b.ended_at) : ms(b.started_at);
  return b.deadline_at ? Math.min(stamped, ms(b.deadline_at)) : stamped;
}

// The Monday of the week an instant falls in, in UTC.
function weekStartOf(instant: number): string {
  const day = new Date(instant);
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  const monday = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()) - sinceMonday * DAY_MS;
  return new Date(monday).toISOString().slice(0, 10);
}

// Rule 9. Weakest first, then more given, then the outline's order; then the
// subjects with too few for a percent, then those never given, each in the
// outline's order.
function subjects(
  outcomes: Outcome[],
  live: LiveItem[],
  keysOf: (q: { system: string; disciplines: string[] | null }) => string[],
  order: string[],
): SubjectRow[] {
  const groups = new Map<string, Outcome[]>();
  for (const q of live) for (const key of keysOf(q)) if (!groups.has(key)) groups.set(key, []);
  for (const o of outcomes) {
    for (const key of new Set(keysOf(o.item))) {
      const group = groups.get(key);
      if (group) group.push(o);
      else groups.set(key, [o]);
    }
  }
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  const byOutline = (a: SubjectRow, b: SubjectRow) =>
    rank(a.key) - rank(b.key) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const rows = [...groups.entries()].map(([key, group]): SubjectRow => {
    const t = tally(group);
    return { key, ...t, state: t.percent !== null ? 'scored' : t.given > 0 ? 'few' : 'none' };
  });
  const of = (state: SubjectRow['state']) => rows.filter((r) => r.state === state);
  return [
    ...of('scored').sort((a, b) => (a.percent as number) - (b.percent as number) || b.given - a.given || byOutline(a, b)),
    ...of('few').sort(byOutline),
    ...of('none').sort(byOutline),
  ];
}

// Rule 10. The blocks that began on or after the day reports did, in the
// order they began.
function sinceReports(blocks: ProgressBlock[]): ProgressBlock[] {
  return blocks
    .filter((b) => ms(b.started_at) >= ms(REPORTS_START))
    .sort((a, b) => ms(a.started_at) - ms(b.started_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// Rule 2, for one question of one block. A total that leaves a question out
// is a total nobody can stand behind, so a question that is not in the bank
// stops the figures.
function scorer(answers: AnswerRow[], items: ItemRow[]): (block: ProgressBlock, itemId: string) => Outcome {
  const bank = new Map(items.map((i) => [i.id, i]));
  const responses = new Map(answers.map(row => [`${row.block_id} ${row.item_id}`, row]));
  return (block, itemId) => {
    const item = bank.get(itemId);
    if (!item) throw new Error(`progress: question ${itemId} of block ${block.id} is not in the bank`);
    const response = responses.get(`${block.id} ${itemId}`);
    const answer = response?.checked_answer ?? item.answer;
    return { item, correct: response?.chosen === answer, endedAt: endOf(block) };
  };
}

// Rule 4. Each finished study block's own score, repeats included, newest
// first. The dashboard shows the first RECENT_LIMIT of these; the list of
// every block (app/dashboard/blocks) shows them all.
export function studyBlockLines(input: {
  blocks: ProgressBlock[];
  answers: AnswerRow[];
  items: ItemRow[];
}): RecentBlock[] {
  const outcomeOf = scorer(input.answers, input.items);
  return sinceReports(input.blocks)
    .filter((b) => b.mode === 'study' && counts(b))
    .sort((a, b) => endOf(b) - endOf(a) || (a.id < b.id ? 1 : -1))
    .map((b): RecentBlock => {
      const outcomes = b.item_ids.map((itemId) => outcomeOf(b, itemId));
      const saved = b.missedReview;
      // Recheck the exact question against this block’s scored misses. If a
      // historical key changed, a stale link must never open the All filter.
      const review = saved && outcomes[saved.question - 1]?.correct === false ? {
        question: saved.question,
        position: outcomes.slice(0, saved.question).filter(o => !o.correct).length,
        finished: saved.finished,
        updatedAt: saved.updatedAt,
      } : null;
      return {
        id: b.id,
        endedAt: new Date(endOf(b)).toISOString(),
        size: b.size,
        correct: outcomes.filter((o) => o.correct).length,
        given: outcomes.length,
        ...(review ? { review } : {}),
      };
    });
}

export function buildProgress(input: {
  blocks: ProgressBlock[];
  answers: AnswerRow[];
  items: ItemRow[];
  live: LiveItem[];
  order: { systems: string[]; disciplines: string[] };
  now: number;
}): Progress {
  const blocks = sinceReports(input.blocks);
  const outcomeOf = scorer(input.answers, input.items);

  // Rule 3. A question belongs to the first block it was given in, whatever
  // became of that block. It counts if that block does, and otherwise never.
  const met = new Set<string>();
  const firsts: Outcome[] = [];
  for (const block of blocks) {
    for (const itemId of block.item_ids) {
      if (met.has(itemId)) continue;
      met.add(itemId);
      if (counts(block)) firsts.push(outcomeOf(block, itemId));
    }
  }

  // Rule 11. The same count as all time, cut by the week the block ended in.
  const byWeek = new Map<string, Outcome[]>();
  for (const o of firsts) {
    const week = weekStartOf(o.endedAt);
    const group = byWeek.get(week);
    if (group) group.push(o);
    else byWeek.set(week, [o]);
  }
  const weeks = [...byWeek.keys()].sort().slice(-WEEK_LIMIT)
    .map((weekStart) => ({ weekStart, ...tally(byWeek.get(weekStart)!) }));

  // Rule 4.
  const studyBlocks = studyBlockLines(input);
  const recent = studyBlocks.slice(0, RECENT_LIMIT);
  const latestId = recent[0]?.id;
  // A student can revisit a block older than the eight shown in Recent.
  // An explicitly finished pass offers a repeat until another block is graded.
  const reviewed = studyBlocks.filter(b => b.review)
    .sort((a, b) => ms(b.review!.updatedAt) - ms(a.review!.updatedAt));
  const lastReview = reviewed.find(b => !b.review!.finished)
    ?? reviewed.find(b => ms(b.review!.updatedAt) >= ms(recent[0].endedAt));
  const earlierReview = lastReview && lastReview.id !== latestId ? lastReview : null;
  const latestItems = new Set(blocks.find((block) => block.id === latestId)?.item_ids);
  const latestMarked = input.answers.filter((answer) =>
    answer.block_id === latestId && answer.marked && latestItems.has(answer.item_id)).length;

  const weekAgo = input.now - 7 * DAY_MS;

  return {
    started: blocks.some(counts),
    allTime: tally(firsts),
    last7Days: tally(firsts.filter((o) => o.endedAt >= weekAgo)),                 // rule 5
    weeks,
    bySystem: subjects(firsts, input.live, (q) => [q.system], input.order.systems),
    byDiscipline: subjects(firsts, input.live, (q) => q.disciplines ?? [], input.order.disciplines),
    recent, latestMarked, earlierReview,
  };
}
