-- A verified explanation belongs to a particular question revision. Store only
-- the validator's yes/no decision. Allocation and learner history remain live.
alter table public.items
  add column study_planning_revision uuid,
  add column study_planning_version integer,
  add column study_planning_eligible boolean;

create function public.invalidate_study_planning_verdict()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or
     row(new.id, new.stem, new.answer, new.options, new.stem_blocks, new.option_headers, new.media, new.explanation)
     is distinct from
     row(old.id, old.stem, old.answer, old.options, old.stem_blocks, old.option_headers, old.media, old.explanation) then
    new.study_planning_revision := gen_random_uuid();
    new.study_planning_version := null;
    new.study_planning_eligible := null;
  end if;
  return new;
end;
$$;
create trigger invalidate_study_planning_verdict before insert or update of
  id, stem, answer, options, stem_blocks, option_headers, media, explanation
  on public.items for each row execute function public.invalidate_study_planning_verdict();

-- One aggregate cannot be truncated by the PostgREST row limit. Repeated
-- classification labels travel once per group, even for a large bank.
create function public.live_block_planning_roster(p_study boolean, p_version integer)
returns jsonb language sql stable set search_path = '' as $$
  with candidates as (
    select i.id, i.system, i.competency, i.disciplines,
      p_study and (i.study_planning_version is distinct from p_version or i.study_planning_eligible is null) as needs_check
    from public.items i where i.status = 'live' and (not p_study or
      (i.explanation is not null and (i.study_planning_version is distinct from p_version or i.study_planning_eligible is distinct from false)))
  ), groups as (
    select system, competency, disciplines, needs_check, array_agg(id order by id) as ids
    from candidates group by system, competency, disciplines, needs_check
  )
  select jsonb_build_object('total', coalesce(sum(cardinality(ids)), 0),
    'groups', coalesce(jsonb_agg(to_jsonb(groups)), '[]'::jsonb)) from groups;
$$;

-- The revision comparison handles edits during validation, including an item
-- deleted and reinserted under the same ID.
create function public.record_study_planning_verdicts(p_version integer, p_checks jsonb)
returns integer language sql volatile set search_path = '' as $$
  with saved as (
    update public.items i set study_planning_version = p_version, study_planning_eligible = c.eligible
    from jsonb_to_recordset(p_checks) as c(id text, revision uuid, eligible boolean)
    where i.id = c.id and i.study_planning_revision is not distinct from c.revision
      and i.status = 'live' and c.eligible is not null
    returning i.id
  )
  select count(*)::integer from saved;
$$;
revoke all on function public.invalidate_study_planning_verdict() from public, anon, authenticated;
revoke all on function public.live_block_planning_roster(boolean, integer) from public, anon, authenticated;
revoke all on function public.record_study_planning_verdicts(integer, jsonb) from public, anon, authenticated;
grant execute on function public.live_block_planning_roster(boolean, integer) to service_role;
grant execute on function public.record_study_planning_verdicts(integer, jsonb) to service_role;
