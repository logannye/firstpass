// What the server accepts as a record of how a block was taken, and the
// numbers the reports built on it share. No database and no clock: a request
// body in, the records that may be stored out.
//
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
//
// The record is counts and timings. What a student wrote in a note, which
// words they marked and which options they crossed out never leave the
// browser, and nothing here could carry them: a kept record is rebuilt from
// its ten named values, each a number, a true-or-false, an option letter or
// a pair of those. The same bounds are checks on the table
// (supabase/migrations/20261116000000_block_activity.sql), so a mistake here
// is refused there. test/unit/activity-core.test.mjs holds this file.

// The instant recording began. Nothing recorded is shown for a block that
// started before it: such a block was open when recording was turned on, so
// its record begins part-way through and its times would be too short. Its
// page says from when times are recorded instead (block-review-core.ts).
//
// So this must not be earlier than the moment the release that records was
// live for every student. It is set a little after that release was made.
export const ACTIVITY_START = '2026-11-16T04:00:00.000Z';

// A question's list of visits, of answer changes and of mark changes each
// stop here. The browser stops adding at the same number (js/activity.js).
export const LIST_CAP = 40;
// How many times a tool was opened on one question.
export const COUNT_CAP = 999;
// An exam question's share of its block: 60 minutes for 40 questions. A
// question open longer than this is one the reports call slow.
export const SLOW_SECONDS = 90;

const REV_CAP = 1000000;
// The most options a question can have.
const STRUCK_CAP = 26;
const HIGHLIGHT_CAP = 200;

// `at` is seconds of the block's own clock used so far.
export type Visit = [at: number, seconds: number];
export type AnswerChange = [at: number, letter: string | null];
export type MarkChange = [at: number, on: boolean];
export type ItemActivity = {
  itemId: string; rev: number; visits: Visit[]; answers: AnswerChange[];
  marks: MarkChange[]; struck: number; highlights: number; note: boolean; labs: number; calc: number;
};
export type BlockEnd = { endedBy: 'clock' | 'student'; secondsUsed: number };

export function secondsOpen(visits: Visit[]): number {
  return visits.reduce((sum, [, seconds]) => sum + seconds, 0);
}

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;

// A list of at most LIST_CAP pairs whose first part is a moment of the block
// and whose second part passes `second`. Rebuilt, so that nothing rides along.
function pairs<T>(value: unknown, seconds: number, second: (part: unknown) => part is T): [number, T][] | null {
  if (!Array.isArray(value) || value.length > LIST_CAP) return null;
  const out: [number, T][] = [];
  for (const pair of value) {
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const [at, part] = pair as unknown[];
    if (!whole(at, seconds) || !second(part)) return null;
    out.push([at, part]);
  }
  return out;
}

// A question's record is kept whole or dropped whole: half of one would be
// a report of something that did not happen.
function cleanItem(
  value: unknown,
  block: { itemIds: string[]; seconds: number; labels: Record<string, string[]> },
): ItemActivity | null {
  if (!isRow(value)) return null;
  const itemId = value.itemId;
  if (typeof itemId !== 'string' || !block.itemIds.includes(itemId)) return null;
  if (!whole(value.rev, REV_CAP)) return null;

  const visits = pairs(value.visits, block.seconds, (part): part is number => whole(part, block.seconds));
  if (!visits || secondsOpen(visits) > block.seconds) return null;

  const labels = Object.hasOwn(block.labels, itemId) ? block.labels[itemId] : [];
  const answers = pairs(value.answers, block.seconds,
    (part): part is string | null => part === null || (typeof part === 'string' && labels.includes(part)));
  if (!answers) return null;

  const marks = pairs(value.marks, block.seconds, (part): part is boolean => typeof part === 'boolean');
  if (!marks) return null;

  if (!whole(value.struck, STRUCK_CAP) || !whole(value.highlights, HIGHLIGHT_CAP)) return null;
  if (!whole(value.labs, COUNT_CAP) || !whole(value.calc, COUNT_CAP)) return null;
  if (typeof value.note !== 'boolean') return null;

  return {
    itemId, rev: value.rev, visits, answers, marks,
    struck: value.struck, highlights: value.highlights, note: value.note,
    labs: value.labs, calc: value.calc,
  };
}

export function cleanActivity(
  body: unknown,
  block: { itemIds: string[]; seconds: number; labels: Record<string, string[]> },
): { items: ItemActivity[]; block: BlockEnd | null } {
  if (!isRow(body)) return { items: [], block: null };

  // No more entries are read than the block has questions, whatever was
  // sent. Of two records for one question, the later is the one kept.
  const kept = new Map<string, ItemActivity>();
  const sent = Array.isArray(body.items) ? body.items.slice(0, block.itemIds.length) : [];
  for (const entry of sent) {
    const item = cleanItem(entry, block);
    if (item) kept.set(item.itemId, item);
  }

  const end = body.block;
  const ended: BlockEnd | null = isRow(end) && (end.endedBy === 'clock' || end.endedBy === 'student')
    && whole(end.secondsUsed, block.seconds)
    ? { endedBy: end.endedBy, secondsUsed: end.secondsUsed } : null;

  return { items: [...kept.values()], block: ended };
}
