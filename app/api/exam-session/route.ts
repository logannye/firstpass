import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import {
  examSessionSnapshot,
  findActiveExamSession,
  newExamSessionInsert,
  normalizeExamSession,
} from '@/lib/exam/session';
import { allowanceFor, limitRefusal } from '@/lib/exam/limits';
import { accessFor } from '@/lib/billing/membership';
import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { startDecision } from '@/lib/billing/start-decision';

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

async function activeBlock(db: any, userId: string) {
  const { data, error } = await db
    .from('blocks')
    .select('id, mode')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  try {
    const db = serviceClient();
    const found = await findActiveExamSession(db, user.id);
    if (!found) return NextResponse.json({ session: null });
    const row = await normalizeExamSession(db, found);
    return NextResponse.json({ session: examSessionSnapshot(row) });
  } catch {
    return NextResponse.json({ error: 'could not resume exam session' }, { status: 500 });
  }
}

// Starting is idempotent. A double-click or reload returns the one active exam
// session instead of minting a second eight-hour clock.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  try {
    const existing = await findActiveExamSession(db, user.id);
    if (existing) {
      const row = await normalizeExamSession(db, existing);
      return NextResponse.json({ session: examSessionSnapshot(row), resumed: true });
    }

    const orphanedBlock = await activeBlock(db, user.id);
    if (orphanedBlock) {
      return NextResponse.json(
        { error: `finish or abandon the active ${orphanedBlock.mode === 'exam' ? 'Exam' : 'Study'} Mode block first` },
        { status: 409 }
      );
    }

    // Existing days return above, so access expiring never interrupts a day.
    const live = billingLive();
    const access = await accessFor(db, user.id, Date.now(), live);
    const decision = startDecision({ live, offersLive: billingOffersLive(), mode: 'exam', full: access.full, resuming: false });
    if (!decision.allowed) {
      return NextResponse.json(decision.body, { status: decision.status, headers: decision.headers });
    }

    // The daily limit is checked here, where the day starts, and at no block
    // inside it (lib/exam/limits.ts).
    const allowance = await allowanceFor(db, user.id);
    if (!allowance.allowed) {
      const refusal = limitRefusal(allowance);
      return NextResponse.json(refusal.body, { status: refusal.status, headers: refusal.headers });
    }

    const { data, error } = await db
      .from('exam_sessions')
      .insert(newExamSessionInsert(user.id))
      .select('*')
      .single();

    if (error) {
      // The partial unique index may have won a double-start race. Re-read and
      // return that session before treating the insert as a real failure.
      const raced = await findActiveExamSession(db, user.id);
      if (raced) {
        const row = await normalizeExamSession(db, raced);
        return NextResponse.json({ session: examSessionSnapshot(row), resumed: true });
      }
      if (error.code === 'P0001') {
        return NextResponse.json(
          { error: 'finish or abandon the active Study Mode block first' },
          { status: 409 }
        );
      }
      throw error;
    }

    return NextResponse.json(
      { session: examSessionSnapshot(data), resumed: false },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'could not start exam session' }, { status: 500 });
  }
}
