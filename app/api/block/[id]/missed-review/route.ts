import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { missedReviewState, missedReviewUpdate } from '@/lib/exam/missed-review';
import { REPORTS_START } from '@/lib/exam/report-core';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function finishForm(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form || [...form.keys()].some(k => !['question', 'version'].includes(k))) return null;
  const integer = (name: string) => {
    const values = form.getAll(name);
    return values.length === 1 && typeof values[0] === 'string' && /^\d+$/.test(values[0])
      ? Number(values[0]) : null;
  };
  return { question: integer('question'), version: integer('version'), finished: true };
}

async function save(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  const nativeFinish = request.method === 'POST';
  if (nativeFinish && request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'invalid form origin' }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const body = nativeFinish ? await finishForm(request) : await request.json().catch(() => null);
  const update = missedReviewUpdate(body);
  if (!update) return NextResponse.json({ error: 'invalid review position' }, { status: 400 });

  // A student can submit the server-rendered Finish button before hydration.
  // On a temporary failure or conflict, return them to that exact question.
  function returnToReview(reason: 'failed' | 'conflict') {
    const url = new URL(`/dashboard/blocks/${id}`, request.url);
    url.search = new URLSearchParams({ show: 'wrong', q: String(update!.question), save: reason }).toString();
    url.hash = 'question';
    return NextResponse.redirect(url, 303);
  }
  function failure() {
    return nativeFinish ? returnToReview('failed')
      : NextResponse.json({ error: 'could not save review position' }, { status: 500 });
  }
  try {
    const { data, error } = await serviceClient().rpc('save_missed_review_position', {
      p_block_id: id, p_user_id: user.id, p_question: update.question,
      p_finished: update.finished, p_version: update.version, p_reports_start: REPORTS_START,
      p_writer: update.writer ?? null, p_sequence: update.sequence ?? null,
    });
    if (error || !data) return failure();
    if (data.status === 'missing') return NextResponse.json({ error: 'no such block' }, { status: 404 });
    if (data.status === 'invalid') return NextResponse.json({ error: 'question is outside this missed review' }, { status: 400 });
    const state = missedReviewState(data.state);
    if (data.status !== 'conflict' && (data.status !== 'saved' || !state)) return failure();
    if (nativeFinish) return data.status === 'conflict'
      ? returnToReview('conflict') : NextResponse.redirect(new URL('/dashboard', request.url), 303);
    return NextResponse.json({ state }, {
      status: data.status === 'conflict' ? 409 : 200, headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return failure();
  }
}

export { save as PUT, save as POST };
