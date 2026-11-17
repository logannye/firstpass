# Signed In Everywhere Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every public page shows a signed-in reader that they are signed in and never invites them to sign in or create an account, while a signed-out visitor is sent what they are sent today.

**Architecture:** One request-cached server helper, `currentViewer()`, reads the session the proxy already refreshed. A small server component, `ForViewer`, draws its `signedIn` or `signedOut` branch; each place that invites a visitor today wraps that invitation, unchanged, as the `signedOut` branch. The pages stay synchronous.

**Tech Stack:** Next.js 16 App Router (Server Components), React 19 `cache`, `@supabase/ssr`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-16-signed-in-everywhere-design.md`

## Global Constraints

- A signed-out visitor's HTML is byte for byte what `main` sends (compared with the capture in the scratchpad, `signed-in/before/`).
- `currentViewer()` never throws; any failure draws the page signed out. It decides only what is drawn, never access.
- Every newly shown word comes from `lib/site/signed-in-copy.ts`. No exclamation marks, no counts, no urgency (`docs/POSITIONING.md`).
- No file under `app/`, `components/` or `tools/` retypes a `POSITIONING` string.
- `loadTypeScript` refuses an import with no stand-in: every older test that loads an edited file gets the new stand-in in the same task.
- Sign-out is the existing `POST /auth/signout` form. No new route.
- Run `npm run -s test:unit` and `npx tsc --noEmit` before each commit. Stage files by name.

## Review Focus

- A session that cannot be read (Supabase unreachable, env missing, a malformed cookie): the page must draw signed out, not fail. Test in Task 1.
- An account with no email in its token, or an anonymous one: the sentences must still read as sentences, and an anonymous session is not "signed in". Test in Task 1.
- A very long email at phone and tablet width: the header must not wrap or push the button off the row. Checked by eye in Task 5 at 375 px and 768 px.
- The plans page when the reader's access cannot be read: it must still render, with the purchase button. Test in Task 4.
- A signed-in page reaching another reader through a cache: the response must stay `private, no-store`. Test in Task 5 (browser tier).

---

### Task 1: Who is reading

**Files:**
- Create: `lib/site/viewer.ts`, `lib/site/signed-in-copy.ts`, `components/site/Viewer.tsx`
- Test: `test/unit/viewer.test.mjs`

**Interfaces:**
- Produces: `type Viewer = { id: string; email: string | null }`; `readViewer(makeClient: () => Promise<{ auth: { getClaims(): Promise<{ data: { claims?: Record<string, unknown> } | null }> } }>): Promise<Viewer | null>`; `currentViewer: () => Promise<Viewer | null>` (`cache(() => readViewer(createClient))`).
- Produces: `SIGNED_IN` in `lib/site/signed-in-copy.ts` with `nav: 'Dashboard'`, `go: 'Go to your dashboard'`, `signOut: 'Sign out'`, `notYou: 'Not you?'`, `welcome: 'Welcome back'`, `nextBlock: 'Your next block starts from your dashboard.'`, `currentPlan: 'Your current plan'`, `haveFull: 'You have full access.'`, `seePlan: 'See your plan'`, and `signedInAs(email: string | null): string` → `'You are signed in as a@b.c.'` or `'You are signed in.'`.
- Produces: `ForViewer({ signedIn, signedOut }: { signedIn: ReactNode; signedOut: ReactNode })` (async, returns one branch in a fragment) and `SignedInAs({ className }: { className?: string })` (async, a `<p>` with `signedInAs(email)`, nothing when signed out).

- [ ] **Step 1: Write the failing tests** in `test/unit/viewer.test.mjs`: `readViewer` returns `{ id: 'u1', email: 'a@b.c' }` for claims `{ sub: 'u1', email: 'a@b.c' }`; `{ id: 'u1', email: null }` when the email is missing or not a string; `null` for no claims, for `data: null`, for `{ sub: 'u1', is_anonymous: true }`, for a missing `sub`, when `getClaims` rejects, and when `makeClient` rejects. `signedInAs('a@b.c') === 'You are signed in as a@b.c.'`, `signedInAs(null) === 'You are signed in.'`. No value of `SIGNED_IN` contains `!` or a digit. `ForViewer` (loaded with a stood-in `@/lib/site/viewer`) renders `signedIn` with a viewer and `signedOut` with `null`, and nothing else; `SignedInAs` renders the sentence, and `''` signed out.
- [ ] **Step 2: Run** `node --test test/unit/viewer.test.mjs`. Expected: FAIL, the files do not exist.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** the four files.

### Task 2: The header, the footer and the frames

**Files:**
- Modify: `components/site/SiteChrome.tsx`, `components/site/Guide.tsx`, `components/site/Legal.tsx`, `app/not-found.tsx`
- Modify (stand-ins): `test/unit/pricing-servicing.test.mjs`, `test/unit/guides.test.mjs`, `test/unit/guide-pages.test.mjs`, `test/unit/about-page.test.mjs`, and any other test that loads one of the four files
- Test: `test/unit/signed-in-chrome.test.mjs`

**Interfaces:**
- Consumes: `ForViewer`, `SignedInAs`, `SIGNED_IN` (Task 1).
- Produces, from `SiteChrome.tsx`: `SignedInLinks()` (the header's signed-in pair: the email, hidden below `sm` and truncated, then a filled "Dashboard" link to `/dashboard`); `SignOut({ className })` (a `POST /auth/signout` form with one submit button). `SiteHeader`, `SiteFooter`, `GuidePage`, `LegalPage` keep their props.

- [ ] **Step 1: Write the failing tests.** With a stand-in `ForViewer` that picks a branch from a test variable: signed out, the header of `SiteHeader`, `GuidePage` and `LegalPage` has exactly today's links (`/login`; and `/signup` on the two frames) and the footer has `Sign in` and `Create account`; signed in, none of the three headers, the footer, the guide's closing band or the not-found page has `href="/login"` or `href="/signup"`, each header has one `href="/dashboard"` reading `Dashboard`, the footer has `Dashboard` and a `form[action="/auth/signout"][method="post"]`, the closing band has one link, `/dashboard`, reading `Go to your dashboard`, with the sentence `SIGNED_IN.nextBlock` in place of `close.text`, and the not-found page offers `Go to your dashboard`.
- [ ] **Step 2: Run** `node --test test/unit/signed-in-chrome.test.mjs`. Expected: FAIL (the signed-in assertions).
- [ ] **Step 3: Implement.** Wrap each existing invitation as the `signedOut` branch without changing its markup. Add the stand-in to the older tests.
- [ ] **Step 4: Run** `npm run -s test:unit`. Expected: PASS, with no older test changed beyond its stand-in map.
- [ ] **Step 5: Commit.**

### Task 3: The landing page and the guides' own sentences

**Files:**
- Modify: `app/page.tsx`, `app/step-1-exam-screen/page.tsx`, `app/step-1-test-day/page.tsx`
- Modify (stand-ins): `test/unit/guide-pages.test.mjs`, and any test that loads these pages
- Test: `test/unit/signed-in-pages.test.mjs`

**Interfaces:**
- Consumes: `ForViewer`, `SignedInAs`, `SignOut`, `SIGNED_IN`, `buttonPrimary`.

- [ ] **Step 1: Write the failing tests.** Landing page, signed in: no `Create your account`, no sign-up form, no `href="/login"`, no `href="/signup"`; the card has the heading `Welcome back`, the `SignedInAs` sentence, one `Go to your dashboard` link, and under it `Not you?` with a sign-out form; the closing band has `SIGNED_IN.nextBlock` and one link. Signed out: the card and the band are as today. The two guides, signed in: no `An account is free`, and `Full exam days require` still follows while a plan is on sale; signed out: as today.
- [ ] **Step 2: Run** `node --test test/unit/signed-in-pages.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run -s test:unit`. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 4: The plans page

**Files:**
- Create: `app/pricing/PlanHeld.tsx`
- Modify: `app/pricing/page.tsx`
- Modify (stand-ins): `test/unit/pricing-servicing.test.mjs`, `test/unit/one-payment-screens.test.mjs`, `test/unit/about-page.test.mjs`
- Test: `test/unit/signed-in-pricing.test.mjs`

**Interfaces:**
- Consumes: `currentViewer` (Task 1); `accessFor(db, userId)` from `@/lib/billing/membership` (returns an entitlement with `full: boolean`); `serviceClient()` from `@/lib/exam/db`.
- Produces: `heldPlan: () => Promise<'signed_out' | 'free' | 'full' | 'unknown'>` (request-cached; `'unknown'` when the read throws) and `ForPlan({ signedOut, free, full, unknown }: Record<…, ReactNode>)` (async, draws the branch for `heldPlan()`).

- [ ] **Step 1: Write the failing tests.** `heldPlan`: `signed_out` with no viewer (and the database is not read), `free`, `full`, and `unknown` when `accessFor` rejects. The page, with a stand-in `ForPlan`: signed out is today's markup; `free` shows `Your current plan` in the Free card, no `href="/signup"`, and the Full access card unchanged; `full` shows `You have full access.` and `See your plan` → `/dashboard#your-plan`, no `Get full access`, no refund line under the button, and no action in the Free card; `unknown` shows `Go to your dashboard` in the Free card and `Get full access` still.
- [ ] **Step 2: Run** `node --test test/unit/signed-in-pricing.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run -s test:unit`. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: The built site

**Files:**
- Create: `test/web/signed-in.test.mjs`
- Modify: `README.md` (a short section, "What a signed-in reader is shown")

- [ ] **Step 1: Write the browser-tier test** with its own account, `firstpass-signed-in-test@mailinator.com` (`sessionFor`; no email is sent). Signed in, for `/`, the four guides, `/about`, `/privacy`, `/terms`, `/credits` and `/no-such-page`: no `href="/login"`, no `href="/signup"`, a `href="/dashboard"`, the account's email in the header, and `Cache-Control` containing `private` and `no-store`. `/login` and `/signup` answer 307 to `/dashboard`. The same pages with no cookie carry no `href="/dashboard"` and not the email.
- [ ] **Step 2: Build and run it alone.** `npm run -s build`, then `WEB_TEST_PORT=3187 node --env-file=/Users/logannye/dev/step1/.env.local --test-global-setup=./test/web/global-setup.mjs --test test/web/signed-in.test.mjs`. Expected: PASS.
- [ ] **Step 3: Compare signed out.** Capture the built site signed out and `diff -r` with `signed-in/before/`. Expected: no difference.
- [ ] **Step 4: Look at it.** Every page signed in and signed out, at 1280 px, 768 px and 375 px.
- [ ] **Step 5: Run every check** (`npm run -s test:unit`, `npx tsc --noEmit`, `npm test`, `npm run test:pixel`, the three safe web files) and commit.
