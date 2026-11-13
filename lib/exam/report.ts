// Reading a student's exam days from the database: the list on the dashboard,
// and one finished day for its report. The rules are in report-core.ts. This
// file decides only which rows are read, and whose.
//
// Both functions are given the service client, which can read every account's
// rows and the answer key. So:
//   - the caller has already asked the sign-in service who this is
//     (auth.getUser()), as lib/exam/db.ts requires of anything that uses it;
//   - every query on a table that holds a student's work carries that
//     student's id;
//   - answers and questions are read only for blocks that came out of such a
//     query.
//
// What these functions return holds no question id and no key: counts, times
// and the keys of subjects. The rows themselves stay on the server.
// test/web/exam-report.test.mjs holds all of this against the real database.
import { ORDER } from './report-labels';
import {
  REPORTS_START, buildReport, hasReport, isOver, readAll, summarizeDay,
  type AnswerRow, type BlockRow, type ExamDayReport, type ItemRow, type SeenBlock, type Tally,
} from './report-core';
import { normalizeExamSession, type ExamSessionRow } from './session';

type Db = any;

// How many days the dashboard lists. A day holds an account for eight hours,
// so twelve is weeks of use.
export const LIST_LIMIT = 12;

export type DayListRow =
  | {
      kind: 'running';
      id: string;
      startedAt: string;
      phase: 'tutorial' | 'block' | 'break';
      blockIndex: number;
      blockCount: number;
      phaseDeadlineAt: string;
    }
  | { kind: 'report'; id: string; startedAt: string; opened: number; blockCount: number; total: Tally }
  // A day that is over and has no block that was opened and closed.
  | { kind: 'empty'; id: string; startedAt: string; opened: number }
  // A day whose numbers could not be worked out (rule 16).
  | { kind: 'unavailable'; id: string; startedAt: string };

export type DayList = { days: DayListRow[]; more: boolean };

type StoredBlock = BlockRow & { exam_session_id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUNNING = ['tutorial', 'block', 'break'];

// One page of a query, with the count of every row that matches it.
async function pageOf<T>(query: PromiseLike<{ data: T[] | null; error: unknown; count: number | null }>) {
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: data ?? [], total: typeof count === 'number' ? count : null };
}

// A filter on a list of ids travels in the request's address, and an address
// has a limit. A long list is asked for in pieces.
async function inPieces<T>(ids: string[], size: number, read: (piece: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < ids.length; from += size) out.push(...(await read(ids.slice(from, from + size))));
  return out;
}

// Rule 1. A day whose time ran out with nobody there still says it is running
// until something reads it. This is the same reading GET /api/exam-session
// does, and like it, it writes the day's new state.
async function upToDate(db: Db, row: ExamSessionRow, now: number): Promise<ExamSessionRow> {
  return RUNNING.includes(row.status) ? normalizeExamSession(db, row, now) : row;
}

async function blocksOf(db: Db, userId: string, dayIds: string[]): Promise<StoredBlock[]> {
  if (dayIds.length === 0) return [];
  const rows = await readAll<any>((from, to) => pageOf(db
    .from('blocks')
    .select('id, exam_session_id, block_index, status, item_ids, started_at, deadline_at, ended_at, seconds', { count: 'exact' })
    .eq('user_id', userId)
    .in('exam_session_id', dayIds)
    .order('id')
    .range(from, to)));
  return rows.map((row) => ({
    id: row.id,
    exam_session_id: row.exam_session_id,
    block_index: Number(row.block_index),
    status: row.status,
    item_ids: row.item_ids ?? [],
    started_at: row.started_at,
    // Every exam block is written with its deadline (app/api/block/route.ts).
    // Should one ever lack it, its clock ran for `seconds` from its start.
    deadline_at: row.deadline_at
      ?? new Date(Date.parse(row.started_at) + Number(row.seconds) * 1000).toISOString(),
    ended_at: row.ended_at,
  }));
}

function answersOf(db: Db, blockIds: string[]): Promise<AnswerRow[]> {
  return inPieces(blockIds, 50, (piece) => readAll<AnswerRow>((from, to) => pageOf(db
    .from('responses')
    .select('block_id, item_id, chosen', { count: 'exact' })
    .in('block_id', piece)
    .order('block_id')
    .order('item_id')
    .range(from, to))));
}

// The key and the tags of the questions that were given. A question that has
// since been retired is still read: its row is kept so that the days that
// used it can be counted.
function questionsOf(db: Db, itemIds: string[]): Promise<ItemRow[]> {
  return inPieces([...new Set(itemIds)], 200, (piece) => readAll<ItemRow>((from, to) => pageOf(db
    .from('items')
    .select('id, answer, system, competency, disciplines', { count: 'exact' })
    .in('id', piece)
    .order('id')
    .range(from, to))));
}

// Rule 11. Every block of this student, exam or study and of any status, that
// started before `before` and on or after the date in rule 1.
async function earlierBlocksOf(db: Db, userId: string, before: string): Promise<SeenBlock[]> {
  const rows = await readAll<any>((from, to) => pageOf(db
    .from('blocks')
    .select('id, started_at, item_ids', { count: 'exact' })
    .eq('user_id', userId)
    .gte('started_at', REPORTS_START)
    .lt('started_at', before)
    .order('id')
    .range(from, to)));
  return rows.map((row) => ({ id: row.id, started_at: row.started_at, item_ids: row.item_ids ?? [] }));
}

const closedOf = (blocks: StoredBlock[]) => blocks.filter((b) => b.status === 'ended');

// The report of one finished day, or null where there is none to show: an
// address that is not a day's, a day that is not this student's, a day that
// is still running, a day from before reports began, and a day in which no
// block was opened and closed. A day whose numbers cannot be worked out
// throws (rule 16).
export async function loadExamDayReport(
  db: Db,
  userId: string,
  dayId: string,
  now: number = Date.now(),
): Promise<ExamDayReport | null> {
  if (!UUID.test(dayId)) return null;

  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('id', dayId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const day = await upToDate(db, data as ExamSessionRow, now);
  if (!isOver(day)) return null;

  const blocks = await blocksOf(db, userId, [day.id]);
  if (!hasReport(day, blocks)) return null;

  const closed = closedOf(blocks);
  const last = closed.reduce((a, b) => (Date.parse(b.started_at) > Date.parse(a.started_at) ? b : a));
  const [answers, items, seenBlocks] = await Promise.all([
    answersOf(db, closed.map((b) => b.id)),
    questionsOf(db, closed.flatMap((b) => b.item_ids)),
    earlierBlocksOf(db, userId, last.started_at),
  ]);

  return buildReport({ day, blocks, answers, items, seenBlocks, order: ORDER });
}

// The student's exam days since reports began, newest first, at most
// LIST_LIMIT of them. `more` says whether there are older ones.
export async function listExamDays(db: Db, userId: string, now: number = Date.now()): Promise<DayList> {
  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('user_id', userId)
    .gte('started_at', REPORTS_START)
    .order('started_at', { ascending: false })
    .limit(LIST_LIMIT + 1);
  if (error) throw error;

  const stored = (data ?? []) as ExamSessionRow[];
  const days: ExamSessionRow[] = [];
  for (const row of stored.slice(0, LIST_LIMIT)) days.push(await upToDate(db, row, now));

  const blocks = await blocksOf(db, userId, days.filter(isOver).map((day) => day.id));
  const closed = closedOf(blocks);
  const [answers, items] = await Promise.all([
    answersOf(db, closed.map((b) => b.id)),
    questionsOf(db, closed.flatMap((b) => b.item_ids)),
  ]);

  return {
    more: stored.length > LIST_LIMIT,
    days: days.map((day): DayListRow => {
      const base = { id: day.id, startedAt: day.started_at };
      // A running day shows no score anywhere, so nothing of it is counted.
      if (!isOver(day)) {
        return {
          kind: 'running',
          ...base,
          phase: day.status as 'tutorial' | 'block' | 'break',
          blockIndex: Number(day.current_block_index),
          blockCount: Number(day.block_count),
          phaseDeadlineAt: day.phase_deadline_at,
        };
      }
      const mine = blocks.filter((b) => b.exam_session_id === day.id);
      if (!hasReport(day, mine)) return { kind: 'empty', ...base, opened: mine.length };
      try {
        const summary = summarizeDay({ day, blocks: mine, answers, items });
        return { kind: 'report', ...base, ...summary };
      } catch (problem) {
        // One day that cannot be counted must not take the dashboard with it.
        console.error(`exam day ${day.id}: its totals could not be worked out`, problem);
        return { kind: 'unavailable', ...base };
      }
    }),
  };
}
