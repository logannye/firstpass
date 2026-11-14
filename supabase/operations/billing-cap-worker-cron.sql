-- OPERATOR ACTION, never part of automatic migrations. Review the target
-- project, deploy/rehearse the function, and populate these two Vault secrets
-- before running. This does not enable offers or configure billing_launch.
-- billing_cap_worker_url: https://<project-ref>.supabase.co/functions/v1/billing-cap-recovery
-- billing_cap_worker_token: the dedicated Edge invocation token (not a DB key)
-- See docs/BILLING_CAP_WORKER.md for deployment and rollback gates.
begin;
do $$
declare endpoint text; token text;
begin
  if to_regnamespace('cron') is null or to_regnamespace('net') is null or to_regclass('vault.decrypted_secrets') is null then
    raise exception 'enable reviewed pg_cron, pg_net and Vault extensions first';end if;
  if (select count(*) from vault.decrypted_secrets where name='billing_cap_worker_url')<>1 or
     (select count(*) from vault.decrypted_secrets where name='billing_cap_worker_token')<>1 then
    raise exception 'dedicated worker Vault configuration is missing or ambiguous';end if;
  select decrypted_secret into endpoint from vault.decrypted_secrets where name='billing_cap_worker_url';
  select decrypted_secret into token from vault.decrypted_secrets where name='billing_cap_worker_token';
  if endpoint is null or token is null or endpoint !~ '^https://[a-z0-9-]+\.supabase\.co/functions/v1/billing-cap-recovery$' or token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception 'invalid dedicated worker Vault configuration';end if;
  if not exists(select 1 from public.billing_cap_worker_health where id and healthy and coverage_complete
    and finished_at>=clock_timestamp()-interval '3 minutes' and finished_at<=clock_timestamp()) then
    raise exception 'a recent successful applying invocation is required before scheduling';end if;
end;
$$;
select cron.schedule('firstpass-billing-cap-recovery','* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='billing_cap_worker_url'),
    headers := jsonb_build_object('Content-Type','application/json','Authorization',
      'Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='billing_cap_worker_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 65000
  );
$job$);
commit;
