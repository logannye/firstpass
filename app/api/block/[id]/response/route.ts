import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  // Postgres rejects a non-uuid comparison outright, which would surface as a
  // 500 rather than a refusal.
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  // Ownership is re-checked here, not inferred from the session. proxy.ts
  // proves A session exists; it does not prove this block belongs to it.
  const { data: block } = await db
    .from('blocks')
    .select('id, item_ids, status')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  if (block.status !== 'active') {
    return NextResponse.json({ error: 'block is not active' }, { status: 409 });
  }

  const body = await request.json().catch(() => ({}));
  const itemId = String(body.itemId ?? '');
  if (!block.item_ids.includes(itemId)) {
    return NextResponse.json({ error: 'item not in block' }, { status: 400 });
  }

  const patch: Record<string, unknown> = {
    block_id: id,
    item_id: itemId,
    updated_at: new Date().toISOString(),
  };
  if ('chosen' in body) patch.chosen = body.chosen ?? null;
  if ('marked' in body) patch.marked = !!body.marked;

  const { error } = await db.from('responses').upsert(patch, { onConflict: 'block_id,item_id' });
  if (error) return NextResponse.json({ error: 'could not save' }, { status: 500 });

  // Deliberately returns nothing about correctness. The real Step 1 gives no
  // in-block feedback, and the key must not leave the server until /end.
  return NextResponse.json({ ok: true });
}
