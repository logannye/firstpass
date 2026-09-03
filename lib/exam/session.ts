import * as sessionCore from './session-core.js';
import type {
  ExamAction,
  ExamSessionSnapshot,
  ExamSessionState,
} from './session-core.js';

export { POLICY } from './session-core.js';
export { ACTIONS } from './session-core.js';
export type { ExamAction, ExamPhase, ExamSessionSnapshot } from './session-core.js';

type Db = any;

export type ExamSessionRow = {
  id: string;
  user_id: string;
  status: ExamSessionState['phase'];
  block_count: number;
  block_size: number;
  block_seconds: number;
  day_seconds: number;
  tutorial_seconds: number;
  current_block_index: number;
  completed_block_count: number;
  break_milliseconds_remaining: number;
  started_at: string;
  day_deadline_at: string;
  phase_started_at: string;
  phase_deadline_at: string;
  ended_at: string | null;
  version: number;
};

function fromRow(row: ExamSessionRow): ExamSessionState {
  return {
    id: row.id,
    version: Number(row.version),
    mode: 'exam',
    phase: row.status,
    blockCount: Number(row.block_count),
    blockSize: Number(row.block_size),
    blockDurationMs: Number(row.block_seconds) * 1000,
    dayDurationMs: Number(row.day_seconds) * 1000,
    tutorialDurationMs: Number(row.tutorial_seconds) * 1000,
    currentBlockIndex: Number(row.current_block_index),
    completedBlockCount: Number(row.completed_block_count),
    breakRemainingMs: Number(row.break_milliseconds_remaining),
    startedAt: row.started_at,
    dayDeadlineAt: row.day_deadline_at,
    phaseStartedAt: row.phase_started_at,
    phaseDeadlineAt: row.phase_deadline_at,
    endedAt: row.ended_at,
  };
}

function insertFromState(userId: string, state: ExamSessionState) {
  return {
    user_id: userId,
    status: state.phase,
    block_count: state.blockCount,
    block_size: state.blockSize,
    block_seconds: Math.round(state.blockDurationMs / 1000),
    day_seconds: Math.round(state.dayDurationMs / 1000),
    tutorial_seconds: Math.round(state.tutorialDurationMs / 1000),
    current_block_index: state.currentBlockIndex,
    completed_block_count: state.completedBlockCount,
    break_milliseconds_remaining: state.breakRemainingMs,
    started_at: state.startedAt,
    day_deadline_at: state.dayDeadlineAt,
    phase_started_at: state.phaseStartedAt,
    phase_deadline_at: state.phaseDeadlineAt,
    ended_at: state.endedAt,
    version: 0,
  };
}

function updateFromState(state: ExamSessionState, version: number) {
  return {
    status: state.phase,
    current_block_index: state.currentBlockIndex,
    completed_block_count: state.completedBlockCount,
    break_milliseconds_remaining: state.breakRemainingMs,
    phase_started_at: state.phaseStartedAt,
    phase_deadline_at: state.phaseDeadlineAt,
    ended_at: state.endedAt,
    version,
    updated_at: new Date().toISOString(),
  };
}

export function newExamSessionInsert(userId: string, now = Date.now()) {
  return insertFromState(userId, sessionCore.initial(now));
}

export function examSessionSnapshot(row: ExamSessionRow, now = Date.now()): ExamSessionSnapshot {
  return sessionCore.snapshot(fromRow(row), now);
}

export async function findActiveExamSession(
  db: Db,
  userId: string,
  sessionId?: string
): Promise<ExamSessionRow | null> {
  let query = db
    .from('exam_sessions')
    .select('*')
    .eq('user_id', userId)
    .in('status', sessionCore.ACTIVE_PHASES);
  if (sessionId) query = query.eq('id', sessionId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data as ExamSessionRow | null;
}

async function refetchOwned(db: Db, id: string, userId: string): Promise<ExamSessionRow | null> {
  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as ExamSessionRow | null;
}

async function compareAndSwap(
  db: Db,
  row: ExamSessionRow,
  next: ExamSessionState
): Promise<ExamSessionRow | null> {
  const nextVersion = Number(row.version) + 1;
  const { data, error } = await db
    .from('exam_sessions')
    .update(updateFromState(next, nextVersion))
    .eq('id', row.id)
    .eq('user_id', row.user_id)
    .eq('version', row.version)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data as ExamSessionRow | null;
}

// Any block whose deadline was crossed while the client was disconnected must
// stop accepting responses.  The session clock is authoritative; the blocks
// table is reconciled to it after every normalization/transition.
export async function reconcileExamBlocks(db: Db, row: ExamSessionRow): Promise<boolean> {
  const { data: reconciled, error } = await db.rpc('reconcile_exam_blocks_if_current', {
    p_session_id: row.id,
    p_user_id: row.user_id,
    p_expected_version: Number(row.version),
  });
  if (error) throw error;
  return !!reconciled;
}

async function reconcileLatestExamBlocks(db: Db, initialRow: ExamSessionRow): Promise<ExamSessionRow> {
  let row = initialRow;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (await reconcileExamBlocks(db, row)) return row;
    const current = await refetchOwned(db, row.id, row.user_id);
    if (!current) throw new Error('exam session disappeared during reconciliation');
    row = current;
  }
  throw new Error('exam session changed too many times during reconciliation');
}

export async function normalizeExamSession(
  db: Db,
  initialRow: ExamSessionRow,
  now = Date.now()
): Promise<ExamSessionRow> {
  let row = initialRow;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const result = sessionCore.normalize(fromRow(row), now);
    if (!result.changed) {
      if (await reconcileExamBlocks(db, row)) return row;
      const current = await refetchOwned(db, row.id, row.user_id);
      if (!current) throw new Error('exam session disappeared during normalization');
      row = current;
      continue;
    }
    const saved = await compareAndSwap(db, row, result.state);
    if (saved) {
      if (await reconcileExamBlocks(db, saved)) return saved;
      const current = await refetchOwned(db, row.id, row.user_id);
      if (!current) throw new Error('exam session disappeared during normalization');
      row = current;
      continue;
    }
    const current = await refetchOwned(db, row.id, row.user_id);
    if (!current) throw new Error('exam session disappeared during normalization');
    row = current;
  }
  throw new Error('exam session changed too many times; retry the request');
}

export async function transitionExamSession(
  db: Db,
  initialRow: ExamSessionRow,
  action: ExamAction,
  now = Date.now(),
  expectedVersion?: number
): Promise<ExamSessionRow> {
  let row = initialRow;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (expectedVersion != null && Number(row.version) !== expectedVersion) {
      const error = new Error('exam session changed; refresh before retrying') as Error & { code?: string };
      error.code = 'version_conflict';
      throw error;
    }
    const result = sessionCore.transition(fromRow(row), action, now);
    if (!result.changed) {
      return reconcileLatestExamBlocks(db, row);
    }
    const saved = await compareAndSwap(db, row, result.state);
    if (saved) {
      return reconcileLatestExamBlocks(db, saved);
    }
    const current = await refetchOwned(db, row.id, row.user_id);
    if (!current) throw new Error('exam session disappeared during transition');
    row = current;
  }
  throw new Error('exam session changed too many times; retry the request');
}
