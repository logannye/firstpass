import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import {
  planEligibleStudyBlock, planExamBlock, blockSeconds, EXAM_BLOCK_SIZE, parseStudyFocus,
  matchingQuestions, studyAvailability, planFocusedBlock,
} from '@/lib/exam/plan';
import { allSeenItems, blocksGiven } from '@/lib/exam/history';
import { planningRoster, chosenRows } from '@/lib/exam/planning-roster';
import {
  examSessionSnapshot,
  findActiveExamSession,
  normalizeExamSession,
  type ExamSessionRow,
} from '@/lib/exam/session';
import { allowanceFor, limitRefusal } from '@/lib/exam/limits';
import { accessFor, weeklyFor } from '@/lib/billing/membership';
import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { reasoningRevisions, savedReasoning, type StudyReasoning } from '@/lib/exam/study-reasoning';
import { startDecision } from '@/lib/billing/start-decision';

const SIZES = [10, 20, 30, 40];

function focusedStartConflict() {
  return NextResponse.json({ code: 'active_block', error: 'resume your active session before starting a focused block' }, { status: 409 });
}

// Active questions contain only what the student can see before checking.
function publicItem(row: any) {
  const out: any = { id: row.id, stem: row.stem, options: row.options };
  if (Array.isArray(row.stem_blocks)) out.stemBlocks = row.stem_blocks;
  if (Array.isArray(row.option_headers)) out.optionHeaders = row.option_headers;
  if (row.media) out.media = row.media;
  return out;
}

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

async function activeBlock(db: any, userId: string) {
  const { data, error } = await db
    .from('blocks')
    .select('id, size, seconds, item_ids, mode, feedback_mode, exam_session_id, block_index, started_at, deadline_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function itemsFor(db: any, ids: string[]) {
  const { data } = await db.from('items').select('id,stem,options,stem_blocks,option_headers,media').in('id', ids);
  const byId = Object.fromEntries((data ?? []).map((r: any) => [r.id, r]));
  // Preserve the stored ORDER: the arrangement (no two consecutive items
  // sharing a system) is part of the plan, and `in` does not preserve it.
  return ids.map((id) => byId[id]).filter(Boolean).map(publicItem);
}

async function resumeStudy(db: any, block: any) {
  const [current, { data, error }] = await Promise.all([
    itemsFor(db, block.item_ids),
    db.from('responses').select('item_id, study_check, study_reasoning').eq('block_id', block.id),
  ]);
  const headers = { 'Cache-Control': 'private, no-store' };
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: 'Could not restore your study block. Try again.' }, { status: 503, headers });
  }
  const rows = new Map<string, any>(data.map((row: any) => [row.item_id, row]));
  const items = current.map(item => rows.get(item.id)?.study_check?.question ?? item);
  const revisions = reasoningRevisions(items);
  const reasoningByItem: Record<string, StudyReasoning> = {};
  for (const item of items) {
    const reasoning = savedReasoning(rows.get(item.id)?.study_reasoning, revisions[item.id]);
    if (reasoning) reasoningByItem[item.id] = reasoning;
  }
  const base = { blockId: block.id, seconds: block.seconds, items, reasoningRevisions: revisions, reasoningByItem };
  if (block.feedback_mode !== 'item') return NextResponse.json(base, { headers });
  return NextResponse.json({
    ...base, feedbackMode: 'item',
    checkedAnswers: Object.fromEntries(data.filter((row: any) => row.study_check)
      .map((row: any) => [row.item_id, row.study_check.feedback])),
  }, { headers });
}

async function selectQuestions(db: any, study: boolean, plan: (bank: any[]) => any[] | NextResponse | Promise<any[] | NextResponse>, allowEmpty = false) {
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const bank = await planningRoster(db, study);
      if (!bank.length && !allowEmpty) return { refusal: NextResponse.json({ error: 'no items' }, { status: 500 }) };
      let selected;
      try {
        selected = await plan(bank);
        if (!Array.isArray(selected)) return { refusal: selected };
      }
      catch (error) {
        console.error('could not fill the requested block', error);
        return { refusal: NextResponse.json(
          { error: study ? 'item bank cannot satisfy a block of this size' : 'item bank cannot satisfy the next exam block plan' },
          { status: 409 },
        ) };
      }
      const chosen = await chosenRows(db, selected, study);
      if (chosen) return { chosen };
    }
  } catch (error) {
    console.error('could not load the live item bank', error);
  }
  return { refusal: NextResponse.json({ error: 'could not load item bank' }, { status: 503 }) };
}

async function ownedExamSession(db: any, userId: string, id: string) {
  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as ExamSessionRow | null;
}

async function examBlockPayload(db: any, userId: string, block: any, activeSession?: ExamSessionRow | null) {
  const found = activeSession?.id === block.exam_session_id ? activeSession : await ownedExamSession(db, userId, block.exam_session_id);
  if (!found) return null;
  const now = Date.now();
  const session = await normalizeExamSession(db, found, now);
  const view = examSessionSnapshot(session, now);
  if (session.status !== 'block' || session.current_block_index !== block.block_index) {
    return { blockId: null, mode: 'exam', session: view };
  }
  return {
    blockId: block.id,
    mode: 'exam',
    seconds: view.block.secondsRemaining,
    startedAt: block.started_at,
    deadlineAt: block.deadline_at,
    items: await itemsFor(db, block.item_ids),
    session: view,
  };
}

export async function GET(request?: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const query = request && new URL(request.url).searchParams;
  if (query?.get('availability') === 'study') {
    const selected = Object.fromEntries([...query].filter(([key]) => ['system', 'discipline', 'kind', 'key'].includes(key)));
    const focus = parseStudyFocus(selected);
    if (Object.keys(selected).length && !focus) return NextResponse.json({ error: 'unknown study focus' }, { status: 400 });
    try {
      const [bank, seen] = await Promise.all([planningRoster(db, true), allSeenItems(db, user.id)]);
      const unseen = bank.filter(q => !seen.has(q.id));
      return NextResponse.json(focus ? { unseen: matchingQuestions(unseen, focus).length } : studyAvailability(unseen), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    } catch (problem) {
      console.error('could not count unseen study questions', problem);
      return NextResponse.json({ error: 'could not count unseen questions; try again' }, { status: 503 });
    }
  }
  const resume = query?.get('resume') === '1';
  const [block, day] = await Promise.all([
    activeBlock(db, user.id), resume ? findActiveExamSession(db, user.id) : null,
  ]);
  if (!block) {
    if (!day) return NextResponse.json({ blockId: null });
    const session = await normalizeExamSession(db, day);
    return NextResponse.json({ blockId: null, mode: 'exam', session: examSessionSnapshot(session) });
  }

  if (block.mode === 'exam') {
    const payload = await examBlockPayload(db, user.id, block, day);
    return NextResponse.json(payload ?? { blockId: null });
  }

  return resumeStudy(db, block);
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  const body = await request.json().catch(() => ({})) ?? {};
  const requestedMode = body.mode === 'exam' ? 'exam' : 'study';
  const focus = body.focus === undefined ? null : parseStudyFocus(body.focus);
  if (body.focus !== undefined && (requestedMode !== 'study' || !focus)) {
    return NextResponse.json({ error: 'unknown study focus' }, { status: 400 });
  }
  const itemFeedback = body.feedbackMode === 'item';
  if (body.feedbackMode !== undefined &&
      (requestedMode !== 'study' || (body.feedbackMode !== 'block' && !itemFeedback))) {
    return NextResponse.json({ error: 'Unknown feedback mode for this block.' }, { status: 400 });
  }

  // Resume rather than create a second block. Matches the behaviour
  // test/launcher-flow.test.mjs already gates: a reload resumes.
  const existing = await activeBlock(db, user.id);
  if (existing) {
    if (focus) return focusedStartConflict();
    if (existing.mode === 'exam') {
      const payload = await examBlockPayload(db, user.id, existing);
      return NextResponse.json(payload ?? { blockId: null });
    }
    if (requestedMode === 'exam') {
      return NextResponse.json(
        { error: 'finish or abandon the active Study Mode block first' },
        { status: 409 }
      );
    }
    return resumeStudy(db, existing);
  }

  if (requestedMode === 'exam') {
    const requestedSessionId = typeof body.sessionId === 'string' ? body.sessionId : undefined;
    const found = await findActiveExamSession(db, user.id, requestedSessionId);
    if (!found) return NextResponse.json({ error: 'no active exam session' }, { status: 409 });
    const now = Date.now();
    const session = await normalizeExamSession(db, found, now);
    const view = examSessionSnapshot(session, now);
    if (session.status !== 'block') {
      return NextResponse.json(
        { error: `exam session is in ${session.status}`, session: view },
        { status: 409 }
      );
    }

    const { data: prior, error: priorError } = await db
      .from('blocks')
      .select('item_ids, block_index')
      .eq('exam_session_id', session.id)
      .order('block_index', { ascending: true });
    if (priorError) return NextResponse.json({ error: 'could not plan block' }, { status: 500 });
    // The whole day is planned, not just this block: the planner deals the
    // next 20 items out of what the 280-item day still owes each system, given
    // every block this session has already been served. A bank with 280
    // suitably distributed live items never repeats one within the day; a
    // smaller bank recycles its least recently used items, only for the
    // systems that have run out, and never from the block just finished.
    const priorBlocks = (prior ?? [])
      .filter((row: any) => row.block_index < session.current_block_index)
      .map((row: any) => row.item_ids ?? []);

    const { chosen, refusal } = await selectQuestions(db, false, bank => planExamBlock(bank, priorBlocks));
    if (refusal) return refusal;

    const { data: inserted, error: insertError } = await db
      .from('blocks')
      .insert({
        user_id: user.id,
        size: EXAM_BLOCK_SIZE,
        seconds: view.block.durationSeconds,
        item_ids: chosen.map((q: any) => q.id),
        mode: 'exam',
        exam_session_id: session.id,
        block_index: session.current_block_index,
        started_at: session.phase_started_at,
        deadline_at: session.phase_deadline_at,
      })
      .select('id, size, seconds, item_ids, mode, exam_session_id, block_index, started_at, deadline_at')
      .single();

    if (insertError) {
      // A double request can lose the unique(session,index) race. Return the
      // winner if it is active instead of creating or exposing another block.
      const winner = await activeBlock(db, user.id);
      if (winner?.mode === 'exam') {
        const payload = await examBlockPayload(db, user.id, winner);
        if (payload) return NextResponse.json(payload);
      }
      if (insertError.code === 'P0001') {
        return NextResponse.json({ error: 'exam block is no longer current' }, { status: 409 });
      }
      return NextResponse.json({ error: 'could not start exam block' }, { status: 500 });
    }

    return NextResponse.json({
      blockId: inserted.id,
      mode: 'exam',
      seconds: view.block.secondsRemaining,
      startedAt: inserted.started_at,
      deadlineAt: inserted.deadline_at,
      items: chosen.map(publicItem),
      session: view,
    });
  }

  // A tutorial or authorized break is still an active Exam Mode session even
  // though no block row exists at that instant. Refuse a parallel Study Mode
  // block or the unique active-block constraint would strand the next exam
  // phase behind unrelated practice work.
  const activeExam = await findActiveExamSession(db, user.id);
  if (activeExam) {
    const normalizedExam = await normalizeExamSession(db, activeExam);
    if (['tutorial', 'block', 'break'].includes(normalizedExam.status)) {
      if (focus) return focusedStartConflict();
      return NextResponse.json(
        { error: 'finish or abandon the active Exam Mode session first' },
        { status: 409 }
      );
    }
  }

  const size = Number(body.size);
  if (!SIZES.includes(size)) {
    return NextResponse.json({ error: 'bad size' }, { status: 400 });
  }

  // Only new study blocks use the weekly allowance; all resume paths and
  // every block of an already-started exam day return above this point.
  let requireWeeklyAllowance = false;
  try {
    const live = billingLive();
    const now = Date.now();
    const access = await accessFor(db, user.id, now, live);
    requireWeeklyAllowance = live && !access.full;
    const weekly = live && !access.full ? await weeklyFor(db, user.id, now) : undefined;
    const decision = startDecision({ live, offersLive: billingOffersLive(), mode: 'study', full: access.full, resuming: false, weekly, now });
    if (!decision.allowed) {
      return NextResponse.json(decision.body, { status: decision.status, headers: decision.headers });
    }
  } catch {
    return NextResponse.json({ error: 'could not check your plan; try again' }, { status: 503 });
  }

  // Only a NEW study block is counted against the daily limit. Resuming one
  // returned above, and a block inside an exam day is never refused: a day
  // that was allowed to start is allowed to finish (lib/exam/limits.ts).
  const allowance = await allowanceFor(db, user.id);
  if (!allowance.allowed) {
    const refusal = limitRefusal(allowance);
    return NextResponse.json(refusal.body, { status: refusal.status, headers: refusal.headers });
  }

  let outcome;
  if (focus) {
    try {
      const seen = await allSeenItems(db, user.id);
      outcome = await selectQuestions(db, true, bank => {
        const unseen = bank.filter(q => !seen.has(q.id));
        const { items, available } = planFocusedBlock(unseen, focus, size);
        return available < size ? NextResponse.json(
          { code: 'insufficient_unseen', available, error: 'not enough unseen questions in this topic' }, { status: 409 },
        ) : items;
      }, true);
    } catch (problem) {
      console.error('could not plan a focused study block', problem);
      return NextResponse.json({ error: 'could not check unseen questions; try again' }, { status: 503 });
    }
  } else {
    const history = blocksGiven(db, user.id);
    outcome = await selectQuestions(db, true, async bank => planEligibleStudyBlock(bank, size, await history));
  }
  const { chosen, refusal } = outcome;
  if (refusal) return refusal;
  const seconds = blockSeconds(size);

  let inserted: { id: string } | null;
  let insErr: any;
  if (requireWeeklyAllowance) {
    // Recheck and insert together: another request may have consumed the
    // allowance while this request planned its items, even if then abandoned.
    const result = await db.rpc(itemFeedback ? 'create_item_feedback_block_atomic' : 'create_study_block_atomic', {
      p_user_id: user.id, p_size: size, p_seconds: seconds,
      p_item_ids: chosen.map((q: any) => q.id),
    });
    if (!result.error && result.data?.allowed === false) {
      const decision = startDecision({
        live: true, mode: 'study', full: false, resuming: false,
        weekly: { allowed: false, served: result.data.served, left: 0, retryAt: result.data.retryAt },
      });
      if (!decision.allowed) {
        return NextResponse.json(decision.body, { status: decision.status, headers: decision.headers });
      }
    }
    inserted = result.data?.allowed === true ? result.data.block : null;
    insErr = result.error ?? (!inserted?.id ? { message: 'missing study block' } : null);
  } else {
    // Billing-off and full-access accounts do not depend on the new RPC.
    const result = await db.from('blocks')
      .insert({ user_id: user.id, size, seconds, item_ids: chosen.map((q: any) => q.id),
        ...(itemFeedback ? { feedback_mode: 'item' } : {}) })
      .select('id').single();
    inserted = result.data;
    insErr = result.error;
  }

  if (insErr || !inserted) {
    if (focus && (insErr?.code === '23505' || insErr?.code === 'P0001')) return focusedStartConflict();
    if (insErr?.code === 'P0001') {
      return NextResponse.json({ error: 'finish or abandon the active Exam Mode session first' }, { status: 409 });
    }
    return NextResponse.json({ error: 'could not start block' }, { status: 500 });
  }

  const items = chosen.map(publicItem);
  return NextResponse.json({
    blockId: inserted.id,
    ...(itemFeedback ? { feedbackMode: 'item', checkedAnswers: {} } : {}),
    seconds,
    items, reasoningRevisions: reasoningRevisions(items), reasoningByItem: {},
  });
}
