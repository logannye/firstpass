import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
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

  // Ownership is re-checked here, not inferred from the session. proxy.ts
  // proves A session exists; it does not prove this block belongs to it.
  const { data: block } = await db
    .from('blocks')
    .select('id, item_ids, status, mode, exam_session_id, block_index')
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

  if ('chosen' in body && body.chosen != null && !/^[A-Z]$/.test(String(body.chosen))) {
    return NextResponse.json({ error: 'bad option label' }, { status: 400 });
  }

  // The RPC locks the parent block and re-checks its active/current clock in
  // the same transaction as the upsert. A PATCH that began before /end but
  // arrives after finalization therefore cannot overwrite the final snapshot.
  const { data: saved, error } = await db.rpc('save_active_block_response_atomic', {
    p_block_id: id,
    p_user_id: auth.user.id,
    p_item_id: itemId,
    p_chosen: 'chosen' in body ? body.chosen ?? null : null,
    p_marked: 'marked' in body ? !!body.marked : false,
    p_has_chosen: 'chosen' in body,
    p_has_marked: 'marked' in body,
  });
  if (error) {
    const status = error.code === 'P0001' ? 400 : 500;
    return NextResponse.json({ error: status === 400 ? error.message : 'could not save' }, { status });
  }
  if (!saved) return NextResponse.json({ error: 'block time has ended' }, { status: 409 });

  // Deliberately returns nothing about correctness. The real Step 1 gives no
  // in-block feedback, and the key must not leave the server until /end.
  return NextResponse.json({ ok: true });
}
