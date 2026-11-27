-- FirstPass US annual referral pilot. Access to these objects is server-only.
-- Payouts are fulfilled externally by an operator. No trigger changes billing.
create table public.annual_referral_invites (
  code uuid primary key default gen_random_uuid(),
  referrer uuid unique references auth.users(id) on delete set null
);
create table public.annual_referrals (
  id uuid primary key default gen_random_uuid(),
  buyer uuid unique references auth.users(id) on delete set null,
  code uuid not null references public.annual_referral_invites(code),
  claimed_at timestamptz not null default clock_timestamp(),
  slot smallint unique check (slot between 1 and 10),
  awarded_invoice text unique,
  declined_reason text check (declined_reason in ('payout_ineligible','self_referral','abuse')),
  check ((slot is null) = (awarded_invoice is null))
);
create table public.annual_referral_payouts (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null references public.annual_referrals(id),
  recipient text not null check (recipient in ('buyer','referrer')),
  amount_cents integer generated always as (case recipient when 'buyer' then 1000 else 2000 end) stored,
  started_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  provider_reference text unique check (length(provider_reference) between 1 and 160),
  unique (referral_id, recipient),
  check ((sent_at is null) = (provider_reference is null))
);
alter table public.annual_referral_invites enable row level security;
alter table public.annual_referrals enable row level security;
alter table public.annual_referral_payouts enable row level security;
revoke all on public.annual_referral_invites, public.annual_referrals, public.annual_referral_payouts
  from public, anon, authenticated, service_role;

-- If the window ends on a Friday, the buyer has the full fourteen days through
-- the original payment time. For other weekdays the Friday starts at Pacific midnight.
create function public.annual_referral_due(p_paid_at timestamptz)
returns timestamptz language sql immutable strict set search_path = pg_catalog as $$
  with t as (select p_paid_at + interval '336 hours' as refund_end),
  local_date as (select refund_end, (refund_end at time zone 'America/Los_Angeles')::date as d from t)
  select greatest(refund_end, (d + (5 - extract(isodow from d)::int + 7) % 7)::timestamp
    at time zone 'America/Los_Angeles') from local_date
$$;

-- An invoice becomes evidence only after the billing code verified the exact
-- price, subscription, initial invoice, buyer, payment intent and charge. Prior
-- purchases count even if reversed. Grants and uncompleted attempts do not.
create view public.annual_referral_candidates as
select r.id, pay.item->>'id' as invoice_id, pay.paid_at, public.annual_referral_due(pay.paid_at) as due_at
from public.annual_referrals r
join public.annual_referral_invites i on i.code = r.code and i.referrer is not null
join public.memberships m on m.user_id = r.buyer and not m.deleting
cross join lateral (
  select item, (item->>'paidAt')::timestamptz as paid_at
  from jsonb_array_elements(coalesce(m.state->'passes','[]') || coalesce(m.state->'invoices','[]')) as payments(item)
  order by paid_at, item->>'id'
  limit 1
) pay
join public.billing_renewing_subscriptions s on s.user_id = r.buyer and s.attempt::text = pay.item->>'annualPurchaseAttempt'
where r.declined_reason is null and pay.item->>'kind' = 'renewing' and pay.item->>'status' = 'paid'
  and pay.item->>'partialRefund' is distinct from 'true'
  and s.plan = 'annual' and s.amount_cents = 9900 and s.subscription_id is not null
  and s.consented_at >= r.claimed_at
  and (r.awarded_invoice is null or r.awarded_invoice = pay.item->>'id');

-- Give the remaining slots to the earliest actual payments, irrespective of
-- who claimed a link first or which operator opens the list first. Once an
-- external transfer starts, its slot is retained, including after deletion.
create view public.annual_referral_queue as
with ranked as (
  select c.*, r.slot, row_number() over (partition by (r.slot is null) order by c.paid_at,c.invoice_id) as position
  from public.annual_referral_candidates c join public.annual_referrals r using(id)
)
select id, invoice_id, paid_at, due_at, slot,
  (slot is not null or position <= 10 - (select count(slot) from public.annual_referrals)) as in_pilot
from ranked;
revoke all on public.annual_referral_candidates, public.annual_referral_queue from public, anon, authenticated, service_role;

create function public.annual_referral_invite(p_referrer uuid)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare invite uuid;
begin
  if p_referrer is null then raise exception 'missing referrer'; end if;
  insert into public.annual_referral_invites(referrer) values(p_referrer)
    on conflict(referrer) do nothing;
  select code into strict invite from public.annual_referral_invites where referrer = p_referrer;
  return invite;
end $$;

create function public.annual_referral_available(p_code uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from public.annual_referral_invites where code = p_code and referrer is not null)
    and (select count(slot) from public.annual_referrals) +
      (select count(*) from public.annual_referral_queue where slot is null and in_pilot) < 10
$$;

create function public.claim_annual_referral(p_buyer uuid, p_code uuid)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare member public.memberships%rowtype; existing public.annual_referrals%rowtype; inviter uuid;
begin
  select referrer into inviter from public.annual_referral_invites where code = p_code;
  if inviter is null or p_buyer is null or inviter = p_buyer then return false; end if;
  perform public.ensure_billing_membership(p_buyer);
  select * into strict member from public.memberships where user_id = p_buyer for update;
  if member.deleting then return false; end if;
  select * into existing from public.annual_referrals where buyer = p_buyer;
  if found then
    if existing.code <> p_code or existing.declined_reason is not null then return false; end if;
    if exists(select 1 from public.annual_referral_queue where id = existing.id and in_pilot) then return true; end if;
    -- A saved invitation is not a reservation. Recheck capacity on a later
    -- checkout, including a retry of an open session. A different first
    -- purchase (or a reversed first invoice) cannot re-enter the promotion.
    return jsonb_array_length(coalesce(member.state->'passes','[]')) = 0
      and jsonb_array_length(member.state->'invoices') = 0
      and public.annual_referral_available(p_code);
  end if;
  if jsonb_array_length(coalesce(member.state->'passes','[]')) > 0
    or jsonb_array_length(member.state->'invoices') > 0
    or exists(select 1 from public.billing_renewing_subscriptions where user_id = p_buyer and status in ('open','active'))
    or not public.annual_referral_available(p_code) then return false; end if;
  insert into public.annual_referrals(buyer,code) values(p_buyer,p_code);
  return true;
end $$;

-- A read-only accounting list also shows payments in progress and payments
-- whose underlying purchase has since reversed; no personal addresses here.
create function public.list_annual_referrals()
returns table(referral uuid, invoice text, paid_at timestamptz, due_at timestamptz,
  status text, slot smallint, recipient text, amount_cents integer, payout uuid, sent_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select r.id, coalesce(q.invoice_id, r.awarded_invoice), q.paid_at, q.due_at,
    case when q.id is null then 'ineligible' when not q.in_pilot then 'waitlisted'
      when q.due_at > now() then 'pending' else 'due' end, r.slot, sides.recipient,
    case sides.recipient when 'buyer' then 1000 else 2000 end, p.id, p.sent_at
  from public.annual_referrals r left join public.annual_referral_queue q using(id)
  cross join (values('buyer'),('referrer')) sides(recipient)
  left join public.annual_referral_payouts p on p.referral_id = r.id and p.recipient = sides.recipient
  where q.id is not null or r.slot is not null
  order by q.paid_at nulls last, r.id, sides.recipient
$$;

-- One purchase at a time for the operator to verify US eligibility and
-- obtain the two destinations before locking a slot or issuing money.
create function public.review_annual_referral(p_referral uuid)
returns table(referral uuid, invoice text, buyer_contact text, referrer_contact text, due_at timestamptz, in_pilot boolean)
language sql stable security definer set search_path = pg_catalog, public as $$
  select q.id, q.invoice_id, buyer.email::text, inviter.email::text, q.due_at, q.in_pilot
  from public.annual_referral_queue q join public.annual_referrals r using(id)
  join public.annual_referral_invites i using(code)
  join auth.users buyer on buyer.id = r.buyer join auth.users inviter on inviter.id = i.referrer
  where q.id = p_referral
$$;

create function public.begin_annual_referral_payout(p_referral uuid, p_recipient text)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  claim public.annual_referrals%rowtype;
  candidate public.annual_referral_queue%rowtype;
  chosen integer;
  payout uuid;
begin
  if p_recipient is null or p_recipient not in ('buyer','referrer') then raise exception 'invalid recipient'; end if;
  -- Serialize slot assignments; also lock the buyer's billing row so a
  -- concurrent charge reversal is reflected before authorizing a transfer.
  perform pg_advisory_xact_lock(1129337410, 270200);
  select * into strict claim from public.annual_referrals where id = p_referral for update;
  perform 1 from public.memberships where user_id = claim.buyer for update;
  select * into candidate from public.annual_referral_queue where id = claim.id;
  if not found or not candidate.in_pilot or candidate.due_at > clock_timestamp() then
    raise exception 'referral is not eligible for payout'; end if;
  if claim.slot is null then
    select n into strict chosen from generate_series(1,10) n
      where not exists(select 1 from public.annual_referrals r where r.slot = n) order by n limit 1;
    update public.annual_referrals set slot = chosen, awarded_invoice = candidate.invoice_id where id = claim.id;
  end if;
  insert into public.annual_referral_payouts(referral_id,recipient) values(claim.id,p_recipient)
    on conflict(referral_id,recipient) do nothing returning id into payout;
  if payout is null then raise exception 'payout already started; inspect its existing record'; end if;
  return payout;
end $$;

-- Review genuine eligibility before money is sent. A declined claim never
-- re-enters the queue. A slot with any authorized payout is kept for audit.
create function public.decline_annual_referral(p_referral uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare previous text;
begin
  if p_reason is null or p_reason not in ('payout_ineligible','self_referral','abuse') then raise exception 'invalid reason'; end if;
  perform pg_advisory_xact_lock(1129337410, 270200);
  select declined_reason into strict previous from public.annual_referrals where id = p_referral for update;
  if previous is not null and previous <> p_reason then raise exception 'different reason already recorded'; end if;
  update public.annual_referrals set declined_reason = p_reason where id = p_referral and declined_reason is null;
  return true;
end $$;

-- Operator-only contact for ONE already-started reward. Use the member's
-- email to confirm their preferred destination. Support/provider references
-- are individual transfer IDs, never wallet credentials or bank details.
create function public.annual_referral_payout_detail(p_payout uuid)
returns table(payout uuid, recipient text, amount_cents integer, contact_email text,
  invoice text, eligible boolean, provider_reference text, sent_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select p.id, p.recipient, p.amount_cents, u.email::text, r.awarded_invoice,
    q.id is not null, p.provider_reference, p.sent_at
  from public.annual_referral_payouts p join public.annual_referrals r on r.id = p.referral_id
  join public.annual_referral_invites i on i.code = r.code
  left join auth.users u on u.id = case p.recipient when 'buyer' then r.buyer else i.referrer end
  left join public.annual_referral_queue q on q.id = r.id
  where p.id = p_payout
$$;

create function public.record_annual_referral_payout(p_payout uuid, p_reference text)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
declare previous text;
begin
  if p_reference is null or p_reference <> btrim(p_reference) or length(p_reference) not between 1 and 160
    then raise exception 'invalid transfer reference'; end if;
  select provider_reference into strict previous from public.annual_referral_payouts where id = p_payout for update;
  if previous is not null then
    if previous <> p_reference then raise exception 'payout already recorded with a different reference'; end if;
    return true;
  end if;
  -- Record money actually sent even if the charge subsequently reversed.
  update public.annual_referral_payouts set provider_reference = p_reference, sent_at = clock_timestamp() where id = p_payout;
  return true;
end $$;

revoke all on function public.annual_referral_due(timestamptz), public.annual_referral_invite(uuid),
  public.annual_referral_available(uuid), public.claim_annual_referral(uuid,uuid), public.list_annual_referrals(),
  public.begin_annual_referral_payout(uuid,text), public.annual_referral_payout_detail(uuid),
  public.review_annual_referral(uuid), public.decline_annual_referral(uuid,text), public.record_annual_referral_payout(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.annual_referral_invite(uuid), public.annual_referral_available(uuid),
  public.claim_annual_referral(uuid,uuid), public.list_annual_referrals(), public.begin_annual_referral_payout(uuid,text),
  public.annual_referral_payout_detail(uuid), public.review_annual_referral(uuid), public.decline_annual_referral(uuid,text), public.record_annual_referral_payout(uuid,text) to service_role;
