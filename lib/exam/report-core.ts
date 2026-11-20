// The rules of the exam-day report. Everything the report says is worked out
// here, from rows that are already stored: the day, the blocks that were
// opened, the answers given, and each question's key and tags. Nothing is
// stored for the report itself.
//
// This file reads no database and no clock, and imports nothing, so
// test/unit/report-core.test.mjs can hold every rule with a day built by hand.
// The rules are numbered as in the design,
// docs/superpowers/specs/2026-11-13-exam-day-report-design.md.
//
// One thing this file cannot see: an answer is stored as a letter, and it is
// compared with the key as the key is today. That is right only while a live
// question's right answer stays at its letter, which data/right-answers.json
// and test/unit/right-answers.test.mjs hold.

// Rule 1. Days before this have no report. On 2026-11-11 the first 120
// questions were rewritten under their old numbers, so an older answer cannot
// be compared with today's key.
export const REPORTS_START = '2026-11-13T00:00:00.000Z';

// Rule 8. A row of fewer questions than this shows its counts and no percent.
export const MIN_FOR_PERCENT = 10;

export type DayRow = {
  id: string;
  status: string;
  block_count: number;
  started_at: string;
  ended_at: string | null;
  break_milliseconds_remaining: number;
};

export type BlockRow = {
  id: string;
  block_index: number;
  status: string;
  item_ids: string[];
  started_at: string;
  deadline_at: string;
  ended_at: string | null;
};

export type AnswerRow = { block_id: string; item_id: string; chosen: string | null; marked?: boolean; checked_answer?: string | null };

export type ItemRow = {
  id: string;
  answer: string;
  system: string;
  competency: string;
  disciplines: string[] | null;
};

// Any block of the student, exam or study, that a question may have been in.
export type SeenBlock = { id: string; started_at: string; item_ids: string[] };

export type Tally = { correct: number; given: number; percent: number | null };
export type CategoryRow = Tally & { key: string };

export type BlockLine = {
  index: number;
  correct: number;
  given: number;
  blank: number;
  usedMs: number;
  allowedMs: number;
  // null where the next block was never opened: the clock ran with nobody there.
  breakAfterMs: number | null;
};

export type DaySummary = { opened: number; blockCount: number; total: Tally };

export type ExamDayReport = {
  startedAt: string;
  blockCount: number;
  opened: number;
  notOpened: number[];
  endedDuring: number | null;
  total: Tally & { answered: number; blank: number };
  repeats: { seenBefore: number; fresh: Tally } | null;
  blocks: BlockLine[];
  tutorialMs: number | null;
  breaksMs: number;
  fullDay: { breakLeftMs: number; dayMs: number } | null;
  lastBlockEndedAfterMs: number;
  bySystem: CategoryRow[];
  byCompetency: CategoryRow[];
  byDiscipline: CategoryRow[];
};

export type Order = { systems: string[]; competencies: string[]; disciplines: string[] };

type Outcome = { block: BlockRow; item: ItemRow; chosen: string | null; correct: boolean };

const ms = (iso: string): number => Date.parse(iso);

// Rule 8. Whole percent, a half rounded up, in whole numbers throughout so
// that 62.5 cannot come out as 62.
export function percentOf(correct: number, given: number): number | null {
  if (given < MIN_FOR_PERCENT) return null;
  return Math.floor((200 * correct + given) / (2 * given));
}

function tally(outcomes: Outcome[]): Tally {
  const correct = outcomes.filter((o) => o.correct).length;
  return { correct, given: outcomes.length, percent: percentOf(correct, outcomes.length) };
}

export function isOver(day: DayRow): boolean {
  return day.status === 'completed' || day.status === 'abandoned';
}

// Rule 3. Only a block that was opened and closed gives its questions. That
// includes a block the clock closed while the student was away.
function closed(blocks: BlockRow[]): BlockRow[] {
  return blocks.filter((b) => b.status === 'ended').sort((a, b) => a.block_index - b.block_index);
}

// Rule 1.
export function hasReport(day: DayRow, blocks: BlockRow[]): boolean {
  return isOver(day) && ms(day.started_at) >= ms(REPORTS_START) && closed(blocks).length > 0;
}

// Rules 3, 4, 5 and 16: one outcome for every question given. An answer row is
// looked up by its block and its question, so a row for a question that is not
// in the block, or for some other block, is never reached.
function outcomesOf(blocks: BlockRow[], answers: AnswerRow[], items: ItemRow[]): Outcome[] {
  const bank = new Map(items.map((i) => [i.id, i]));
  const chosen = new Map<string, string | null>();
  for (const a of answers) chosen.set(`${a.block_id} ${a.item_id}`, a.chosen);

  const out: Outcome[] = [];
  for (const block of closed(blocks)) {
    for (const itemId of block.item_ids) {
      const item = bank.get(itemId);
      // Rule 16. A total that leaves a question out is a total nobody can
      // stand behind, so there is none.
      if (!item) {
        throw new Error(`exam day report: question ${itemId} of block ${block.block_index} is not in the bank`);
      }
      const letter = chosen.get(`${block.id} ${itemId}`) || null;   // rule 5: no row, or nothing chosen
      out.push({ block, item, chosen: letter, correct: letter !== null && letter === item.answer });
    }
  }
  return out;
}

export function summarizeDay(input: {
  day: DayRow;
  blocks: BlockRow[];
  answers: AnswerRow[];
  items: ItemRow[];
}): DaySummary {
  const outcomes = outcomesOf(input.blocks, input.answers, input.items);
  return { opened: input.blocks.length, blockCount: input.day.block_count, total: tally(outcomes) };
}

// Rules 9 and 10. A row for every key that some given question carries, in
// the order asked for; a key outside that order comes last, by name.
function table(outcomes: Outcome[], keysOf: (item: ItemRow) => string[], order: string[]): CategoryRow[] {
  const groups = new Map<string, Outcome[]>();
  for (const o of outcomes) {
    for (const key of new Set(keysOf(o.item))) {
      const group = groups.get(key);
      if (group) group.push(o);
      else groups.set(key, [o]);
    }
  }
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return [...groups.keys()]
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0))
    .map((key) => ({ key, ...tally(groups.get(key)!) }));
}

export function buildReport(input: {
  day: DayRow;
  blocks: BlockRow[];
  answers: AnswerRow[];
  items: ItemRow[];
  seenBlocks: SeenBlock[];
  order: Order;
}): ExamDayReport {
  const { day, blocks, order } = input;
  const outcomes = outcomesOf(blocks, input.answers, input.items);
  const done = closed(blocks);
  const opened = new Map(blocks.map((b) => [b.block_index, b]));
  const dayStart = ms(day.started_at);

  // Rule 12. A block the clock closed with nobody there is stamped when the
  // day was next read, which can be hours later. Its deadline is its end.
  const endOf = (b: BlockRow) => {
    const deadline = ms(b.deadline_at);
    return b.ended_at ? Math.min(ms(b.ended_at), deadline) : deadline;
  };

  const lines: BlockLine[] = done.map((b) => {
    const mine = outcomes.filter((o) => o.block === b);
    const next = opened.get(b.block_index + 1);            // rule 13
    return {
      index: b.block_index,
      correct: mine.filter((o) => o.correct).length,
      given: mine.length,
      blank: mine.filter((o) => o.chosen === null).length,
      usedMs: Math.max(0, endOf(b) - ms(b.started_at)),
      allowedMs: Math.max(0, ms(b.deadline_at) - ms(b.started_at)),
      breakAfterMs: next ? Math.max(0, ms(next.started_at) - endOf(b)) : null,
    };
  });

  // Rule 6.
  const notOpened: number[] = [];
  for (let index = 1; index <= day.block_count; index += 1) {
    if (!opened.has(index)) notOpened.push(index);
  }

  // Rule 11. Every block of the student, this day's own among them, by id.
  const others = new Map<string, SeenBlock>();
  for (const b of [...input.seenBlocks, ...blocks]) others.set(b.id, b);
  const earlier = new Map<string, { id: string; started: number }[]>();
  for (const b of others.values()) {
    const started = ms(b.started_at);
    if (started < ms(REPORTS_START)) continue;
    for (const itemId of b.item_ids) {
      const list = earlier.get(itemId);
      if (list) list.push({ id: b.id, started });
      else earlier.set(itemId, [{ id: b.id, started }]);
    }
  }
  const seenBefore = (o: Outcome) => (earlier.get(o.item.id) ?? [])
    .some((b) => b.id !== o.block.id && b.started < ms(o.block.started_at));
  const fresh = outcomes.filter((o) => !seenBefore(o));
  const seenCount = outcomes.length - fresh.length;

  // Rule 7.
  const openWhenEnded = day.status === 'abandoned' ? blocks.find((b) => b.status === 'abandoned') : undefined;

  // Rule 14.
  const first = opened.get(1);

  // Rule 15. Only when every block was opened did the clock never run with
  // nobody there, and only then do the figures add up to the eight hours.
  const everyBlock = day.status === 'completed'
    && blocks.length === day.block_count
    && done.length === day.block_count
    && day.ended_at !== null;

  const answered = outcomes.filter((o) => o.chosen !== null).length;
  // Rule 15 says the last block opened, closed or not. On a day ended through
  // the API that is the block that was open (rule 7), which ended with the day.
  const lastOpened = blocks.reduce<BlockRow | null>(
    (last, b) => (last === null || b.block_index > last.block_index ? b : last), null);

  return {
    startedAt: day.started_at,
    blockCount: day.block_count,
    opened: blocks.length,
    notOpened,
    endedDuring: openWhenEnded ? openWhenEnded.block_index : null,
    total: { ...tally(outcomes), answered, blank: outcomes.length - answered },
    repeats: seenCount === 0 ? null : { seenBefore: seenCount, fresh: tally(fresh) },
    blocks: lines,
    tutorialMs: first ? Math.max(0, ms(first.started_at) - dayStart) : null,
    breaksMs: lines.reduce((sum, line) => sum + (line.breakAfterMs ?? 0), 0),
    fullDay: everyBlock
      ? { breakLeftMs: Number(day.break_milliseconds_remaining), dayMs: ms(day.ended_at as string) - dayStart }
      : null,
    lastBlockEndedAfterMs: lastOpened ? endOf(lastOpened) - dayStart : 0,
    bySystem: table(outcomes, (item) => [item.system], order.systems),
    byCompetency: table(outcomes, (item) => [item.competency], order.competencies),
    byDiscipline: table(outcomes, (item) => item.disciplines ?? [], order.disciplines),
  };
}

// PostgREST hands back at most a page of rows for one request, and how many
// rows a page holds is the database's setting (max_rows), not the caller's.
// So a page that comes back shorter than the one asked for proves nothing.
// The reader is told how many rows match and goes on until it holds them all;
// where it is not told, it goes on until a request brings nothing.
export async function readAll<T>(
  page: (from: number, to: number) => Promise<{ rows: T[]; total: number | null }>,
  size = 1000
): Promise<T[]> {
  const out: T[] = [];
  for (let requests = 0; requests < 1000; requests += 1) {
    const { rows, total } = await page(out.length, out.length + size - 1);
    out.push(...rows);
    if (rows.length === 0) return out;
    if (total !== null && out.length >= total) return out;
  }
  throw new Error('exam day report: more rows than can be read');
}

// A filter on a list of ids travels in the request's address, and an address
// has a limit. A long list is asked for in pieces, all of them at once: no
// piece waits on another, and the twelve days of a dashboard are a handful of
// pieces. The rows come back in the order of the ids.
export async function inPieces<T>(ids: string[], size: number, read: (piece: string[]) => Promise<T[]>): Promise<T[]> {
  const pieces: string[][] = [];
  for (let from = 0; from < ids.length; from += size) pieces.push(ids.slice(from, from + size));
  return (await Promise.all(pieces.map((piece) => read(piece)))).flat();
}
