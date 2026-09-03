-- Session normalization and block reconciliation were previously two REST
-- transactions. A stale no-op normalizer could therefore reconcile from an
-- old phase after another tab had already entered and created the next block.
-- Hold a shared session-row lock while verifying the version and reconciling
-- blocks so a later session transition cannot interleave with this update.

-- 0200 compares the stored phase deadline with the day deadline to decide
-- which clock expired. Stored phase deadlines are already day-clamped, so a
-- truly day-truncated block appears equal rather than later. Keep the 0200
-- implementation as the locked base and correct that edge in the same outer
-- transaction using the nominal block deadline.
alter function public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)
  rename to finalize_block_snapshot_atomic_0200;

create or replace function public.finalize_block_snapshot_atomic(
  p_block_id uuid,
  p_user_id uuid,
  p_responses jsonb,
  p_expected_session_version bigint,
  p_ended_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  before_block public.blocks%rowtype;
  before_session public.exam_sessions%rowtype;
  corrected_session public.exam_sessions%rowtype;
  result jsonb;
  effective_request_end timestamptz;
  nominal_block_deadline timestamptz;
begin
  select * into before_block
  from public.blocks
  where id = p_block_id and user_id = p_user_id;

  if found and before_block.mode = 'exam' then
    select * into before_session
    from public.exam_sessions
    where id = before_block.exam_session_id and user_id = p_user_id;
  end if;

  result := public.finalize_block_snapshot_atomic_0200(
    p_block_id,
    p_user_id,
    p_responses,
    p_expected_session_version,
    p_ended_at
  );

  if before_session.id is not null then
    effective_request_end := case
      when before_block.status = 'ended' then coalesce(before_block.ended_at, p_ended_at, clock_timestamp())
      else coalesce(p_ended_at, clock_timestamp())
    end;
    nominal_block_deadline :=
      before_session.phase_started_at + before_session.block_seconds * interval '1 second';

    if before_session.status = 'block'
       and before_session.version = p_expected_session_version
       and nominal_block_deadline > before_session.day_deadline_at
       and effective_request_end >= before_session.day_deadline_at
       and (
         coalesce((result ->> 'finalized')::boolean, false)
         or coalesce((result ->> 'recovered')::boolean, false)
       ) then
      -- The base call still owns both row locks here. Preserve the pre-block
      -- progress/break bank because the day, not the truncated block, won.
      update public.exam_sessions
      set status = 'completed',
          completed_block_count = before_session.completed_block_count,
          break_milliseconds_remaining = before_session.break_milliseconds_remaining,
          phase_started_at = before_session.day_deadline_at,
          phase_deadline_at = before_session.day_deadline_at,
          ended_at = before_session.day_deadline_at,
          updated_at = clock_timestamp()
      where id = before_session.id
        and version = before_session.version + 1
      returning * into corrected_session;

      if found then
        result := jsonb_set(result, '{session}', to_jsonb(corrected_session), true);
      end if;
    end if;
  end if;

  return result;
end;
$$;

revoke all on function public.finalize_block_snapshot_atomic_0200(uuid, uuid, jsonb, bigint, timestamptz)
  from public, anon, authenticated;
revoke all on function public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)
  from public, anon, authenticated;
grant execute on function public.finalize_block_snapshot_atomic_0200(uuid, uuid, jsonb, bigint, timestamptz)
  to service_role;
grant execute on function public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)
  to service_role;

create or replace function public.reconcile_exam_blocks_if_current(
  p_session_id uuid,
  p_user_id uuid,
  p_expected_version bigint
)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  target_session public.exam_sessions%rowtype;
  terminal_status text;
begin
  select * into target_session
  from public.exam_sessions
  where id = p_session_id and user_id = p_user_id
  for share;

  if not found
     or p_expected_version is null
     or target_session.version <> p_expected_version then
    return false;
  end if;

  terminal_status := case
    when target_session.status = 'abandoned' then 'abandoned'
    else 'ended'
  end;

  update public.blocks
  set status = terminal_status,
      ended_at = clock_timestamp()
  where exam_session_id = target_session.id
    and status = 'active'
    and (
      target_session.status <> 'block'
      or block_index is distinct from target_session.current_block_index
    );

  return true;
end;
$$;

revoke all on function public.reconcile_exam_blocks_if_current(uuid, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.reconcile_exam_blocks_if_current(uuid, uuid, bigint)
  to service_role;

-- Make every successful session CAS crash-atomic with its block cleanup. The
-- row UPDATE already owns the session lock; the AFTER trigger then takes only
-- block locks, preserving the same global order as the RPCs above.
create or replace function public.reconcile_exam_blocks_after_session_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  terminal_status text;
begin
  terminal_status := case
    when new.status = 'abandoned' then 'abandoned'
    else 'ended'
  end;

  update public.blocks
  set status = terminal_status,
      ended_at = clock_timestamp()
  where exam_session_id = new.id
    and status = 'active'
    and (
      new.status <> 'block'
      or block_index is distinct from new.current_block_index
    );

  return new;
end;
$$;

drop trigger if exists sessions_reconcile_exam_blocks on public.exam_sessions;
create trigger sessions_reconcile_exam_blocks
after insert or update of status, current_block_index, version on public.exam_sessions
for each row execute function public.reconcile_exam_blocks_after_session_change();

revoke all on function public.reconcile_exam_blocks_after_session_change()
  from public, anon, authenticated;

-- A route can plan from a current block phase and then pause before INSERT.
-- Re-check under a shared session lock in the INSERT transaction so expiry or
-- another phase transition cannot leave an active historical block behind.
create or replace function public.require_current_exam_session_for_active_block()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  target_session public.exam_sessions%rowtype;
begin
  if new.status <> 'active' or new.mode <> 'exam' then
    return new;
  end if;

  -- Active Exam block identity is immutable after insertion. This also avoids
  -- acquiring a session lock after PostgreSQL has already row-locked a block
  -- for UPDATE, preserving the global session-before-block lock order.
  if tg_op = 'UPDATE' then
    if old.status = 'active'
       and old.mode = 'exam'
       and new.user_id = old.user_id
       and new.exam_session_id = old.exam_session_id
       and new.block_index = old.block_index then
      return new;
    end if;
    raise exception 'active Exam block identity cannot be changed' using errcode = 'P0001';
  end if;

  select * into target_session
  from public.exam_sessions
  where id = new.exam_session_id and user_id = new.user_id
  for share;

  if not found
     or target_session.status <> 'block'
     or target_session.current_block_index <> new.block_index
     or clock_timestamp() >= least(target_session.phase_deadline_at, target_session.day_deadline_at) then
    raise exception 'Exam block is no longer current' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists blocks_require_current_exam_session on public.blocks;
create trigger blocks_require_current_exam_session
before insert or update of user_id, status, mode, exam_session_id, block_index on public.blocks
for each row execute function public.require_current_exam_session_for_active_block();

revoke all on function public.require_current_exam_session_for_active_block()
  from public, anon, authenticated;
