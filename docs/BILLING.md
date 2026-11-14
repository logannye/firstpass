# Billing implementation and local validation

This implementation continues tasks 2–5 of the paid-plan design in PR #60. It is
prepared for review, not a billing launch. Task 1 is the separate legal PR #61.
Keep `BILLING_LIVE=0`. No production migration, access grant or Stripe operation
has been performed as part of this work.

## The terms implemented

- Free accounts can start Study blocks while fewer than 100 questions were served
  in the preceding seven days. The whole next block is served, so the threshold
  can be exceeded by that block. Abandoned blocks count. The existing daily
  anti-abuse limit still applies.
- Full access permits new exam days and removes the weekly Study allowance.
  An existing day or block can resume after access expires. Saved reports remain
  available to the account owner.
- Each purchase has at most four qualifying $15 monthly payments. The fourth
  buys 730 days from that payment. Interrupted purchases retain their progress;
  an expired completed purchase requires a voluntary new purchase.
- Full refunds and disputes retain terminal invoice records and recompute access.
  Delayed paid events cannot revive reversed invoices. Independent access grants
  survive payment reversals. Partial refunds do not automatically reverse access.
- Founding access lasts 365 days, assistance 730 days, and the first-pass promise
  adds 365 days from the later of existing access and its grant date. Repeating a
  grant identity never extends access twice. Promise eligibility is checked by
  the operator before issuing a grant; the core requires a completed purchase.

## What the switch does

Only the server's exact `BILLING_LIVE=1` enables the pricing page, dashboard plan
section and new-start gates. Otherwise everyone has full access, new starts do
not query billing tables, pricing is a 404 and billing endpoints return 404.
Terms and privacy can describe a future offer while the switch is off.
Account deletion may still cancel existing local sandbox billing while the
switch is off. It retains the test-key and local-origin restrictions and refuses
to delete the account if provider cleanup fails.

Even when that switch is on, this implementation refuses Stripe operations in
`NODE_ENV=production`, with a live key, or from a non-loopback origin. It accepts
only an `sk_test_` key and a request matching `BILLING_TEST_ORIGIN`. Removing those
restrictions is separate launch work requiring review. Do not enable the public
offer in a deployed environment: its purchase controls deliberately cannot work
there yet.

## Local setup, when a Stripe test account exists

1. Use a disposable Supabase test project, never the production credentials.
   Apply the migrations to that test project only. The ledger migration is
   `20261114020000_billing_ledger.sql`; the atomic weekly allowance is
   `20261114030000_weekly_study_allowance.sql`.
2. In the Stripe test account, create an active recurring USD price of exactly
   $15 per month, with licensed usage and per-unit billing. Set `STRIPE_PRICE_ID`.
3. Configure a test customer portal with immediate cancellation and no proration.
   Do not allow subscription updates, pauses or retention discounts. Set
   `STRIPE_PORTAL_CONFIGURATION_ID`. Confirm with a real test subscription that
   this portal can cancel the finite schedule; a portal session URL alone does
   not prove that cancellation is available for a scheduled subscription. Confirm
   the Dashboard's retention settings separately; the current configuration API
   does not expose every Dashboard retention setting.
4. Set the local values described in `.env.example`, including
   `BILLING_TEST_ORIGIN=http://localhost:3000`, the test secret and the webhook
   signing secret. Run `npm run dev` locally. Forward Stripe test events to
   `/billing/events` using the same hostname as the configured origin.
5. Checkout collects the card on Stripe's hosted setup page with explicit consent
   to the remaining monthly payments. A verified setup creates a finite schedule
   with its cancellation already configured. Setup itself grants no access;
   verified full invoice payments do.

The account has not been created yet, so no real Stripe sandbox checkout,
test-clock progression, portal cancellation or provider-side deletion test has
been performed. Signed-event fixtures and injected provider calls test the local
code but do not establish that the account configuration works.

## Tests without production services

```sh
npm test
npx next typegen
npx tsc --noEmit --incremental false
FIRSTPASS_BILLING_TEST_DATABASE_URL=postgresql://localhost/firstpass_billing_test node --test test/database/billing-ledger.test.mjs
```

The database command requires a fresh disposable local or CI PostgreSQL database
and creates its schema. The test URL guard permits only loopback hosts and the
exact database name `firstpass_billing_test`. GitHub Actions runs it against its own PostgreSQL 16 service.
Do not use a real database URL. Ordinary unit and browser tests use no account or
payment credentials; the three existing production-database tests skip.

The pricing HTTP smoke test can run separately against a local development
server with fake Supabase public configuration. Use `BILLING_PAGE_BASE` and
`BILLING_PAGE_LIVE=0` or `1` with `node --test test/web/pricing.test.mjs`.
Do not run the ordinary `test:web` suite against production: its sign-in tests
send real email. That suite is explicitly forced to billing-off behavior.

## Access grants

The grant CLI is dry-run by default and prints counts only. It requires a fixed
UTC `--at` value. A single account also requires a stable `--grant-id`; use that
same identity when retrying. Bulk grants are founding grants only and exclude
test inboxes. Example dry runs:

```sh
node --env-file-if-exists=.env.local tools/grant-access.mjs --source assistance --email student@example.org --at 2026-11-14T12:00:00.000Z --grant-id assistance-request-1
node --env-file-if-exists=.env.local tools/grant-access.mjs --source founding --all-before 2026-11-14T12:00:00.000Z --at 2026-11-14T12:00:00.000Z
```

The example address is deliberately excluded. Replace it with an authorized
test account for validation. Adding `--apply` performs writes and must not be
done against production without authorization. No grants have been applied.

## Remaining launch work

Review and merge the legal wording first, setting its effective date to its
actual merge day. No lawyer has reviewed that wording. Review the implementation
and migrations, then complete the real sandbox checks above, including delayed
and reordered events, interrupted purchases, the fourth-payment stop, a refund,
and cancellation before account deletion. Resolve provider configuration or API
differences those checks reveal before reviewing any production enablement.

The launch conditions in PR #60, including content review and founding-member
access, still apply. Preparing code does not satisfy them. Live migrations,
grants and charging each remain pending the owner's authorization.
