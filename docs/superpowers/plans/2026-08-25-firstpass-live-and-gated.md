# firstpass.md — Live and Gated: Implementation Plan (Plan 1 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the existing static exam replica at `firstpass.md` behind Supabase accounts, with `/exam` provably gated.

**Architecture:** A Next.js 16 app is added at the repo root. It owns `/`, `/login`, `/auth/*` and `/dashboard`. The existing exam app is not moved, renamed or edited — a Next route handler reads `index.html`, `css/`, `js/` and `data/` off disk and serves them at `/exam`, so no bundler ever processes them. `proxy.ts` redirects unauthenticated requests for `/exam` to `/login`.

**Tech Stack:** Next.js 16.3.2, React 19.2.3, `@supabase/ssr`, `@supabase/supabase-js` ^2.98.0, Tailwind CSS 4, Vercel, Postgres (Supabase).

**Spec:** `docs/superpowers/specs/2026-08-25-firstpass-backend-design.md`

## Global Constraints

Every task's requirements implicitly include this section.

- **Use `proxy.ts`, not `middleware.ts`.** Next 16 renamed the convention; the exported function is `proxy`.
  ⚠️ **CORRECTION, measured 2026-08-25.** An earlier draft of this line claimed `middleware.ts` is *silently ignored* and that a gate written that way would *fail open in production*. **That is false.** On Next 16.3.2 `middleware.ts` still works: the build prints `⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.`, the route table shows `ƒ Proxy (Middleware)`, and `/dashboard` still returns `307 → /login`. Use `proxy.ts` because it is the supported convention going forward, not because the old name breaks the gate. The original claim came from reading a deprecation notice and inferring removal — see [[feedback_your_own_repo_asserting_it_does_not_make_it_measured]].
- **The `proxy` runtime is `nodejs` and cannot be configured.** Do not add `export const runtime = 'edge'`.
- **The Supabase publishable key env var is `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`**, not `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Never move, rename, or edit any of:** `index.html`, `css/`, `js/`, `data/`, `reference/`, `tools/`, or any existing file under `test/`. The 261 existing tests resolve paths as `dirname(testfile)/..`; a move breaks all of them. Adding new files under `test/web/` is fine.
- **`npm test` must be green at every commit.** Run it before every commit in this plan, not only when a task touches JS. Note the counts: `npm test` runs five tiers totalling **257**; `npm run test:pixel` is a separate **4**. 261 is the sum, not what `npm test` prints.
- **The exam app stays dependency-free.** No task in this plan adds an import to any file under `js/`. That work belongs to Plan 2.
- **The service-role key must never appear in a client component** and is not used at all in Plan 1.
- **Signup stays disabled** for both password and Google.
- Node's built-in test runner is the harness: `node --test`. No jest, no vitest.
- **Next must be ≥ 16.2.11. Do not pin 16.1.6.** This plan originally did, and it was wrong: 16.1.6 carries published *Middleware / Proxy bypass* advisories (segment-prefetch routes, dynamic route parameter injection, Turbopack single-locale, and cache-poisoned proxy redirects). The auth gate in Task 4 **is** the proxy, so those bypasses defeat it while its own tests still pass. Installed and verified on 16.3.2 with `npm audit` reporting 0 vulnerabilities on 2026-08-25.
- **Node ≥ 24 is required.** `test/web/exam-assets.test.mjs` imports a `.ts` module directly and relies on Node's native type stripping. Verified working on v24.3.0; on older Node the import throws. Check with `node --version` before starting.
- **Every commit leaves both tiers green.** `npm test` (257) and `npm run test:web`. No task commits a known-red test.

---

## File Structure

Created by this plan:

| File | Responsibility |
|---|---|
| `next.config.ts` | Next config; `outputFileTracingIncludes` so the exam files ship with the serverless function |
| `tsconfig.json` | TypeScript config with the `@/*` path alias |
| `proxy.ts` | The auth gate. Redirects unauthenticated `/exam` requests to `/login` |
| `app/layout.tsx` | Root layout; loads Tailwind only for Next routes |
| `app/globals.css` | Tailwind entry. **Never loaded by `/exam`** |
| `app/page.tsx` | Marketing page at `/` |
| `app/login/page.tsx` | Login form (password + Google) |
| `app/login/actions.ts` | `signIn` server action |
| `app/auth/callback/route.ts` | OAuth code exchange |
| `app/auth/signout/route.ts` | Sign out |
| `app/dashboard/page.tsx` | Signed-in landing; links to `/exam` |
| `app/exam/[[...path]]/route.ts` | Serves the static exam app from disk |
| `lib/supabase/server.ts` | `createClient()` for server components and route handlers |
| `lib/supabase/client.ts` | `createClient()` for client components |
| `lib/supabase/proxy.ts` | `updateSession()` — the cookie-refresh + redirect logic `proxy.ts` calls |
| `lib/exam-assets.ts` | Path allowlist and MIME mapping for the exam route |
| `test/web/server.mjs` | Starts/stops `next start` on port 3100 |
| `test/web/global-setup.mjs` | Runs that server ONCE for the whole tier via `--test-global-setup`. Per-file `before(startServer)` races and produces EADDRINUSE the moment a second test file exists — measured 2026-08-25 |
| `test/web/smoke.test.mjs` | `/` responds |
| `test/web/gate.test.mjs` | **The critical gate**: `/exam` unauthenticated redirects |
| `test/web/exam-assets.test.mjs` | `/exam` serves the right bytes and MIME types |

Not created here, deferred to Plan 2: `js/api.js`, the `items`/`blocks`/`responses` schema, and the five `/api/*` endpoints. Of the spec's four new gates, Plan 1 delivers **gate 1** only (`/exam` redirects when signed out, locally in Task 4 and in production in Task 10). Gates 2–4 — no `answer` field in a block payload, `systems`/`competencies` matching `step1-spec.js`, and the unrecognised-block branch — belong to Plan 2, because nothing they assert exists yet.

---

## Task 1: Next 16 app at the repo root

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Create: `next.config.ts`, `tsconfig.json`, `next-env.d.ts` (generated)
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx`
- Create: `test/web/server.mjs`, `test/web/global-setup.mjs`, `test/web/smoke.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces: `test/web/server.mjs` exporting `BASE` (string, `http://127.0.0.1:3100`), `startServer(): Promise<void>`, `stopServer(): Promise<void>`. Every later web test imports these three.

- [ ] **Step 1: Add dependencies**

```bash
npm install next@16.3.2 react@19.2.3 react-dom@19.2.3 @supabase/supabase-js@^2.98.0 @supabase/ssr
npm install -D typescript @types/node @types/react @types/react-dom tailwindcss @tailwindcss/postcss
```

- [ ] **Step 2: Add scripts and gitignore entries**

In `package.json`, add to `scripts` (keep every existing script exactly as it is):

```json
"dev": "next dev",
"build": "next build",
"test:web": "npm run build && node --env-file-if-exists=.env.local --test-global-setup=./test/web/global-setup.mjs --test test/web/*.test.mjs"
```

Change `test:all` to include the web tier:

```json
"test:all": "npm run test:unit && npm run test:geometry && npm run test:item && npm run test:panels && npm run test:flow && npm run test:pixel && npm run test:web"
```

Leave `"start"` alone — `python3 -m http.server 8123` is still how you run the bare exam app without Next.

Append to `.gitignore`:

```
.next/
next-env.d.ts
.env.local
.vercel
```

- [ ] **Step 3: Write the failing test**

Create `test/web/server.mjs`:

```javascript
// Boots `next start` for the web test tier. The exam app's own tests run at
// file:// and must never depend on this — see the plan's Global Constraints.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3100;
export const BASE = `http://127.0.0.1:${PORT}`;

let proc = null;

async function waitForReady(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(BASE, { redirect: 'manual' });
      if (r.status > 0) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`next start did not answer on ${BASE} within ${timeoutMs}ms`);
}

export async function startServer() {
  proc = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
  });
  proc.stderr.on('data', (b) => process.stderr.write(`[next] ${b}`));
  await waitForReady();
}

export async function stopServer() {
  if (!proc) return;
  proc.kill('SIGTERM');
  proc = null;
}
```

Create `test/web/smoke.test.mjs`:

```javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

test('/ responds 200 and names the product', async () => {
  const res = await fetch(BASE);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /firstpass/i);
});
```

- [ ] **Step 4: Run it to make sure it fails**

Run: `npm run test:web`
Expected: FAIL — `next build` errors because there is no `app/` directory yet.

- [ ] **Step 5: Create the minimal Next app**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", "js", "test", "tools", "data"]
}
```

The `exclude` matters: `js/`, `test/`, `tools/` and `data/` are plain ES5/ESM JavaScript written for the browser and Node's test runner. TypeScript must not typecheck them.

`next.config.ts`:

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The exam app is read off disk at request time by app/exam/[[...path]]/route.ts.
  // Next cannot see those reads statically, so they must be traced in explicitly
  // or the files will be missing from the deployed function.
  outputFileTracingIncludes: {
    '/exam/[[...path]]': [
      './index.html',
      './css/**',
      './js/**',
      './data/**',
    ],
  },
};

export default nextConfig;
```

`app/globals.css`:

```css
@import "tailwindcss";
```

`app/layout.tsx`:

```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'firstpass',
  description: 'Practice blocks in a faithful replica of the Step 1 exam interface.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
```

`app/page.tsx`:

```tsx
import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">firstpass</h1>
      <p className="mt-4 text-lg text-slate-600">
        Practice blocks in a faithful replica of the Step 1 exam interface.
      </p>
      <Link
        href="/login"
        className="mt-8 inline-block rounded bg-slate-900 px-5 py-2.5 text-white"
      >
        Sign in
      </Link>
      <p className="mt-16 text-xs text-slate-500">
        Not affiliated with, endorsed by, or produced by the FSMB or the NBME.
      </p>
    </main>
  );
}
```

Add `postcss.config.mjs`:

```javascript
export default { plugins: { '@tailwindcss/postcss': {} } };
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm run test:web`
Expected: PASS — 1 test.

- [ ] **Step 7: Verify the existing suite is untouched**

Run: `npm test`
Expected: 257 tests, 0 failures (pixel's 4 run separately via `npm run test:pixel`). If any fail, a file was moved or edited that should not have been — revert and re-read the Global Constraints.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json .gitignore next.config.ts tsconfig.json postcss.config.mjs app test/web
git commit -m "feat: add Next 16 shell at the repo root, exam app untouched"
```

---

## Task 2: Supabase project and environment

This task contains steps only a human can perform. An agent executing this plan must stop and ask.

**Files:**
- Create: `.env.local` (gitignored), `.env.example`

**Interfaces:**
- Consumes: nothing
- Produces: three environment variables consumed by every later task —
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

- [ ] **Step 1: HUMAN — create the Supabase project**

Create a **new** Supabase project named `firstpass`. Do **not** use `galen-mvp`; the spec requires separation. This step has billing implications and must be done by the account owner.

- [ ] **Step 2: HUMAN — copy the keys**

From Project Settings → API, copy the Project URL, the publishable key, and the service-role key.

- [ ] **Step 3: Write `.env.example` (committed, no secrets)**

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
SUPABASE_SERVICE_ROLE_KEY=<service role key — server only, never in a client component>
```

- [ ] **Step 4: Write `.env.local` with the real values**

Same keys, real values. `.gitignore` already excludes it (Task 1, Step 2). Confirm with `git status` that `.env.local` is not listed.

- [ ] **Step 5: Commit**

```bash
git add .env.example
git commit -m "chore: document required Supabase environment variables"
```

---

## Task 3: Supabase clients

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/proxy.ts`

**Interfaces:**
- Consumes: the three env vars from Task 2.
- Produces:
  - `lib/supabase/server.ts` → `createClient(): Promise<SupabaseClient>` (async — `cookies()` is awaited in Next 16)
  - `lib/supabase/client.ts` → `createClient(): SupabaseClient` (synchronous)
  - `lib/supabase/proxy.ts` → `updateSession(request: NextRequest): Promise<NextResponse>`

There is no unit test for this task. These are thin wrappers whose behavior is only observable through the gate, which Task 4 tests directly. Writing a test that asserts `createClient()` returns an object would be a test a wrong implementation also passes.

- [ ] **Step 1: Write the server client**

`lib/supabase/server.ts`:

```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component; proxy.ts refreshes the session.
          }
        },
      },
    }
  );
}
```

- [ ] **Step 2: Write the browser client**

`lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}
```

- [ ] **Step 3: Write the session refresher**

`lib/supabase/proxy.ts`:

```typescript
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Paths that require a session. Everything else is public.
const PROTECTED = ['/exam', '/api', '/dashboard'];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value as string)
          );
        },
      },
    }
  );

  // Do not put code between createServerClient and getClaims(). Doing so is a
  // documented cause of users being randomly signed out.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const needsAuth = PROTECTED.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!user && needsAuth) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```

- [ ] **Step 4: Verify the build still compiles**

Run: `npm run build`
Expected: success.

- [ ] **Step 5: Commit**

```bash
git add lib/supabase
git commit -m "feat: add Supabase server, browser and session clients"
```

---

## Task 4: The auth gate

This is the task the whole plan exists to de-risk. Read the note at the end before starting.

**Files:**
- Create: `proxy.ts` (repo root — **not** `middleware.ts`)
- Create: `test/web/gate.test.mjs`

**Interfaces:**
- Consumes: `updateSession` from `lib/supabase/proxy.ts` (Task 3).
- Produces: the invariant every later task depends on — an unauthenticated request to any path under `/exam`, `/api` or `/dashboard` receives a 307 to `/login`.

- [ ] **Step 1: Write the failing test**

`test/web/gate.test.mjs`:

```javascript
// THE gate. An unauthenticated request must not receive exam content.
//
// This asserts the RESPONSE, not that a function was called. A version that
// checked "updateSession ran" would pass while the CDN served index.html
// straight past it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

// Task 5 appends the /exam paths to this array once that route exists.
// They are absent here so this task commits green rather than known-red.
export const PROTECTED = ['/dashboard'];

for (const path of PROTECTED) {
  test(`${path} redirects to /login when signed out`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 307, `${path} returned ${res.status}, not a redirect`);
    assert.match(res.headers.get('location') ?? '', /\/login/);
  });

  test(`${path} leaks no exam content when signed out`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    const body = await res.text();
    assert.doesNotMatch(body, /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS/);
  });
}

test('/ stays public', async () => {
  const res = await fetch(BASE, { redirect: 'manual' });
  assert.equal(res.status, 200);
});

test('/login stays public', async () => {
  const res = await fetch(BASE + '/login', { redirect: 'manual' });
  assert.equal(res.status, 200);
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npm run test:web`
Expected: FAIL — `/dashboard` returns 404 rather than 307, and `/login` 404s. Nothing is gating yet.

- [ ] **Step 3: Write `proxy.ts`**

At the repo root. The filename and export name are both load-bearing — `middleware.ts` is silently ignored by Next 16.

```typescript
import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```

- [ ] **Step 4: Add a placeholder `/login` so the public-path assertions can run**

`app/login/page.tsx` — replaced with the real form in Task 6:

```tsx
export default function Login() {
  return <main className="p-8">Sign in</main>;
}
```

- [ ] **Step 5: Run the test**

Run: `npm run test:web`
Expected: PASS — all four assertions. `/dashboard` redirects, `/` and `/login` stay public.

- [ ] **Step 6: Prove the gate can fail**

Temporarily change `PROTECTED` in `lib/supabase/proxy.ts` to `[]`, run `npm run test:web`, and confirm `/dashboard redirects to /login when signed out` goes **red**. Restore the array. A guard nobody has watched fail is not a guard — this is the recurring defect recorded in `docs/FINDINGS.md`.

- [ ] **Step 7: Commit**

```bash
git add proxy.ts app/login test/web/gate.test.mjs
git commit -m "feat: gate /exam, /api and /dashboard behind a Supabase session"
```

**Note on what this proves.** `next start` runs the proxy for every matched path, so a local pass shows the *logic* is right. It does **not** prove Vercel's CDN won't serve a static asset before the proxy runs — only a deployed run can. Task 10 re-runs this exact file against the production URL, and that is the run that answers the spec's open question.

---

## Task 5: Serve the exam app through the gated route

**Files:**
- Create: `lib/exam-assets.ts`, `app/exam/[[...path]]/route.ts`
- Create: `test/web/exam-assets.test.mjs`

**Interfaces:**
- Consumes: the gate from Task 4.
- Produces: `lib/exam-assets.ts` exporting `resolveAsset(segments: string[]): { absPath: string; contentType: string } | null`. Returns `null` for anything outside the allowlist.

- [ ] **Step 1: Write the failing test**

`test/web/exam-assets.test.mjs`:

```javascript
// Path resolution for the exam route. Pure function, no server needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAsset } from '../../lib/exam-assets.ts';

test('empty path resolves to index.html', () => {
  const r = resolveAsset([]);
  assert.match(r.absPath, /index\.html$/);
  assert.equal(r.contentType, 'text/html; charset=utf-8');
});

test('css resolves with the css MIME type', () => {
  const r = resolveAsset(['css', 'tokens.css']);
  assert.match(r.absPath, /css\/tokens\.css$/);
  assert.equal(r.contentType, 'text/css; charset=utf-8');
});

test('js resolves with the javascript MIME type', () => {
  const r = resolveAsset(['js', 'state.js']);
  assert.equal(r.contentType, 'text/javascript; charset=utf-8');
});

test('directory traversal is refused', () => {
  assert.equal(resolveAsset(['..', 'package.json']), null);
  assert.equal(resolveAsset(['css', '..', '..', '.env.local']), null);
});

test('directories outside the allowlist are refused', () => {
  assert.equal(resolveAsset(['reference', 'itd-measure.json']), null);
  assert.equal(resolveAsset(['docs', 'FINDINGS.md']), null);
  assert.equal(resolveAsset(['package.json']), null);
});
```

`reference/` is refused deliberately: `NOTICE` commits that captured NBME material is never served by the application.

- [ ] **Step 2: Run it to make sure it fails**

Run: `node --test test/web/exam-assets.test.mjs`
Expected: FAIL — cannot resolve `lib/exam-assets.ts`.

- [ ] **Step 3: Write the resolver**

`lib/exam-assets.ts`:

```typescript
import { join, normalize, extname } from 'node:path';

const ROOT = process.cwd();
const ALLOWED_DIRS = ['css', 'js', 'data'];

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

export function resolveAsset(
  segments: string[]
): { absPath: string; contentType: string } | null {
  const parts = segments.filter((s) => s.length > 0);

  const rel = parts.length === 0 || parts[0] === 'index.html'
    ? 'index.html'
    : parts.join('/');

  // Refuse traversal before touching the filesystem.
  const normalized = normalize(rel);
  if (normalized.startsWith('..') || normalized.includes('../')) return null;

  if (normalized !== 'index.html') {
    const top = normalized.split('/')[0];
    if (!ALLOWED_DIRS.includes(top)) return null;
  }

  const contentType = MIME[extname(normalized)];
  if (!contentType) return null;

  return { absPath: join(ROOT, normalized), contentType };
}
```

- [ ] **Step 4: Run the resolver test**

Run: `node --test test/web/exam-assets.test.mjs`
Expected: PASS — 5 tests.

- [ ] **Step 5: Write the route handler**

`app/exam/[[...path]]/route.ts`:

```typescript
import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { resolveAsset } from '@/lib/exam-assets';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path } = await params;
  const asset = resolveAsset(path ?? []);
  if (!asset) return new NextResponse('Not found', { status: 404 });

  let body: Buffer;
  try {
    body = await readFile(asset.absPath);
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }

  return new NextResponse(body as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': asset.contentType,
      // The exam app is per-user gated content. It must never be cached by a
      // shared cache, or one user's gate becomes another user's cache hit.
      'Cache-Control': 'private, no-store',
    },
  });
}
```

- [ ] **Step 6: Extend the gate to cover `/exam`**

Now that the route exists, add its paths to `test/web/gate.test.mjs`:

```javascript
export const PROTECTED = [
  '/dashboard',
  '/exam',
  '/exam/',
  '/exam/index.html',
  '/exam/css/tokens.css',
  '/exam/js/state.js',
];
```

- [ ] **Step 7: Run the full web tier**

Run: `npm run test:web`
Expected: PASS — every `/exam/*` path now returns 307 to `/login` and leaks no exam markup.

- [ ] **Step 7b: Positive-control the route handler**

Every gate assertion so far only proves signed-OUT is blocked. All of them
would still pass if the handler were broken and returned 404 for everything —
a gate a wrong computation passes. Prove the handler serves real content:
temporarily drop `'/exam'` from `PROTECTED` in `lib/supabase/proxy.ts`, build,
`next start`, and confirm `/exam` returns the real shell (`InfoPanelFrameID`,
`railHeading`, `S1.app.start`), that `css`/`js`/`data` return correct MIME
types, and that `/exam/reference/...` and `/exam/../package.json` both 404.
Restore `PROTECTED` afterwards.

Measured 2026-08-25: all of the above held.

⚠️ **This control is MANUAL and therefore rots.** The permanent version needs a
real session, so it is added in Task 9 Step 2b once an account exists. Until
then, no committed test proves `/exam` serves anything.

- [ ] **Step 8: Verify the exam app still runs standalone**

Run: `npm test`
Expected: 257 tests, 0 failures. The `file://` suites are unaffected because no file under `js/`, `css/` or `data/` was touched.

- [ ] **Step 9: Commit**

```bash
git add lib/exam-assets.ts app/exam test/web/exam-assets.test.mjs test/web/gate.test.mjs
git commit -m "feat: serve the exam app from a gated route with a path allowlist"
```

---

## Task 6: Login with email and password

**Files:**
- Modify: `app/login/page.tsx` (replaces the Task 4 placeholder)
- Create: `app/login/actions.ts`, `app/auth/signout/route.ts`

**Interfaces:**
- Consumes: `createClient` from `lib/supabase/server.ts` (Task 3).
- Produces: `signIn(formData: FormData): Promise<void>` — a server action that redirects to `/dashboard` on success and back to `/login?error=1` on failure.

- [ ] **Step 1: Write the server action**

`app/login/actions.ts`:

```typescript
'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function signIn(formData: FormData) {
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });

  if (error) redirect('/login?error=1');

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}
```

- [ ] **Step 2: Write the login page**

`app/login/page.tsx`:

```tsx
import { signIn } from './actions';

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-semibold">Sign in</h1>

      {error && (
        <p className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          That email and password did not match.
        </p>
      )}

      <form action={signIn} className="mt-6 space-y-4">
        <input
          name="email" type="email" required autoComplete="email"
          placeholder="Email"
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
        <input
          name="password" type="password" required autoComplete="current-password"
          placeholder="Password"
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="w-full rounded bg-slate-900 px-4 py-2 text-white">
          Sign in
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-500">
        Accounts are invite-only while firstpass is in development.
      </p>
    </main>
  );
}
```

- [ ] **Step 3: Write sign out**

`app/auth/signout/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
```

- [ ] **Step 4: Verify the gate still holds**

Run: `npm run test:web`
Expected: PASS — the login page is still public and `/exam` still redirects.

- [ ] **Step 5: HUMAN — create your account**

In the Supabase dashboard, Authentication → Users → Add user. Use your own email and a password you choose. This is the only account that will exist.

- [ ] **Step 6: Manually verify sign-in works**

Run `npm run dev`, open `http://localhost:3000/login`, sign in, and confirm you land on `/dashboard` (still a 404 until Task 9 — a 404 *after* a successful redirect is the expected state here). Then open `http://localhost:3000/exam` and confirm the exam app loads and a block starts.

- [ ] **Step 7: Commit**

```bash
git add app/login app/auth
git commit -m "feat: add password sign-in and sign-out"
```

---

## Task 7: Google sign-in

**Files:**
- Modify: `app/login/page.tsx`
- Create: `app/auth/callback/route.ts`

**Interfaces:**
- Consumes: `createClient` from `lib/supabase/server.ts`.
- Produces: `GET /auth/callback?code=...` exchanging an OAuth code for a session and redirecting to `/dashboard`.

- [ ] **Step 1: HUMAN — configure the provider**

In the Supabase dashboard, Authentication → Providers → Google: enable it and supply a Google OAuth client ID and secret. Add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI in Google Cloud Console.

- [ ] **Step 2: Write the callback route**

`app/auth/callback/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (!code) return NextResponse.redirect(`${origin}/login?error=1`);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) return NextResponse.redirect(`${origin}/login?error=1`);
  return NextResponse.redirect(`${origin}/dashboard`);
}
```

- [ ] **Step 3: Add the Google button**

Create `app/login/google-button.tsx`:

```tsx
'use client';

import { createClient } from '@/lib/supabase/client';

export function GoogleButton() {
  async function signInWithGoogle() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <button
      onClick={signInWithGoogle}
      className="w-full rounded border border-slate-300 px-4 py-2"
    >
      Continue with Google
    </button>
  );
}
```

In `app/login/page.tsx`, import it and render it directly beneath the form:

```tsx
import { GoogleButton } from './google-button';
```

```tsx
<div className="mt-4">
  <GoogleButton />
</div>
```

- [ ] **Step 4: Verify the gate and build**

Run: `npm run test:web`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/login app/auth/callback
git commit -m "feat: add Google sign-in"
```

---

## Task 8: Close signup

**Files:**
- Create: `test/web/signup-closed.test.mjs`

**Interfaces:**
- Consumes: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Write the failing test**

`test/web/signup-closed.test.mjs`:

```javascript
// Signup must be closed for BOTH providers. This calls the live Supabase
// auth endpoint rather than asserting a dashboard setting, because the
// setting is not what protects you — the endpoint's response is.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Skips when the Supabase env is absent (fresh clone, CI without secrets) so
// the tier stays green. CI that is meant to enforce this must supply the vars.
test('password signup is refused', { skip: !(URL_ && KEY) && 'Supabase env not set' }, async () => {
  const res = await fetch(`${URL_}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `gate-probe-${Date.now()}@example.com`,
      password: 'not-a-real-password-9271',
    }),
  });

  assert.ok(res.status >= 400, `signup returned ${res.status}; it must be refused`);
});
```

- [ ] **Step 2: Run it to make sure it fails**

Load `.env.local` into the environment first:

Run: `set -a && . ./.env.local && set +a && node --test test/web/signup-closed.test.mjs`
Expected: FAIL — signup succeeds with 200, because signups are still open.

- [ ] **Step 3: HUMAN — disable signups**

Supabase dashboard → Authentication → Sign In / Providers → disable **Allow new users to sign up**. This applies to Google as well as password.

- [ ] **Step 4: Run the test again**

Run: `set -a && . ./.env.local && set +a && node --test test/web/signup-closed.test.mjs`
Expected: PASS — the endpoint returns 4xx.

- [ ] **Step 5: Wire the env file into the web tier**

Change the `test:web` script so the tier loads `.env.local` when present:

```json
"test:web": "npm run build && node --env-file-if-exists=.env.local --test-global-setup=./test/web/global-setup.mjs --test test/web/*.test.mjs"
```

`--env-file-if-exists` is a Node built-in and does not fail when the file is
absent, which keeps a fresh clone green.

- [ ] **Step 6: Commit**

```bash
git add test/web/signup-closed.test.mjs package.json
git commit -m "test: assert signup is refused by the live auth endpoint"
```

---

## Task 9: Dashboard

**Files:**
- Create: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: `createClient` from `lib/supabase/server.ts`; the gate from Task 4.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Write the page**

`app/dashboard/page.tsx`:

```tsx
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export default async function Dashboard() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <h1 className="text-2xl font-semibold">firstpass</h1>
      <p className="mt-2 text-sm text-slate-600">Signed in as {data.user?.email}</p>

      <Link
        href="/exam"
        className="mt-8 inline-block rounded bg-slate-900 px-5 py-2.5 text-white"
      >
        Start a block
      </Link>

      <form action="/auth/signout" method="post" className="mt-12">
        <button type="submit" className="text-sm text-slate-500 underline">
          Sign out
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 2: Verify the gate**

Run: `npm run test:web`
Expected: PASS — `/dashboard` still redirects when signed out. The gate test asserts the redirect, not a 404, so it stays meaningful now that the route exists.

- [ ] **Step 2b: Add the permanent signed-in positive control**

Create `test/web/exam-serves.test.mjs`. Sign in with the account from Task 6
against the live Supabase project, carry the session cookies, and assert
`/exam` returns 200 containing `InfoPanelFrameID` and `S1.app.start`. This is
the committed replacement for Task 5's manual control — without it, every gate
in the suite is satisfied by a handler that 404s everything. Skip the test when
`.env.local` or the test credentials are absent, the same way
`signup-closed.test.mjs` does.

- [ ] **Step 3: Manually verify signed in**

Run `npm run dev`, sign in, confirm the dashboard shows your email and "Start a block" opens the exam.

- [ ] **Step 4: Commit**

```bash
git add app/dashboard
git commit -m "feat: add the signed-in dashboard"
```

---

## Task 10: Deploy to firstpass.md

Contains human-only steps. This is where the spec's open question actually gets answered.

**Files:**
- Create: `test/web/production-gate.test.mjs`

**Interfaces:**
- Consumes: everything above.
- Produces: a live site, and an answer to whether Vercel's CDN bypasses the proxy for `/exam` assets.

- [ ] **Step 1: HUMAN — register the domain**

Register `firstpass.md`. This is a purchase and must be done by the account owner. Expect `.md` to cost meaningfully more than `.com`.

- [ ] **Step 2: HUMAN — create the Vercel project**

Import the repository. Framework preset: Next.js. Root directory: the repository root. Add all three environment variables from `.env.example` with their real values, to Production and Preview.

- [ ] **Step 3: HUMAN — attach the domain**

Vercel → Project → Settings → Domains → add `firstpass.md`, then set the nameservers or DNS records the dashboard specifies at your registrar.

- [ ] **Step 4: HUMAN — update Supabase redirect URLs**

Supabase → Authentication → URL Configuration. Set Site URL to `https://firstpass.md` and add `https://firstpass.md/auth/callback` to Redirect URLs. Google sign-in fails in production without this.

- [ ] **Step 5: Write the production gate test**

`test/web/production-gate.test.mjs`:

```javascript
// The local gate test proves the proxy LOGIC. This proves the DEPLOYMENT:
// that Vercel's CDN does not serve exam assets before the proxy runs.
// Only this file answers the spec's open question.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.PROD_BASE_URL;

const PROTECTED = [
  '/exam',
  '/exam/index.html',
  '/exam/css/tokens.css',
  '/exam/js/state.js',
  '/dashboard',
];

// This file lives in the test/web/ glob, so `npm run test:web` runs it. It
// SKIPS rather than fails when PROD_BASE_URL is unset — the local tier must
// stay green without a deployment. Skipping is safe here only because the
// local gate test covers the same logic; this file adds the deployment check.
for (const path of PROTECTED) {
  test(`production ${path} does not serve content when signed out`, { skip: !BASE && 'PROD_BASE_URL not set' }, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    const body = await res.text();

    assert.doesNotMatch(
      body,
      /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS/,
      `${path} leaked exam content with status ${res.status}`
    );
    assert.ok(
      res.status === 307 || res.status === 302,
      `${path} returned ${res.status}, not a redirect`
    );
  });
}
```

- [ ] **Step 6: Run it against production**

Run: `PROD_BASE_URL=https://firstpass.md node --test test/web/production-gate.test.mjs`
Expected: PASS.

**If it fails**, the CDN is serving `/exam` assets ahead of the proxy. The fallback the spec names: keep the route handler but confirm no `public/` copy of the exam files exists, and add `export const dynamic = 'force-dynamic'` to `app/exam/[[...path]]/route.ts` so the route is never statically optimized. Re-run. Record whichever fix worked in `docs/FINDINGS.md` — the next person will hit this too.

- [ ] **Step 7: Record the outcome**

Append to `docs/FINDINGS.md`, under *Known remaining gaps*, whichever applies:

> **`/exam` gating on Vercel.** The proxy runs before the exam route in production; verified by `test/web/production-gate.test.mjs` on <date>. Re-run it after any change to `next.config.ts` or the route's caching headers.

Also add the two divergences the spec requires, under *Traps*:

> **The block clock is client-side and therefore defeatable.** Closing and reopening the tab preserves remaining time. `started_at` and `seconds` are persisted so the server can become authoritative later; v0 does not enforce it.

> **A results screen is less faithful, on purpose.** The real Step 1 shows nothing at block end — pass/fail, reported weeks later. A study tool needs the feedback the exam withholds. (Applies once Plan 2 lands the results screen.)

- [ ] **Step 8: Commit**

```bash
git add test/web/production-gate.test.mjs docs/FINDINGS.md
git commit -m "test: assert the production deployment gates /exam"
```

---

## Done when

- `npm test` → 257 passing, plus `npm run test:pixel` → 4. Unchanged.
- `npm run test:web` → smoke, gate, exam-assets and signup-closed all passing.
- `PROD_BASE_URL=https://firstpass.md node --test test/web/production-gate.test.mjs` → passing.
- You can sign in at `https://firstpass.md`, reach `/dashboard`, start a block, and a signed-out browser gets redirected from `/exam`.

Plan 2 (server-side block delivery) is written after this executes, informed by what the production gate actually did.
