-- Servicing status is independent of paid access. Only the service role may
-- write it; compare both versions so concurrent provider reads cannot overwrite
-- newer setup, stop, ledger, or recovery work.
alter table public.memberships
  add column payment_status jsonb,
  add column payment_status_version bigint not null default 0 check (payment_status_version >= 0);

-- A newly resolved setup must never inherit a previous subscription's stopped
-- or failed message before its first invoice webhook arrives.
create function public.reset_billing_payment_status() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if new.stripe_subscription_id is distinct from old.stripe_subscription_id then
    new.payment_status := jsonb_build_object('state', case when new.stripe_subscription_id is null then 'canceled' else 'pending' end, 'updatedAt', clock_timestamp());
    new.payment_status_version := old.payment_status_version + 1;
  end if;
  return new;
end;
$$;
create trigger billing_subscription_payment_status before update of stripe_subscription_id on public.memberships
  for each row execute function public.reset_billing_payment_status();
revoke all on function public.reset_billing_payment_status() from public, anon, authenticated;
grant execute on function public.reset_billing_payment_status() to service_role;

create function public.commit_billing_payment_status(
  p_user_id uuid, p_expected_version bigint, p_expected_status_version bigint, p_status jsonb
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare target public.memberships%rowtype;
begin
  if p_expected_version is null or p_expected_version < 0 or p_expected_status_version is null or p_expected_status_version < 0
     or p_status is null or jsonb_typeof(p_status) <> 'object'
     or not (p_status ? 'state')
     or (p_status->'state' <> 'null'::jsonb and (jsonb_typeof(p_status->'state') <> 'string' or p_status->>'state' not in ('pending','action_required','failed','canceled')))
     or (p_status ? 'invoiceId' and (jsonb_typeof(p_status->'invoiceId') <> 'string' or length(p_status->>'invoiceId') not between 1 and 255))
     or (p_status ? 'recoverable' and jsonb_typeof(p_status->'recoverable') <> 'boolean')
     or (p_status - array['state','invoiceId','recoverable','updatedAt']::text[]) <> '{}'::jsonb then
    raise exception 'invalid payment status' using errcode = '22023';
  end if;
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode = 'P0001'; end if;
  if target.version <> p_expected_version or target.payment_status_version <> p_expected_status_version then
    return jsonb_build_object('applied', false, 'row', to_jsonb(target));
  end if;
  update public.memberships set
    payment_status = p_status || jsonb_build_object('updatedAt', clock_timestamp()),
    payment_status_version = payment_status_version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return jsonb_build_object('applied', true, 'row', to_jsonb(target));
end;
$$;

-- Durable operator work, without raw events, payment URLs, card data or email.
-- A retry never creates a second alert. Operators acknowledge in their audited
-- service workflow; no public endpoint can read or clear alerts.
create table public.billing_alerts (
  event_id text primary key check (length(event_id) between 1 and 255),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('finalization_failed','early_fraud_warning')),
  object_id text not null check (length(object_id) between 1 and 255),
  created_at timestamptz not null default clock_timestamp(),
  acknowledged_at timestamptz
);
create index billing_alerts_pending on public.billing_alerts(created_at) where acknowledged_at is null;
alter table public.billing_alerts enable row level security;
revoke all on public.billing_alerts from public, anon, authenticated;
grant select, insert, update, delete on public.billing_alerts to service_role;

create function public.record_billing_alert(p_event_id text, p_user_id uuid, p_kind text, p_object_id text)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  insert into public.billing_alerts(event_id,user_id,kind,object_id) values(p_event_id,p_user_id,p_kind,p_object_id)
    on conflict (event_id) do nothing;
  if not exists (select 1 from public.billing_alerts where event_id=p_event_id and user_id=p_user_id and kind=p_kind and object_id=p_object_id) then
    raise exception 'billing alert identity changed' using errcode = '23505';
  end if;
end;
$$;
revoke all on function public.commit_billing_payment_status(uuid,bigint,bigint,jsonb) from public, anon, authenticated;
revoke all on function public.record_billing_alert(text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.commit_billing_payment_status(uuid,bigint,bigint,jsonb) to service_role;
grant execute on function public.record_billing_alert(text,uuid,text,text) to service_role;
