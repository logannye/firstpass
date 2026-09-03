import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, haveEnv } from './session.mjs';

const EMAIL = 'firstpass-exam-session-test@mailinator.com';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

function service(path, init = {}) {
  return fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SRK,
      Authorization: `Bearer ${SRK}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

async function clearExamFixture(userId) {
  // Sessions first: their exam blocks are ON DELETE CASCADE. Any unrelated
  // Study Mode block for this fixture user is then removed separately.
  for (const table of ['exam_sessions', 'blocks']) {
    const res = await service(`${table}?user_id=eq.${userId}`, { method: 'DELETE' });
    assert.ok(res.ok, `could not clear ${table}: ${res.status} ${(await res.text()).slice(0, 160)}`);
  }
}

async function api(path, cookie, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      cookie,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* assertion below reports text */ }
  return { res, body, text };
}

async function freshExamBlock(email) {
  const cookie = await sessionFor(email);
  const userId = await userIdFor(email);
  await clearExamFixture(userId);
  const started = await api('/api/exam-session', cookie, { method: 'POST' });
  assert.equal(started.res.status, 201, started.text.slice(0, 240));
  const tutorial = started.body.session;
  const advanced = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
    method: 'POST',
    body: JSON.stringify({ action: 'finish-tutorial', expectedVersion: tutorial.version }),
  });
  assert.equal(advanced.res.status, 200, advanced.text.slice(0, 240));
  const created = await api('/api/block', cookie, {
    method: 'POST',
    body: JSON.stringify({ mode: 'exam', sessionId: tutorial.sessionId }),
  });
  assert.equal(created.res.status, 200, created.text.slice(0, 240));
  return { cookie, userId, tutorial, blockSession: advanced.body.session, block: created.body };
}

test('Exam Mode runs tutorial → block → break without exposing grading', { skip }, async () => {
  const cookie = await sessionFor(EMAIL);
  const userId = await userIdFor(EMAIL);
  await clearExamFixture(userId);

  try {
    const started = await api('/api/exam-session', cookie, { method: 'POST' });
    assert.equal(started.res.status, 201, started.text.slice(0, 240));
    const tutorial = started.body.session;
    assert.equal(tutorial.phase, 'tutorial');
    assert.equal(tutorial.block.total, 14);
    assert.equal(tutorial.block.size, 20);
    assert.equal(tutorial.block.durationSeconds, 1800);
    assert.equal(tutorial.timing.breakSecondsRemaining, 3300);
    assert.ok(tutorial.timing.tutorialSecondsRemaining > 0 && tutorial.timing.tutorialSecondsRemaining <= 300);
    assert.ok(tutorial.timing.daySecondsRemaining > 0 && tutorial.timing.daySecondsRemaining <= 28800);

    const unversioned = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
      method: 'POST',
      body: JSON.stringify({ action: 'finish-tutorial' }),
    });
    assert.equal(unversioned.res.status, 400,
      `unversioned transition was accepted: ${unversioned.text.slice(0, 200)}`);

    const conflictingStudy = await api('/api/block', cookie, {
      method: 'POST',
      body: JSON.stringify({ size: 10 }),
    });
    assert.equal(conflictingStudy.res.status, 409,
      `Study Mode started during an Exam tutorial: ${conflictingStudy.text.slice(0, 200)}`);

    const advanced = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
      method: 'POST',
      body: JSON.stringify({ action: 'finish-tutorial', expectedVersion: tutorial.version }),
    });
    assert.equal(advanced.res.status, 200, advanced.text.slice(0, 240));
    const blockSession = advanced.body.session;
    assert.equal(blockSession.phase, 'block');
    assert.equal(blockSession.block.index, 1);
    assert.equal(blockSession.block.secondsRemaining, 1800);
    assert.ok(blockSession.timing.breakSecondsRemaining >= 3300 && blockSession.timing.breakSecondsRemaining <= 3600);

    const created = await api('/api/block', cookie, {
      method: 'POST',
      body: JSON.stringify({ mode: 'exam', sessionId: tutorial.sessionId }),
    });
    assert.equal(created.res.status, 200, created.text.slice(0, 240));
    assert.equal(created.body.mode, 'exam');
    assert.equal(created.body.items.length, 20);
    assert.equal(new Set(created.body.items.map((item) => item.id)).size, 20);
    assert.doesNotMatch(JSON.stringify(created.body), /"answer"\s*:/, 'Exam Mode leaked an answer key');

    const bypass = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
      method: 'POST',
      body: JSON.stringify({ action: 'end-block', expectedVersion: blockSession.version }),
    });
    assert.equal(bypass.res.status, 409, 'generic transition endpoint bypassed atomic block finalization');

    const abandonBypass = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
      method: 'POST',
      body: JSON.stringify({ action: 'abandon', expectedVersion: blockSession.version }),
    });
    assert.equal(abandonBypass.res.status, 409,
      'generic transition endpoint bypassed atomic block abandonment');

    const itemId = created.body.items[0].id;
    const ended = await api(`/api/block/${created.body.blockId}/end`, cookie, {
      method: 'POST',
      body: JSON.stringify({ responses: [{ itemId, chosen: 'A', marked: true }] }),
    });
    assert.equal(ended.res.status, 200, ended.text.slice(0, 240));
    assert.equal(ended.body.mode, 'exam');
    assert.equal(ended.body.session.phase, 'break');
    assert.equal(ended.body.session.block.completed, 1);
    assert.ok(
      ended.body.session.timing.breakSecondsRemaining > 5300 &&
      ended.body.session.timing.breakSecondsRemaining <= 5400,
      `unused block time was not credited accurately: ${ended.body.session.timing.breakSecondsRemaining}s`
    );
    assert.equal('score' in ended.body, false, 'Exam Mode returned a score');
    assert.equal('results' in ended.body, false, 'Exam Mode returned item-level results');
    assert.doesNotMatch(ended.text, /"answer"\s*:/, 'Exam Mode end response leaked an answer key');

    // Historical blocks are immutable and cannot abandon the still-active day.
    const repeated = await api(`/api/block/${created.body.blockId}/end`, cookie, {
      method: 'POST',
      body: JSON.stringify({ responses: [{ itemId, chosen: 'B', marked: false }] }),
    });
    assert.equal(repeated.res.status, 200, repeated.text.slice(0, 240));
    assert.equal(repeated.body.session.phase, 'break');

    const historicalAbandon = await api(`/api/block/${created.body.blockId}/abandon`, cookie, {
      method: 'POST',
    });
    assert.equal(historicalAbandon.res.status, 409,
      `historical block changed the active session: ${historicalAbandon.text.slice(0, 200)}`);

    const stored = await service(
      `responses?block_id=eq.${created.body.blockId}&item_id=eq.${itemId}&select=chosen,marked`
    );
    assert.equal(stored.status, 200);
    assert.deepEqual(await stored.json(), [{ chosen: 'A', marked: true }]);

    const resumed = await api('/api/exam-session', cookie, { method: 'GET' });
    assert.equal(resumed.res.status, 200, resumed.text.slice(0, 240));
    assert.equal(resumed.body.session.phase, 'break');
    assert.equal(resumed.body.session.sessionId, tutorial.sessionId);
  } finally {
    await clearExamFixture(userId);
  }
});

test('concurrent Exam final snapshots have one immutable winner', { skip }, async () => {
  const fixture = await freshExamBlock('firstpass-exam-end-race-test@mailinator.com');
  const { cookie, userId, block } = fixture;
  const itemIds = block.items.slice(0, 2).map((item) => item.id);
  const snapshot = (chosen) => ({
    responses: itemIds.map((itemId) => ({ itemId, chosen, marked: chosen === 'A' })),
  });

  try {
    const [a, b] = await Promise.all([
      api(`/api/block/${block.blockId}/end`, cookie, {
        method: 'POST', body: JSON.stringify(snapshot('A')),
      }),
      api(`/api/block/${block.blockId}/end`, cookie, {
        method: 'POST', body: JSON.stringify(snapshot('B')),
      }),
    ]);
    assert.deepEqual([a.res.status, b.res.status], [200, 200], `${a.text.slice(0, 120)} / ${b.text.slice(0, 120)}`);

    const stored = await service(
      `responses?block_id=eq.${block.blockId}&item_id=in.(${itemIds.join(',')})&select=item_id,chosen,marked`
    );
    assert.equal(stored.status, 200);
    const winningRows = await stored.json();
    assert.equal(winningRows.length, 2);
    const choices = winningRows.map((row) => row.chosen).sort().join('');
    assert.ok(choices === 'AA' || choices === 'BB', `snapshots interleaved: ${JSON.stringify(winningRows)}`);

    const retry = await api(`/api/block/${block.blockId}/end`, cookie, {
      method: 'POST', body: JSON.stringify(snapshot('C')),
    });
    assert.equal(retry.res.status, 200, retry.text.slice(0, 200));
    const after = await service(
      `responses?block_id=eq.${block.blockId}&item_id=in.(${itemIds.join(',')})&select=chosen`
    );
    assert.deepEqual((await after.json()).map((row) => row.chosen).sort().join(''), choices);
  } finally {
    await clearExamFixture(userId);
  }
});

test('Exam end and abandon cannot both win', { skip }, async () => {
  const fixture = await freshExamBlock('firstpass-exam-terminal-race-test@mailinator.com');
  const { cookie, userId, tutorial, block } = fixture;

  try {
    const [ended, abandoned] = await Promise.all([
      api(`/api/block/${block.blockId}/end`, cookie, { method: 'POST', body: JSON.stringify({ responses: [] }) }),
      api(`/api/block/${block.blockId}/abandon`, cookie, { method: 'POST' }),
    ]);
    const statuses = [ended.res.status, abandoned.res.status].sort();
    assert.deepEqual(statuses, [200, 409], `end=${ended.res.status} abandon=${abandoned.res.status}`);

    const [blockRow, sessionRow] = await Promise.all([
      service(`blocks?id=eq.${block.blockId}&select=status`),
      service(`exam_sessions?id=eq.${tutorial.sessionId}&select=status`),
    ]);
    const blockStatus = (await blockRow.json())[0]?.status;
    const sessionStatus = (await sessionRow.json())[0]?.status;
    assert.ok(
      (blockStatus === 'ended' && sessionStatus === 'break') ||
      (blockStatus === 'abandoned' && sessionStatus === 'abandoned'),
      `split terminal state: block=${blockStatus} session=${sessionStatus}`
    );
  } finally {
    await clearExamFixture(userId);
  }
});

test('an ended-current-block retry repairs the session without rewriting its sealed snapshot', { skip }, async () => {
  const fixture = await freshExamBlock('firstpass-exam-end-recovery-test@mailinator.com');
  const { cookie, userId, block } = fixture;
  const itemId = block.items[0].id;
  const endedAt = new Date().toISOString();

  try {
    const seeded = await service('responses', {
      method: 'POST',
      body: JSON.stringify({ block_id: block.blockId, item_id: itemId, chosen: 'A', marked: true }),
    });
    assert.ok(seeded.ok, `could not seed sealed response: ${seeded.status} ${await seeded.text()}`);
    const stranded = await service(`blocks?id=eq.${block.blockId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'ended', ended_at: endedAt }),
    });
    assert.ok(stranded.ok, `could not create recovery fixture: ${stranded.status} ${await stranded.text()}`);

    const retry = await api(`/api/block/${block.blockId}/end`, cookie, {
      method: 'POST',
      body: JSON.stringify({ responses: [{ itemId, chosen: 'B', marked: false }] }),
    });
    assert.equal(retry.res.status, 200, retry.text.slice(0, 240));
    assert.equal(retry.body.session.phase, 'break');

    const stored = await service(
      `responses?block_id=eq.${block.blockId}&item_id=eq.${itemId}&select=chosen,marked`
    );
    assert.deepEqual(await stored.json(), [{ chosen: 'A', marked: true }]);
  } finally {
    await clearExamFixture(userId);
  }
});

test('a day-truncated non-final block ends the day without completing later blocks', { skip }, async () => {
  const fixture = await freshExamBlock('firstpass-exam-day-cap-test@mailinator.com');
  const { cookie, userId, tutorial, block } = fixture;
  const now = Date.now();

  try {
    const dayDeadline = new Date(now - 1000).toISOString();
    const adjusted = await service(`exam_sessions?id=eq.${tutorial.sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        started_at: new Date(now - 60 * 60 * 1000).toISOString(),
        phase_started_at: new Date(now - 10 * 60 * 1000).toISOString(),
        phase_deadline_at: dayDeadline,
        day_deadline_at: dayDeadline,
      }),
    });
    assert.ok(adjusted.ok, `could not create day-cap fixture: ${adjusted.status} ${await adjusted.text()}`);

    const ended = await api(`/api/block/${block.blockId}/end`, cookie, {
      method: 'POST', body: JSON.stringify({ responses: [] }),
    });
    assert.equal(ended.res.status, 200, ended.text.slice(0, 240));
    assert.equal(ended.body.session.phase, 'completed');
    assert.equal(ended.body.session.block.index, 1);
    assert.equal(ended.body.session.block.completed, 0,
      'the day cap incorrectly credited the truncated or unattempted blocks');
  } finally {
    await clearExamFixture(userId);
  }
});

test('stale reconciliation and stale Exam block creation cannot damage the next block', { skip }, async () => {
  const fixture = await freshExamBlock('firstpass-exam-reconcile-race-test@mailinator.com');
  const { cookie, userId, tutorial, block } = fixture;

  try {
    const ended = await api(`/api/block/${block.blockId}/end`, cookie, {
      method: 'POST', body: JSON.stringify({ responses: [] }),
    });
    assert.equal(ended.res.status, 200, ended.text.slice(0, 240));
    const staleBreak = ended.body.session;
    assert.equal(staleBreak.phase, 'break');

    const staleInsert = await service('blocks', {
      method: 'POST',
      body: JSON.stringify({
        user_id: userId,
        size: 20,
        seconds: 1800,
        item_ids: block.items.map((item) => item.id),
        mode: 'exam',
        exam_session_id: tutorial.sessionId,
        block_index: 2,
        deadline_at: staleBreak.timing.phaseDeadlineAt,
      }),
    });
    assert.equal(staleInsert.ok, false, 'database accepted an Exam block during break');
    assert.equal((await staleInsert.json()).code, 'P0001');

    const advanced = await api(`/api/exam-session/${tutorial.sessionId}/transition`, cookie, {
      method: 'POST',
      body: JSON.stringify({ action: 'end-break', expectedVersion: staleBreak.version }),
    });
    assert.equal(advanced.res.status, 200, advanced.text.slice(0, 240));
    const next = await api('/api/block', cookie, {
      method: 'POST',
      body: JSON.stringify({ mode: 'exam', sessionId: tutorial.sessionId }),
    });
    assert.equal(next.res.status, 200, next.text.slice(0, 240));
    assert.equal(next.body.session.block.index, 2);

    const staleReconcile = await service('rpc/reconcile_exam_blocks_if_current', {
      method: 'POST',
      body: JSON.stringify({
        p_session_id: tutorial.sessionId,
        p_user_id: userId,
        p_expected_version: staleBreak.version,
      }),
    });
    assert.equal(staleReconcile.status, 200);
    assert.equal(await staleReconcile.json(), false, 'stale session version reconciled blocks');

    const blockRow = await service(`blocks?id=eq.${next.body.blockId}&select=status`);
    assert.deepEqual(await blockRow.json(), [{ status: 'active' }]);
  } finally {
    await clearExamFixture(userId);
  }
});

test('concurrent Study and Exam starts cannot both become active', { skip }, async () => {
  const email = 'firstpass-mode-race-test@mailinator.com';
  const cookie = await sessionFor(email);
  const userId = await userIdFor(email);
  await clearExamFixture(userId);

  try {
    const [exam, study] = await Promise.all([
      api('/api/exam-session', cookie, { method: 'POST' }),
      api('/api/block', cookie, { method: 'POST', body: JSON.stringify({ size: 10 }) }),
    ]);
    const statuses = [exam.res.status, study.res.status];
    assert.equal(statuses.filter((status) => status === 200 || status === 201).length, 1,
      `expected one successful start, got ${statuses.join('/')}`);
    assert.equal(statuses.filter((status) => status === 409).length, 1,
      `expected one conflict, got ${statuses.join('/')}`);

    const [sessionsRes, blocksRes] = await Promise.all([
      service(`exam_sessions?user_id=eq.${userId}&status=in.(tutorial,block,break)&select=id`),
      service(`blocks?user_id=eq.${userId}&status=eq.active&select=id,mode`),
    ]);
    assert.equal(sessionsRes.status, 200);
    assert.equal(blocksRes.status, 200);
    const sessions = await sessionsRes.json();
    const blocks = await blocksRes.json();
    assert.equal(sessions.length + blocks.length, 1,
      `cross-mode race left ${sessions.length} active sessions and ${blocks.length} active blocks`);
  } finally {
    await clearExamFixture(userId);
  }
});
