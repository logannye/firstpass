// How a student takes a block is written by one function,
// save_block_activity, into two tables of its own. These tests hold what that
// function accepts, whose block it will write to, and that it never waits for
// (or holds up) the saving of an answer.
//
// Runs only against a disposable local PostgreSQL database, as
// test/database/exam-deadline.test.mjs does: no Supabase key, account, mail or
// production data is used.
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
  assert.equal(url.pathname, '/firstpass_activity_test', 'only the named disposable test database is allowed');
}

function sql(input) {
  const result = spawnSync(psql, [database, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout.trim();
}
const lines = (input) => sql(input).split('\n');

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

const owner = '00000000-0000-4000-8000-000000000011';
const other = '00000000-0000-4000-8000-000000000012';
const block = '00000000-0000-4000-8000-000000000013';
const IDS = Array.from({ length: 10 }, (_, i) => `q${i + 1}`);

// One active ten-question study block of `owner`, 900 seconds on its clock.
const fixture = `
  insert into auth.users(id) values ('${owner}'), ('${other}');
  insert into systems values ('system', 'System');
  insert into competencies values ('task', 'Task');
  insert into items (id, system, competency, stem, options, answer)
    values ${IDS.map((id) => `('${id}', 'system', 'task', 'Stem', '[]', 'A')`).join(', ')};
  insert into blocks (id, user_id, size, seconds, item_ids)
    values ('${block}', '${owner}', 10, 900, '{${IDS.join(',')}}');
`;
// The activity tables are emptied by name: they have no foreign key to
// `blocks`, so a test that finds rows left behind must not pass them on to
// the tests after it.
const cleanup = `delete from auth.users where id in ('${owner}', '${other}');
  delete from block_item_activity; delete from block_activity;
  delete from items; delete from systems; delete from competencies;`;

const rec = (over = {}) => ({
  itemId: 'q1', rev: 1, visits: [[0, 30]], answers: [[12, 'B']], marks: [],
  struck: 0, highlights: 0, note: false, labs: 0, calc: 0, ...over,
});
const save = (items, ended = null, user = owner) => `select public.save_block_activity(
  '${block}', '${user}', '${JSON.stringify(items)}'::jsonb,
  ${ended === null ? 'null' : `'${JSON.stringify(ended)}'::jsonb`});`;
const stored = (item = 'q1') => `select coalesce((select jsonb_build_object(
    'seconds', seconds_open, 'rev', rev, 'visits', visits, 'answers', answers, 'marks', marks,
    'struck', struck, 'highlights', highlights, 'note', has_note, 'labs', lab_opens, 'calc', calc_opens)
  from block_item_activity where block_id = '${block}' and item_id = '${item}'), 'null'::jsonb);`;
const count = `select count(*) from block_item_activity;`;
const ending = `select coalesce((select jsonb_build_array(ended_by, seconds_used)
  from block_activity where block_id = '${block}'), 'null'::jsonb);`;

test("the owner's record is stored", { skip }, () => {
  const out = lines(`begin; ${fixture} ${save([rec()])} ${stored()} rollback;`);
  assert.equal(out[0], 't');
  assert.deepEqual(JSON.parse(out[1]), {
    seconds: 30, rev: 1, visits: [[0, 30]], answers: [[12, 'B']], marks: [],
    struck: 0, highlights: 0, note: false, labs: 0, calc: 0,
  });
});

test("another student's block is refused", { skip }, () => {
  const out = lines(`begin; ${fixture} ${save([rec()], null, other)} ${count} rollback;`);
  assert.deepEqual(out, ['f', '0']);
});

test('a question that is not in the block is skipped', { skip }, () => {
  const out = lines(`begin; ${fixture} ${save([rec({ itemId: 'zz' })])} ${count} rollback;`);
  assert.deepEqual(out, ['t', '0']);
});

test('time open never shrinks', { skip }, () => {
  const at = (seconds, rev, letter) => rec({ visits: [[0, seconds]], rev, answers: [[1, letter]] });
  const out = lines(`begin; ${fixture}
    ${save([at(30, 3, 'A')])} ${save([at(20, 9, 'B')])} ${stored()}
    ${save([at(30, 4, 'C')])} ${stored()}
    ${save([at(30, 2, 'D')])} ${stored()}
    ${save([at(31, 0, 'E')])} ${stored()} rollback;`);
  const row = (i) => { const r = JSON.parse(out[i]); return [r.seconds, r.rev, r.answers[0][1]]; };
  assert.deepEqual(row(2), [30, 3, 'A'], 'a shorter time replaced a longer one');
  assert.deepEqual(row(4), [30, 4, 'C'], 'the same time with a later change was not taken');
  assert.deepEqual(row(6), [30, 4, 'C'], 'the same time with an earlier change replaced a later one');
  assert.deepEqual(row(8), [31, 0, 'E'], 'a longer time was not taken');
});

test('values are bounded', { skip }, () => {
  const many = Array.from({ length: 41 }, () => [0, 1]);
  const out = lines(`begin; ${fixture}
    ${save([rec({ visits: [[0, 901]] })])} ${count}
    ${save([rec({ visits: many })])} ${count}
    ${save([rec({ struck: 27 })])} ${count}
    ${save([rec({ rev: 'x' })])} ${count}
    ${save([rec({ struck: 27 }), rec({ itemId: 'q2' })])} ${count} ${stored('q2')} rollback;`);
  assert.deepEqual(out.slice(0, 8), ['t', '0', 't', '0', 't', '0', 't', '0']);
  assert.deepEqual(out.slice(8, 10), ['t', '1']);
  assert.equal(JSON.parse(out[10]).seconds, 30, 'the valid question beside a refused one was not stored');
});

test('the grace after the end is 120 seconds', { skip }, () => {
  const ended = (ago) => `update blocks set status = 'ended',
    ended_at = clock_timestamp() - interval '${ago} seconds' where id = '${block}';`;
  const out = lines(`begin; ${fixture}
    ${ended(119)} ${save([rec()])}
    ${ended(121)} ${save([rec({ itemId: 'q2' })])}
    update blocks set status = 'abandoned', ended_at = clock_timestamp() where id = '${block}';
    ${save([rec({ itemId: 'q3' })])} ${count} rollback;`);
  assert.deepEqual(out, ['t', 'f', 'f', '1']);
});

test('how the block ended is stored and never goes backwards', { skip }, () => {
  const out = lines(`begin; ${fixture}
    ${save([], { endedBy: 'clock', secondsUsed: 901 })} ${ending}
    ${save([], { endedBy: 'other', secondsUsed: 5 })} ${ending}
    ${save([], { endedBy: 'student', secondsUsed: 512 })} ${ending}
    ${save([], { endedBy: 'clock', secondsUsed: 400 })} ${ending}
    ${save([], { endedBy: 'clock', secondsUsed: 512 })} ${ending} rollback;`);
  assert.deepEqual(out, [
    't', 'null', 't', 'null',
    't', '["student", 512]', 't', '["student", 512]', 't', '["clock", 512]',
  ]);
});

// A second session that does `first`, then sleeps for `seconds` with its
// transaction still open, then commits. `during` runs once it is asleep;
// `after` runs once it has committed, and is given what it printed.
// The fixture is committed for these tests, and removed after.
async function whileHeld(first, seconds, during, after = () => {}) {
  sql(fixture);
  const holder = spawn(psql, [database, '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    env: { ...process.env, PGAPPNAME: 'firstpass-activity-lock-test' }, stdio: ['pipe', 'pipe', 'pipe'],
  });
  let errors = '';
  let printed = '';
  holder.stderr.on('data', (bytes) => { errors += bytes; });
  holder.stdout.on('data', (bytes) => { printed += bytes; });
  const done = new Promise((resolve) => holder.once('exit', (code) => resolve(code)));
  holder.stdin.end(`begin; ${first} select pg_sleep(${seconds}); commit;`);
  try {
    const until = Date.now() + 5000;
    while (sql("select count(*) from pg_stat_activity where application_name = 'firstpass-activity-lock-test' and wait_event = 'PgSleep';") !== '1') {
      assert.ok(Date.now() < until, `the other session did not reach its wait: ${errors}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await during();
    assert.equal(await done, 0, errors);
    await after(printed.trim().split('\n'));
  } finally {
    holder.kill();
    await done;
    sql(cleanup);
  }
}
const timed = (input) => { const began = Date.now(); const out = lines(input); return { out, took: Date.now() - began }; };

// THE RULE THIS FILE EXISTS FOR: an answer never waits for a recording.
// save_active_block_response_atomic locks the block's row to save an answer.
// A foreign key from the activity tables to `blocks` would hold a lock on that
// same row from a recording's first insert until it commits, and the answer
// would wait behind it: measured 2026-11-15, 2.9 seconds behind a recording
// held open for 3. So the tables have no such key, and this holds it.
test('an answer is saved while a recording is still in flight', { skip }, async () => {
  await whileHeld(save([rec()]), 3, async () => {
    const { out, took } = timed(`select public.save_active_block_response_atomic(
      '${block}', '${owner}', 'q1', 'B', false, true, false);
      select chosen from responses where block_id = '${block}' and item_id = 'q1';`);
    assert.deepEqual(out, ['t', 'B']);
    assert.ok(took < 2000, `the answer waited ${took} ms behind a recording`);
  }, (printed) => assert.equal(printed[0], 't', 'the recording wrote nothing, so the answer had nothing to wait behind'));
});

// And the other way round. Not the design's rule, but there is no reason for
// a recording to queue behind answers either.
test('it does not wait for a locked block', { skip }, async () => {
  await whileHeld(`select id from blocks where id = '${block}' for update;`, 3, async () => {
    const { out, took } = timed(`${save([rec()])} ${count}`);
    assert.deepEqual(out, ['t', '1']);
    assert.ok(took < 2000, `the write waited ${took} ms behind a lock on the block`);
  });
});

// Without a foreign key, something else has to make sure a block's activity
// goes when the block does, including a record that was being written at
// that moment: the privacy page says an account's practice record is deleted
// with it. A trigger deletes the rows, and it waits for any recording still
// in flight for that block before it does.
test('a recording in flight when its block is deleted leaves nothing behind', { skip }, async () => {
  await whileHeld(save([rec()], { endedBy: 'student', secondsUsed: 30 }), 1.5, async () => {
    sql(`delete from blocks where id = '${block}';`);
  }, (printed) => {
    // Counted only after the recording has committed. Before that its rows
    // are invisible to every other session, and a count of nothing would
    // pass with no trigger and no lock at all.
    assert.equal(printed[0], 't', 'the recording wrote nothing, so there was nothing to leave behind');
    assert.deepEqual(lines(`select count(*) from block_item_activity; select count(*) from block_activity;`), ['0', '0']);
  });
});

// The same moment from the other side: the delete got there first and has
// not committed, so the block can still be read. A recording that wrote now
// would write rows for a block that is about to be gone.
test('a recording that arrives while its block is being deleted writes nothing', { skip }, async () => {
  await whileHeld(`delete from blocks where id = '${block}';`, 1.5, async () => {
    assert.deepEqual(lines(save([rec()], { endedBy: 'student', secondsUsed: 30 })), ['f']);
  }, () => {
    assert.deepEqual(lines(`select count(*) from blocks; select count(*) from block_item_activity; select count(*) from block_activity;`), ['0', '0', '0']);
  });
});

test('no browser role can read or write it', { skip }, () => {
  const can = (role, table, what) => `select has_table_privilege('${role}', 'public.${table}', '${what}');`;
  const out = lines(`begin; ${fixture} ${save([rec()], { endedBy: 'student', secondsUsed: 30 })}
    select count(*) from block_item_activity; select count(*) from block_activity;
    select bool_and(relrowsecurity) from pg_class where oid in ('public.block_item_activity'::regclass, 'public.block_activity'::regclass);
    ${['anon', 'authenticated'].flatMap((role) => ['block_item_activity', 'block_activity'].flatMap((table) =>
      ['select', 'insert', 'update', 'delete'].map((what) => can(role, table, what)))).join('\n')}
    select has_function_privilege('anon', 'public.save_block_activity(uuid,uuid,jsonb,jsonb)', 'execute');
    select has_function_privilege('authenticated', 'public.save_block_activity(uuid,uuid,jsonb,jsonb)', 'execute');
    select has_function_privilege('service_role', 'public.save_block_activity(uuid,uuid,jsonb,jsonb)', 'execute');
    grant usage on schema public to authenticated;
    grant select on block_item_activity, block_activity to authenticated;
    set local role authenticated;
    select count(*) from block_item_activity; select count(*) from block_activity;
    reset role; rollback;`);
  assert.equal(out[0], 't');
  assert.deepEqual(out.slice(1, 3), ['1', '1'], 'the fixture wrote nothing, so the checks below prove nothing');
  assert.equal(out[3], 't', 'row level security is off on one of the tables');
  assert.deepEqual(out.slice(4, 20), Array(16).fill('f'), 'a browser role holds a privilege on a table');
  assert.deepEqual(out.slice(20, 23), ['f', 'f', 't']);
  assert.deepEqual(out.slice(23, 25), ['0', '0'], 'with select granted, row level security still has to hide every row');
});

// The way an account is really deleted: the row in auth.users goes, and
// everything else follows from it.
test('deleting the account deletes its activity', { skip }, () => {
  const out = lines(`begin; ${fixture} ${save([rec()], { endedBy: 'student', secondsUsed: 30 })}
    select count(*) from block_item_activity; select count(*) from block_activity;
    delete from auth.users where id = '${owner}';
    select count(*) from blocks;
    select count(*) from block_item_activity; select count(*) from block_activity; rollback;`);
  assert.deepEqual(out, ['t', '1', '1', '0', '0', '0']);
});

test('deleting the block deletes its activity', { skip }, () => {
  const out = lines(`begin; ${fixture} ${save([rec()], { endedBy: 'student', secondsUsed: 30 })}
    select count(*) from block_item_activity; select count(*) from block_activity;
    delete from blocks where id = '${block}';
    select count(*) from block_item_activity; select count(*) from block_activity; rollback;`);
  assert.deepEqual(out, ['t', '1', '1', '0', '0']);
});
