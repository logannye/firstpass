# Live-mode wiring: sandbox lifecycle regression

Recorded November 14, 2026 against the canonical local production build of
`78e7f57e4794a2bc29127923bdf039fb5b34c4ed`, stacked on
`9b2f002ec9d9c0cf47b77f03cad13e9cc5a77965` in [PR 65](https://github.com/logannye/firstpass/pull/65).
The subsequent evidence commit changes documentation only. These observations
exercise the new wiring in **test mode**; mocked live-mode tests are separate
from real sandbox observations. No live payment was attempted.

The [sanitized evidence manifest](evidence/stripe-live-wiring-2026-11-14.json)
records counts, HTTP results, source identity and hashes of eleven private
artifacts. Ignored local artifacts retain the exact object identities. Keys,
credentials, complete hosted URLs, customer identity and address data are
excluded from the committed report.

## Environment and first payment

The application used `http://localhost:3000`, isolated loopback Supabase, the
verified sandbox account and its ordinary restricted test runtime key. Signed
Stripe CLI delivery used API version `2026-10-28.endive`. The test purchase
offer was enabled, while `BILLING_LIVE_PURCHASES=0` remained set. Both synthetic
users were newly created after the immutable local launch cutoff.

The actual Checkout route returned HTTP 200, including the new assertion of
the created session's mode, owner and saved mandate. Immediately before the
single successful browser submission, fresh read-only provider queries verified
the exact session was open and unpaid, with no subscription, invoice or
PaymentIntent for its customer. The hosted browser then completed one sandbox
payment. Fresh provider and database inspection found exactly one paid USD 15
invoice and one paid ledger entry, a verified finite cancellation bound and no
pending cap. The signed Checkout completion reconciled the invoice. The exact
user's dashboard showed full access through December 14 and three payments
remaining; the operator retained a paid-access screenshot.

Initial `invoice.paid` and `invoice.created` deliveries returned HTTP 503 before
completion established the cap. `checkout.session.completed` and the relevant
subscription update returned HTTP 200. After cap verification, the authentic
earlier invoice events were retrieved, locally re-signed and sent to the local
webhook: both returned HTTP 200 with unchanged ledger and derived access. This
tests idempotent processing after an ordering race. It is **not** a successful
first delivery for every event or evidence of a hosted Stripe endpoint retry.
Checkout and cap installation remain non-atomic; independent recovery, monitoring
and operational delivery requirements remain necessary.

## Deletion with saved Study history

Run: `deletion-7bac13a1-8834-451c-9790-ca6f65439415`.

The paid user created one ten-question Study block through `POST /api/block`
and saved one answer through the authenticated response route. Both returned
HTTP 200. Database read-back verified one block and one response; the payment
ledger was unchanged. The block was not ended or graded, and this fixture had
no exam-day records.

The actual account-delete page's rendered form controls and typed confirmation
were submitted to its server action. It returned HTTP 303 to `/goodbye`.
The application automatically canceled the owned active subscription with its
runtime key, without owner approval or an alternate credential. Provider
read-back showed the subscription canceled, zero payable invoices and the same
paid USD 15 invoice retained for provider audit.

Local Auth returned 404. Scoped read-back found zero memberships, billing events,
billing alerts, managed mandates, cap jobs, blocks, responses and exam sessions.
The captured block ID was used to check the response cascade after deletion.
The old access token was rejected and the old browser cookie redirected to
`/login`; the operator separately verified that browser redirect. No deletion
screenshot is claimed.

A final locally re-signed replay of the exact authentic owned `invoice.paid`
event returned HTTP 200. Auth remained absent and none of the scoped rows were
recreated. This covers deletion of **one populated Study block and one saved
response**, not populated exam history or graded-block cleanup.

## Deletion with open, unpaid Checkout

Run: `deletion-265f4044-a660-4b5b-9932-489fd85487d9`.

Real recovery and independent monitor reads refreshed purchase health before
the new checkout; no synthetic healthy heartbeat was injected. The fresh user
opened one Checkout through the application. Provider read-back showed the exact
session open and unpaid, no subscription, no invoice and no PaymentIntent. The
server-derived Plan state was pending. No card or payment was submitted.

Submitting the actual account-delete form returned HTTP 303 to `/goodbye`.
The exact owned Checkout became expired. Auth returned 404, the old access token
was rejected, the old cookie redirected to `/login`, and all scoped local rows
were absent. Provider read-back still showed zero subscriptions, invoices and
PaymentIntents. No payment or subsequent purchase was created to complete this
case.

## Validation and boundaries

Source `78e7f57` passed 929 unit tests with three conditional skips, two focused
Playwright launcher tests, route type generation, TypeScript checking and the
canonical production build. Its hosted tests, exam-screen workflow, billing
Edge runtime workflow and Vercel preview succeeded. The database workflow did
not trigger because this PR changed no SQL or database tests; the parent's
90-Postgres-test result remains separately attributed to `9b2f002`.

The inspection harness permitted direct provider GET requests only. Authorized
provider mutations were made by the actual app routes/server action and the
single browser payment. No refund, new dispute, clock advance, stop/resume or
cap-removal rehearsal was performed in this run. Earlier scenario evidence
retains its own revision and scope in the other sandbox reports.

After the final browser session check, only this task's Next and Stripe listener
processes were stopped. Port 3000 was closed; isolated Supabase, private evidence
and environment files were preserved. No production provider/configuration,
database or deployment changes occurred. The PR's automatic Vercel preview is
separate from a production release. Release defaults remain off; hosted runtime,
monitoring, operational and remaining documented readiness gates still apply.
