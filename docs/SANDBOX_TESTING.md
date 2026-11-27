# Stripe sandbox evidence

This is the test procedure and coverage matrix. Completed observations and their
limits are recorded in [SANDBOX_RESULTS.md](SANDBOX_RESULTS.md) and the
[additional revision-labeled rehearsals](SANDBOX_E2E_2026_11_14.md); listing a scenario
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
The recorded `820862e` outage rehearsal has now applied migrations 090–110 and
configured the cutoff in the isolated local database, then used a fresh post-cutoff
account. Do not reset that evidence or reuse a pre-cutoff account as a paid-cohort test.

## Evidence by revision

The first table preserves the earlier checkpoint in `SANDBOX_RESULTS.md`; its
validation counts and production-state statement are historical, not the current
release verdict. The newer observations below and the coverage matrix identify
their separate revisions.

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
| Earlier local validation | 873 unit tests, 48 SQL tests, and build (exit 0) passed at the earlier checkpoint; see its recorded revision in SANDBOX_RESULTS.md |
| Recorded checkpoint preflight | Not passed: 11 pass, one fail (public webhook endpoint absent), eight manual. Signed local CLI webhook delivery is separately proven |
| Production at that checkpoint | No production write, migration, deployment, or live charge was performed during that checkpoint |

Subsequent evidence is recorded in
[SANDBOX_E2E_2026_11_14.md](SANDBOX_E2E_2026_11_14.md):

- On the `3549471` local build, initial decline and SCA, off-session SCA recovery,
  renewal decline/recovery, a deliberate subscription-default card update, an
  automatic third USD 15 payment, and the dispute ledger transition passed.
  These results do not prove post-cutoff account admission on a newer build.
- On `820862e`, a fresh post-cutoff account paid while both Next and the Stripe
  CLI listener were stopped. Standalone recovery installed the original finite
  cap and reconciled exactly one paid invoice; an independent monitor and a
  second recovery pass verified health and idempotence. Scheduled hosted Edge
  recovery, hosted Vercel monitoring, capacity, and Stripe API outage tests remain open.
- The latest first-party stop initially returned HTTP 503 while Stripe's active
  rule for subscription cancellation by an agent key awaited owner review.
  After the owner approved the exact test subscription, the approval succeeded,
  the subscription was canceled, and retrying the actual cancel route returned
  200. There were no payable invoices; the ledger and earned access were unchanged,
  pending/stopping flags cleared, and the exact account's dashboard showed stopped
  payments with access through December 14 and three payments remaining. This is
  **approval-assisted stop**, not proof of unattended cancellation. Refund testing
  remains explicitly deferred by the owner.
- The same fresh post-cutoff, paid-and-approved-stopped disposable account was
  deleted through the actual Next form: response 303 to goodbye, Auth lookup 404,
  billing rows removed by cascade, and old authentication rejected. Provider
  invoice/subscription audit records remained in terminal state. A late owned
  paid-event replay returned 200 and recreated nothing. This account had no study
  or exam rows, so this does not prove populated practice-history deletion or
  deletion while a subscription is pending.
- With the new ordinary restricted application-runtime key, two fresh post-cutoff
  purchases passed unattended active-account deletion and protective cancellation
  after deliberate cap removal. Neither created an approval request. The existing
  agent key and approval rule were preserved. These are local sandbox results;
  live runtime policy and hosted scheduling remain separate gates.
- The cap-removal test exposed an admission defect after automatic cancellation.
  Migration120 now blocks on the preserved unacknowledged incident. Scoped review
  of the two intentional test incidents alone left admission blocked; a subsequent
  real worker pass (five verified, zero failed) and independent monitor (five
  inspected, complete) restored health, with zero attempted Stripe mutations and
  no change to ledger, access, or incident flags. The migration120 source freeze
  passed 918 unit and 90 PostgreSQL tests, type checking, and the production build.
- The live account's charge capability and inactive draft catalog are separately
  recorded in that evidence file. Neither activates application purchases; the
  intentional live Checkout guard remains in place.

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
coverage exists. `3549471` means the earlier local build; `820862e` means the
post-cutoff standalone-outage rehearsal. Stripe test clocks do not advance the
application clock: future ledger/entitlement calculations are not future dashboard
observations. Hosted operational delivery is separate from repository CI.

| Scenario | Required observation | Recorded coverage |
| --- | --- | --- |
| New Managed Payments purchase | FirstPass shows remaining payment count/maximum total, inclusive USD 15, the fourth-payment access term, stopping terms, and an explicit unchecked agreement box before any Checkout request. The server rejects stale count/version and records acceptance. Hosted Checkout identifies the Managed Payments flow and selected product. The owned subscription receives a freshly verified finite cancellation before fulfillment. Checkout return alone grants no access. | Real browser purchase passed; a second purchase exercised the final cap guard with owner-approved recovery. |
| Initial pending state | Dashboard uses verified state, offers refresh, and hides duplicate Checkout. Before a subscription exists, a hosted decline or challenge must not invent a subscription failure or grant access. The standard flow's draft interval is not a Managed Payments timing promise. | `3549471`: initial decline and failed SCA left Checkout open with no subscription, invoice, ledger entry, or paid access; subscription payment status correctly remained null. Local pending-state/UI tests also pass. |
| First paid invoice | Only a matching, fully paid invoice grants its period; signed-event delivery commits its identity exactly once. | Real browser, signed delivery, and ledger passed. |
| Fourth payment | A test-clock run produces exactly four qualifying monthly payments, stops automatically, and grants 730 days from payment four. No automatic fifth invoice or new purchase. Repeat with delayed completion/cap events; an ordinary happy-path run is insufficient. | Ordinary four-payment test clock passed. `820862e` separately proved delayed initial-cap recovery with Next/listener offline; that scenario has not been advanced through four payments. |
| Interrupted purchase | Stop after one or two paid invoices; later resume only the remaining payments after unpaid invoices are resolved. No reset to four. | Approval-assisted stop after one paid invoice passed and retained three payments remaining. A later resumed purchase has not yet been executed. The earlier unused Checkout expiration is not stop/resume coverage. |
| Return URL tampering | Changing `billing=processing` or similar query values cannot grant access, report payment success, or create pending state. | Local regression passed; real tampered-return rehearsal not recorded. |
| Failed initial payment | A hosted failure before subscription creation grants no access. A failed owned invoice uses durable failure/recovery state and blocks duplicate purchase; recovery is offered only for an actionable invoice. | `3549471`: real insufficient-funds failure left no subscription or access. Successful retry in the same Checkout produced exactly one subscription, paid invoice, ledger entry, and verified cap. |
| Failed renewal | The paid period and independent grants remain; recovery changes payment state without erasing their access. | `3549471`: real renewal decline produced durable `failed` state and retained the original paid invoice. The actual recovery route and hosted payment produced the second paid entry, cleared status, and preserved the cap. Independent-grant reversal combinations remain fixture coverage. |
| Authentication required | An SCA test follows the hosted invoice flow, completes authentication, receives the paid event, and restores the appropriate access. | `3549471`: initial challenge failure/retry and off-session renewal SCA passed. The recovery route returned 200; completing hosted authentication produced the second paid entry and cleared `action_required`. |
| Change failed card | The recovered subscription actually charges the replacement card. Verify subscription-versus-customer default-payment-method precedence. | `3549471`: paying the recovery invoice did not replace the subscription default. A deliberate portal update set the successful subscription override; advancing its clock then produced the automatic third USD 15 payment, three ledger entries, and unchanged original cap. |
| First-party stop | Stop before initial finalization and again after a paid month. Confirm schedules/subscriptions stop, payable invoices cannot collect later, and access/reports remain. | `820862e` post-cutoff account: after owner approval, the exact subscription was canceled and actual cancel-route retry returned 200; zero payable invoices, unchanged ledger/access, cleared pending/stopping flags. Exact-account browser review confirmed stopped copy, full access through December 14, and three payments remaining. This proves approval-assisted paid stop. The later ordinary sandbox runtime key canceled automatically through active-account deletion and cap recovery, without approval requests; direct stop/resume and pre-finalization cases remain separately scoped. |
| Stop failure / timeout | No false success. The durable stopping barrier prevents a new setup, and retry resolves the same provider state. | Initial HTTP 503 was traced to the active Stripe rule requiring review for subscription cancellation by an agent key. After exact owner approval succeeded, retry returned 200 and cleared the barrier without changing access. This proves approval-required recovery, not a network-timeout rehearsal. The later ordinary sandbox runtime key passed unattended cancellation without changing the agent-key approval rule; live policy remains separate. |
| Offers paused | Existing customers can manage, recover, or stop payment. New Checkout is refused and the pricing page is absent. | Local controls/rendering coverage; real provider servicing while paused not recorded. |
| Portal | Invoice history and card updates work for the selected Managed Payments subscription and retained standard schedule flow. Managed Payments cancellation controls are disabled; no "Don't cancel subscription" or other reactivation route can remove the finite cap. Verify the actual hosted destination before changing client URL restrictions. FirstPass stop is authoritative; verify no hidden retention offer. | Browser reactivation fix verified. `3549471` also verified subscription-default replacement and its subsequent automatic third payment. External Link order controls and any retained standard-schedule compatibility remain separate unverified cases. |
| Removed or extended cap | An owned, resolved Managed Payments mandate is checked against fresh provider state. A removed or extended cancellation bound creates a durable operator alert and stops future collection; unpaid invoices close and paid access remains. An uncertain stop stays retryable. Explicit reconciliation detects missed events, reports violations in dry runs, and applies the same guard only with sandbox `--apply`. | Real removed-cap alert and approval-assisted cancellation passed; autonomous cancellation under intended runtime policy remains blocked/unverified. |
| Duplicate / delayed events | Replays do not repeat setup, payments, or grants. A delayed paid event cannot revive a refunded/disputed invoice. | `3549471`: authentic paid and earlier SCA events were locally re-signed; both returned 200 without changing the paid ledger. `820862e`: missed completion/payment recovery and its repeat preserved one invoice and the same cap. Reversal replay ordering remains fixture-only coverage. |
| Uncertain remote outcome | A lost Checkout, cap-update, or schedule response never authorizes another purchase, including after idempotency retention expires. Recover the exact durable attempt, prove cancellation when required, or retain the barrier. | `820862e` proves missed event delivery with the app offline. It does not simulate a lost Stripe create/update response or arbitrary provider outage; those remain unverified provider cases. |
| Paid invoice absent locally | Another purchase is blocked until the provider payment has a durable ledger identity. | `820862e`: a paid provider invoice with zero local entries was recovered once. The same scenario did not attempt another purchase before recovery; that refusal remains local regression coverage. |
| Refund | A full refund invalidates that invoice while retaining its identity and independent grants; partial refunds do not silently revoke all access. | Owner-deferred, not passed. The authorized partial-refund attempt returned 403 `more_permissions_required`; read-back found no refund. No alternate credential was used and no further refund action is authorized by this test record. |
| Dispute | A disputed invoice retains its identity and ceases granting paid access without erasing independent grants. | `3549471`: real asynchronous test-card dispute was received through signed delivery; the sole invoice became disputed, paid access ended, four payments remained, and the cap stayed verified. This is backend evidence; independent-grant combinations remain fixture coverage. |
| Account deletion | Cancellation/cleanup must finish before auth deletion. A failed cleanup leaves the account intact and offers retry. | `820862e`: actual Next form deleted the fresh post-cutoff, paid-and-approved-stopped account (303 to goodbye; Auth 404; billing cascade complete; old auth rejected). Terminal provider invoice/subscription audit records remained. Late owned paid replay returned 200 without recreating state. No study/exam rows existed in this fixture. A later fresh paid account was deleted through the actual application form while its subscription was active: the ordinary runtime key canceled automatically, left zero payable invoices, and completed Auth/billing erasure with old-token rejection and harmless paid-event replay. Populated-history and pending-subscription deletion remain unverified. |
| Wrong mode/account/database | Mismatched keys, provider account, database binding, event mode, or origin fail before billing state changes. | Local guard tests pass; production remains disabled. |

Record actual invoice dates and amounts. A successful schedule-creation response,
portal URL, local fixture, or configuration preflight is not a substitute for
these lifecycle observations.

The "New Managed Payments purchase" row records the agreement box the purchase
had when it was run. Since November 15, 2026 the purchase is one screen
(`/full-access`) and pressing its button is the agreement, under consent version
`firstpass-managed-step1-v3`. That screen has not been run against the provider;
see [the v3 record](CURRENCY_DISCLOSURE.md#one-screen-purchase-v3).

## One-payment purchase

**Run on November 15 and 16, 2026**, in test mode on a local server: five test
purchases of the one-payment purchase
([BILLING.md](BILLING.md#one-payment-purchase)), with two full refunds, a
partial refund and a dispute.
[What the rehearsal showed](BILLING.md#what-the-rehearsal-showed) has the
results. One step differed from the list below: `stripe listen` was not run.
Each real sandbox event was read from Stripe by id, signed with the SDK's test
helper and posted to the local route. The steps are kept for the next
rehearsal.

Before that rehearsal, one thing was looked at, read-only, on November 15,
2026: the objects the
earlier monthly rehearsals left in the sandbox (twelve Checkout Sessions, eight
PaymentIntents and their Charges, listed with the Stripe CLI; nothing was
created or changed). They show the representation the one-payment checks
expect, on subscription-mode objects:

| Object | Observed |
| --- | --- |
| Checkout Session (twelve; nine paid, three expired unpaid) | `currency` `usd`; `amount_subtotal` = `amount_total` = 1500; no discount or shipping; one line with the same figures; `managed_payments.enabled`; `discounts` empty; `shipping_cost` null. On the paid ones `total_details.amount_tax` is 143 (250 on the euro one) and equals the line's tax; on the unpaid ones it is 0. |
| The session paid in euros | The same US-dollar amounts, with `presentment_details` of 1415 `eur`. |
| PaymentIntent | `succeeded`, `usd`, `amount` = `amount_received` = 1500, `managed_payments.enabled`; `presentment_details` only on the euro one. |
| Charge | `paid`, `usd`, 1500, nothing refunded, not disputed, the PaymentIntent's own customer and id, and the same `presentment_details`. |

That is evidence about how Managed Payments reports currency, tax and
presentment. It is not a one-payment purchase.

### What blocked running it from the branch that built it

This is the record from before the rehearsal ran. The owner then copied the
sandbox settings into a worktree himself, and the rehearsal ran from there.

The branch was built in a separate worktree, by a session that was not
permitted to touch the sandbox workspace. Three things a test-mode purchase
needs were therefore out of reach, and none of them is a code problem:

1. **The sandbox settings and database.** The only local Supabase stack
   (project `firstpass-billing`, API on `127.0.0.1:54331`) and the `.env.local`
   that points at it with the test Stripe settings belong to the sandbox
   workspace. The worktree has no `.env.local`, and the one in the main
   checkout points at the production project, which must never be used for
   this. The purchase also needs this branch's migration applied to that local
   database.
2. **The webhook forwarder.** `stripe listen` prints the signing secret when it
   starts, so the account owner starts it.
3. **A test one-time price.** None exists in the sandbox yet. Creating it is a
   write to the sandbox account with its credentials.

### What to run

Everything below is test mode, on localhost, against the disposable local
database. Use only Stripe's published test cards. Nothing here touches the live
account or the production project, and nothing here costs money: no real
payment is taken.

Run the commands from a checkout of this branch, with the sandbox `.env.local`
in it. The branch's own worktree works: copy the sandbox `.env.local` into it.
That file holds settings only, so it works from any checkout. Do not use the
main checkout's `.env.local`, which points at the production project.

1. Apply the one-payment migration to the **local** sandbox database, and only
   that one. `LOCAL_DB_URL` is the "DB URL" that `supabase status` shows for the
   sandbox project (port `54332`). The migration is additive, apart from
   replacing the body of `reserve_billing_checkout` in place, which changes
   nothing for an account with no one-payment record.

   ```sh
   psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261115010000_billing_one_payment.sql -c "notify pgrst, 'reload schema'"
   ```

2. Create the test price in the sandbox, on the product the test monthly price
   uses (`stripe prices retrieve <the STRIPE_PRICE_ID in .env.local>` shows its
   `product`). The amount is the one in `lib/site/legal.ts`, in cents.

   ```sh
   stripe prices create --product <prod_…> --currency usd --unit-amount 5900 --tax-behavior inclusive
   ```

3. Add two lines to that `.env.local`, then check the configuration.
   `one_payment_setting`, `one_payment_price` and `one_payment_schema` must
   pass.

   ```sh
   STRIPE_ONE_PAYMENT_PRICE_ID=<the price_… just created>
   BILLING_ONE_PAYMENT=1
   ```

   ```sh
   node --env-file-if-exists=.env.local tools/billing-preflight.mjs
   ```

4. Start the forwarder and the app, each in its own terminal. If the forwarder
   prints a signing secret different from `STRIPE_WEBHOOK_SECRET` in
   `.env.local`, update that line before starting the app.

   ```sh
   stripe listen --forward-to localhost:3000/billing/events
   ```

   ```sh
   npm run dev
   ```

5. Sign up at `http://localhost:3000/signup` with a new address. The account
   must be created after the sandbox launch cutoff, or it has founding access
   and is not offered a purchase.

6. Open `http://localhost:3000/full-access`. Press "Agree and continue to
   payment" and pay on Stripe's page with `4242 4242 4242 4242`, any future
   expiry, any CVC and a US address.

7. Replay the payment event: take the `checkout.session.completed` event id
   from the forwarder's output.

   ```sh
   stripe events resend <evt_…>
   ```

8. Refund the payment in full, from the sandbox Dashboard or with the id in
   the purchase record (`payment_intent_id`).

   ```sh
   stripe refunds create --payment-intent <pi_…>
   ```

9. Remove `BILLING_ONE_PAYMENT=1` from `.env.local` afterwards if the sandbox
   is to go back to the monthly offer.

### What to look for

| Step | Required observation |
| --- | --- |
| Plans page and `/full-access` | The one-payment card and screen: the price, what it buys, one button, the agreement sentence, the refund line and the currency line. No payment count, no cap, nothing about stopping. |
| Checkout | Stripe's page shows one payment of US$59.00 with tax included, sold through Link. No subscription wording. |
| Return | The dashboard shows "Payment pending" until the event arrives. The `billing=processing` return grants nothing by itself. |
| After the event | The forwarder shows `200` for `checkout.session.completed`. The dashboard shows full access until a date 730 days from the payment, and "You paid once for this access. No more payments will be taken." No "Stop future payments". |
| Database | One row in `billing_one_payment_purchases` with `status = 'paid'`, the amount, 730 days, `paid_at` and `access_until`. One pass in `memberships.state -> 'passes'`. No new row in `billing_cap_jobs` or `billing_alerts`, and `billing_purchase_health()` unchanged. |
| Replayed event | `200`, and `paid_at`, `access_until` and the dashboard date do not move. |
| A second purchase | `/full-access` sends the account back to its dashboard. A direct request to `/api/billing/one-payment` is refused. |
| Refund | The forwarder shows `200` for `charge.refunded`. The row is `refunded` with `reversed_at` set, the pass is `refunded`, and the dashboard is back on the free plan with the weekly allowance. Replaying the paid event does not bring the access back. |

```sql
select status, amount_cents, access_days, paid_at, access_until, reversed_at
  from billing_one_payment_purchases order by created_at desc limit 1;
select state -> 'passes' from memberships
  where user_id = (select user_id from billing_one_payment_purchases order by created_at desc limit 1);
select count(*) from billing_cap_jobs;
select count(*) from billing_alerts;
select billing_purchase_health();
```

If the payment succeeds at Stripe and the event is answered with `503`, a check
in `lib/billing/one-payment.ts` did not match what Stripe really sends. Nothing
is granted in that case, which is the safe direction, and the mismatch is the
finding: record which field differed. The table above already shows three of
the things those checks lean on. What only this rehearsal can show is the rest:
that Stripe accepts a payment-mode session under Managed Payments with these
parameters, that the session carries its PaymentIntent, and what a refund's
event and Charge look like.

Also worth one look each, since nothing has shown them: a payment in another
currency (a non-US address on Stripe's page), what "Manage payment" shows for a
one-time purchase, and a dispute (`4000 0000 0000 0259`), which should end the
access as the refund does.

Record the date, the tested commit, the object identities and the result in the
review evidence, as for the other scenarios. Do not record keys, the signing
secret, hosted URLs or card details.

## Renewing plans

**Not run.** The renewing plans ([BILLING.md](BILLING.md#renewing-plans)) were
built on November 17, 2026 in a separate worktree. The session that built them
could reach the live Stripe account read-only and no sandbox, and the worktree
has no `.env.local`, so no test-mode purchase was made. What was run instead is
listed in
[BILLING.md](BILLING.md#what-is-not-verified-renewing-plans). This section was
written as the rehearsal to run before the switch was turned on for buyers. The
owner chose on November 17, 2026 to turn the switch on without it, so the plans
are on sale and this is still not run. None of it has been tried, so treat each
step as a plan and not as a record.

Everything below is test mode, on localhost, against the disposable local
database, with Stripe's published test cards only. Nothing here touches the
live account or the production project, and nothing here costs money.

### What to run

Use a checkout of the branch with the sandbox `.env.local` in it, as for the
[one-payment rehearsal](#what-to-run). Do not use the main checkout's
`.env.local`, which points at the production project.

1. Apply `supabase/migrations/20261117010000_billing_renewing.sql` to the
   **local** sandbox database, and only that one, then reload the schema, the
   same way as step 1 of the one-payment rehearsal.
2. Create two test prices in the sandbox, on the product the other test prices
   use. Each is recurring, US dollars, tax behaviour inclusive, licensed, per
   unit, with no trial:

   | Plan | Amount | Interval |
   | --- | --- | --- |
   | Monthly | 900 | every 1 month |
   | Annual | 9900 | every 1 year |

3. Add three lines to that `.env.local`, then run the preflight.
   `renewing_setting`, `renewing_monthly_price`, `renewing_annual_price` and
   `renewing_schema` must pass.

   ```sh
   STRIPE_RENEWING_MONTHLY_PRICE_ID=<the monthly price_…>
   STRIPE_RENEWING_ANNUAL_99_PRICE_ID=<the annual price_…>
   BILLING_RENEWING=1
   ```

   ```sh
   node --env-file-if-exists=.env.local tools/billing-preflight.mjs
   ```

4. Start the forwarder and the app, sign up with a new address created after
   the sandbox launch cutoff, and open `http://localhost:3000/full-access`, as
   in steps 4 to 6 of the one-payment rehearsal.
5. Buy the monthly plan with `4242 4242 4242 4242`.
6. Replay the `checkout.session.completed` event.
7. Press "Cancel renewal" on the dashboard, and confirm.
8. With a second new account, buy the annual plan, then refund its payment in
   full from the sandbox Dashboard.
9. With a third new account, buy the monthly plan and let a renewal happen.
   That needs time to pass at Stripe. The earlier monthly rehearsal advanced a
   Stripe test clock ([SANDBOX_RESULTS.md](SANDBOX_RESULTS.md)); whether a
   subscription made by this Checkout can be put on one has not been tried. A
   test clock does not advance the application's or the database's clock.
10. Remove the three lines from `.env.local` afterwards if the sandbox is to go
    back to the earlier offer.

### What to look for

| Step | Required observation |
| --- | --- |
| Plans page and `/full-access` | The two prices, that the plan renews until cancelled, how to cancel, and the refund of the first payment only. Nothing about a further year after not passing, and no count of questions. |
| Checkout | Stripe's page shows the plan chosen at US$9.00 a month or US$99.00 a year with tax included. Write down what it prints under the price and what it says about renewal: the product's name and description are printed there. |
| Return | The dashboard shows "Payment pending" until the event arrives. The `billing=processing` return grants nothing by itself. |
| After the event | The forwarder shows `200` for `checkout.session.completed` and for `invoice.paid`. The dashboard shows full access, the date the plan renews and its price, and a "Cancel renewal" button. |
| Database | One row in `billing_renewing_subscriptions` with `status = 'active'`, the plan, the amount, the subscription and `current_period_end`. One pass in `memberships.state -> 'passes'` with `kind` `renewing`, ending 24 hours after the period Stripe's invoice line states. No new row in `billing_cap_jobs` or `billing_alerts`. |
| Replayed event | `200`, and the pass and the dashboard date do not move. |
| A second purchase | `/full-access` sends the account back to its dashboard. A direct request to `/api/billing/renewing` is refused. |
| Cancel renewal | The subscription at Stripe has `cancel_at_period_end` set. The dashboard says the renewal is cancelled, and full access is still shown to the same date. |
| Refund | The forwarder shows `200` for `charge.refunded`. The pass is `refunded`, the subscription at Stripe is cancelled, the row is `ended`, and the dashboard is back on the free plan. Replaying the paid event does not bring the access back. |
| Renewal | A second pass for the next period after `invoice.paid`. Note how long the renewal invoice stayed a draft, and whether the buyer kept full access through it. |
| Stripe's emails | What Stripe sends the buyer at purchase, before a renewal and after a failed one. The site sends none of these. |

```sql
select status, plan, amount_cents, subscription_id, provider_status, current_period_end, ends_at, ended_at
  from billing_renewing_subscriptions order by created_at desc limit 1;
select state -> 'passes' from memberships
  where user_id = (select user_id from billing_renewing_subscriptions order by created_at desc limit 1);
select count(*) from billing_cap_jobs;
select count(*) from billing_alerts;
```

## Coherent mode-aware live release — not yet enabled

The isolated live-wiring change adds the server-only `BILLING_LIVE_PURCHASES`
release switch, default `0`. It does not activate the switch, deploy services or
close readiness gates. Live Managed Checkout validates the mode of created,
reused and expired sessions and customers; standard Checkout remains test-only.
The signed, account-bound webhook can complete an owned live purchase while both
new-offer switches are off. Paid access still requires a verified paid invoice.

1. Review the complete integrated revision and its live-mode fixtures: positive
   creation, pending/expired/completed-session replay, wrong-mode/account/origin
   refusal, signature verification, and offers-off servicing. An archived price
   or product must still allow an already owned purchase to acquire its cap;
   signed webhook and worker fixtures cover this separately from the active
   catalog required for new purchases. Public pricing,
   purchase links, consent entry and dashboard Checkout are absent when the live
   release switch is off. Existing access, portal, stop, recovery and webhook
   servicing remain independent. The release switch does not alter the immutable
   launch cutoff, founding grant or fresh worker/monitor admission checks.
2. Keep `BILLING_LIVE=0` and `BILLING_LIVE_PURCHASES=0` during preparation. Deploy
   the selected release with `BILLING_PROVIDER_MODE=live`,
   `BILLING_INTEGRATION=managed_payments`, `BILLING_ORIGIN=https://firstpassmd.com`
   and mode/account-matched provider credentials only when that deployment is
   ready for servicing. Bind the production database to the intended live account
   before accepting events; never reuse a sandbox ledger or fall back to test mode.
3. With offers off, deploy and verify the intended runtime credential/policy,
   signed webhook, independent scheduled worker/monitor, durable incident handling,
   outage handling, and capacity. The owner confirmed `support@firstpassmd.com`
   and deferred Resend setup and delivery/receipt rehearsal; those email checks
   are not current release blockers and must not be labeled passed. A local
   standalone pass or successful hosted build does not close these operational gates. A recovered, closed cap job must not clear an
   unacknowledged cap incident. Migration 120 and its local operator rehearsal
   verified that acknowledgment alone cannot reopen admission: fresh worker and
   independent monitor evidence is still required. Preserve this gate in the
   deployed release and verify the same operational sequence there.
   Approval-assisted paid stop and its retry passed; unattended cancellation then
   passed under the separate sandbox application runtime key. Verify the
   corresponding live policy and resumed purchase behavior. Deletion after an
   approved stop and deletion with an active paid subscription passed; retain the
   separate pending-subscription and populated-history cases.
4. Retain the owner's confirmation that physician, legal and name reviews are
   complete. The owner explicitly removed documentary review details and explanation
   completeness as launch prerequisites. Explanation content remains 0/604 and
   deferred; no missing text is represented as approved. Preserve the owner-deferred
   refund status and resolve remaining currency and Link-control risks. After the
   remaining technical and operational gates pass, activate the reviewed live
   catalog, configure the immutable
   future launch cutoff with a matching deployment setting, use the actual legal
   effective date, and perform the specifically scoped production verification.
5. Run the read-only preflight against the intended deployment configuration.
   Require every machine check to pass and retain evidence resolving the manual
   findings. Live Managed reports include `live_purchase_release_readiness`
   (12 manual checks; test Managed remains 11) and `livePurchaseRelease` separately;
   setting a flag never clears readiness findings. The release operator then sets
   `BILLING_LIVE_PURCHASES=1` together with `BILLING_LIVE=1` and the exact immutable
   `BILLING_LAUNCH_AT`, using the approved deployment mechanism. No purchases are
   admitted before that instant; the database clock remains authoritative. Verify
   the actual deployment's public offers, consent, account binding and cap health.

To pause new live purchases, set `BILLING_LIVE_PURCHASES=0`. Keep the configured
provider, event destination and recovery services running: payments and access
already acquired still require servicing. This release pause leaves entitlement
gating unchanged. `BILLING_LIVE` remains the existing access-rollout flag; setting
it to `0` also restores its existing free-access behavior, so use the new release
switch for a purchase-only pause. A DB incident pause continues to reject new
Checkout through the existing health gate even if both environment switches are on.

Keep new offers paused throughout preparation. Existing purchase servicing must
remain usable during an offer pause; successful readiness checks never set the
offer flag by themselves.

## Primary references

- [Subscription schedules](https://docs.stripe.com/billing/subscriptions/subscription-schedules): the initial automatic invoice is generally drafted before later finalization.
- [Customer portal limitations](https://docs.stripe.com/customer-management#limitations): scheduled subscription updates restrict portal modification/cancellation.
- [Subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks): payment, failure, and authentication events.
- [Recovery emails](https://docs.stripe.com/billing/revenue-recovery/customer-emails): hosted confirmation and failed-payment recovery settings.
- [Retry payment-method ordering](https://docs.stripe.com/billing/revenue-recovery/smart-retries): subscription defaults take precedence over customer defaults.

- [Supabase local configuration](https://supabase.com/docs/guides/local-development/cli/config): project isolation, local ports, Auth, and email capture.
- [Docker published-port defaults](https://docs.docker.com/engine/network/port-publishing/): use a loopback binding for local services.
- [Managed Payments Checkout](https://docs.stripe.com/payments/managed-payments/update-checkout): activation, eligible tax codes, and the managed Checkout flag.
