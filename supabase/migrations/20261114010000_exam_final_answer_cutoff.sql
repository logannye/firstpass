-- Enforce the final-answer cutoff under the same locks as finalization.
-- Replaces the 0200 implementation plus the 0300 day-truncation wrapper. The
-- wrapper's nominal-deadline correction is now made from locked rows here.
-- Existing Study finalization and ended-block recovery remain idempotent.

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
  target_block public.blocks%rowtype;
  target_session public.exam_sessions%rowtype;
  response_row record;
  action_at timestamptz;
  block_end_at timestamptz;
  next_break_milliseconds bigint;
  unused_block_milliseconds bigint := 0;
  was_active boolean;
  observed_mode text;
  observed_session_id uuid;
  observed_block_index int;
begin
  select * into target_block
  from public.blocks
  where id = p_block_id and user_id = p_user_id;

  if not found then
    return jsonb_build_object('finalized', false, 'recovered', false, 'session', null);
  end if;
  observed_mode := target_block.mode;
  observed_session_id := target_block.exam_session_id;
  observed_block_index := target_block.block_index;

  if observed_mode = 'exam' then
    select * into target_session
    from public.exam_sessions
    where id = observed_session_id and user_id = p_user_id
    for update;

    if not found
       or p_expected_session_version is null
       or target_session.version <> p_expected_session_version
       or target_session.status <> 'block'
       or target_session.current_block_index <> observed_block_index then
      return jsonb_build_object(
        'finalized', false,
        'recovered', false,
        'session', case when found then to_jsonb(target_session) else null end
      );
    end if;
  end if;

  select * into target_block
  from public.blocks
  where id = p_block_id and user_id = p_user_id
  for update;
  if not found then
    return jsonb_build_object(
      'finalized', false,
      'recovered', false,
      'session', case when observed_mode = 'exam' then to_jsonb(target_session) else null end
    );
  end if;
  if target_block.mode <> observed_mode
     or target_block.exam_session_id is distinct from observed_session_id
     or target_block.block_index is distinct from observed_block_index then
    return jsonb_build_object(
      'finalized', false,
      'recovered', false,
      'session', case when observed_mode = 'exam' then to_jsonb(target_session) else null end
    );
  end if;
  if target_block.mode = 'exam' and (
    target_block.exam_session_id <> target_session.id
    or target_block.block_index <> target_session.current_block_index
  ) then
    return jsonb_build_object(
      'finalized', false,
      'recovered', false,
      'session', to_jsonb(target_session)
    );
  end if;

  -- Read the database clock only after both row locks are held. A request
  -- that began before expiry may wait for a lock until after it. The caller's
  -- p_ended_at remains in the signature for compatibility, but cannot backdate
  -- either the response cutoff or the recorded end.
  action_at := clock_timestamp();
  was_active := target_block.status = 'active';
  if not was_active and not (
    target_block.mode = 'exam' and target_block.status = 'ended'
  ) then
    return jsonb_build_object(
      'finalized', false,
      'recovered', false,
      'session', case when target_block.mode = 'exam' then to_jsonb(target_session) else null end
    );
  end if;

  if target_block.mode = 'exam' then
    -- Normally the block and session are finalized together below.  Accepting
    -- an already-ended current Exam block is a one-way repair for rows left by
    -- the pre-RPC route: its sealed response snapshot remains immutable while
    -- the session catches up from the block's original ended_at instant.
    if was_active then
      block_end_at := case
        when action_at < least(target_session.phase_deadline_at, target_session.day_deadline_at)
          then action_at
        else least(target_session.phase_deadline_at, target_session.day_deadline_at)
      end;
    else
      block_end_at := case
        when coalesce(target_block.ended_at, action_at) <
             least(target_session.phase_deadline_at, target_session.day_deadline_at)
          then coalesce(target_block.ended_at, action_at)
        else least(target_session.phase_deadline_at, target_session.day_deadline_at)
      end;
    end if;

    if block_end_at < target_session.phase_started_at then
      return jsonb_build_object(
        'finalized', false,
        'recovered', false,
        'session', to_jsonb(target_session)
      );
    end if;

    if block_end_at < least(target_session.phase_deadline_at, target_session.day_deadline_at) then
      unused_block_milliseconds := greatest(
        0,
        round(extract(epoch from (target_session.phase_deadline_at - block_end_at)) * 1000)::bigint
      );
    end if;
    next_break_milliseconds :=
      target_session.break_milliseconds_remaining + unused_block_milliseconds;
  elsif not was_active then
    return jsonb_build_object('finalized', false, 'recovered', false, 'session', null);
  end if;

  -- Once the block or day clock has expired, only responses already saved
  -- count. There is no late-snapshot grace period. Still close the block and
  -- advance its session so an expired browser can recover normally.
  if was_active and (
    target_block.mode = 'study'
    or action_at < least(target_session.phase_deadline_at, target_session.day_deadline_at)
  ) then
    for response_row in
      select *
      from jsonb_to_recordset(coalesce(p_responses, '[]'::jsonb))
        as response(item_id text, chosen text, marked boolean)
    loop
      if not (response_row.item_id = any(target_block.item_ids)) then
        raise exception 'item not in block' using errcode = 'P0001';
      end if;
      if response_row.chosen is not null and response_row.chosen !~ '^[A-Z]$' then
        raise exception 'bad option label' using errcode = 'P0001';
      end if;

      insert into public.responses (block_id, item_id, chosen, marked, updated_at)
      values (
        target_block.id,
        response_row.item_id,
        response_row.chosen::char(1),
        coalesce(response_row.marked, false),
        action_at
      )
      on conflict (block_id, item_id) do update set
        chosen = excluded.chosen,
        marked = excluded.marked,
        updated_at = excluded.updated_at;
    end loop;
  end if;

  if target_block.mode = 'exam' then
    -- Mirror exactly one block boundary from session-core. A request before
    -- the deadline credits unused block time; an expired request advances at
    -- the authoritative phase/day boundary. normalizeExamSession may then
    -- advance additional elapsed phases after this transaction commits.
    if block_end_at >= target_session.day_deadline_at
       and target_session.phase_started_at + target_session.block_seconds * interval '1 second'
           > target_session.day_deadline_at then
      update public.exam_sessions
      set status = 'completed',
          phase_started_at = target_session.day_deadline_at,
          phase_deadline_at = target_session.day_deadline_at,
          ended_at = target_session.day_deadline_at,
          version = version + 1,
          updated_at = clock_timestamp()
      where id = target_session.id
      returning * into target_session;
    elsif target_session.current_block_index >= target_session.block_count then
      update public.exam_sessions
      set status = 'completed',
          completed_block_count = target_session.current_block_index,
          break_milliseconds_remaining = next_break_milliseconds,
          phase_started_at = block_end_at,
          phase_deadline_at = block_end_at,
          ended_at = block_end_at,
          version = version + 1,
          updated_at = clock_timestamp()
      where id = target_session.id
      returning * into target_session;
    else
      update public.exam_sessions
      set status = 'break',
          completed_block_count = target_session.current_block_index,
          break_milliseconds_remaining = next_break_milliseconds,
          phase_started_at = block_end_at,
          phase_deadline_at = least(
            block_end_at + (next_break_milliseconds::double precision / 1000.0) * interval '1 second',
            target_session.day_deadline_at
          ),
          ended_at = null,
          version = version + 1,
          updated_at = clock_timestamp()
      where id = target_session.id
      returning * into target_session;
    end if;
  end if;

  if was_active then
    update public.blocks
    set status = 'ended',
        ended_at = case
          when target_block.mode = 'exam' then block_end_at
          else action_at
        end
    where id = target_block.id;
  end if;

  return jsonb_build_object(
    'finalized', was_active,
    'recovered', not was_active,
    'session', case when target_block.mode = 'exam' then to_jsonb(target_session) else null end
  );
end;
$$;

-- The old helper must not remain a callable path around the cutoff.
revoke all on function public.finalize_block_snapshot_atomic_0200(uuid, uuid, jsonb, bigint, timestamptz)
  from public, anon, authenticated, service_role;
revoke all on function public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)
  from public, anon, authenticated;
grant execute on function public.finalize_block_snapshot_atomic(uuid, uuid, jsonb, bigint, timestamptz)
  to service_role;
