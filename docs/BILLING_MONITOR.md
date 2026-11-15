# Billing recovery health and purchase admission

Migration `20261114110000` and the independent monitor are prepared locally.
Nothing here deploys a scheduler, installs production secrets, enables new live
purchases, or configures an alert destination. The live-purchase code guard stays
in place. The Supabase recovery worker and Vercel monitor use separate runtimes;
both depend on the same authoritative database and Stripe account binding.

The worker repairs only an already authorized purchase. The monitor freshly
reads its owned Checkout session or subscription, validates the durable mandate,
and checks the current finite cap. It never creates or changes a Stripe object
or grants access. Database observations use a revision that changes when the job's
provider identity, cap, status, or incident evidence changes. A stale observation
cannot certify a newer revision.

Purchase reservation, Managed Payments preparation, and the check immediately
before the Checkout POST require healthy worker and monitor snapshots no older
than three minutes, complete eligible coverage, and no known incident. Missing
tables, RPC failures, stale snapshots, partial scans, quarantined identities,
or unresolved errors deny admission. Existing paid/granted access, payment
recovery, stopping, and account servicing do not depend on this purchase gate.

An unlinked purchase has a database-defined 60-second preparation grace. During
that grace the worker does not claim it and the monitor excludes it from eligible
coverage: observing the gap before Checkout creation must not prevent that same
creation. Linking a session/subscription makes it immediately eligible. After
60 seconds, an unknown remote outcome blocks new purchases and requires recovery;
it never permits blindly creating another subscription. The immediate pre-POST
check verifies the exact account, attempt, consent, and fresh preparation. It
does not bypass stale global health or a known incident. Two fresh preparations
can coexist under the same healthy prior snapshot.

“Complete” means all jobs eligible at the database's completion snapshot have
fresh observations of their current revisions. A newly eligible job or changed
revision during a run prevents a complete result. A two-minute database lease
and generation fence prevent an older or overlapping monitor from overwriting
a newer outcome. The monitor publishes its coverage and pause decision together.
If the monitor itself disappears, the admission check denies purchases when its
snapshot expires even if the stored last-run `paused` value was false.

## Runtime preparation

`vercel.json` prepares `GET /api/billing/monitor` once per minute. Configure an
independent random `CRON_SECRET` through hosting secrets; the route rejects a
missing or incorrect bearer token before creating a database/provider client.
It uses the existing mode, canonical origin, account, and database-binding checks.
Vercel's scheduler calls the deployment's own `vercel.app` hostname, not the
public origin, so the route binds to the configured `BILLING_ORIGIN` and does
not compare it with the caller's host; the bearer token is the caller's proof.
The first hosted run on 2026-11-15 answered 503 for exactly this reason.
The endpoint returns counts/health only, with no customer identities or keys.
The authentication proxy exempts only `GET /api/billing/monitor` from interactive
Supabase sign-in, before constructing an Auth client. The handler still requires
its cron token; all other API paths, lookalike paths, and non-GET requests retain
the existing session gate. This lets cron reach the handler without a login
redirect and keeps its health check independent of interactive Auth availability.

Vercel Pro permits one-minute cron intervals. Delivery can be missed or repeated,
and runs can overlap; the database lease and freshness checks account for these
conditions. Cron is production-only, does not follow redirects, and captures
its secret from the deployed environment. Verify the first actual hosted run
reaches the canonical endpoint and returns healthy evidence after deployment;
a local route test does not prove hosted delivery. See Vercel's
[cron management](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)
and [interval limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).

`BILLING_MONITOR_BATCH_SIZE` accepts 1–100, default 20. The route has a 60-second
function limit. Its provider reads share a 40-second deadline, while all network
work—including the completion RPC—has a 55-second deadline. Individual requests
have a 10-second timeout with no Stripe SDK retries. The loop uses that same
absolute provider deadline, including time spent checking account/database
binding and claiming work. Timed-out observations are recorded as unhealthy when
the database remains available; a timed-out completion cannot report success.
These limits leave time to finish health and return before the platform cutoff.
Oldest and unobserved jobs come first. Tune this together with the worker batch limit and
rehearse realistic customer volume, Stripe latency, retries, and outages. Twenty
jobs per minute cannot guarantee a three-minute scan of more than sixty active
jobs, and slow provider requests reduce capacity further. Incomplete coverage
pauses sales; increasing the batch limit alone does not prove adequate capacity.
`monitor_capacity_rehearsal` remains an explicit manual launch gate.

## Pause and recovery procedure

1. Keep offers off while diagnosing a failed `billing_purchase_health()` result.
   Inspect the named worker/monitor reason and the corresponding durable job;
   use current provider reads and the immutable purchase identity as evidence.
2. Repair runtime delivery, permissions, or provider availability as appropriate.
   Let the recovery worker resolve an owned missing cap or cancellation and
   persist its incident alert. An identity quarantine requires operator review;
   do not substitute another customer/subscription or erase the durable error.
3. Run the worker and independent monitor again. Only fresh current observations,
   complete eligible coverage, and cleared underlying incidents can produce a
   healthy decision. There is no public “unpause” endpoint. Do not manually set
   heartbeat/coverage fields to healthy or delete jobs to make preflight pass.
4. Re-run preflight and retain the runtime-policy and capacity evidence before
   considering new offers. Test a missed run, overlapping runs, a provider outage,
   and recovery from stale health under the intended unattended credential.

Alert rows are durable evidence; notification transport and an actual on-call
response have not been configured here. A database pause limits new purchases,
but cannot revoke an already issued hosted Checkout URL or make the initial
post-payment cap atomic. Independent recovery, alert delivery, and the remaining
real outage/Link control rehearsals are still required before launch.
