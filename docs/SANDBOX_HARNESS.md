# Repeatable billing sandbox scenarios

`tools/billing-sandbox.mjs` exercises the actual local billing routes against
fresh synthetic users. It accepts only the pinned FirstPass test account,
Managed Payments, `http://localhost:3000`, and the isolated Supabase API at
`http://127.0.0.1:54331`. It cannot run against live mode or production data.
Every mutation requires `--apply`. No command sends email or accepts raw card
data. Provider approval requirements remain in force; a failed operation is
never retried with another credential or channel to evade approval.

Run from the repository root with credentials in the ignored local environment:

```sh
node --env-file=.env.local tools/billing-sandbox.mjs plan
node --env-file=.env.local tools/billing-sandbox.mjs prepare initial-decline --apply
```

Preparation creates a new confirmed local Auth user without sending mail. It
prints a run name, such as `initial-decline-<uuid>`. The private manifest at
`.sandbox/scenarios/<run>.json` has mode `0600`; it holds synthetic credentials
and, after opening a hosted page, its URL. Do not print or commit the manifest.
The browser operator signs in as that run's user. Each scenario gets its own
Stripe customer through FirstPass Checkout. Existing rehearsal customers are
never selected by this harness.

```sh
node --env-file=.env.local tools/billing-sandbox.mjs checkout <run> --apply
node --env-file=.env.local tools/billing-sandbox.mjs inspect <run>
node --env-file=.env.local tools/billing-sandbox.mjs assert <run> --expect paid-once
```

`checkout` posts the current finite mandate acceptance to the actual
authenticated route. The returned hosted URL stays in the private manifest's
`handoff` field. Browser payment, card entry, and SCA are explicit operator
steps. `portal` and `recover` similarly create a private browser handoff;
`stop` calls the actual authenticated cancellation route. A `503` remains a
failure even when an approval is pending. Verify provider terminal state after
approval before treating stopping as complete.

`inspect` reads provider state and the local ledger; its private evidence file
contains object identities, amounts, statuses, and access calculations, never
API keys or card data. Console output contains counts and state only. Available
assertions are `unpaid`, `paid-once`, `failed`, `action-required`, `stopped`,
`refunded`, `disputed`, `paid-up`, and `deleted`. Account deletion itself uses
the real browser form; the harness only verifies its aftermath.

| Fresh scenario | Browser/provider sequence | Required observation |
| --- | --- | --- |
| `initial-decline` | Declining test card in Checkout, then successful card in the same flow | No early access or duplicate purchase; successful recovery grants exactly one invoice |
| `renewal-decline` | Initial successful payment, attach a declining card in the portal, advance its clock, replace the card and recover | Failed renewal preserves earned access; actual replacement-card payment succeeds |
| `sca` | Use an always-authenticate test card and complete the first challenge; advance for off-session renewal | Action-required state leads to hosted authentication; signed paid event restores the period |
| `stop-resume` | Pay once, stop using FirstPass, advance past the earned period, explicitly resume remaining payments | No later payable old invoice; remaining count stays three rather than four |
| `refund` | Successful payment, partial refund, then the remaining full reversal | Partial refund retains access; full reversal retains invoice identity but reverses access |
| `dispute` | Use the official asynchronous-dispute test card in Checkout | Real dispute event makes the invoice terminally disputed; delayed paid replay cannot restore access |
| `deletion` | Successful payment, delete through the authenticated account form | Billing closes before Auth deletion; failed stop preserves the account; provider billing remains terminal afterward |
| `delayed-event` | Pause only this scenario's delivery in a coordinated rehearsal, then reconcile its current provider state | No redirect-based access, duplicate purchase, or duplicated ledger identity; recovery must respect pending cap proof |

Current card scenarios must be taken from Stripe's [testing guide](https://docs.stripe.com/testing)
and [Billing testing guide](https://docs.stripe.com/billing/testing). Managed
Payments can impose additional payment-method restrictions; a generic test card
description is not evidence that its specific Managed Payments flow passed.

After a customer exists, `clock <run> --apply` attaches a new test clock. Advance
one monthly boundary at a time with `advance <run> --at <ISO-time> --apply`;
the command requires a ready clock and a bounded forward step. Inspect until
the clock is ready and signed event processing has settled. **Provider time
does not change the application's wall clock.** Accelerated access assertions
use the provider clock explicitly and must not be described as future browser
rendering. Accelerated stop/resume may require a separately labeled backend
helper rehearsal at logical clock time; this harness does not modify production
time or silently bypass a route that still sees valid paid access.

```sh
node --env-file=.env.local tools/billing-sandbox.mjs refund <refund-run> --invoice <owned-invoice> --amount 500 --apply
node --env-file=.env.local tools/billing-sandbox.mjs refund <refund-run> --invoice <owned-invoice> --amount 1000 --apply
node --env-file=.env.local tools/billing-sandbox.mjs reconcile <run>
node --env-file=.env.local tools/billing-sandbox.mjs reconcile <run> --apply
node --env-file=.env.local tools/billing-sandbox.mjs replay <run> --event <owned-event> --apply
```

Refunds are limited to the `refund` scenario and its own paid USD 15 invoice;
provider approval may still be necessary. `reconcile` defaults to reads and
requires explicit application. `replay` retrieves an authentic event for this
customer and signs a duplicate local delivery using the configured local
webhook secret. Its evidence is labeled **locally re-signed provider event**,
not a Stripe endpoint resend. The replay passes only when the ledger is
unchanged. It cannot choose another customer's event.

Keep signed provider delivery, browser observations, local fixtures, logical
clock assertions, and administrator-assisted actions distinct in the final
results. A scenario entry or a prepared user does not mean it passed.
