import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const migration = readFileSync(
  join(root, 'supabase/migrations/20260902000000_exam_sessions.sql'),
  'utf8'
);
const exclusivity = readFileSync(
  join(root, 'supabase/migrations/20260902010000_exam_activity_exclusivity.sql'),
  'utf8'
);
const atomicWrites = readFileSync(
  join(root, 'supabase/migrations/20260902020000_atomic_block_writes.sql'),
  'utf8'
);
const lockedReconcile = readFileSync(
  join(root, 'supabase/migrations/20260902030000_version_locked_exam_reconcile.sql'),
  'utf8'
);
const blockRoute = readFileSync(join(root, 'app/api/block/route.ts'), 'utf8');

test('exam-session migration is additive and preserves Study Mode', () => {
  assert.match(migration, /add column if not exists mode text not null default 'study'/);
  assert.match(migration, /mode in \('study','exam'\)/);
  assert.doesNotMatch(migration, /drop table\s+(blocks|responses|items)/i);
});

test('exam-session schema pins the current block/day/tutorial/break limits', () => {
  assert.match(migration, /block_count\s+int not null default 14/);
  assert.match(migration, /block_size\s+int not null default 20/);
  assert.match(migration, /block_seconds\s+int not null default 1800/);
  assert.match(migration, /day_seconds\s+int not null default 28800/);
  assert.match(migration, /tutorial_seconds\s+int not null default 300/);
  assert.match(migration, /break_milliseconds_remaining\s+bigint not null default 3300000/);
});

test('answer storage supports option labels beyond E', () => {
  assert.match(migration, /items_answer_check check \(answer ~ '\^\[A-Z\]\$'\)/);
  assert.match(migration, /chosen is null or chosen ~ '\^\[A-Z\]\$'/);
});

test('Study and Exam starts are serialized by a database invariant', () => {
  assert.match(exclusivity, /pg_advisory_xact_lock/i);
  assert.match(exclusivity, /blocks_reject_study_during_exam/i);
  assert.match(exclusivity, /sessions_reject_exam_during_study/i);
  assert.match(exclusivity, /status in \('tutorial','block','break'\)/i);
});

test('response, finalization, and abandon RPCs lock and are service-role only', () => {
  for (const name of [
    'save_active_block_response_atomic',
    'finalize_block_snapshot_atomic',
    'abandon_block_atomic',
  ]) {
    assert.match(atomicWrites, new RegExp(`function public\\.${name}`, 'i'));
  }
  assert.match(atomicWrites, /for update/i);
  assert.match(atomicWrites, /update public\.exam_sessions[\s\S]+update public\.blocks/i,
    'Exam finalization must advance the session and close the block in one RPC transaction');
  assert.match(atomicWrites, /coalesce\(target_block\.ended_at, action_at\)[\s\S]+least\(target_session\.phase_deadline_at, target_session\.day_deadline_at\)/i,
    'legacy ended-block recovery must clamp the transition to the authoritative deadline');
  assert.match(atomicWrites, /revoke all[\s\S]+from public, anon, authenticated/i);
  assert.match(atomicWrites, /grant execute[\s\S]+to service_role/i);
});

test('Exam block reconciliation and creation are locked to the current session version', () => {
  assert.match(lockedReconcile, /nominal_block_deadline > before_session\.day_deadline_at/i,
    'day truncation must be distinguished from an ordinary phase-deadline tie');
  assert.match(lockedReconcile, /function public\.reconcile_exam_blocks_if_current/i);
  assert.match(lockedReconcile, /target_session\.version <> p_expected_version/i);
  assert.match(lockedReconcile, /for share/i);
  assert.match(lockedReconcile, /create trigger sessions_reconcile_exam_blocks[\s\S]+after insert or update of status, current_block_index, version/i,
    'session CAS and block reconciliation must share one database transaction');
  assert.match(lockedReconcile, /blocks_require_current_exam_session/i);
  assert.match(lockedReconcile, /target_session\.current_block_index <> new\.block_index/i);
  assert.match(lockedReconcile, /clock_timestamp\(\) >= least\(target_session\.phase_deadline_at, target_session\.day_deadline_at\)/i);
  assert.match(blockRoute, /insertError\.code === 'P0001'[\s\S]+status: 409/i);
});

// One student's blocks are read by user_id, in order of start, by the
// exam-day report and by the dashboard. Without an index that begins with
// user_id and holds every block, each of those readings scans the table.
test('an index holds every block of a student in order of start', () => {
  const sql = readFileSync(join(root, 'supabase/migrations/20261113000000_blocks_by_user.sql'), 'utf8')
    .replace(/--.*$/gm, '').replace(/\s+/g, ' ');
  assert.match(sql, /create index if not exists blocks_user_started on blocks \(user_id, started_at\);/);
  assert.doesNotMatch(sql, /\bwhere\b/i, 'the index must not be a partial one');
});
