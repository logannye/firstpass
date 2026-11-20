-- Study blocks choose their feedback timing once, when dealt. Older blocks
-- and every Exam block keep their existing end-of-block behavior.
alter table public.blocks add column feedback_mode text not null default 'block'
  check (feedback_mode = 'block' or (feedback_mode = 'item' and mode = 'study'));

-- Only checked responses have a snapshot. The student may read their own
-- response rows under existing RLS, so this holds only student-facing content.
alter table public.responses add column study_check jsonb;

-- Delayed draft saves and final snapshots share the existing upsert paths.
-- Preserve the committed letter even when a stale tab submits either; marks
-- and other activity remain editable.
create function public.preserve_checked_study_answer() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  new.chosen := old.chosen;
  new.study_check := old.study_check;
  return new;
end;
$$;
create trigger preserve_checked_study_answer before update on public.responses
  for each row when (old.study_check is not null)
  execute function public.preserve_checked_study_answer();

-- Reuse the established weekly limit, account lock and insertion. Publish the
-- selected timing with that same transaction, without changing older callers.
create function public.create_item_feedback_block_atomic(
  p_user_id uuid, p_size integer, p_seconds integer, p_item_ids text[]
) returns jsonb language plpgsql security invoker
set search_path = pg_catalog, public as $$
declare
  result jsonb;
begin
  result := public.create_study_block_atomic(p_user_id, p_size, p_seconds, p_item_ids);
  if (result->>'allowed')::boolean then
    update public.blocks set feedback_mode = 'item' where id = (result->'block'->>'id')::uuid;
  end if;
  return result;
end;
$$;

-- The web server checks the editorial approval and sends the exact revision
-- it approved. Match it again under a row lock, then commit and reveal one
-- question. A competing request returns the winning letter and rationale.
create function public.check_study_answer_atomic(
  p_block_id uuid, p_user_id uuid, p_item_id text, p_chosen text,
  p_revision jsonb, p_feedback jsonb
) returns jsonb language plpgsql security invoker
set search_path = pg_catalog, public as $$
declare
  target public.blocks%rowtype;
  item public.items%rowtype;
  snapshot jsonb;
begin
  select * into target from public.blocks
    where id = p_block_id and user_id = p_user_id for update;
  if not found then return jsonb_build_object('error', 'unknown_block'); end if;
  if target.status <> 'active' or target.mode <> 'study' or target.feedback_mode <> 'item' then
    return jsonb_build_object('error', 'unavailable_in_block');
  end if;
  if p_item_id is null or not (p_item_id = any(target.item_ids)) then
    return jsonb_build_object('error', 'outside_block');
  end if;

  select study_check into snapshot from public.responses
    where block_id = target.id and item_id = p_item_id;
  if snapshot is not null then return snapshot->'feedback'; end if;

  select * into item from public.items where id = p_item_id for share;
  if p_chosen is null or not exists (
    select from jsonb_array_elements(item.options) opt where opt->>'label' = p_chosen
  ) then return jsonb_build_object('error', 'invalid_choice'); end if;

  if p_feedback is null or p_revision is distinct from
      jsonb_build_array(item.stem, item.options, item.answer, item.stem_blocks,
                        item.option_headers, item.media, item.explanation)
     or item.explanation->>'status' is distinct from 'approved'
     or p_feedback->>'itemId' is distinct from p_item_id
     or p_feedback->>'chosen' is distinct from p_chosen
     or p_feedback->>'answer' is distinct from item.answer::text then
    return jsonb_build_object('error', 'feedback_unavailable');
  end if;
  snapshot := jsonb_build_object(
    'feedback', p_feedback,
    'question', jsonb_strip_nulls(jsonb_build_object(
      'id', item.id, 'stem', item.stem, 'options', item.options, 'stemBlocks', item.stem_blocks,
      'optionHeaders', item.option_headers, 'media', item.media)),
    'parts', item.explanation->'parts', 'text', item.explanation->>'text');
  insert into public.responses(block_id, item_id, chosen, study_check)
    values(target.id, p_item_id, p_chosen, snapshot)
    on conflict (block_id,item_id) do update
      set chosen = excluded.chosen, study_check = excluded.study_check, updated_at = clock_timestamp();
  return p_feedback;
end;
$$;

revoke all on function public.preserve_checked_study_answer() from public, anon, authenticated;
revoke all on function public.check_study_answer_atomic(uuid,uuid,text,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.check_study_answer_atomic(uuid,uuid,text,text,jsonb,jsonb) to service_role;
revoke all on function public.create_item_feedback_block_atomic(uuid,integer,integer,text[]) from public, anon, authenticated;
grant execute on function public.create_item_feedback_block_atomic(uuid,integer,integer,text[]) to service_role;
