-- Renewing plans: full access paid for by the month or by the year, charged
-- again each period until the buyer cancels. This migration enables nothing.
-- The offer is a server setting (BILLING_RENEWING, off by default) and no
-- Stripe object is created here.
--
-- Like the one-payment purchase before it, a renewing plan has no payment cap
-- to enforce, so it is kept out of the capped machinery by construction.
-- Nothing below writes a managed checkout column on memberships (the only
-- columns the billing_cap_jobs trigger watches) or calls
-- assert_billing_purchase_health(). So a renewing plan can never create a cap
-- job or reach the recovery worker, and the purchase-health gate being closed
-- does not stop one. test/database/renewing.test.mjs holds each of those
-- statements.
--
-- One thing does reach the gate, on purpose: a first payment Stripe reports
-- as paid that a check here refuses. The server records it as a billing alert
-- of its own kind (renewing_unconfirmed), through the existing
-- record_billing_alert, so the owner hears of money taken with nothing
-- granted (docs/BILLING_INCIDENTS.md). A purchase that goes through records
-- no alert.
--
-- Entitlement stays where it was: memberships.state, written only through
-- commit_billing_state. Each paid invoice of a renewing plan is one pass in
-- that state, for the period it paid for. The table here is the plan's own
-- record: what was agreed, which Checkout Session and subscription it became,
-- and what Stripe last said of that subscription.

create table public.billing_renewing_subscriptions (
  attempt uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- open: Checkout not finished. active: a subscription exists and has not
  -- ended. ended: that subscription is over. expired, failed: an attempt that
  -- never became a subscription.
  status text not null default 'open'
    check (status in ('open', 'active', 'ended', 'expired', 'failed')),
  -- What the buyer agreed to, fixed when the attempt was opened. A payment is
  -- checked against these, not against whatever the settings say later.
  plan text not null check (plan in ('monthly', 'annual')),
  terms_version text not null check (length(terms_version) between 1 and 100),
  amount_cents integer not null check (amount_cents > 0),
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9_]+$'),
  session_id text unique check (session_id is null or length(session_id) between 1 and 255),
  subscription_id text unique check (subscription_id is null or subscription_id ~ '^sub_[A-Za-z0-9_]+$'),
  consented_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  -- Set when the buyer finished Checkout with a payment method that settles
  -- later. Until that payment succeeds or fails the attempt keeps refusing
  -- another purchase of any kind, however old its lease is.
  pending_since timestamptz,
  -- Set once, from the database clock, when the subscription is first confirmed.
  started_at timestamptz,
  -- What Stripe last said of the subscription. Display and gating only: no
  -- access is ever granted from these three columns.
  provider_status text check (provider_status is null or provider_status in
    ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  current_period_end timestamptz,
  -- When set on an active plan, the buyer has cancelled: no further payment is
  -- taken and the subscription stops at this time.
  ends_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint renewing_activation check (
    (status in ('active', 'ended')) = (started_at is not null and subscription_id is not null and session_id is not null)
  ),
  constraint renewing_end check ((status = 'ended') = (ended_at is not null))
);
-- One attempt or plan at a time for an account.
create unique index billing_renewing_one_current on public.billing_renewing_subscriptions(user_id) where status in ('open', 'active');
create index billing_renewing_by_user on public.billing_renewing_subscriptions(user_id);

alter table public.billing_renewing_subscriptions enable row level security;
revoke all on public.billing_renewing_subscriptions from public, anon, authenticated, service_role;
-- The server reads the table. Every write goes through a function below.
grant select on public.billing_renewing_subscriptions to service_role;

-- Opens the account's one attempt, or returns the one already open. Taken
-- under the membership row lock, the same lock reserve_billing_checkout and
-- reserve_billing_one_payment take, so no two purchases of any kind can both
-- be opened.
create function public.reserve_billing_renewing(
  p_user_id uuid, p_plan text, p_terms_version text, p_amount_cents integer, p_price_id text
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  member public.memberships%rowtype;
  target public.billing_renewing_subscriptions%rowtype;
begin
  if p_plan is null or p_plan not in ('monthly', 'annual') then
    raise exception 'invalid renewing plan' using errcode = '22023';
  end if;
  perform public.ensure_billing_membership(p_user_id);
  select * into strict member from public.memberships where user_id = p_user_id for update;
  if member.deleting then raise exception 'account is being deleted' using errcode = 'P0001'; end if;
  -- A capped purchase in progress owns this account's Checkout: its lease, an
  -- unresolved session or setup, or a stop that is still being confirmed.
  if member.billing_stopping or member.checkout_setup_pending or member.checkout_session_pending
      or member.checkout_expires_at > clock_timestamp() then
    raise exception 'billing is already in progress' using errcode = 'P0001';
  end if;
  -- So does a one-payment purchase: one being paid, or one whose access runs.
  if exists (select 1 from public.billing_one_payment_purchases where user_id = p_user_id
      and ((status = 'open' and (expires_at > clock_timestamp() or pending_since is not null))
        or (status = 'paid' and access_until > clock_timestamp()))) then
    raise exception 'a one-payment purchase is in progress' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.billing_renewing_subscriptions where user_id = p_user_id and status = 'active') then
    raise exception 'a renewing plan is already active' using errcode = 'P0001';
  end if;
  select * into target from public.billing_renewing_subscriptions where user_id = p_user_id and status = 'open' for update;
  if found then
    return jsonb_build_object('created', false, 'purchase', to_jsonb(target), 'membership', to_jsonb(member));
  end if;
  insert into public.billing_renewing_subscriptions(user_id, plan, terms_version, amount_cents, price_id, expires_at)
  values (p_user_id, p_plan, p_terms_version, p_amount_cents, p_price_id, clock_timestamp() + interval '1 hour')
  returning * into target;
  return jsonb_build_object('created', true, 'purchase', to_jsonb(target), 'membership', to_jsonb(member));
end;
$$;

-- Binds the account to its Stripe customer the first time it buys this way.
-- An account that already has a customer keeps it.
create function public.link_billing_renewing_customer(p_user_id uuid, p_attempt uuid, p_customer_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  member public.memberships%rowtype;
begin
  if p_customer_id is null or p_customer_id !~ '^cus_[A-Za-z0-9_]+$' then
    raise exception 'invalid customer' using errcode = '22023';
  end if;
  select * into member from public.memberships where user_id = p_user_id for update;
  if not found or member.deleting then raise exception 'billing is not available' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.billing_renewing_subscriptions
      where attempt = p_attempt and user_id = p_user_id and status = 'open') then
    raise exception 'renewing attempt is not open' using errcode = 'P0001';
  end if;
  if member.stripe_customer_id is null then
    update public.memberships set stripe_customer_id = p_customer_id, version = version + 1, updated_at = clock_timestamp()
      where user_id = p_user_id returning * into member;
  elsif member.stripe_customer_id <> p_customer_id then
    raise exception 'customer is already linked' using errcode = 'P0001';
  end if;
  return to_jsonb(member);
end;
$$;

-- Records the Checkout Session an attempt became. Set once.
create function public.link_billing_renewing_session(p_user_id uuid, p_attempt uuid, p_session_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_renewing_subscriptions%rowtype;
begin
  if p_session_id is null or length(p_session_id) not between 1 and 255 then
    raise exception 'invalid session' using errcode = '22023';
  end if;
  select * into target from public.billing_renewing_subscriptions where attempt = p_attempt and user_id = p_user_id for update;
  if not found then raise exception 'renewing attempt is unknown' using errcode = 'P0001'; end if;
  if target.session_id is not null then
    if target.session_id <> p_session_id then raise exception 'renewing session changed' using errcode = 'P0001'; end if;
    return to_jsonb(target);
  end if;
  if target.status <> 'open' then raise exception 'renewing attempt is not open' using errcode = 'P0001'; end if;
  update public.billing_renewing_subscriptions set session_id = p_session_id, updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- Marks an open attempt whose Checkout is complete and whose first payment
-- has not settled yet. Set once; any other attempt is returned as it is.
create function public.hold_billing_renewing(p_attempt uuid, p_session_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_renewing_subscriptions%rowtype;
begin
  select * into target from public.billing_renewing_subscriptions where attempt = p_attempt for update;
  if not found then raise exception 'renewing attempt is unknown' using errcode = 'P0001'; end if;
  if p_session_id is null or target.session_id is distinct from p_session_id then
    raise exception 'renewing session changed' using errcode = 'P0001';
  end if;
  if target.status = 'open' and target.pending_since is null then
    update public.billing_renewing_subscriptions set pending_since = clock_timestamp(), updated_at = clock_timestamp()
      where attempt = p_attempt returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

-- Records the subscription a finished Checkout created. The first call fixes
-- the subscription and started_at; every later call for the same subscription
-- returns the row as it is, and a different subscription is refused. An
-- attempt closed as expired or failed whose Checkout nevertheless completed
-- is honored: the buyer paid.
create function public.activate_billing_renewing(p_attempt uuid, p_session_id text, p_subscription_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_renewing_subscriptions%rowtype;
begin
  if p_session_id is null or p_subscription_id is null or p_subscription_id !~ '^sub_[A-Za-z0-9_]+$' then
    raise exception 'invalid renewing subscription' using errcode = '22023';
  end if;
  select * into target from public.billing_renewing_subscriptions where attempt = p_attempt for update;
  if not found then raise exception 'renewing attempt is unknown' using errcode = 'P0001'; end if;
  if target.session_id is distinct from p_session_id then
    raise exception 'renewing session changed' using errcode = 'P0001';
  end if;
  if target.subscription_id is not null then
    if target.subscription_id <> p_subscription_id then
      raise exception 'renewing identity changed' using errcode = 'P0001';
    end if;
    return to_jsonb(target);
  end if;
  update public.billing_renewing_subscriptions set status = 'active', subscription_id = p_subscription_id,
    started_at = date_trunc('milliseconds', clock_timestamp()), updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- Records what Stripe now says of an activated plan's subscription: its
-- status, the end of the period it is in, when it will stop if the buyer has
-- cancelled, and whether it is over. Over is terminal: an ended plan is
-- returned as it is, and a late report cannot reopen it. The period end never
-- moves backwards. Nothing here grants or removes access.
create function public.sync_billing_renewing(
  p_attempt uuid, p_subscription_id text, p_provider_status text,
  p_current_period_end timestamptz, p_ends_at timestamptz, p_ended boolean
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_renewing_subscriptions%rowtype;
begin
  if p_subscription_id is null or p_provider_status is null or p_ended is null then
    raise exception 'invalid renewing report' using errcode = '22023';
  end if;
  select * into target from public.billing_renewing_subscriptions where attempt = p_attempt for update;
  if not found then raise exception 'renewing attempt is unknown' using errcode = 'P0001'; end if;
  if target.subscription_id is distinct from p_subscription_id then
    raise exception 'renewing identity changed' using errcode = 'P0001';
  end if;
  if target.status = 'ended' then return to_jsonb(target); end if;
  update public.billing_renewing_subscriptions set
    status = case when p_ended then 'ended' else 'active' end,
    provider_status = p_provider_status,
    current_period_end = greatest(current_period_end, p_current_period_end),
    ends_at = case when p_ended then coalesce(ends_at, p_ends_at) else p_ends_at end,
    ended_at = case when p_ended then date_trunc('milliseconds', clock_timestamp()) else null end,
    updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- Closes an attempt that will not become a subscription: its Checkout Session
-- expired, or a delayed first payment failed. Never closes an activated plan.
create function public.close_billing_renewing(p_attempt uuid, p_status text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_renewing_subscriptions%rowtype;
begin
  if p_status is null or p_status not in ('expired', 'failed') then
    raise exception 'invalid renewing outcome' using errcode = '22023';
  end if;
  select * into target from public.billing_renewing_subscriptions where attempt = p_attempt for update;
  if not found then raise exception 'renewing attempt is unknown' using errcode = 'P0001'; end if;
  if target.status in ('expired', 'failed') then return to_jsonb(target); end if;
  if target.status <> 'open' then raise exception 'renewing plan is activated' using errcode = 'P0001'; end if;
  update public.billing_renewing_subscriptions set status = p_status, updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- What the preflight reads before the renewing offer is switched on.
create function public.billing_renewing_schema_health() returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'subscriptions', to_regclass('public.billing_renewing_subscriptions') is not null,
    'rpcs', jsonb_build_object(
      'reserve_billing_renewing', to_regprocedure('public.reserve_billing_renewing(uuid,text,text,integer,text)') is not null,
      'link_billing_renewing_customer', to_regprocedure('public.link_billing_renewing_customer(uuid,uuid,text)') is not null,
      'link_billing_renewing_session', to_regprocedure('public.link_billing_renewing_session(uuid,uuid,text)') is not null,
      'hold_billing_renewing', to_regprocedure('public.hold_billing_renewing(uuid,text)') is not null,
      'activate_billing_renewing', to_regprocedure('public.activate_billing_renewing(uuid,text,text)') is not null,
      'sync_billing_renewing', to_regprocedure('public.sync_billing_renewing(uuid,text,text,timestamptz,timestamptz,boolean)') is not null,
      'close_billing_renewing', to_regprocedure('public.close_billing_renewing(uuid,text)') is not null
    ),
    'unconfirmed_alert', exists(select 1 from pg_constraint where conrelid = 'public.billing_alerts'::regclass
      and conname = 'billing_alerts_kind_check' and contype = 'c' and pg_get_constraintdef(oid) like '%renewing_unconfirmed%')
  );
$$;

revoke all on function public.reserve_billing_renewing(uuid, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.link_billing_renewing_customer(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.link_billing_renewing_session(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.hold_billing_renewing(uuid, text) from public, anon, authenticated;
revoke all on function public.activate_billing_renewing(uuid, text, text) from public, anon, authenticated;
revoke all on function public.sync_billing_renewing(uuid, text, text, timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.close_billing_renewing(uuid, text) from public, anon, authenticated;
revoke all on function public.billing_renewing_schema_health() from public, anon, authenticated;
grant execute on function public.reserve_billing_renewing(uuid, text, text, integer, text) to service_role;
grant execute on function public.link_billing_renewing_customer(uuid, uuid, text) to service_role;
grant execute on function public.link_billing_renewing_session(uuid, uuid, text) to service_role;
grant execute on function public.hold_billing_renewing(uuid, text) to service_role;
grant execute on function public.activate_billing_renewing(uuid, text, text) to service_role;
grant execute on function public.sync_billing_renewing(uuid, text, text, timestamptz, timestamptz, boolean) to service_role;
grant execute on function public.close_billing_renewing(uuid, text) to service_role;
grant execute on function public.billing_renewing_schema_health() to service_role;

-- The two earlier purchases must not be opened on top of a renewing plan.
-- Each body is replaced in place, so the function keeps its identity, owner
-- and grants, and with no renewing row for the account the added check finds
-- nothing and the reservation is the one it always was.
create or replace function public.reserve_billing_checkout(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform public.assert_billing_purchase_health();
  perform public.ensure_billing_membership(p_user_id);
  perform 1 from public.memberships where user_id = p_user_id for update;
  if exists (select 1 from public.billing_one_payment_purchases where user_id = p_user_id
      and ((status = 'open' and (expires_at > clock_timestamp() or pending_since is not null))
        or (status = 'paid' and access_until > clock_timestamp()))) then
    raise exception 'a one-payment purchase is in progress' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.billing_renewing_subscriptions where user_id = p_user_id
      and (status = 'active' or (status = 'open' and (expires_at > clock_timestamp() or pending_since is not null)))) then
    raise exception 'a renewing plan is in progress' using errcode = 'P0001';
  end if;
  return public.reserve_billing_checkout_before_health(p_user_id);
end;
$$;

create or replace function public.reserve_billing_one_payment(
  p_user_id uuid, p_terms_version text, p_amount_cents integer, p_access_days integer, p_price_id text
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  member public.memberships%rowtype;
  target public.billing_one_payment_purchases%rowtype;
begin
  perform public.ensure_billing_membership(p_user_id);
  select * into strict member from public.memberships where user_id = p_user_id for update;
  if member.deleting then raise exception 'account is being deleted' using errcode = 'P0001'; end if;
  -- A capped purchase in progress owns this account's Checkout: its lease, an
  -- unresolved session or setup, or a stop that is still being confirmed.
  if member.billing_stopping or member.checkout_setup_pending or member.checkout_session_pending
      or member.checkout_expires_at > clock_timestamp() then
    raise exception 'billing is already in progress' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.billing_renewing_subscriptions where user_id = p_user_id
      and (status = 'active' or (status = 'open' and (expires_at > clock_timestamp() or pending_since is not null)))) then
    raise exception 'a renewing plan is in progress' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.billing_one_payment_purchases
      where user_id = p_user_id and status = 'paid' and access_until > clock_timestamp()) then
    raise exception 'full access is already available' using errcode = 'P0001';
  end if;
  select * into target from public.billing_one_payment_purchases where user_id = p_user_id and status = 'open' for update;
  if found then
    return jsonb_build_object('created', false, 'purchase', to_jsonb(target), 'membership', to_jsonb(member));
  end if;
  insert into public.billing_one_payment_purchases(user_id, terms_version, amount_cents, access_days, price_id, expires_at)
  values (p_user_id, p_terms_version, p_amount_cents, p_access_days, p_price_id, clock_timestamp() + interval '1 hour')
  returning * into target;
  return jsonb_build_object('created', true, 'purchase', to_jsonb(target), 'membership', to_jsonb(member));
end;
$$;

-- The alert kind for a first payment taken and not confirmed. The four
-- earlier kinds are kept as they were.
alter table public.billing_alerts drop constraint billing_alerts_kind_check;
alter table public.billing_alerts add constraint billing_alerts_kind_check
  check (kind in ('finalization_failed', 'early_fraud_warning', 'managed_cap_violation', 'one_payment_unconfirmed', 'renewing_unconfirmed'));
