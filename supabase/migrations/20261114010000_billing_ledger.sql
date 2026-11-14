-- Private billing state. This migration does not enable billing or create a
-- Stripe object. Only the server may read or change these tables. The pure
-- billing core validates the ledger before every compare-and-swap write.
create function public.billing_state_shape_valid(value jsonb)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select (
    jsonb_typeof(value) = 'object'
    and jsonb_typeof(value -> 'cycles') = 'array'
    and jsonb_typeof(value -> 'invoices') = 'array'
    and jsonb_typeof(value -> 'grants') = 'array'
  ) is true;
$$;

create table public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version bigint not null default 0 check (version >= 0),
  state jsonb not null default '{"cycles":[],"invoices":[],"grants":[]}'::jsonb
    constraint valid_billing_state check (public.billing_state_shape_valid(state)),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  checkout_attempt uuid,
  checkout_expires_at timestamptz,
  deleting boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  constraint checkout_reservation_pair check (checkout_attempt is not null or checkout_expires_at is null)
);

-- Events and invoice identities are distinct. Event IDs suppress one delivery;
-- terminal invoice records remain in state to suppress a different paid event
-- for an invoice already refunded or disputed. Refunds never delete that record.
create table public.billing_events (
  event_id text primary key check (length(event_id) between 1 and 255),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);
create index billing_events_by_user on public.billing_events(user_id);

alter table public.memberships enable row level security;
alter table public.billing_events enable row level security;
revoke all on public.memberships, public.billing_events from public, anon, authenticated;
grant select, insert, update, delete on public.memberships, public.billing_events to service_role;
revoke all on function public.billing_state_shape_valid(jsonb) from public, anon, authenticated;
grant execute on function public.billing_state_shape_valid(jsonb) to service_role;

create function public.ensure_billing_membership(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
begin
  insert into public.memberships (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into strict target from public.memberships where user_id = p_user_id;
  return to_jsonb(target);
end;
$$;

create function public.commit_billing_state(
  p_user_id uuid,
  p_expected_version bigint,
  p_state jsonb,
  p_event_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
  event_owner uuid;
begin
  if p_expected_version is null or p_expected_version < 0 then
    raise exception 'invalid billing version' using errcode = '22023';
  end if;
  if not public.billing_state_shape_valid(p_state) then
    raise exception 'invalid billing state' using errcode = '22023';
  end if;
  if p_event_id is not null and length(p_event_id) not between 1 and 255 then
    raise exception 'invalid billing event identity' using errcode = '22023';
  end if;
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then
    raise exception 'account deletion is in progress' using errcode = 'P0001';
  end if;
  if p_event_id is not null then
    select user_id into event_owner from public.billing_events where event_id = p_event_id;
    if found then
      if event_owner <> p_user_id then
        raise exception 'billing event belongs to another account' using errcode = '23505';
      end if;
      return jsonb_build_object('applied', false, 'duplicate', true, 'row', to_jsonb(target));
    end if;
  end if;
  if target.version <> p_expected_version then
    return jsonb_build_object('applied', false, 'duplicate', false, 'row', to_jsonb(target));
  end if;
  update public.memberships
    set state = p_state, version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  if p_event_id is not null then
    insert into public.billing_events(event_id, user_id) values (p_event_id, p_user_id);
  end if;
  return jsonb_build_object('applied', true, 'duplicate', false, 'row', to_jsonb(target));
end;
$$;

-- A short reservation supplies a stable key for Stripe idempotency. Creating
-- another attempt does not mean another payment: the server must first inspect
-- any existing subscription and use the core's remaining-payment decision.
create function public.reserve_billing_checkout(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then
    raise exception 'account deletion is in progress' using errcode = 'P0001';
  end if;
  if target.checkout_expires_at is not null and target.checkout_expires_at > clock_timestamp() then
    return to_jsonb(target);
  end if;
  update public.memberships set
    checkout_attempt = gen_random_uuid(), checkout_expires_at = clock_timestamp() + interval '1 hour',
    version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

create function public.link_billing_provider(
  p_user_id uuid,
  p_customer_id text default null,
  p_subscription_id text default null,
  p_attempt uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
begin
  if (p_customer_id is not null and length(p_customer_id) not between 1 and 255)
     or (p_subscription_id is not null and length(p_subscription_id) not between 1 and 255) then
    raise exception 'invalid payment provider identity' using errcode = '22023';
  end if;
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then
    raise exception 'account deletion is in progress' using errcode = 'P0001';
  end if;
  if p_attempt is not null and target.checkout_attempt is distinct from p_attempt then
    raise exception 'checkout reservation changed or expired' using errcode = 'P0001';
  end if;
  if p_customer_id is not null and target.stripe_customer_id is not null and target.stripe_customer_id <> p_customer_id then
    raise exception 'payment customer identity changed' using errcode = 'P0001';
  end if;
  if coalesce(p_customer_id, target.stripe_customer_id) is not distinct from target.stripe_customer_id
     and coalesce(p_subscription_id, target.stripe_subscription_id) is not distinct from target.stripe_subscription_id then
    return to_jsonb(target);
  end if;
  if p_attempt is not null and (
    target.checkout_expires_at is null or target.checkout_expires_at <= clock_timestamp()
  ) then
    raise exception 'checkout reservation changed or expired' using errcode = 'P0001';
  end if;
  update public.memberships set
    stripe_customer_id = coalesce(p_customer_id, stripe_customer_id),
    stripe_subscription_id = coalesce(p_subscription_id, stripe_subscription_id),
    checkout_expires_at = case when p_subscription_id is not null then null else checkout_expires_at end,
    version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

-- Taking a provider setup lease and checking deletion share the membership
-- lock. The webhook must take this lease before creating a subscription. An
-- expired or superseded checkout cannot restart that work. The remote operation
-- must finish inside the lease; its provider idempotency key remains the attempt.
create function public.begin_billing_setup(p_user_id uuid, p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.deleting then
    raise exception 'account deletion is in progress' using errcode = 'P0001';
  end if;
  if p_attempt is not null and target.checkout_attempt = p_attempt
     and target.checkout_expires_at is null and target.stripe_subscription_id is not null then
    return to_jsonb(target);
  end if;
  if p_attempt is null or target.checkout_attempt is distinct from p_attempt
     or target.checkout_expires_at is null or target.checkout_expires_at <= clock_timestamp() then
    raise exception 'checkout reservation changed or expired' using errcode = 'P0001';
  end if;
  update public.memberships set
    checkout_expires_at = greatest(checkout_expires_at, clock_timestamp() + interval '5 minutes'),
    version = version + 1, updated_at = clock_timestamp()
    where user_id = p_user_id returning * into target;
  return to_jsonb(target);
end;
$$;

-- A failed provider cancellation leaves this flag set. Retrying deletion can
-- continue cancellation, while checkout and ledger mutations remain refused.
-- The deletion action also expires outstanding hosted Checkout sessions.
create function public.mark_billing_deleting(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target public.memberships%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id = p_user_id for update;
  if target.checkout_expires_at is not null and target.checkout_expires_at > clock_timestamp() then
    raise exception 'checkout is still in progress; finish it or wait for its reservation to expire' using errcode = 'P0001';
  end if;
  if not target.deleting then
    update public.memberships set deleting = true, version = version + 1, updated_at = clock_timestamp()
      where user_id = p_user_id returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

revoke all on function public.ensure_billing_membership(uuid) from public, anon, authenticated;
revoke all on function public.commit_billing_state(uuid, bigint, jsonb, text) from public, anon, authenticated;
revoke all on function public.reserve_billing_checkout(uuid) from public, anon, authenticated;
revoke all on function public.link_billing_provider(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.begin_billing_setup(uuid, uuid) from public, anon, authenticated;
revoke all on function public.mark_billing_deleting(uuid) from public, anon, authenticated;
grant execute on function public.ensure_billing_membership(uuid) to service_role;
grant execute on function public.commit_billing_state(uuid, bigint, jsonb, text) to service_role;
grant execute on function public.reserve_billing_checkout(uuid) to service_role;
grant execute on function public.link_billing_provider(uuid, text, text, uuid) to service_role;
grant execute on function public.begin_billing_setup(uuid, uuid) to service_role;
grant execute on function public.mark_billing_deleting(uuid) to service_role;
