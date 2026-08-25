import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { planBlock, blockSeconds } from '@/lib/exam/plan';

const SIZES = [10, 20, 30, 40];

// The ONLY shape that reaches the browser. `answer` is absent by construction
// rather than deleted afterwards — there is no code path that could forget.
function publicItem(row: any) {
  const out: any = { id: row.id, stem: row.stem, options: row.options };
  if (row.media) out.media = row.media;
  return out;
}

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

async function activeBlock(db: any, userId: string) {
  const { data } = await db
    .from('blocks')
    .select('id, size, seconds, item_ids')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  return data;
}

async function itemsFor(db: any, ids: string[]) {
  const { data } = await db.from('items').select('*').in('id', ids);
  const byId = Object.fromEntries((data ?? []).map((r: any) => [r.id, r]));
  // Preserve the stored ORDER: the arrangement (no two consecutive items
  // sharing a system) is part of the plan, and `in` does not preserve it.
  return ids.map((id) => byId[id]).filter(Boolean).map(publicItem);
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const block = await activeBlock(db, user.id);
  if (!block) return NextResponse.json({ blockId: null });

  return NextResponse.json({
    blockId: block.id,
    seconds: block.seconds,
    items: await itemsFor(db, block.item_ids),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  // Resume rather than create a second block. Matches the behaviour
  // test/launcher-flow.test.mjs already gates: a reload resumes.
  const existing = await activeBlock(db, user.id);
  if (existing) {
    return NextResponse.json({
      blockId: existing.id,
      seconds: existing.seconds,
      items: await itemsFor(db, existing.item_ids),
    });
  }

  const body = await request.json().catch(() => ({}));
  const size = Number(body.size);
  if (!SIZES.includes(size)) {
    return NextResponse.json({ error: 'bad size' }, { status: 400 });
  }

  const { data: bank, error } = await db.from('items').select('*').eq('status', 'live');
  if (error || !bank?.length) {
    return NextResponse.json({ error: 'no items' }, { status: 500 });
  }

  const chosen = planBlock(bank, size);
  const seconds = blockSeconds(size);

  const { data: inserted, error: insErr } = await db
    .from('blocks')
    .insert({ user_id: user.id, size, seconds, item_ids: chosen.map((q: any) => q.id) })
    .select('id')
    .single();

  if (insErr) return NextResponse.json({ error: 'could not start block' }, { status: 500 });

  return NextResponse.json({
    blockId: inserted.id,
    seconds,
    items: chosen.map(publicItem),
  });
}
