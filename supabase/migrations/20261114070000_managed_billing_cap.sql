-- Experimental Managed Payments path. Checkout creates the subscription; the
-- server must subsequently verify a finite cancellation before fulfillment.
alter table public.memberships
  add column checkout_flow text not null default 'setup_schedule' check (checkout_flow in ('setup_schedule','managed')),
  add column checkout_session_pending boolean not null default false,
  add column checkout_session_id text,
  add column checkout_consent_version text,
  add column checkout_consented_at timestamptz,
  add column checkout_cancel_at timestamptz,
  add column checkout_managed_terms jsonb;

create table public.billing_managed_mandates (
  subscription_id text primary key check(length(subscription_id) between 1 and 255),
  user_id uuid not null references auth.users(id) on delete cascade,
  checkout_attempt uuid not null unique,
  cycle_id text not null check(length(cycle_id) between 1 and 255),
  payments integer not null check(payments between 1 and 4),
  cancel_at timestamptz not null check(isfinite(cancel_at)),
  consent_version text not null check(length(consent_version) between 1 and 100),
  consented_at timestamptz not null check(isfinite(consented_at)),
  resolved boolean not null default false, terminal boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.billing_managed_mandates enable row level security;
revoke all on public.billing_managed_mandates from public,anon,authenticated;
grant select,insert,update,delete on public.billing_managed_mandates to service_role;

create function public.prepare_billing_managed_checkout(p_user_id uuid, p_attempt uuid, p_cycle_id text, p_payments integer, p_expected_version bigint, p_consent_version text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype; terms jsonb;
begin
  if p_cycle_id is null or length(p_cycle_id) not between 1 and 255 or p_payments is null or p_payments not between 1 and 4 or p_consent_version is null or length(p_consent_version) not between 1 and 100 then raise exception 'invalid managed terms' using errcode='22023'; end if;
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or target.billing_stopping or target.checkout_setup_pending then raise exception 'billing is not available' using errcode='P0001'; end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt or target.checkout_expires_at <= clock_timestamp() or target.checkout_expires_at is null then raise exception 'checkout reservation expired or changed' using errcode='P0001'; end if;
  terms=jsonb_build_object('cycleId',p_cycle_id,'payments',p_payments);
  if target.checkout_managed_terms is not null then
    if target.checkout_managed_terms<>terms or target.checkout_consent_version is distinct from p_consent_version then raise exception 'managed terms changed' using errcode='P0001'; end if;
    return to_jsonb(target);
  end if;
  if target.version is distinct from p_expected_version or target.stripe_customer_id is null or not exists(select 1 from jsonb_array_elements(target.state->'cycles') c where c->>'id'=p_cycle_id) then raise exception 'managed checkout state changed' using errcode='P0001'; end if;
  update public.memberships set checkout_flow='managed',checkout_managed_terms=terms,checkout_consent_version=p_consent_version,checkout_consented_at=clock_timestamp(),checkout_session_pending=true,checkout_session_id=null,checkout_cancel_at=null,version=version+1,updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create function public.claim_billing_managed_cap(p_user_id uuid,p_attempt uuid,p_subscription_id text,p_cycle_id text,p_payments integer,p_cancel_at timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  if p_subscription_id is null or length(p_subscription_id) not between 1 and 255 or p_cancel_at is null or not isfinite(p_cancel_at) then raise exception 'invalid managed subscription' using errcode='22023'; end if;
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting then raise exception 'billing is stopping' using errcode='P0001'; end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt or target.checkout_flow<>'managed'
    or target.checkout_managed_terms is distinct from jsonb_build_object('cycleId',p_cycle_id,'payments',p_payments) then raise exception 'managed mandate changed' using errcode='P0001'; end if;
  if target.checkout_setup_started_at is not null then
    if target.stripe_subscription_id is distinct from p_subscription_id or target.checkout_cancel_at is distinct from p_cancel_at then raise exception 'managed cap identity changed' using errcode='P0001'; end if;
    return to_jsonb(target);
  end if;
  insert into public.billing_managed_mandates(subscription_id,user_id,checkout_attempt,cycle_id,payments,cancel_at,consent_version,consented_at) values(p_subscription_id,p_user_id,p_attempt,p_cycle_id,p_payments,p_cancel_at,target.checkout_consent_version,target.checkout_consented_at);
  update public.memberships set checkout_setup_pending=true,checkout_setup_started_at=clock_timestamp(),checkout_cycle_id=p_cycle_id,
    checkout_payment_count=p_payments,checkout_cancel_at=p_cancel_at,stripe_subscription_id=p_subscription_id,stripe_schedule_id=null,
    version=version+1,updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create function public.resolve_billing_managed_cap(p_user_id uuid,p_attempt uuid,p_subscription_id text,p_cancel_at timestamptz,p_terminal boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or p_terminal is null or p_attempt is null or target.checkout_attempt is distinct from p_attempt
    or target.checkout_flow<>'managed' or target.checkout_setup_started_at is null
    or target.stripe_subscription_id is distinct from p_subscription_id or target.checkout_cancel_at is distinct from p_cancel_at then raise exception 'managed cap identity changed' using errcode='P0001'; end if;
  if not target.checkout_setup_pending then return to_jsonb(target); end if;
  update public.billing_managed_mandates set resolved=true,terminal=p_terminal where subscription_id=p_subscription_id and user_id=p_user_id and checkout_attempt=p_attempt and cancel_at=p_cancel_at;
  if not found then raise exception 'managed mandate missing' using errcode='P0001'; end if;
  -- p_terminal means the owned subscription is canceled/incomplete_expired.
  -- Otherwise the server has freshly verified its exact persisted cancel_at.
  update public.memberships set checkout_setup_pending=false,checkout_expires_at=null,version=version+1,updated_at=clock_timestamp()
    where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create function public.abandon_billing_managed_checkout(p_user_id uuid,p_attempt uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or target.billing_stopping or target.checkout_setup_pending or target.checkout_session_pending or target.checkout_setup_started_at is not null
    or p_attempt is null or target.checkout_attempt is distinct from p_attempt or target.checkout_flow<>'managed' then raise exception 'managed checkout is unresolved' using errcode='P0001'; end if;
  -- Caller has verified the matching provider Checkout is expired, never merely
  -- inferred that its local lease expired. A complete session must be capped.
  update public.memberships set checkout_flow='setup_schedule',checkout_managed_terms=null,checkout_expires_at=null,checkout_cancel_at=null,
    version=version+1,updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create or replace function public.reserve_billing_checkout(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode='P0001'; end if;
  if target.billing_stopping then raise exception 'billing is stopping' using errcode='P0001'; end if;
  if target.checkout_setup_pending or target.checkout_session_pending then raise exception 'billing setup outcome is unresolved' using errcode='P0001'; end if;
  if target.checkout_expires_at>clock_timestamp() then return to_jsonb(target); end if;
  if target.checkout_flow='managed' and target.checkout_managed_terms is not null and target.checkout_setup_started_at is null then raise exception 'managed checkout outcome is unresolved' using errcode='P0001'; end if;
  update public.memberships set checkout_attempt=gen_random_uuid(),checkout_expires_at=clock_timestamp()+interval '1 hour',
    checkout_setup_started_at=null,checkout_cycle_id=null,checkout_payment_count=null,stripe_schedule_id=null,
    checkout_flow='setup_schedule',checkout_cancel_at=null,checkout_managed_terms=null,checkout_consent_version=null,checkout_consented_at=null,checkout_session_id=null,checkout_session_pending=false,version=version+1,updated_at=clock_timestamp()
    where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

revoke all on function public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text) from public,anon,authenticated;
revoke all on function public.claim_billing_managed_cap(uuid,uuid,text,text,integer,timestamptz) from public,anon,authenticated;
revoke all on function public.resolve_billing_managed_cap(uuid,uuid,text,timestamptz,boolean) from public,anon,authenticated;
revoke all on function public.abandon_billing_managed_checkout(uuid,uuid) from public,anon,authenticated;
grant execute on function public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text) to service_role;
grant execute on function public.claim_billing_managed_cap(uuid,uuid,text,text,integer,timestamptz) to service_role;
grant execute on function public.resolve_billing_managed_cap(uuid,uuid,text,timestamptz,boolean) to service_role;
grant execute on function public.abandon_billing_managed_checkout(uuid,uuid) to service_role;


create function public.link_billing_managed_checkout(p_user_id uuid,p_attempt uuid,p_session_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  if p_session_id is null or length(p_session_id) not between 1 and 255 then raise exception 'invalid managed session' using errcode='22023'; end if;
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or p_attempt is null or target.checkout_attempt is distinct from p_attempt or target.checkout_flow<>'managed'
    or target.checkout_managed_terms is null or (target.checkout_session_id is not null and target.checkout_session_id<>p_session_id) then raise exception 'managed session identity changed' using errcode='P0001'; end if;
  if not target.checkout_session_pending and target.checkout_session_id=p_session_id then return to_jsonb(target); end if;
  update public.memberships set checkout_session_pending=false,checkout_session_id=p_session_id,version=version+1,updated_at=clock_timestamp()
    where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create or replace function public.finish_billing_stop(p_user_id uuid,p_attempt uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or not target.billing_stopping or target.checkout_setup_pending or target.checkout_session_pending
    or target.checkout_attempt is distinct from p_attempt then raise exception 'billing stop is unresolved or changed' using errcode='P0001'; end if;
  update public.memberships set billing_stopping=false,checkout_expires_at=null,
    payment_status=jsonb_build_object('state','canceled','updatedAt',clock_timestamp()),payment_status_version=payment_status_version+1,
    checkout_flow=case when checkout_flow='managed' and checkout_setup_started_at is null then 'setup_schedule' else checkout_flow end,
    checkout_managed_terms=case when checkout_setup_started_at is null then null else checkout_managed_terms end,
    version=version+1,updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end; $$;

create or replace function public.mark_billing_deleting(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.checkout_setup_pending or target.checkout_session_pending then raise exception 'billing setup outcome is unresolved' using errcode='P0001'; end if;
  if target.checkout_flow='managed' and target.checkout_managed_terms is not null and target.checkout_setup_started_at is null then raise exception 'managed checkout outcome is unresolved' using errcode='P0001'; end if;
  if target.checkout_expires_at>clock_timestamp() then raise exception 'checkout is still in progress; finish it or wait for its reservation to expire' using errcode='P0001'; end if;
  if not target.deleting then
    update public.memberships set deleting=true,version=version+1,updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  end if;
  return to_jsonb(target);
end; $$;
revoke all on function public.link_billing_managed_checkout(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.link_billing_managed_checkout(uuid,uuid,text) to service_role;
