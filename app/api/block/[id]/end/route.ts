import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { reasoningPatch, type StudyReasoningPatch } from '@/lib/exam/study-reasoning';
import { approvedPoint } from '@/lib/exam/explanations';
import { REPORTS_START } from '@/lib/exam/report-core';
import {
  examSessionSnapshot,
  normalizeExamSession,
  type ExamSessionRow,
} from '@/lib/exam/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function finalResponses(body: any, block: any) {
  const byItem = new Map<string, { itemId: string; chosen: string | null; marked: boolean }>();
  for (const candidate of Array.isArray(body.responses) ? body.responses.slice(0, block.item_ids.length) : []) {
    const itemId = String(candidate?.itemId ?? '');
    const chosen = candidate?.chosen == null ? null : String(candidate.chosen);
    if (!block.item_ids.includes(itemId) || (chosen != null && !/^[A-Z]$/.test(chosen))) continue;
    byItem.set(itemId, { itemId, chosen, marked: !!candidate?.marked });
  }
  return [...byItem.values()];
}

function responseRows(responses: ReturnType<typeof finalResponses>) {
  return responses.map((response) => ({
    item_id: response.itemId,
    chosen: response.chosen,
    marked: response.marked,
  }));
}

async function examSession(db: any, id: string, userId: string) {
  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as ExamSessionRow | null;
}

async function blockStatus(db: any, id: string, userId: string) {
  const { data, error } = await db
    .from('blocks')
    .select('status, ended_at')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as { status: string; ended_at: string | null } | null;
}

function optionText(options: unknown, letter: string | null): string | null {
  if (letter == null || !Array.isArray(options)) return null;
  const option = options.find((o) => o?.label === letter);
  return typeof option?.text === 'string' ? option.text : null;
}

type FinalizeOutcome = {
  finalized: boolean;
  recovered: boolean;
  session: ExamSessionRow | null;
};

function phaseExpired(session: ExamSessionRow, now: number) {
  return now >= Math.min(Date.parse(session.phase_deadline_at), Date.parse(session.day_deadline_at));
}

// Reveal the completed Study block, or advance an Exam block without releasing its key.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  // ⚠️ REDUNDANT TODAY, and deliberately kept. The claim this guard was written
  // under — "Postgres rejects a non-uuid comparison, so an unguarded route
  // 500s" — is FALSE: measured 2026-08-25, removing it still returns a clean
  // 404 {"error":"no such block"}, because supabase-js's .maybeSingle()
  // swallows the type error and yields null. It stays because it makes the
  // refusal explicit rather than dependent on that client behaviour, but it is
  // NOT load-bearing and test/web/unknown-block.test.mjs passes without it.
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const { data: block } = await db
    .from('blocks')
    .select('id, item_ids, status, mode, exam_session_id, block_index, started_at')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const final = finalResponses(body, block);

  // Exam Mode finalizes the block but never returns an answer key, a score, or
  // per-item correctness. Its response only advances the test-day envelope.
  // Study Mode retains the grading response below.
  if (block.mode === 'exam') {
    let found: ExamSessionRow | null;
    try {
      found = await examSession(db, block.exam_session_id, auth.user.id);
    } catch {
      return NextResponse.json({ error: 'could not read session' }, { status: 500 });
    }
    if (!found) return NextResponse.json({ error: 'no such session' }, { status: 404 });

    try {
      const now = Date.now();
      let outcome: FinalizeOutcome | null = null;
      if (
        (block.status === 'active' || block.status === 'ended') &&
        found.status === 'block' &&
        found.current_block_index === block.block_index
      ) {
        const { data, error: finalizeError } = await db.rpc('finalize_block_snapshot_atomic', {
          p_block_id: block.id,
          p_user_id: auth.user.id,
          p_responses: responseRows(final),
          p_expected_session_version: Number(found.version),
          p_ended_at: new Date(now).toISOString(),
        });
        if (finalizeError) {
          return NextResponse.json({ error: 'could not save final responses' }, { status: 500 });
        }
        outcome = data as FinalizeOutcome | null;
      }

      // The RPC returns the row written under the same session+block locks as
      // the final response snapshot. A concurrent /end or abandon returns its
      // already-authoritative row instead. Refetch only when this request did
      // not need to invoke the RPC (for example, an ordinary idempotent retry).
      let session = outcome?.session ?? await examSession(db, block.exam_session_id, auth.user.id);
      if (!session) {
        return NextResponse.json({ error: 'exam block disappeared' }, { status: 500 });
      }
      if (session.status === 'abandoned') {
        return NextResponse.json({ error: 'exam block was abandoned' }, { status: 409 });
      }

      // The finalizer advances one block boundary atomically. Only ask the
      // general normalizer to catch up if another deadline has already elapsed;
      // avoiding a no-op normalization also avoids reconciling from a stale row
      // while another tab legitimately starts the next phase.
      const catchUpAt = Date.now();
      if (phaseExpired(session, catchUpAt)) {
        session = await normalizeExamSession(db, session, catchUpAt);
      }

      const currentBlock = await blockStatus(db, block.id, auth.user.id);
      if (!currentBlock) throw new Error('exam block disappeared after normalization');
      if (currentBlock.status === 'abandoned' || session.status === 'abandoned') {
        return NextResponse.json({ error: 'exam block was abandoned' }, { status: 409 });
      }
      if (currentBlock.status === 'active') {
        return NextResponse.json({ error: 'exam block changed; retry finalization' }, { status: 409 });
      }
      if (
        session.status === 'block' &&
        session.current_block_index === block.block_index &&
        currentBlock.status === 'ended'
      ) {
        return NextResponse.json({ error: 'exam block finalization is incomplete; retry' }, { status: 409 });
      }
      return NextResponse.json({
        mode: 'exam',
        blockId: block.id,
        ended: true,
        session: examSessionSnapshot(session),
      });
    } catch {
      return NextResponse.json({ error: 'could not end exam block' }, { status: 500 });
    }
  }

  // The final snapshot closes the debounce/in-flight-write race: even if a
  // prior PATCH failed, Study Mode grades exactly what was visible when End
  // Block was confirmed. Repeated /end remains idempotent but cannot rewrite
  // an already-ended block.
  if (block.status === 'active') {
    const patches: ({ itemId: string } & StudyReasoningPatch)[] = [];
    const seen = new Set<string>();
    for (const row of Array.isArray(body?.responses) ? body.responses : []) {
      if (!row || !Object.hasOwn(row, 'reasoning')) continue;
      const patch = reasoningPatch(row.reasoning);
      if (!patch || !block.item_ids.includes(row.itemId) || seen.has(row.itemId)) {
        return NextResponse.json({ error: 'invalid study reasoning' }, { status: 400 });
      }
      seen.add(row.itemId);
      patches.push({ itemId: row.itemId, ...patch });
    }
    const identity = { p_block_id: block.id, p_user_id: auth.user.id, p_ended_at: new Date().toISOString() };
    // Legacy clients and blocks without edits keep the existing finalizer.
    // For an edited item both its annotations and the grade commit together.
    const finalization = patches.length
      ? await db.rpc('save_study_reasoning_atomic', { ...identity, p_patches: patches, p_final_responses: responseRows(final) })
      : await db.rpc('finalize_block_snapshot_atomic', { ...identity, p_responses: responseRows(final), p_expected_session_version: null });
    if (finalization.error || (patches.length && !['saved', 'ended', 'abandoned'].includes(finalization.data))) {
      return NextResponse.json({ error: 'could not save final responses' }, { status: 500 });
    }
  }

  const currentBlock = await blockStatus(db, block.id, auth.user.id).catch(() => null);
  if (!currentBlock) return NextResponse.json({ error: 'could not read block' }, { status: 500 });
  if (currentBlock.status === 'abandoned') {
    return NextResponse.json({ error: 'block was abandoned' }, { status: 409 });
  }
  if (currentBlock.status !== 'ended') {
    return NextResponse.json({ error: 'could not end block' }, { status: 500 });
  }

  // Finalization has already sealed the answers. A failed read is not a zero
  // score: leave that sealed block intact so the same /end can be retried.
  const unavailable = () => NextResponse.json({
    error: 'Your answers are saved, but the score is not available. Please try again.',
    code: 'grading_unavailable',
  }, { status: 503, headers: { 'Retry-After': '3' } });
  let items: any[];
  let responses: any[];
  try {
    const [keyRead, responseRead] = await Promise.all([
      db.from('items').select('id, answer, options, stem, stem_blocks, option_headers, media, explanation').in('id', block.item_ids),
      db.from('responses').select('item_id, chosen, marked, study_check').eq('block_id', id),
    ]);
    if (keyRead.error || responseRead.error || !Array.isArray(keyRead.data) || !Array.isArray(responseRead.data)) {
      return unavailable();
    }
    items = keyRead.data;
    responses = responseRead.data;
  } catch {
    return unavailable();
  }
  const keyById = Object.fromEntries((items ?? []).map((r) => [r.id, r.answer]));
  const optionsById = Object.fromEntries((items ?? []).map((r) => [r.id, r.options]));
  // Under a question the finished-block panel prints the point of its
  // explanation, when it is one written in parts: the rest is read on the
  // block's review page, which each question number links to.
  const explanationById = Object.fromEntries(items.map(row => [row.id, approvedPoint(row)]));
  // Checked items retain exactly the key, option wording and rationale shown.
  for (const row of responses) {
    if (!row.study_check) continue;
    keyById[row.item_id] = row.study_check.feedback.answer;
    optionsById[row.item_id] = row.study_check.question.options;
    explanationById[row.item_id] = row.study_check.feedback.point ?? row.study_check.text;
  }
  if (block.item_ids.some((itemId: string) =>
    !/^[A-Z]$/.test(keyById[itemId] ?? '') || optionText(optionsById[itemId], keyById[itemId]) === null
  )) return unavailable();
  const responseById = new Map(responses.map((row) => [row.item_id, row]));

  // chosenText and answerText are the wording of the two options, for the
  // answer key the finished-block panel prints (js/modals.js). That panel
  // cannot reopen the block's questions, so a letter alone would tell the
  // student little. Nothing new is disclosed: the options went to the browser with
  // the block, and the key letter is already in this response.
  type Result = {
    itemId: string; chosen: string | null; answer: string | null; correct: boolean; marked: boolean;
    chosenText: string | null; answerText: string | null; explanation: string | null;
  };
  const results: Result[] = block.item_ids.map((itemId: string) => {
    const answer = keyById[itemId] ?? null;
    const response = responseById.get(itemId);
    const chosen = response?.chosen ?? null;
    return {
      itemId, chosen, answer, correct: chosen != null && chosen === answer, marked: !!response?.marked,
      chosenText: optionText(optionsById[itemId], chosen),
      answerText: optionText(optionsById[itemId], answer),
      explanation: explanationById[itemId] ?? null,
    };
  });

  const review = Date.parse(block.started_at) >= Date.parse(REPORTS_START)
    ? `/dashboard/blocks/${block.id}` : null;
  return NextResponse.json({
    results,
    score: { right: results.filter((r: Result) => r.correct).length, total: results.length },
    // The durable receipt and question review apply to the same completed
    // blocks as the dashboard. Earlier blocks still show their local score.
    ...(review ? { review, summary: `${review}?view=summary` } : {}),
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
