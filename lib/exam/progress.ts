// Reading what the dashboard's figures are made of: one student's blocks and
// answers since reports began. The rules are in progress-core.ts. This file
// decides only which rows are read, and whose.
//
// Like report.ts, it is given the service client, which can read every
// account's rows and the answer key. So:
//   - the caller has already asked the sign-in service who this is;
//   - every query on blocks and exam_sessions carries that student's id;
//   - answers and questions are read only for blocks that came out of such a
//     query.
//
// What it returns holds no question id and no key: counts, dates and the keys
// of subjects. test/web/dashboard.test.mjs holds that against the real
// database.
import { ORDER } from './report-labels';
import { REPORTS_START, inPieces, isOver, readAll, type DayRow } from './report-core';
import {
  buildProgress, studyBlockLines,
  type LiveItem, type Progress, type ProgressBlock, type RecentBlock,
} from './progress-core';
import { RUNNING, answersOf, pageOf, questionsOf, upToDate } from './report';
import type { ExamSessionRow } from './session';

type Db = any;

// A study block the student left open, for the "Resume" row. `answered` is how
// many of its questions have a letter saved on the server; the browser can be
// ahead of that by an answer or two.
export type OpenBlock = { size: number; startedAt: string; answered: number };

type StoredBlock = Omit<ProgressBlock, 'dayOver'> & { exam_session_id: string | null };

async function blocksOf(db: Db, userId: string): Promise<StoredBlock[]> {
  const rows = await readAll<any>((from, to) => pageOf(db
    .from('blocks')
    .select('id, mode, status, size, item_ids, started_at, ended_at, deadline_at, exam_session_id', { count: 'exact' })
    .eq('user_id', userId)
    .gte('started_at', REPORTS_START)
    .order('started_at')
    .order('id')
    .range(from, to)));
  return rows.map((row) => ({
    id: row.id,
    mode: row.mode === 'exam' ? 'exam' : 'study',
    status: row.status,
    size: Number(row.size),
    item_ids: row.item_ids ?? [],
    started_at: row.started_at,
    ended_at: row.ended_at,
    deadline_at: row.deadline_at,
    exam_session_id: row.exam_session_id,
  }));
}

// Which of these exam days are over. A day that is not this student's is not
// found, and so is not over.
async function daysOver(db: Db, userId: string, dayIds: string[]): Promise<Set<string>> {
  const rows = await inPieces(dayIds, 50, (piece) => readAll<DayRow>((from, to) => pageOf(db
    .from('exam_sessions')
    .select('id, status', { count: 'exact' })
    .eq('user_id', userId)
    .in('id', piece)
    .order('id')
    .range(from, to))));
  return new Set(rows.filter((day) => isOver(day)).map((day) => day.id));
}

// Every question that can be dealt today, with its subjects and nothing else.
function liveQuestions(db: Db): Promise<LiveItem[]> {
  return readAll<LiveItem>((from, to) => pageOf(db
    .from('items')
    .select('id, system, disciplines', { count: 'exact' })
    .eq('status', 'live')
    .order('id')
    .range(from, to)));
}

// The one study block a student can have open. It is read apart from the
// rest because it is shown however old it is.
async function openBlockOf(db: Db, userId: string): Promise<OpenBlock | null> {
  const { data, error } = await db
    .from('blocks')
    .select('id, size, started_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .eq('mode', 'study')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { count, error: countError } = await db
    .from('responses')
    .select('item_id', { count: 'exact', head: true })
    .eq('block_id', data.id)
    .not('chosen', 'is', null);
  if (countError) throw countError;
  return { size: Number(data.size), startedAt: data.started_at, answered: count ?? 0 };
}

export async function loadProgress(
  db: Db,
  userId: string,
  now: number = Date.now(),
): Promise<{ progress: Progress; open: OpenBlock | null }> {
  // A day whose time ran out with nobody there still says it is running until
  // something reads it, and bringing it up to date closes its open block. So
  // this comes before the blocks are read.
  const { data: running, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('user_id', userId)
    .in('status', RUNNING);
  if (error) throw error;
  for (const day of (running ?? []) as ExamSessionRow[]) await upToDate(db, day, now);

  const [stored, live, open] = await Promise.all([
    blocksOf(db, userId),
    liveQuestions(db),
    openBlockOf(db, userId),
  ]);

  const dayIds = [...new Set(stored.map((b) => b.exam_session_id).filter((id): id is string => id !== null))];
  const over = await daysOver(db, userId, dayIds);
  const blocks: ProgressBlock[] = stored.map((b) => ({
    ...b,
    dayOver: b.mode === 'study' || (b.exam_session_id !== null && over.has(b.exam_session_id)),
  }));

  // Only a block that counts has its answers and its questions' keys read.
  const counted = blocks.filter((b) => b.status === 'ended' && b.dayOver);
  const [answers, items] = await Promise.all([
    answersOf(db, counted.map((b) => b.id)),
    questionsOf(db, counted.flatMap((b) => b.item_ids)),
  ]);

  return {
    progress: buildProgress({
      blocks, answers, items, live,
      order: { systems: ORDER.systems, disciplines: ORDER.disciplines },
      now,
    }),
    open,
  };
}

// Every finished study block of one student, newest first, each with its own
// score: the dashboard's rule 4, for the list of all of them
// (app/dashboard/blocks). Only a finished study block has its answers and its
// questions' keys read.
export async function loadStudyBlocks(db: Db, userId: string): Promise<RecentBlock[]> {
  const stored = await blocksOf(db, userId);
  const blocks: ProgressBlock[] = stored
    .filter((b) => b.mode === 'study' && b.status === 'ended')
    .map((b) => ({ ...b, dayOver: true }));
  const [answers, items] = await Promise.all([
    answersOf(db, blocks.map((b) => b.id)),
    questionsOf(db, blocks.flatMap((b) => b.item_ids)),
  ]);
  return studyBlockLines({ blocks, answers, items });
}
