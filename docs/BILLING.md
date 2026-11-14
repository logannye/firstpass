# Billing implementation and validation

This branch prepares the paid plan for review. It does not launch charging.
Keep `BILLING_LIVE=0` and the default `BILLING_PROVIDER_MODE=disabled` in
production. This release also refuses new live Checkout purchases. Existing
billing servicing and new sales have separate controls.

The official Stripe plugin is connected to the FirstPass sandbox, and the
implementation planner has run. Its generic subscription Checkout and Accounts
v2 portal examples require adaptation to FirstPass's finite purchase. The
implementation retains Customers v1. The owner selected Managed Payments with
a tax-inclusive USD 15 monthly price. The branch now includes an experimental
Managed Payments subscription Checkout path and retains the standard hosted
setup Checkout / finite schedule path. These are distinct provider flows; the
standard flow must not silently substitute for Managed Payments. Neither flow
provisions access merely because Checkout completed.
No production migration, grant, deployment, or live charge is part of this work.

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
cancellation was blocked by the development key's approval policy, so runtime
policy, failure, recovery, and outage checks remain launch gates.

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

`BILLING_LIVE=1` enables the pricing page, new purchase controls, and new-start
access gates. Any other value preserves full access for everyone, makes pricing
return 404, and prevents new Checkout requests. Starting practice while offers
are off does not query billing tables.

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

Before Managed Payments Checkout, FirstPass displays the server-derived remaining
monthly payments, the tax-inclusive USD 15 price, the remaining maximum total,
the fourth-payment access term, and how to stop payments. An unchecked-by-default
checkbox requires explicit agreement to those terms and links to the full terms.
The request includes the reviewed payment count and a mandate version; the
server rejects stale terms and persists the version and database acceptance time
before creating Checkout. A real Managed Payments probe rejected `custom_text`;
a separate probe showed Stripe's `consent_collection` requires an account Terms
of Service URL in Dashboard. This flow omits both parameters and uses the
persisted first-party confirmation as its consent boundary.

The server verifies the resulting Managed Payments subscription and its finite
`cancel_at` before fulfillment. The cap is applied after Checkout completion,
not at creation. Therefore real missing/delayed-webhook and recovery tests are
mandatory before launch: the present test-only branch must not be treated as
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

## Local checks without production services

Final local verification passed 873 unit tests, 48 SQL tests, and the build after
the cap-guard and runtime-policy changes. The [results](SANDBOX_RESULTS.md) record
the uncommitted revision boundary and evidence. Configuration preflight remains
incomplete: 11 checks pass, the public webhook-endpoint check fails, and eight
manual items remain. Proven local signed delivery does not establish a configured
public endpoint or unattended cancellation policy.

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

Review the legal wording and use its actual effective date. No legal review is
claimed. Review all ordered migrations, run the isolated database checks, and
complete the real sandbox scenarios. Verify the chosen Managed Payments setup,
finite cap under delayed events, tax-inclusive totals, and provider configuration
before treating the integration as ready for live sales.
The content review, founding access, and other launch conditions from the paid
plan still apply. Keep production charging off until those conditions are met
and the owner explicitly authorizes enablement.
