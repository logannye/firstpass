-- Explicit environment binding. Applying this migration leaves billing off.
-- No default row: an operator must bind a disposable sandbox or production DB.
create table public.billing_configuration (
  id boolean primary key default true check (id),
  mode text not null check (mode in ('test','live')),
  stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9_]+$'),
  created_at timestamptz not null default clock_timestamp()
);
alter table public.billing_configuration enable row level security;
revoke all on public.billing_configuration from public, anon, authenticated, service_role;
grant select on public.billing_configuration to service_role;

create function public.bind_billing_configuration(p_mode text,p_stripe_account_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare target public.billing_configuration%rowtype;
begin
  if p_mode is null or p_mode not in ('test','live') or p_stripe_account_id is null
    or p_stripe_account_id !~ '^acct_[A-Za-z0-9_]+$' then
    raise exception 'invalid billing binding' using errcode='22023';
  end if;
  insert into public.billing_configuration(id,mode,stripe_account_id)
    values(true,p_mode,p_stripe_account_id) on conflict(id) do nothing;
  select * into strict target from public.billing_configuration where id for update;
  if target.mode <> p_mode or target.stripe_account_id <> p_stripe_account_id then
    raise exception 'billing database is already bound' using errcode='P0001';
  end if;
  return to_jsonb(target);
end;
$$;
revoke all on function public.bind_billing_configuration(text,text) from public,anon,authenticated;
grant execute on function public.bind_billing_configuration(text,text) to service_role;

-- Read-only inspection. Future migration060000 adds status/alerts; until then
-- this deliberately reports those checks false.
create function public.billing_schema_health()
returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
select jsonb_build_object(
  'memberships',to_regclass('public.memberships') is not null,
  'billing_events',to_regclass('public.billing_events') is not null,
  'billing_configuration',to_regclass('public.billing_configuration') is not null,
  'billing_managed_mandates',to_regclass('public.billing_managed_mandates') is not null,
  'billing_alerts',to_regclass('public.billing_alerts') is not null,
  'payment_status',exists(select 1 from information_schema.columns where table_schema='public' and table_name='memberships' and column_name='payment_status'),
  'rpcs',jsonb_build_object(
    'ensure_billing_membership',to_regprocedure('public.ensure_billing_membership(uuid)') is not null,
    'commit_billing_state',to_regprocedure('public.commit_billing_state(uuid,bigint,jsonb,text)') is not null,
    'reserve_billing_checkout',to_regprocedure('public.reserve_billing_checkout(uuid)') is not null,
    'link_billing_provider',to_regprocedure('public.link_billing_provider(uuid,text,text,uuid)') is not null,
    'begin_billing_setup',to_regprocedure('public.begin_billing_setup(uuid,uuid)') is not null,
    'mark_billing_deleting',to_regprocedure('public.mark_billing_deleting(uuid)') is not null,
    'create_study_block_atomic',to_regprocedure('public.create_study_block_atomic(uuid,integer,integer,text[],integer)') is not null,
    'claim_billing_setup',to_regprocedure('public.claim_billing_setup(uuid,uuid,text,integer,bigint)') is not null,
    'resolve_billing_setup',to_regprocedure('public.resolve_billing_setup(uuid,uuid,text,integer,text,text,text,boolean)') is not null,
    'mark_billing_stopping',to_regprocedure('public.mark_billing_stopping(uuid)') is not null,
    'finish_billing_stop',to_regprocedure('public.finish_billing_stop(uuid,uuid)') is not null,
    'commit_billing_payment_status',to_regprocedure('public.commit_billing_payment_status(uuid,bigint,bigint,jsonb)') is not null,
    'record_billing_alert',to_regprocedure('public.record_billing_alert(text,uuid,text,text)') is not null,
    'prepare_billing_managed_checkout',to_regprocedure('public.prepare_billing_managed_checkout(uuid,uuid,text,integer,bigint,text)') is not null,
    'link_billing_managed_checkout',to_regprocedure('public.link_billing_managed_checkout(uuid,uuid,text)') is not null,
    'claim_billing_managed_cap',to_regprocedure('public.claim_billing_managed_cap(uuid,uuid,text,text,integer,timestamptz)') is not null,
    'resolve_billing_managed_cap',to_regprocedure('public.resolve_billing_managed_cap(uuid,uuid,text,timestamptz,boolean)') is not null,
    'abandon_billing_managed_checkout',to_regprocedure('public.abandon_billing_managed_checkout(uuid,uuid)') is not null
  )
);
$$;
revoke all on function public.billing_schema_health() from public,anon,authenticated;
grant execute on function public.billing_schema_health() to service_role;
