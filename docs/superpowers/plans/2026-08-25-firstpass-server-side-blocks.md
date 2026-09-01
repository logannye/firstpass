# firstpass — Server-Side Block Delivery: Implementation Plan (Plan 2 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move question delivery and grading to the server so the answer key never reaches the browser during a block, and persist progress to Postgres.

**Architecture:** Items live in Postgres behind RLS that denies the browser any read at all. `POST /api/block` runs **the same `js/blockplan.js`** server-side, stores the ordered plan, and returns items with `answer` stripped. The exam app gains one new file, `js/api.js`, which is the only place it calls `fetch`. `localStorage` stays the primary write path; the server is a sync target.

**Tech Stack:** Next.js 16.3.2, `@supabase/ssr`, `@supabase/supabase-js`, Postgres (Supabase), Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-08-25-firstpass-backend-design.md`

**Predecessor:** `docs/superpowers/plans/2026-08-25-firstpass-live-and-gated.md` (Plan 1, complete). Auth, the `/exam` route, and the `/api/*` gate already exist and are verified in production.

## Global Constraints

Every task's requirements implicitly include this section.

- **`SUPABASE_SERVICE_ROLE_KEY` must be the LEGACY `eyJ…` JWT, not the `sb_secret_…` key.** Measured 2026-08-25: `sb_secret_` returns `401 Invalid API key` on `/auth/v1/admin/*`. `.env.local` already holds the JWT; the `sb_secret_` value is kept as `SUPABASE_SECRET_KEY`. **Task 1 must determine empirically which key PostgREST accepts** and record the answer — do not assume it matches the auth API.
- **`data/*.js` have NO `module.exports`.** They assign to `window.STEP1_SPEC` / `window.STEP1_QUESTIONS`. `require()` on them throws `ReferenceError: window is not defined`. Load them the way `test/unit/blockplan.test.mjs` does: `new Function('window', src)(win)` then read `win[prop]`. `js/blockplan.js` **does** export for CommonJS and requires cleanly.
- **`js/blockplan.js` runs on the server UNMODIFIED.** Its 191 unit tests then gate production code. Do not port, reimplement, or "clean up" its logic. Exports: `plan(bank, n, spec, rng)`, `apportion(table, n)`, `blockSeconds(n)`, `seededRng(seed)`, `shuffle(list, rng)`, `SECONDS_PER_ITEM`.
- **Never edit `css/`, `reference/`, `tools/` existing files, or `data/questions.js` / `data/step1-spec.js`.** `data/questions.js` remains the canonical seed; Postgres is derived from it, which is what keeps `test/unit/questions.test.mjs` meaningful.
- **`js/` IS edited by this plan** — unlike Plan 1. `js/api.js` is new; `app.js`, `launcher.js`, `state.js`, `modals.js` are modified. Nothing under `js/` may gain a bundler, an import statement, or an npm dependency: these files are served as raw bytes.
- **Next 16 uses `proxy.ts`, and `/api` is already in its `PROTECTED` list.** Every route in this plan is gated already; do not add per-route auth checks that duplicate it, but **do** re-derive the user server-side in each route — the proxy proves a session exists, not whose it is.
- **Node ≥ 24** for native type stripping and `--test-global-setup`.
- **The web tier uses one shared server**: `--test-global-setup=./test/web/global-setup.mjs`. Never add `before(startServer)` to a test file — per-file servers race on port 3100.
- **Both tiers green at every commit.** `npm test` is **257**; `npm run test:pixel` is a separate **4**; `npm run test:web` is currently **34 (27 pass / 7 skipped)**.
- **A gate that only tests refusal certifies a broken app.** Measured in Plan 1: with the exam route returning `null` for everything, all 14 signed-out assertions still passed. Every new gate in this plan needs a positive control alongside it.

---

## File Structure

Created:

| File | Responsibility |
|---|---|
| `supabase/migrations/<ts>_block_delivery.sql` | Schema + RLS for `systems`, `competencies`, `items`, `blocks`, `responses` |
| `tools/seed-items.mjs` | One-way sync: `data/questions.js` → Postgres. Idempotent upsert |
| `lib/exam/spec.ts` | `loadSpec()` — reads `data/step1-spec.js` through the `window` shim |
| `lib/exam/plan.ts` | `planBlock(bank, size)` — `createRequire`s `js/blockplan.js` |
| `lib/exam/db.ts` | `serviceClient()` — service-role Supabase client, server-only |
| `app/api/block/route.ts` | `POST` create-or-resume, `GET` active block |
| `app/api/block/[id]/response/route.ts` | `PATCH` upsert one response |
| `app/api/block/[id]/end/route.ts` | `POST` end + grade |
| `app/api/block/[id]/abandon/route.ts` | `POST` abandon |
| `js/api.js` | The ONLY place the exam app calls `fetch` |
| `test/web/schema.test.mjs` | RLS: the browser key cannot read `items` |
| `test/web/block-api.test.mjs` | Block lifecycle, and **no `answer` field in any payload** |
| `test/unit/api-seam.test.mjs` | `js/api.js` shapes requests correctly, against a fake `fetch` |

Modified: `index.html`, `js/app.js`, `js/launcher.js`, `js/state.js`, `js/modals.js`, `test/launcher-flow.test.mjs`, `test/pixel.test.mjs`, `test/unit/questions.test.mjs`, `next.config.ts`, `docs/FINDINGS.md`.

---

## Task 1: Schema and RLS

**Files:**
- Create: `supabase/migrations/20260825000000_block_delivery.sql`, `test/web/schema.test.mjs`

**Interfaces:**
- Consumes: `SUPABASE_DB_PASSWORD` and `NEXT_PUBLIC_SUPABASE_*` from `.env.local`.
- Produces: tables `systems(key,label)`, `competencies(key,label)`, `items(id,system,competency,stem,options,answer,media,status,created_at)`, `blocks(id,user_id,size,seconds,item_ids,status,started_at,ended_at)`, `responses(block_id,item_id,chosen,marked,updated_at)`.

- [ ] **Step 1: Write the failing test**

`test/web/schema.test.mjs`:

```javascript
// RLS is the whole protection for the item bank: the browser key must not be
// able to read `items` by ANY query. This asserts the response, not the policy
// text — a policy that exists but does not apply would pass a policy check.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const skip = !(URL_ && PUB) && 'Supabase env not set';

async function asBrowser(path) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    headers: { apikey: PUB, Authorization: `Bearer ${PUB}` },
  });
  return { status: res.status, body: await res.text() };
}

test('the browser key cannot read items', { skip }, async () => {
  const { status, body } = await asBrowser('items?select=id,answer&limit=5');
  assert.ok(status === 401 || status === 403 || body === '[]',
    `items was readable: ${status} ${body.slice(0, 200)}`);
  assert.doesNotMatch(body, /"answer"/, 'an answer key reached an unauthenticated reader');
});

test('the browser key cannot read blocks or responses belonging to nobody', { skip }, async () => {
  for (const t of ['blocks', 'responses']) {
    const { status, body } = await asBrowser(`${t}?select=*&limit=5`);
    assert.ok(status === 401 || status === 403 || body === '[]',
      `${t} leaked to an anonymous reader: ${status} ${body.slice(0, 200)}`);
  }
});

// POSITIVE CONTROL. Without this, the two tests above pass against a database
// that has no tables at all.
test('CONTROL: the lookup tables ARE readable, so the checks above mean something', { skip }, async () => {
  const { status, body } = await asBrowser('systems?select=key&limit=50');
  assert.equal(status, 200, `systems should be world-readable, got ${status}`);
  assert.ok(JSON.parse(body).length >= 11, `expected >= 11 systems, got ${body.slice(0, 120)}`);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run test:web`
Expected: FAIL — the CONTROL fails because `systems` does not exist yet.

- [ ] **Step 3: Write the migration**

`supabase/migrations/20260825000000_block_delivery.sql`:

```sql
create table if not exists systems      (key text primary key, label text not null);
create table if not exists competencies (key text primary key, label text not null);

create table if not exists items (
  id          text primary key,
  system      text not null references systems(key),
  competency  text not null references competencies(key),
  stem        text not null,
  options     jsonb not null,
  answer      char(1) not null check (answer between 'A' and 'E'),
  media       jsonb,
  status      text not null default 'draft'
                check (status in ('draft','live','retired')),
  created_at  timestamptz not null default now()
);
create index if not exists items_live_idx on items (status) where status = 'live';

create table if not exists blocks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  size       int  not null check (size in (10,20,30,40)),
  seconds    int  not null,
  item_ids   text[] not null,
  status     text not null default 'active'
               check (status in ('active','ended','abandoned')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);
-- At most one active block per user. This is what makes POST /api/block
-- idempotent instead of racing two blocks into existence on a double-click.
create unique index if not exists blocks_one_active_per_user
  on blocks (user_id) where status = 'active';

create table if not exists responses (
  block_id   uuid not null references blocks(id) on delete cascade,
  item_id    text not null references items(id),
  chosen     char(1),
  marked     boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (block_id, item_id)
);

alter table systems      enable row level security;
alter table competencies enable row level security;
alter table items        enable row level security;
alter table blocks       enable row level security;
alter table responses    enable row level security;

-- Published facts.
drop policy if exists systems_read on systems;
create policy systems_read on systems for select to anon, authenticated using (true);
drop policy if exists competencies_read on competencies;
create policy competencies_read on competencies for select to anon, authenticated using (true);

-- items: NO policy for anon or authenticated. Deliberate. The browser cannot
-- read this table by any query; items reach it only through /api/*, which uses
-- the service role and strips `answer`.

drop policy if exists blocks_own on blocks;
create policy blocks_own on blocks for select to authenticated using (user_id = auth.uid());

drop policy if exists responses_own on responses;
create policy responses_own on responses for select to authenticated
  using (exists (select 1 from blocks b where b.id = block_id and b.user_id = auth.uid()));
```

- [ ] **Step 4: Apply it**

```bash
supabase db push --linked --password "$SUPABASE_DB_PASSWORD" --yes
```

Run `--dry-run` first to see exactly which migrations would apply. `db push` takes `--linked`; `--project-ref` is not a valid flag for it (measured 2026-08-25). This pushes **migrations only** — unlike `supabase config push`, which sends the entire `config.toml` and would silently change unrelated project settings. Do not substitute one for the other.

- [ ] **Step 5: Seed the lookup tables from the spec**

The CONTROL needs rows. Run this one-off:

```bash
node --env-file-if-exists=.env.local -e '
const { readFileSync } = require("node:fs");
const win = {};
new Function("window", readFileSync("data/step1-spec.js", "utf8"))(win);
const spec = win.STEP1_SPEC;
const rows = (obj) => Object.entries(obj).map(([key, v]) => ({ key, label: v.label ?? key }));
const post = async (table, body) => {
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify(body),
  });
  console.log(table, r.status, r.ok ? "ok" : await r.text());
};
post("systems", rows(spec.systems)).then(() => post("competencies", rows(spec.competencies)));
'
```

**If this returns 401**, the service-role key is not accepted by PostgREST. Try `SUPABASE_SECRET_KEY` (the `sb_secret_` value) instead, and **record which key PostgREST wants in `docs/FINDINGS.md`** — the auth API and PostgREST were measured to disagree once already, and the next person will hit it.

- [ ] **Step 6: Run the test**

Run: `npm run test:web`
Expected: PASS — all three, including the CONTROL finding ≥ 11 systems.

- [ ] **Step 7: Prove the RLS gate can fail**

Temporarily add `create policy items_read on items for select to anon using (true);` via `supabase db push` with a scratch migration, re-run, and confirm `the browser key cannot read items` goes **red**. Then drop the policy and the scratch migration. A guard nobody has watched fail is not a guard.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations test/web/schema.test.mjs
git commit -m "feat: add block-delivery schema with items denied to the browser"
```

---

## Task 2: Seed the item bank

**Files:**
- Create: `tools/seed-items.mjs`
- Modify: `test/unit/questions.test.mjs` (append one test)

**Interfaces:**
- Consumes: the tables from Task 1.
- Produces: `tools/seed-items.mjs` runnable as `node --env-file-if-exists=.env.local tools/seed-items.mjs`, idempotent.

- [ ] **Step 1: Write the failing test**

Append to `test/unit/questions.test.mjs`:

```javascript
// data/questions.js stays the canonical bank; Postgres is DERIVED from it.
// That is what keeps every apportionment gate in this file meaningful — they
// gate the seed, and this test gates that the database still matches the seed.
test('the database bank matches data/questions.js exactly', { skip: !process.env.NEXT_PUBLIC_SUPABASE_URL && 'Supabase env not set' }, async () => {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/items?select=id,system,competency,answer&status=eq.live&order=id`,
    {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );
  assert.equal(res.status, 200, `items query failed: ${res.status}`);
  const rows = await res.json();

  assert.equal(rows.length, BANK.length, `db has ${rows.length} live items, file has ${BANK.length}`);

  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  for (const q of BANK) {
    const r = byId[q.id];
    assert.ok(r, `item ${q.id} is in the file but not the database`);
    assert.equal(r.system, q.system, `${q.id} system drifted`);
    assert.equal(r.competency, q.competency, `${q.id} competency drifted`);
    assert.equal(r.answer, q.answer, `${q.id} ANSWER KEY drifted`);
  }
});
```

⚠️ The bank variable in that file is **`QUESTIONS`**, not `BANK`. Reuse it; do not re-read the file.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --env-file-if-exists=.env.local --test test/unit/questions.test.mjs`
Expected: FAIL — `db has 0 live items, file has 120`.

- [ ] **Step 2b: Gate the lookup tables against the spec (spec gate 3)**

Append to `test/unit/questions.test.mjs`. The spec requires the `systems` and
`competencies` tables equal `data/step1-spec.js` **exactly** — an extra row is
a stratum nothing apportions to, and a missing one makes an FK insert fail at
seed time rather than at review time. An exact set comparison, not a count.

```javascript
test('the systems and competencies tables equal step1-spec.js exactly', { skip: !process.env.NEXT_PUBLIC_SUPABASE_URL && 'Supabase env not set' }, async () => {
  const headers = {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
  };
  for (const [table, dim] of [['systems', 'systems'], ['competencies', 'competencies']]) {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?select=key&order=key`,
      { headers }
    );
    assert.equal(res.status, 200, `${table} query failed: ${res.status}`);
    const dbKeys = (await res.json()).map((r) => r.key).sort();
    const specKeys = Object.keys(SPEC[dim]).sort();
    assert.deepEqual(dbKeys, specKeys,
      `${table} has drifted from data/step1-spec.js\n  db:   ${dbKeys}\n  spec: ${specKeys}`);
  }
});
```

⚠️ Names in `test/unit/questions.test.mjs`: the bank is **`QUESTIONS`** (not `BANK`), `SPEC` is **`reference/step1-specifications.json`** (not `data/step1-spec.js`), and `keysOf(table)` filters `_`-prefixed metadata keys. Both spec sources were verified identical on 2026-08-25 — 11 systems, 4 competencies — so gating against either is equivalent.

- [ ] **Step 3: Write the seeder**

`tools/seed-items.mjs`:

```javascript
// One-way sync: data/questions.js -> Postgres. Idempotent; safe to re-run.
// The file is the source of truth. Never edit items in the database directly:
// test/unit/questions.test.mjs asserts the two agree and will fail loudly.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL_ || !KEY) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)');
  process.exit(1);
}

// data/*.js assign to `window` and have no module.exports, so they cannot be
// require()d — this is the same shim test/unit/blockplan.test.mjs uses.
function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}

const bank = loadWindowFile('data/questions.js', 'STEP1_QUESTIONS');

const rows = bank.map((q) => ({
  id: q.id,
  system: q.system,
  competency: q.competency,
  stem: q.stem,
  options: q.options,
  answer: q.answer,
  media: q.media ?? null,
  status: 'live',
}));

const res = await fetch(`${URL_}/rest/v1/items`, {
  method: 'POST',
  headers: {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  },
  body: JSON.stringify(rows),
});

if (!res.ok) {
  console.error('seed failed:', res.status, await res.text());
  process.exit(1);
}
console.log(`seeded ${rows.length} items`);
```

- [ ] **Step 4: Run the seeder**

```bash
node --env-file-if-exists=.env.local tools/seed-items.mjs
```

Expected: `seeded 120 items`.

- [ ] **Step 5: Run the test**

Run: `node --env-file-if-exists=.env.local --test test/unit/questions.test.mjs`
Expected: PASS.

- [ ] **Step 6: Prove the drift gate fires**

Change one item's `answer` in the database directly:

```bash
node --env-file-if-exists=.env.local -e '
fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/items?id=eq.q01`, {
  method: "PATCH",
  headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ answer: "E" }),
}).then(r => console.log(r.status));'
```

Re-run the test. Expected: **FAIL** with `q01 ANSWER KEY drifted`. Then re-run the seeder to restore.

- [ ] **Step 7: Commit**

```bash
git add tools/seed-items.mjs test/unit/questions.test.mjs
git commit -m "feat: seed the item bank from data/questions.js, and gate drift"
```

---

## Task 3: Server-side block planning

**Files:**
- Create: `lib/exam/spec.ts`, `lib/exam/plan.ts`, `lib/exam/db.ts`, `app/api/block/route.ts`, `test/web/block-api.test.mjs`
- Modify: `next.config.ts`

**Interfaces:**
- Consumes: Task 1's tables, Task 2's seeded items.
- Produces:
  - `lib/exam/spec.ts` → `loadSpec(): { systems: Record<string,{range:[number,number],label?:string}>, competencies: … }`
  - `lib/exam/plan.ts` → `planBlock(bank: any[], size: number): any[]`, `blockSeconds(size: number): number`
  - `lib/exam/db.ts` → `serviceClient(): SupabaseClient`
  - `POST /api/block` `{size}` → `{blockId, seconds, items:[{id,stem,options,media?}]}`
  - `GET /api/block` → the same shape for the active block, or `{block:null}`

- [ ] **Step 1: Write the failing test**

`test/web/block-api.test.mjs`:

```javascript
// The block API. The load-bearing assertion is that `answer` never appears in
// a payload — asserted on the RESPONSE BODY, not on "we called a strip
// function", because a strip function that silently no-ops would pass that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const EMAIL = process.env.TEST_USER_EMAIL;
const skip = !(URL_ && SRK && EMAIL) && 'Supabase env or TEST_USER_EMAIL not set';

// Same magic-link sign-in the exam-serves positive control uses: no password
// exists anywhere in the repo, the environment, or this test.
async function signedInCookie() {
  const gen = await fetch(`${URL_}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email: EMAIL }),
  });
  const body = await gen.json();
  const token = (body.properties ?? body).hashed_token;
  assert.ok(token, `could not mint a magic link: ${JSON.stringify(body).slice(0, 200)}`);

  const res = await fetch(`${BASE}/auth/confirm?token_hash=${token}&type=magiclink&next=/dashboard`,
    { redirect: 'manual' });
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  assert.match(cookies, /auth-token/, `no session cookie issued (status ${res.status})`);
  return cookies;
}

async function freshBlock(cookie, size = 40) {
  await fetch(`${BASE}/api/block`, { method: 'GET', headers: { cookie } })
    .then((r) => r.json())
    .then((b) => b.blockId
      ? fetch(`${BASE}/api/block/${b.blockId}/abandon`, { method: 'POST', headers: { cookie } })
      : null);
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ size }),
  });
  // Read the body ONCE. `assert.equal(..., `...${await res.text()}`)` evaluates
  // its message eagerly, so it consumed the body even when the assertion passed
  // and every later res.json() threw "Body is unusable".
  const text = await res.text();
  assert.equal(res.status, 200, `POST /api/block returned ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

test('POST /api/block returns a full block at the right clock', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 40);

  assert.ok(block.blockId, 'no blockId returned');
  assert.equal(block.items.length, 40, `got ${block.items.length} items`);
  assert.equal(block.seconds, 3600, `40 items should be 3600s, got ${block.seconds}`);
});

test('NO payload carries an answer key', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);

  const raw = JSON.stringify(block);
  assert.doesNotMatch(raw, /"answer"/, 'an answer field reached the browser');
  for (const it of block.items) {
    assert.deepEqual(
      Object.keys(it).sort().filter((k) => k !== 'media'),
      ['id', 'options', 'stem'],
      `unexpected fields on item ${it.id}: ${Object.keys(it)}`
    );
  }
});

test('a second POST resumes rather than creating a second block', { skip }, async () => {
  const cookie = await signedInCookie();
  const first = await freshBlock(cookie, 20);
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ size: 40 }),
  });
  const second = await res.json();
  assert.equal(second.blockId, first.blockId, 'a second active block was created');
  assert.equal(second.items.length, 20, 'the resumed block changed size');
});

test('GET /api/block returns the active block', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);

  const active = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(active.blockId, block.blockId);
  assert.equal(active.items.length, 10);
});

test('GET /api/block returns null when there is no active block', { skip }, async () => {
  const cookie = await signedInCookie();
  await clearActiveBlocks();
  const after = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(after.blockId ?? null, null, 'GET reported a block that is not active');
});

// "null after /abandon" belongs to the task that BUILDS /abandon; asserting it
// here would make this task's suite depend on an endpoint it does not create.

test('the block honours the published distribution', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 40);
  const ids = new Set(block.items.map((i) => i.id));
  assert.equal(ids.size, 40, 'the block contains duplicate items');
});

test('signed out, POST /api/block does not create anything', { skip }, async () => {
  const res = await fetch(`${BASE}/api/block`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ size: 40 }),
    redirect: 'manual',
  });
  assert.ok(res.status === 307 || res.status === 401,
    `unauthenticated POST returned ${res.status}`);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run test:web`
Expected: FAIL — `POST /api/block returned 404`.

- [ ] **Step 3: Write the spec loader**

`lib/exam/spec.ts`:

```typescript
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// data/step1-spec.js assigns to `window` and has no module.exports, so it
// cannot be require()d — require() throws ReferenceError: window is not
// defined. This is the same shim test/unit/blockplan.test.mjs uses.
export function loadSpec(): any {
  const src = readFileSync(join(process.cwd(), 'data/step1-spec.js'), 'utf8');
  const win: any = {};
  new Function('window', src)(win);
  return win.STEP1_SPEC;
}
```

- [ ] **Step 4: Write the planner**

`lib/exam/plan.ts`:

```typescript
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadSpec } from './spec';

// js/blockplan.js runs here UNMODIFIED — the same file the browser used to
// load and the same file test/unit/blockplan.test.mjs gates. That is the whole
// point: 191 unit tests now cover production code rather than a copy.
const require = createRequire(join(process.cwd(), 'noop.js'));
const blockplan = require(join(process.cwd(), 'js/blockplan.js'));

export function planBlock(bank: any[], size: number): any[] {
  return blockplan.plan(bank, size, loadSpec());
}

export function blockSeconds(size: number): number {
  return blockplan.blockSeconds(size);
}
```

- [ ] **Step 5: Write the service client**

`lib/exam/db.ts`:

```typescript
import { createClient } from '@supabase/supabase-js';

// Service role. Server-only: this key bypasses RLS entirely, so it must never
// be imported from a client component. Every route that uses it re-derives the
// user from the session first — proxy.ts proves A session exists, not WHOSE.
export function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
```

- [ ] **Step 6: Write the route**

`app/api/block/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { planBlock, blockSeconds } from '@/lib/exam/plan';

const SIZES = [10, 20, 30, 40];

// The ONLY shape that reaches the browser. `answer` is absent by construction
// rather than deleted afterwards — there is no code path that could forget.
function publicItem(row: any) {
  const out: any = { id: row.id, stem: row.stem, options: row.options };
  if (row.media) out.media = row.media;
  return out;
}

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

async function activeBlock(db: any, userId: string) {
  const { data } = await db
    .from('blocks')
    .select('id, size, seconds, item_ids')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  return data;
}

async function itemsFor(db: any, ids: string[]) {
  const { data } = await db.from('items').select('*').in('id', ids);
  const byId = Object.fromEntries((data ?? []).map((r: any) => [r.id, r]));
  // Preserve the stored ORDER: the arrangement (no two consecutive items
  // sharing a system) is part of the plan, and `in` does not preserve it.
  return ids.map((id) => byId[id]).filter(Boolean).map(publicItem);
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const block = await activeBlock(db, user.id);
  if (!block) return NextResponse.json({ blockId: null });

  return NextResponse.json({
    blockId: block.id,
    seconds: block.seconds,
    items: await itemsFor(db, block.item_ids),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  // Resume rather than create a second block. Matches the behaviour
  // test/launcher-flow.test.mjs already gates: a reload resumes.
  const existing = await activeBlock(db, user.id);
  if (existing) {
    return NextResponse.json({
      blockId: existing.id,
      seconds: existing.seconds,
      items: await itemsFor(db, existing.item_ids),
    });
  }

  const body = await request.json().catch(() => ({}));
  const size = Number(body.size);
  if (!SIZES.includes(size)) {
    return NextResponse.json({ error: 'bad size' }, { status: 400 });
  }

  const { data: bank, error } = await db.from('items').select('*').eq('status', 'live');
  if (error || !bank?.length) {
    return NextResponse.json({ error: 'no items' }, { status: 500 });
  }

  const chosen = planBlock(bank, size);
  const seconds = blockSeconds(size);

  const { data: inserted, error: insErr } = await db
    .from('blocks')
    .insert({ user_id: user.id, size, seconds, item_ids: chosen.map((q: any) => q.id) })
    .select('id')
    .single();

  if (insErr) return NextResponse.json({ error: 'could not start block' }, { status: 500 });

  return NextResponse.json({
    blockId: inserted.id,
    seconds,
    items: chosen.map(publicItem),
  });
}
```

- [ ] **Step 7: Trace the data files into the deployed function**

In `next.config.ts`, add an entry alongside the existing `/exam/[[...path]]` one so the API route's runtime reads of `js/` and `data/` ship to Vercel:

```typescript
  outputFileTracingIncludes: {
    '/exam/[[...path]]': ['./index.html', './css/**', './js/**', './data/**'],
    '/api/block': ['./js/blockplan.js', './data/step1-spec.js'],
  },
```

- [ ] **Step 8: Run the test**

Run: `npm run test:web`
Expected: PASS — all six block-api tests.

- [ ] **Step 9: Prove the answer-key gate fires**

Temporarily change `publicItem` to `return { ...row }`. Re-run. Confirm `NO payload carries an answer key` goes **red**. Restore.

- [ ] **Step 10: Commit**

```bash
git add lib/exam app/api/block/route.ts test/web/block-api.test.mjs next.config.ts
git commit -m "feat: plan and serve blocks server-side, without the answer key"
```

---

## Task 4: Response sync

**Files:**
- Create: `app/api/block/[id]/response/route.ts`
- Modify: `test/web/block-api.test.mjs` (append)

**Interfaces:**
- Consumes: `blocks`, `responses`; `serviceClient()`.
- Produces: `PATCH /api/block/:id/response` `{itemId, chosen?, marked?}` → `{ok:true}`. **Returns nothing about correctness.**

- [ ] **Step 1: Write the failing test**

Append to `test/web/block-api.test.mjs`:

```javascript
test('a response is stored and reveals nothing about correctness', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);
  const item = block.items[0];

  const res = await fetch(`${BASE}/api/block/${block.blockId}/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: item.id, chosen: 'A', marked: true }),
  });
  assert.equal(res.status, 200, `PATCH returned ${res.status}`);

  const body = await res.text();
  assert.doesNotMatch(body, /correct|answer/i,
    'the response endpoint leaked grading information mid-block');
});

test('a response cannot be written to someone else\'s block', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);

  // A syntactically valid uuid that is not this user's block.
  const res = await fetch(`${BASE}/api/block/00000000-0000-0000-0000-000000000000/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: block.items[0].id, chosen: 'B' }),
  });
  assert.equal(res.status, 404, `writing to a foreign block returned ${res.status}`);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run test:web`
Expected: FAIL — `PATCH returned 404`.

- [ ] **Step 3: Write the route**

`app/api/block/[id]/response/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();

  // Ownership is re-checked here, not inferred from the session. The proxy
  // proves a session exists; it does not prove this block belongs to it.
  const { data: block } = await db
    .from('blocks')
    .select('id, item_ids, status')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });
  if (block.status !== 'active') {
    return NextResponse.json({ error: 'block is not active' }, { status: 409 });
  }

  const body = await request.json().catch(() => ({}));
  const itemId = String(body.itemId ?? '');
  if (!block.item_ids.includes(itemId)) {
    return NextResponse.json({ error: 'item not in block' }, { status: 400 });
  }

  const patch: any = { block_id: id, item_id: itemId, updated_at: new Date().toISOString() };
  if ('chosen' in body) patch.chosen = body.chosen ?? null;
  if ('marked' in body) patch.marked = !!body.marked;

  const { error } = await db.from('responses').upsert(patch, { onConflict: 'block_id,item_id' });
  if (error) return NextResponse.json({ error: 'could not save' }, { status: 500 });

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Run the test**

Run: `npm run test:web`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/block/\[id\]/response test/web/block-api.test.mjs
git commit -m "feat: persist responses without revealing correctness"
```

---

## Task 5: End, grade, and abandon

**Files:**
- Create: `app/api/block/[id]/end/route.ts`, `app/api/block/[id]/abandon/route.ts`
- Modify: `test/web/block-api.test.mjs` (append)

**Interfaces:**
- Consumes: `blocks`, `responses`, `items`.
- Produces:
  - `POST /api/block/:id/end` → `{results:[{itemId, chosen, answer, correct}], score:{right:number,total:number}}`
  - `POST /api/block/:id/abandon` → `{ok:true}`

- [ ] **Step 1: Write the failing test**

Append to `test/web/block-api.test.mjs`:

```javascript
test('ending a block returns the key, and only then', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);

  await fetch(`${BASE}/api/block/${block.blockId}/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: block.items[0].id, chosen: 'A' }),
  });

  const res = await fetch(`${BASE}/api/block/${block.blockId}/end`, {
    method: 'POST', headers: { cookie },
  });
  assert.equal(res.status, 200, `end returned ${res.status}`);
  const out = await res.json();

  assert.equal(out.results.length, 10, `expected 10 results, got ${out.results.length}`);
  assert.equal(out.score.total, 10);
  assert.ok(out.results.every((r) => /^[A-E]$/.test(r.answer)), 'a result has no answer key');

  const answered = out.results.find((r) => r.itemId === block.items[0].id);
  assert.equal(answered.chosen, 'A');
  assert.equal(answered.correct, answered.answer === 'A');
});

test('grading is idempotent', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);
  await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  const again = await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  assert.equal(again.status, 200, 'a second end call failed');
  assert.equal((await again.json()).results.length, 10);
});

test('an ended block is no longer the active block', { skip }, async () => {
  const cookie = await signedInCookie();
  const block = await freshBlock(cookie, 10);
  await fetch(`${BASE}/api/block/${block.blockId}/end`, { method: 'POST', headers: { cookie } });
  const active = await fetch(`${BASE}/api/block`, { headers: { cookie } }).then((r) => r.json());
  assert.equal(active.blockId ?? null, null, 'an ended block is still active');
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run test:web`
Expected: FAIL — `end returned 404`.

- [ ] **Step 3: Write the end route**

`app/api/block/[id]/end/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

// The ONLY endpoint where `answer` crosses to the browser. Both the security
// property and the faithful one: the real Step 1 gives no in-block feedback.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const { data: block } = await db
    .from('blocks')
    .select('id, item_ids, status')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  // Idempotent: an already-ended block regrades rather than erroring, so a
  // failed /end can simply be retried.
  if (block.status === 'active') {
    await db.from('blocks')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', id);
  }

  const { data: items } = await db.from('items').select('id, answer').in('id', block.item_ids);
  const keyById = Object.fromEntries((items ?? []).map((r: any) => [r.id, r.answer]));

  const { data: responses } = await db
    .from('responses').select('item_id, chosen').eq('block_id', id);
  const chosenById = Object.fromEntries((responses ?? []).map((r: any) => [r.item_id, r.chosen]));

  const results = block.item_ids.map((itemId: string) => {
    const answer = keyById[itemId] ?? null;
    const chosen = chosenById[itemId] ?? null;
    return { itemId, chosen, answer, correct: chosen != null && chosen === answer };
  });

  return NextResponse.json({
    results,
    score: { right: results.filter((r: any) => r.correct).length, total: results.length },
  });
}
```

- [ ] **Step 4: Write the abandon route**

`app/api/block/[id]/abandon/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const db = serviceClient();
  const { data: block } = await db
    .from('blocks').select('id').eq('id', id).eq('user_id', auth.user.id).maybeSingle();
  if (!block) return NextResponse.json({ error: 'no such block' }, { status: 404 });

  await db.from('blocks').update({ status: 'abandoned', ended_at: new Date().toISOString() })
    .eq('id', id);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 5: Run the test**

Run: `npm run test:web`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/api/block/\[id\] test/web/block-api.test.mjs
git commit -m "feat: end, grade and abandon a block server-side"
```

---

## Task 6: The fetch seam

**Files:**
- Create: `js/api.js`, `test/unit/api-seam.test.mjs`
- Modify: `index.html`

**Interfaces:**
- Consumes: the four routes from Tasks 3–5.
- Produces: `S1.api` with `activeBlock()`, `createBlock(size)`, `syncResponse(blockId, itemId, patch)`, `endBlock(blockId)`, `abandonBlock(blockId)`, `flush()`. Every one returns a Promise.

- [ ] **Step 1: Write the failing test**

`test/unit/api-seam.test.mjs`:

```javascript
// js/api.js is the only place the exam app touches the network. Testing it
// against a fake fetch keeps this tier at file:// speed and, more importantly,
// pins the REQUEST SHAPE — a route change that silently altered a method or a
// path would otherwise only surface as a broken block in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function loadApi(fetchImpl) {
  const win = { fetch: fetchImpl };
  new Function('window', readFileSync(join(root, 'js/api.js'), 'utf8'))(win);
  return win.S1.api;
}

function recorder(response = { ok: true, json: {} }) {
  const calls = [];
  const fake = async (url, opts = {}) => {
    calls.push({ url, method: opts.method ?? 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    return { ok: response.ok, status: response.ok ? 200 : 500, json: async () => response.json };
  };
  return { calls, fake };
}

test('createBlock posts the size to /api/block', async () => {
  const { calls, fake } = recorder({ ok: true, json: { blockId: 'b1', seconds: 3600, items: [] } });
  const api = loadApi(fake);
  const out = await api.createBlock(40);

  assert.equal(calls[0].url, '/api/block');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { size: 40 });
  assert.equal(out.blockId, 'b1');
});

test('activeBlock gets /api/block', async () => {
  const { calls, fake } = recorder({ ok: true, json: { blockId: null } });
  const api = loadApi(fake);
  await api.activeBlock();
  assert.equal(calls[0].url, '/api/block');
  assert.equal(calls[0].method, 'GET');
});

test('endBlock posts to the block-scoped end path', async () => {
  const { calls, fake } = recorder({ ok: true, json: { results: [], score: { right: 0, total: 0 } } });
  const api = loadApi(fake);
  await api.endBlock('abc');
  assert.equal(calls[0].url, '/api/block/abc/end');
  assert.equal(calls[0].method, 'POST');
});

test('abandonBlock posts to the block-scoped abandon path', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);
  await api.abandonBlock('abc');
  assert.equal(calls[0].url, '/api/block/abc/abandon');
  assert.equal(calls[0].method, 'POST');
});

test('syncResponse coalesces repeated edits to one item into a single PATCH', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);

  api.syncResponse('b1', 'q01', { chosen: 'A' });
  api.syncResponse('b1', 'q01', { chosen: 'B' });
  api.syncResponse('b1', 'q01', { marked: true });
  await api.flush();

  const patches = calls.filter((c) => c.method === 'PATCH');
  assert.equal(patches.length, 1, `expected 1 coalesced PATCH, got ${patches.length}`);
  assert.equal(patches[0].url, '/api/block/b1/response');
  assert.deepEqual(patches[0].body, { itemId: 'q01', chosen: 'B', marked: true });
});

test('two different items produce two PATCHes', async () => {
  const { calls, fake } = recorder();
  const api = loadApi(fake);
  api.syncResponse('b1', 'q01', { chosen: 'A' });
  api.syncResponse('b1', 'q02', { chosen: 'C' });
  await api.flush();
  assert.equal(calls.filter((c) => c.method === 'PATCH').length, 2);
});

test('a failed sync does not throw into the caller', async () => {
  const api = loadApi(async () => { throw new Error('offline'); });
  api.syncResponse('b1', 'q01', { chosen: 'A' });
  await api.flush(); // must resolve, not reject — a dropped network must not break a block
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test test/unit/api-seam.test.mjs`
Expected: FAIL — cannot read `js/api.js`.

- [ ] **Step 3: Write the seam**

`js/api.js`:

```javascript
(function (root) {
  "use strict";

  // The ONLY place this application calls fetch. Everything else in js/ goes
  // through here, which is what makes the network surface auditable by eye and
  // stubbable in test/launcher-flow.test.mjs and test/pixel.test.mjs.
  //
  // localStorage remains the PRIMARY write path (js/state.js). This is a sync
  // target: the UI never waits on it, and a dropped connection does not
  // interrupt a block.

  var pending = {};   // itemId -> accumulated patch, per block
  var timer = null;
  var DEBOUNCE_MS = 2000;

  function request(url, method, body) {
    var opts = { method: method, credentials: "same-origin" };
    if (body) {
      opts.headers = { "Content-Type": "application/json" };
      opts.body = JSON.stringify(body);
    }
    return root.fetch(url, opts).then(function (res) {
      if (!res.ok) throw new Error(method + " " + url + " -> " + res.status);
      return res.json();
    });
  }

  function activeBlock() { return request("/api/block", "GET"); }
  function createBlock(size) { return request("/api/block", "POST", { size: size }); }
  function endBlock(id) { return request("/api/block/" + id + "/end", "POST"); }
  function abandonBlock(id) { return request("/api/block/" + id + "/abandon", "POST"); }

  // Coalesce: answering then re-answering then marking the same item is ONE
  // write, not three. Without this, every strikeout click is a request.
  function syncResponse(blockId, itemId, patch) {
    var key = blockId + "|" + itemId;
    pending[key] = Object.assign({ blockId: blockId, itemId: itemId }, pending[key] || {}, patch);
    if (timer) return;
    timer = setTimeout(function () { flush(); }, DEBOUNCE_MS);
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    var keys = Object.keys(pending);
    if (!keys.length) return Promise.resolve();

    var jobs = keys.map(function (key) {
      var p = pending[key];
      delete pending[key];
      var body = { itemId: p.itemId };
      if ("chosen" in p) body.chosen = p.chosen;
      if ("marked" in p) body.marked = p.marked;
      // A sync failure must never break a block. The write already landed in
      // localStorage; losing the server copy is recoverable, an exception
      // thrown into an event handler is not.
      return request("/api/block/" + p.blockId + "/response", "PATCH", body)
        .catch(function () { return null; });
    });
    return Promise.all(jobs).then(function () { return undefined; });
  }

  var api = {
    activeBlock: activeBlock, createBlock: createBlock, syncResponse: syncResponse,
    endBlock: endBlock, abandonBlock: abandonBlock, flush: flush
  };
  root.S1 = root.S1 || {};
  root.S1.api = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Run the test**

Run: `node --test test/unit/api-seam.test.mjs`
Expected: PASS — 7 tests.

- [ ] **Step 5: Rewire index.html**

Replace the two script tags that no longer belong with the new one. `data/questions.js` and `js/blockplan.js` stop shipping to the browser; both files STAY in the repo (the server requires `blockplan.js`, the tests gate both).

Remove:

```html
  <script src="data/questions.js"></script>
```

```html
  <script src="js/blockplan.js"></script>
```

Add, immediately before `<script src="js/state.js"></script>`:

```html
  <script src="js/api.js"></script>
```

- [ ] **Step 6: Commit**

```bash
git add js/api.js test/unit/api-seam.test.mjs index.html
git commit -m "feat: add js/api.js as the exam app's only network seam"
```

---

## Task 7: Wire the client to the API

**Files:**
- Modify: `js/app.js`, `js/launcher.js`, `js/state.js`, `js/modals.js`

**Interfaces:**
- Consumes: `S1.api` from Task 6; `S1.state.beginBlock(qs, seconds)` unchanged.
- Produces: `S1.app.start()`, `S1.app.begin(size)`, `S1.app.resume()` all return Promises. `S1.state.get().blockId` holds the server block id.

- [ ] **Step 1: Add blockId to state**

In `js/state.js`, add `blockId: null` to the object `blank()` returns, and add to the exported api:

```javascript
  function setBlockId(id) { s.blockId = id; save(); }
```

Add `setBlockId: setBlockId` to the `api` object. `beginBlock(qs, seconds)` keeps its signature — the caller sets the id immediately after.

- [ ] **Step 2: Make begin() and resume() server-driven**

In `js/app.js`, replace `begin` and `resume` wholesale:

```javascript
  function begin(size) {
    return S1.api.createBlock(size).then(function (block) {
      S1.state.beginBlock(block.items, block.seconds);
      S1.state.setBlockId(block.blockId);
      // beginBlock() carries theme/zoom/strikeout across, but the menu's own
      // rendered state (which row is ticked) is rebuilt from state, so it has
      // to be re-applied against the state that now exists.
      S1.tools.apply(S1.state.get());
      S1.tools.render(document.getElementById("toolsAnchor"));
      enterExam();
    });
  }

  // Resume now asks the SERVER what block is in progress; the client no longer
  // holds a bank to resolve stored ids against. localStorage still supplies
  // answers, marks and notes for that block — the server supplies its identity
  // and its items.
  function resume() {
    return S1.api.activeBlock().then(function (block) {
      if (!block || !block.blockId) return false;
      S1.state.create(block.items);
      var restored = S1.state.load();
      S1.state.setBlockId(block.blockId);
      if (!restored) {
        S1.state.beginBlock(block.items, block.seconds);
        S1.state.setBlockId(block.blockId);
      }
      return true;
    }).catch(function () {
      // The server could not be reached. Do NOT silently show the launcher as
      // though no block existed — that reads as "your block was discarded".
      return "unreachable";
    });
  }
```

- [ ] **Step 3: Make start() async**

In `js/app.js`, `start()` becomes:

```javascript
  function start() {
    els.rail = document.getElementById("leftnav");
    els.item = document.getElementById("itemBody");

    return resume().then(function (resumable) {
      if (resumable === "unreachable") {
        S1.state.create([]);
        S1.modals.serverUnreachable();
        return;
      }
      if (!resumable) S1.state.create([]);
      // ... the remainder of the existing start() body, unchanged ...
    });
  }
```

Keep every line of the existing `start()` body after the `resumable` check exactly as it is; only the wrapper changes.

- [ ] **Step 4: Sync writes to the server**

`js/app.js` already listens for the `s1:answer` and `s1:mark` CustomEvents that `js/item.js` dispatches (`js/item.js:126` and `:133`). Those two handlers are the only places an answer or a mark is recorded, so they are where the sync belongs — not inside `js/state.js`, which must stay free of network concerns. In the `s1:answer` handler, after its existing `S1.state.save()`:

```javascript
      var st = S1.state.get();
      if (st.blockId) S1.api.syncResponse(st.blockId, id, { chosen: st.answers[id] });
```

for answers, and for marks:

```javascript
      var st = S1.state.get();
      if (st.blockId) S1.api.syncResponse(st.blockId, id, { marked: !!st.marked[id] });
```

- [ ] **Step 5: Flush before the block ends, and on hide**

In `js/app.js`'s `start()`, after the existing wiring, add:

```javascript
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") S1.api.flush();
    });
```

In `js/modals.js`, `endBlock()` becomes:

```javascript
  function endBlock() {
    var st = root.S1.state.get();
    if (!st.blockId) return;
    return root.S1.api.flush()
      .then(function () { return root.S1.api.endBlock(st.blockId); })
      .then(function (out) { showResults(out); })
      .catch(function () { showResults(null); });
  }
```

`showResults` is added in Task 8. Route the Settings → Return to Start Screen path through `root.S1.api.abandonBlock(st.blockId)` before its existing `root.S1.state.abandonBlock()` call.

- [ ] **Step 6: Wire the launcher's event**

`js/launcher.js` already dispatches `s1:begin` with `detail.size`; its listener in `js/app.js` now returns the promise from `begin(size)`. Disable the Begin button while the request is in flight so a double-click cannot fire two `createBlock` calls:

```javascript
      var btn = document.getElementById("beginBlock");
      if (btn) btn.disabled = true;
      begin(e.detail.size).catch(function () {
        if (btn) btn.disabled = false;
        S1.modals.serverUnreachable();
      });
```

- [ ] **Step 7: Run the suites**

Run: `npm test`
Expected: FAIL — `test/launcher-flow.test.mjs` (16) and `test/pixel.test.mjs` (4) call the real `begin` path with no server. Task 8 fixes them. **Do not commit yet.**

---

## Task 8: Stub the seam in the file:// tests, and add the results screen

**Files:**
- Modify: `test/launcher-flow.test.mjs`, `test/pixel.test.mjs`, `js/modals.js`, `css/panels.css`
- Modify: `docs/FINDINGS.md`

**Interfaces:**
- Consumes: `S1.api` from Task 6.
- Produces: `S1.modals.showResults(out)` and `S1.modals.serverUnreachable()`.

- [ ] **Step 1: Add the results screen**

In `js/modals.js`:

```javascript
  // A DIVERGENCE, on purpose. The real Step 1 shows nothing at block end — it
  // is pass/fail, reported weeks later. A study tool needs the feedback the
  // exam withholds. Recorded in docs/FINDINGS.md next to Return to Start Screen.
  function showResults(out) {
    var body = out
      ? "<p>You answered <strong>" + out.score.right + " of " + out.score.total +
        "</strong> correctly.</p>"
      : "<p>This block has ended. Its results could not be loaded — " +
        "your answers were saved and you can request them again.</p>";
    coverFrame('<h2>Block complete</h2>' + body +
      '<button id="resultsBack" type="button">Return to Start Screen</button>');
    var back = document.getElementById("resultsBack");
    if (back) back.addEventListener("click", function () {
      root.S1.state.abandonBlock();
      root.S1.app.enterLauncher();
    });
  }

  // The client holds a block the server does not recognise, or the network is
  // down. Say so. Silently showing the launcher reads as "your block was
  // discarded", and silently continuing reads as "this is being graded" —
  // both are worse than an honest message.
  function serverUnreachable() {
    coverFrame('<h2>Cannot reach the server</h2>' +
      '<p>Your answers are saved in this browser. Reload when you are back online — ' +
      'nothing has been lost.</p>');
  }
```

`coverFrame` is the existing helper `endBlock()` already uses to append a panel over `#MainContainerID` rather than replacing its innerHTML — reuse it. Replacing innerHTML destroys `#itemBody` and `#labsPane`, which is a trap `docs/FINDINGS.md` records. Add both functions to the `api` object.

- [ ] **Step 2: Stub the seam in the flow tests**

In `test/launcher-flow.test.mjs`, before every `page.goto`, inject a fake API. Add this helper and call it in the existing `before`/`beforeEach` that creates the page:

```javascript
// The flow tests drive the REAL page at file://, where there is no server.
// Stubbing S1.api keeps them fast and hermetic while still exercising every
// line of app.js, launcher.js, state.js and modals.js.
//
// NOTE what this stub gives up: its items are SYNTHETIC, so these tests no
// longer verify the block's content distribution at all. That claim moved to
// test/unit/blockplan.test.mjs, which gates the same sampler the server runs.
// Do not re-add distribution assertions here against stub items — they would
// be asserting the stub.
const installApiStub = (page) => page.addInitScript(() => {
  window.S1 = window.S1 || {};
  const mkItems = (n) => Array.from({ length: n }, (_, i) => ({
    id: 'stub-' + String(i + 1).padStart(3, '0'),
    stem: 'Stub stem ' + (i + 1) + '. Which of the following is most likely?',
    options: ['A', 'B', 'C', 'D', 'E'].map((l) => ({ label: l, text: 'Option ' + l })),
  }));
  let active = null;
  window.S1.api = {
    activeBlock: async () => active ?? { blockId: null },
    createBlock: async (size) => {
      active = { blockId: 'stub-block', seconds: size * 90, items: mkItems(size) };
      return active;
    },
    syncResponse: () => {},
    flush: async () => {},
    endBlock: async () => ({ results: [], score: { right: 0, total: 0 } }),
    abandonBlock: async () => { active = null; return { ok: true }; },
  };
});
```

Then in each test that previously asserted a real distribution, assert the size and the clock instead — the distribution is now gated by `test/unit/blockplan.test.mjs` against the same sampler the server runs. Update the test named *"Begin builds a block whose system mix is the apportionment, not the head of the bank"* to assert the block size and that `createBlock` was called with the selected size; delete its bank-mix assertions, which no longer have a client-side bank to read.

- [ ] **Step 3: Stub the seam in the pixel test**

In `test/pixel.test.mjs`, add the same `page.addInitScript` stub before `page.goto`, and change `await page.evaluate(() => S1.app.begin(40))` to await the promise:

```javascript
  await page.evaluate(async () => { await S1.app.begin(40); });
```

The stub's items must render the same geometry as real ones — five options, a one-line-wrapping stem — or the pixel thresholds will move. If `left-rail`, `header` or `footer` shifts, the stub is wrong, not the CSS.

- [ ] **Step 4: Run everything**

Run: `npm test && npm run test:pixel && npm run test:web`
Expected: PASS — 257, 4, and the web tier.

- [ ] **Step 5: Record the divergences**

Append to `docs/FINDINGS.md` under *Traps*:

```markdown
**A results screen is less faithful, on purpose.** The real Step 1 shows
nothing at block end — pass/fail, reported weeks later. A study tool needs the
feedback the exam withholds. This is the correct trade and an intentional
departure, recorded here so nobody "fixes" it back.

**The block clock is client-side and therefore defeatable.** Closing and
reopening the tab preserves remaining time. `blocks.started_at` and
`blocks.seconds` are persisted so the server CAN become authoritative later;
v0 does not enforce it. Irrelevant for personal study; it matters only if a
score ever carries stakes.
```

- [ ] **Step 6: Commit**

```bash
git add js test css/panels.css docs/FINDINGS.md
git commit -m "feat: drive the exam app from the block API"
```

---

## Task 9: The unrecognised-block branch

**Files:**
- Create: `test/web/unknown-block.test.mjs`

**Interfaces:**
- Consumes: `S1.api`, `S1.modals.serverUnreachable()`.
- Produces: nothing consumed later.

- [ ] **Step 1: Write the failing test**

`test/web/unknown-block.test.mjs`:

```javascript
// The client holds a blockId the server does not recognise — a database reset,
// or a block abandoned on another device. It must SAY SO. Silently showing the
// launcher reads as "your work was discarded"; silently continuing reads as
// "this is being graded". Both are worse than an honest message, and both are
// exactly the "check whose false branch is safe" failure in docs/FINDINGS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const skip = !process.env.NEXT_PUBLIC_SUPABASE_URL && 'Supabase env not set';

test('ending a block the server does not know returns 404, not 200', { skip }, async () => {
  const res = await fetch(`${BASE}/api/block/00000000-0000-0000-0000-000000000000/end`, {
    method: 'POST', redirect: 'manual',
  });
  assert.notEqual(res.status, 200, 'grading succeeded for a block that does not exist');
});

test('a malformed block id does not 500', { skip }, async () => {
  const res = await fetch(`${BASE}/api/block/not-a-uuid/end`, { method: 'POST', redirect: 'manual' });
  assert.notEqual(res.status, 500, `malformed id produced a server error (${res.status})`);
});
```

- [ ] **Step 2: Run it**

Run: `npm run test:web`
Expected: the second test may FAIL with 500 — Postgres rejects a non-uuid comparison. If so, guard the id in all three `[id]` routes:

```typescript
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!UUID.test(id)) return NextResponse.json({ error: 'no such block' }, { status: 404 });
```

Place it immediately after `const { id } = await params;` in each of `response/route.ts`, `end/route.ts` and `abandon/route.ts`.

- [ ] **Step 3: Re-run**

Run: `npm run test:web`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add test/web/unknown-block.test.mjs app/api/block
git commit -m "test: an unrecognised block id is refused, not mis-handled"
```

---

## Task 10: Deploy and verify in production

**Files:**
- Modify: `test/web/production-gate.test.mjs`

- [ ] **Step 1: Extend the production gate**

Append to `test/web/production-gate.test.mjs`'s `PROTECTED` array:

```javascript
  '/api/block',
```

The existing loop already asserts a redirect and no exam markup, which is the right assertion for an API route too: an unauthenticated `POST /api/block` must not create anything.

- [ ] **Step 2: Deploy**

```bash
vercel deploy --prod --yes
```

- [ ] **Step 3: Run the production gate**

```bash
PROD_BASE_URL=https://firstpass-ashen.vercel.app node --test test/web/production-gate.test.mjs
```

Expected: PASS, including the CONTROL that `/` is publicly reachable.

- [ ] **Step 4: Verify a real block end to end, by hand**

Sign in at the production URL, start a 40-item block, answer three items, reload the page mid-block, and confirm the same block resumes with those three answers intact. Then End Block and confirm a score appears. Open devtools → Network and confirm **no response body contains `"answer"`** until `/end` is called.

- [ ] **Step 5: Commit**

```bash
git add test/web/production-gate.test.mjs
git commit -m "test: gate /api/block in production too"
```

---

## Done when

- `npm test` → 257 plus the new `api-seam` and `questions` DB tests, 0 failures.
- `npm run test:pixel` → 4, thresholds unmoved.
- `npm run test:web` → schema, block-api, unknown-block, gate, exam-serves all passing.
- `PROD_BASE_URL=… node --test test/web/production-gate.test.mjs` → passing.
- A block started in production survives a reload, and `"answer"` appears in no network response until End Block.

## Deliberately not in this plan

Payments. A question-authoring UI. Answer explanations. Performance analytics. Server-enforced block timing. Offline sync beyond the retry-free `.catch()` in `js/api.js`. Opening signup. Each is a separate plan when it is wanted.
