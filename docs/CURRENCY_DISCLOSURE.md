# US-dollar pricing and optional currency conversion

Prepared November 14, 2026 on top of combined revision `45c7f4c`. This wording
was revised **after** the owner's confirmation that the earlier legal review
was complete. It is a new draft for review, not a claim that the earlier review
approved this text. The owner subsequently removed documentary review details as
a launch prerequisite; that decision does not retroactively claim the earlier
review covered this revision. No provider configuration or price changed.

The offer remains US$15 monthly, including tax, with four payments per completed
purchase and a maximum FirstPass price of US$60. The pricing page, Terms and
unchecked purchase agreement now distinguish that US-dollar price from an
optional converted amount. The shared disclosure says:

> Stripe may offer payment in another currency. If you choose it, Stripe converts
> the US-dollar price and includes a conversion fee in its exchange rate. Review
> the currency, exchange rate and amount at checkout. The US-dollar limit is not
> a fixed total in another currency.

Stripe documents that [Adaptive Pricing is always enabled for Managed Payments](https://docs.stripe.com/payments/managed-payments/update-checkout).
Its [Adaptive Pricing guide](https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing?payment-ui=stripe-hosted)
describes optional local-currency presentment and its conversion fee. Tax and
invoices remain in the [original integration currency](https://docs.stripe.com/tax/calculating/adaptive-pricing).
The disclosure makes no promise about a card issuer's fees or a fixed exchange
rate across future payments.

The existing validator requires 1500 USD cents (US$15.00) in the invoice, PaymentIntent and
Charge, an inclusive tax breakdown, the exact price and owned subscription.
Separate `presentment_details` may describe another currency. This protects
the FirstPass price and ledger count; it does not enforce a fixed converted
amount. Fixture coverage of converted metadata is distinct from an actual
international checkout or renewal rehearsal.

## Consent transition

New Checkout requests must explicitly accept `firstpass-managed-step1-v2`.
Recorded v1 and v2 mandates remain the only accepted versions for ownership and
protective servicing. Old records are never rewritten to claim new consent.

If an owned v1 Checkout is still open when the student accepts v2, the server
expires and verifies that exact session, then clears its attempt before preparing
a new v2 Checkout. It checks mode, customer, user, cycle, count and recorded
mandate before mutation. A completed v1 session is capped and serviced with its
original proof; it cannot cause a second purchase. Unknown versions and ownership
mismatches fail before session replacement. Existing paid v1 completion,
recovery, stop and cap checks remain available when new offers are paused.

## One-screen purchase (v3)

Prepared November 15, 2026, the day new purchases opened. This is a product
change to shorten the purchase. **It has not had a legal review**, and it
departs from the unchecked agreement box the earlier review saw. No provider
configuration or price changed.

What a buyer sees changed:

- The agreement is its own screen, `/full-access`, not a panel inside the
  dashboard's plan section. It shows three lines (the price; the payments left
  and their total; what the last payment buys), one button, and two short
  paragraphs under it.
- Pressing "Agree and continue to payment" is the agreement. There is no
  checkbox. The sentence under the button says what is agreed: "By continuing
  you agree to 4 monthly payments of US$15, charged each month unless you stop
  first, and to the terms of use." The count is the server's.
- The currency note on that screen is shorter: "Prices are in US dollars. If
  you choose another currency at checkout, Stripe converts the price at its own
  rate, which includes a conversion fee, so the total in that currency is not
  fixed." The Terms keep the full disclosure quoted above. The plans page no
  longer repeats it.

What did not change: the request still carries explicit acceptance, the version
and the reviewed payment count; the server still refuses a stale count or
version and records the version and acceptance time before creating Checkout;
the price, the cap and every validator are as they were.

New Checkout requests must accept `firstpass-managed-step1-v3`. Recorded v1 and
v2 mandates stay accepted for ownership and protective servicing, and an owned
v1 or v2 Checkout still open when a student accepts v3 is expired and replaced
exactly as the transition above describes for v1.

**Deploy order.** The recovery worker is deployed separately and carries its
own copy of the accepted versions (`supabase/functions/billing-cap-recovery`
imports `lib/billing/managed-checkout.ts`, which checks them). A worker built
before this change does not know v3: it would send the first v3 purchase to
manual review, and one job in manual review makes `billing_purchase_health()`
unhealthy, which refuses every later Checkout. So the worker is redeployed from
this revision **before** the site that sends v3 is deployed. The same holds for
any later version. Once a v3 purchase exists, neither the site nor the worker
can be rolled back to a build that does not know v3.

Evidence for v3: unit tests hold the on-screen wording to the version
(`test/unit/payment-actions.test.mjs`) and cover replacing an open v1 or v2
Checkout (`test/unit/billing-managed-checkout.test.mjs`). No sandbox or live
purchase has been run with v3.

## Remaining evidence, separately scoped

- An initial EUR payment and app stop passed on source `45c7f4c`, verifying
  displayed conversion, USD invoice/payment accounting, inclusive tax, the
  finite cap, and preserved earned access. See
  [the international sandbox record](SANDBOX_INTERNATIONAL_2026_11_14.md).
  International renewal remains unverified: the optional clock-attachment
  attempt failed, and no clock advance or renewal was performed.
- The explicit FirstPass portal disables cancellation/reactivation, plan updates
  and pause controls. That configuration is not evidence about external Link
  order-management controls. Stripe says [test purchases do not appear in Link's
  order-management app](https://docs.stripe.com/payments/managed-payments/update-checkout).
  Link's saved-method Checkout path can be tested in a sandbox; its external
  order controls require separate verification without relaxing the app's URL
  allowlist or claiming sandbox coverage.
- Existing stop evidence retains earned access and the remaining count, but a
  subsequent purchase after that access expires has not been executed against
  the provider. The ledger keeps an unfinished cycle; only a completed cycle
  whose 730-day access expired can start a new four-payment purchase. A Stripe
  test clock alone does not advance the application's or database's clock.

All launch switches and hosted operational gates remain unchanged.
