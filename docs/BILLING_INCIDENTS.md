# Reviewing billing incidents

Migration `20261114120000_billing_incident_review.sql` keeps new purchases paused
while any billing alert lacks an audited acknowledgment. A durable cap-violation
job also blocks admission unless its exact `cap_recovery_<checkout_attempt>`
alert has been reviewed. A canceled subscription, closed job, or successful scan
does not constitute review. Servicing and already-earned access remain available.

Use an authorized operator service workflow. Browsers cannot read or acknowledge
alerts. The application service role can read alerts and call the scoped RPC;
it cannot insert, update, or delete alert rows directly. The existing
`record_billing_alert` RPC continues to create and deduplicate alerts.

1. Read the exact alert, related recovery job, immutable mandate, and membership.
   Verify the expected Stripe account/mode and the owned provider object using
   fresh provider reads. Check that the financial risk has been resolved and the
   cause has been investigated; successful cancellation alone does not answer
   why a cap was removed. Preserve the investigation evidence in the approved
   private operator record. Do not acknowledge an unrelated or unresolved alert.
2. Record the review against the exact event ID, user UUID, and provider object
   ID. Supply the responsible operator identity and a specific review reason.
   These fields are operator assertions supplied by the trusted service workflow,
   not identity derived from a browser or from Stripe metadata. For example,
   with reviewed values substituted through bound parameters:

   ```sql
   select public.acknowledge_billing_alert(
     p_event_id := :event_id,
     p_user_id := :user_id,
     p_object_id := :provider_object_id,
     p_actor := :operator_identity,
     p_reason := :review_reason
   );
   ```

   The database records the acknowledgment time. Wrong scope, empty audit fields,
   or attempts to rewrite a prior review fail. An exact retry is idempotent.
   This call preserves the alert, the durable cap marker, and access/ledger state;
   it does not acknowledge other alerts or change provider state.
3. Run the configured recovery worker and independent monitor normally, with
   actual provider reads and their existing account, mode, lease, and permission
   checks. Then read `public.billing_purchase_health()`. Only fresh, complete,
   healthy observations with no remaining incident allow purchases. An
   acknowledgment does not refresh either heartbeat or clear an existing pause.
   Never edit heartbeat rows, delete incidents, clear cap markers, or seed healthy
   reports to reopen admission.

The database is the admission authority. A source deployment must include the
incident-review migration before the new preflight can report its schema check
as passed. The migration preserves existing public function identities and the
old alert-writer RPC contract, including duplicate deliveries after review.

The existing full-account-erasure contract still applies: alerts and recovery
jobs reference the user and cascade when that account is deleted. This mechanism
does not create an independent retained personal-data archive or promise that
local invoice tombstones survive deletion. Deletion must still complete the
provider cancellation and cleanup interlock before Auth erasure.

The two actual local sandbox incidents in the November 14 rehearsal were left
unacknowledged during migration validation. In a later, explicitly authorized
rehearsal, fresh reads verified both exact owned test subscriptions were canceled
with no payable invoices. At 21:58:31 UTC the scoped RPC acknowledged only those
two intentional cap-removal incidents, preserving their rows, flags, and ledger.
Acknowledgment alone still reported `worker_unhealthy`. Actual worker and
independent-monitor runs then checked five jobs with fresh provider reads and
reported complete healthy coverage at 21:58:42 UTC. A mutation guard recorded
zero attempted Stripe writes; earned access and incident evidence remained
intact. This was a local SQL120 test, not a production rollout or approval-policy
change. See the [sandbox evidence](SANDBOX_E2E_2026_11_14.md) for the sequence.
This procedure and that scoped rehearsal do not authorize acknowledgment of any
other incident.

## A one-payment payment taken and not confirmed

An alert of kind `one_payment_unconfirmed` means a one-payment Checkout page
that Stripe reports as complete and paid was refused by a check here
([BILLING.md](BILLING.md#a-payment-taken-and-not-confirmed)). The buyer has paid
and has no access. Its event id is `one_payment_unconfirmed_<session id>` and
its object id is the Checkout Session, so there is one alert per page however
often Stripe retries. While it is unreviewed, the health address is unhealthy
and new monthly purchases are paused; one-payment purchases are not.

1. Read the session, its PaymentIntent and Charge afresh from Stripe, the
   buyer's row in `billing_one_payment_purchases` and the server log line
   "billing: a paid one-payment page was not confirmed", which names the check
   that refused.
2. Decide with the owner: fix the cause and let the buyer's "Check payment
   status", or Stripe's next retry, confirm the payment; or refund it in
   Stripe. Do not grant access by hand around the checks.
3. Acknowledge the alert as above, with the session id as the object id, once
   the buyer either has access or has the money back.
