-- How a student takes a block: how long each question was open, each change
-- of answer and of the mark, how often each tool was used, and how the block
-- ended. Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
--
-- This is a record of its own. The answer a student gave is still the row in
-- `responses`, written by save_active_block_response_atomic and sealed by
-- finalize_block_snapshot_atomic; nothing here is read when a block is scored
-- and nothing here changes those tables or functions.
--
-- What is NOT here: what a note says, which words were highlighted, which
-- answers were struck out. Those stay in the browser. Only counts arrive, and
-- there is no column that could hold anything else (test/unit/legal.test.mjs
-- holds the column list to the privacy page).

-- ⚠️ NEITHER TABLE HAS A FOREIGN KEY TO `blocks`, and must not be given one.
-- A key would make every insert here hold a lock on the block's row until
-- its transaction ends, and save_active_block_response_atomic takes that row
-- `for update` to save an answer: the answer would wait for the recording.
-- Measured 2026-11-15 with the key in place: an answer waited 2.9 seconds
-- behind a recording held open for 3. What the key would have given, that a
-- block's activity goes with the block, the trigger below gives instead.
-- test/database/block-activity.test.mjs holds both.
--
-- One row for each question of a block. `visits` is [[at, seconds], ...],
-- `answers` is [[at, letter or null], ...], `marks` is [[at, true or false],
-- ...]; `at` is seconds of the block's own clock used so far. `seconds_open`
-- is the sum of the visits, kept beside them so that reports need not unpack
-- the list.
create table if not exists block_item_activity (
  block_id     uuid not null,
  item_id      text not null references items(id),
  rev          int not null check (rev between 0 and 1000000),
  seconds_open int not null check (seconds_open >= 0),
  visits       jsonb not null check (case when jsonb_typeof(visits) = 'array' then jsonb_array_length(visits) <= 40 else false end),
  answers      jsonb not null check (case when jsonb_typeof(answers) = 'array' then jsonb_array_length(answers) <= 40 else false end),
  marks        jsonb not null check (case when jsonb_typeof(marks) = 'array' then jsonb_array_length(marks) <= 40 else false end),
  struck       int not null check (struck between 0 and 26),
  highlights   int not null check (highlights between 0 and 200),
  has_note     boolean not null,
  lab_opens    int not null check (lab_opens between 0 and 999),
  calc_opens   int not null check (calc_opens between 0 and 999),
  updated_at   timestamptz not null default now(),
  primary key (block_id, item_id)
);

-- One row for a block: how it ended, and how much of its clock was used. The
-- server knows this for an exam block. For a study block it does not, because
-- that clock runs in the browser, so the browser says.
create table if not exists block_activity (
  block_id     uuid primary key,
  ended_by     text not null check (ended_by in ('clock', 'student')),
  seconds_used int not null check (seconds_used >= 0),
  updated_at   timestamptz not null default now()
);

-- A block's activity goes when the block goes (and so when the account goes:
-- auth.users -> blocks -> here). A trigger does it, not a foreign key.
--
-- A recording may be in flight at that moment: it has read the block, and its
-- rows are not committed yet, so a plain delete would not see them and they
-- would be left behind with no block. So save_block_activity holds a lock on
-- the block's id (an advisory lock: a name, not a row, and nothing that saves
-- an answer ever asks for it) from before it reads the block until it
-- commits, shared, so that recordings do not wait for each other. This takes
-- the same lock alone, which waits for them, and then deletes. A recording
-- that arrives later waits here for the delete and then finds no block.
-- (Under read committed, which is what every caller uses, the deletes below
-- see what those recordings committed.)
create or replace function public.delete_block_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(old.id::text, 1094931542));
  delete from public.block_item_activity where block_id = old.id;
  delete from public.block_activity where block_id = old.id;
  return null;
end;
$$;

revoke all on function public.delete_block_activity() from public, anon, authenticated;

drop trigger if exists blocks_delete_activity on blocks;
create trigger blocks_delete_activity
after delete on blocks
for each row execute function public.delete_block_activity();

-- No browser reads or writes these, by any query: no privilege, and row level
-- security with no policy behind it (as on `items`). They are reached only
-- through the server, which holds the service role.
alter table block_item_activity enable row level security;
alter table block_activity      enable row level security;
revoke all on public.block_item_activity, public.block_activity from public, anon, authenticated;
grant select, insert, update, delete on public.block_item_activity, public.block_activity to service_role;

-- The one way in. Returns false when the block is not this student's, was
-- abandoned, or ended more than 120 seconds ago (the last question's record
-- can arrive just after the clock; activity is not scored, so the cutoff that
-- seals answers does not apply to it).
--
-- ⚠️ IT TAKES NO ROW LOCK, on `blocks` or on `exam_sessions`, and must not be
-- given one. save_active_block_response_atomic locks the block's row to save
-- an answer. A recording that waited for that lock would be slow for no
-- reason; a recording that HELD it would make an answer wait for a recording,
-- which is the one thing this design may never do. The price is that a
-- record can land a moment after a block ends, and the 120 seconds already
-- allow that. test/database/block-activity.test.mjs holds it.
--
-- The one lock it does take is the advisory lock on the block's id, shared.
-- Only the deletion of that block ever waits for it (delete_block_activity,
-- above). It is taken BEFORE the block is read, and has to be: taken after,
-- a block deleted in between would get rows written for it.
--
-- What it stores is bounded here as well as in the route (lib/exam/
-- activity-core.ts): a question that is not in the block, more time than the
-- block has, or a value a column's check refuses is skipped, and the other
-- questions of the same call are still stored.
--
-- A record replaces the stored one only if its time open is longer, or the
-- same with at least as many changes (`rev`). So sending a record twice
-- changes nothing, a late copy of an old record cannot undo a newer one, and
-- time open only ever grows.
create or replace function public.save_block_activity(
  p_block_id uuid,
  p_user_id uuid,
  p_items jsonb,
  p_block jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  target public.blocks%rowtype;
  entry jsonb;
  open_seconds int;
  used_seconds int;
begin
  perform pg_advisory_xact_lock_shared(hashtextextended(p_block_id::text, 1094931542));

  select * into target
  from public.blocks
  where id = p_block_id and user_id = p_user_id;

  if not found then
    return false;
  end if;
  if target.status = 'ended' then
    if target.ended_at is null or clock_timestamp() > target.ended_at + interval '120 seconds' then
      return false;
    end if;
  elsif target.status <> 'active' then
    return false;
  end if;

  if jsonb_typeof(p_items) = 'array' then
    for entry in select value from jsonb_array_elements(p_items) loop
      begin
        if not coalesce((entry->>'itemId') = any(target.item_ids), false) then
          continue;
        end if;
        if coalesce(jsonb_typeof(entry->'visits'), '') <> 'array' then
          continue;
        end if;
        select coalesce(sum((visit->>1)::int), 0) into open_seconds
        from jsonb_array_elements(entry->'visits') as visit;
        if open_seconds > target.seconds then
          continue;
        end if;

        insert into public.block_item_activity (
          block_id, item_id, rev, seconds_open, visits, answers, marks,
          struck, highlights, has_note, lab_opens, calc_opens, updated_at
        ) values (
          p_block_id, entry->>'itemId', (entry->>'rev')::int, open_seconds,
          entry->'visits', entry->'answers', entry->'marks',
          (entry->>'struck')::int, (entry->>'highlights')::int, (entry->>'note')::boolean,
          (entry->>'labs')::int, (entry->>'calc')::int, clock_timestamp()
        )
        on conflict (block_id, item_id) do update set
          rev = excluded.rev,
          seconds_open = excluded.seconds_open,
          visits = excluded.visits,
          answers = excluded.answers,
          marks = excluded.marks,
          struck = excluded.struck,
          highlights = excluded.highlights,
          has_note = excluded.has_note,
          lab_opens = excluded.lab_opens,
          calc_opens = excluded.calc_opens,
          updated_at = excluded.updated_at
        where (excluded.seconds_open, excluded.rev)
           >= (block_item_activity.seconds_open, block_item_activity.rev);
      exception
        -- A value of the wrong type, or one a column refuses. Skip this
        -- question and keep the rest.
        when data_exception or integrity_constraint_violation then null;
      end;
    end loop;
  end if;

  if jsonb_typeof(p_block) = 'object' then
    begin
      used_seconds := (p_block->>'secondsUsed')::int;
      if used_seconds between 0 and target.seconds then
        insert into public.block_activity (block_id, ended_by, seconds_used, updated_at)
        values (p_block_id, p_block->>'endedBy', used_seconds, clock_timestamp())
        on conflict (block_id) do update set
          ended_by = excluded.ended_by,
          seconds_used = excluded.seconds_used,
          updated_at = excluded.updated_at
        where excluded.seconds_used >= block_activity.seconds_used;
      end if;
    exception
      when data_exception or integrity_constraint_violation then null;
    end;
  end if;

  return true;
end;
$$;

revoke all on function public.save_block_activity(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_block_activity(uuid, uuid, jsonb, jsonb)
  to service_role;
