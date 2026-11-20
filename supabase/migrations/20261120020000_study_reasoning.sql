-- The response already belongs to one student and item, uses owner-only SELECT
-- RLS, and is deleted with its parent block/account. Existing rows have no
-- saved note or highlight; historical activity counters contain no such text.
alter table public.responses add column study_reasoning jsonb;

-- An omitted field preserves the other field. An explicit empty string or
-- array clears it. Bind the revision to the highlights, so editing just a
-- note cannot move an old highlight onto newly published text.
create function public.save_study_reasoning_atomic(
  p_block_id uuid, p_user_id uuid, p_patches jsonb,
  p_final_responses jsonb default null, p_ended_at timestamptz default null
) returns text
language plpgsql security invoker set search_path = public, pg_catalog
as $$
declare
  target public.blocks%rowtype;
  entry jsonb;
  change jsonb;
  item_key text;
begin
  select * into target from public.blocks
    where id = p_block_id and user_id = p_user_id and mode = 'study' for update;
  if not found then return 'missing'; end if;
  if target.status <> 'active' then return target.status; end if;
  if p_patches is null or jsonb_typeof(p_patches) <> 'array'
      or jsonb_array_length(p_patches) > cardinality(target.item_ids) then
    raise exception 'invalid reasoning patches' using errcode = '22023';
  end if;
  for entry in select value from jsonb_array_elements(p_patches) loop
    item_key := entry->>'itemId';
    if item_key is null or not (item_key = any(target.item_ids)) then return 'invalid_item'; end if;
  end loop;
  for entry in select value from jsonb_array_elements(p_patches) loop
    item_key := entry->>'itemId';
    change := entry - 'itemId';
    if not change ?| array['note','highlights'] or change - array['revision','note','highlights'] <> '{}'::jsonb
       or coalesce(change->>'revision', '') !~ '^[a-f0-9]{64}$'
       or (change ? 'note' and (jsonb_typeof(change->'note') <> 'string' or length(change->>'note') > 700))
       or (change ? 'highlights' and (jsonb_typeof(change->'highlights') <> 'array'
           or jsonb_array_length(change->'highlights') > 200)) then
      raise exception 'invalid study reasoning' using errcode = '22023';
    end if;
    if not change ? 'highlights' then change := change - 'revision'; end if;
    insert into public.responses(block_id, item_id, study_reasoning)
      values (target.id, item_key, change)
      on conflict (block_id, item_id) do update set
        study_reasoning = coalesce(responses.study_reasoning, '{}'::jsonb) || excluded.study_reasoning;
  end loop;
  if p_final_responses is not null then
    -- Under the same block lock, including timeouts and retries. A late
    -- annotation request can never overwrite this completed snapshot.
    perform public.finalize_block_snapshot_atomic(
      target.id, p_user_id, p_final_responses, null, coalesce(p_ended_at, clock_timestamp()));
  end if;
  return 'saved';
end;
$$;

revoke all on function public.save_study_reasoning_atomic(uuid,uuid,jsonb,jsonb,timestamptz)
  from public, anon, authenticated;
grant execute on function public.save_study_reasoning_atomic(uuid,uuid,jsonb,jsonb,timestamptz) to service_role;
