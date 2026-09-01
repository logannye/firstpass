# firstpass.md — accounts, hosting, and server-side block delivery

**Date:** 2026-08-25
**Status:** Approved design
**Target:** `~/dev/step1`, deployed to `firstpass.md`
**Supersedes nothing.** Extends `2026-08-18-step1-exam-ui-design.md`, which
remains the authority on the exam UI itself.

## Purpose

Put the existing static exam replica behind accounts on a public domain, and
move question delivery to a server so the answer key never reaches the
browser during a block.

## What v0 is, and is not

v0's success condition is **a published site the author uses for personal
study**, iterated on before any paying customer exists. It is not a launch.

Built in v0:

- Next.js shell on Vercel at `firstpass.md` — marketing page, login, dashboard
- Supabase Auth: email/password **and** Google, with **signup closed** — new
  sign-ups disabled in the Supabase Auth settings, accounts created by invite.
  Both providers are affected; Google sign-in does not bypass it.
- The existing static exam app, served behind an auth gate, unchanged
- Server-side block planning and grading; progress persisted to Postgres

Explicitly **not** in v0: payments or subscriptions, a question-authoring UI,
answer explanations, performance analytics, multi-user scaling work, and any
enforcement of the block clock (see *Recorded divergences*).

Signup stays closed until the bank justifies a price. Opening it is a policy
change, not a build.

## Topology

Three pieces, one origin:

| Path | Served by | Contains |
|---|---|---|
| `/`, `/login`, `/signup`, `/dashboard` | Next.js on Vercel | the only React in the project |
| `/exam` | the existing static app | vanilla JS, no build step, no dependencies |
| `/api/*` | Next route handlers (Node) | the only code holding the service-role key |

Supabase is a **new project**, not a schema inside `galen-mvp`. Different
product, plausibly a different entity later, and Galen's data should not be
entangled with a consumer study app.

### The auth boundary

Next middleware. A request to `/exam` or `/api/*` without a valid Supabase
session cookie redirects to `/login`. The static app therefore contains **zero
auth code** — no SDK, no token handling, no login UI. It assumes it is already
behind the gate, exactly as the real driver does. Session cookies are
same-origin, so its `fetch()` calls carry them with no plumbing.

Consequence worth preserving: the exam app never sees a token, a user id or a
password. Its entire external surface is five same-origin endpoints.

**Vercel serves static assets from the CDN before middleware runs.** Gating
`/exam` genuinely — rather than gating it in appearance only — requires
serving those files through a route middleware covers, not from `public/`.
This silently does the wrong thing if got wrong, so it is gated by a test
(Verification, gate 1).

### Why the exam app is not ported to React

Every rule in `css/` traces to a measurement of the live driver, and
`test/item-geometry.test.mjs` and `test/pixel.test.mjs` assert against real
rendered DOM and real screenshots. A port would mean rewriting those gates
against new markup, and the thing they protect — pixel fidelity — is the
product's differentiator. A component library's CSS reset alone could move it.
Isolation is the point: no bundler processes `css/` or `js/`, and no framework
styles can reach them.

## Data model

`data/step1-spec.js` stays a file. It is published reference data carrying its
own citations, already `require()`d by the tests; the API route loads it the
same way. It is not migrated to Postgres.

```sql
-- seeded FROM step1-spec.js; a CI gate asserts they match exactly
create table systems      (key text primary key, label text not null);
create table competencies (key text primary key, label text not null);

create table items (
  id          text primary key,               -- 'q01'
  system      text not null references systems(key),
  competency  text not null references competencies(key),
  stem        text not null,
  options     jsonb not null,                 -- [{label,text}], alphabetical
  answer      char(1) not null check (answer between 'A' and 'E'),
  media       jsonb,                          -- {src,alt}; no item uses it yet
                                              -- carried in the block payload;
                                              -- image hosting is out of scope for v0
  status      text not null default 'draft'
                check (status in ('draft','live','retired')),
  created_at  timestamptz not null default now()
);

create table blocks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id),
  size       int  not null check (size in (10,20,30,40)),
  seconds    int  not null,
  item_ids   text[] not null,                 -- the ORDERED plan
  status     text not null default 'active'
               check (status in ('active','ended','abandoned')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);

create table responses (
  block_id   uuid not null references blocks(id) on delete cascade,
  item_id    text not null references items(id),
  chosen     char(1),                          -- null = unanswered
  marked     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (block_id, item_id)
);
```

Four decisions and their reasons:

**Lookup tables with foreign keys, not `check` lists.** A typo'd `system`
value would create a stratum nothing apportions to. Every distribution test
would still pass — the bank would be missing a category rather than
mis-weighted. The foreign key makes that unrepresentable, and the drift gate
gives an exact expected value rather than a tolerance.

**`blocks.item_ids` is ordered.** The arrangement — no two consecutive items
sharing a system — is part of the plan, so it must persist. It is also what
makes resume and grading refer to the same items.

**`responses` does not store `is_correct`.** It is derivable from
`items.answer` at results time, and a derived column is one more thing that
can drift from its source.

**Display preferences stay in `localStorage`.** Theme, zoom and strikeout are
device properties, not account properties — the right zoom on a laptop is
wrong on an external monitor. This also preserves the behaviour
`docs/FINDINGS.md` records, where preferences survive `create()` across block
transitions.

### Row-level security and secrets

- `items` — RLS enabled with **no policy** for `anon` or `authenticated`. The
  browser cannot read it by any query. Items reach the client only through
  `/api/*`.
- `blocks` — own rows only (`user_id = auth.uid()`).
- `responses` — own rows only, via the parent block.
- `systems`, `competencies` — world-readable; they are published facts.

The service-role key exists only in Vercel environment variables and is used
only inside `/api/*` route handlers. It must never appear in a client
component. Leaking it defeats every protection above.

### What this protects, and what it does not

Serving one block at a time bounds **bulk** copying: a scraper obtains 40
items per block rather than the whole bank. It does not prevent a determined
user from learning the keys for items they have personally sat, and it should
not — they learn those legitimately at block end. The protection is against
wholesale copying, not against a motivated individual.

## Block lifecycle

| Endpoint | Behaviour |
|---|---|
| `POST /api/block` | `{size}` → load `status='live'` items, `require()` **the same `js/blockplan.js`**, insert the `blocks` row, return `{blockId, seconds, items:[{id,stem,options,media?}]}` |
| `GET /api/block/active` | the in-progress block for resume, or null |
| `PATCH /api/block/:id/response` | `{itemId, chosen?, marked?}` upsert; returns **nothing about correctness** |
| `POST /api/block/:id/end` | mark ended, return `{itemId, chosen, answer, correct}[]` |
| `POST /api/block/:id/abandon` | mark abandoned; no results |

`POST /api/block` returns the existing active block rather than creating a
second one, preserving the "a reload resumes the block in progress" behaviour
already gated by `test/launcher-flow.test.mjs`.

`js/blockplan.js` runs **unmodified** on the server. Its final line already
exports for CommonJS, and `test/unit/blockplan.test.mjs` already `createRequire`s
it, so `plan(bank, n, spec, rng)` is called server-side exactly as the 191 unit
tests gate it. Block planning moves without a port, and the gates keep testing
the code that actually runs.

`/end` is the only endpoint where `answer` crosses to the browser. During a
block the key is never sent — which is simultaneously the security property
and the faithful one, because the real Step 1 gives no in-block feedback.

### The write path

`localStorage` remains primary; the server is a sync target.

`state.save()` keeps writing synchronously to `localStorage` exactly as today,
and additionally marks the touched item dirty in a sync queue that `js/api.js`
flushes. The UI never waits on the network, a dropped connection does not
interrupt a block, and `js/state.js` changes by a few lines rather than being
restructured.

The flush requirement, rather than a specific interval: sync must never sit in
the interaction path, and must have flushed before a block can be graded.
Concretely — debounce roughly 2 seconds of idle, plus an unconditional flush
on navigation, on `visibilitychange`, and before `/end`. The interval is a
tunable default, not a measured value; only the two invariants are binding.

### Error handling

- **Network drops mid-block** — the block continues from `localStorage`; the
  sync queue retries. Nothing is lost.
- **The client holds a block the server does not recognise** (database reset,
  block abandoned elsewhere) — the client says so and offers to finish locally
  without results. It must not silently proceed as though graded, and must not
  silently discard the work. Gated (Verification, gate 4).
- **`/end` fails** — the block is marked ended locally and results are
  re-requestable. Grading is idempotent; responses are already durable.

## The fetch seam

**`js/api.js` is new and is the only place in the exam app that calls
`fetch`.** It exposes `activeBlock()`, `createBlock(size)`, `syncResponse()`,
`endBlock(id)`, `abandonBlock(id)`. Nothing else under `js/` touches the
network, which is what makes the seam stubbable in tests and auditable by eye.

| File | Change |
|---|---|
| `index.html` | drop `data/questions.js` and `js/blockplan.js` script tags, add `js/api.js`; otherwise byte-identical |
| `js/app.js` | `start()` becomes async — ask `activeBlock()`, resume or show the launcher |
| `js/launcher.js` | Begin calls `createBlock(size)` instead of planning locally |
| `js/state.js` | store `blockId`; `save()` additionally enqueues a debounced sync |
| `js/modals.js` | End Block routes through `endBlock()` |

`js/blockplan.js` stays in the repository — the server requires it and the
tests gate it — but no longer ships to the browser.

`state.beginBlock(qs, seconds)` already takes exactly the two values the
server returns, so the API response drops into the existing signature without
restructuring.

## Verification

**241 of 261 existing tests pass untouched.** The 22 shell, 20 item and 8
panel geometry gates never touch the data source — `item-geometry` calls
`S1.item.render()` with its own item objects, and the others measure chrome.
The 191 unit tests are unaffected.

**20 tests need the seam stubbed:** `launcher-flow.test.mjs` (16, drives the
real Begin path) and `pixel.test.mjs` (4, calls `S1.app.begin(40)`). A fake
`window.S1.api` injected with `page.addInitScript()` before `goto` keeps both
suites `file://`-based, with no dev server in the test path.

**One gate re-targets:** `test/unit/questions.test.mjs` currently gates the
apportionment of the shipped file. Once items live in Postgres it must assert
against the seed fixture instead, or it quietly stops meaning anything.

**Four new gates:**

1. `/exam` fetched without a session redirects to `/login` — catches the CDN
   serving static assets ahead of middleware.
2. A block payload contains **no `answer` field** — asserted on the response
   body itself, not on "a strip function was called."
3. `systems` and `competencies` rows equal `data/step1-spec.js` exactly.
4. The unrecognised-block branch surfaces to the user rather than proceeding
   as if graded.

Each new gate is watched red against a deliberate perturbation before it
counts. The recurring defect in this repository's history is correct code
paired with a test a weaker predicate would also satisfy.

## Recorded divergences

To be added to `docs/FINDINGS.md` when implemented, alongside the existing
*Return to Start Screen* entry:

**The block clock is client-side and therefore defeatable.** Closing and
reopening the tab preserves remaining time. `started_at` and `seconds` are
persisted so the server *can* become authoritative later, but v0 does not
enforce it. Irrelevant for personal study; it matters only if a score ever
carries stakes.

**A results screen is less faithful, on purpose.** The real Step 1 shows
nothing at block end — it is pass/fail, reported weeks later. A study tool
needs the feedback the exam withholds. This is the correct trade and an
intentional departure.

## Scope boundaries

The exam UI's rendering, geometry, CSS and item markup are out of scope. This
design adds a delivery layer around it and changes no measured value. Any
change to `css/` or to the item DOM belongs to the 2026-08-18 spec and its
gates.

## Non-goals

Payments. Question authoring. Explanations. Analytics. Server-enforced
timing. Offline-first sync beyond the retry queue described above. Opening
signup.

## Open question deferred to implementation

Whether `/exam` is served through a Next route handler or a rewrite is a
Vercel configuration detail with one hard requirement: middleware must run
before the assets are served. Gate 1 decides it empirically.
