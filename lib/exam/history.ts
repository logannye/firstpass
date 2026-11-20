// What a student has already been given, for the study-block planner
// (planStudyBlock in js/blockplan.js): the item ids of their earlier blocks,
// oldest first.
//
// Every block counts, of either mode and whatever became of it: a question
// has been met once it has been put in front of the student, answered or not.
// That is the dashboard's rule for when a question has been met
// (lib/exam/progress-core.ts),
// with one difference: the dashboard reads blocks from REPORTS_START on
// (2026-11-13), and this reads them all.
//
// One request, so at most 1,000 rows come back; the query asks for the most
// recent 1,000. A student with more than that is planned from those, and
// anything older is, to the planner, a question they have not met.

type Db = any;

export const HISTORY_BLOCKS = 1000;

// A focused block promises that each question is new. Read every block for
// this account, including abandoned blocks and older exam days. A failed or
// partial read must not turn previously dealt questions into unseen ones.
export async function allSeenItems(db: Db, userId: string): Promise<Set<string>> {
  const seen = new Set<string>();
  let from = 0;
  let expected: number | undefined;
  do {
    const { data, count, error } = await db.from('blocks')
      .select('item_ids', { count: 'exact' })
      .eq('user_id', userId)
      .order('id')
      .range(from, from + HISTORY_BLOCKS - 1);
    if (error) throw error;
    if (!Array.isArray(data) || typeof count !== 'number' || (expected !== undefined && count !== expected) ||
      from + data.length > count || (!data.length && from < count)) throw new Error('incomplete study history');
    for (const row of data) {
      if (!Array.isArray(row.item_ids)) throw new Error('incomplete study history');
      for (const id of row.item_ids) seen.add(id);
    }
    from += data.length;
    expected = count;
  } while (from < expected);
  return seen;
}

// Never throws. A study block that cannot start because old blocks could not
// be read is worse than one planned as for a new student, so a failed read is
// logged and the history is empty.
export async function blocksGiven(db: Db, userId: string): Promise<string[][]> {
  try {
    const { data, error } = await db
      .from('blocks')
      .select('item_ids')
      .eq('user_id', userId)
      .order('started_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(HISTORY_BLOCKS);
    if (error) throw error;
    return ((data ?? []) as { item_ids: string[] | null }[])
      .map((row) => row.item_ids ?? [])
      .reverse();
  } catch (problem) {
    console.error(`study block for ${userId}: their earlier blocks could not be read, so it is planned without them`, problem);
    return [];
  }
}
