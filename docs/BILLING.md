# Billing implementation and validation

## Live state: November 15, 2026

Read this section first. Everything below it was written while the paid plan
was being prepared. Its opening still describes a branch under review and still
says to keep the switches off. That is dated evidence, not the current state.

**Offer recorded on November 18, 2026, 00:10 UTC** (November 17
in Pacific time). The [renewing plans](#renewing-plans): US$9 a month or US$89
a year, tax included, charged again each period until the buyer cancels, with a
full refund of the first payment within 14 days. They replace the one-payment
purchase for a new buyer.
[On sale since November 18, 2026](#on-sale-since-november-18-2026) has what was
done and what was read on production that day. No purchase of a renewing plan
has been made, in a sandbox or live.

**What a new buyer was offered from November 16, 2026, 00:21 UTC** (November 15
in Pacific time) **until then.** The [one-payment purchase](#one-payment-purchase):
US$59 once, tax included, for 730 days of full access, with the same 14-day
refund. The capped monthly offer described next was no longer offered to a new
buyer. An account with a monthly purchase under way keeps its monthly screens
and terms, and the US$15 and US$59 prices stay active in Stripe.
[Live since November 16, 2026](#live-since-november-16-2026) has what was done
and what was read on production that day.

**What went live on November 15.** New purchases opened on 2026-11-15 at
18:22:13 UTC, the launch cutoff recorded in `billing_launch`. The offer was the
capped subscription under "Terms implemented": US$15 a month with tax included,
four payments at most, and the fourth buys 730 days. Since 19:44 UTC that day
the monthly purchase is one screen at `/full-access` (pull request #77), under
consent version `firstpass-managed-step1-v3`. The recovery worker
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
monitor has not been rehearsed on production. For the one-payment purchase, no
live Checkout page has been opened and no live payment, refund or dispute has
run ([what is not verified](#what-is-not-verified)).

### A purchase by the owner is not required to ship

The owner's first instruction of November 15 put a real-money purchase test last
of all the go-live work, because cash is tight. Later the same day he removed it
as a requirement: by his decision of November 15, 2026, a purchase by him is not
required to ship billing to production. For anyone working here:

- Do not ask the owner to make a live purchase, and do not list one as a step.
- Nobody working for him makes a live charge, or enters card details anywhere
  except test mode on a local server.
- Prove things without a charge: test mode on a local server (the owner starts
  `stripe listen` himself) and read-only checks of production.
- Where two routes do the same job, say which one costs money and lead with
  the free one.

**A known state, not a blocker.** Without a real purchase, taking money in live
mode stays unproven until the first real customer pays. That first purchase
shows working or failing in four places:

- the billing-health alert ([BILLING_WATCHDOG.md](BILLING_WATCHDOG.md)), which
  now also turns unhealthy when a one-payment page that Stripe reports as paid
  is refused by a check here
  ([a payment taken and not confirmed](#a-payment-taken-and-not-confirmed));
- the deliveries on the live webhook endpoint in Stripe
  (`https://firstpassmd.com/billing/events`): each should answer 200;
- the buyer's row in `billing_one_payment_purchases`: `paid`, with `paid_at` and
  `access_until` set;
- the buyer's dashboard: "Full access until" the end date.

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
- Behind a switch, a new buyer is instead offered one payment for a fixed
  number of days. The switch is off by default in the code and has been on in
  production since November 16, 2026, 00:21 UTC. It is described in
  [One-payment purchase](#one-payment-purchase) and changes none of the terms
  above for a purchase made by monthly payments.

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

Which purchase a new buyer is offered is a separate setting again,
`BILLING_ONE_PAYMENT`, off by default. It chooses between the capped monthly
purchase and the [one-payment purchase](#one-payment-purchase); it does not put
anything on sale by itself and does not change the three controls above.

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

## One-payment purchase

Live for new buyers since November 16, 2026, 00:21 UTC (November 15 in Pacific
time, the date on the Terms). It was prepared on November 15 behind a switch
that is off by default in the code. With the switch off, what a buyer sees and
what the server does are what they were before this change, and the tests that
held the capped purchase pass unchanged. A test-mode rehearsal on a local
server ran on November 15 and 16
([what the rehearsal showed](#what-the-rehearsal-showed)). No live purchase has
been run through it, and [what is not verified](#what-is-not-verified) lists
the gaps.

### Live since November 16, 2026

The owner gave his yes to the six steps of the [deploy order](#deploy-order) on
November 15, and on November 16 to the migration as it finally stood, with the
alert kind added. What was done, in UTC on November 16:

| When | What |
| --- | --- |
| 00:13:17 | Migration `20261115010000_billing_one_payment.sql` applied to production with `supabase db push`, after a dry run that listed that one file. |
| 00:13:36 | Pull request #79 merged at the tested commit `7f33573` (merge commit `fea46af`). Production deployed it with the switch unset, and `/pricing` still read US$15 a month. |
| 00:15:58 | Live price `price_1UcDaULMBey7RgXSO8iyFQyF` created on `prod_firstpass_step1_v1`: US$59.00, US dollars, one-time, tax inclusive, lookup key `firstpass_step1_one_payment_usd59_v1`. The monthly price `price_1Ubo5RLMBey7RgXSoXpqFie3` is unchanged and active. |
| 00:16 | `STRIPE_ONE_PAYMENT_PRICE_ID` set in Vercel production and production redeployed, switch still unset. |
| 00:19:43 and 00:20:25 | Headline changed to "Your FirstPass payments and receipts." on both live portal configurations: `bpc_1Ubo5eLMBey7RgXSaxs4CNy3`, the default, and `bpc_1Ubo61LMBey7RgXSyBJSlFbq`, the one the site uses. Read back: nothing else on either changed. |
| 00:20:40 | `BILLING_ONE_PAYMENT=1` set in Vercel production and production redeployed, ready at 00:21. |

The price and the headline were changed in Stripe's dashboard, because the
connector the session had could read the live account and not write to it. Each
was read back through the API afterwards. The dashboard's customer portal
settings page edits either configuration; its shell is read-only in live mode.

What was read on production after the switch, changing nothing:

- `/pricing` reads "One payment of US$59, including tax, for 730 days of full
  access." and no longer mentions US$15. `/terms` has the one-payment section
  and is dated November 15, 2026. `/privacy` has the one-payment sentence.
  Signed out, `/full-access` goes to sign-up.
- `billing_purchase_health()` is healthy, `billing_schema_health()` is true
  throughout, and `billing_one_payment_schema_health()` is true for the table,
  its six functions and the alert kind.
- The live price meets every condition of `verifiedOnePaymentPrice`, and the
  product's name and description do not mention a month.

The preflight command itself was not run against production. The live Stripe
key is stored write-only in Vercel and is on no development machine. Its four
one-payment checks were covered one at a time, as above; the setting check by
the live page showing the one-payment offer, which it does only when all three
conditions of [the switch](#the-switch) hold.

No workflow vouched for the merge
([checks while GitHub Actions is not running](#checks-while-github-actions-is-not-running)).
The type check, `npm test`, the worker's checks and the database suite were run
locally on the merged code. Only docs changed after that run, and the unit
tests were run again on the merged commit.

### What it is

A new buyer pays once: US$59, tax included, for 730 days of full access from
that payment, with the same 14-day refund. The owner decided the amount on
November 15, 2026 (US$49 was the alternative and is closed); the refund window
is unchanged, and
[changing the amount](#changing-the-amount) says what a different figure would
touch. Both figures are single constants,
`onePaymentUsd` and `onePaymentDays` in `lib/site/legal.ts`, re-exported as
`ONE_PAYMENT_USD` and `ONE_PAYMENT_DAYS` in `lib/billing/terms.ts`.

It is Stripe Checkout in payment mode under Managed Payments
(`mode: 'payment'`, `managed_payments: { enabled: true }`), with one line: the
configured one-time price, quantity one. No subscription, schedule or invoice
cycle is created, so there is nothing to cap, stop or recover.

The purchase screen is shorter than the monthly one: the price, what it buys,
one button, one agreement sentence, the refund line and the currency line. It
states no payment count, no cap and nothing about stopping. The wording, word
for word, is in [the dated record](CURRENCY_DISCLOSURE.md#one-payment-purchase-v1).

### The switch

The one-payment purchase is offered only when all three hold:

- `BILLING_ONE_PAYMENT=1` (exactly `1`);
- `STRIPE_ONE_PAYMENT_PRICE_ID` is a price id (`price_…`);
- the integration is Managed Payments (`BILLING_INTEGRATION` unset or
  `managed_payments`).

Anything else, including a switch with no price, is the capped monthly offer
exactly as before. A half-made setting therefore never leaves a button that
cannot open Checkout. The switch chooses the offer only:

- It does not put anything on sale. `BILLING_LIVE`, the launch cutoff and
  `BILLING_LIVE_PURCHASES` decide that, as before.
- It is not read when servicing a purchase. A one-payment purchase already made
  keeps its access, and is still refunded or disputed correctly, with the switch
  off. So is a monthly purchase with the switch on.

Who reads it:

| Where | How | Why |
| --- | --- | --- |
| `/pricing`, `/terms`, `/privacy` | `shownOffer()` in `lib/site/pricing-copy.ts` | Public pages describe what a new buyer is offered. |
| `/full-access`, the dashboard prompt and plan | `plan.offer` from `planFor` | An account with a monthly purchase under way keeps the monthly offer, whatever the switch says. |
| `POST /api/billing/one-payment` | `onePaymentOffered()` | The route is a 404 unless billing is live and the switch offers the purchase. |

The browser is told nothing about the switch. The purchase screen posts only its
agreement, and the server decides. The monthly route, `/api/billing/checkout`,
is unchanged and still there with the switch on: an account part-way through a
monthly purchase continues through it. No screen offers it to a new buyer.

### Kept apart from cap recovery

The recovery worker (`supabase/functions/billing-cap-recovery`) is deployed
separately and carries its own copy of the accepted consent versions. It sends
any purchase whose recorded version it does not know to manual review, and one
job in manual review makes `billing_purchase_health()` unhealthy, which refuses
every later Checkout. That is why a new monthly consent version needs the worker
redeployed first.

A one-payment purchase has no cap to recover. So a purchase that goes through
goes nowhere near `billing_cap_jobs`, the worker or the purchase-health gate, by
construction:

- Its record is its own table, `billing_one_payment_purchases`, written only by
  its own six functions. None of them writes a managed-checkout column on
  `memberships` (the only columns the `billing_cap_jobs` trigger watches), calls
  `assert_billing_purchase_health()`, or records a `billing_alerts` row.
- Its consent version, `firstpass-one-payment-step1-v1`
  (`ONE_PAYMENT_TERMS_VERSION`), is stored on the purchase row. It is never
  written to `memberships.checkout_consent_version`, which is where a cap job
  and the worker take the version they check, and it is deliberately not one of
  the versions `supportedPaymentMandate` accepts.
- Its Checkout Session is marked with the metadata key `firstpass_offer`, not
  `firstpass_plan`, `cycle_id` or `checkout_attempt`, and it has no subscription.
  Stop, recovery, the cap monitor and invoice ownership select on those, so none
  of them can pick it up.

Three consequences, all deliberate:

- **No worker redeploy**, for this purchase or for any later version of its
  wording. The deployed worker never sees one.
- The purchase-health gate does not stop a one-payment purchase, and a purchase
  that goes through cannot trip it. A cap incident pauses capped Checkout only.
  To pause every new purchase, set `BILLING_LIVE_PURCHASES=0`.
- The outside alert hears of one thing only: a page Stripe reports as paid that
  a check here refuses
  ([a payment taken and not confirmed](#a-payment-taken-and-not-confirmed)).
  `/api/billing/health` still reads `billing_purchase_health()` and nothing
  else. Applying the migration, deploying this code or selling a one-payment
  purchase that is confirmed cannot change its answer.

Tests that hold this, on a real PostgreSQL database with every migration loaded
(`test/database/one-payment.test.mjs`):

- "the whole purchase, refund included, never creates a cap job or an alert and
  never writes a managed checkout column";
- "the purchase-health gate reads nothing of a one-payment purchase: healthy
  before, identical after";
- "a closed purchase-health gate stops the capped Checkout and does not stop a
  one-payment purchase".

And in the unit tier: "its wording has its own version, which the recovery
worker never needs to know" (`test/unit/one-payment.test.mjs`) and "the route
cannot reach the capped purchase, its worker or the health gate"
(`test/unit/one-payment-route.test.mjs`).

**The two changes outside its own table.** The migration replaces the body of
`reserve_billing_checkout(uuid)` in place, adding one check: an account with a
one-payment Checkout page still open, a one-payment payment still settling, or a
one-payment purchase still running, is refused a capped Checkout. And it widens
the list of alert kinds `billing_alerts` accepts by one,
`one_payment_unconfirmed`; the three earlier kinds are kept as they were. The health assertion still runs first, and the
function keeps its identity, owner and grants. For an account with no
one-payment record the reservation is the one it always was ("a one-payment
purchase that is open or running refuses a capped Checkout; nothing else changes
that reservation"). No validator of the capped purchase was changed.

### What is checked before access is granted

A return URL grants nothing. Access comes only from a signed event, after the
server reads the Checkout Session (with its line items), the PaymentIntent and
the Charge afresh from Stripe, never the event's own copy. It requires:

- the session is this account's own attempt: the bound customer, the account as
  `client_reference_id`, the attempt, the agreed wording version, amount and
  days in its metadata, payment mode, Managed Payments, no subscription or
  setup, and the same mode (test or live) as the server;
- the session is complete and paid, in US dollars, for the agreed amount as both
  subtotal and total, with no discount, no shipping and no tax added on top;
- exactly one line, one unit, of the exact price recorded when the buyer agreed;
- the PaymentIntent succeeded for the full amount in US dollars, under Managed
  Payments, for the same customer, and the Charge is its latest charge, paid,
  for the same amount and customer;
- that price is still the agreed one: one-time, US dollars, the same amount,
  tax-inclusive, on a product with the Managed Payments tax code. It may have
  been taken off sale since; it may not have become a different price.

A price shown to the buyer in another currency (Adaptive Pricing) is carried in
`presentment_details`; the amounts above stay in US dollars. This is the same
strictness as the monthly path's invoice checks, applied to a session instead of
an invoice.

### Granted exactly once

Three layers, each enough without the others:

1. **The event.** `handleBillingEvent` returns at once for an event id already
   in `billing_events`, and the access change is committed together with its
   event id.
2. **The purchase row.** `settle_billing_one_payment` fixes `paid_at` and
   `access_until` on its first call, from the database clock. Every later call
   for the same payment returns the same span. A different payment or session
   for the same attempt is refused, not merged.
3. **The ledger.** The access is a pass in `memberships.state.passes` whose
   identity is the PaymentIntent. The same pass applied again changes nothing,
   and a different span under the same identity is refused.

So a redelivered event, a different event about the same payment, and the buyer
returning to a page they already paid on all leave one grant with one end date.
Tests: "a redelivered confirmation grants once: the paid time and the end of
access never move" (database); "a payment reported again, by the same event or a
different one, is granted exactly once" and "a payment confirmed before its page
was recorded is still granted, once" (unit); "the same payment applied again
changes nothing" (ledger).

### Refund and dispute

A full refund (`charge.refunded` with the whole amount refunded) or a dispute
(`charge.dispute.created`) ends the access that payment bought, at once, in
line with the Terms. Both are terminal in the purchase row and in the ledger,
and a dispute outranks a refund. A paid event that arrives or is replayed
afterwards cannot bring the access back. A refund already visible at Stripe when
the payment is first confirmed is recorded as a refund and never grants.

Access from anything else is untouched: a complimentary grant, or the paid
periods of a monthly purchase on the same account. A partial refund does not
reverse the purchase, as on the monthly path. A dispute that is later won does
not restore access by itself, also as on the monthly path (there is no handler
for a closed dispute); use an access grant.

Tests: "a refund ends the purchase and stays ended; a dispute outranks a refund"
and "a payment already refunded when first confirmed is never recorded as paid"
(database); "a full refund ends the access that payment bought, and nothing
brings it back", "a refund already at Stripe when the payment is first confirmed
is never granted", "a dispute ends the access too, and outranks a refund" and "a
reversal written to the purchase but not yet to the ledger is finished by the
next delivery" (unit).

### One purchase at a time, and never on top of a monthly purchase

- An account has at most one attempt open (a unique index), reserved under the
  membership row lock, which is the lock `reserve_billing_checkout` takes. A
  capped and a one-payment reservation racing for one account open exactly one.
- `reserve_billing_one_payment` refuses an account with a capped Checkout under
  way (its lease, an unresolved session or setup, a stop being confirmed) and an
  account whose one-payment purchase is still running.
- Before that, the server refuses an account that already has full access from
  any source, an account being deleted, and an account with a monthly purchase
  under way: one being set up, paid, recovered or stopped; a subscription not
  known to have ended; or an interrupted purchase with one to three payments
  already counted, which keeps its count and its remaining monthly payments.
- It also asks Stripe: any live subscription, schedule or unsettled invoice of
  the account's, or any Checkout page still open for its customer, refuses the
  purchase.
- The screens follow the same rule through one function
  (`monthlyPurchaseInProgress`), so such an account is shown the monthly offer.

A buyer who opens Checkout and steps back is handed the same page while its
one-hour reservation lasts. A page agreed under older wording, a different
price, or with too little time left is ended before another is opened, so two
pages can never both take a payment.

### A payment taken and not confirmed

A buyer can pay and the confirmation can fail to arrive: the event is late or
lost, or a check here refuses the payment. Two things cover it.

**The buyer can confirm it.** While an account has a one-payment page whose
outcome is not recorded, "Check payment status" on the dashboard posts to
`POST /api/billing/one-payment/confirm` (`checkOnePayment`). It asks Stripe
about that page and acts on the answer: a paid page is confirmed with every
check a webhook delivery makes; a page whose payment has not settled is marked
as waiting; a page that ran out is closed. It never opens a page or takes a
payment, and it does not read the offer switch. After the page's hour the
dashboard still says "You opened a payment page earlier. If you paid on it,
check your payment status and your access will show here. You do not need to
pay again." Pressing the purchase button again also confirms a paid page and
opens no second one, as before.

**The owner is told.** A page Stripe reports as complete and paid that a check
refuses (the session, the payment, the price, the owner, or the database's own
constraints) is recorded once per page as a billing alert of kind
`one_payment_unconfirmed`, through the existing `record_billing_alert`
(`flagUnconfirmed`). Like every unreviewed alert it turns
`billing_purchase_health()` unhealthy, so `/api/billing/health` and the outside
check report it, and it pauses new monthly purchases until it is reviewed
([BILLING_INCIDENTS.md](BILLING_INCIDENTS.md)). It does not stop a one-payment
purchase. An outage, an unpaid or abandoned page, and a purchase that goes
through record nothing.

What this leaves uncovered: a paid page whose event never arrives and whose
buyer never comes back raises no alert, because nothing here runs for it. Stripe
retries a failed delivery for up to three days in live mode and lists failed
deliveries in its dashboard.

Tests (`test/unit/one-payment-followup.test.mjs`): "checking the payment status
confirms a payment already made, with no event and no second page"; "a paid
page that a check refuses is recorded once as an alert, by the event and by the
buyer's own check"; "nothing is recorded for an outage, an unpaid or abandoned
page, or a purchase that goes through". On the database: "an unconfirmed-payment
alert is accepted by the alert writer and turns purchase health unhealthy until
it is reviewed".

### A payment that settles later

Stripe chooses the payment methods under Managed Payments. The two Checkout
pages seen in the rehearsal offered none that settles later, but that is two
pages, not every country. If one is used, the session is complete with
`payment_status: 'unpaid'` until `checkout.session.async_payment_succeeded` or
`…_failed` arrives. Nothing is granted meanwhile, and the attempt is marked as
waiting (`pending_since`, written by `hold_billing_one_payment`). A waiting
attempt refuses another purchase of either kind however old its one-hour lease
is: `reserve_billing_checkout` refuses the capped purchase in the database, and
`startOnePayment` resolves the open attempt before anything else. The dashboard
shows the payment as pending and does not offer the way back to the page.

An account is not marked for deletion while a finished page of its own is
still unrecorded, paid or settling (`prepareBillingDeletion`,
`closeOnePaymentForDeletion`): a marked account can no longer be granted what
it paid for. The deletion goes ahead once the payment is confirmed, refunded or
has failed.

Tests: "a finished page whose payment has not settled is marked as waiting and
refuses another purchase of either kind, however old"; "an account is not
marked for deletion over a finished page, paid or still settling" (unit); "a
held payment refuses a capped Checkout however old its lease; an abandoned
attempt past its lease does not" (database).

### Deploy order

These six steps were taken on production on November 16, 2026
([live since November 16, 2026](#live-since-november-16-2026)). They are kept
as the order to follow if this is set up again, in another environment or after
a change of price.

Nothing here needs the recovery worker redeployed. Each step below needs the
owner's yes. None of them takes a payment or costs money. A purchase by the
owner is not a step
([why](#a-purchase-by-the-owner-is-not-required-to-ship)).

1. **Apply the migration** `20261115010000_billing_one_payment.sql`. It enables
   nothing. The site code tolerates either order: deployed before the migration,
   a missing table reads as "no one-payment purchase" and every earlier path
   behaves as it did ("code deployed before its migration behaves as it did
   before"). The switch must not be turned on before both are in place.
2. **Deploy the site with the switch unset.** Buyers see the monthly purchase,
   unchanged.
3. **Create the live price**: one-time, US dollars, US$59.00, tax behaviour
   inclusive, on an active product with tax code `txcd_20060058`. The live
   product "FirstPass full access" (`prod_firstpass_step1_v1`) has no
   description, so Stripe's page prints that name and nothing about monthly
   payments; this is the configuration the rehearsal ran. The alternative is a
   product of its own with a short description. Either way the product's name
   and description must not mention a month: the sandbox product did, and
   Stripe's page printed the monthly plan's text under the US$59 price. Nothing
   else about the price is free to vary: a recurring, tiered, tax-exclusive or
   differently priced price is refused.
4. **Set `STRIPE_ONE_PAYMENT_PRICE_ID`** in production, switch still off, and
   run the read-only preflight. `one_payment_setting`, `one_payment_price`,
   `one_payment_product_wording` and `one_payment_schema` must pass. With only
   the price set, buyers still see the monthly purchase.
5. **Change the portal headline.** Both live billing portal configurations said
   "Your FirstPass access may continue after payments stop.", which is the
   monthly plan's truth. A one-payment buyer sees the same page through "Manage
   payment". The wording put to the owner for both, and now on both: "Your
   FirstPass payments and receipts." Nothing in the code reads the headline.
6. **Turn the switch on**: set `BILLING_ONE_PAYMENT=1` and redeploy, with
   `LEGAL.effective` set to that day in the same deployment, since the Terms and
   the privacy policy change with it.

The webhook endpoint needs no change. The events this purchase uses
(`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `charge.refunded`,
`charge.dispute.created`) are already required of it, and the live endpoint is
enabled for them. `checkout.session.expired` is not used: an abandoned attempt
is closed when its buyer next checks or buys.

**Turning it off.** Set `BILLING_ONE_PAYMENT=0` and redeploy. New buyers see the
monthly purchase again; purchases already made keep their access and their
refunds and disputes still end it. Three limits:

- With the switch off, `/terms` and `/privacy` no longer describe the
  one-payment purchase, though purchases made that way are still serviced. To
  pause sales without changing those pages, leave the switch on and set
  `BILLING_LIVE_PURCHASES=0`. The wording in force for a purchase is recorded
  on its row (`terms_version`) and in the dated record.
- An account with a one-payment Checkout page still open is refused a monthly
  Checkout until that page's hour runs out.
- Once a one-payment purchase exists, the site cannot be rolled back to a build
  from before this change. An older build does not read `passes`, so the buyer
  would lose their access while it ran.

### Changing the amount

Before any one-payment purchase has been sold, change `onePaymentUsd` in
`lib/site/legal.ts`, and the tests that state the figure on purpose: the two
`ONE_PAYMENT_USD, 59` assertions (`test/unit/one-payment-core.test.mjs`,
`test/unit/one-payment.test.mjs`), the wording and phrases in
`test/unit/one-payment-screens.test.mjs`, and `5900` in
`test/database/one-payment.test.mjs`. Every screen, the Terms and the validators
follow the constant. The live price must be created for the same amount, or the
preflight's `one_payment_price` fails and Checkout is refused.

After a purchase has been sold, a new amount is new wording: give it a new
`ONE_PAYMENT_TERMS_VERSION` and a new price, and record the wording as a new
dated entry. Purchases already made keep the amount, days and price recorded on
their own rows. No worker redeploy is needed for that either.

### What the rehearsal showed

November 15, 2026, 22:55 to 23:24 UTC: the site on a local server at the commit
before the follow-up fixes, a local sandbox database with the migration, and the
Stripe sandbox, test mode throughout. Four test purchases of US$59.

| Test buyer | What Stripe sent | Confirmed by | Then |
| --- | --- | --- | --- |
| US, Washington address | US dollars, sales tax inside the price | `checkout.session.completed` | full refund |
| US, California address | US dollars, no tax | the buyer pressing the purchase button again, no event | US$10 partial refund |
| Germany (simulated) | US$59 presented and paid in euros, VAT inside, `presentment_details` equal on session, PaymentIntent and Charge | the buyer pressing the purchase button again, no event | full refund |
| Card that is disputed at once | US dollars, Charge already disputed | `checkout.session.completed` | dispute |

- The strict checks accepted every one as Stripe really sends it, and the
  PaymentIntent of a payment-mode Managed Payments session does carry
  `managed_payments.enabled`.
- The paid event granted access; a replay moved nothing. A buyer who came back
  and pressed the purchase button again was granted with no event and no second
  charge (landing on the dashboard grants nothing by itself; "Check payment
  status", added since, does the same re-read). A full refund ended access and a
  partial one did not. A Charge already disputed when confirmed never got
  access (Stripe sends `charge.dispute.created` before
  `checkout.session.completed` for that card).
- Stripe makes an invoice for the payment (`billing_reason: manual`, no
  subscription, empty metadata). The monthly handlers ignore every `invoice.*`
  event about it, and its refund reaches the one-payment reversal.
- Nothing was added to `billing_cap_jobs` or `billing_alerts`, and
  `billing_purchase_health()` did not move.
- `paid_at`, and so the 730 days, start when the payment is confirmed here, not
  at Stripe's charge time. That is in the buyer's favour.
- A refunded or disputed buyer is offered the purchase again, as the Terms say.

How the events arrived: `stripe listen` was not running, so each real event was
read from Stripe by id, signed with the SDK's test helper and the secret the
local server held, and posted to `/billing/events`. A copy changed after signing
was refused with 400. The route, the signature check and the handlers therefore
ran on Stripe's real payloads; Stripe's own forwarder did not.

It found four things, fixed since: the monthly description under the price on
Stripe's page (deploy order, step 3), the monthly "about an hour" wording on a
one-payment pending panel, no way out and no alert for a buyer who paid and was
not confirmed ([a payment taken and not confirmed](#a-payment-taken-and-not-confirmed)),
and the portal headline (deploy order, step 5).

The fixed code was checked the same way on November 16, 2026, 00:04 to 00:08
UTC, with one more test purchase and no event delivered at all:

- After paying, the buyer returned to a "Payment pending" panel with no "about
  an hour" wording and a "Check payment status" button.
- With the local row changed on purpose so that it no longer matched Stripe's
  page, the button answered "Your payment could not be confirmed yet. You have
  not been charged again." and one `one_payment_unconfirmed` alert was recorded.
  Pressing it again recorded no second alert.
- With the row restored, the same button confirmed the payment: `paid`, 730 days
  of access, one Checkout Session and one Charge of US$59 at Stripe, and the
  dashboard read "You paid once for this access. No more payments will be
  taken."

### What is not verified

- **No live purchase has been run**, and by the owner's decision none by him is
  required ([why, and where the first one will show](#a-purchase-by-the-owner-is-not-required-to-ship)).
  If a real object differs from what the checks expect, the payment is refused,
  not granted wrongly, and the owner is alerted.
- **No live Checkout page has been opened for the US$59 price.** The first
  buyer's press is the first time the live create call runs. If Stripe refuses
  it, no money is taken and nothing here raises an alert: it shows in the
  server's logs, and as a buyer who cannot reach the payment page.
- The signed-in purchase screen and dashboard have been seen on a local server
  only, and the preflight command has not been run against production
  ([live since November 16, 2026](#live-since-november-16-2026)).
- Not exercised in the rehearsal: delivery by Stripe's own forwarder or a
  registered endpoint; a dispute that arrives after access was granted (the
  test card disputes at once); a payment method that settles later, so the
  pending hold and the account-deletion refusal that go with it ran in the
  unit and database tests only; a wallet.
- What was observed, read-only, on November 15, before the rehearsal: twelve Managed Payments
  Checkout Sessions and eight PaymentIntents with their Charges that the
  earlier monthly rehearsals left in the sandbox. They are subscription-mode
  objects, but they carry the three things the one-payment checks lean on. Every
  session is in US dollars with `amount_subtotal` equal to `amount_total`, one
  line, no discount or shipping, and `managed_payments.enabled`; on the nine
  that were paid the inclusive tax is reported as a share of the total (143 or
  250 of 1500). The one paid in
  euros keeps its US-dollar amounts and carries the euro figure in
  `presentment_details`, on the session, the PaymentIntent and the Charge
  alike. Every PaymentIntent has `managed_payments.enabled`, and its latest
  Charge is paid, in US dollars, for the same customer. The one-payment
  payment check is the monthly one with the customer taken from the account
  instead of an invoice.
- **A payment that fails a check** answers 503 to the webhook, which Stripe
  retries (for up to three days in live mode), and is recorded as an alert that
  turns the health address unhealthy
  ([a payment taken and not confirmed](#a-payment-taken-and-not-confirmed)).
  The buyer cannot be charged twice ("a paid page that fails a check is never
  paid for a second time, during its hour or long after it"). A paid page whose
  event never arrives and whose buyer never returns raises no alert. Look at
  Stripe's event deliveries after the first sale.
- The wording has had no legal review. Like the one-screen monthly purchase, it
  is a product decision.
- "Manage payment" (the Stripe portal) still appears for any account with a
  Stripe customer, including a one-payment buyer. In the sandbox it showed no
  payment method, an "Add payment method" link, and the payment as a paid
  invoice, "FirstPass full access", US$59.00.
- Early fraud warnings on a one-payment charge are not recorded, and the
  operator reconciliation command does not replay one-payment events. A missed
  webhook is still retried by Stripe, and a buyer who presses "Check payment
  status", or the purchase button again, confirms a paid page.
- An account with a finished page still unrecorded is not marked for deletion
  ([a payment that settles later](#a-payment-that-settles-later)). What is
  left: a payment that completes in the moment between the mark and the page
  being ended is not granted, and has to be refunded in Stripe by hand.
- The first-pass promise now also follows a one-payment purchase that still
  stands (a refunded or disputed one does not count). The Terms say so when the
  switch is on.

## Renewing plans

**On sale since November 18, 2026, 00:10 UTC** (November 17 in Pacific time),
on the owner's yes that day. The migration is applied to the live database, the
two live prices exist, and the switch is on in production.
[On sale since November 18, 2026](#on-sale-since-november-18-2026) has what was
done and read. No purchase of a renewing plan has been made, in a sandbox or
live: [what is not verified](#what-is-not-verified-renewing-plans) lists what
has and has not been run.

### US$99 annual price cutover

Apply `20261127010000_annual_renewal_price.sql` before publishing the new offer.
Create a separate US$99 (9,900 cents) recurring annual Stripe price, tax
inclusive, interval one year, for the existing Managed Payments product.
Keep the US$9 monthly price and the existing US$89 annual price. Configure
`STRIPE_RENEWING_ANNUAL_99_PRICE_ID` for the new site revision. Older site
revisions use `STRIPE_RENEWING_ANNUAL_PRICE_ID`, so their checkout still
matches the price shown to their buyers. Run the billing preflight with the new
revision and configuration and verify both price checks before the cutover.

Existing Stripe subscriptions keep their own price IDs. Each payment, refund
and dispute is checked against the terms version, price ID and amount saved
for that purchase. An earlier hosted Checkout page can still settle at US$89.
Starting a fresh purchase under the new wording creates a US$99 annual Checkout.
The recurring-payment recovery worker needs no change for this price update.

### What they are

New plans in this release cost US$9 per month or US$99 per year, tax included.
Each plan renews at the price agreed at checkout until the buyer cancels.
Existing US$89 annual subscribers renew at US$89. On November 17, 2026, the
owner approved the original renewing plans with the following terms:

1. The two plans replace the US$59 one payment for a new buyer. They are not
   offered beside it.
2. The plans do not carry the first-pass promise.
3. The 14-day full refund applies to the first payment only, not to renewals.
4. The offer is described as "Study blocks with no weekly allowance, and the
   full exam day", not as unlimited questions. The daily fair-use limit applies
   to every account, and no page states or implies a size for the bank.

Both figures are single constants, `monthlyUsd` and `annualUsd` in
`lib/site/legal.ts`, read as `RENEWING_PLANS` in `lib/billing/terms.ts`.

It is Stripe Checkout in subscription mode under Managed Payments
(`mode: 'subscription'`, `managed_payments: { enabled: true }`,
`subscription_data.billing_mode: flexible`), with one line: the configured
recurring price for the plan chosen, quantity one. There is no trial, no
coupon and no proration.

The purchase screen at `/full-access` is one choice and one button: Monthly or
Annual (Monthly is selected when the page opens), the sentence saying when the
plan is charged, the button, the agreement sentence, and one paragraph with
cancelling, the refund and the currency line. The wording, word for word, is in
[the consent record](CURRENCY_DISCLOSURE.md#renewing-plans-v2). New purchases
record `firstpass-renewing-step1-v2` (`RENEWING_TERMS_VERSION`).

### The switch

The renewing plans are offered only when all of these hold:

- `BILLING_RENEWING=1` (exactly `1`);
- `STRIPE_RENEWING_MONTHLY_PRICE_ID` and `STRIPE_RENEWING_ANNUAL_99_PRICE_ID` are
  both price ids (`price_…`) and are two different prices;
- the integration is Managed Payments (`BILLING_INTEGRATION` unset or
  `managed_payments`).

Anything else, including a switch with one price or the same price twice, is
whatever was offered before: the one-payment purchase if its switch is on,
otherwise the capped monthly purchase. While the renewing plans are offered
they are the only offer a new buyer sees, and `BILLING_ONE_PAYMENT` can stay as
it is. As with the one-payment switch:

- It does not put anything on sale. `BILLING_LIVE`, the launch cutoff and
  `BILLING_LIVE_PURCHASES` decide that.
- It is not read when servicing a plan. A plan already bought is renewed,
  cancelled, refunded and disputed correctly with the switch off.

Who reads it:

| Where | How | Why |
| --- | --- | --- |
| `/pricing`, `/terms`, `/privacy`, `/about`, `llms.txt`, the structured data | `shownOffer()` in `lib/site/pricing-copy.ts` | Public pages describe what a new buyer is offered. |
| `/full-access`, the dashboard prompt and plan | `plan.offer` from `planFor` | An account with a capped monthly purchase under way keeps that purchase and its screens. |
| `POST /api/billing/renewing` | `renewingOffered()` | A 404 unless billing is live and the switch offers the plans. |
| `POST /api/billing/renewing/confirm` | `billingLive()` and `serviceConfigured()` | "Check payment status" serves a plan already begun with the offer off. |
| `POST /api/billing/renewing/cancel` | `serviceConfigured()` | "Cancel renewal" works with every sales switch off. |

The browser is told nothing about the switch or the prices. The purchase screen
posts its agreement and the plan chosen, and the server takes the account from
the signed-in session and the price from its own settings.

### How access is granted

Access comes from the buyer's own payments and nothing else. Each paid invoice
of the subscription is checked (the invoice against the plan, amount and price
recorded when the buyer agreed; then its payment and its charge) and recorded
once in `memberships.state` as a pass marked `kind: 'renewing'`. The pass is
identified by the invoice and runs to the end of the period that invoice paid
for, plus 24 hours (`RENEWAL_GRACE_MS`).

The 24 hours are there because Stripe leaves a renewal invoice as a draft for
about an hour before charging it. Without them a buyer whose renewal is being
charged would drop to the free plan in between. The same 24 hours go to a buyer
who cancelled: a little more than was paid for, never less. It is a constant,
and a product decision the owner can change.

The subscription's status at Stripe is copied to the plan's row for the
dashboard (`provider_status`, `current_period_end`, `ends_at`) and never grants
or removes access. A redelivered event records nothing twice: the pass is keyed
by its invoice, and every event id is committed once through
`commit_billing_state`.

A renewing pass does not qualify an account for the first-pass promise grant.
`applyGrant` in `lib/billing/entitlement-core.ts` refuses a promise grant unless the account has a completed capped
purchase or a paid one-payment pass.

### Renewal, a failed renewal, and cancelling

- **Renewal.** `invoice.paid` for the next period adds a pass for that period.
  The dashboard reads "Your monthly plan renews on <date> at US$9, and each
  month after that until you cancel."
- **A failed renewal.** No pass is added, so access ends when the paid period
  and its 24 hours run out. The dashboard says the payment did not go through
  and points to "Manage payment" (the Stripe portal, where the card is
  changed). If Stripe later collects the payment, `invoice.paid` records the
  period then. There is no button on the site that charges an unpaid renewal:
  it relies on Stripe's own retries and emails, which are Stripe settings and
  have not been looked at.
- **Cancel renewal**, on the dashboard. When the latest invoice is paid the
  subscription is set to stop at the end of the period
  (`cancel_at_period_end`), nothing more is charged, and the access paid for is
  kept. When the latest invoice is not paid, including the hour in which a
  renewal is still a draft, the subscription is ended at once and that invoice
  is voided, so cancelling during that hour stops that charge too. The request
  is reported as done only after Stripe shows the subscription stopped or set
  to stop.
- **Cancelled somewhere else.** Stripe's documentation says a Managed Payments
  buyer can also cancel from Link. `customer.subscription.updated` and
  `.deleted` bring the plan's row up to date either way.

### Refund and dispute

A payment refunded in full, or disputed, reverses the pass for the period it
paid for and ends the subscription at once, so a refunded buyer is not charged
again. A partial refund reverses nothing. A later replay of the paid event does
not bring the access back. This holds for a first payment and for a renewal
alike; whether a renewal is refunded at all is the owner's decision, and the
Terms say it is not unless the law requires it.

A first payment that is already refunded or disputed when it is first confirmed
is recorded as reversed and never grants.

### One purchase at a time

`reserve_billing_renewing` takes the membership row lock that the other two
reservations take, and each of the three refuses while another kind of purchase
is open, pending or running. This migration replaces the bodies of
`reserve_billing_checkout` and `reserve_billing_one_payment` in place to add
that check; with no renewing row for an account both behave as they did. An
account with an active plan cannot buy a second one, and one whose renewal is
unpaid pays or cancels it, never buys again on top.

### Kept apart from cap recovery

As with the one-payment purchase, nothing here writes a managed checkout column
on `memberships`, creates a cap job, or asks the purchase-health gate for leave.
The recovery worker never sees a renewing plan, and a new version of this
wording needs **no worker redeploy**. The Stripe objects carry their own marker
(`firstpass_offer: firstpass-renewing-step1`) and their own metadata keys
(`renewing_user`, `renewing_attempt`, `renewing_terms`, `renewing_plan`), none
of which the capped code looks for, so it reads a renewing subscription or
invoice as not its own.

One thing reaches the gate on purpose: a first payment Stripe reports as paid
that a check here refuses is recorded as a billing alert of its own kind,
`renewing_unconfirmed`, so the owner hears of money taken with nothing granted.
Like every alert, it pauses new capped monthly purchases until it is reviewed
([BILLING_INCIDENTS.md](BILLING_INCIDENTS.md)).

An early fraud warning on a renewing payment is recorded as an
`early_fraud_warning` alert against the account. It changes no access.

### Account deletion

Deleting an account ends every renewing subscription of its customer at once
and expires any renewing Checkout page still open, before the account is
removed. A deletion is refused while a finished Checkout page has not been
confirmed, so a payment is never left with no record.

### Deploy order

All five were done on November 17, 2026 (Pacific time) on the owner's yes;
[On sale since November 18, 2026](#on-sale-since-november-18-2026) is the
record. The steps are kept as written, for a second environment. Each needs the
owner's own yes. None takes a payment or costs money, and a purchase by the
owner is not a step ([why](#a-purchase-by-the-owner-is-not-required-to-ship)).
Nothing here needs the recovery worker redeployed.

1. **Apply the migration** `20261117010000_billing_renewing.sql`. It enables
   nothing. It adds one table and eight functions, replaces the bodies of the
   two earlier reservation functions in place, and adds one alert kind. Site
   code deployed before the migration reads a missing table as "no renewing
   plan".
2. **Deploy the site with the switch unset.** Buyers see the one-payment
   purchase, unchanged.
3. **Create two live prices** on `prod_firstpass_step1_v1`: recurring, US
   dollars, tax behaviour inclusive, licensed, per unit, no trial; US$9.00 every
   month and US$89.00 every year. Read on November 17, 2026: that product is
   named "FirstPass full access", has no description and has tax code
   `txcd_20060058`, so Stripe's page would print that name over the price. A
   price that differs in any of these is refused by Checkout and fails the
   preflight.
4. **Set `STRIPE_RENEWING_MONTHLY_PRICE_ID` and
   `STRIPE_RENEWING_ANNUAL_PRICE_ID`** in production, switch still off, and run
   the read-only preflight. `renewing_setting`, `renewing_monthly_price`,
   `renewing_annual_price` and `renewing_schema` must pass. With only the
   prices set, buyers still see the one-payment purchase.
5. **Turn the switch on**: set `BILLING_RENEWING=1` and redeploy, with
   `LEGAL.effective` in `lib/site/legal.ts` set to that day in the same
   deployment, since the Terms and the privacy policy change with it.

The webhook endpoint needs no change: every event this path uses is already in
`REQUIRED_BILLING_EVENTS`. The preflight's `portal` check already requires the
billing portal configuration to have cancellation switched off, so "Manage
payment" changes the card and shows receipts, and cancelling happens on the
dashboard.

The existing live prices (US$59 one-time, US$15 monthly) stay active. Nothing
in these steps changes what anyone is charged: read on November 17, 2026, the
live account had no subscription, no PaymentIntent and two prices.

**Turning it off.** Set `BILLING_RENEWING=0` and redeploy. New buyers see the
earlier offer again; plans already bought keep renewing and can still be
cancelled, refunded and disputed. With the switch off `/terms` and `/privacy`
no longer describe the renewing plans. To pause sales without changing those
pages, leave the switch on and set `BILLING_LIVE_PURCHASES=0`. Once a renewing
plan exists, the site cannot be rolled back to a build from before this change:
an older build would not record its renewals.

### On sale since November 18, 2026

Times are UTC; all of it was November 17 in Pacific time. The owner said yes to
the merge, then to the four live steps together, and chose to skip the sandbox
rehearsal.

What was done:

| When | What |
| --- | --- |
| November 17, 23:56 | Pull request #106 merged (`5acd422`) and deployed with the switch unset. |
| November 18, 00:03 | Migration `20261117010000_billing_renewing.sql` applied with `supabase db push`. The dry run before it listed that one file. |
| 00:05 and 00:08 | Two live prices created on `prod_firstpass_step1_v1` in the Stripe Dashboard (the connector could read the live account and not write to it): `price_1UcwNTLMBey7RgXSzkQvhyPe`, US$9.00 every month, lookup key `firstpass_step1_renewing_monthly_usd9_v1`; and `price_1UcwPvLMBey7RgXSXYmF1k3C`, US$89.00 every year, lookup key `firstpass_step1_renewing_annual_usd89_v1`. |
| 00:08 to 00:10 | `STRIPE_RENEWING_MONTHLY_PRICE_ID` and `STRIPE_RENEWING_ANNUAL_PRICE_ID` added to Vercel production, then, just before the merge below, `BILLING_RENEWING=1`. |
| 00:10 | Pull request #107 merged (`f57792c`): `LEGAL.effective` is November 17, 2026. Vercel reported that deployment complete at 00:10:40. |

What was read afterwards:

- **The prices**, through the Stripe API in live mode. Each is active, US
  dollars, recurring, every 1 month or every 1 year, licensed, per unit, with
  no trial, no `transform_quantity` and tax behaviour inclusive, at 900 and
  8900, on an active product with tax code `txcd_20060058`. Those are the
  conditions `verifiedRenewingPrice` applies. The US$59 and US$15 prices are
  still active and unchanged.
- **The two price settings**, read back from Vercel production: each holds the
  id above.
- **The webhook endpoint** (`https://firstpassmd.com/billing/events`, enabled):
  its sixteen events include every event name the billing code handles.
- **The database**, with read-only SQL after the migration and again after the
  switch: `billing_renewing_schema_health()` true for the table, the alert kind
  and all seven functions; `billing_purchase_health()` healthy;
  `billing_one_payment_schema_health()` true; 0 rows in
  `billing_renewing_subscriptions`. Before the switch, 0 one-payment purchase
  rows.
- **The public pages, signed out**, after the deployment. `/pricing`, `/about`
  and `llms.txt` state US$9 a month or US$89 a year, tax included, and none
  states US$59. `/pricing` and `/about` say the plan renews until cancelled,
  that it can be cancelled on the dashboard, and that the refund covers the
  first payment only. `/terms` has "Monthly and annual plans" first and
  "Earlier purchases" after it, and `/terms` and `/privacy` read "Effective
  November 17, 2026". The home page's structured data lists a monthly offer at
  9 and an annual offer at 89, US dollars. No page read has the word
  "unlimited". A signed-out request to `/full-access` goes to sign-up, and a
  signed-out POST to `/api/billing/renewing` or `/api/billing/renewing/cancel`
  goes to sign-in.

What was not done: the read-only preflight command was not run against
production, because the live Stripe key cannot be read back out of Vercel. The
price and schema checks it makes were made by hand, as above. Its `portal` and
`renewing_setting` checks were not repeated. Nothing was signed in to on
production, so the purchase screen and the dashboard have not been seen there.

### What the Terms say about the earlier purchases

With the switch on, the Terms lead with "Monthly and annual plans" and keep the
two earlier purchases under "Earlier purchases", because the one-payment
purchase was on sale until the switch was turned on. The further-year promise
appears only there, with the sentence "This applies to those two earlier
purchases only." The plans page and the purchase screen do not mention it. Read
on November 17 and 18, 2026: the live Stripe account had no subscription and no
PaymentIntent, and the database had no one-payment purchase row. Whether that
section stays is the owner's call.

### What is not verified (renewing plans)

- **No purchase has been run, in a sandbox or live, and the plans are on
  sale.** The owner chose on November 17, 2026 to skip the rehearsal. The
  Stripe connector available while this was built reaches the live account
  only, and the local site is not set up with a database that has this
  migration. The first-time risks are therefore untested against Stripe: that
  Checkout accepts the create call for a recurring price under Managed
  Payments; the shape of a real renewal invoice and its line period; how long a
  renewal stays a draft; and what Stripe's page and emails say to the buyer.
  The first buyer is the first test.
  [SANDBOX_TESTING.md](SANDBOX_TESTING.md#renewing-plans) has the rehearsal,
  still not run. If a real object differs from what the checks expect, the
  payment is refused, not granted wrongly, and a refused first payment raises
  an alert.
- The migration was tested on PostgreSQL 16. The live database is PostgreSQL
  17.6; there the migration applied and its health functions read true, and
  its functions have not been called by a purchase.
- What was run, locally, on November 17, 2026: the unit suite
  (`npm run test:unit`: 1,509 tests, 1,506 passing, and the 3 skipped that were
  skipped before this change), the type check, a production build
  (`next build`), and the database file `test/database/renewing.test.mjs`
  against an empty local PostgreSQL 16 with every migration applied, together
  with the five earlier billing database files on the same migrations. The
  Stripe side of the unit tests is an in-memory fake written from Stripe's
  documented object shapes. Twelve behaviours were broken on purpose, one at a
  time (the 24 hours, the refund ending the plan, the promise guard, the event
  routing, cancelling, the switch on the purchase route among them), and each
  made at least one of the new tests fail; one that did not at first led to a
  test being added.
- No screen has been seen in a browser. The screens are held by tests that
  render them and compare the words.
- Stripe's retry schedule and renewal emails for a failed renewal are settings
  in the Stripe Dashboard and have not been read.
- The wording has had no legal review, including against the laws on automatic
  renewal that some places have. It states the price, the period, that it
  renews until cancelled, how to cancel and the refund, where the buyer pays
  and in the Terms.
- The operator reconciliation command does not replay renewing events. A missed
  webhook is retried by Stripe, and "Check payment status" reads the
  subscription's latest invoice.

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

Once `STRIPE_ONE_PAYMENT_PRICE_ID` or `BILLING_ONE_PAYMENT=1` is set, the same
command also reports four checks for the [one-payment purchase](#one-payment-purchase).
With neither set it reads nothing more and its report is what it was.

| Check | Passes when |
| --- | --- |
| `one_payment_setting` | A one-time price id is set and the integration is Managed Payments. A switch with no price fails here, since buyers would still be shown the monthly purchase. |
| `one_payment_price` | That price is active, in the same mode, one-time, US dollars, the amount in `lib/site/legal.ts`, tax-inclusive, per unit, on an active product with tax code `txcd_20060058`. |
| `one_payment_schema` | The database has `billing_one_payment_purchases`, its six functions and the `one_payment_unconfirmed` alert kind (`billing_one_payment_schema_health()`). |
| `one_payment_purchase_and_refund_rehearsal` | Always manual. No read can show that a payment is accepted, granted once and reversed by a refund. |

A price can be staged and checked with the switch still off. These checks read a
price and a schema-health function; like the others they create and change
nothing (`test/unit/one-payment-preflight.test.mjs`).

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

The one-payment purchase has its own database file and its own empty database,
with the same guard (host `127.0.0.1`, database `firstpass_one_payment_test`):

```sh
createdb -h 127.0.0.1 firstpass_one_payment_test
FIRSTPASS_ONE_PAYMENT_TEST_DATABASE_URL=postgresql://127.0.0.1/firstpass_one_payment_test node --test test/database/one-payment.test.mjs
```

It loads every migration, so it also shows the capped machinery is undisturbed
with the one-payment migration present. `npm run test:unit` clears
`BILLING_ONE_PAYMENT` and `BILLING_RENEWING` for its run, so a switch left on
in a local `.env.local` cannot change what the unit tier checks.

The renewing plans have a database file and an empty database of their own, with
the same guard (host `127.0.0.1`, database `firstpass_renewing_test`):

```sh
createdb -h 127.0.0.1 firstpass_renewing_test
FIRSTPASS_RENEWING_TEST_DATABASE_URL=postgresql://127.0.0.1/firstpass_renewing_test node --test test/database/renewing.test.mjs
```

On November 17, 2026 it was run on a local PostgreSQL 16 with every migration
applied: 23 tests, all passing. The five earlier billing database files were
run the same day on the same migrations, each on its own empty database, and
passed (ledger 48, one-payment 23, health 21, cap recovery 12, founding 9), so
replacing the two reservation functions disturbed none of them. GitHub Actions
did not run any of it.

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
