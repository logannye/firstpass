# Independent cap recovery worker

The Supabase Edge adapter and operator SQL are prepared for review. No function,
secret, or schedule was deployed as part of this change. New live purchases
remain disabled in application code. Recovery bounds ordinary outages when its
dependencies are available; Checkout still has an asynchronous interval before
the provider cap is written.

The function imports the same ownership, immutable-mandate, lease, invoice, and
cap-recovery code as the application. It cannot create a purchase. A missing
Checkout identity stays unresolved; it never creates a replacement. Each
invocation has a 60-second shared network deadline, 10-second Stripe requests,
no SDK network retries, a 55-second queue loop budget, and two-minute fenced
database leases. Limits are ceilings, not a completion guarantee. A timeout
leaves durable work for another invocation and does not renew a lease.

## Configuration

Set these only in the selected Supabase project's Edge secrets:

| Variable | Meaning |
| --- | --- |
| `BILLING_CAP_WORKER_TOKEN` | Dedicated random base64url token, 43–128 characters. It authorizes only this worker endpoint. |
| `BILLING_CAP_DATABASE_URL` | Exact `SUPABASE_URL` project origin, pinned separately to catch wrong-project deployment. |
| `BILLING_PROVIDER_MODE` | `test` or `live`; must match immutable DB/account binding and key. |
| `BILLING_INTEGRATION` | `managed_payments`. |
| `BILLING_ORIGIN` | Test site origin, or exactly `https://firstpassmd.com` in live mode. |
| `STRIPE_SECRET_KEY`, `STRIPE_ACCOUNT_ID`, `STRIPE_PRICE_ID` | Reviewed credential and matching account/product. Never pass them in a request. |
| `SUPABASE_SERVICE_ROLE_KEY` | Platform-provided server credential used only within the function. |
| `BILLING_CAP_WORKER_APPLY` | Defaults to `0`; `1` permits recovery writes. |
| `BILLING_CAP_WORKER_LIVE_SERVICING` | Defaults to `0`; live writes additionally require `1`. Does not enable new Checkout. |
| `BILLING_CAP_WORKER_BATCH_SIZE` | Maximum jobs per invocation, 1–100; defaults to 20. The elapsed-time budget can end a batch sooner. |

The `SUPABASE_URL` platform variable and pinned database URL must match. The
function independently checks the database billing binding and Stripe account
on every run. A live dry run is permitted; live applying requires both explicit
worker flags. The local CLI remains sandbox-only.

The endpoint accepts only authenticated `POST` requests with body `{}` and no
query string. It rejects request-supplied identities, modes, or applying flags.
It returns aggregate counts, never customer identifiers or provider errors.
An applying run with failed work or incomplete coverage returns 503. The
database heartbeat additionally retains unresolved manual-review incidents.

Unlinked preparation receives a one-minute grace before its first recovery
claim; provider linkage wakes it immediately. This avoids interpreting the
normal pre-Checkout interval as an unknown creation outcome. Due unresolved
jobs receive a one-minute priority head start; older verified scans eventually
outrank newly due pending work. Rehearse representative concurrent load and
provider rate limits before choosing batch sizes. A configuration value is not
evidence that every active purchase can be scanned within the health deadline.

## Deployment and scheduling gates

1. Run the Node unit suite, actual PostgreSQL recovery tests, and pinned Deno
   checks. Rehearse lost webhooks, timeouts, lease takeover, alert-storage failure,
   and cap removal with authorized sandbox customers. Prove the deployed
   credential can cancel without an unresolved human-approval request.
2. Deploy only `billing-cap-recovery` with JWT verification disabled and its
   dedicated-token authentication enabled. Do **not** run `supabase config push`;
   that command also affects the project's unrelated authentication settings.
   A targeted deployment uses `supabase functions deploy billing-cap-recovery
   --project-ref <reviewed-project-ref> --no-verify-jwt`. Review this target before
   running it. The function-specific `deno.json` pins both SDK versions.
3. Store the endpoint URL and the **dedicated invocation token** in Vault as
   `billing_cap_worker_url` and `billing_cap_worker_token`. Do not store the
   Stripe credential or database service key in the scheduling request.
4. Invoke the deployed function explicitly, first dry and then applying in the
   sandbox. Verify its aggregate response and database heartbeat. The scheduling
   SQL refuses to install until an applying invocation has produced a healthy,
   complete heartbeat in the last three minutes.
5. Review and explicitly execute
   `supabase/operations/billing-cap-worker-cron.sql`. It schedules one invocation
   per minute and is excluded from automatic schema migrations. Inspect
   `cron.job_run_details`, HTTP outcomes, and actual heartbeat coverage over
   multiple intervals. Cron execution alone does not prove function success.
6. Rehearse the independent Vercel monitor and admission circuit breaker, including
   a stopped worker and Supabase outage. Do not close these gates from a successful
   local fixture. No recovery or monitor can guarantee charging behavior during
   an arbitrarily long provider or infrastructure outage.

**Redeploy before a new consent version.** The function bundles
`lib/billing/terms.ts` and refuses a purchase whose recorded consent version it
does not list. When `PAYMENT_MANDATE_VERSION` changes, deploy this function from
the new revision first and the site second. In the other order the first
purchase under the new version goes to manual review, and one such job makes
`billing_purchase_health()` refuse every later Checkout. See
[the v3 record](CURRENCY_DISCLOSURE.md#one-screen-purchase-v3).

**The one-payment purchase is not this worker's.** Its wording has a version of
its own, `ONE_PAYMENT_TERMS_VERSION`, which this function does not list and
does not need to. A one-payment purchase has no payment cap, so it never
creates a `billing_cap_jobs` row and this function never reads one: turning
that offer on, or changing its wording version later, needs no redeploy here.
Do not add that version to `supportedPaymentMandate` to "make the worker know
it"; that list is for capped purchases only. The reasoning and the tests that
hold it are in [BILLING.md](BILLING.md#kept-apart-from-cap-recovery). The
function's import graph does reach the one-payment modules (through the shared
event code), so they are type-checked with it, and a build from a revision that
contains them behaves exactly as before.

For rollback, disable new purchases first and verify the circuit breaker, then
unschedule only the named job with
`select cron.unschedule('firstpass-billing-cap-recovery');`. Keep existing-purchase
servicing and operator incident handling available. Rotate the dedicated token
in both Edge secrets and Vault if it is exposed.

## Runtime evidence

Prebuilt Deno 2.9.6 type-checks the complete Edge entrypoint and runs the injected
recovery/authorization fixtures without network permission. This establishes
local runtime compatibility, not deployed Supabase reliability. The hosted Edge
runtime, credential permissions, scheduling, independent monitor, and incident
delivery still need an actual rehearsal before live activation.

Supabase documents [pg_cron/pg_net scheduling and Vault](https://supabase.com/docs/guides/functions/schedule-functions),
[function-specific dependency configuration and Node compatibility](https://supabase.com/docs/guides/functions/dependencies),
and [Edge runtime limits](https://supabase.com/docs/guides/functions/limits).
The scheduling documentation warns that database login roles can briefly read
headers in the pg_net request queue. That is why this adapter uses a narrow
invocation token instead of placing a database service credential in the queue.
Disabling platform JWT verification delegates authentication to
[the handler's mandatory credential check](https://supabase.com/docs/guides/functions/auth).
