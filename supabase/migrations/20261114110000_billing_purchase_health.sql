-- Independent provider observations and a fail-closed purchase circuit breaker.
-- No launch time, provider configuration, or healthy heartbeat is seeded here.
alter table public.billing_cap_jobs
  add column monitor_revision bigint not null default 1,
  add column monitored_revision bigint,
  add column monitored_at timestamptz,
  add column monitor_issue text check(monitor_issue in ('identity','unknown_session','unresolved_cap','cap_violation','provider') or monitor_issue is null);
create function public.revise_billing_cap_monitor() returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
  if row(new.session_id,new.subscription_id,new.cancel_at,new.status,new.cap_violation_detected)
    is distinct from row(old.session_id,old.subscription_id,old.cancel_at,old.status,old.cap_violation_detected) then
    new.monitor_revision=old.monitor_revision+1;
  end if;
  return new;
end;$$;
create trigger revise_billing_cap_monitor before update on public.billing_cap_jobs for each row execute function public.revise_billing_cap_monitor();
revoke all on function public.revise_billing_cap_monitor() from public,anon,authenticated,service_role;

create table public.billing_cap_monitor_health (
  id boolean primary key default true check(id),
  run_id uuid,
  generation bigint not null default 0,
  lease_until timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  batch jsonb not null default '[]'::jsonb,
  healthy boolean not null default false,
  coverage_complete boolean not null default false,
  paused boolean not null default true,
  reason text not null default 'monitor_missing'
);
insert into public.billing_cap_monitor_health(id) values(true);
alter table public.billing_cap_monitor_health enable row level security;
revoke all on public.billing_cap_monitor_health from public,anon,authenticated,service_role;
grant select on public.billing_cap_monitor_health to service_role;

create function public.begin_billing_cap_monitor(p_run_id uuid,p_limit integer) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_monitor_health%rowtype; jobs jsonb;
begin
  if p_run_id is null or p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid monitor claim' using errcode='22023';end if;
  select * into strict target from public.billing_cap_monitor_health where id for update;
  if target.lease_until>clock_timestamp() then return jsonb_build_object('busy',true);end if;
  select coalesce(jsonb_agg(to_jsonb(j)),'[]') into jobs from
    (select * from public.billing_cap_jobs where (status<>'closed' or monitored_revision is distinct from monitor_revision)
      and (session_id is not null or subscription_id is not null or created_at<=clock_timestamp()-interval '1 minute')
      order by monitored_at nulls first,created_at,checkout_attempt limit p_limit) j;
  update public.billing_cap_monitor_health set run_id=p_run_id,generation=generation+1,lease_until=clock_timestamp()+interval '2 minutes',
    started_at=clock_timestamp(),batch=jobs where id returning * into target;
  return jsonb_build_object('busy',false,'generation',target.generation,'jobs',jobs);
end;$$;

create function public.billing_purchase_health() returns jsonb language sql volatile security definer set search_path=pg_catalog,public as $$
with observed as materialized(select clock_timestamp() at), decision as (
  select case
    when not exists(select 1 from public.billing_cap_worker_health w where w.healthy and w.coverage_complete
      and w.finished_at>=at-interval '3 minutes' and w.finished_at<=at) then 'worker_unhealthy'
    when not exists(select 1 from public.billing_cap_monitor_health m where m.healthy and m.coverage_complete and not m.paused
      and m.finished_at>=at-interval '3 minutes' and m.finished_at<=at) then 'monitor_unhealthy'
    when exists(select 1 from public.billing_cap_jobs where status='manual_review' or last_error is not null or monitor_issue is not null) then 'known_incident'
    when exists(select 1 from public.billing_cap_jobs where (status<>'closed' or monitored_revision is distinct from monitor_revision)
      and created_at<=at-interval '1 minute' and (monitored_revision is distinct from monitor_revision or monitored_at is null or monitored_at<at-interval '3 minutes')) then 'monitor_coverage'
    else null end reason from observed)
select jsonb_build_object('healthy',reason is null,'reason',reason) from decision;
$$;

create function public.assert_billing_purchase_health(p_attempt uuid default null,p_user_id uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare health jsonb;
begin
  -- The pre-POST check proves only the exact freshly prepared purchase. It
  -- never bypasses a stale global snapshot or any known incident.
  if p_attempt is not null and not exists(select 1 from public.billing_cap_jobs j join public.memberships m on m.user_id=j.user_id
    where j.checkout_attempt=p_attempt and j.user_id=p_user_id and m.checkout_attempt=j.checkout_attempt and not m.deleting and not m.billing_stopping
      and j.session_id is null and j.subscription_id is null and j.status='pending' and j.created_at>clock_timestamp()-interval '1 minute'
      and m.checkout_flow='managed' and m.checkout_managed_terms=jsonb_build_object('cycleId',j.cycle_id,'payments',j.payments)
      and m.checkout_consent_version=j.consent_version and m.checkout_consented_at=j.consented_at) then
    raise exception 'prepared purchase changed' using errcode='P0001';
  end if;
  health=public.billing_purchase_health();
  if not (health->>'healthy')::boolean then raise exception 'billing recovery is unavailable' using errcode='P0001';end if;
  return health;
end;$$;

create function public.finish_billing_cap_monitor(p_run_id uuid,p_generation bigint,p_results jsonb,p_error text default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_monitor_health%rowtype; item jsonb; original jsonb; observed timestamptz; covered boolean; clear boolean; worker_ok boolean;
begin
  select * into strict target from public.billing_cap_monitor_health where id for update;
  if p_run_id is null or p_generation is null or target.run_id is distinct from p_run_id or target.generation<>p_generation
    or target.lease_until is null or target.lease_until<=clock_timestamp() then raise exception 'monitor lease changed' using errcode='P0001';end if;
  if p_results is null or jsonb_typeof(p_results)<>'array' or jsonb_array_length(p_results)>jsonb_array_length(target.batch)
    or (p_error is not null and p_error<>'incomplete_batch') then raise exception 'invalid monitor results' using errcode='22023';end if;
  if (select count(*) from jsonb_array_elements(p_results))<>(select count(distinct v->>'attempt') from jsonb_array_elements(p_results) v) then
    raise exception 'duplicate monitor results' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(p_results) loop
    select value into original from jsonb_array_elements(target.batch) where value->>'checkout_attempt'=item->>'attempt';
    if original is null or (item->>'revision')::bigint is distinct from (original->>'monitor_revision')::bigint or not (item ? 'issue')
      or (item->>'issue' is not null and item->>'issue' not in ('identity','unknown_session','unresolved_cap','cap_violation','provider')) then
      raise exception 'monitor snapshot changed' using errcode='22023';end if;
    update public.billing_cap_jobs set monitored_revision=(item->>'revision')::bigint,monitored_at=target.started_at,monitor_issue=item->>'issue'
      where checkout_attempt=(item->>'attempt')::uuid and monitor_revision=(item->>'revision')::bigint;
  end loop;
  -- One database snapshot after all observations: a late job, changed identity,
  -- truncated batch, or incident cannot be described as complete and healthy.
  observed=clock_timestamp();
  select not exists(select 1 from public.billing_cap_jobs where (session_id is not null or subscription_id is not null or created_at<=observed-interval '1 minute')
      and (monitored_revision is distinct from monitor_revision
      or (status<>'closed' and (monitored_at is null or monitored_at<observed-interval '3 minutes')))),
    not exists(select 1 from public.billing_cap_jobs where status='manual_review' or last_error is not null or monitor_issue is not null)
    into covered,clear;
  select exists(select 1 from public.billing_cap_worker_health where healthy and coverage_complete and finished_at>=observed-interval '3 minutes' and finished_at<=observed) into worker_ok;
  update public.billing_cap_monitor_health set finished_at=observed,lease_until=null,batch='[]',
    healthy=covered and clear and p_error is null,coverage_complete=covered,
    paused=not(covered and clear and worker_ok and p_error is null),
    reason=case when not clear then 'known_incident' when not covered or p_error is not null then 'monitor_coverage' when not worker_ok then 'worker_unhealthy' else 'healthy' end
    where id returning * into target;
  return to_jsonb(target)-'batch';
end;$$;

-- Keep provider servicing and entitlement functions independent of this
-- purchase-only gate. The prior implementations cannot be called directly.
alter function public.reserve_billing_checkout(uuid) rename to reserve_billing_checkout_before_health;
revoke all on function public.reserve_billing_checkout_before_health(uuid) from public,anon,authenticated,service_role;
create function public.reserve_billing_checkout(p_user_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin perform public.assert_billing_purchase_health();return public.reserve_billing_checkout_before_health(p_user_id);end;$$;
alter function public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text) rename to prepare_billing_managed_checkout_before_health;
revoke all on function public.prepare_billing_managed_checkout_before_health(uuid,uuid,text,integer,bigint,text) from public,anon,authenticated,service_role;
create function public.prepare_billing_managed_checkout(p_user_id uuid,p_attempt uuid,p_cycle_id text,p_payments integer,p_expected_version bigint,p_consent_version text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin perform public.assert_billing_purchase_health();return public.prepare_billing_managed_checkout_before_health(p_user_id,p_attempt,p_cycle_id,p_payments,p_expected_version,p_consent_version);end;$$;

revoke all on function public.begin_billing_cap_monitor(uuid,integer),public.finish_billing_cap_monitor(uuid,bigint,jsonb,text),
  public.billing_purchase_health(),public.assert_billing_purchase_health(uuid,uuid),public.reserve_billing_checkout(uuid),
  public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text) from public,anon,authenticated;
grant execute on function public.begin_billing_cap_monitor(uuid,integer),public.finish_billing_cap_monitor(uuid,bigint,jsonb,text),
  public.billing_purchase_health(),public.assert_billing_purchase_health(uuid,uuid),public.reserve_billing_checkout(uuid),
  public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text) to service_role;

alter function public.billing_schema_health() rename to billing_schema_health_before_monitor;
revoke all on function public.billing_schema_health_before_monitor() from public,anon,authenticated,service_role;
create function public.billing_schema_health() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
with previous as(select public.billing_schema_health_before_monitor() as state)
select state||jsonb_build_object('billing_cap_monitor_health',true,'rpcs',(state->'rpcs')||jsonb_build_object(
  'begin_billing_cap_monitor',true,'finish_billing_cap_monitor',true,'assert_billing_purchase_health',true,'billing_purchase_health',true)) from previous;
$$;
revoke all on function public.billing_schema_health() from public,anon,authenticated;
grant execute on function public.billing_schema_health() to service_role;
