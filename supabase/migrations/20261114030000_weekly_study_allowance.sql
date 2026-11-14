-- The route's early allowance check is for quick feedback. This transaction
-- makes the final decision after planning, under the same per-user lock as
-- Study/Exam activity exclusivity. Abandoning a winner never frees its usage.
create function public.create_study_block_atomic(
  p_user_id uuid,
  p_size integer,
  p_seconds integer,
  p_item_ids text[],
  p_weekly_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  action_at timestamptz;
  served bigint;
  remaining bigint;
  prior record;
  inserted_id uuid;
begin
  if p_user_id is null or p_size is null or p_size not in (10, 20, 30, 40)
     or p_seconds is null or p_seconds <= 0
     or p_weekly_limit is null or p_weekly_limit <= 0
     or p_item_ids is null or coalesce(array_ndims(p_item_ids), 0) <> 1
     or cardinality(p_item_ids) <> p_size
     or (select count(distinct item_id) from unnest(p_item_ids) item_id where length(trim(item_id)) > 0) <> p_size then
    raise exception 'invalid study block' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1398030672));
  -- A request waiting for the lock must count the winner's committed block and
  -- start its own rolling window at the database time after that wait.
  action_at := clock_timestamp();
  select coalesce(sum(size), 0) into served from public.blocks
    where user_id = p_user_id and mode = 'study'
      and started_at > action_at - interval '604800 seconds'
      and started_at <= action_at;

  if served >= p_weekly_limit then
    remaining := served;
    for prior in
      select size, started_at from public.blocks
        where user_id = p_user_id and mode = 'study'
          and started_at > action_at - interval '604800 seconds'
          and started_at <= action_at
        order by started_at, id
    loop
      remaining := remaining - prior.size;
      if remaining < p_weekly_limit then
        return jsonb_build_object('allowed', false, 'served', served,
          'retryAt', prior.started_at + interval '604800 seconds');
      end if;
    end loop;
    raise exception 'could not resolve study allowance';
  end if;

  -- Existing constraints and triggers still enforce one active block and
  -- refuse Study while an exam day is underway. The whole block is served
  -- when the pre-insertion count is below the threshold.
  insert into public.blocks(user_id, size, seconds, item_ids, mode, started_at)
    values (p_user_id, p_size, p_seconds, p_item_ids, 'study', action_at)
    returning id into inserted_id;
  return jsonb_build_object('allowed', true, 'block', jsonb_build_object('id', inserted_id));
end;
$$;

revoke all on function public.create_study_block_atomic(uuid, integer, integer, text[], integer)
  from public, anon, authenticated;
grant execute on function public.create_study_block_atomic(uuid, integer, integer, text[], integer)
  to service_role;
