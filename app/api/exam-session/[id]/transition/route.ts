import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import {
  ACTIONS,
  examSessionSnapshot,
  transitionExamSession,
  type ExamAction,
  type ExamSessionRow,
} from '@/lib/exam/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such session' }, { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const action = String(body.action ?? '') as ExamAction;
  if (!(ACTIONS as readonly string[]).includes(action)) {
    return NextResponse.json({ error: 'bad transition' }, { status: 400 });
  }
  const expectedVersion = Number(body.expectedVersion);
  if (
    body.expectedVersion == null ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 0
  ) {
    return NextResponse.json({ error: 'bad version' }, { status: 400 });
  }
  if (action === 'end-block') {
    return NextResponse.json(
      { error: 'end blocks through the block finalization endpoint' },
      { status: 409 }
    );
  }

  const db = serviceClient();
  const { data, error } = await db
    .from('exam_sessions')
    .select('*')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'could not read session' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'no such session' }, { status: 404 });
  if (action === 'abandon' && data.status === 'block') {
    return NextResponse.json(
      { error: 'abandon an active block through the block endpoint' },
      { status: 409 }
    );
  }

  try {
    const row = await transitionExamSession(
      db,
      data as ExamSessionRow,
      action,
      Date.now(),
      expectedVersion
    );
    return NextResponse.json({ session: examSessionSnapshot(row) });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'invalid_transition' || code === 'version_conflict') {
      return NextResponse.json({ error: (error as Error).message }, { status: 409 });
    }
    return NextResponse.json({ error: 'could not transition exam session' }, { status: 500 });
  }
}
