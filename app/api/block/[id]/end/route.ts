import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The ONLY endpoint where `answer` crosses to the browser. Both the security
// property and the faithful one: the real Step 1 gives no in-block feedback.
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
    .select('id, item_ids, status')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  // Idempotent: an already-ended block regrades rather than erroring, so a
  // failed /end can simply be retried. The responses are already durable.
  if (block.status === 'active') {
    await db.from('blocks')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', id);
  }

  const { data: items } = await db.from('items').select('id, answer').in('id', block.item_ids);
  const keyById = Object.fromEntries((items ?? []).map((r) => [r.id, r.answer]));

  const { data: responses } = await db
    .from('responses').select('item_id, chosen').eq('block_id', id);
  const chosenById = Object.fromEntries((responses ?? []).map((r) => [r.item_id, r.chosen]));

  type Result = { itemId: string; chosen: string | null; answer: string | null; correct: boolean };
  const results: Result[] = block.item_ids.map((itemId: string) => {
    const answer = keyById[itemId] ?? null;
    const chosen = chosenById[itemId] ?? null;
    return { itemId, chosen, answer, correct: chosen != null && chosen === answer };
  });

  return NextResponse.json({
    results,
    score: { right: results.filter((r: Result) => r.correct).length, total: results.length },
  });
}
