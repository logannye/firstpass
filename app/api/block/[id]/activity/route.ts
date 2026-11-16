import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { cleanActivity } from '@/lib/exam/activity-core';

// How a block is being taken: how long each question has been open, each
// change of answer and of the mark, how often each tool was used, how the
// block ended. Counts and timings only (lib/exam/activity-core.ts says what
// is kept and what cannot be).
//
// ⚠️ THIS IS NOT WHERE AN ANSWER IS SAVED, and it shares nothing with the
// route that is (../response/route.ts): not the request, not the function,
// not a lock. The browser sends this on a path of its own and never waits
// for it, and a failure here is a missing figure in a report, never a
// missing answer. Design: docs/superpowers/specs/
// 2026-11-15-student-analytics-design.md.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A full forty-question block with every list at its cap is about 60,000
// characters. This is room for that four times over, and far below what the
// platform would accept.
const LONGEST = 262144;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  // Read as text first, so that the length is known before anything is
  // parsed or looked up.
  const text = await request.text().catch(() => '');
  if (text.length > LONGEST) return NextResponse.json({ error: 'activity too large' }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'bad activity' }, { status: 400 });
  }

  const db = serviceClient();

  // Ownership is re-checked here, not inferred from the session, as in the
  // route that saves an answer.
  const { data: block, error: blockError } = await db
    .from('blocks')
    .select('id, item_ids, seconds, status')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  // A read that failed is not "no such block". The browser drops a recording
  // it is refused and keeps one that met a failure, so the two must not be
  // told apart wrongly: a 500 is sent again, a 404 never is.
  if (blockError) return NextResponse.json({ error: 'could not save' }, { status: 500 });
  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  // An ended block is let through: the last question's record can arrive
  // just after the end, and how long after is the function's to judge (120
  // seconds), by the database's clock and not this server's.
  if (block.status !== 'active' && block.status !== 'ended') {
    return NextResponse.json({ error: 'block is not open' }, { status: 409 });
  }

  const itemIds: string[] = block.item_ids;

  // An answer is kept only if it is one of that question's own options, so
  // the letters are read from the bank, for the questions this body names.
  const sent = body && typeof body === 'object' && Array.isArray((body as { items?: unknown }).items)
    ? (body as { items: unknown[] }).items.slice(0, itemIds.length) : [];
  const named = [...new Set(sent
    .map((entry) => (entry && typeof entry === 'object' ? (entry as { itemId?: unknown }).itemId : null))
    .filter((itemId): itemId is string => typeof itemId === 'string' && itemIds.includes(itemId)))];
  const labels: Record<string, string[]> = {};
  if (named.length) {
    const { data: items, error: itemsError } = await db.from('items').select('id, options').in('id', named);
    // Without the options every answer in the body would be cleaned away and
    // the rest answered "stored", which the browser takes as delivered.
    if (itemsError) return NextResponse.json({ error: 'could not save' }, { status: 500 });
    for (const item of items ?? []) {
      labels[item.id] = Array.isArray(item.options)
        ? item.options.map((option: { label?: unknown }) => String(option?.label ?? '')) : [];
    }
  }

  const clean = cleanActivity(body, { itemIds, seconds: block.seconds, labels });
  if (!clean.items.length && !clean.block) return NextResponse.json({ ok: true, stored: 0 });

  const { data: saved, error } = await db.rpc('save_block_activity', {
    p_block_id: id,
    p_user_id: auth.user.id,
    p_items: clean.items,
    p_block: clean.block,
  });
  if (error) return NextResponse.json({ error: 'could not save' }, { status: 500 });
  if (!saved) return NextResponse.json({ error: 'block is not open' }, { status: 409 });

  return NextResponse.json({ ok: true, stored: clean.items.length });
}
