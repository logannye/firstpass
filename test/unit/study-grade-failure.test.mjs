import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';
import { questionHash, approvedPoint, textOf } from '../../lib/exam/explanations.ts';
import { REPORTS_START } from '../../lib/exam/report-core.ts';

const blockId = '00000000-0000-4000-8000-000000000001';
const item = (id) => ({ id, stem: 'Fixture stem', answer: 'B', options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }] });

function setup() {
  const state = {
    block: { id: blockId, item_ids: ['q1', 'q2'], status: 'active', mode: 'study', started_at: '2026-11-16T12:00:00.000Z' },
    items: { data: [item('q1'), item('q2')], error: null },
    responses: { data: [{ item_id: 'q1', chosen: 'B' }], error: null },
    finalizations: 0,
  };
  const db = {
    from(table) {
      const result = () => table === 'blocks'
        ? { data: { ...state.block }, error: null } : state[table];
      const query = {
        select() { return query; }, eq() { return query; }, in() { return query; },
        maybeSingle: async () => result(),
        then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
      };
      return query;
    },
    async rpc(name) {
      assert.equal(name, 'finalize_block_snapshot_atomic');
      state.finalizations += 1;
      state.block.status = 'ended';
      return { data: { finalized: true }, error: null };
    },
  };
  const { POST } = loadTypeScript(new URL('../../app/api/block/[id]/end/route.ts', import.meta.url), {
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } }) },
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': { serviceClient: () => db },
    '@/lib/exam/session': {},
    '@/lib/exam/explanations': { approvedPoint },
    '@/lib/exam/report-core': { REPORTS_START },
  });
  const end = () => POST(new Request('http://local.test/end', {
    method: 'POST', body: JSON.stringify({ responses: [] }),
  }), { params: Promise.resolve({ id: blockId }) });
  return { state, end };
}

for (const table of ['items', 'responses']) {
  test(`a failed ${table} read cannot become a zero score, and retry preserves the sealed block`, async () => {
    const { state, end } = setup();
    const good = state[table];
    state[table] = { data: null, error: { message: 'temporary database failure' } };
    const failed = await end();
    assert.equal(failed.status, 503);
    assert.equal((await failed.json()).score, undefined);
    assert.equal(state.block.status, 'ended');
    state[table] = good;
    const retry = await end();
    assert.equal(retry.status, 200);
    assert.deepEqual((await retry.json()).score, { right: 1, total: 2 });
    assert.equal(state.finalizations, 1, 'retry must not accept another final response snapshot');
  });
}

for (const bad of [
  { data: [item('q1')], error: null },
  { data: [item('q1'), { ...item('q2'), answer: null }], error: null },
  { data: [item('q1'), { ...item('q2'), options: [] }], error: null },
]) {
  test('an incomplete answer key is unavailable rather than a partial score', async () => {
    const { state, end } = setup();
    state.items = bad;
    const result = await end();
    assert.equal(result.status, 503);
    assert.equal((await result.json()).score, undefined);
  });
}

test('a successful empty responses query legitimately grades every question blank', async () => {
  const { state, end } = setup();
  state.responses = { data: [], error: null };
  const result = await end();
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.deepEqual(body.score, { right: 0, total: 2 });
  assert.ok(body.results.every((r) => r.chosen === null && r.answer === 'B'));
});

test('review counts can use the sealed marks when a finished Study block is reopened or retried', async () => {
  const { state, end } = setup();
  state.responses.data[0].marked = true;
  const response = await end(), retry = await end();
  for (const body of [await response.json(), await retry.json()]) {
    assert.equal(body.summary, `/dashboard/blocks/${blockId}?view=summary`);
    assert.deepEqual(body.results.map(({ itemId, marked }) => [itemId, marked]), [['q1', true], ['q2', false]]);
  }
  assert.equal(state.finalizations, 1);
});

test('Study returns only revision-verified explanation text after the saved block is sealed', async () => {
  const { state, end } = setup();
  const q = state.items.data[0];
  q.explanation = { status: 'approved', questionHash: questionHash(q), text: 'Fixture explanation', reviewedBy: 'Test reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'test-only' };
  const response = await end(), body = await response.json();
  assert.equal(state.block.status, 'ended');
  assert.equal(body.results[0].explanation, 'Fixture explanation');
  assert.equal(body.results[1].explanation, null);
  assert.doesNotMatch(JSON.stringify(body), /questionHash|reviewedBy|test-only/);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  q.stem = 'Changed after review';
  assert.equal((await (await end()).json()).results[0].explanation, null);
});

test('Study returns the point of an explanation in parts, and the rest stays on the server for the review page', async () => {
  const { state, end } = setup();
  const q = state.items.data[0];
  const wrong = Object.fromEntries(q.options.filter((o) => o.label !== q.answer).map((o) => [o.label, `REST ${o.label}`]));
  const parts = { point: 'The point of the question.', right: 'REST key', wrong };
  q.explanation = { status: 'approved', questionHash: questionHash(q), text: textOf(parts, q), parts, reviewedBy: 'Test reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'test-only' };
  const body = await (await end()).json();
  assert.equal(body.results[0].explanation, 'The point of the question.');
  assert.doesNotMatch(JSON.stringify(body), /REST|parts|questionHash|reviewedBy|test-only/);
});

// Where the block can be read again (app/dashboard/blocks/[id]). The exam
// screen links to it from the finished-block panel and builds no address of
// its own, so a block that was not graded says nothing about a review.
test('a graded Study block says where it is reviewed, and an ungraded one does not', async () => {
  const { state, end } = setup();
  const graded = await (await end()).json();
  assert.equal(graded.review, `/dashboard/blocks/${blockId}`);

  const failing = setup();
  failing.state.items = { data: null, error: { message: 'unavailable' } };
  const failed = await failing.end();
  assert.equal(failed.status, 503);
  const failure = await failed.json();
  assert.equal(failure.review, undefined);
  assert.equal(failure.summary, undefined);
  assert.equal(state.block.status, 'ended');
});

// The review page shows no block begun before reports began (the dashboard's
// rule 10, lib/exam/block-review.ts). A study block left open since before
// then can still be finished today, and a link from its end screen would lead
// to "no such page". So it gets none.
test('a block the review page will not show is given no review address', async () => {
  for (const [startedAt, review] of [
    ['2026-11-12T23:59:59.999Z', undefined],
    [REPORTS_START, `/dashboard/blocks/${blockId}`],
    [undefined, undefined],
  ]) {
    const { state, end } = setup();
    state.block.started_at = startedAt;
    const response = await end();
    assert.equal(response.status, 200, String(startedAt));
    const body = await response.json();
    assert.equal(body.review, review, String(startedAt));
    assert.equal(body.summary, review ? review + '?view=summary' : undefined, String(startedAt));
    assert.deepEqual(body.score, { right: 1, total: 2 }, 'the block is graded either way');
  }
});

test('grading a checked item retains the key, wording and explanation recorded at commitment', async () => {
  const { state, end } = setup();
  state.responses.data[0].study_check = {
    question: { options: [{ label: 'A', text: 'Original option A' }, { label: 'B', text: 'Original option B' }] },
    feedback: { answer: 'A', point: 'Original point' }, text: 'Original explanation',
  };
  const graded = await (await end()).json();
  assert.equal(graded.results[0].chosen, 'B');
  assert.equal(graded.results[0].answer, 'A');
  assert.equal(graded.results[0].correct, false);
  assert.equal(graded.results[0].answerText, 'Original option A');
  assert.equal(graded.results[0].explanation, 'Original point');
  assert.deepEqual(graded.score, { right: 0, total: 2 });
});
