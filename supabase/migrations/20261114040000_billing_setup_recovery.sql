-- A remote create can succeed after its response is lost. Preserve that
-- uncertainty beyond the short Checkout lease: neither another purchase nor
-- account deletion may discard an unresolved creation attempt.
alter table public.memberships
  add column billing_stopping boolean not null default false,
  add column checkout_setup_pending boolean not null default false,
  add column checkout_setup_started_at timestamptz,
  add column checkout_cycle_id text,
  add column checkout_payment_count smallint,
  add column stripe_schedule_id text unique,
  add constraint billing_setup_terms check (
    (checkout_setup_started_at is null and checkout_cycle_id is null and checkout_payment_count is null and not checkout_setup_pending)
    or (checkout_setup_started_at is not null and checkout_attempt is not null
      and checkout_cycle_id is not null and length(checkout_cycle_id) between 1 and 255
      and checkout_payment_count is not null and checkout_payment_count between 1 and 4)
  );

create or replace function public.reserve_billing_checkout(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode = 'P0001'; end if;
  if target.billing_stopping then raise exception 'billing stop is in progress' using errcode = 'P0001'; end if;
  if target.checkout_setup_pending then raise exception 'billing setup outcome is unresolved' using errcode = 'P0001'; end if;
  if target.checkout_expires_at > clock_timestamp() then return to_jsonb(target); end if;
  update public.memberships set checkout_attempt = gen_random_uuid(),
    checkout_expires_at = clock_timestamp() + interval '1 hour',
    checkout_setup_started_at = null, checkout_cycle_id = null, checkout_payment_count = null,
    stripe_schedule_id = null, version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

-- Only the first successful claimant can issue schedules.create. A replay
-- receives claimed=false and must look for that attempt's existing schedule.
create function public.claim_billing_setup(
  p_user_id uuid, p_attempt uuid, p_cycle_id text, p_payments integer, p_expected_version bigint
)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  if p_cycle_id is null or length(p_cycle_id) not between 1 and 255
    or p_payments is null or p_payments not between 1 and 4
    or p_expected_version is null or p_expected_version < 0 then
    raise exception 'invalid billing setup terms' using errcode = '22023';
  end if;
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode = 'P0001'; end if;
  if target.billing_stopping then raise exception 'billing stop is in progress' using errcode = 'P0001'; end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt then
    raise exception 'checkout reservation changed or expired' using errcode = 'P0001';
  end if;
  if target.checkout_setup_started_at is not null then
    if target.checkout_cycle_id <> p_cycle_id or target.checkout_payment_count <> p_payments then
      raise exception 'billing setup terms changed' using errcode = 'P0001';
    end if;
    return jsonb_build_object('claimed', false, 'row', to_jsonb(target));
  end if;
  if target.checkout_expires_at is null or target.checkout_expires_at <= clock_timestamp() then
    raise exception 'checkout reservation changed or expired' using errcode = 'P0001';
  end if;
  if target.version <> p_expected_version then
    return jsonb_build_object('claimed', false, 'row', to_jsonb(target));
  end if;
  if target.stripe_customer_id is null or not exists (
    select 1 from jsonb_array_elements(target.state -> 'cycles') cycle where cycle ->> 'id' = p_cycle_id
  ) then raise exception 'billing setup has no owned customer or cycle' using errcode = 'P0001'; end if;
  update public.memberships set checkout_setup_pending = true,
    checkout_setup_started_at = clock_timestamp(), checkout_cycle_id = p_cycle_id,
    checkout_payment_count = p_payments, version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return jsonb_build_object('claimed', true, 'row', to_jsonb(target));
end;
$$;

-- The server has verified the existing provider schedule's owner, terms and
-- finite duration. This RPC can attach it after lease expiry, but never grants
-- permission to create a schedule and never replaces a different attempt.
create function public.resolve_billing_setup(
  p_user_id uuid, p_attempt uuid, p_cycle_id text, p_payments integer,
  p_customer_id text, p_schedule_id text, p_subscription_id text, p_terminal boolean default false
)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  if p_customer_id is null or length(p_customer_id) not between 1 and 255
    or p_schedule_id is null or length(p_schedule_id) not between 1 and 255
    or p_terminal is null or (p_subscription_id is null and not p_terminal)
    or (p_subscription_id is not null and length(p_subscription_id) not between 1 and 255) then
    raise exception 'invalid payment provider identity' using errcode = '22023';
  end if;
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode = 'P0001'; end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt
    or target.checkout_setup_started_at is null
    or target.checkout_cycle_id is distinct from p_cycle_id
    or target.checkout_payment_count is distinct from p_payments
    or target.stripe_customer_id is distinct from p_customer_id then
    raise exception 'billing setup identity or terms changed' using errcode = 'P0001';
  end if;
  if not target.checkout_setup_pending then
    if target.stripe_schedule_id = p_schedule_id and target.stripe_subscription_id is not distinct from p_subscription_id then
      return to_jsonb(target);
    end if;
    raise exception 'billing setup is already resolved' using errcode = 'P0001';
  end if;
  update public.memberships set stripe_schedule_id = p_schedule_id,
    stripe_subscription_id = p_subscription_id, checkout_setup_pending = false,
    checkout_expires_at = null, version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

create or replace function public.mark_billing_deleting(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.checkout_setup_pending then raise exception 'billing setup outcome is unresolved' using errcode = 'P0001'; end if;
  if target.checkout_expires_at > clock_timestamp() then
    raise exception 'checkout is still in progress; finish it or wait for its reservation to expire' using errcode = 'P0001';
  end if;
  if not target.deleting then
    update public.memberships set deleting = true, version = version + 1, updated_at = clock_timestamp()
      where user_id = p_user_id returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

revoke all on function public.claim_billing_setup(uuid, uuid, text, integer, bigint) from public, anon, authenticated;
revoke all on function public.resolve_billing_setup(uuid, uuid, text, integer, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.claim_billing_setup(uuid, uuid, text, integer, bigint) to service_role;
grant execute on function public.resolve_billing_setup(uuid, uuid, text, integer, text, text, text, boolean) to service_role;


-- Stopping billing is reversible at the product level, but its provider work
-- must finish before another checkout can begin. Unknown setup outcomes keep
-- this marker set across retries rather than reporting a successful stop.
create function public.mark_billing_stopping(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting then raise exception 'account deletion is in progress' using errcode='P0001'; end if;
  if not target.billing_stopping then
    update public.memberships set billing_stopping=true, version=version+1, updated_at=clock_timestamp()
      where user_id=p_user_id returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

create function public.finish_billing_stop(p_user_id uuid, p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or not target.billing_stopping or target.checkout_setup_pending
    or target.checkout_attempt is distinct from p_attempt then
    raise exception 'billing stop is unresolved or changed' using errcode='P0001';
  end if;
  update public.memberships set billing_stopping=false, checkout_expires_at=null,
    version=version+1, updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

create or replace function public.begin_billing_setup(p_user_id uuid, p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id=p_user_id for update;
  if target.deleting or target.billing_stopping then raise exception 'billing is stopping' using errcode='P0001'; end if;
  if p_attempt is not null and target.checkout_attempt=p_attempt and target.checkout_expires_at is null
    and (target.stripe_schedule_id is not null or target.stripe_subscription_id is not null) then return to_jsonb(target); end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt or target.checkout_expires_at is null
    or target.checkout_expires_at <= clock_timestamp() then raise exception 'checkout reservation changed or expired' using errcode='P0001'; end if;
  update public.memberships set checkout_expires_at=greatest(checkout_expires_at, clock_timestamp()+interval '5 minutes'),
    version=version+1, updated_at=clock_timestamp() where user_id=p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;
revoke all on function public.mark_billing_stopping(uuid) from public, anon, authenticated;
revoke all on function public.finish_billing_stop(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_billing_stopping(uuid) to service_role;
grant execute on function public.finish_billing_stop(uuid, uuid) to service_role;
