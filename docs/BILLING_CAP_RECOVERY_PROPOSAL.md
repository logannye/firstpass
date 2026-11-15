# Managed Payments cap recovery proposal

Status: the transactional outbox, lease-fenced recovery core, local sandbox CLI,
Supabase Edge adapter, separate Vercel monitor and purchase health circuit breaker
are implemented for review. Hosting, scheduling, alert delivery and operational
rehearsals remain release gates; see [worker preparation](BILLING_CAP_WORKER.md).
New live purchases remain disabled; none of these changes makes the cap atomic.

## Current local rehearsal

`090` creates `billing_cap_jobs` in the same transaction as Managed Checkout
preparation. Session and cap linkage update that immutable attempt's job.
Existing current attempts and historical mandates are backfilled by migration.
`lib/billing/cap-recovery.ts` reads current Stripe objects and reuses the existing
cap, ownership, invoice and entitlement logic. It never creates a provider
customer, Checkout session, subscription or invoice. Identity mismatches enter
`manual_review` with no automatic retry; unknown session outcomes retain their
barrier and retry without creating a replacement purchase.

With credentials supplied through the local environment:

```sh
node tools/billing-cap-recovery.mjs --limit 20
node tools/billing-cap-recovery.mjs --limit 20 --apply
```

The first command is read-only. `--apply` claims due jobs, processes them, and
records a worker heartbeat. Both CLI modes require a test Stripe configuration
and a loopback Supabase URL. Neither command enables offers. Output contains
counts and statuses only; no provider identifiers, credentials or hosted URLs.

Claims are acquired one at a time with two-minute leases, a monotonic generation
and a bounded run budget. Lease checks occur before provider mutations and
outcome writes. Pending and active verified purchases are eligible for a later
scan; closed jobs leave the queue. A full batch is not complete coverage, and
unresolved identity incidents keep the database heartbeat unhealthy even when
a later run finds no claimable work. This heartbeat is not an independent
monitor and is not proof that a scheduler has been deployed.

Fresh unlinked preparation has a one-minute observation grace; linking provider
identity wakes recovery immediately. This prevents an observer from declaring
the normal pre-Checkout POST interval an unknown outcome. The heartbeat computes
eligible queue coverage using the database clock. Cap-violation intent is stored
before alerting/cancellation, and a retry cannot close the job until its durable
alert exists, including when cancellation succeeded during an alert outage.

The committed tests cover missing completion delivery, unknown/lost Checkout
responses, cap update uncertainty, database failure after provider success,
late first-payment reconciliation, historical cap tampering, lease expiry,
real concurrent database claims, manual quarantine, privileges and heartbeat
semantics. The broader acceptance matrix below includes remaining deployment
and real-provider rehearsals; those cases are not all complete.

## Constraint and intended guarantee

The current Managed Payments subscription starts in Checkout. Installing its
finite `cancel_at` requires a subsequent API call. The public Checkout API does
not expose `cancel_at`, a finite payment count, or subscription-schedule phases
inside `subscription_data`. Moving an existing subscription into a schedule
also requires subsequent calls. This proposal does not make creation atomic and
does not justify changing the live-purchase guard by itself.

The intended operational guarantee is narrower: a lost webhook, a failed web
deployment, or a transient worker/API error must leave durable, independently
discoverable recovery work. While the database and Stripe are available and
the reviewed runtime policy permits cancellation, an independent worker should
verify a new subscription's original cap or confirm its cancellation within
two minutes of observing completed Checkout. A prolonged Stripe outage or an
approval rule that prevents cancellation defeats that time target; the system
must report the unresolved risk rather than claim the subscription stopped.

The offer stays $15 USD including tax, with at most the remaining payments in
the original four-payment cycle. No recovery path creates a subscription,
resets the original billing anchor, changes the price, advances payment count,
or grants access without the existing verified paid-invoice path.

## Durable recovery queue

Add a service-only `billing_cap_jobs` table keyed by the immutable Checkout
attempt. Include user/customer identity, cycle, remaining payment count,
consent version and timestamp, session ID when known, subscription ID when
known, original cap timestamp when known, state, next-attempt time, attempt
count, lease owner, monotonic lease generation, lease expiry, timestamps, and a
small error classification. Do not persist credentials or hosted URLs.

Enqueue the job in the same database transaction that prepares the Managed
Checkout mandate, before calling Stripe. Linking a returned session and
claiming a subscription must also update that same job transactionally. A
provider success followed by a lost response therefore still has an existing
job and immutable purchase identity. Never infer that no subscription exists
merely because a local lease expired or a Checkout-create response was lost.

Suggested states are `session_unknown`, `session_open`, `cap_pending`,
`verified`, `stop_pending`, `stopped`, and `manual_review`. `manual_review`
retains retries and the checkout/deletion barriers; it is not a successful
terminal state. Service-role RPCs claim due work using row locks and
`SKIP LOCKED`. Completion compares both attempt and lease generation. An
expired worker may not mutate a different purchase after a newer attempt has
been authorized.

## Independent worker

Run a scheduler outside the Next.js request/deployment lifecycle every minute.
Use bounded batches, short leases, a per-run deadline and persisted pagination.
Process the oldest unresolved jobs first. Retry transient failures with jitter
up to a five-minute delay; unresolved financial work must never silently age
out of retries.

For each job:

1. Verify the configured Stripe account/mode and database binding. Re-read the
   current membership and immutable job before every provider mutation.
2. Retrieve a known Checkout session, or list the stored customer's sessions
   and select the exact attempt. Zero or multiple matches remain unresolved;
   do not create a replacement session or subscription.
3. For an open session, retain its job until completion or verified expiry. An
   expired session can close only after provider status proves it created no
   subscription. A complete session must match the stored customer, user,
   cycle, consent, integration, price and remaining-payment mandate.
4. Use the existing ownership checks and original billing anchor to claim the
   already-created subscription and install the original finite cap. Read
   Stripe again before resolving the job. A lost update response is resolved
   from current provider state, never from a cached success response alone.
5. If cap installation cannot be verified, attempt cancellation of that exact
   owned subscription. Confirm terminal state by a fresh read, then clean up
   owned unpaid invoices. An `approval_required` response stays unresolved
   until a current provider read proves the approved action completed. Do not
   bypass the approval rule, substitute another credential, or grant access.
6. For a previously verified mandate whose cap is later removed or extended,
   use `enforceManagedCap` to stop it. Preserve earlier customer cancellation,
   paid invoices and independent access grants. Alert-storage failure must
   not prevent the financial stop; retain delivery/job failure for retry.
7. After cap proof is durable, reconcile current owned invoices through the
   existing reversal-before-payment logic. This recovers `invoice.paid`
   arriving before Checkout completion without trusting webhook order.

Use `customer.subscription.created`, Checkout completion and subscription
updates as immediate wake-up signals for the same job, with current-provider
reads and durable ownership checks. Do not require any one signal to arrive.
Prioritize subscriptions approaching their next period end for repeated cap
verification, including a check within the preceding 24 hours and on relevant
invoice-created delivery. A pre-renewal check can stop a known unsafe purchase
while the API is available; it is not a synchronous veto of Stripe's invoice
creation or charge, and cannot replace the finite provider cap.

Before a stale worker changes Stripe, require its current lease generation and
the same attempt, and restrict the provider mutation to the exact captured
subscription/session. A boolean stopping marker alone is not a sufficient
fence. A stale response must not release a newer worker's barrier.

## Independent monitor and offer circuit breaker

Run a second, read-only check on a separate schedule and execution surface. It
should inspect both durable jobs and current owned provider subscriptions,
including resolved historical mandates. Event history alone is insufficient:
events can be missing, and Stripe's event retention is finite.

Check at least every minute for jobs older than two minutes after observed
completion, missing/extended caps, unresolved stops, invoice/ledger mismatch,
and incomplete scan coverage. Scan with a persisted cursor and report the
oldest unchecked subscription; a truncated batch cannot produce a healthy
heartbeat. Independently check worker heartbeats so a dead scheduler cannot
report itself healthy.

Page the configured operator on a cap violation immediately or an unresolved
completion beyond two minutes. After five minutes, retain a durable incident
that requires review. Alert transport and recipients need explicit operator
configuration; no email or Slack delivery is implied by this proposal.

Require a recent complete recovery-worker heartbeat and monitor heartbeat
before new Checkout. Missing/stale heartbeats, an unresolved cap incident, or
failure to read this health state closes new offers. Existing payment status,
stop, refund processing, access and account servicing remain available. The
health decision must be checked at reservation and again immediately before
the remote Checkout request. Closing offers reduces new exposure; it does not
stop an already uncapped subscription during a Stripe outage.

The deployed runtime credential's reviewed cancellation policy is a separate
release prerequisite. Successful GET probes or a restricted-key prefix do not
prove that cancellation runs without administrator approval. A sandbox
rehearsal must prove the intended runtime behavior under its actual policy.

## Acceptance tests before implementation is enabled

| Fault injection | Required observation |
| --- | --- |
| Drop every Checkout completion webhook | The pre-created job discovers the completed session, verifies its original cap, then reconciles the paid invoice; no second subscription exists. |
| Drop `invoice.paid`, or deliver it before cap resolution | Worker reconciliation eventually records one payment only after durable cap proof; replay does not extend access. |
| Kill the web process after Stripe creates Checkout but before session linkage | The worker finds the exact attempt; no replacement purchase is created. Zero/ambiguous matches keep the barrier and raise an incident. |
| Drop the cap-update HTTP response after Stripe applies it | A fresh provider read resolves the job; no unnecessary cancellation or repeated payment occurs. |
| Fail cap update before Stripe applies it | Worker confirms cancellation, preserves any first payment's ledger identity, and never fulfills an unverified active subscription. |
| Fail database writes after the cap is applied | Subsequent worker reads the same immutable attempt and provider cap; it resolves without modifying anchor, count or consent. |
| Reject cancellation with `approval_required` | Job remains retryable, access stays unchanged, new offers close, and administrator approval is never bypassed. After actual approval, a provider read confirms terminal state. |
| Fail alert storage or alert transport | Owned cancellation still runs; the job/delivery remains unresolved for evidence recovery. A monitor detects missing heartbeat/incident delivery. |
| Kill a worker while its lease is held; start two workers | Lease takeover is possible. Stale worker cannot mutate a replacement attempt or clear the current barrier. |
| Stop payments while recovery is pending; then authorize a new attempt | Recovery settles only the old owned purchase. Concurrent old workers cannot cancel the new session/subscription. |
| Remove/extend a verified cap without delivering its webhook | Independent current-subscription scan detects it and the worker confirms cancellation; earlier valid cancellation remains unchanged. |
| Stop the main deployment or scheduler | Independent monitor detects stale heartbeat and new Checkout fails closed; existing servicing remains available. |
| Exhaust one scan batch or lose a pagination page | Health stays unhealthy until full scheduled coverage resumes; no false all-clear. |
| Restore service after a multi-day Stripe outage | Retained jobs are processed without replacement subscriptions, old cycles/payment counts survive, and the report explicitly records that the two-minute target was missed. |

Use pure/provider-fixture tests for failure ordering, actual PostgreSQL tests
for queue leases/CAS/fences, and a dedicated Stripe sandbox with a test clock
for lost-webhook discovery, four payments, cancellation and no fifth invoice.
Test-clock advancement must not be confused with application wall-clock time;
worker and monitor tests need an injected clock. Production enablement still
requires a separate review of the non-atomic interval and the remaining
business/account requirements.

## Primary evidence

- [Checkout subscription parameters](https://docs.stripe.com/api/checkout/sessions/create?query=subscription_data): no creation-time terminal bound is exposed.
- [Managed Payments integration requirements](https://docs.stripe.com/payments/managed-payments/update-checkout): Managed subscriptions originate in Managed Checkout.
- [Subscription schedule creation](https://docs.stripe.com/api/subscription_schedules/create): `from_subscription` initially auto-renews and cannot include other modifications in the same call.
- [Managed Payments changelog](https://docs.stripe.com/payments/managed-payments/changelog): schedule support does not imply atomic Checkout schedule creation.
- [Stripe approval policies](https://docs.stripe.com/account/approvals): approval can interrupt cancellation; default agent-key rules include subscription cancellation.

Checked against API `2026-10-28.endive` and installed Stripe Node SDK `23.1.0`
on 2026-11-14. The inclusive tax treatment and product tax code are unchanged.
