# Managed Payments sandbox results

Recorded November 14, 2026 on `codex/stripe-production-readiness`, with
uncommitted changes. The final commit and final checks belong in the PR; this
record does not assign a fabricated tested SHA. The ordinary four-payment run
preceded later portal/cap defenses; the separate second-purchase rehearsal below
exercised the cap-violation guard.

The [redacted evidence manifest](evidence/stripe-sandbox-2026-11-14.json) is the
central record of sandbox object IDs, invoice timestamps, totals, reconciliation
counts, and hashes of the ignored local source artifacts. It excludes keys,
full hosted URLs, card details, fake-user identity, and street/postal data.

## What ran

A restricted sandbox key was verified against the expected account. A real
browser completed FirstPass's purchase confirmation and hosted Managed Payments
Checkout against a built local server and isolated Supabase. Signed Stripe CLI
webhooks used API version `2026-10-28.endive`.

The first payment was $15.00 total, including $1.43 tax for a synthetic Washington
state address. FirstPass showed one month of paid access and three payments
remaining. This demonstrates that address/price/payment path, not tax behavior
in every jurisdiction or currency.

The Stripe test clock then advanced through four payments and past the finite
cancellation time. The subscription was canceled, exactly four invoices were
paid, the total was $60.00, and no fifth invoice appeared. Each invoice included
$1.43 tax within its $15.00 total.

| Payment | Paid at, Stripe test-clock UTC | Total | Included tax |
| --- | --- | --- | --- |
| 1 | 2026-11-14T20:12:38Z | $15.00 | $1.43 |
| 2 | 2026-12-14T21:12:37Z | $15.00 | $1.43 |
| 3 | 2027-01-14T21:12:37Z | $15.00 | $1.43 |
| 4 | 2027-02-14T21:12:37Z | $15.00 | $1.43 |

The verified cancellation bound was `2027-03-14T20:12:37Z`, and the final clock
was `2027-03-14T21:14:17Z`. The local ledger contained four paid invoice identities
and no pending cap. Evaluating entitlement at that test-clock time produced full
access until `2029-02-13T21:12:37Z`: exactly 730 days after payment four.

**The application wall clock was not advanced.** The dashboard browser check
covered the initial one-month entitlement. The later 730-day result was verified
by evaluating the entitlement calculation at the Stripe clock time; it is not a
claim that the dashboard was observed at that future date.

## Reconciliation and portal findings

The recorded reconciliation dry run passed with four events, three invoices,
zero writes, and zero failures. The later apply snapshot passed with four events,
four invoices, 13 idempotent applications, and zero failures. The ledger stayed
at four invoice identities; 13 applications do not mean 13 payments. The snapshots
have different invoice counts and are preserved as recorded.

The real portal exposed **Don't cancel subscription**, which could remove the
finite cancellation. The explicit portal configuration was changed to disable
subscription cancellation; a browser check confirmed that the reactivation
control disappeared while invoice history and payment-method update controls
remained. This is a concrete defect found and corrected during testing. It is
not proof that every external Link/account management control is constrained.

The portal also labeled the billing cancellation date as the service end date.
FirstPass access follows its own ledger: payment four grants 730 days even though
billing ends earlier. FirstPass's confirmation and dashboard preserve this
distinction. A browser check verified the portal headline: **Your FirstPass
access may continue after payments stop.** After the test-clock subscription
canceled, the general portal showed invoice history and payment-method controls
without an active-subscription row or reactivation control.

## Cap-removal rehearsal and runtime approval policy

A second real sandbox Checkout completed one $15 payment. Removing only that
subscription's `cancel_at` triggered a signed webhook and persisted a
`managed_cap_violation` alert. The emergency cancellation initially returned
Stripe's `approval_required` response: the subscription remained active while
the account owner reviewed the exact pending request.

After the owner approved that cancellation, the subscription became canceled.
The signed subscription-deleted delivery returned HTTP 200, the ledger still
contained its one paid invoice, and payment status became canceled. Earned full
access remained available until `2026-12-14T20:25:35Z`. A final browser check
showed full access through December 14 and the message that future payments had
stopped while paid or complimentary access remained unchanged. No alternate
credential was used to bypass the approval.

Reconciliation after the approved cancellation also passed: six events, one
invoice, ten idempotent applications, and zero failures. It reported zero current
cap violations because the subscription was already canceled; the original
violation alert remained persisted and the ledger retained one paid invoice.
A final post-replay inspection again confirmed cancellation and unchanged access.

**Approval-assisted recovery passed. Autonomous emergency cancellation did not.**
Stripe's [approval rules](https://docs.stripe.com/account/approvals) interrupt
covered API actions and require review. Default rules cover refunds and
subscription cancellation by agent-tagged keys; restricted permissions and an
agent actor tag are separate aspects of a credential. An agent credential used
for an attended development session is not evidence that an unattended app can
perform time-critical cancellation under the same policy.

The intended application-runtime credential and account approval policy require
owner review and a separate operational rehearsal. The preflight manual gate
`runtime_cancellation_approval_policy` records that requirement. Production must
remain off while an emergency stop can wait indefinitely for approval. This is
a readiness gate, not a recommendation to bypass an outstanding review or obtain
broader credentials. Delayed initial-cap installation and other external Link
reactivation paths also remain unverified.

## Validation boundary

Final checks on the uncommitted code state passed **873 unit tests, 48 SQL tests,
and the local build (exit 0)** after the cap guard and runtime approval-policy
check were added. No further code changes were planned at this checkpoint. The
PR must record the resulting commit SHA. The earlier 857-unit/47-SQL/build
baseline remains separately identified in the manifest and retained snapshots;
it is not substituted for final validation.

The final configuration preflight is **not a pass**: 11 checks passed, one failed,
and eight require manual review. The failed check is the missing public webhook
endpoint. Actual signed Stripe CLI delivery to the local server was proven;
configured delivery to a public deployment was not. The eight manual items cover
portal retention, deployed webhook-secret delivery, runtime cancellation approval
policy, revenue recovery, stop/resume, reconciliation/alert operations, Managed
Payments activation, and the broader tax/currency/cap rehearsal. The manifest
preserves their exact check names.

Local fixtures and SQL checks remain distinct from real provider/browser
observations. Approval-assisted recovery and the ordinary four-payment run do
not close the remaining operational scenarios.

Still unverified with real provider flows: initial/renewal failures, SCA and
replacement-card recovery, first-party stop/resume, refunds and disputes,
alternative currency presentment, delayed or missing cap installation,
autonomous cancellation under the intended runtime approval policy, external
Link controls, and receipt/email delivery.
The ordinary four-payment run does not close these scenarios.

No production database write, migration, deployment, or live charge occurred.
Production charging remains disabled, and the code refuses new live Checkout.
These results support review of the sandbox implementation, not permission to
launch payments. The local Next server and Stripe CLI listener were stopped after
validation; the isolated Supabase environment was preserved for later tests.
