-- A recovery record exists in the same transaction as the mandate, before
-- Checkout can create a chargeable subscription. This is not an atomic cap.
create table public.billing_cap_jobs (
  checkout_attempt uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id text not null,
  cycle_id text not null,
  payments integer not null check(payments between 1 and 4),
  consent_version text not null,
  consented_at timestamptz not null check(isfinite(consented_at)),
  session_id text unique,
  subscription_id text unique,
  cancel_at timestamptz check(isfinite(cancel_at)),
  status text not null default 'pending' check(status in ('pending','verified','closed','manual_review')),
  -- Preparation precedes the provider POST. Do not label that ordinary gap an
  -- unknown create outcome; linking provider identity wakes the job sooner.
  next_attempt_at timestamptz default clock_timestamp()+interval '1 minute',
  attempts integer not null default 0,
  lease_owner uuid,
  lease_generation bigint not null default 0,
  lease_until timestamptz,
  cap_violation_detected boolean not null default false,
  last_error text check(last_error in ('transient','identity','approval','unknown_session','cap_alert_pending') or last_error is null),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  check ((lease_owner is null)=(lease_until is null))
);
create index billing_cap_jobs_due on public.billing_cap_jobs(next_attempt_at) where status in ('pending','verified');
create table public.billing_cap_worker_health (
  id boolean primary key default true check(id),
  worker_id uuid not null,
  finished_at timestamptz not null default clock_timestamp(),
  healthy boolean not null,
  coverage_complete boolean not null,
  processed integer not null check(processed between 0 and 100)
);
alter table public.billing_cap_jobs enable row level security;
alter table public.billing_cap_worker_health enable row level security;
revoke all on public.billing_cap_jobs,public.billing_cap_worker_health from public,anon,authenticated,service_role;
grant select on public.billing_cap_jobs,public.billing_cap_worker_health to service_role;

create function public.enqueue_billing_cap_job() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_jobs%rowtype; subid text;
begin
  if new.checkout_flow<>'managed' or new.checkout_managed_terms is null then return new;end if;
  subid=case when new.checkout_setup_started_at is not null then new.stripe_subscription_id else null end;
  select * into target from public.billing_cap_jobs where checkout_attempt=new.checkout_attempt for update;
  if found then
    if target.user_id<>new.user_id or target.customer_id<>new.stripe_customer_id or target.cycle_id<>new.checkout_managed_terms->>'cycleId'
      or target.payments<>(new.checkout_managed_terms->>'payments')::integer or target.consent_version<>new.checkout_consent_version
      or target.consented_at<>new.checkout_consented_at or (target.session_id is not null and new.checkout_session_id is distinct from target.session_id)
      or (target.subscription_id is not null and subid is distinct from target.subscription_id)
      or (target.cancel_at is not null and new.checkout_cancel_at is distinct from target.cancel_at) then
      raise exception 'cap recovery identity changed' using errcode='P0001';end if;
    update public.billing_cap_jobs set session_id=coalesce(session_id,new.checkout_session_id),subscription_id=coalesce(subscription_id,subid),
      cancel_at=coalesce(cancel_at,new.checkout_cancel_at),
      next_attempt_at=case when (target.session_id is null and new.checkout_session_id is not null)
        or (target.subscription_id is null and subid is not null) or (target.cancel_at is null and new.checkout_cancel_at is not null)
        then least(next_attempt_at,clock_timestamp()) else next_attempt_at end,
      updated_at=clock_timestamp() where checkout_attempt=new.checkout_attempt;
  else
    insert into public.billing_cap_jobs(checkout_attempt,user_id,customer_id,cycle_id,payments,consent_version,consented_at,session_id,subscription_id,cancel_at)
    values(new.checkout_attempt,new.user_id,new.stripe_customer_id,new.checkout_managed_terms->>'cycleId',(new.checkout_managed_terms->>'payments')::integer,
      new.checkout_consent_version,new.checkout_consented_at,new.checkout_session_id,subid,new.checkout_cancel_at);
  end if;
  return new;
end;$$;
create trigger enqueue_billing_cap_job after insert or update of checkout_flow,checkout_managed_terms,checkout_session_id,checkout_setup_started_at,checkout_setup_pending,checkout_cancel_at on public.memberships
for each row execute function public.enqueue_billing_cap_job();
revoke all on function public.enqueue_billing_cap_job() from public,anon,authenticated,service_role;

-- Preserve existing current attempts and historical resolved mandates.
insert into public.billing_cap_jobs(checkout_attempt,user_id,customer_id,cycle_id,payments,consent_version,consented_at,session_id,subscription_id,cancel_at)
select checkout_attempt,user_id,stripe_customer_id,checkout_managed_terms->>'cycleId',(checkout_managed_terms->>'payments')::integer,
checkout_consent_version,checkout_consented_at,checkout_session_id,case when checkout_setup_started_at is not null then stripe_subscription_id end,checkout_cancel_at
from public.memberships where checkout_flow='managed' and checkout_managed_terms is not null;
insert into public.billing_cap_jobs(checkout_attempt,user_id,customer_id,cycle_id,payments,consent_version,consented_at,subscription_id,cancel_at,status)
select p.checkout_attempt,p.user_id,m.stripe_customer_id,p.cycle_id,p.payments,p.consent_version,p.consented_at,p.subscription_id,p.cancel_at,
case when p.terminal then 'closed' when p.resolved then 'verified' else 'pending' end
from public.billing_managed_mandates p join public.memberships m on m.user_id=p.user_id on conflict(checkout_attempt) do nothing;

create function public.claim_billing_cap_jobs(p_worker_id uuid,p_limit integer)
returns setof public.billing_cap_jobs language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  if p_worker_id is null or p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid recovery claim' using errcode='22023';end if;
  return query with due as(select checkout_attempt from public.billing_cap_jobs where status in ('pending','verified') and next_attempt_at<=clock_timestamp()
    and (lease_until is null or lease_until<=clock_timestamp())
    -- A bounded priority head start expedites unresolved purchases. Older
    -- verified scans still outrank newly due pending work after one minute.
    order by next_attempt_at-case when status='pending' then interval '1 minute' else interval '0' end,created_at
    limit p_limit for update skip locked)
  update public.billing_cap_jobs j set lease_owner=p_worker_id,lease_generation=lease_generation+1,lease_until=clock_timestamp()+interval '2 minutes',
    attempts=attempts+1,updated_at=clock_timestamp() from due where j.checkout_attempt=due.checkout_attempt returning j.*;
end;$$;
create function public.check_billing_cap_lease(p_attempt uuid,p_worker_id uuid,p_generation bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_jobs%rowtype;
begin
  select * into strict target from public.billing_cap_jobs where checkout_attempt=p_attempt for update;
  if p_worker_id is null or p_generation is null or target.lease_owner is distinct from p_worker_id or target.lease_generation<>p_generation
    or target.lease_until is null or target.lease_until<=clock_timestamp() then raise exception 'cap recovery lease changed' using errcode='P0001';end if;
  return to_jsonb(target);
end;$$;
create function public.mark_billing_cap_violation(p_attempt uuid,p_worker_id uuid,p_generation bigint,p_subscription_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_jobs%rowtype;
begin
  perform public.check_billing_cap_lease(p_attempt,p_worker_id,p_generation);
  if p_subscription_id is null or not exists(select 1 from public.billing_cap_jobs j join public.billing_managed_mandates m on m.subscription_id=j.subscription_id
    where j.checkout_attempt=p_attempt and j.subscription_id=p_subscription_id and m.resolved and m.checkout_attempt=j.checkout_attempt and m.cancel_at=j.cancel_at) then
    raise exception 'managed incident proof missing' using errcode='P0001';end if;
  update public.billing_cap_jobs set cap_violation_detected=true,updated_at=clock_timestamp() where checkout_attempt=p_attempt returning * into target;
  return to_jsonb(target);
end;$$;
create function public.finish_billing_cap_job(p_attempt uuid,p_worker_id uuid,p_generation bigint,p_status text,p_next_attempt_at timestamptz,p_error text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_jobs%rowtype;
begin
  perform public.check_billing_cap_lease(p_attempt,p_worker_id,p_generation);
  if p_status is null or p_status not in ('pending','verified','closed','manual_review') or
    (p_status in ('pending','verified') and (p_next_attempt_at is null or not isfinite(p_next_attempt_at) or p_next_attempt_at<clock_timestamp())) or
    (p_status in ('closed','manual_review') and p_next_attempt_at is not null) or
    (p_error is not null and p_error not in ('transient','identity','approval','unknown_session','cap_alert_pending')) then raise exception 'invalid recovery outcome' using errcode='22023';end if;
  if p_status='verified' and not exists(select 1 from public.billing_cap_jobs j join public.billing_managed_mandates m on m.subscription_id=j.subscription_id
    where j.checkout_attempt=p_attempt and m.resolved and m.checkout_attempt=j.checkout_attempt and m.cancel_at=j.cancel_at) then raise exception 'managed cap proof missing' using errcode='P0001';end if;
  if p_status in ('closed','verified') and exists(select 1 from public.billing_cap_jobs j where j.checkout_attempt=p_attempt and j.cap_violation_detected
    and not exists(select 1 from public.billing_alerts a where a.event_id='cap_recovery_'||j.checkout_attempt::text and a.user_id=j.user_id
      and a.object_id=j.subscription_id and a.kind='managed_cap_violation')) then raise exception 'managed incident alert missing' using errcode='P0001';end if;
  update public.billing_cap_jobs set status=p_status,next_attempt_at=p_next_attempt_at,last_error=p_error,
    cap_violation_detected=cap_violation_detected or p_error is not distinct from 'cap_alert_pending',lease_owner=null,lease_until=null,updated_at=clock_timestamp()
  where checkout_attempt=p_attempt returning * into target;return to_jsonb(target);
end;$$;
create function public.record_billing_cap_worker_run(p_worker_id uuid,p_healthy boolean,p_processed integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_cap_worker_health%rowtype;
begin
  if p_worker_id is null or p_healthy is null or p_processed is null or p_processed not between 0 and 100 then raise exception 'invalid worker heartbeat' using errcode='22023';end if;
  with observed as materialized(select clock_timestamp() as at), snapshot as(
    select at,not exists(select 1 from public.billing_cap_jobs where status in ('pending','verified') and next_attempt_at<=at) as covered,
      not exists(select 1 from public.billing_cap_jobs where status='manual_review' or (status='pending' and last_error is not null)) as clear from observed)
  insert into public.billing_cap_worker_health(id,worker_id,healthy,coverage_complete,processed,finished_at)
    select true,p_worker_id,p_healthy and covered and clear,covered,p_processed,at from snapshot
  on conflict(id) do update set worker_id=excluded.worker_id,healthy=excluded.healthy,coverage_complete=excluded.coverage_complete,processed=excluded.processed,finished_at=excluded.finished_at
  returning * into target;return to_jsonb(target);
end;$$;
revoke all on function public.claim_billing_cap_jobs(uuid,integer),public.check_billing_cap_lease(uuid,uuid,bigint),
public.mark_billing_cap_violation(uuid,uuid,bigint,text),
public.finish_billing_cap_job(uuid,uuid,bigint,text,timestamptz,text),public.record_billing_cap_worker_run(uuid,boolean,integer) from public,anon,authenticated;
grant execute on function public.claim_billing_cap_jobs(uuid,integer),public.check_billing_cap_lease(uuid,uuid,bigint),
public.mark_billing_cap_violation(uuid,uuid,bigint,text),
public.finish_billing_cap_job(uuid,uuid,bigint,text,timestamptz,text),public.record_billing_cap_worker_run(uuid,boolean,integer) to service_role;

-- Preserve the earlier health contract while adding recovery and the next
-- immutable launch migration. Missing future objects are false, never errors.
alter function public.billing_schema_health() rename to billing_schema_health_before_recovery;
revoke all on function public.billing_schema_health_before_recovery() from public,anon,authenticated,service_role;
create function public.billing_schema_health() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
with previous as(select public.billing_schema_health_before_recovery() as state)
select state || jsonb_build_object('billing_cap_jobs',to_regclass('public.billing_cap_jobs') is not null,
  'billing_cap_worker_health',to_regclass('public.billing_cap_worker_health') is not null,
  'billing_launch',to_regclass('public.billing_launch') is not null,
  'rpcs',(state->'rpcs')||jsonb_build_object(
    'claim_billing_cap_jobs',to_regprocedure('public.claim_billing_cap_jobs(uuid,integer)') is not null,
    'check_billing_cap_lease',to_regprocedure('public.check_billing_cap_lease(uuid,uuid,bigint)') is not null,
    'mark_billing_cap_violation',to_regprocedure('public.mark_billing_cap_violation(uuid,uuid,bigint,text)') is not null,
    'finish_billing_cap_job',to_regprocedure('public.finish_billing_cap_job(uuid,uuid,bigint,text,timestamptz,text)') is not null,
    'record_billing_cap_worker_run',to_regprocedure('public.record_billing_cap_worker_run(uuid,boolean,integer)') is not null,
    'configure_billing_launch',to_regprocedure('public.configure_billing_launch(timestamptz)') is not null,
    'ensure_billing_launch_membership',to_regprocedure('public.ensure_billing_launch_membership(uuid)') is not null)) from previous;
$$;
revoke all on function public.billing_schema_health() from public,anon,authenticated;
grant execute on function public.billing_schema_health() to service_role;
