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
