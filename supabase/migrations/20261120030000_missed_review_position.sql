-- The owner's completed block retains its grading snapshot. One nullable
-- bookmark records where the student last left its missed-question review.
alter table public.blocks add column missed_review jsonb;

create function public.save_missed_review_position(
  p_block_id uuid, p_user_id uuid, p_question integer, p_finished boolean,
  p_version bigint, p_reports_start timestamptz, p_writer uuid default null,
  p_sequence bigint default null
) returns jsonb
language plpgsql security invoker set search_path = public, pg_catalog
as $$
declare
  target public.blocks%rowtype;
  prior jsonb;
  prior_version bigint;
  prior_sequence bigint;
  same_writer boolean;
  same_place boolean;
  next_state jsonb;
begin
  select * into target from public.blocks where id = p_block_id
    and user_id = p_user_id and mode = 'study' and status = 'ended'
    and started_at >= p_reports_start for update;
  if not found then return jsonb_build_object('status','missing'); end if;

  if p_question is null or p_question not between 1 and cardinality(target.item_ids)
     or p_finished is null or p_version is null or p_version < 0
     or (p_writer is null) <> (p_sequence is null) or p_sequence < 1 then
    return jsonb_build_object('status','invalid');
  end if;
  -- Blank answers (including absent responses) are misses. An item checked
  -- during Study retains its archived answer even if its bank key is edited.
  if not exists (
    select from public.items i
      left join public.responses r on r.block_id = target.id and r.item_id = i.id
    where i.id = target.item_ids[p_question]
      and r.chosen::text is distinct from coalesce(r.study_check #>> '{feedback,answer}', i.answer::text)
  ) then return jsonb_build_object('status','invalid'); end if;

  prior := target.missed_review;
  prior_version := coalesce((prior->>'version')::bigint, 0);
  same_place := coalesce((prior->>'question')::integer = p_question
    and (prior->>'finished')::boolean = p_finished, false);
  same_writer := coalesce(p_writer::text = prior->>'writer', false);
  prior_sequence := (prior->>'sequence')::bigint;
  -- Closing the tab can send the latest request before an older request
  -- has finished. Within one reader its increasing sequence settles order.
  -- Across readers, compare the version they actually saw under this lock.
  if same_writer and p_sequence <= prior_sequence then
    if p_sequence = prior_sequence and same_place then
      return jsonb_build_object('status','saved','state',prior);
    end if;
    return jsonb_build_object('status','conflict','state',prior);
  end if;
  if not same_writer and p_version <> prior_version then
    if same_place then return jsonb_build_object('status','saved','state',prior); end if;
    return jsonb_build_object('status','conflict','state',prior);
  end if;
  if same_place and p_writer is null then
    return jsonb_build_object('status','saved','state',prior);
  end if;

  next_state := jsonb_build_object('question',p_question,'finished',p_finished,
    'version',prior_version + 1,'updatedAt',clock_timestamp());
  if p_writer is not null then
    next_state := next_state || jsonb_build_object('writer',p_writer,'sequence',p_sequence);
  end if;
  update public.blocks set missed_review = next_state where id = target.id;
  return jsonb_build_object('status','saved','state',next_state);
end;
$$;

revoke all on function public.save_missed_review_position(uuid,uuid,integer,boolean,bigint,timestamptz,uuid,bigint)
  from public, anon, authenticated;
grant execute on function public.save_missed_review_position(uuid,uuid,integer,boolean,bigint,timestamptz,uuid,bigint)
  to service_role;
