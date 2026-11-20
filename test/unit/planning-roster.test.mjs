import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planningRoster, chosenRows } from '../../lib/exam/planning-roster.ts';
import { questionHash } from '../../lib/exam/explanations.ts';

const meta = { system: 'cardiovascular', competency: 'diagnosis', disciplines: ['physiology'] };
function fixture() {
  const rows = ['q1', 'q2'].map(id => {
    const q = { id, ...meta, stem: id, options: [{ label: 'A', text: 'A' }], answer: 'A', study_planning_revision: id };
    q.explanation = { status: 'approved', questionHash: questionHash(q), text: 'Rationale', reviewedBy: 'Reviewer', source: 'Review', reviewedAt: '2026-11-20T00:00:00Z' };
    return q;
  });
  rows[1].stem = 'Changed after approval';
  const reads = [], pending = new Set(rows.map(q => q.id)), verdicts = new Map();
  const db = {
    rpc(name, args) {
      if (name === 'record_study_planning_verdicts') {
        args.p_checks.forEach(c => { pending.delete(c.id); verdicts.set(c.id, c.eligible); });
        return { data: args.p_checks.length };
      }
      const groups = [true, false].map(needs_check => ({ ...meta, needs_check, ids: rows.filter(q =>
        pending.has(q.id) === needs_check && verdicts.get(q.id) !== false).map(q => q.id) }));
      return { data: { total: groups.reduce((n, g) => n + g.ids.length, 0), groups } };
    },
    from() {
      let ids;
      const builder = { select() { return builder; }, in(_, selected) { ids = selected; return builder; },
        eq() { reads.push(ids); return { data: rows.filter(q => ids.includes(q.id)) }; } };
      return builder;
    },
  };
  return { db, reads, rows };
}

test('only unverified revisions are fetched, and an edited explanation cannot enter a Study block', async () => {
  const { db, reads, rows } = fixture();
  const initial = await planningRoster(db, true);
  assert.deepEqual(initial, [{ id: 'q1', ...meta }]);
  assert.deepEqual(reads, [['q1', 'q2']]);
  assert.deepEqual(await planningRoster(db, true), initial);
  assert.equal(reads.length, 1);
  assert.deepEqual((await chosenRows(db, initial, true)).map(q => q.id), ['q1']);
  rows[0].stem = 'Changed while the block was being planned';
  assert.equal(await chosenRows(db, initial, true), null);
  assert.equal((await chosenRows(db, initial, false)).length, 1);
});
