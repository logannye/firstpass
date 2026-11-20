import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { missedReviewState, missedReviewUpdate } from '@/lib/exam/missed-review';
import { REPORTS_START } from '@/lib/exam/report-core';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const update = missedReviewUpdate(await request.json().catch(() => null));
  if (!update) return NextResponse.json({ error: 'invalid review position' }, { status: 400 });

  const { data, error } = await serviceClient().rpc('save_missed_review_position', {
    p_block_id: id, p_user_id: user.id, p_question: update.question,
    p_finished: update.finished, p_version: update.version, p_reports_start: REPORTS_START,
    p_writer: update.writer ?? null, p_sequence: update.sequence ?? null,
  });
  if (error || !data) return NextResponse.json({ error: 'could not save review position' }, { status: 500 });
  if (data.status === 'missing') return NextResponse.json({ error: 'no such block' }, { status: 404 });
  if (data.status === 'invalid') return NextResponse.json({ error: 'question is outside this missed review' }, { status: 400 });
  const state = missedReviewState(data.state);
  if (data.status !== 'conflict' && (data.status !== 'saved' || !state)) {
    return NextResponse.json({ error: 'could not save review position' }, { status: 500 });
  }
  return NextResponse.json({ state }, {
    status: data.status === 'conflict' ? 409 : 200, headers: { 'Cache-Control': 'private, no-store' },
  });
}
