import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import type { ExamSessionRow } from '@/lib/exam/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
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
    .select('id, status, mode, exam_session_id, block_index')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  if (block.status !== 'active') {
    return NextResponse.json({ error: 'block is not active' }, { status: 409 });
  }

  let session: ExamSessionRow | null = null;
  if (block.mode === 'exam') {
    const { data, error } = await db
      .from('exam_sessions')
      .select('*')
      .eq('id', block.exam_session_id)
      .eq('user_id', auth.user.id)
      .maybeSingle();
    if (error) return NextResponse.json({ error: 'could not read session' }, { status: 500 });
    session = data as ExamSessionRow | null;
    if (!session || session.status !== 'block' || session.current_block_index !== block.block_index) {
      return NextResponse.json({ error: 'block is not the active exam block' }, { status: 409 });
    }
  }

  const actionAt = Date.now();
  const { data: abandoned, error: abandonError } = await db.rpc('abandon_block_atomic', {
    p_block_id: block.id,
    p_user_id: auth.user.id,
    p_expected_session_version: session ? Number(session.version) : null,
    p_abandoned_at: new Date(actionAt).toISOString(),
  });
  if (abandonError) {
    return NextResponse.json({ error: 'could not abandon block' }, { status: 500 });
  }
  if (!abandoned) {
    // The clock, /end, or another abandon won while this request waited. Never
    // normalize from this request's stale pre-lock row: a later block may
    // already be active in another tab, and only its current session row may
    // reconcile it.
    return NextResponse.json({ error: 'block is no longer active' }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
