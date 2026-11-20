import * as studyReasoning from '../../lib/exam/study-reasoning.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billingLive } from '../../lib/billing/runtime.ts';
import { startDecision } from '../../lib/billing/start-decision.ts';
import { accessFor, weeklyFor, changeMembership } from '../../lib/billing/membership.ts';
import { loadTypeScript } from '../load-typescript.mjs';

test('billing is off unless the server setting is exactly 1', () => {
  for (const value of [undefined, '', '0', 'true', 'yes', ' 1', '1 ']) {
    assert.equal(billingLive({ BILLING_LIVE: value }), false);
  }
  assert.equal(billingLive({ BILLING_LIVE: '1' }), false);
  assert.equal(billingLive({ BILLING_LIVE: '1', BILLING_LAUNCH_AT: '2026-01-01T00:00:00.000Z' }), true);
});

test('off and resume paths never require a payment or weekly allowance', () => {
  for (const mode of ['exam', 'study']) {
    assert.deepEqual(startDecision({ live: false, mode, full: false, resuming: false }), { allowed: true });
    assert.deepEqual(startDecision({ live: true, mode, full: false, resuming: true }), { allowed: true });
  }
});

test('a new exam day requires full access only while billing is enabled', () => {
  const denied = startDecision({ live: true, mode: 'exam', full: false, resuming: false });
  assert.equal(denied.status, 402);
  assert.equal(denied.body.code, 'plan');
  assert.equal(denied.body.pricing, '/pricing');
  assert.deepEqual(startDecision({ live: true, mode: 'exam', full: true, resuming: false }), { allowed: true });
});

test('weekly refusals report when the rolling window frees up', () => {
  const now = Date.parse('2026-11-14T20:00:00Z');
  const weekly = { allowed: false, served: 110, left: 0, retryAt: new Date(now + 61_001).toISOString() };
  const denied = startDecision({ live: true, mode: 'study', full: false, resuming: false, weekly, now });
  assert.equal(denied.status, 429);
  assert.equal(denied.body.code, 'weekly_allowance');
  assert.equal(denied.headers['Retry-After'], '62');
  assert.deepEqual(startDecision({ live: true, mode: 'study', full: true, resuming: false, weekly }), { allowed: true });
});

test('a missing allowance cannot admit a new free study block while billing is on', () => {
  assert.throws(() => startDecision({live:true,mode:'study',full:false,resuming:false}), /not checked/);
});

test('off access does not query an unapplied membership table', async () => {
  const db = { from() { throw new Error('unexpected database access'); } };
  assert.equal((await accessFor(db, 'u', 0, false)).full, true);
});

test('enabled access fails closed on a database error', async () => {
  const db = { async rpc() { return { error: new Error('unavailable') }; } };
  await assert.rejects(accessFor(db, 'u', 0, true), /unavailable/);
});

test('weekly reading paginates rather than silently dropping rows', async () => {
  let pages = 0;
  const query = {
    select() { return this; }, eq() { return this; }, gt() { return this; }, order() { return this; },
    async range(start, end) {
      pages++;
      return { data: Array.from({length: start === 0 ? end - start + 1 : 1}, () => ({size: 10, mode: 'study', started_at:'2026-11-14T00:00:00Z'})) };
    },
  };
  const result = await weeklyFor({from: () => query}, 'u', Date.parse('2026-11-14T01:00:00Z'));
  assert.equal(pages, 2);
  assert.equal(result.allowed, false);
  assert.ok(result.served > 1000);
});

test('membership writes recompute on a version conflict and retain event identity', async () => {
  const state = { cycles: [], invoices: [], grants: [] };
  let commits = 0;
  let applications = 0;
  const db = { async rpc(name, args) {
    if (name === 'ensure_billing_membership') return {data:{ user_id:'u', version:0, state }};
    assert.equal(args.p_event_id, 'evt_once');
    commits++;
    if (commits === 1) return {data:{applied:false,duplicate:false,row:{user_id:'u',version:1,state}}};
    assert.equal(args.p_expected_version, 1);
    return {data:{applied:true,duplicate:false,row:{user_id:'u',version:2,state:args.p_state}}};
  } };
  const result = await changeMembership(db, 'u', s => { applications++; return s; }, 'evt_once');
  assert.equal(commits, 2);
  assert.equal(applications, 2);
  assert.equal(result.applied, true);
});

function routeFixture({ mode, resuming = false, full = false, live = true, offersLive = live, weeklyUsed = false }) {
  const counts = { checks: 0, inserts: 0 };
  const session = resuming && mode === 'exam' ? { id: 'session', status: 'block' } : null;
  const block = resuming && mode === 'study' ? { id: 'block', mode: 'study', seconds: 900, item_ids: ['q1'] } : null;
  const db = { from(table) {
    const q = { select() { return q; }, eq() { return q; }, in() { return q; },
      order() { return q; }, limit() { return q; },
      insert() { counts.inserts++; return q; },
      async single() { return {data: {id: 'created'}}; },
      async maybeSingle() { return {data: block}; },
      then(resolve) { resolve({data: table === 'items' ? [{id:'q1',stem:'stem',options:[]}] : [], count: table === 'items' ? 1 : 0}); },
    }; return q;
  } };
  const deps = {
    'next/server': {NextResponse: Response},
    '@/lib/supabase/server': {createClient: async () => ({auth:{getUser:async()=>({data:{user:{id:'owner'}}})}})},
    '@/lib/exam/study-reasoning': studyReasoning,
    '@/lib/exam/db': {serviceClient:()=>db},
    '@/lib/exam/session': {findActiveExamSession:async()=>session,normalizeExamSession:async(_db,s)=>s,
      examSessionSnapshot:s=>s,newExamSessionInsert:()=>({})},
    '@/lib/exam/limits': {allowanceFor:async()=>({allowed:true})},
    '@/lib/billing/runtime': {billingLive:()=>live,billingOffersLive:()=>offersLive},
    '@/lib/billing/start-decision': {startDecision},
    '@/lib/billing/membership': {accessFor:async()=>{counts.checks++;return{full};},
      weeklyFor:async()=> weeklyUsed ? {allowed:false,served:100,left:0,retryAt:'2026-12-01T00:00:00Z'} : {allowed:true,served:0,left:100}},
    '@/lib/exam/planning-roster': {planningRoster:async()=>[{id:'q1'}],chosenRows:async(_,rows)=>rows},
    '@/lib/exam/plan': {planEligibleStudyBlock:bank=>bank,blockSeconds:()=>900,EXAM_BLOCK_SIZE:20},
    '@/lib/exam/history': {blocksGiven:async()=>[]},
  };
  const path = mode === 'exam' ? '../../app/api/exam-session/route.ts' : '../../app/api/block/route.ts';
  const {POST} = loadTypeScript(new URL(path, import.meta.url), deps);
  return {counts, run:()=>POST(new Request('http://localhost/api', {method:'POST',body:JSON.stringify({size:10})}))};
}

test('real exam route resumes before checking a lapsed plan', async () => {
  const f=routeFixture({mode:'exam',resuming:true});
  assert.equal((await f.run()).status,200);
  assert.equal(f.counts.checks,0);
});

test('real exam route refuses a new free day and admits paid or billing-off accounts', async () => {
  const free=routeFixture({mode:'exam'});
  assert.equal((await free.run()).status,402);
  assert.equal(free.counts.inserts,0);
  for (const option of [{full:true},{live:false}]) {
    const f=routeFixture({mode:'exam',...option});
    assert.equal((await f.run()).status,201);
    assert.equal(f.counts.inserts,1);
  }
});

test('real exam route preserves access enforcement while suppressing a paused purchase offer', async () => {
  const f = routeFixture({ mode: 'exam', live: true, offersLive: false });
  const response = await f.run();
  assert.equal(response.status, 402);
  assert.deepEqual(await response.json(), { error: 'full access needed', code: 'plan' });
  assert.equal(f.counts.inserts, 0);
  const paid = routeFixture({ mode: 'exam', live: true, offersLive: false, full: true });
  assert.equal((await paid.run()).status, 201);
});

test('real study route resumes before allowance checks and refuses only new free blocks', async () => {
  const resumed=routeFixture({mode:'study',resuming:true,weeklyUsed:true});
  assert.equal((await resumed.run()).status,200);
  assert.equal(resumed.counts.checks,0);
  const denied=routeFixture({mode:'study',weeklyUsed:true});
  const response=await denied.run();
  assert.equal(response.status,429);
  assert.equal((await response.json()).code,'weekly_allowance');
  assert.equal(denied.counts.inserts,0);
  const paid=routeFixture({mode:'study',weeklyUsed:true,full:true});
  assert.equal((await paid.run()).status,200);
  assert.equal(paid.counts.inserts,1);
});


test('public offers require a valid explicit launch instant and activate exactly at it', () => {
  const now = Date.parse('2026-12-01T00:00:00.000Z');
  const env = { BILLING_LIVE: '1', BILLING_LAUNCH_AT: new Date(now).toISOString() };
  assert.equal(billingLive(env, now - 1), false);
  assert.equal(billingLive(env, now), true);
  assert.equal(billingLive(env, now + 1), true);
  for (const value of [undefined, '', 'tomorrow', '2026-02-30T00:00:00.000Z', '2026-12-01', '2026-12-01T00:00:00+00:00']) {
    assert.equal(billingLive({ ...env, BILLING_LAUNCH_AT: value }, now), false);
  }
  assert.equal(billingLive({ ...env, BILLING_LIVE: '0' }, now), false);
});
