import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { planBlock, planExamBlock, blockSeconds, EXAM_BLOCK_SIZE } from '@/lib/exam/plan';
import {
  examSessionSnapshot,
  findActiveExamSession,
  normalizeExamSession,
  type ExamSessionRow,
} from '@/lib/exam/session';

const SIZES = [10, 20, 30, 40];

// The ONLY shape that reaches the browser. `answer` is absent by construction
// rather than deleted afterwards — there is no code path that could forget.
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
    .select('id, size, seconds, item_ids, mode, exam_session_id, block_index, started_at, deadline_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function itemsFor(db: any, ids: string[]) {
  const { data } = await db.from('items').select('*').in('id', ids);
  const byId = Object.fromEntries((data ?? []).map((r: any) => [r.id, r]));
  // Preserve the stored ORDER: the arrangement (no two consecutive items
  // sharing a system) is part of the plan, and `in` does not preserve it.
  return ids.map((id) => byId[id]).filter(Boolean).map(publicItem);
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

async function examBlockPayload(db: any, userId: string, block: any) {
  const found = await ownedExamSession(db, userId, block.exam_session_id);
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

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const block = await activeBlock(db, user.id);
  if (!block) return NextResponse.json({ blockId: null });

  if (block.mode === 'exam') {
    const payload = await examBlockPayload(db, user.id, block);
    return NextResponse.json(payload ?? { blockId: null });
  }

  return NextResponse.json({
    blockId: block.id,
    seconds: block.seconds,
    items: await itemsFor(db, block.item_ids),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  const body = await request.json().catch(() => ({}));
  const requestedMode = body.mode === 'exam' ? 'exam' : 'study';

  // Resume rather than create a second block. Matches the behaviour
  // test/launcher-flow.test.mjs already gates: a reload resumes.
  const existing = await activeBlock(db, user.id);
  if (existing) {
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
    return NextResponse.json({
      blockId: existing.id,
      seconds: existing.seconds,
      items: await itemsFor(db, existing.item_ids),
    });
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

    const { data: bank, error } = await db.from('items').select('*').eq('status', 'live');
    if (error || !bank?.length) {
      return NextResponse.json({ error: 'no items' }, { status: 500 });
    }

    const { data: prior, error: priorError } = await db
      .from('blocks')
      .select('item_ids, block_index')
      .eq('exam_session_id', session.id)
      .order('block_index', { ascending: true });
    if (priorError) return NextResponse.json({ error: 'could not plan block' }, { status: 500 });
    const priorIds = (prior ?? []).flatMap((row: any) => row.item_ids ?? []);
    const used = new Set(priorIds);
    const unused = bank.filter((item: any) => !used.has(item.id));
    // A production exam bank is large enough to keep all 280 items unique.
    // This interface repository's compact demonstration bank is not. Once it
    // is exhausted, recycle older material while excluding the immediately
    // preceding block; that keeps the 14-block UI/timing simulation runnable
    // without ever duplicating an item inside one block.
    const lastIds = new Set((prior ?? []).at(-1)?.item_ids ?? []);
    const candidates = unused.length >= EXAM_BLOCK_SIZE
      ? unused
      : bank.filter((item: any) => !lastIds.has(item.id));

    let chosen;
    try {
      chosen = planExamBlock(candidates);
    } catch {
      return NextResponse.json(
        { error: 'item bank cannot satisfy the next exam block plan' },
        { status: 409 }
      );
    }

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

  const { data: bank, error } = await db.from('items').select('*').eq('status', 'live');
  if (error || !bank?.length) {
    return NextResponse.json({ error: 'no items' }, { status: 500 });
  }

  const chosen = planBlock(bank, size);
  const seconds = blockSeconds(size);

  const { data: inserted, error: insErr } = await db
    .from('blocks')
    .insert({ user_id: user.id, size, seconds, item_ids: chosen.map((q: any) => q.id) })
    .select('id')
    .single();

  if (insErr) {
    if (insErr.code === 'P0001') {
      return NextResponse.json({ error: 'finish or abandon the active Exam Mode session first' }, { status: 409 });
    }
    return NextResponse.json({ error: 'could not start block' }, { status: 500 });
  }

  return NextResponse.json({
    blockId: inserted.id,
    seconds,
    items: chosen.map(publicItem),
  });
}
