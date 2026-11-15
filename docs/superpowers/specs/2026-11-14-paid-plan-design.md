# Charging for firstpass: what is free, what is paid, and the price

**Date:** 2026-11-14
**Status:** approved by Logan on 2026-11-14 ("Approve as written"), with the
subsequent implementation decisions below. The owner now authorizes completing
launch blockers, end-to-end testing, merges, migrations, and deployment, then
enabling paid production once ready. His later November 14 direction removes
review-documentation and explanation-completeness prerequisites, and defers alert
email setup. The current disposition of the original conditions is recorded under
"Before any student is charged"; technical billing safety gates remain mandatory.
The Stripe live account is connected and Managed Payments setup steps were
observed as Complete on November 14. A read-only live account check verified
charges and payouts enabled, details submitted, and active card payments. A
separate restricted sandbox runtime key then passed automatic cancellation during
active paid-account deletion and protective cancellation after deliberate cap
removal, without approval requests. An incident-admission defect found by that
test is fixed: audited review and fresh worker/monitor evidence are required
before purchases can resume. Hosted operation and
production-runtime evidence remain separate gates. Physician, legal, and
name-clearance reviews are owner-confirmed complete; no further dates, scope or
reviewed-version records are launch prerequisites. Protected explanation storage
and completed-answer display are implemented, while content remains 0/604 and
owner-deferred. The optional `node tools/approved-explanations.mjs --require-complete`
check reports that content gap; it is not a launch gate and no missing text is
claimed approved. See [APPROVED_EXPLANATIONS.md](../../APPROVED_EXPLANATIONS.md)
for any future import; batch 5 stays paused.
Independent aggregate health alerting is prepared, with a read-only endpoint and
default-disabled GitHub/Resend watchdog. The recipient is owner-confirmed as
`support@firstpassmd.com`. The owner deferred sending-key setup, notification
activation and actual delivery/receipt rehearsal; these are not launch blockers
or passed checks. Independent worker/monitor operation and durable incident
handling remain required. See [BILLING_WATCHDOG.md](../../BILLING_WATCHDOG.md).
The implementation's `docs/BILLING.md`, `docs/SANDBOX_RESULTS.md`, and
`docs/SANDBOX_E2E_2026_11_14.md` are the current release record.

**Decided by Logan (2026-11-14):** he wants a student-friendly business model in which
medical students pay a subscription, positioned to be attractive to first-year students
studying for Step 1. He read a recommendation in conversation (sell the full test-day
rehearsal, keep practice free, a monthly price with a cap) and asked for it to be drafted
as a design.
A reviewer that had not seen the work read the first draft against the code; what it found
is folded in.
**Earlier implementation boundary (2026-11-14; superseded by the launch authorization above):** Logan requested resolution of the review findings and continued implementation, with charging disabled and pull requests for review. The clarifications below preserve the approved price and launch conditions: payments are counted within a purchase cycle; invoice outcomes and independent grants are retained; and prospective legal disclosure is the exception to hidden plan marketing while billing is off.

**Everything else in this document is Claude's proposal.** The calls that most deserve a
look are numbered under "Decisions". Prices are starting points to test, not measured
demand.

## Why

firstpass costs a student nothing today and earns nothing. Logan wants it to earn a
subscription from the students who use it without becoming one more expensive thing a
medical student has to buy.

Those students already pay for a question bank. Checked on 2026-11-14: UWorld's Step 1
bank lists at $349 for 30 days and $579 for 360; an AMBOSS membership is $149 a year and
its question-bank bundles $298 to $378; one NBME self-assessment form is $62. firstpass
does not replace any of them and should not be priced as if it did. At the initial
design checkpoint it had 604 questions, no explanations, and no recorded physician
review. The owner subsequently confirmed review completion; explanation display
is now implemented, while the approved explanation text is still missing.

What it has that they do not sell is the whole test day, on the exam's own screen, with
the exam's own clock. That is what the site already says it is (`docs/POSITIONING.md`),
and it is the thing worth charging for.

## What exists today

Read in the code on 2026-11-14.

- **Everything is free and the site says so in six places.** "Free. No card needed." on
  the landing page and the sign-up page; "An account is free" in both guides; "Free." at
  the end of the search description (`lib/site/positioning.ts`); "create a free account"
  in the test-day guide's closing line. `docs/POSITIONING.md` already warns that every
  such line has to be read again the day paid accounts start.
  `test/unit/positioning.test.mjs` pins the guide's "An account is free" and holds the
  search description to 160 characters; nothing pins "Free. No card needed."
- **There are no students yet.** The live database holds 25 accounts: 24 are test inboxes
  and one is not.
- **Two things can be started from the exam's start screen** (drawn by `js/launcher.js`; the calls and the messages are in `js/app.js`): a full
  exam day, and a study block of 10, 20, 30 or 40 questions.
  - An exam day is started by `POST /api/exam-session`. It is fourteen 30-minute blocks of
    up to 20 questions, with the breaks, on an eight-hour clock the server keeps
    (`lib/exam/session-core.js`): 280 questions, none repeated within the day.
  - A study block is started by `POST /api/block`. Its questions are drawn from the whole
    bank. When it ends the student sees the score and an answer key.
- **Nothing prefers questions a student has not seen.** A study block can repeat what an
  earlier block showed, and a second exam day repeated 115 to 149 of the first day's 280
  questions in simulation (131 on average). The bank holds two days' worth and no more.
- **One limit exists** (`lib/exam/limits.ts`): an account may be served 600 questions in
  any 24 hours. It is checked when a study block or an exam day starts, never inside a
  day: a day that was allowed to start is allowed to finish.
- **After a day, the dashboard has its report** (`app/dashboard/exam-days/[id]`). The
  dashboard also shows how the student is doing across every block, exam days included.
- **The exam screen is a replica and must not change.** Anything about plans or payment
  belongs on the site's own pages (landing, dashboard), not inside the exam screen. The
  start screen (`js/launcher.js`) is ours and may change.
- **Who runs it:** the terms and the privacy page name Logan Nye, an individual
  (`lib/site/legal.ts`). The terms have no section on payment. The privacy page names
  every company that handles a student's data, and a payment company is not among them.
- **Three things in the code shape the build.** Every path under `/api` is sent to
  `/login` without a session (`lib/supabase/proxy.ts`), so Stripe's events cannot arrive
  there. The pages allow forms to post only to firstpass itself (`form-action 'self'`),
  so checkout starts with a request and a redirect, not a form. Deleting an account
  cascades to its rows, so a membership row would vanish while Stripe went on charging.
- **Stripe is the one payments product in Vercel's marketplace** for this account
  (`vercel integration discover --category payments`, run 2026-11-14).

## Goals

- A student can use firstpass through first and second year without paying, and gets real
  value from it.
- The paid thing is the one firstpass alone offers: the full test day and its report.
- The price is small beside what the student already spends, and it has an end. No
  student pays for ever, and none is charged after they stopped needing it.
- What a student is charged, when, and how to stop is stated in one sentence before they
  pay.
- Nothing a student has already earned is taken back: a report for a day they sat stays
  theirs whether or not they are paying.

## Not goals

- Competing with a question bank on size or explanations.
- A second paid tier. One free plan and one paid plan.
- Selling to schools. A class discount is under "Later".
- Annual billing, trials that convert by themselves, or a card asked for at sign-up.

## What would make it a failure even if it works

- A student is charged after they thought they had cancelled, or cannot find how to stop.
- The site says "free" anywhere it is no longer true.
- The paywall appears inside the exam screen, or in the middle of a day.
- Money is taken for questions no physician has read and a student is misled by one.
- The free plan is so thin that first-years leave before the month they would have paid.

## Constraints

- **Card data never touches firstpass.** Stripe's hosted checkout takes it. firstpass
  stores a customer reference and what was paid, nothing else.
- **The privacy page changes before anything is stored**, as with the dashboard: Stripe is
  named there first, and `LEGAL.effective` equals the day that page is merged.
- **Logan creates the Stripe account, accepts its terms and connects a bank account.**
  Claude cannot and must not. Adding the integration through Vercel needs his yes and an
  explicit billing plan.
- **California's automatic-renewal law applies** (the operator and the venue are in
  California): the terms of the renewal shown clearly before purchase, consent to them, a
  confirmation that says how to cancel, and cancellation online. This design assumes
  that; a lawyer should confirm it, and the 2025 amendments, before launch.
- **No public page states the size of the bank or lists what firstpass lacks.** A pricing
  page says what a plan includes, not what it does not.
- **The owner selected Managed Payments for indirect tax handling.** Stripe acts as
  merchant of record for that flow. Verify live eligibility, the chosen inclusive
  price/category, and relevant jurisdiction behavior; the recorded sandbox
  transaction does not establish the operator's broader tax obligations.

## Approaches

Three ways to charge were considered.

1. **Sell the rehearsal; practice is free; a monthly price with a cap.** Free accounts
   get study blocks and the dashboard. Paid accounts get full exam days and their
   reports. The price is monthly and stops by itself after a fixed number of payments.
   - For: the paid thing is the one no competitor sells, so the price does not have to
     win a comparison with a question bank. First-years can stay for a year without
     paying. The cap removes the usual fear of a subscription.
   - Against: revenue per student is small and comes late, near the exam.
2. **A classic question-bank subscription: everything is paid after a trial.**
   - For: the simplest thing to build and to explain.
   - Against: it invites the comparison firstpass loses today (604 questions without
     explanations against thousands with them), and it gives a first-year nothing to do
     for the year before they would pay.
3. **Pay per exam day** (a few dollars each, or a pack).
   - For: the most honest link between price and use.
   - Against: it is not a subscription, which is what Logan asked for; it makes a student
     decide about money each time they want to practise; and with two days' worth of
     questions there is little to sell.

**Recommended: the first.** It is what the rest of this document describes.

## What the student sees

### Free

- The sample block, with no account, as now.
- Study blocks of 10, 20, 30 or 40 questions, with the score and the answer key.
- The dashboard: how they are doing, by subject, their recent blocks.
- **A weekly allowance of 100 questions** in study blocks (decision 2). The dashboard
  says how much of the week is left and when it resets. The count is of questions
  served in study blocks only, abandoned ones included; exam-day blocks do not count.
  Like the daily limit it is a threshold: a block that starts under it is served whole.

### Paid: "Full access"

- **Full exam days**, as many as they want, and the report for each.
- Study blocks with no weekly allowance (the 600-a-day limit stays for everyone).

### The price

> **$15 a month, including tax. The fourth payment is the last.**
> After it you have full access for 730 days from that payment, with no further
> automatic payments. Stop any time and keep all access already paid for and any
> complimentary access. An unfinished purchase keeps its payment count.

- Four payments, $60 in all, for one purchase cycle. A student who pays twice, stops,
  and comes back a year later has two left in that cycle. The fourth qualifying payment
  grants 730 days from its payment date, not the first payment date. Once that capped
  access expires, the account is free again. A new cycle starts only if the student
  explicitly buys again on the same terms (decision 10); it is never renewed into a
  fifth automatic payment. Old invoices keep their original cycle identity. A refund
  in an old cycle does not alter the count in a later cycle.
- **The first-pass promise:** a paid-up student who sits Step 1 and does not pass writes
  to support and gets a further year, free, from the later of that day and the day their
  access would have ended. Their word is enough; no score report is
  asked for, because firstpass should not hold one (decision 5).
- **Refunds:** any payment is refunded in full if asked for within 14 days, by email
  (decision 6).
- **Fee assistance:** a student who writes that they hold the AAMC's fee assistance gets
  full access free for two years. Their word is enough (decision 7).

### Where they meet it

- **`/pricing`**, a public page: the two plans side by side, the price sentence above
  word for word, how to cancel, the promise, the refund. Linked from the landing page and
  the dashboard.
- **The dashboard** gains one section, "Your plan": what they have, what the week has
  left (free) or how many payments are left and the date access runs to (paid), and one
  button ("Get full access" or "Manage payment").
- **The exam's start screen.** A free account still sees the exam-day choice. Choosing it
  does not start a day: the server refuses with its own code and the screen shows two
  sentences on what a full day is and a link to `/pricing`. Today's message area holds
  plain text only, so this is a change to `js/app.js` as well. The study-block choice works as now.
- **Never inside the exam screen, and never during a day.** A day in progress always
  resumes, paid or not.
- **Checkout and "Manage payment" are Stripe's hosted pages.** Cancelling is one click
  there, reached from the dashboard without writing to anyone.

### The words that change

Every line that says "free" is rewritten the day charging starts, in the same pull
request that turns it on, and the positioning test is changed with them:

- "Free. No card needed." becomes "Free to start. No card needed."
- The privacy page's "we do not ask for ... any payment details" is rewritten: Stripe
  asks, and firstpass never sees them.
- "An account is free" stays true and stays.
- The search description's closing "Free." becomes "Free to start.", and the
  description is shortened elsewhere to stay within 160 characters.
- The guides' sentences that send a reader to run a whole day say that a whole day needs
  full access, with a link to `/pricing`.

## Before any student is charged

The original approved decision was to wait for the four conditions below. The
later November 14 owner direction changes their current disposition explicitly:

1. **Physician review of questions:** owner-confirmed complete. No further review
   dates, scope records or question-bank version documentation are prerequisites.
2. **An explanation for every question:** deferred by the owner and no longer a
   launch condition. Private, revision-verified display is implemented, but
   approved content is still 0/604. Do not claim complete explanations or approval
   of missing text; the answer key currently tells students what they missed,
   without that explanatory content.
3. **Payment terms and renewal/refund legal review:** owner-confirmed complete.
   No further review-documentation submission is a launch prerequisite. Keep the
   actual publication date and truthful merchant/payment disclosures correct.
4. **Name clearance:** owner-confirmed complete; documentary detail is not a
   further launch condition.

Alert email setup and receipt rehearsal are also owner-deferred. This does not
waive signed webhook delivery, independent recovery and monitoring, durable
incident review, fresh complete health, or failure-closed purchase admission.

**Before the launch cutoff: founding members.** Every account made before charging starts gets full
access free for a year from the day charging starts (decision 3). It rewards the
students who came first, and it gives a reason to sign up now. A founding member has no
reason to pay during that year and the pricing page tells them so. The dashboard and
checkout do not offer a new purchase while full access is already available. If a
previously authorized payment arrives after a grant, it still counts, and access
runs to the later of the two dates.

## The pieces

For the builder. Names are suggestions except where a test or a rule depends on them.

- **A durable billing record**, scoped to the account and readable only by the server:
  the Stripe customer/subscription references, purchase cycles, invoice identities and
  outcomes, independent access grants, and processed Stripe event identities. Derived
  totals may be cached, but are never the only evidence of what access remains. Refunds
  and disputes retain their invoice rows; deleting a deduplication record is forbidden.
- **`lib/billing/entitlement-core.ts`**, pure and tested without a database: given the
  cycle, invoice and grant records and a clock, calculate access, its end and payments
  left in the current cycle. Each valid invoice supplies its own paid period; four valid
  invoices in a cycle supply 730 days from the fourth payment's date. Access is the
  latest end supplied by any valid invoice, completed cycle or independent grant.
- **`lib/billing/allowance-core.ts`**, pure: the weekly allowance, written beside
  `dailyAllowance` and in its style (a sliding seven days, and the time the account may
  start a block again).
- **Three routes:** start a checkout, open Stripe's payment page for an existing
  customer, and receive Stripe's events. The events route lives outside `/api` and checks
  the signature against the raw body. An atomic transaction records the event and invoice
  outcome together, so concurrent deliveries cannot count twice. A paid invoice is
  identified by its immutable invoice and cycle IDs. A full refund or dispute removes
  that invoice's contribution and recomputes access from the remaining records, preserving
  later valid payments and all unrelated grants. Refunded/disputed outcomes remain terminal
  when a paid event is replayed, even with a different event ID. A failed payment creates
  no entitlement. A grant retry uses the same grant ID and cannot extend access twice.
- **Free grants are written by a script** run with the service client (founding
  members, fee assistance, the promise), never by a route.
- **Deleting an account cancels its Stripe subscription first** and is refused if that
  fails.
- **The confirmation that says how to cancel is Stripe's own receipt and emails.** The
  builder checks they say it; if they do not, firstpass must send one, which adds a
  sender to the privacy page.
- **Managed Payments is the selected provider flow.** The owner selected Stripe as
  merchant of record, tax-inclusive USD 15, and tax category `txcd_20060058`.
  Hosted subscription Checkout records an explicit FirstPass mandate and creates
  the subscription; verified completion applies and verifies its finite `cancel_at`.
  Initial payment and cap installation are not atomic. The recorded four-payment
  sandbox test passed, and a later local standalone worker recovered a paid Checkout
  with both the web app and webhook listener offline. Hosted recovery remains a
  release gate. Later cap removal persists an alert and requests cancellation;
  the development agent key required owner approval, while the separate ordinary
  application runtime key subsequently passed unattended protective cancellation.
  An incident remains a purchase blocker until audited review and fresh healthy
  worker/monitor observations. Local recovery is not proof of deployed scheduling.
  A standard setup Checkout / finite Billing schedule remains a distinct alternative
  implementation; it is not silently substituted for the selected Managed Payments
  model. Only verified qualifying paid invoices grant access.
- **Two gates:** `POST /api/exam-session` refuses to start a new day for an account
  without full access, and still resumes a day in progress for anyone. `POST /api/block`
  applies the weekly allowance to an account without full access.
- **Separate access, offer, and servicing controls.** `BILLING_LIVE=1` plus a valid elapsed `BILLING_LAUNCH_AT` enables
  new-start access gates. Live offers additionally require Managed Payments and
  the default-off `BILLING_LIVE_PURCHASES=1` release switch; pausing it leaves
  earned access and the free allowance intact. The immutable database launch cutoff must match. Atomic
  membership admission adds the fixed 365-day founding grant for accounts created
  before the cutoff, including late visits; it is not dependent on a bulk batch. Off, practice remains free and no new Checkout begins.
  `BILLING_PROVIDER_MODE` separately controls billing servicing, which must remain
  available to existing customers when offers pause. Prospective legal disclosure
  remains visible when both controls are off; existing-purchase terms and payment
  privacy remain visible while servicing is configured. No second availability
  flag belongs in the legal constants. Standard live purchases remain refused.
- **Stripe is connected to an authorized sandbox.** The official planner ran;
  actual browser Checkout, signed events, four capped payments, reconciliation,
  and approval-assisted cap-violation recovery are recorded in the implementation's
  sandbox results. Additional failure/authentication/card-replacement and local
  outage scenarios passed, and the separate runtime key canceled active billing
  during account deletion without an approval request. Hosted delivery and
  scheduling, capacity, remaining lifecycle/currency cases, and external Link
  controls remain open. Refund testing is owner-deferred. Live account capability
  is verified; a sandbox pass is not production activation. Test-mode keys and
  Stripe's published test cards are used for payment validation. The private live
  key has been used only for read-only identity/activation verification and is not
  deployed; no live purchase or charge has been made.

### Order

1. Terms and privacy page: payment, renewal, cancellation and refunds; Stripe named.
   Merged on its own, first.
2. `memberships`, the two pure modules, the two gates, the switch (off). The migration is
   applied to the live database only on Logan's word.
3. Stripe in test mode: checkout, the payment page, the events route.
4. `/pricing`, "Your plan" on the dashboard, the start screen's message, and the words
   that change, all behind the switch.
5. The day Logan says: founding memberships written, the switch on.

## How it is checked

- Tests this changes and must be updated with it: `test/unit/legal.test.mjs` (it pins
  "Three companies" and their names), `test/unit/site-facts.test.mjs` and
  `test/web/site.test.mjs` (they refuse a page that states a count of questions, so the
  allowance is worded and tested with that in mind), `lib/site/url.ts` and
  `test/web/findable.test.mjs` (`/pricing` joins the indexed pages), and every browser
  test that starts a day with a new account, which the switch would refuse.

- The pure modules by unit tests with exact values: the fourth payment, a refund, a
  student who returns after stopping, the allowance at the hour it resets.
- Each gate with its positive control beside it: a free account is refused a new day and
  a paid account starts one; a free account resumes a day in progress; a report is
  readable by a student who stopped paying.
- The events route against Stripe's signed test events: a forged event writes nothing.
- A test that fails if any page says "free" in a way the switch makes untrue, and one
  that holds `/pricing` to the price sentence above.
- One real checkout in test mode on a local server, start to finish, before the switch
  is ever turned on.

## Decisions

Claude's calls. Each is Logan's to change.

1. **Original decision: charging waits for the four conditions above.** The owner
   subsequently confirmed the reviews and removed documentary review details and
   explanation completeness as launch prerequisites. The current disposition under
   "Before any student is charged" supersedes this original waiting condition;
   remaining technical and operational gates still apply.
2. **Free accounts get 100 questions a week in study blocks.** Enough for a block most
   days of first year; small enough that the bank is not used up before a student's
   first full day. The alternative is no weekly limit, which is kinder and leaves less
   reason to pay.
3. **Founding members get a year free.** The alternative is to give them nothing, or a
   discount.
4. **$15 a month, four payments, two years of access.** The price is set against one
   NBME form at $62. $12 or $19 are as defensible; the cap matters more than the number.
5. **The first-pass promise is on the student's word.**
6. **Refunds within 14 days, no questions.**
7. **Free for students on fee assistance, on their word.**
8. **A free account cannot start a full day at all**, not even one. The alternative, one
   free day for every account, is the usual way to sell a product like this, but it
   gives away half of what the bank can serve fresh.
9. **Stripe, with the website hosted on Vercel.** The original proposal named
   Vercel's marketplace. The implementation now uses the connected Stripe account
   and official Stripe tooling; the owner selected Managed Payments as merchant
   of record. No marketplace integration is assumed to be provisioned.

10. **After the two years, a student may explicitly buy a new cycle on the same terms.**
    Its counter begins at zero and old invoice outcomes remain retained. A paused,
    unfinished cycle resumes its existing count; it does not become a new cycle.

## Left to the builder

- The exact Stripe objects for a subscription that ends itself, read from Stripe's
  current documentation.
- The wording of the start screen's two sentences and of "Your plan".
- Whether the weekly allowance and the daily limit share one query.
- What the dashboard shows a founding member as their year runs out.

## Later, and not part of this

- A class discount when a group signs up together, and a free month for a referral.
- Study blocks on one system at a time, which is what a first-year studying one organ
  system wants and what would make the free plan stick.
- Full days and study blocks that prefer questions the student has not seen. Until this
  exists, a second full day repeats about half of the first.
- A second, higher price once the bank is thousands of explained, reviewed questions.
