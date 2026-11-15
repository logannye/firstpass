# Billing implementation and validation

## Live state: November 15, 2026

Read this section first. Everything below it was written while the paid plan
was being prepared. Its opening still describes a branch under review and still
says to keep the switches off. That is dated evidence, not the current state.

**What is live.** New purchases opened on 2026-11-15 at 18:22:13 UTC, the
launch cutoff recorded in `billing_launch`. The offer is the capped
subscription under "Terms implemented": US$15 a month with tax included, four
payments at most, and the fourth buys 730 days. Since 19:44 UTC that day the
purchase is one screen at `/full-access` (pull request #77), under consent
version `firstpass-managed-step1-v3`. The recovery worker
`billing-cap-recovery` is version 5, deployed at 19:42 UTC from the same commit
and before the site, which [BILLING_CAP_WORKER.md](BILLING_CAP_WORKER.md)
requires whenever the consent version changes. To pause new purchases, set
`BILLING_LIVE_PURCHASES=0` and keep everything else running
([SANDBOX_TESTING.md](SANDBOX_TESTING.md#coherent-mode-aware-live-release--not-yet-enabled)).

**What was read on production at 20:10 UTC that day.**
`billing_purchase_health()` was healthy. The worker's heartbeat was healthy
with complete coverage, the monitor was healthy and not paused, and the
worker's cron had answered 200 each minute. No purchase existed: no mandate, no
billing event, no cap job, no alert. One account had been created since the
cutoff, and it had not started Checkout. Read again at 21:46 UTC, after the
rebuild described next: health, worker, monitor and cron the same, still no
purchase, and the monitor's last pass made on the new build.

**What watches it, since 21:41 UTC that day.** Checkly, on its free plan, asks
`/api/billing/health` every 10 minutes. It emails `support@firstpassmd.com`
when the answer stops being healthy, and again when it recovers. Production was
rebuilt from the same commit at 21:41 UTC so the site would read the token that
check sends; nothing else changed in that build.
[BILLING_WATCHDOG.md](BILLING_WATCHDOG.md#what-is-running-november-15-2026) has
what runs, what was seen, and how to change it.

**What is not proven on production.** A completed purchase. The signed webhook
for a real payment. A cap job and `cancel_at` on a real subscription. The
signed-in purchase screen, which has been seen on a local build only. And the
alert has been seen for one cause only, a refused token: a stalled worker or
monitor has not been rehearsed on production.

### The paid test is the last step

The owner's instruction of November 15: the real-money purchase test comes last
of all the improvement and go-live work, and everything else is to be in place
before any money is spent. For anyone working here:

- Do not ask the owner to make the live purchase, and do not list it as the
  next step, until the rest of the work is done and he says he is ready.
- Until then, prove things without a charge: test mode on a local server (the
  owner starts `stripe listen` himself) and read-only checks of production.
- One paid test, on the offer that will be sold. A one-payment offer is being
  built on `billing/one-payment`. If it replaces the capped subscription for
  new buyers, that is the offer to test, once.
- The free half goes first, on the same day: open Stripe's payment page from
  the live purchase screen and close it without paying, then read the session,
  the mandate row and its expiry on production.
- Where two routes do the same job, say which one costs money and lead with
  the free one.

### Checks while GitHub Actions is not running

No workflow in this repository has started since 2026-11-14 23:58 UTC. Each
run is recorded as an unnamed `startup_failure` with no jobs. The cause is the
GitHub account's Actions billing, not a workflow file. The run's own page says:
"The job was not started because recent account payments have failed or your
spending limit needs to be increased." Settling that is the owner's. Until it
is settled:

- No workflow vouches for a pull request. Run the suites locally and say so in
  the pull request. The green checks on a pull request are Vercel's.
- `gh run view` suggests a workflow file problem. It is wrong here; the reason
  is on the run's page on github.com and is not in the API.
- `supabase-keepalive.yml` is not running either. The billing monitor and the
  recovery worker each write to the database every minute, which is activity of
  the kind that job exists to supply. Supabase's pause rule was not re-read.
- Do not enable the billing watchdog workflow as written
  ([BILLING_WATCHDOG.md](BILLING_WATCHDOG.md)). The alert runs from Checkly
  instead, which needs no workflow.

## Preparation record

Written before the launch, and kept as it was.

This branch prepares the paid plan for review. It does not launch charging.
Keep `BILLING_LIVE=0`, `BILLING_LIVE_PURCHASES=0` and the default
`BILLING_PROVIDER_MODE=disabled` during production preparation. Live Managed
Checkout requires the separate server-only release switch after readiness gates
pass; standard Checkout remains test-only. Existing billing servicing and earned
access do not depend on the purchase-release switch. The exact activation and
purchase-pause sequence is in [SANDBOX_TESTING.md](SANDBOX_TESTING.md#coherent-mode-aware-live-release--not-yet-enabled).

The official Stripe implementation planner ran against the FirstPass sandbox;
the live account is also connected for production preparation. Its generic subscription Checkout and Accounts
v2 portal examples require adaptation to FirstPass's finite purchase. The
implementation retains Customers v1. The owner selected Managed Payments with
a tax-inclusive USD 15 monthly price. The branch now includes an experimental
Managed Payments subscription Checkout path and retains the standard hosted
setup Checkout / finite schedule path. These are distinct provider flows; the
standard flow must not silently substitute for Managed Payments. Neither flow
provisions access merely because Checkout completed.
No production migration, grant, deployment, or live charge was performed for the
recorded sandbox checkpoint. The owner subsequently authorized completing the
remaining blockers and enabling production once ready. On November 14 the owner
explicitly removed review-documentation and explanation-completeness launch gates
and deferred alert email setup. Physician, legal, and name-clearance reviews remain
owner-confirmed complete; explanation content remains 0/604 and deferred. Technical
billing safety and hosted-operation gates, including the default-off live-purchase
switch, remain in force. See the current owner decisions below.

A real sandbox browser purchase now passed with signed webhook delivery and a
$15 tax-inclusive first payment. A subsequent Stripe test-clock run produced
exactly four paid invoices, canceled the subscription, and produced no fifth
invoice. Entitlement at the test clock was verified as 730 days from payment
four; the application wall clock and dashboard were not advanced to that date.
The portal also exposed a reactivation control, which was removed by changing
its explicit configuration. [SANDBOX_RESULTS.md](SANDBOX_RESULTS.md) records the
observations and their limits; [SANDBOX_TESTING.md](SANDBOX_TESTING.md) retains
the remaining scenarios. A second real purchase verified a cap-violation alert
and owner-approved cancellation while preserving paid access. Autonomous
cancellation was blocked by the development key's approval policy. Later local
rehearsals verified payment failures and recovery, missed-webhook recovery with
the app offline, and another owner-approved stop. Unattended runtime policy and
hosted operation remain launch gates; see [the dated E2E record](SANDBOX_E2E_2026_11_14.md).

## Current preparation checkpoint

On November 14 all 13 pending production migrations were applied through
`20261114130000`, and schema-health checks passed. The observed 25 users, 604 items
and 95 responses were preserved. The production database was bound to live Stripe
account `acct_1UbmYHLMBey7RgXS` at `2026-11-14T23:40:47.88167Z`. No launch cutoff,
memberships or cap jobs existed at that checkpoint; purchases remained off. A
fresh private pre-deployment data backup is distinct from the earlier restored
backup. Hosted runtime, signed webhook, worker and monitor deployment/verification
are separate remaining steps. Earlier sandbox and read-only observations below
retain their original time and source scope.

## Terms implemented

- Free accounts can start Study blocks while fewer than 100 questions were served
  in the preceding seven days. The entire next block is served, so it can cross
  that threshold. Abandoned blocks count. The daily anti-abuse limit still applies.
- Full access permits new exam days and removes the weekly Study allowance.
  An existing day or block can resume after access expires. Saved reports remain
  available to the account owner.
- Each purchase has at most four qualifying $15 monthly payments. The fourth
  buys 730 days from that payment. An interrupted purchase retains its progress;
  an expired completed purchase requires a voluntary new purchase.
- Full refunds and disputes retain terminal invoice records and recompute access.
  Delayed paid events cannot revive reversed invoices. Independent access grants
  survive payment reversals. Partial refunds do not automatically reverse access.
- Founding access lasts 365 days, assistance 730 days, and the first-pass promise
  adds 365 days from the later of existing access and the grant date. Repeating a
  grant identity never extends access twice. The operator checks promise
  eligibility; the core also requires a completed purchase. A student with
  existing full access is not offered another purchase.

## Offers and existing billing

`BILLING_LIVE=1` and a valid elapsed `BILLING_LAUNCH_AT` enable new-start access
gates. The timestamp must match the immutable database cutoff. With that access
setting off, practice remains free and does not query billing tables. A missing,
invalid, or future launch instant also keeps offers off.

Live offers additionally require Managed Payments and `BILLING_LIVE_PURCHASES=1`.
That separate release switch defaults off: pricing returns 404 and new live
Checkout is refused until it is enabled. Pausing it leaves earned access, the
free allowance, and existing billing servicing intact. Standard live Checkout
remains refused even when the release switch is on.

`BILLING_PROVIDER_MODE` separately selects `disabled`, `test`, or `live` servicing.
The default is disabled. When servicing is configured, existing customers can
manage payment details, recover a payment, and stop future payments even while
new purchases are paused. The dashboard hides these controls for free or
grant-only accounts without a Stripe customer. A failed plan read retains
management/stop recovery controls and a support link.

Terms and privacy keep existing-purchase terms and Stripe processing disclosures
when offers are paused but servicing remains configured. With both controls off,
they retain prospective wording. Turning offers off does not cancel existing
subscriptions; use the explicit stop operation to stop collection.

Provider operations check the selected mode, configured origin, expected Stripe
account, and database binding. Use the current [.env.example](../.env.example)
for the exact settings: `BILLING_ORIGIN`, `STRIPE_ACCOUNT_ID`, provider credentials,
price, portal configuration, and webhook signing secret. Restricted test keys
are preferred where their permissions cover the required operations. Never put
provider or service-role credentials in browser-visible environment variables.
Configuring live servicing does not authorize or enable new live Checkout in
this release.

## Payment lifecycle and recovery

Before Managed Payments Checkout, FirstPass shows the purchase on one screen,
`/full-access`: the tax-inclusive USD 15 monthly price, the server-derived
remaining payments and their maximum total, and what the last payment buys.
Under them is one button, "Agree and continue to payment", and beside it the
sentence it agrees to (the number of monthly payments, that each is charged
unless the buyer stops first, and a link to the full terms), then how to stop,
the refund window and the currency note. Pressing the button is the agreement:
since `firstpass-managed-step1-v3` (November 15, 2026) there is no separate
checkbox, which v1 and v2 had. That change was a product decision to shorten
the purchase and has not had a legal review; see
[the currency and consent record](CURRENCY_DISCLOSURE.md#one-screen-purchase-v3).
The request includes the reviewed payment count and a mandate version; the
server rejects stale terms and persists the version and database acceptance time
before creating Checkout.

Every offer of full access leads to that screen: the plans page, the dashboard,
and the launcher's messages when an exam day or a spent weekly allowance needs
the paid plan. A visitor with no account is sent to sign up and brought back to
it. A buyer who opens Checkout and steps back returns to it and can continue
the same Checkout while its one-hour reservation lasts. A real Managed Payments probe rejected `custom_text`;
a separate probe showed Stripe's `consent_collection` requires an account Terms
of Service URL in Dashboard. This flow omits both parameters and uses the
persisted first-party confirmation as its consent boundary.

The server verifies the resulting Managed Payments subscription and its finite
`cancel_at` before fulfillment. The cap is applied after Checkout completion,
not at creation. Therefore real missing/delayed-webhook and recovery tests are
mandatory before launch: mode-aware source and local tests must not be treated as
proof that an uncapped remote subscription can never remain. Failed or uncertain
cap installation must retain the barrier or cancel the owned subscription.

The standard flow saves the payment method with consent and then creates one
finite schedule with cancellation already configured. Its durable setup claim
precedes the provider mutation. An uncertain response recovers the same schedule
rather than authorizing another one. A schedule's first automatic invoice
ordinarily begins as a draft and finalizes approximately one hour later; this
delay is specific to that flow and is not promised for Managed Payments.

The dashboard shows verified pending state and offers a status refresh. It hides
duplicate Checkout while setup or payment is pending, failed, or awaiting
authentication. The `billing` return-query parameter is never evidence of payment.
Only qualifying paid invoices grant access. Unresolved setup prevents another
purchase or account deletion.

Failed or authentication-required payments show **Recover payment** only when
fresh provider state has identified an actionable owned invoice. Draft,
uncollectible, or otherwise unpayable failures retain payment management,
support, and stopping controls. The recovery endpoint rechecks ownership and
current state before returning a hosted invoice URL; no such URL is persisted.
Client navigation restricts destinations to approved HTTPS hosts. A draft alone
does not imply failure.

**Stop future payments** uses FirstPass's authenticated cancellation endpoint,
with a confirmation explaining that paid access, complimentary access, and
reports remain. It does not rely on portal cancellation support for a scheduled
subscription. A durable stopping marker blocks concurrent setup. Success is
reported only after provider cancellation and payable-invoice cleanup complete;
an uncertain result keeps the barrier and a retry option. Payment status never
replaces the entitlement ledger.

Account deletion likewise requires billing cleanup first. If cleanup fails, the
account is retained. Open and uncollectible invoices must be closed, and draft
invoices must not advance automatically after cancellation.

Stripe's portal is used for invoice history and payment-method management.
Managed Payments requires `subscription_cancel.enabled=false`: otherwise the
portal can offer to undo the scheduled cancellation and remove the payment cap.
The sandbox browser check confirmed that disabling this feature removes that
reactivation link while retaining invoice history and payment updates. FirstPass
opens the general portal with this restricted configuration and a dashboard
return URL.
Subscription changes, pauses, discounts, and retention offers must not undermine
the fixed-price model. Confirm the actual payment-method update and SCA recovery
behavior in the sandbox: updating a customer's default card alone may not
replace a subscription's explicitly configured default payment method.

## Read-only configuration checks

After configuring a disposable sandbox database and authorized test credentials:

```sh
node --env-file-if-exists=.env.local tools/billing-preflight.mjs
```

The command only reads provider configuration and database health. It neither
creates Stripe objects nor enables offers. It reports named checks and counts,
without printing credentials. A technical pass is not launch approval. Real
signed webhook delivery and the ordinary paid lifecycle are recorded in
[SANDBOX_RESULTS.md](SANDBOX_RESULTS.md); the remaining manual and failure
scenarios in [SANDBOX_TESTING.md](SANDBOX_TESTING.md) are still required.

The owner chose Managed Payments, tax category `txcd_20060058` (Self-study
Web-based Training), and a tax-inclusive USD 15 price. The total payment and
four-payment cap remain unchanged. The recorded sandbox purchase verified the
inclusive total and tax for one synthetic Washington state address. That result
does not establish all jurisdictions, alternative currency behavior, receipt
handling, or production merchant-of-record readiness. Exclusive tax, discounts,
currency conversion, or a different product must not silently change the fixed
total or invoice-admission contract.

## Runtime cancellation approvals

The real cap-removal rehearsal persisted its alert, then required an account
owner's approval before Stripe canceled the test subscription. Paid access was
preserved after approval. This proves approval-assisted recovery, not an
unattended emergency stop. Stripe's [approval policy](https://docs.stripe.com/account/approvals)
can interrupt subscription cancellation and refunds by agent-tagged keys.

The manual preflight gate `runtime_cancellation_approval_policy` requires review
and rehearsal of the intended application-runtime credential and account policy.
Do not launch live charging while protective cancellation can be left waiting
for human approval. This does not authorize replacing credentials to evade a
pending review or broadening access. The exact sandbox cancellation was approved
by the owner, and no bypass was used.

A fresh stop on the `820862e` application used the original sandbox key still
saved in `.env.local`. The real route returned 503 and retained earned access
while Stripe requested approval. Read-only API evidence and the Dashboard tied
the request to that exact test subscription. The rule explicitly applies when
a subscription is canceled using an **agent key**. After the owner approved it,
Stripe canceled the subscription and an application retry returned 200 with no
payable invoices, unchanged earned access, and the stopping barrier cleared.
This closes the attended stop/retry scenario, not the unattended-policy gate.
The key was never missing; a blank separate runtime-file template is not evidence
that `.env.local` lacks its functioning development credential. No approval rule
or key permission was changed.

The owner then created a separate restricted key for the application's own
runtime, leaving the agent key and its rule unchanged. With this credential,
two fresh post-cutoff sandbox purchases passed unattended cancellation: active
paid-account deletion and standalone-worker cancellation after deliberate cap
removal. Both produced zero new approval requests. The first erased the local
account safely; the second retained its paid access and durable incident. These
are sandbox runtime results, not a live-account cancellation or hosted-scheduler
rehearsal.

The second test exposed a purchase-admission defect: a closed job could let sales
resume despite its unacknowledged incident. Migration `20261114120000` fixes the
shared health predicate and adds an audited, scoped operator acknowledgment.
The preserved real incident denied health, assertion, and reservation with
`known_incident`. After fresh provider review, only the two intentional sandbox
incidents were acknowledged through the scoped RPC. Acknowledgment alone kept
admission blocked; a real worker pass and independent monitor then restored
health without any Stripe mutation or change to earned access. No heartbeat or
health value was manually cleared.
See [BILLING_INCIDENTS.md](BILLING_INCIDENTS.md) for the review procedure.

Independent aggregate health alerting is prepared in the combined release.
A separate token protects a read-only health endpoint; a default-disabled
GitHub watchdog can observe it and notify through Resend independently of the
worker and monitor. The CLI defaults to dry-run, and repeated unchanged
notifications deduplicate by UTC hour and payload. No alert credentials,
scheduled-job settings, or actual mailbox receipt have been configured or
verified by this code change. The owner confirmed `support@firstpassmd.com` and
explicitly deferred email setup, activation, and delivery/receipt rehearsal. These
are not launch blockers and are not reported as passed. Worker/monitor hosting,
health and capacity evidence remain required; durable incidents and their review
are unchanged. See [BILLING_WATCHDOG.md](BILLING_WATCHDOG.md); observing or emailing
health cannot acknowledge an incident, refresh health, or resume purchases.

## Local checks without production services

The migration120 source freeze passed 918 unit tests, 90 PostgreSQL tests,
TypeScript, and the production build. The incident tests cover an upgrade on an
already-connected database session and preserve the existing public function
identities. [Revision-labeled evidence](SANDBOX_E2E_2026_11_14.md) separates this
validation from earlier provider runs. The earlier preflight result (11 pass,
one fail, eight manual) is historical; the final deployed configuration still
needs a fresh preflight. Local signed delivery and unattended sandbox cancellation
do not establish hosted webhook and worker readiness.

```sh
npm test
npx next typegen
npx tsc --noEmit --incremental false
FIRSTPASS_BILLING_TEST_DATABASE_URL=postgresql://localhost/firstpass_billing_test node --test test/database/billing-ledger.test.mjs
```

Database tests require a fresh disposable local or CI PostgreSQL database and
create their own schema. The URL guard permits only loopback hosts and the exact
database name `firstpass_billing_test`. Do not supply a production database URL.
Unit/provider fixtures never establish that real account settings work.

The public-page smoke test can run against a local server with placeholder
Supabase public configuration. Set `BILLING_PAGE_BASE`, `BILLING_PAGE_LIVE=0|1`,
and `BILLING_PAGE_SERVICING=0|1`, then run
`node --test test/web/pricing.test.mjs`. Cover both controls off, test offers on,
and configured servicing with offers paused. Do not run the ordinary `test:web`
suite against production: its sign-in tests send email.

## Access grants

The grant CLI is dry-run by default and prints counts only. It requires a fixed
UTC `--at` value. A single account also requires a stable `--grant-id`; reuse it
when retrying. Bulk grants are founding grants only and exclude test inboxes:

```sh
node --env-file-if-exists=.env.local tools/grant-access.mjs --source assistance --email student@example.org --at 2026-11-14T12:00:00.000Z --grant-id assistance-request-1
node --env-file-if-exists=.env.local tools/grant-access.mjs --source founding --all-before 2026-11-14T12:00:00.000Z --at 2026-11-14T12:00:00.000Z
```

The example address is deliberately excluded. Use an authorized test account
when validating. `--apply` performs writes. No production grants have been applied.

## Release evidence still required

Use the actual legal effective date and record the owner-confirmed legal review's
scope and wording version when provided. Review all ordered migrations and
complete the real sandbox scenarios. Verify the chosen Managed Payments setup,
finite cap under delayed events, tax-inclusive totals, and provider configuration
before treating the integration as ready for live sales.
The content review, founding access, and other launch conditions from the paid
plan still apply. The owner has authorized enablement once ready; keep production
charging off until those conditions are met.


## Readiness checks added after the sandbox checkpoint

The earlier recorded preflight result (11 pass, one fail, eight manual) belongs
to its recorded revision and is preserved as historical evidence. The current
preflight additionally requires a valid `BILLING_LAUNCH_AT` matching the immutable
database cutoff and the recovery/launch schema. It reports whether launch is
scheduled, active, unconfigured, or mismatched. It also checks the current
database purchase-health decision, not just the existence of worker/monitor
tables. Manual checks now total eleven, including `cap_recovery_runtime`,
`independent_cap_monitor`, and `monitor_capacity_rehearsal`: repository code is
not proof of deployed independent services or sufficient operating capacity.
Rerun preflight on the final configured revision; do not reuse the old counts as
its launch result.

## Production release sequence

The independent worker and monitor configuration is prepared but not deployed.
Read [BILLING_MONITOR.md](BILLING_MONITOR.md) before configuring either runtime;
new purchases fail closed until both have fresh, complete, healthy evidence.
The health gate does not replace any remaining content or business approval.

The November 14 audit found canonical production at `https://firstpassmd.com`,
with `www` redirecting to the apex. Use that exact origin for `BILLING_ORIGIN`,
Checkout/portal returns, and `https://firstpassmd.com/billing/events`; do not
register a webhook URL that redirects. The linked Vercel project is `firstpass`.
The production Supabase project is `mwwmhmjrwdxxbhkbyhej`; `.sandbox` is a separate,
disposable local project and must never be used as the production link.

At that audit, PRs #60, #61, and #62 targeted `main`; #63 targeted #61's branch,
and #64 targeted #63's branch. All were open. The production migration history
ended at `20261113000000`. Recheck the deployed revision, PR heads, migration
history, provider account, and environment names before acting.

1. Integrate the design, legal, correctness, billing, and readiness changes and
   finish the outstanding fixes. Run both database suites and the applicable
   unit/browser/build checks on that combined revision. Historical passing heads
   do not validate a new merge result.
2. Preserve a production database backup and a rollback reference. Review the
   migration diff, then apply the pending ordered migrations while offers and
   provider servicing are disabled: `20261114010000` (exam cutoff from #62),
   then `20261114020000`, `20261114030000`, `20261114040000`,
   `20261114050000`, `20261114060000`, `20261114070000`, `20261114080000`,
   `20261114090000`, `20261114100000`, `20261114110000`,
   `20261114120000`, and `20261114130000` (private approved explanations from
   #66). Do not skip the independent #62 migration merely because it is absent
   from the earlier #64 branch. Migration 130000 must precede deployment of the
   explanation reader: completed Study grading selects the new column even
   while the manifest is empty. This ordered migration step was subsequently
   completed in production through 130000 at the checkpoint above. Importing
   owner-approved content remains a separate, deferred action;
   follow [APPROVED_EXPLANATIONS.md](APPROVED_EXPLANATIONS.md).
3. Merge the reviewed combined release, preserving the ancestry of #60–67, or
   merge and retarget the original stack in dependency order. Do not omit the
   correctness, explanation, or monitor fixes. Verify the final production
   deployment with offers off.
4. After business verification and all provider gates pass, create and verify
   the live price and portal settings, review the intended unattended credential
   and approval policy, bind the production database to the verified live account,
   and configure live servicing and the signed public webhook. Keep offers off.
   Observe actual hosted webhook delivery, reconciliation, durable incident
   handling, recovery, and stopping. Email notification setup is owner-deferred.
5. Resolve the founding-cohort cutoff below. Verify the grant result, legal
   effective date, and student-facing copy on the final deployment. Enable new
   purchases only after the remaining business, technical, and operational
   gates are satisfied. Reviews are owner-confirmed; review documentation,
   explanation completeness, and alert email setup are not prerequisites.
   Perform the specifically scoped production
   verification and keep the pause/stop procedures available.

### Founding cohort and activation cutoff

Migration `20261114100000` installs an empty, private `billing_launch` table.
It does not choose a date or enable billing. Once the release is ready, the
operator calls `configure_billing_launch(p_starts_at)` with one future UTC instant
`T`, then deploys matching `BILLING_LAUNCH_AT`. The cutoff cannot be changed or
backdated through the service role. Repeating the same configuration is safe.
Do not set a speculative date while launch prerequisites remain unresolved.

Before `T`, public offers stay off. The database clock is authoritative for
admission: an unset or not-yet-active database cutoff cannot admit a new
Checkout or restrict free practice. A configured environment and database cutoff
mismatch fails closed and is also reported by preflight.

At and after `T`, `ensure_billing_launch_membership` locks the account and its
membership before access, plan, and new Checkout decisions. Any account whose
`auth.users.created_at < T` receives one deterministic `founding-launch:<userId>`
grant from `T` through `T + 365 days`. Accounts created exactly at `T` or afterward
are outside the cohort. First visits after launch, retries, and concurrent
requests cannot extend or duplicate the year. Even a first visit after expiry
records the original expired grant. Existing grants and invoice tombstones remain.

This atomic, lazy grant is the activation barrier; no signup freeze or perfectly
timed bulk batch is needed. The earlier bulk grant command remains an operator
tool but is not the launch mechanism and must not be run with a later date to
extend founding access accidentally. New sandbox payment-test accounts must be
created after the configured cutoff; earlier test accounts will correctly receive
founding access and cannot buy while it lasts.

Validation of this barrier passed nine actual PostgreSQL founding tests and the
48 existing billing-ledger tests with migrations 090 and 100 loaded. The focused
billing/UI unit suite passed 220 tests; these are local checks on the working
revision, not new provider or production evidence.

The migration and tests do not configure a production cutoff or grant production
access. Public rendering uses the app clock only to show offers; authenticated
admission and grant evaluation use the returned database time. Stripe test-clock
advances do not advance either clock.

### Current owner decisions and deferred content

The November 14 setup check observed the correct Stripe live account connected
and Managed Payments setup steps marked Complete. A read-only API check using the
separate restricted live key verified account identity, `charges_enabled=true`,
`payouts_enabled=true`, `details_submitted=true`, and active card payments. The key
is stored privately outside Git and is not deployed. The separate sandbox runtime
key passed unattended active-account deletion and protective cancellation with no
approval requests. The live policy and hosted runtime still need verification.
Account activation does not
establish application payment readiness. Do not substitute the standard integration
for the selected merchant-of-record model.

The original paid design listed physician review, explanations, renewal/refund
legal review, and name clearance as conditions. On November 14 the owner confirmed
the reviews completed, then explicitly directed proceeding without documentary
review details or complete explanation content. Physician, legal, and name-clearance
reviews are owner-confirmed; no further dates, scope records, or reviewed-version
submission is a launch prerequisite.

Private revision-bound explanation storage and completed-answer display are
implemented. Content remains absent for all 604 questions and is deferred, not
approved or complete. The optional
`node tools/approved-explanations.mjs --require-complete` check continues to fail
with 0 approved and 604 missing; that is a content-coverage result, not a paid-launch
blocker. Preserve its validation if content is imported later, following
[APPROVED_EXPLANATIONS.md](APPROVED_EXPLANATIONS.md). Migration 130000 remains a
reader/schema dependency regardless of content coverage. No medical text is
being generated, and question-bank batch 5 remains paused.

The owner also confirmed `support@firstpassmd.com` as the alert recipient and
said to continue without alert setup for now. The Resend sending key, email-job
activation, actual receipt, and notification rehearsal are deferred. Do not mark
them passed or request that setup as a prerequisite to release. Independent
worker/monitor operation, durable incident recording and review, fresh complete
health, and failure-closed admission remain mandatory.

The public terms now state the tax-inclusive USD 15 price and fixed 730-day
entitlement, distinguish unfinished purchases from new cycles, and retain all
earned access on stopping. Privacy describes Stripe/Link's independent merchant
role and payment-data retention. These corrections do not establish legal
compliance. `LEGAL.effective` must be the actual publication date; November 14 is
correct only if those pages become effective that day.

Stripe's [Managed Payments testing instructions](https://docs.stripe.com/payments/managed-payments/set-up)
say sandbox purchases do not appear in Link's order-management app. That remaining
control test cannot be reported as sandbox-passed. Its risk must be resolved in
the integration design or through a separately scoped live pilot once otherwise
ready. The [payment lifecycle documentation](https://docs.stripe.com/payments/managed-payments/how-it-works)
also describes Stripe's transaction support and refund role, which is separate
from FirstPass's access ledger and product support.
