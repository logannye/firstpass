# Independent billing health notification

## What is running as of November 27, 2026

An outside service asks the site whether new purchases are healthy, and emails
`support@firstpassmd.com` when the answer changes. It is Checkly, on its free
plan, set up on November 15, 2026 on the owner's yes. The GitHub and Resend
watchdog in the rest of this file is still prepared code, and still off.

| Check in Checkly | Kind | Every | It asks | It passes when |
| --- | --- | --- | --- | --- |
| FirstPass billing health | API check | 10 minutes | `GET https://firstpassmd.com/api/billing/health` with `Authorization: Bearer {{BILLING_HEALTH_TOKEN}}` | the answer is 200 and `$.healthy` is `true` |
| FirstPass home page | URL monitor | 5 minutes | `GET https://firstpassmd.com/` | the answer is 200 |
| FirstPass free signup | URL monitor | 10 minutes | `GET https://firstpassmd.com/signup` | the answer is 200 |
| FirstPass API closed to signed-out visitors | URL monitor | 10 minutes | `GET https://firstpassmd.com/api/block`, redirects not followed | the answer is not 200 and is below 500 (today 307, to the sign-in page) |

On November 27, 2026 (01:56 UTC on November 28), the existing sample block
monitor was renamed and pointed directly at free signup. The live signup page
returned 200. Checkly’s readback confirmed the same schedule, redirect behavior,
status assertion and alert subscription.

Each check runs from one place, N. Virginia (`us-east-1`). A run that fails is
tried once more a minute later. If that fails too, Checkly sends one email to
`support@firstpassmd.com`, and one more when the check passes again. It sends no
reminders in between.

**Where it lives.** None of it is in this repository. The checks were made
through Checkly's API, and this section is their record. The Checkly account is
`firstpass-monitoring`, added through Vercel's marketplace on the Hobby plan:
US$0.00 a month, with no payment method required. Its API key and account id
are in Vercel's Development environment only (`CHECKLY_API_KEY`,
`CHECKLY_ACCOUNT_ID`). The health token is in two places under one name,
`BILLING_HEALTH_TOKEN`: Vercel's production environment, as a secret, and
Checkly, as a secret variable. A script made it at random on 2026-11-15 at
21:41 UTC and showed it to nobody; the owner ran the script. The script also
redeployed production from the same commit, so that the site would read the
token. No other production variable had changed since the build it replaced.

**What was seen that day.**

- Before the token existed, the health address answered 401 to every caller,
  so the billing check failed for a real reason. Checkly sent its failure email
  at 21:02:20 UTC and it was in the owner's inbox a second later. Gmail files
  these under its Updates tab.
- After the token: the address answers 401 with no token and 401 with a wrong
  one. The billing check's first run with the token, at 21:48:43 UTC, passed:
  200 and `{"healthy":true,"reason":null}`. Checkly sent its recovery email
  three seconds later, and it was in the inbox at 21:48:47 UTC.
- Read on production at 21:46 UTC: purchase health healthy, the worker and the
  monitor healthy, and the monitor's last pass made on the new build.
- Checkly keeps each run's request and answer. In what it keeps, the
  `Authorization` header is masked, and the token appears nowhere.

**One default to know about.** Checkly's alert emails carry an analysis
written by a language model. That is an account setting of Checkly's, on by
default, and it was left as found. What the model is given was not verified;
in the runs Checkly keeps, the token is masked. None of these checks touches a
student's data. Checkly's account settings can turn it off (not tried).

**What has not been seen.** The alert has fired for one cause only, a refused
token. A stalled worker or monitor, an open incident and a site that is down
have not been rehearsed on production, and nothing here forges an unhealthy row
to do it. An email that arrives is not a person who has read it. If Checkly
itself is down, nothing is sent.

**The free plan's limits** (Checkly's pricing page, read November 15, 2026).
API checks are counted by run: 10,000 a month, and the free plan stops at that
number; it does not bill past it. Each retry counts as a run. That is why the
billing check runs every 10 minutes and not 5: 4,464 runs in a 31-day month,
and 8,928 if every one of them failed and was retried, which is still under the
cap. At 5 minutes, a few days of failing would have used the month up and
silenced the check until the 1st. URL monitors are counted by number: 10 on the
plan, and three are used. On November 15 Checkly's own API labelled the new
account "Trial". What changes when that label ends was not verified; nothing
above needs more than the free plan gives.

**Changing it.**

- To pause one check, set `activated` to `false` on it, in Checkly's dashboard
  or through its API.
- Checkly's `PUT /v1/checks/api/{id}` with only some of the fields subscribes
  the check to every alert channel in the account. Send
  `alertChannelSubscriptions` in the same call, and read the check back. The
  account's first channel is another address of the owner's; it has no checks
  subscribed and should keep none.
- For a new token: make a random value of 32 to 256 characters, store it in
  Checkly and in Vercel's production environment under the same name, then
  redeploy production. The site refuses a value equal to `CRON_SECRET` or to
  the worker's credential. Until the redeploy the check fails, and says so by
  email.
- The marketplace installer also offers a Team plan at US$80 a month. Name the
  plan in the command (`--billing-plan hobby`), and add `--no-env-pull` so that
  it does not overwrite a local `.env.local`.

## The GitHub and Resend watchdog: prepared, not enabled

Since November 15, 2026 `BILLING_HEALTH_TOKEN` is set in Vercel's production
environment, for the Checkly check above. Nothing else in this section has been
set up, and the paragraph below was written before that day.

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

The same check is made from outside at no charge instead, with no Resend key
and no GitHub secret: the section above.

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
