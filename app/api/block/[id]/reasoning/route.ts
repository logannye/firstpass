import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { reasoningPatch } from '@/lib/exam/study-reasoning';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'invalid study reasoning' }, { status: 400 });
  }
  const { itemId, ...values } = body;
  const patch = reasoningPatch(values);
  if (typeof itemId !== 'string' || !itemId || itemId.length > 128 || !patch) {
    return NextResponse.json({ error: 'invalid study reasoning' }, { status: 400 });
  }
  // The RPC reads the authenticated owner's active Study block under the same
  // row lock that protects submission. An Exam or another student's block
  // therefore cannot receive annotations or disclose whether an item is in it.
  const { data, error } = await serviceClient().rpc('save_study_reasoning_atomic', {
    p_block_id: id, p_user_id: auth.user.id, p_patches: [{ itemId, ...patch }],
  });
  if (error) return NextResponse.json({ error: 'could not save your study reasoning' }, { status: 500 });
  if (data === 'missing') return NextResponse.json({ error: 'no such block' }, { status: 404 });
  if (data === 'invalid_item') return NextResponse.json({ error: 'item not in block' }, { status: 400 });
  if (data !== 'saved') return NextResponse.json({ error: 'block is not active' }, { status: 409 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
}
