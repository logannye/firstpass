# Stripe sandbox evidence

This is the test procedure and coverage matrix. Completed observations and their
limits are recorded in [SANDBOX_RESULTS.md](SANDBOX_RESULTS.md); listing a scenario
here does not mean its real provider flow passed. Do not use production database credentials, live payment methods, or a live
Checkout purchase. No email or provider write is performed by reading this plan.
Use only the authorized FirstPass sandbox and isolated test database.

## Launch-cutoff requirement for the next rehearsal

The founding-access migration adds a required immutable launch instant. After
migration100 is applied to the disposable sandbox, configure a future cutoff
through `configure_billing_launch`, set matching `BILLING_LAUNCH_AT`, and wait
until it has elapsed before creating new payment-test accounts. Accounts created
before that cutoff receive their fixed founding year and cannot purchase during
it. Missing/future launch configuration leaves practice free and blocks Checkout.

Do not apply the migration or set the shared sandbox's date while an older built
server is still being used for a recorded rehearsal. The earlier provider results
remain evidence for their recorded revision. Use fresh post-cutoff accounts for
the new revision; advancing a Stripe test clock does not advance app/database time.
No production launch date has been configured by the migration or local tests.

## Current evidence

| Check | Recorded state |
| --- | --- |
| Official Stripe plugin / planner | Connected to the sandbox; planner reviewed against the finite purchase |
| Object identities and test date | Centralized in the [results and redacted manifest](SANDBOX_RESULTS.md) |
| First purchase | Real browser checkout on a built local server passed; FirstPass showed one paid month and three payments remaining |
| Webhooks | Real signed Stripe CLI deliveries with API `2026-10-28.endive` reached the local application |
| Tax-inclusive total | Each recorded invoice was $15.00 including $1.43 tax for the synthetic Washington state address |
| Four-payment cap | Ordinary test-clock run: four paid invoices totaling $60, canceled subscription, no fifth invoice |
| Access after payment four | Entitlement evaluated at test-clock time lasts exactly 730 days from payment four; future dashboard rendering was not observed |
| Reconciliation | Dry run and apply passed; apply left four ledger invoice identities; exact snapshot counts are in the results |
| Portal | Reactivation control removed; invoice history and payment-method controls remain. The browser verified the access-after-payments headline and no active-subscription row after cancellation |
| Cap-removal rehearsal | Second paid subscription: signed event persisted the violation alert; exact owner-approved cancellation completed and retained earned access. Autonomous cancellation was approval-gated and remains a production blocker |
| Local database | Isolated Supabase with loopback ports; fake account authentication passed; no production data |
| Managed Payments compatibility | `custom_text` was rejected; Stripe terms collection required a Dashboard account Terms URL. FirstPass records its own finite mandate before Checkout |
| Final local validation | 873 unit tests, 48 SQL tests, and build (exit 0) passed after the final code edits; resulting commit SHA to be recorded in PR |
| Recorded checkpoint preflight | Not passed: 11 pass, one fail (public webhook endpoint absent), eight manual. Signed local CLI webhook delivery is separately proven |
| Production | No production write, migration, deployment, or live charge; new live Checkout remains disabled |

When a scenario is run, record its date, tested commit, sandbox, local database,
relevant test-object identities, result, and failure notes in the review evidence.
Do not put API keys, webhook secrets, full hosted invoice URLs, card details, or
customer personal information in committed evidence. Fixtures are distinct from
provider execution and must be labeled accordingly.

## Setup before payment tests

1. Verify the selected Managed Payments account activation and product eligibility
   in the actual sandbox flow. Preserve the USD 15.00 tax-inclusive monthly total
   and full-payment requirement. Do not silently introduce a surcharge, discount,
   different currency, or standard-processing fallback.
2. Apply the branch's ordered migrations to a disposable test database. Bind it
   to the selected sandbox account and mode. Keep production credentials absent.
3. Use the provider mode/account/origin settings in `.env.example`. Use a test
   price and an explicit portal configuration with invoice history and payment
   method updates. For Managed Payments, disable `subscription_cancel.enabled`
   as well as plan/quantity changes, subscription pauses, and
   retention offers. Run the read-only preflight and retain its manual findings.
4. Configure the webhook event list required by `lib/billing/preflight.ts` and
   the exact SDK API version. Prove delivery with a real signed sandbox event,
   rather than treating a stored endpoint or secret-shaped string as proof.
5. Review `runtime_cancellation_approval_policy` with the account owner. The
   development agent key required approval for the real emergency cancellation.
   Rehearse the intended unattended runtime credential and account policy; do
   not treat approval-assisted completion as proof of autonomous cancellation.
6. Confirm payment-failure and authentication-required recovery settings. If
   email delivery is tested, use an explicitly authorized confirmed sandbox team
   email; do not send to students or production accounts. Keep receipt and email
   delivery claims separate from invoice creation.

## Isolated local Supabase

The prepared local workspace uses project `firstpass-billing` in ignored
`.sandbox/supabase/config.toml`. It uses the dedicated Colima profile's Docker
socket, with 2 CPUs, 4 GiB memory, and a 16 GiB virtual disk. No global Docker
context change, native compilation, production credentials, or production data
is required. The five services are PostgreSQL, Auth, PostgREST, Kong, and Mailpit.
Realtime, Storage, image proxy, Studio, Postgres Meta, edge runtime, analytics,
vector logging, and pooler are excluded. Images occupy about 2.64 GB and the
initial database volume about 51 MB.

| Setting | Local value |
| --- | --- |
| API | `http://127.0.0.1:54331` |
| Database | Port `54332`, PostgreSQL 17 |
| Email capture | `http://127.0.0.1:54334`; no external SMTP |
| Auth site / callback | `http://localhost:3000` / `/auth/callback`; loopback callback also allowed |
| Signup confirmation | Disabled only in this disposable local configuration |
| Seed | Disabled |
| Migrations | `.sandbox/supabase/migrations` symlinks to `../../supabase/migrations` |

A dedicated bridge network sets its default published address to loopback.
The host listeners were checked with `lsof`: all three ports bind to
`127.0.0.1`, not all interfaces. Supabase's default network alone did not provide
this isolation.

```sh
export DOCKER_HOST="unix://${HOME}/.colima/firstpass-billing/docker.sock"
umask 077
docker network create --driver bridge --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 firstpass-billing-loopback
supabase start --workdir .sandbox --network-id firstpass-billing-loopback --exclude realtime,storage-api,imgproxy,studio,postgres-meta,edge-runtime,logflare,vector,supavisor > .sandbox/start.log 2>&1
```

For this prepared workspace, ignored `.sandbox/start-local.sh` repeats startup,
redirects raw status to ignored files, and runs `.sandbox/configure-local.py`.
The latter validates the loopback API, writes only the three Supabase variables
in `.env.local` while preserving other settings, and creates/signs in a fake
local account without requesting an email. Environment and credential files use
mode `0600`. Do not print or commit raw `supabase status --output env`, session
tokens, or `.sandbox/e2e-user.json`. Redacted `.sandbox/readiness.json` records the
checks; local Mailpit contained zero messages after signup validation.

To reapply finalized migrations, the prepared workspace has an ignored helper:

```sh
.sandbox/reset-local.sh --reset-local
```

This intentionally erases only the disposable local database. It uses the fixed
project directory, `--local`, `--no-seed`, and `--network-id
firstpass-billing-loopback`; then it stops and starts all services together on
that same network. It recreates the fake account, validates password sign-in and
loopback listeners, and preserves every non-Supabase `.env.local` setting,
including the local webhook signing secret. Reapply the explicit test-mode
account binding and desired test question seed afterward.

Do not run a bare `supabase db reset` here: in CLI 2.98.2 it recreated the
database on the default network, exposed its port on all host interfaces, and
left Auth unable to reach it. For a manual reset, use the same explicit local
network and follow it with `supabase stop --workdir .sandbox` and the prepared
`.sandbox/start-local.sh`. Redirect raw command output into ignored files with
`umask 077`. Never supply a remote database URL. Stop just this project with
`supabase stop --workdir .sandbox`; omit `--no-backup` to preserve its volume.

## Provider validation matrix

The ordinary payment run and portal observations below are recorded evidence.
A status of unverified refers to the real provider flow, even when local fixture
coverage exists. Final local checks passed; the PR must identify their committed revision. Real
provider scenarios below retain their narrower recorded scope.

| Scenario | Required observation | Recorded coverage |
| --- | --- | --- |
| New Managed Payments purchase | FirstPass shows remaining payment count/maximum total, inclusive USD 15, the fourth-payment access term, stopping terms, and an explicit unchecked agreement box before any Checkout request. The server rejects stale count/version and records acceptance. Hosted Checkout identifies the Managed Payments flow and selected product. The owned subscription receives a freshly verified finite cancellation before fulfillment. Checkout return alone grants no access. | Real browser purchase passed; a second purchase exercised the final cap guard with owner-approved recovery. |
| Initial pending state | Dashboard uses durable state, offers refresh, and hides duplicate Checkout. Only the standard setup/schedule flow explains its approximately one-hour draft interval; Managed Payments timing must be observed directly. | Local state/UI tests pass; expanded provider timing cases remain. |
| First paid invoice | Only a matching, fully paid invoice grants its period; signed-event delivery commits its identity exactly once. | Real browser, signed delivery, and ledger passed. |
| Fourth payment | A test-clock run produces exactly four qualifying monthly payments, stops automatically, and grants 730 days from payment four. No automatic fifth invoice or new purchase. Repeat with delayed completion/cap events; an ordinary happy-path run is insufficient. | Ordinary four-payment test clock passed; delayed-cap/outage cases unverified. |
| Interrupted purchase | Stop after one or two paid invoices; later resume only the remaining payments after unpaid invoices are resolved. No reset to four. | Real provider flow unverified; retain required test. |
| Return URL tampering | Changing `billing=processing` or similar query values cannot grant access, report payment success, or create pending state. | Local regression passed; real tampered-return rehearsal not recorded. |
| Failed initial payment | The dashboard reports failure and blocks another purchase while unresolved. Recovery appears only for an actionable owned invoice; unpayable failures show management/support/stop. | Real provider flow unverified; retain required test. |
| Failed renewal | The paid period and independent grants remain; recovery changes payment state without erasing their access. | Real provider flow unverified; retain required test. |
| Authentication required | An SCA test follows the hosted invoice flow, completes authentication, receives the paid event, and restores the appropriate access. | Real provider flow unverified; retain required test. |
| Change failed card | The recovered subscription actually charges the replacement card. Verify subscription-versus-customer default-payment-method precedence. | Real provider flow unverified; retain required test. |
| First-party stop | Stop before initial finalization and again after a paid month. Confirm schedules/subscriptions stop, payable invoices cannot collect later, and access/reports remain. | Real provider flow unverified; retain required test. |
| Stop failure / timeout | No false success. The durable stopping barrier prevents a new setup, and retry resolves the same provider state. | Real provider flow unverified; retain required test. |
| Offers paused | Existing customers can manage, recover, or stop payment. New Checkout is refused and the pricing page is absent. | Local controls/rendering coverage; real provider servicing while paused not recorded. |
| Portal | Invoice history and card updates work for the selected Managed Payments subscription and retained standard schedule flow. Managed Payments cancellation controls are disabled; no "Don't cancel subscription" or other reactivation route can remove the finite cap. Verify the actual hosted destination before changing client URL restrictions. FirstPass stop is authoritative; verify no hidden retention offer. | Browser reactivation fix verified; actual replacement-card charge and external Link controls unverified. |
| Removed or extended cap | An owned, resolved Managed Payments mandate is checked against fresh provider state. A removed or extended cancellation bound creates a durable operator alert and stops future collection; unpaid invoices close and paid access remains. An uncertain stop stays retryable. Explicit reconciliation detects missed events, reports violations in dry runs, and applies the same guard only with sandbox `--apply`. | Real removed-cap alert and approval-assisted cancellation passed; autonomous cancellation under intended runtime policy remains blocked/unverified. |
| Duplicate / delayed events | Replays do not repeat setup, payments, or grants. A delayed paid event cannot revive a refunded/disputed invoice. | Ordinary and post-cancellation reconciliation replays passed; reversal ordering and delayed-cap provider rehearsal unverified. |
| Uncertain remote outcome | A lost Checkout, cap-update, or schedule response never authorizes another purchase, including after idempotency retention expires. Recover the exact durable attempt, prove cancellation when required, or retain the barrier. | Real provider flow unverified; retain required test. |
| Paid invoice absent locally | Another purchase is blocked until the provider payment has a durable ledger identity. | Real provider flow unverified; retain required test. |
| Refund / dispute | A full reversal invalidates that invoice while retaining its identity and independent grants; partial refunds do not silently revoke all access. | Real provider flow unverified; retain required test. |
| Account deletion | Cancellation/cleanup must finish before auth deletion. A failed cleanup leaves the account intact and offers retry. | Real provider flow unverified; retain required test. |
| Wrong mode/account/database | Mismatched keys, provider account, database binding, event mode, or origin fail before billing state changes. | Local guard tests pass; production remains disabled. |

Record actual invoice dates and amounts. A successful schedule-creation response,
portal URL, local fixture, or configuration preflight is not a substitute for
these lifecycle observations.

## Primary references

- [Subscription schedules](https://docs.stripe.com/billing/subscriptions/subscription-schedules): the initial automatic invoice is generally drafted before later finalization.
- [Customer portal limitations](https://docs.stripe.com/customer-management#limitations): scheduled subscription updates restrict portal modification/cancellation.
- [Subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks): payment, failure, and authentication events.
- [Recovery emails](https://docs.stripe.com/billing/revenue-recovery/customer-emails): hosted confirmation and failed-payment recovery settings.
- [Retry payment-method ordering](https://docs.stripe.com/billing/revenue-recovery/smart-retries): subscription defaults take precedence over customer defaults.

- [Supabase local configuration](https://supabase.com/docs/guides/local-development/cli/config): project isolation, local ports, Auth, and email capture.
- [Docker published-port defaults](https://docs.docker.com/engine/network/port-publishing/): use a loopback binding for local services.
- [Managed Payments Checkout](https://docs.stripe.com/payments/managed-payments/update-checkout): activation, eligible tax codes, and the managed Checkout flag.
