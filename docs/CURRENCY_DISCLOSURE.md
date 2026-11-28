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

## One-payment purchase (v1)

Prepared November 15, 2026. **Live since November 16, 2026, 00:21 UTC**
(November 15 in Pacific time, the date on the Terms): this is the wording a new
buyer sees while the server's one-payment switch is on (`BILLING_ONE_PAYMENT`;
see [BILLING.md](BILLING.md#one-payment-purchase)). **It has not had a legal
review.** The live price for it was created that day, and no live purchase has
been run with it. The owner confirmed the amount, US$59, on November 15; US$49
was the alternative and is closed.

The offer it describes: one payment of US$59, including tax, for 730 days of
full access from that payment, with the same 14-day refund. Nothing renews.
The monthly wording above (v3) is unchanged. An account with a monthly
purchase under way still sees it, and so would every buyer with the switch
off.

Its consent version is `firstpass-one-payment-step1-v1`
(`ONE_PAYMENT_TERMS_VERSION` in `lib/billing/terms.ts`). It is a separate
series from the monthly `firstpass-managed-step1-v…` versions: the server
accepts it only for a one-payment purchase and records it on that purchase's
own row with the amount, the days, the price and the time of agreement.

### The purchase screen, word for word

`/full-access`, for an account offered the one-payment purchase. The heading
and lead are those of the monthly screen ("Full access" and "The full exam day
and its report, and study blocks without the weekly allowance."). Under them:

| | |
| --- | --- |
| Price | US$59, tax included |
| What you get | Two years of full access (730 days). Nothing more to pay. |

One button:

> Agree and continue to payment

Then two short paragraphs:

> By continuing you agree to one payment of US$59 and to the terms of use.
>
> The payment is refunded in full if you ask within 14 days of it. Prices are
> in US dollars. If you choose another currency at checkout, Stripe converts the
> price at its own rate, which includes a conversion fee, so the total in that
> currency is not fixed.

"terms of use" links to `/terms#paid-plans` and opens in a new tab. Pressing the
button is the agreement; there is no checkbox, as in v3. The screen states no
payment count, no cap and nothing about stopping, because there is nothing to
count, cap or stop. The currency sentences are the same ones the monthly screen
ends with.

The request the button sends carries explicit acceptance and the version, and
nothing else. The server refuses any other version, checks the price is the
agreed one, and records the agreement before it creates Checkout.

### The plans page

The "Full access" card reads:

> One payment of US$59, including tax, for 730 days of full access. Your access
> runs from that payment. Nothing renews and no further payment is taken.
>
> The payment is refunded in full if you ask within 14 days of it.

Three of the six details under it change. "Stop any time" becomes "When your
access ends":

> Your full access runs for 730 days from your payment. Nothing renews and no
> further payment is taken.
>
> After those days end, you can buy again if you wish. A new purchase never
> starts automatically. You return to the free plan when no paid or
> complimentary access remains.
>
> Reports for days you have already sat stay yours, whether or not you have
> full access. A day already in progress can be finished.

"A full refund within 14 days":

> Ask within 14 days of your payment and we refund it in full. The full access
> it bought ends when it is refunded. Write to support@firstpassmd.com.

"More time if you sit Step 1 and do not pass":

> If you have paid for full access, sit Step 1 and do not pass, write to us for
> a further year of full access free. This gives you more time; it does not
> promise a result.

Fee assistance, the weekly allowance and founding members are unchanged.

### The Terms, "Paid plans"

After the unchanged opening line, a new part comes first:

> **One payment**
>
> Full access is one payment of US$59, including tax. You have full access for
> 730 days from that payment. Nothing renews and no further payment is taken.
>
> Stripe may offer payment in another currency. If you choose it, Stripe
> converts the US-dollar price and includes a conversion fee in its exchange
> rate. Review the currency, exchange rate and amount at checkout. The
> US-dollar price is not a fixed total in another currency.
>
> If that payment is refunded in full, or disputed with your bank or card
> issuer, the full access it bought ends.
>
> After that access ends you may choose to buy again. No new purchase starts
> automatically. When you have no remaining paid or complimentary access, your
> account returns to the free plan.

The monthly terms stay, word for word, under a heading of their own, because a
purchase started by monthly payments keeps them:

> **Monthly payments**
>
> Full access was sold by monthly payments before one payment was offered. A
> purchase started that way keeps these terms.

Three things differ from the wording shown with the switch off. Inside the
monthly terms, the paragraph about buying again reads:

> After the access from a completed monthly purchase ends you may choose to buy
> again, by one payment as described above. No new purchase starts
> automatically. When you have no remaining paid or complimentary access, your
> account returns to the free plan.

The refund, merchant-of-record, promise and report paragraphs follow under a
third heading, "Every purchase". In the refund paragraph "A refunded payment no
longer counts toward the last one" becomes "A refunded monthly payment no longer
counts toward the last one". And the promise reads:

> This is not a promise that you will pass. If you have paid for full access in
> full, by the one payment or by every monthly payment, sit Step 1 and do not
> pass, write to support@firstpassmd.com and you get a further year of full
> access at no charge.

The currency disclosure for one payment is the shared disclosure quoted at the
top of this file with its last sentence about "the US-dollar limit" replaced by
"The US-dollar price is not a fixed total in another currency", since one
payment has a price and no limit.

### Privacy

One sentence is added where the policy lists the payment references FirstPass
keeps:

> For a purchase made by one payment, the references are to that purchase, to
> its payment, and to whether the payment was refunded or disputed.

### The dashboard

For an account that can buy, the prompt's price line reads "One payment of
US$59, including tax, for 730 days of full access." After paying, the plan
shows "You paid once for this access. No more payments will be taken." under
the date the access runs to.

### What decides which wording is shown

The plans page, the Terms and the privacy policy show this wording whenever the
switch offers the one-payment purchase and a paid plan is on sale or being
serviced. The purchase screen and the dashboard follow the account: one with a
monthly purchase under way (a payment being set up, paid, recovered or stopped,
or one to three payments already counted) keeps the monthly screen and its v3
agreement. Before any paid plan is on sale the switch changes neither legal
page.

`LEGAL.effective` has to be set to the day the switch is turned on, in the same
deployment, since the Terms and the privacy policy change that day. If the
switch is later turned off, those pages return to the monthly wording even
though one-payment purchases are still serviced; the wording a purchase was
made under is this record and the version on its row.

**Deploy order.** Unlike v3, this version needs **no recovery-worker
redeploy**. The worker checks the version recorded for a capped monthly
purchase, and a one-payment purchase never records one there: it has its own
table, creates no cap job, and is never seen by the worker or the
purchase-health gate. The order that does matter (the migration, then the
site with the switch off, then the price, then the switch) is in
[BILLING.md](BILLING.md#deploy-order).

Evidence for this version: unit tests hold the on-screen wording to the version,
the figures to `lib/site/legal.ts`, and the switch-off pages to the monthly
wording (`test/unit/one-payment-screens.test.mjs`). With the switch off, the
seven changed screens were compared with the revision before this change and
rendered the same markup, byte for byte, in every state tried. No sandbox or
live purchase has been run with it.

## Renewing plans (v2)

New annual purchases are US$99 on signup and each year until cancelled.
The monthly plan costs US$9. Both include tax. The plan picker displays both
prices, and the selected plan's amount and billing interval appear in the
agreement above Stripe Checkout. The consent recorded for this wording is
`firstpass-renewing-step1-v2`. Existing annual subscribers who agreed to v1
continue at US$89. The dashboard displays the amount saved for their plan.
The exact v2 wording is exercised by `test/unit/renewing-screens.test.mjs`.

## Renewing plans (v1)

Prepared November 17, 2026. **Live since November 18, 2026, 00:10 UTC**
(November 17 in Pacific time): this is the wording a new buyer sees while the
server's renewing switch is on (`BILLING_RENEWING`; see
[BILLING.md](BILLING.md#renewing-plans)). **It has not had a legal review**, and
no purchase has been run with it, in a sandbox or live. The owner asked for the
prices and for renewal on by default on November 17, and decided the same day
that these plans replace the one payment for a new buyer, do not carry the
further-year promise, are refunded on the first payment only, and are described
as study blocks with no weekly allowance and the full exam day.

The offer it describes: US$9 a month, or US$89 a year, tax included, charged
when the buyer buys and again at the end of each month or year until they
cancel. The two earlier wordings above are unchanged, and each is still what an
account that bought that way agreed to.

Its consent version is `firstpass-renewing-step1-v1` (`RENEWING_TERMS_VERSION`
in `lib/billing/terms.ts`). It is a series of its own: the server accepts it
only for a renewing plan and records it on that plan's own row with the plan,
the amount, the price and the time of agreement.

### The purchase screen, word for word

`/full-access`, for an account offered the renewing plans. The heading is "Full
access" and the lead is "Study blocks with no weekly allowance, and the full
exam day." Under them, a choice labelled "Choose your plan", with Monthly
selected when the page opens:

| | |
| --- | --- |
| Monthly | US$9 a month, tax included |
| Annual | US$89 a year, tax included |

Under the choice, one sentence that follows it:

> Charged when you buy, then every month until you cancel.

> Charged when you buy, then every year until you cancel.

The button reads "Agree and continue to payment". Under it, the agreement
sentence for the plan chosen:

> By continuing you agree to pay US$9 now and US$9 every month after that until
> you cancel, and to the terms of use.

> By continuing you agree to pay US$89 now and US$89 every year after that
> until you cancel, and to the terms of use.

And one paragraph:

> Cancel any time on your dashboard. You are not charged again, and you keep
> full access to the end of the time you have paid for. Your first payment is
> refunded in full if you ask within 14 days of it. The refund covers the first
> payment only, not renewals. Prices are in US dollars. If you choose another
> currency at checkout, Stripe converts the price at its own rate, which
> includes a conversion fee, so the total in that currency is not fixed.

So the screen where the buyer pays states what is charged, how often, that it
continues until cancelled, how to cancel, and the refund.

### The plans page

The full-access card reads:

> US$9 a month, or US$89 a year. Tax included.

> Your plan renews each month or each year until you cancel. Cancel any time on
> your dashboard.

Under its button:

> Your first payment is refunded in full if you ask within 14 days of it. The
> refund covers the first payment only, not renewals.

Its two points are "Study blocks with no weekly allowance." and "The full exam
day and a report when it is over." The page's folds include "Renewal and
cancelling" and "A full refund of your first payment within 14 days". The fold
about a further year after not passing is not shown for this offer.

### The Terms, "Paid plans"

Under "Monthly and annual plans" the Terms state the two prices; that the plan
renews automatically, with the first payment taken at purchase and the same
amount charged each month or each year after that until the buyer cancels; the
currency paragraph; that the Cancel renewal button on the dashboard stops every
future charge and keeps the time already paid for, and that a buyer who cannot
sign in can write in to have it cancelled; what happens when a renewal payment
does not go through; and the refund:

> We refund your first payment in full if you ask within 14 days of it, by
> writing to [the contact address]. The refund applies to the first payment
> only. A renewal payment is not refunded unless the law requires it.

A payment refunded in full or disputed ends the access it bought and cancels
the plan. No new plan starts automatically.

The two earlier purchases follow, each under its own heading ("Earlier
purchase: one payment", "Earlier purchase: monthly payments with a last
payment"), for anyone who bought that way. The further year after not passing
is stated only under "Both earlier purchases", and ends: "This applies to those
two earlier purchases only."

### Privacy

One sentence is added where the policy lists the payment references FirstPass
keeps:

> For a monthly or annual plan, the references are to that plan, to each of its
> payments, to whether a payment was refunded or disputed, and to when the plan
> renews or ends.

### The dashboard

For an account that can buy, the prompt reads "Full access gives you study
blocks with no weekly allowance, and the full exam day and its report."
followed by the price sentence above. After paying, the plan shows, for a monthly plan,
"Your monthly plan renews on [date] at US$9, and each month after that until
you cancel. Cancel renewal before then and you are not charged again.", with a
"Cancel renewal" button. Pressing it asks: "Cancel renewal? You are not charged
again. You keep full access to the end of the time you have paid for, and your
saved reports." After cancelling: "Your renewal is cancelled. You will not be
charged again." When a renewal has not been paid: "Your renewal payment did not
go through, so your plan has not renewed. Choose Manage payment to check your
card. If you have paid since, check your payment status."

### What decides which wording is shown

The plans page, the Terms, the privacy policy, the about page, `llms.txt` and
the structured data show this wording whenever the switch offers the renewing
plans and a paid plan is on sale or being serviced. The purchase screen and the
dashboard follow the account: one with a capped monthly purchase under way
keeps the monthly screen and its v3 agreement. Before any paid plan is on sale
the switch changes neither legal page.

`LEGAL.effective` has to be set to the day the switch is turned on, in the same
deployment, since the Terms and the privacy policy change that day.

**Deploy order.** Like the one-payment version, this version needs **no
recovery-worker redeploy**: a renewing plan has its own table, creates no cap
job, and is never seen by the worker or the purchase-health gate. The order
that does matter is in [BILLING.md](BILLING.md#deploy-order-1).

Evidence for this version: unit tests hold the on-screen wording to the version
for both plans, the figures to `lib/site/legal.ts`, and the pages with the
switch off or half set to the earlier wording
(`test/unit/renewing-screens.test.mjs`). No screen has been seen in a browser,
and no sandbox or live purchase has been run with it.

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
