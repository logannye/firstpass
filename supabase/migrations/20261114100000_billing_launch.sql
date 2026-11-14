-- An immutable launch cutoff replaces a one-off founding batch as the access
-- boundary. No row is inserted here, no launch is scheduled, and billing stays
-- off until the operator explicitly configures a future cutoff and the app's
-- independently guarded offer setting permits it.
create table public.billing_launch (
  id boolean primary key default true check (id),
  starts_at timestamptz not null check (isfinite(starts_at)),
  configured_at timestamptz not null default clock_timestamp()
);
alter table public.billing_launch enable row level security;
revoke all on public.billing_launch from public, anon, authenticated, service_role;
grant select on public.billing_launch to service_role;

create function public.prevent_billing_launch_change()
returns trigger language plpgsql set search_path = pg_catalog
as $$ begin raise exception 'billing launch cutoff is immutable' using errcode='55000'; end; $$;
create trigger billing_launch_immutable before update or delete on public.billing_launch
for each row execute function public.prevent_billing_launch_change();
revoke all on function public.prevent_billing_launch_change() from public, anon, authenticated, service_role;

create function public.configure_billing_launch(p_starts_at timestamptz)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare target public.billing_launch%rowtype;
begin
  if p_starts_at is null or not isfinite(p_starts_at) or date_trunc('milliseconds', p_starts_at) <> p_starts_at then
    raise exception 'invalid billing launch cutoff' using errcode='22023';
  end if;
  select * into target from public.billing_launch where id;
  if not found then
    if p_starts_at <= clock_timestamp() then
      raise exception 'initial billing launch cutoff must be in the future' using errcode='22023';
    end if;
    insert into public.billing_launch(id,starts_at) values(true,p_starts_at) on conflict(id) do nothing;
    select * into strict target from public.billing_launch where id;
  end if;
  if target.starts_at <> p_starts_at then
    raise exception 'billing launch cutoff is already configured' using errcode='55000';
  end if;
  return to_jsonb(target);
end; $$;
revoke all on function public.configure_billing_launch(timestamptz) from public,anon,authenticated;
grant execute on function public.configure_billing_launch(timestamptz) to service_role;

create function public.ensure_billing_launch_membership(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  cutoff timestamptz;
  observed_at timestamptz := clock_timestamp();
  created_at timestamptz;
  target public.memberships%rowtype;
  grant_id text := 'founding-launch:' || p_user_id::text;
  expected_grant jsonb;
  matching_grants jsonb;
begin
  -- A caller cannot supply a clock, account creation date, grant duration, or
  -- grant identity. Lock the account against deletion while materializing it.
  select u.created_at into strict created_at from auth.users u where u.id=p_user_id for key share;
  if created_at is null or not isfinite(created_at) then
    raise exception 'account creation date is unavailable' using errcode='22023';
  end if;
  select starts_at into cutoff from public.billing_launch where id;
  observed_at := clock_timestamp();
  if cutoff is null or observed_at < cutoff then
    select * into target from public.memberships where user_id=p_user_id;
    return jsonb_build_object('configured',cutoff is not null,'launched',false,
      'startsAt',cutoff,'evaluatedAt',observed_at,'row',case when target.user_id is null then null else to_jsonb(target) end);
  end if;
  perform public.ensure_billing_membership(p_user_id);
  select * into strict target from public.memberships where user_id=p_user_id for update;
  observed_at := clock_timestamp();
  if target.deleting then
    raise exception 'account deletion is in progress' using errcode='P0001';
  end if;
  if created_at < cutoff then
    expected_grant := jsonb_build_object('id',grant_id,'source','founding',
      'startsAt',to_char(cutoff at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'expiresAt',to_char((cutoff + interval '8760 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
    select coalesce(jsonb_agg(g),'[]'::jsonb) into matching_grants
      from jsonb_array_elements(target.state->'grants') g where g->>'id'=grant_id;
    if jsonb_array_length(matching_grants)=0 then
      update public.memberships
        set state=jsonb_set(state,'{grants}',(state->'grants') || jsonb_build_array(expected_grant)),
            version=version+1,updated_at=clock_timestamp()
        where user_id=p_user_id returning * into target;
    elsif jsonb_array_length(matching_grants) <> 1 or matching_grants->0 <> expected_grant then
      raise exception 'founding grant does not match the immutable launch' using errcode='55000';
    end if;
  end if;
  return jsonb_build_object('configured',true,'launched',true,'startsAt',cutoff,
    'evaluatedAt',observed_at,'row',to_jsonb(target));
end; $$;
revoke all on function public.ensure_billing_launch_membership(uuid) from public,anon,authenticated;
grant execute on function public.ensure_billing_launch_membership(uuid) to service_role;
