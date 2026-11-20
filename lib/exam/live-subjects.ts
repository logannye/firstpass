import { unstable_cache } from 'next/cache';
import { serviceClient } from './db';

type Labels = { system: string; disciplines: string[] | null };

// Only the distinct subject labels present in the live bank are needed for
// empty subject rows. Read the first database page to discover its real cap
// and total, then fetch independent ranges together on a cold cache.
export async function readLiveSubjects(db: any): Promise<Labels[]> {
  const page = async (from: number, to: number) => {
    const { data, error, count } = await db.from('items').select('system, disciplines', { count: 'exact' })
      .eq('status', 'live').order('id').range(from, to);
    if (error || !Array.isArray(data) || typeof count !== 'number') throw new Error('Could not read live subjects');
    return { rows: data as Labels[], count };
  };
  const first = await page(0, 999);
  if (first.count === 0) return [];
  const size = first.rows.length;
  if (!size || size > first.count) throw new Error('Incomplete live subject list');
  const remaining = [];
  for (let from = size; from < first.count; from += size) {
    const length = Math.min(size, first.count - from);
    remaining.push(page(from, from + length - 1).then(result => {
      if (result.count !== first.count || result.rows.length !== length) throw new Error('Live subject list changed');
      return result.rows;
    }));
  }
  const subjects = new Map<string, Set<string>>();
  for (const row of [first.rows, ...await Promise.all(remaining)].flat()) {
    if (!subjects.has(row.system)) subjects.set(row.system, new Set());
    for (const discipline of row.disciplines ?? []) subjects.get(row.system)!.add(discipline);
  }
  return [...subjects].map(([system, disciplines]) => ({ system, disciplines: [...disciplines].sort() }));
}

// The cache contains only published category names. Account, answer and
// payment reads remain request-scoped. Separate connected banks by origin.
export const liveSubjects = unstable_cache(
  () => readLiveSubjects(serviceClient()),
  ['dashboard-live-subjects', process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''],
  { revalidate: 60 },
);
