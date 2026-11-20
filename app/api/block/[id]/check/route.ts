import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { approvedExplanation, approvedParts } from '@/lib/exam/explanations';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'private, no-store' };
const refusal = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return refusal('Sign in to check your answer.', 401);
  if (!UUID.test(id)) return refusal('No such block.', 404);
  const body = await request.json().catch(() => null);
  const itemId = body?.itemId;
  const chosen = body?.chosen;
  if (typeof itemId !== 'string' || typeof chosen !== 'string' || !/^[A-Z]$/.test(chosen)) {
    return refusal('Choose an answer first.', 400);
  }

  const db = serviceClient();
  const { data: block, error: blockError } = await db.from('blocks')
    .select('status, mode, feedback_mode, item_ids').eq('id', id).eq('user_id', user.id).maybeSingle();
  if (blockError) return refusal('Could not load your block. Try again.', 503);
  if (!block) return refusal('No such block.', 404);
  if (block.status !== 'active' || block.mode !== 'study' || block.feedback_mode !== 'item') {
    return refusal('Answer checks are unavailable in this block.', 409);
  }
  if (!block.item_ids.includes(itemId)) return refusal('Question is outside this block.', 400);

  const { data: item, error: itemError } = await db.from('items')
    .select('id, stem, options, answer, stem_blocks, option_headers, media, explanation')
    .eq('id', itemId).maybeSingle();
  if (itemError) return refusal('Could not load your question. Try again.', 503);
  const explanation = approvedExplanation(item);
  const parts = explanation ? approvedParts(item) : null;
  const feedback = explanation && item ? {
    itemId, chosen, answer: item.answer, correct: chosen === item.answer,
    point: parts?.point ?? null, correctRationale: parts?.right ?? null,
    chosenRationale: parts?.wrong[chosen] ?? null, explanation: parts ? null : explanation,
  } : null;
  const revision = item ? [item.stem, item.options, item.answer, item.stem_blocks,
    item.option_headers, item.media, item.explanation] : null;
  const { data, error } = await db.rpc('check_study_answer_atomic', {
    p_block_id: id, p_user_id: user.id, p_item_id: itemId, p_chosen: chosen,
    p_revision: revision, p_feedback: feedback,
  });
  if (error || !data) return refusal('Could not check your answer. Try again.', 503);
  if (data.error === 'unknown_block') return refusal('No such block.', 404);
  if (data.error === 'invalid_choice' || data.error === 'outside_block') return refusal('Choose an option from this question.', 400);
  if (data.error === 'unavailable_in_block') return refusal('Answer checks are unavailable in this block.', 409);
  if (data.error) return refusal('The rationale for this question is unavailable. You can continue the block.', 409);
  return NextResponse.json(data, { headers });
}
