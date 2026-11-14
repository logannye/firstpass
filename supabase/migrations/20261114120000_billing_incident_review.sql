-- Successful provider cleanup resolves charging risk, not the operator incident.
-- Never infer review from a terminal subscription, closed job, or clear scan.
alter table public.billing_alerts
  add column acknowledged_by text check(acknowledged_by is null or length(btrim(acknowledged_by)) between 1 and 200),
  add column acknowledgment_reason text check(acknowledgment_reason is null or length(btrim(acknowledgment_reason)) between 1 and 2000),
  add constraint billing_alert_acknowledgment_audit check
    ((acknowledged_by is null and acknowledgment_reason is null) or
     (acknowledged_at is not null and acknowledged_by is not null and acknowledgment_reason is not null));
-- Existing record_billing_alert is SECURITY DEFINER and INSERT ... ON CONFLICT
-- DO NOTHING. Its duplicate delivery remains compatible and preserves review.
revoke insert,update,delete on public.billing_alerts from service_role;

create function public.acknowledge_billing_alert(p_event_id text,p_user_id uuid,p_object_id text,p_actor text,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_alerts%rowtype;
begin
  if p_actor is null or length(btrim(p_actor)) not between 1 and 200 or p_reason is null or length(btrim(p_reason)) not between 1 and 2000 then
    raise exception 'invalid acknowledgment' using errcode='22023';end if;
  select * into target from public.billing_alerts where event_id=p_event_id for update;
  if not found or target.user_id is distinct from p_user_id or target.object_id is distinct from p_object_id then
    raise exception 'billing alert identity changed' using errcode='P0001';end if;
  if target.acknowledged_by is not null then
    if target.acknowledged_by<>btrim(p_actor) or target.acknowledgment_reason<>btrim(p_reason) then
      raise exception 'billing acknowledgment changed' using errcode='P0001';end if;
    return to_jsonb(target);
  end if;
  -- A historical timestamp without audit fields is not sufficient evidence of
  -- this explicit review. Preserve the row and record a database-clock review.
  update public.billing_alerts set acknowledged_at=clock_timestamp(),acknowledged_by=btrim(p_actor),acknowledgment_reason=btrim(p_reason)
    where event_id=p_event_id returning * into target;
  -- No heartbeat, cap marker, membership, entitlement, or other alert changes.
  return to_jsonb(target);
end;$$;
revoke all on function public.acknowledge_billing_alert(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.acknowledge_billing_alert(text,uuid,text,text,text) to service_role;

create function public.billing_has_unreviewed_incident() returns boolean
language sql volatile security definer set search_path=pg_catalog,public as $$
select exists(select 1 from public.billing_alerts where acknowledged_at is null or acknowledged_by is null or acknowledgment_reason is null)
  or exists(select 1 from public.billing_cap_jobs j where j.cap_violation_detected and not exists(
    select 1 from public.billing_alerts a where a.event_id='cap_recovery_'||j.checkout_attempt::text and a.user_id=j.user_id
      and a.object_id=j.subscription_id and a.kind='managed_cap_violation'
      and a.acknowledged_at is not null and a.acknowledged_by is not null and a.acknowledgment_reason is not null));
$$;
revoke all on function public.billing_has_unreviewed_incident() from public,anon,authenticated,service_role;

-- Replace public bodies in place so existing RPC/function plans retain the
-- same OIDs. All admission callers receive this predicate on an online upgrade.
create or replace function public.billing_purchase_health() returns jsonb language sql volatile security definer set search_path=pg_catalog,public as $$
with observed as materialized(select clock_timestamp() at), decision as (
  select case
    when public.billing_has_unreviewed_incident() then 'known_incident'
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

create or replace function public.finish_billing_cap_monitor(p_run_id uuid,p_generation bigint,p_results jsonb,p_error text default null) returns jsonb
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
    not public.billing_has_unreviewed_incident() and not exists(select 1 from public.billing_cap_jobs where status='manual_review' or last_error is not null or monitor_issue is not null)
    into covered,clear;
  select exists(select 1 from public.billing_cap_worker_health where healthy and coverage_complete and finished_at>=observed-interval '3 minutes' and finished_at<=observed) into worker_ok;
  update public.billing_cap_monitor_health set finished_at=observed,lease_until=null,batch='[]',
    healthy=covered and clear and p_error is null,coverage_complete=covered,
    paused=not(covered and clear and worker_ok and p_error is null),
    reason=case when not clear then 'known_incident' when not covered or p_error is not null then 'monitor_coverage' when not worker_ok then 'worker_unhealthy' else 'healthy' end
    where id returning * into target;
  return to_jsonb(target)-'batch';
end;$$;

create or replace function public.record_billing_cap_worker_run(p_worker_id uuid,p_healthy boolean,p_processed integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_worker_health%rowtype;
begin
  if p_worker_id is null or p_healthy is null or p_processed is null or p_processed not between 0 and 100 then raise exception 'invalid worker heartbeat' using errcode='22023';end if;
  with observed as materialized(select clock_timestamp() as at), snapshot as(
    select at,not exists(select 1 from public.billing_cap_jobs where status in ('pending','verified') and next_attempt_at<=at) as covered,
      not public.billing_has_unreviewed_incident() and not exists(select 1 from public.billing_cap_jobs where status='manual_review' or (status='pending' and last_error is not null)) as clear from observed)
  insert into public.billing_cap_worker_health(id,worker_id,healthy,coverage_complete,processed,finished_at)
    select true,p_worker_id,p_healthy and covered and clear,covered,p_processed,at from snapshot
  on conflict(id) do update set worker_id=excluded.worker_id,healthy=excluded.healthy,coverage_complete=excluded.coverage_complete,processed=excluded.processed,finished_at=excluded.finished_at
  returning * into target;return to_jsonb(target);
end;$$;
create or replace function public.billing_schema_health() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
with previous as(select public.billing_schema_health_before_monitor() as state)
select state||jsonb_build_object('billing_cap_monitor_health',true,'billing_incident_review',true,'rpcs',(state->'rpcs')||jsonb_build_object(
  'acknowledge_billing_alert',true,'begin_billing_cap_monitor',true,'finish_billing_cap_monitor',true,'assert_billing_purchase_health',true,'billing_purchase_health',true)) from previous;
$$;
revoke all on function public.billing_schema_health() from public,anon,authenticated;
grant execute on function public.billing_schema_health() to service_role;
