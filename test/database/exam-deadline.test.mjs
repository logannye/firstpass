// Runs only against a disposable local PostgreSQL database. CI provisions a
// fresh service; no Supabase key, account, mail or production data is used.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

const database = process.env.FIRSTPASS_TEST_DATABASE_URL;
const skip = !database && 'FIRSTPASS_TEST_DATABASE_URL not set';
const psql = process.env.FIRSTPASS_TEST_PSQL || 'psql';
if (database) {
  const url = new URL(database);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'only a local database is allowed');
  assert.ok(['/firstpass_test', '/firstpass_explanations_test'].includes(url.pathname), 'only a named disposable test database is allowed');
}

function sql(input) {
  const result = spawnSync(psql, [database, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout.trim();
}

before(() => {
  if (!database) return;
  sql(`
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
    create schema auth;
    create table auth.users (id uuid primary key, email text, created_at timestamptz not null default clock_timestamp());
    create function auth.uid() returns uuid language sql stable as 'select null::uuid';
  `);
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
    sql(readFileSync(new URL(file, migrations), 'utf8'));
  }
});

const owner = '00000000-0000-4000-8000-000000000001';
const session = '00000000-0000-4000-8000-000000000002';
const block = '00000000-0000-4000-8000-000000000003';
const fixture = `
  insert into auth.users(id) values ('${owner}');
  insert into systems values ('system', 'System');
  insert into competencies values ('task', 'Task');
  insert into items (id, system, competency, stem, options, answer)
    values ('q1', 'system', 'task', 'Stem', '[]', 'A'), ('q2', 'system', 'task', 'Stem', '[]', 'B');
  insert into exam_sessions (
    id, user_id, status, current_block_index, started_at, day_deadline_at, phase_started_at, phase_deadline_at
  ) values (
    '${session}', '${owner}', 'block', 1,
    clock_timestamp() - interval '30 minutes', clock_timestamp() + interval '6 hours',
    clock_timestamp() - interval '10 minutes', clock_timestamp() + interval '20 minutes'
  );
  insert into blocks (id, user_id, size, seconds, item_ids, mode, exam_session_id, block_index, deadline_at)
    values ('${block}', '${owner}', 20, 1800, '{q1,q2}', 'exam', '${session}', 1, clock_timestamp() + interval '20 minutes');
  insert into responses (block_id, item_id, chosen) values ('${block}', 'q1', 'A');
`;
const call = (time = 'clock_timestamp()', version = '0', user = owner) => `
  select public.finalize_block_snapshot_atomic('${block}', '${user}',
    '[{"item_id":"q1","chosen":"B","marked":true},{"item_id":"q2","chosen":"B","marked":true}]',
    ${version}, ${time});
`;
const saved = `select jsonb_agg(jsonb_build_object('id', item_id, 'chosen', chosen, 'marked', marked) order by item_id)
  from responses where block_id = '${block}';`;
const onlyOriginal = [{ id: 'q1', chosen: 'A', marked: false }];

test('approved explanations remain private under the existing item RLS and reject malformed stored approval', { skip }, () => {
  const approval = JSON.stringify({ status: 'approved', questionHash: 'a'.repeat(64), text: 'Fixture explanation', reviewedBy: 'Fixture reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'test-only' });
  const result = sql(`begin; ${fixture}
    update items set explanation='${approval}' where id='q1';
    grant usage on schema public to authenticated;grant select on items to authenticated;
    set local role authenticated;select count(*) from items;reset role;
    select explanation->>'text' from items where id='q1';
    do $$ begin
      begin update items set explanation='{"status":null,"questionHash":"${'a'.repeat(64)}","text":"Fixture","reviewedBy":"Test","reviewedAt":"2026-11-14","source":"test"}' where id='q1';
        raise exception 'malformed approval accepted';exception when check_violation then null;end;
      begin update items set explanation='{"text":"Unapproved fixture"}' where id='q1';
        raise exception 'unaudited text accepted';exception when check_violation then null;end;
    end $$;
    update items set explanation=null where id='q1';rollback;`).split('\n');
  assert.deepEqual(result, ['0', 'Fixture explanation']);
});

for (const clock of ['phase', 'day']) {
  test(`${clock} deadline seals previously saved answers despite a backdated final snapshot`, { skip }, () => {
    const change = clock === 'phase'
      ? `update exam_sessions set phase_deadline_at = clock_timestamp() - interval '1 second' where id = '${session}';`
      : `update exam_sessions set day_deadline_at = clock_timestamp() - interval '1 second',
          phase_deadline_at = clock_timestamp() - interval '1 second' where id = '${session}';`;
    const lines = sql(`begin; ${fixture} ${change} ${call("clock_timestamp() - interval '1 minute'")} ${saved}
      select jsonb_build_object('status', status, 'done', completed_block_count) from exam_sessions where id = '${session}';
      select ended_at = (select least(phase_deadline_at, day_deadline_at) from exam_sessions where id = '${session}')
        from blocks where id = '${block}'; rollback;`).split('\n');
    assert.deepEqual(JSON.parse(lines[1]), onlyOriginal);
    const phase = JSON.parse(lines[2]);
    assert.equal(phase.status, clock === 'day' ? 'completed' : 'break');
    assert.equal(phase.done, clock === 'day' ? 0 : 1, 'a day-truncated block is not a completed block');
    if (clock === 'day') assert.equal(lines[3], 't');
  });
}

test('a timely final snapshot is accepted once and its retry cannot rewrite it', { skip }, () => {
  const lines = sql(`begin; ${fixture} ${call()} ${saved} ${call()} ${saved} rollback;`).split('\n');
  assert.equal(JSON.parse(lines[0]).finalized, true);
  assert.deepEqual(JSON.parse(lines[1]), [
    { id: 'q1', chosen: 'B', marked: true }, { id: 'q2', chosen: 'B', marked: true },
  ]);
  assert.equal(JSON.parse(lines[2]).finalized, false);
  assert.deepEqual(JSON.parse(lines[3]), JSON.parse(lines[1]));
});

test('a stale version or another owner cannot finalize or change responses', { skip }, () => {
  const lines = sql(`begin; ${fixture} ${call('clock_timestamp()', '99')}
    ${call('clock_timestamp()', '0', '00000000-0000-4000-8000-000000000004')} ${saved} rollback;`).split('\n');
  assert.equal(JSON.parse(lines[0]).finalized, false);
  assert.equal(JSON.parse(lines[1]).finalized, false);
  assert.deepEqual(JSON.parse(lines[2]), onlyOriginal);
});

test('legacy ended-block recovery keeps its answer snapshot and day-truncation accounting', { skip }, () => {
  const lines = sql(`begin; ${fixture}
    update exam_sessions set day_deadline_at = clock_timestamp() - interval '1 second',
      phase_deadline_at = clock_timestamp() - interval '1 second' where id = '${session}';
    update blocks set status = 'ended', ended_at = (select day_deadline_at from exam_sessions where id = '${session}') where id = '${block}';
    ${call()} ${saved} rollback;`).split('\n');
  const result = JSON.parse(lines[0]);
  assert.equal(result.recovered, true);
  assert.equal(result.session.status, 'completed');
  assert.equal(result.session.completed_block_count, 0);
  assert.deepEqual(JSON.parse(lines[1]), onlyOriginal);
});

test('a full final block ending exactly at the day boundary still counts as completed', { skip }, () => {
  const lines = sql(`begin; ${fixture}
    update exam_sessions set block_count = 1,
      day_deadline_at = '2026-01-01T01:00:00Z', phase_deadline_at = '2026-01-01T01:00:00Z',
      phase_started_at = '2026-01-01T00:30:00Z', started_at = '2026-01-01T00:00:00Z' where id = '${session}';
    ${call()} ${saved} rollback;`).split('\n');
  const result = JSON.parse(lines[0]);
  assert.equal(result.session.status, 'completed');
  assert.equal(result.session.completed_block_count, 1);
  assert.deepEqual(JSON.parse(lines[1]), onlyOriginal);
});

test('Study Mode still accepts its final snapshot and late exam helper access is revoked', { skip }, () => {
  const lines = sql(`begin; ${fixture}
    delete from exam_sessions where id = '${session}';
    insert into blocks (id, user_id, size, seconds, item_ids, started_at)
      values ('${block}', '${owner}', 10, 900, '{q1,q2}', clock_timestamp() - interval '1 day');
    ${call()} ${saved}
    select has_function_privilege('anon', 'public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)', 'execute');
    select has_function_privilege('authenticated', 'public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)', 'execute');
    select has_function_privilege('service_role', 'public.finalize_block_snapshot_atomic_0200(uuid, uuid, jsonb, bigint, timestamptz)', 'execute');
    rollback;`).split('\n');
  assert.equal(JSON.parse(lines[0]).finalized, true);
  assert.equal(JSON.parse(lines[1]).length, 2);
  assert.deepEqual(lines.slice(2), ['f', 'f', 'f']);
});

test('the deadline is checked after waiting for the session lock, not when the request began', { skip }, async () => {
  sql(fixture);
  const holder = spawn(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    env: { ...process.env, PGAPPNAME: 'firstpass-deadline-lock-test' }, stdio: ['pipe', 'pipe', 'pipe'],
  });
  let errors = '';
  holder.stderr.on('data', (bytes) => { errors += bytes; });
  const ended = new Promise((resolve) => holder.once('exit', (code) => resolve(code)));
  holder.stdin.end(`begin; select id from exam_sessions where id = '${session}' for update;
    update exam_sessions set phase_deadline_at = clock_timestamp() + interval '0.6 seconds' where id = '${session}';
    select pg_sleep(1.4); commit;`);
  try {
    const until = Date.now() + 5000;
    while (sql("select count(*) from pg_stat_activity where application_name = 'firstpass-deadline-lock-test' and wait_event = 'PgSleep';") !== '1') {
      assert.ok(Date.now() < until, 'lock holder did not reach its wait');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const result = JSON.parse(sql(call("clock_timestamp() - interval '1 minute'")));
    assert.equal(await ended, 0, errors);
    assert.equal(result.finalized, true);
    assert.deepEqual(JSON.parse(sql(saved)), onlyOriginal);
  } finally {
    holder.kill();
    await ended;
    sql(`delete from auth.users where id = '${owner}'; delete from items; delete from systems; delete from competencies;`);
  }
});

const studyOptions = [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }];
const studyApproval = { status: 'approved', questionHash: 'a'.repeat(64), text: 'Reviewed reasoning',
  reviewedBy: 'Private reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'Private source' };
const feedbackFixture = `${fixture}
  delete from exam_sessions where id = '${session}';
  insert into blocks(id, user_id, size, seconds, item_ids, feedback_mode)
    values ('${block}', '${owner}', 10, 900, '{q1,q2}', 'item');
  update items set options='${JSON.stringify(studyOptions)}', explanation='${JSON.stringify(studyApproval)}' where id='q1';
`;
const check = (chosen, { user = owner, item = 'q1', revision } = {}) => {
  const feedback = { itemId: item, chosen, answer: 'A', correct: chosen === 'A',
    point: null, correctRationale: null, chosenRationale: null, explanation: studyApproval.text };
  const expected = revision || `(select jsonb_build_array(stem, options, answer, stem_blocks,
    option_headers, media, explanation) from items where id='${item}')`;
  return `select public.check_study_answer_atomic('${block}','${user}','${item}','${chosen}',
    ${expected},'${JSON.stringify(feedback)}'::jsonb);`;
};

test('only an owned opted-in active Study question can be checked against its approved revision', { skip }, () => {
  const lines = sql(`begin; ${fixture} ${check('A')}
    delete from exam_sessions where id='${session}';
    insert into blocks(id,user_id,size,seconds,item_ids) values('${block}','${owner}',10,900,'{q1}');
    ${check('A')}
    update blocks set feedback_mode='item' where id='${block}';
    ${check('A',{user:session})} ${check('A',{item:'q2'})}
    update items set options='${JSON.stringify(studyOptions)}', explanation='${JSON.stringify(studyApproval)}' where id='q1';
    ${check('Z')} ${check('A',{revision:"'[]'::jsonb"})}
    select count(*) from responses where study_check is not null;
    select has_function_privilege('authenticated', 'public.check_study_answer_atomic(uuid,uuid,text,text,jsonb,jsonb)', 'EXECUTE');
    select has_function_privilege('anon', 'public.create_item_feedback_block_atomic(uuid,integer,integer,text[])', 'EXECUTE');
    rollback;`).split('\n');
  assert.deepEqual(lines.slice(0,6).map(line=>JSON.parse(line).error),
    ['unavailable_in_block','unavailable_in_block','unknown_block','outside_block','invalid_choice','feedback_unavailable']);
  assert.deepEqual(lines.slice(6), ['0','f','f']);
});

test('a checked choice survives delayed saves, repeated commits and a competing final snapshot', { skip }, () => {
  const lines = sql(`begin; ${feedbackFixture}
    select save_active_block_response_atomic('${block}', '${owner}','q1','B',false,true,true);
    ${check('A')}
    select save_active_block_response_atomic('${block}', '${owner}','q1','B',true,true,true);
    update items set explanation=null where id='q1';
    ${check('B')}
    ${call()} ${saved} ${check('B')}
    select study_check::text from responses where block_id='${block}' and item_id='q1';
    rollback;`).split('\n');
  assert.equal(lines[0], 't');
  const first = JSON.parse(lines[1]);
  assert.equal(first.chosen, 'A');
  assert.equal(first.correct, true);
  assert.equal(lines[2], 't');
  assert.deepEqual(JSON.parse(lines[3]), first);
  assert.equal(JSON.parse(lines[4]).finalized, true);
  assert.deepEqual(JSON.parse(lines[5]), [{id:'q1',chosen:'A',marked:true},{id:'q2',chosen:'B',marked:true}]);
  assert.equal(JSON.parse(lines[6]).error, 'unavailable_in_block');
  assert.deepEqual(JSON.parse(lines[7]).question.options, studyOptions);
  assert.doesNotMatch(lines[7], /Private reviewer|Private source|questionHash/);
});

test('weekly free study creation records item feedback atomically and respects previous usage', { skip }, () => {
  const ids = `array(select 'q'||n from generate_series(1,10) n)`;
  const create = `select create_item_feedback_block_atomic('${owner}',10,900,${ids});`;
  const lines = sql(`begin; insert into auth.users(id) values ('${owner}');
    ${create}
    select feedback_mode from blocks where user_id='${owner}';
    update blocks set status='abandoned' where user_id='${owner}';
    insert into blocks(user_id,size,seconds,item_ids,status)
      select '${owner}',30,2700,${ids},'ended' from generate_series(1,3);
    ${create}
    select count(*) from blocks where user_id='${owner}' and status='active';
    rollback;`).split('\n');
  assert.equal(JSON.parse(lines[0]).allowed, true);
  assert.equal(lines[1], 'item');
  assert.equal(JSON.parse(lines[2]).allowed, false);
  assert.equal(lines[3], '0');
});

test('planning verdicts track editorial revisions, tags, validator versions and live status', { skip }, () => {
  const result = sql(`begin; ${fixture}
    update items set status='live';
    update items set explanation = jsonb_build_object('status','approved','questionHash',repeat('a',64),
      'text','Example','reviewedBy','Test','reviewedAt','2026-11-01T00:00:00Z','source','Test') where id='q1';
    create temporary table old_revision as select study_planning_revision from items where id='q1';
    select live_block_planning_roster(true,1);
    select record_study_planning_verdicts(1,jsonb_build_array(jsonb_build_object('id','q1','eligible',true,
      'revision',(select study_planning_revision from old_revision))));
    update items set disciplines=array['anatomy'] where id='q1';
    select live_block_planning_roster(true,1);
    select live_block_planning_roster(true,2);
    update items set stem='Edited' where id='q1';
    select record_study_planning_verdicts(1,jsonb_build_array(jsonb_build_object('id','q1','eligible',true,
      'revision',(select study_planning_revision from old_revision))));
    select live_block_planning_roster(true,1);
    update items set status='retired' where id='q1';
    select live_block_planning_roster(false,1);
    select has_function_privilege('authenticated', 'live_block_planning_roster(boolean,integer)', 'EXECUTE');
    rollback;`).split('\n');
  assert.equal(JSON.parse(result[0]).groups[0].needs_check, true);
  assert.equal(result[1], '1');
  const refreshed = JSON.parse(result[2]);
  assert.equal(refreshed.total, 1);
  assert.deepEqual(refreshed.groups[0].ids, ['q1']);
  assert.deepEqual(refreshed.groups[0].disciplines, ['anatomy']);
  assert.equal(refreshed.groups[0].needs_check, false);
  assert.equal(JSON.parse(result[3]).groups[0].needs_check, true);
  assert.equal(result[4], '0');
  assert.equal(JSON.parse(result[5]).groups[0].needs_check, true);
  assert.deepEqual(JSON.parse(result[6]).groups[0].ids, ['q2']);
  assert.equal(result[7], 'f');
});

test('Study notes and highlights belong to their block and survive grading and retries', { skip }, () => {
  const study = '00000000-0000-4000-8000-000000000004';
  const revision = 'a'.repeat(64);
  const highlights = [{ root: 'stem:0', start: 0, end: 4, quote: 'Stem' }];
  const patch = (itemId, fields) => ({ itemId, revision, ...fields });
  const save = (target, who, patches, final = null) =>
    `select save_study_reasoning_atomic('${target}', '${who}', '${JSON.stringify(patches)}'::jsonb,
      ${final ? `'${JSON.stringify(final)}'::jsonb` : 'null'});`;
  const grade = [{ item_id: 'q1', chosen: 'B', marked: true }, { item_id: 'q2', chosen: 'B', marked: false }];
  const read = `select study_reasoning from responses where block_id='${study}' and item_id='q1';`;
  const lines = sql(`begin; ${fixture}
    ${save(block, owner, [patch('q1', { note: 'exam is local' })])}
    update blocks set status='ended' where id='${block}';
    update exam_sessions set status='completed' where id='${session}';
    insert into blocks(id,user_id,size,seconds,item_ids,mode)
      values ('${study}','${owner}',10,900,'{q1,q2}','study');
    ${save(study, session, [patch('q1', { note: 'other owner' })])}
    ${save(study, owner, [patch('q1', { note: 'partial' }), patch('unserved', { note: 'bad item' })])}
    select count(*) from responses where block_id='${study}';
    ${save(study, owner, [patch('q1', { note: 'first draft' })])}
    ${save(study, owner, [patch('q1', { highlights })])}
    ${read}
    ${save(study, owner, [patch('q1', { note: 'final thought' }), patch('q2', { highlights: [] })], grade)}
    ${save(study, owner, [patch('q1', { note: '' })], grade)}
    ${read}
    select chosen || ':' || marked::text from responses where block_id='${study}' and item_id='q1';
    select has_function_privilege('authenticated','save_study_reasoning_atomic(uuid,uuid,jsonb,jsonb,timestamptz)','EXECUTE'),
           has_function_privilege('anon','save_study_reasoning_atomic(uuid,uuid,jsonb,jsonb,timestamptz)','EXECUTE');
    grant select on blocks, responses to authenticated;
    set local role authenticated;
    select count(*) from responses where block_id='${study}';
    reset role;
    delete from auth.users where id='${owner}';
    select count(*) from responses where block_id='${study}';
    rollback;`).split('\n');
  assert.deepEqual(lines.slice(0, 6), ['missing', 'missing', 'invalid_item', '0', 'saved', 'saved']);
  assert.deepEqual(JSON.parse(lines[6]), { note: 'first draft', revision, highlights });
  assert.deepEqual(lines.slice(7, 9), ['saved', 'ended']);
  assert.deepEqual(JSON.parse(lines[9]), { note: 'final thought', revision, highlights });
  assert.deepEqual(lines.slice(10), ['B:true', 'f|f', '0', '0']);
});

test('only the owner can bookmark a genuine miss of a completed Study block', { skip }, () => {
  const study = '00000000-0000-4000-8000-000000000004';
  const other = '00000000-0000-4000-8000-000000000005';
  const save = (target, who, q, finished = false, version = 0) =>
    `select save_missed_review_position('${target}', '${who}', ${q}, ${finished}, ${version}, '2026-11-13');`;
  const privilege = 'save_missed_review_position(uuid,uuid,integer,boolean,bigint,timestamptz,uuid,bigint)';
  const lines = sql(`begin; ${fixture}
    update blocks set status='ended' where id='${block}'; ${save(block, owner, 2)}
    delete from exam_sessions where id='${session}';
    insert into blocks(id,user_id,size,seconds,item_ids,started_at)
      values ('${study}','${owner}',10,900,'{q1,q2}','2026-11-20');
    ${save(study, owner, 2)}
    update blocks set status='ended' where id='${study}';
    ${save(study, other, 2)} ${save(study, owner, 11)}
    insert into responses(block_id,item_id,chosen,study_check)
      values('${study}','q1','B','{"feedback":{"answer":"B"}}');
    ${save(study, owner, 1)}
    ${save(study, owner, 2)} ${save(study, owner, 2)} ${save(study, owner, 2, true, 1)}
    select chosen || ':' || (study_check #>> '{feedback,answer}') from responses where block_id='${study}';
    select count(*) from responses where block_id='${study}';
    update blocks set started_at='2026-10-10' where id='${study}'; ${save(study, owner, 2)}
    select has_function_privilege('anon','${privilege}','EXECUTE'),has_function_privilege('authenticated','${privilege}','EXECUTE'),
           has_function_privilege('service_role','${privilege}','EXECUTE');
    grant select on blocks to authenticated; set local role authenticated;
    select count(*) from blocks where missed_review is not null; reset role;
    delete from auth.users where id='${owner}'; select count(*) from blocks where id='${study}';
    rollback;`).split('\n');
  const results = lines.slice(0, 8).map(line => JSON.parse(line));
  assert.deepEqual(results.slice(0, 5).map(r => r.status), ['missing', 'missing', 'missing', 'invalid', 'invalid']);
  assert.equal(results[5].state.question, 2, 'absent response is a miss');
  assert.equal(results[5].state.finished, false);
  assert.equal(results[5].state.version, 1);
  assert.ok(Number.isFinite(Date.parse(results[5].state.updatedAt)));
  assert.deepEqual(results[6], results[5], 'a retry does not change version or recency');
  assert.equal(results[7].state.finished, true);
  assert.equal(results[7].state.version, 2);
  assert.deepEqual(lines.slice(8, 10), ['B:B', '1'], 'grading and responses remain intact');
  assert.equal(JSON.parse(lines[10]).status, 'missing');
  assert.deepEqual(lines.slice(11), ['f|f|t', '0', '0']);
});

test('an in-flight earlier request cannot rewind a review, finish, or new pass', { skip }, () => {
  const study = '00000000-0000-4000-8000-000000000004';
  const writer = '00000000-0000-4000-8000-000000000006';
  const secondWriter = '00000000-0000-4000-8000-000000000007';
  const save = (q, finished, version, who, sequence) =>
    `select save_missed_review_position('${study}','${owner}',${q},${finished},${version},'2026-11-13','${who}',${sequence});`;
  const lines = sql(`begin; ${fixture}
    insert into blocks(id,user_id,size,seconds,item_ids,started_at,status)
      values ('${study}','${owner}',10,900,'{q1,q2}','2026-11-20','ended');
    ${save(2, false, 0, writer, 2)}
    ${save(1, false, 0, writer, 1)}
    ${save(2, false, 0, writer, 2)}
    ${save(2, true, 0, writer, 3)}
    ${save(1, false, 0, secondWriter, 1)}
    ${save(1, false, 2, secondWriter, 1)}
    ${save(2, true, 2, writer, 4)}
    ${save(2, false, 3, secondWriter, 3)}
    ${save(1, false, 3, secondWriter, 2)}
    select missed_review from blocks where id='${study}'; rollback;`).split('\n').map(line => JSON.parse(line));
  assert.deepEqual(lines.slice(0, 9).map(r => r.status),
    ['saved', 'conflict', 'saved', 'saved', 'conflict', 'saved', 'conflict', 'saved', 'conflict']);
  assert.deepEqual(lines[0].state, lines[1].state);
  assert.deepEqual(lines[0].state, lines[2].state);
  assert.equal(lines[3].state.finished, true);
  assert.deepEqual(lines[3].state, lines[4].state, 'stale tab cannot reset explicit finish');
  assert.deepEqual(lines[5].state, lines[6].state, 'late previous tab cannot finish the new pass');
  assert.equal(lines[9].question, 2);
  assert.equal(lines[9].finished, false);
  assert.equal(lines[9].version, 4);
});
