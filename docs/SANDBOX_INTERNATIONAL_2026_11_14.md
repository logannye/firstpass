# International sandbox payment — November 14, 2026

**Initial EUR payment and app stop passed. International renewal remains unverified.**
This rehearsal used exact release source `45c7f4c708b2404e228ca1dbeefdf9ac5583cb9a`,
rebuilt with local sandbox public settings, the preserved local Supabase database,
and the separate ordinary application sandbox key. No production purchase,
refund, key expansion or Link account creation occurred.

A fresh post-launch synthetic account received no founding grant. The isolated
customer used the documented `+location_FR` email suffix; it was bound through
the normal reservation/link RPCs. The browser created one hosted Managed
Checkout and submitted one test-card payment. The local Stripe CLI forwarded
signed events to the running app. No post-payment reconciliation or redirect
handler was used to manufacture access.

## Initial payment evidence

| Observation | Result |
| --- | --- |
| Hosted Checkout currency and total | EUR 14.15, including EUR 2.36 VAT |
| Displayed conversion | 1 USD = 0.9434 EUR; Stripe documents that its conversion fee is included in the converted rate |
| Provider invoice accounting | USD 15.00 total/paid, including USD 2.50 tax |
| PaymentIntent and Charge | USD 15.00 accounting; separate EUR 14.15 `presentment_details` |
| Purchase/ledger identities | One completed Checkout, one subscription, one paid invoice, one ledger invoice |
| Finite mandate | Application invoice/payment validators and durable cap verification passed |
| Access | Full access through `2026-12-14T22:41:19Z`; three payments remain |

The browser showed France as the billing country and left Link saving unchecked.
The browser verification showed full access; its screenshot is retained as local
review evidence, not committed personal/provider data. The USD tax and EUR VAT
figures use different currencies and must not be compared as identical amounts.
The finite subscription bound before stopping was `2027-03-14T22:41:19Z`.

## Optional renewal did not complete

Current official [test-clock creation documentation](https://docs.stripe.com/api/test_helpers/test_clocks/create)
allows an existing `customer`. The existing guarded fixture command was invoked
once to attach a clock to this exact customer. It failed. The harness deliberately
redacts API/local errors and did not retain the exact cause, so this evidence
cannot classify the failure as an unsupported feature or missing permission.
The local precondition was a known owned customer with no manifest clock; the
command's failure alone does not prove how far the remote operation progressed.

A fresh customer read showed no attached clock. A complete read-only clock list
found zero clocks with this exact fixture run name; no named orphan was observed.
No create retry, alternate customer/key, clock advance or application/database
time change was attempted. There was no second paid invoice and **no successful
international off-session renewal claim**. The initial-payment result remains
valid independently of this limitation.

## Stop and preservation

The actual authenticated app cancellation route returned HTTP200 using the
ordinary runtime key, without an operator approval handoff. Fresh provider reads
showed a canceled subscription, zero draft/open/uncollectible invoices and the
original paid invoice retained. The ledger and computed earned access compared
exactly equal before and after stopping; three payments remain, payment status
is canceled, and pending/stopping barriers are clear. This rehearsal did not
repeat a global approval-request inventory, so it does not make a claim about
unrelated approval requests.

Both owned local Next and Stripe-listener processes were stopped and port3000
was confirmed closed. The preserved database and unrelated fixtures were left
intact. This is local sandbox evidence, not hosted Edge/Vercel outage validation
or proof of production activation. Sanitized amounts/results and hashes of the
private source evidence are in
[`billing-international-2026-11-14.json`](evidence/billing-international-2026-11-14.json).

The documented location-suffix and separate accounting/presentment behavior
are described in Stripe's [hosted Adaptive Pricing guide](https://docs.stripe.com/payments/checkout/localize-prices/adaptive-pricing?payment-ui=stripe-hosted).
