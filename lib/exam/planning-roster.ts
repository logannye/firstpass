import { hasShownExplanation } from './explanations.ts';

// Increment whenever the editorial approval predicate changes.
const VALIDATOR_VERSION = 1;
const DISPLAY_FIELDS = 'id,stem,options,stem_blocks,option_headers,media';
const APPROVAL_FIELDS = DISPLAY_FIELDS + ',answer,explanation';
type Candidate = { id: string; system: string; competency: string; disciplines: string[] };
type Group = Omit<Candidate, 'id'> & { ids: string[]; needs_check: boolean };

async function checkRevisions(db: any, ids: string[]): Promise<Map<string, boolean> | null> {
  const validated = new Map<string, boolean>();
  // Bound URL length and parallel reads even on the initial full-bank warmup.
  for (let start = 0; start < ids.length; start += 240) {
    const parts = [0, 80, 160].map(offset => ids.slice(start + offset, start + offset + 80)).filter(part => part.length);
    const checks = (await Promise.all(parts.map(async part => {
      const { data, error } = await db.from('items').select(APPROVAL_FIELDS + ',study_planning_revision')
        .in('id', part).eq('status', 'live');
      if (error || !Array.isArray(data)) throw new Error('Could not validate the live roster');
      return data.map(row => ({ id: row.id, revision: row.study_planning_revision, eligible: hasShownExplanation(row) }));
    }))).flat();
    if (checks.length !== Math.min(240, ids.length - start)) return null;
    const { data, error } = await db.rpc('record_study_planning_verdicts', { p_version: VALIDATOR_VERSION, p_checks: checks });
    if (error) throw error;
    if (data !== checks.length) return null;
    for (const check of checks) validated.set(check.id, check.eligible);
  }
  return validated;
}

export async function planningRoster(db: any, study: boolean): Promise<Candidate[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.rpc('live_block_planning_roster', { p_study: study, p_version: VALIDATOR_VERSION });
    if (error) throw error;
    if (!data || !Array.isArray(data.groups)) throw new Error('Invalid planning roster');
    const candidates: Candidate[] = [];
    const pending: string[] = [];
    for (const group of data.groups as Group[]) {
      for (const id of group.ids) {
        candidates.push({ id, system: group.system, competency: group.competency, disciplines: group.disciplines });
        if (study && group.needs_check) pending.push(id);
      }
    }
    if (candidates.length !== data.total) throw new Error('Incomplete planning roster');
    const checked = await checkRevisions(db, pending);
    if (checked) return candidates.filter(q => checked.get(q.id) !== false)
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }
  throw new Error('Question bank changed during validation');
}

// All displayed content is read at selection time. A question retired, edited
// out of its pool or stripped of its rationale causes a fresh plan before any
// block is created or charged to the learner.
export async function chosenRows(db: any, planned: Candidate[], study: boolean): Promise<any[] | null> {
  const columns = (study ? APPROVAL_FIELDS : DISPLAY_FIELDS) + ',system,competency,disciplines';
  const { data, error } = await db.from('items').select(columns).in('id', planned.map(q => q.id)).eq('status', 'live');
  if (error || !Array.isArray(data)) throw new Error('Could not read the selected questions');
  const byId = new Map(data.map(row => [row.id, row]));
  const rows = planned.map(q => byId.get(q.id));
  return rows.every((row, i) => row && row.system === planned[i].system && row.competency === planned[i].competency &&
    JSON.stringify(row.disciplines) === JSON.stringify(planned[i].disciplines) && (!study || hasShownExplanation(row))) ? rows : null;
}
