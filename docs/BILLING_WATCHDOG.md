# Independent billing health notification

Prepared code only. Delivery and the scheduled job default off. No email,
hosting secret, repository setting or provider object was changed to prepare
this implementation. On November 14 the owner confirmed `support@firstpassmd.com`
as the recipient and directed proceeding without alert setup for now. The sending
credential, notification activation, and delivery/receipt rehearsal are deferred,
not release blockers and not passed checks. Keep the sender and schedule disabled.
Independent worker/monitor health, durable incident recording and scoped review,
and failure-closed purchase admission remain required. The setup instructions below
apply if the notification layer is resumed later.

**Read on November 15, 2026, before this is ever switched on: it would cost
money, and it cannot run today.** The schedule in
`.github/workflows/billing-watchdog.yml` is every five minutes, which is about
8,640 runs in a 30-day month. While `BILLING_WATCHDOG_ENABLED` is unset the job
is skipped and uses no minutes. Once it is `1`, every run is billed as at least
one minute: this repository is private, and GitHub rounds each job up to a
whole minute. The allowance that comes with the account's free plan is shared
by every private repository on the account, and in November 2026 it was used up
without this job. GitHub Actions is also not starting any job on this account
at present ([BILLING.md](BILLING.md#checks-while-github-actions-is-not-running)).
So do not enable this workflow as written.

The same check can be made from outside at no charge. Checkly is already the
choice for the uptime check in [GO-LIVE.md](GO-LIVE.md). Its pricing page, read
on November 15, 2026, lists a free plan with 10,000 API check runs a month, a
check as often as every two minutes, and alerts by email. A check every five
minutes fits inside that. It would call `GET /api/billing/health` with
`BILLING_HEALTH_TOKEN` and alert when the answer is not healthy, with no Resend
key and no GitHub secret. Not set up, and not tried. `BILLING_HEALTH_TOKEN` is
not set in Vercel's production environment today, so the endpoint answers 401
to every caller.

The existing Edge worker and Vercel monitor enforce payment bounds and record
health. A separate GitHub Actions runner checks
`https://firstpassmd.com/api/billing/health` every five minutes and can send an
aggregate operational email through the existing Resend account. If both
application runtimes are down, its health request fails or times out and it can
still contact Resend directly. No database outbox or new paid service is added.

## Credential boundaries and defaults

| Location | Required configuration |
| --- | --- |
| Vercel server | `BILLING_HEALTH_TOKEN`, a new 32–256-character random token; existing Supabase URL and service-role key remain server-only. No Resend key is needed here. |
| GitHub repository secrets | The same narrow `BILLING_HEALTH_TOKEN`; `BILLING_ALERT_RESEND_API_KEY`, a dedicated **sending-only** Resend key restricted to the verified `firstpassmd.com` domain. |
| GitHub repository variables | `BILLING_WATCHDOG_ENABLED=1` enables the job; absent/other values disable it. Optional `BILLING_ALERT_TO` overrides the default support address. |
| Local manual CLI | `BILLING_HEALTH_TOKEN`; sending additionally requires `BILLING_WATCHDOG_ENABLED=1`, `RESEND_API_KEY`, and `--send`. |

Do not reuse or expand the Auth SMTP credential. Do not copy Supabase, Stripe,
`CRON_SECRET`, or the worker invocation credential to this workflow. The health
token cannot invoke recovery or monitor work. Its handler rejects an equal
configured cron/worker token, and authorizes before any database request.

Only exact `GET /api/billing/health` bypasses interactive session authentication.
Its own bearer check remains mandatory. Other methods and path lookalikes stay
protected. The endpoint performs one read-only `billing_purchase_health` RPC
with a five-second deadline and returns only `healthy` and an allowlisted
reason. It never creates Stripe clients, acknowledges incidents, refreshes
health, grants access or resumes purchases. Responses are not cached. A missing
schema, invalid result, network error or timeout returns an unavailable result.

## Running and interpreting results

With the narrow health token available in the environment:

```sh
node tools/billing-watchdog.mjs --dry-run
```

Omitting flags also means dry-run. The health URL is pinned in code; redirects
are errors, so credentials cannot follow a redirect to another host. The check
has a ten-second deadline covering headers and response body. Output contains
only health, a safe reason, delivery state and attempt count. No email address,
provider response, email ID or credential is printed.

Only after recipient/key setup and an authorized receipt rehearsal:

```sh
node tools/billing-watchdog.mjs --send
```

`--send` alone cannot send: the enable flag and dedicated key are also required.
A healthy result sends nothing. `accepted` means Resend accepted the request,
**not** that the mailbox received it. An unhealthy result exits nonzero even
when sending succeeded; a dry-run exits nonzero when health is unhealthy too.
Failures remain visible in workflow status. No raw error response is logged.

Every unhealthy check with unchanged configuration in the same UTC hour uses
the exact same generic email body and idempotency key. The message includes the UTC hour, but no changing
reason, precise time, count, payment state or personal data. Repeated checks
within the hour deduplicate; a prolonged failure can produce an hourly
reminder. The key includes the production host, UTC hour, message version and
SHA-256 of the deterministically constructed payload. An explicit recipient
or template change therefore gets a new key and can send within the same hour;
it does not create a notification blackout for the new target. Identical
payloads still deduplicate across concurrent/retried runs. An unexpected
payload-conflict response fails visibly instead of retrying with a random key.

The sender makes at most three attempts, each bounded to eight seconds including
its body, with short bounded backoff. Network/timeout uncertainty, 429, 5xx and
the documented concurrent-idempotency 409 retry the same request. Permanent
errors, including the different-payload 409, do not retry. Resend documents
[24-hour idempotency retention](https://resend.com/docs/dashboard/emails/idempotency-keys)
and distinguishes [concurrent requests from payload conflicts](https://resend.com/docs/api-reference/errors).
The implementation uses its [Send Email API](https://resend.com/docs/api-reference/emails/send-email).

## Evidence before enabling the deferred notification layer

The workflow runs only from `main`, and both schedule and manual dispatch obey
the explicit repository enable flag. It needs no dependency installation,
database connection or Stripe credentials. GitHub schedules have a
[five-minute minimum and can be delayed or dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
This does **not** promise a three-minute notification SLA; the database's
three-minute admission gate is separate. A GitHub or Resend outage can prevent
notification, and failure notifications configured by GitHub itself are not
assumed to be enabled.

Before relying on this layer, retain evidence of the exact deployed revision,
strict-token routing, one real mailbox receipt, duplicate deduplication, stale
worker/monitor detection, and an independent probe while both runtimes are
unavailable. Inspect configuration failures without printing secrets. Never
forge healthy rows to rehearse it.

This is aggregate health alerting, not per-incident delivery auditing or a
recovery-email state machine. Existing incident records and SQL120 review
requirements remain authoritative. Reading or emailing health cannot clear a
purchase pause; use [the incident procedure](BILLING_INCIDENTS.md), then fresh
worker and monitor observations. Email acceptance cannot establish mailbox receipt
or operator response. Those notification checks are deferred for the current
launch; they must pass before claiming this notification layer works.
