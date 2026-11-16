-- One-payment purchase of full access: one charge, then a fixed number of
-- days. This migration enables nothing. The offer is a server setting
-- (BILLING_ONE_PAYMENT, off by default) and no Stripe object is created here.
--
-- A one-payment purchase has no payment cap to enforce, so it is kept out of
-- the capped machinery by construction. Nothing below writes a managed
-- checkout column on memberships (the only columns the billing_cap_jobs
-- trigger watches) or calls assert_billing_purchase_health(). So a
-- one-payment purchase can never create a cap job or reach the recovery
-- worker, and the purchase-health gate being closed does not stop one.
-- test/database/one-payment.test.mjs holds each of those statements.
--
-- One thing does reach the gate, on purpose: a payment Stripe reports as paid
-- that a check here refuses. The server records it as a billing alert of its
-- own kind (one_payment_unconfirmed), through the existing
-- record_billing_alert. Like every unreviewed alert it turns
-- billing_purchase_health() unhealthy, which is what the outside monitor
-- reads, until the owner reviews it (docs/BILLING_INCIDENTS.md). A purchase
-- that goes through records no alert.
--
-- Entitlement stays where it was: memberships.state, written only through
-- commit_billing_state. The table here is the purchase record: what was
-- agreed, which Checkout Session and payment it became, and when it was paid.

create table public.billing_one_payment_purchases (
  attempt uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open'
    check (status in ('open', 'paid', 'refunded', 'disputed', 'expired', 'failed')),
  -- What the buyer agreed to, fixed when the attempt was opened. A payment is
  -- checked against these, not against whatever the settings say later.
  terms_version text not null check (length(terms_version) between 1 and 100),
  amount_cents integer not null check (amount_cents > 0),
  access_days integer not null check (access_days > 0),
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9_]+$'),
  session_id text unique check (session_id is null or length(session_id) between 1 and 255),
  payment_intent_id text unique check (payment_intent_id is null or length(payment_intent_id) between 1 and 255),
  charge_id text check (charge_id is null or length(charge_id) between 1 and 255),
  consented_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  -- Set once, from the database clock, when the payment is first confirmed.
  paid_at timestamptz,
  access_until timestamptz,
  reversed_at timestamptz,
  -- Set when the buyer finished Checkout with a payment method that settles
  -- later. Until that payment succeeds or fails the attempt keeps refusing
  -- another purchase of either kind, however old its lease is.
  pending_since timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint one_payment_settlement check (
    (status in ('paid', 'refunded', 'disputed'))
      = (paid_at is not null and access_until is not null and payment_intent_id is not null and session_id is not null)
  ),
  constraint one_payment_span check (access_until is null or access_until > paid_at),
  constraint one_payment_reversal check ((status in ('refunded', 'disputed')) = (reversed_at is not null))
);
-- One purchase attempt at a time for an account.
create unique index billing_one_payment_one_open on public.billing_one_payment_purchases(user_id) where status = 'open';
create index billing_one_payment_by_user on public.billing_one_payment_purchases(user_id);

alter table public.billing_one_payment_purchases enable row level security;
revoke all on public.billing_one_payment_purchases from public, anon, authenticated, service_role;
-- The server reads the table. Every write goes through a function below.
grant select on public.billing_one_payment_purchases to service_role;

-- Opens the account's one attempt, or returns the one already open. Taken
-- under the membership row lock, the same lock reserve_billing_checkout takes,
-- so a capped Checkout and a one-payment Checkout cannot both be opened.
create function public.reserve_billing_one_payment(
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

-- Binds the account to its Stripe customer the first time it buys this way.
-- An account that already has a customer keeps it.
create function public.link_billing_one_payment_customer(p_user_id uuid, p_attempt uuid, p_customer_id text)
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
  if not exists (select 1 from public.billing_one_payment_purchases
      where attempt = p_attempt and user_id = p_user_id and status = 'open') then
    raise exception 'one-payment attempt is not open' using errcode = 'P0001';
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
create function public.link_billing_one_payment_session(p_user_id uuid, p_attempt uuid, p_session_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_one_payment_purchases%rowtype;
begin
  if p_session_id is null or length(p_session_id) not between 1 and 255 then
    raise exception 'invalid session' using errcode = '22023';
  end if;
  select * into target from public.billing_one_payment_purchases where attempt = p_attempt and user_id = p_user_id for update;
  if not found then raise exception 'one-payment attempt is unknown' using errcode = 'P0001'; end if;
  if target.session_id is not null then
    if target.session_id <> p_session_id then raise exception 'one-payment session changed' using errcode = 'P0001'; end if;
    return to_jsonb(target);
  end if;
  if target.status <> 'open' then raise exception 'one-payment attempt is not open' using errcode = 'P0001'; end if;
  update public.billing_one_payment_purchases set session_id = p_session_id, updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- Marks an open attempt whose Checkout is complete and whose payment has not
-- settled yet. Set once; a settled or closed attempt is returned as it is.
create function public.hold_billing_one_payment(p_attempt uuid, p_session_id text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_one_payment_purchases%rowtype;
begin
  select * into target from public.billing_one_payment_purchases where attempt = p_attempt for update;
  if not found then raise exception 'one-payment attempt is unknown' using errcode = 'P0001'; end if;
  if p_session_id is null or target.session_id is distinct from p_session_id then
    raise exception 'one-payment session changed' using errcode = 'P0001';
  end if;
  if target.status = 'open' and target.pending_since is null then
    update public.billing_one_payment_purchases set pending_since = clock_timestamp(), updated_at = clock_timestamp()
      where attempt = p_attempt returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

-- Records a confirmed payment, or its full refund or dispute. The first call
-- fixes paid_at and access_until; every later call for the same payment
-- returns the same span, so a redelivered event cannot move or extend it. A
-- refund or dispute is terminal: a later "paid" cannot undo it.
create function public.settle_billing_one_payment(
  p_attempt uuid, p_session_id text, p_payment_intent_id text, p_charge_id text, p_status text
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_one_payment_purchases%rowtype;
  moment timestamptz := date_trunc('milliseconds', clock_timestamp());
  rank constant jsonb := '{"paid":0,"refunded":1,"disputed":2}';
begin
  if p_status is null or p_status not in ('paid', 'refunded', 'disputed') or p_session_id is null
      or p_payment_intent_id is null or length(p_payment_intent_id) not between 1 and 255 then
    raise exception 'invalid one-payment outcome' using errcode = '22023';
  end if;
  select * into target from public.billing_one_payment_purchases where attempt = p_attempt for update;
  if not found then raise exception 'one-payment attempt is unknown' using errcode = 'P0001'; end if;
  if target.session_id is distinct from p_session_id then
    raise exception 'one-payment session changed' using errcode = 'P0001';
  end if;
  if target.paid_at is null then
    -- The first confirmation. An attempt closed as expired or failed whose
    -- payment is nevertheless confirmed is honored: the buyer paid.
    update public.billing_one_payment_purchases set status = p_status, payment_intent_id = p_payment_intent_id,
      charge_id = p_charge_id, paid_at = moment, access_until = moment + access_days * interval '24 hours',
      reversed_at = case when p_status = 'paid' then null else moment end, updated_at = clock_timestamp()
      where attempt = p_attempt returning * into target;
    return to_jsonb(target);
  end if;
  if target.payment_intent_id <> p_payment_intent_id then
    raise exception 'one-payment identity changed' using errcode = 'P0001';
  end if;
  if (rank ->> p_status)::integer > (rank ->> target.status)::integer then
    update public.billing_one_payment_purchases set status = p_status, charge_id = coalesce(charge_id, p_charge_id),
      reversed_at = coalesce(reversed_at, moment), updated_at = clock_timestamp()
      where attempt = p_attempt returning * into target;
  end if;
  return to_jsonb(target);
end;
$$;

-- Closes an attempt that will not be paid: its Checkout Session expired, or a
-- delayed payment failed. Never closes a settled purchase.
create function public.close_billing_one_payment(p_attempt uuid, p_status text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  target public.billing_one_payment_purchases%rowtype;
begin
  if p_status is null or p_status not in ('expired', 'failed') then
    raise exception 'invalid one-payment outcome' using errcode = '22023';
  end if;
  select * into target from public.billing_one_payment_purchases where attempt = p_attempt for update;
  if not found then raise exception 'one-payment attempt is unknown' using errcode = 'P0001'; end if;
  if target.status in ('expired', 'failed') then return to_jsonb(target); end if;
  if target.status <> 'open' then raise exception 'one-payment purchase is settled' using errcode = 'P0001'; end if;
  update public.billing_one_payment_purchases set status = p_status, updated_at = clock_timestamp()
    where attempt = p_attempt returning * into target;
  return to_jsonb(target);
end;
$$;

-- What the preflight reads before the one-payment offer is switched on.
create function public.billing_one_payment_schema_health() returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  select jsonb_build_object(
    'purchases', to_regclass('public.billing_one_payment_purchases') is not null,
    'rpcs', jsonb_build_object(
      'reserve_billing_one_payment', to_regprocedure('public.reserve_billing_one_payment(uuid,text,integer,integer,text)') is not null,
      'link_billing_one_payment_customer', to_regprocedure('public.link_billing_one_payment_customer(uuid,uuid,text)') is not null,
      'link_billing_one_payment_session', to_regprocedure('public.link_billing_one_payment_session(uuid,uuid,text)') is not null,
      'settle_billing_one_payment', to_regprocedure('public.settle_billing_one_payment(uuid,text,text,text,text)') is not null,
      'close_billing_one_payment', to_regprocedure('public.close_billing_one_payment(uuid,text)') is not null,
      'hold_billing_one_payment', to_regprocedure('public.hold_billing_one_payment(uuid,text)') is not null
    ),
    'unconfirmed_alert', exists(select 1 from pg_constraint where conrelid = 'public.billing_alerts'::regclass
      and conname = 'billing_alerts_kind_check' and contype = 'c' and pg_get_constraintdef(oid) like '%one_payment_unconfirmed%')
  );
$$;

revoke all on function public.reserve_billing_one_payment(uuid, text, integer, integer, text) from public, anon, authenticated;
revoke all on function public.link_billing_one_payment_customer(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.link_billing_one_payment_session(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.settle_billing_one_payment(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.close_billing_one_payment(uuid, text) from public, anon, authenticated;
revoke all on function public.hold_billing_one_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.hold_billing_one_payment(uuid, text) to service_role;
revoke all on function public.billing_one_payment_schema_health() from public, anon, authenticated;
grant execute on function public.reserve_billing_one_payment(uuid, text, integer, integer, text) to service_role;
grant execute on function public.link_billing_one_payment_customer(uuid, uuid, text) to service_role;
grant execute on function public.link_billing_one_payment_session(uuid, uuid, text) to service_role;
grant execute on function public.settle_billing_one_payment(uuid, text, text, text, text) to service_role;
grant execute on function public.close_billing_one_payment(uuid, text) to service_role;
grant execute on function public.billing_one_payment_schema_health() to service_role;

-- The one change to the capped purchase: it must not be opened on top of a
-- one-payment purchase. The body is replaced in place, so the function keeps
-- its identity, owner and grants. The health check still runs first, exactly
-- as before; with no one-payment row for the account the added check finds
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
  return public.reserve_billing_checkout_before_health(p_user_id);
end;
$$;

-- The alert kind for a payment taken and not confirmed. The three earlier
-- kinds are kept as they were.
alter table public.billing_alerts drop constraint billing_alerts_kind_check;
alter table public.billing_alerts add constraint billing_alerts_kind_check
  check (kind in ('finalization_failed', 'early_fraud_warning', 'managed_cap_violation', 'one_payment_unconfirmed'));
