# Findability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make firstpass's public pages answer the test-day questions a student asks a search engine or an AI assistant, and say unmistakably what firstpass is.

**Architecture:** Pure builders under `lib/site/` (structured data, sitemap entries, the assistants' index, the Bing notifier's request) feed thin routes and pages under `app/`. Two new guides and an About page reuse the existing frames. Every new string about the exam is sourced from a USMLE page read on 2026-11-16.

**Tech Stack:** Next.js 16.4.6 App Router (read `node_modules/next/dist/docs/` before touching a file convention), React 19, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-16-findability-design.md`

## Global Constraints

- `docs/POSITIONING.md` binds every word: no "official", no rank ("best", "only", "leading"), no result or score promise, no count of questions or users, no invented praise, no other product by name, no exclamation mark, calm second person.
- Public pages never state the size of the bank and never list what firstpass lacks.
- "Simulation" and "practice exam" may appear in a guide's `description` and in one sentence of the rehearsal guide; nowhere else.
- A statement about the exam must match a USMLE page read the day it is written. Sources read 2026-11-16: `usmle.org/step-exams/step-1`, `usmle.org/test-delivery-software-updates-place-step-1`, `usmle.org/test-delivery-software-updates-step-2-ck-and-step-1-coming-may-2026`, `usmle.org/exam-resources/step-1-materials`, `usmle.org/exam-resources/step-1-materials/step-1-sample-test-questions`, `nbme.org/examinees/self-assessments`.
- `/sample` and `/exam` are linked with a plain `<a>`, never the router's `Link`.
- No file under `app/`, `components/` or `tools/` retypes a `POSITIONING` string; they read it.
- Files inside `lib/` import each other with the `.ts` ending, so Node can run the unit tests.
- Never push to `main`; stage files by name; commit messages end with the co-author line.

## Review Focus

- A page rendered while new purchases are paused (`billingOffersLive()` false) must not state a price or link to `/pricing`: structured data, About, the assistants' index and the plans description all follow the switch.
- A value containing `<` inside structured data must not be able to close its `<script>` tag.
- A guide's date must be a real calendar date; a malformed one must fail a test, not print "Invalid Date".
- The Bing notifier must submit only addresses on the site's own host, and must refuse to run against a host that is not `https`.
- The sitemap, `robots.txt`, canonical links and the assistants' index must name one host.

---

### Task 1: What firstpass is, as structured data

**Files:**
- Create: `lib/site/structured-data.ts`, `components/site/JsonLd.tsx`, `test/unit/structured-data.test.mjs`
- Modify: `app/page.tsx` (replace the inline `STRUCTURED_DATA` and `<script>`)

**Interfaces:**
- Produces: `ALTERNATE_NAMES = ['FirstPass', 'FirstPass MD']`; `type ShownOffer = 'none' | 'capped' | 'one_payment'`; `siteGraph(siteUrl: string, offer: ShownOffer): object`; `jsonLdText(data: object): string`; `<JsonLd data={object} />`.

- [ ] Write `test/unit/structured-data.test.mjs`: `siteGraph('https://x.test', 'none')` has exactly the node types `WebSite`, `Organization`, `WebApplication`; all three carry `name: 'firstpass'` and `alternateName: ALTERNATE_NAMES`; the application has `applicationCategory: 'EducationalApplication'`, an `EducationalAudience` of medical students, `about.name: 'USMLE Step 1'`, a `disambiguatingDescription` naming the host and saying it is independent, and exactly one offer `{ name: 'Free', price: '0', priceCurrency: 'USD' }`. With `'one_payment'` a second offer has `price: String(LEGAL.payments.onePaymentUsd)`; with `'capped'`, `String(LEGAL.payments.priceUsd)`. No node has `aggregateRating`, `review` or a count. `jsonLdText({ a: '</script>' })` contains no `<`. `app/page.tsx` calls `siteGraph(` and no longer holds a literal `'@type'`.
- [ ] Run `node --test test/unit/structured-data.test.mjs`. Expected: FAIL, module not found.
- [ ] Implement the builders and the component; wire the landing page with `siteGraph(SITE_URL, billingOffersLive() ? shownOffer() : 'none')`.
- [ ] Run the file again, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 2: Dates on the guides

**Files:**
- Modify: `lib/site/guides.ts`, `components/site/Guide.tsx`, `app/step-1-exam-screen/page.tsx`, `app/step-1-test-day/page.tsx`, `app/sitemap.ts`, `lib/site/structured-data.ts`, `test/unit/guides.test.mjs`, `test/unit/structured-data.test.mjs`
- Create: `lib/site/sitemap.ts`

**Interfaces:**
- Consumes: `jsonLdText`, `<JsonLd>` (Task 1).
- Produces: every guide has `checked: 'YYYY-MM-DD'` (`examScreen` and `testDay`: `'2026-11-12'`, the day their statements were sourced); `longDate(iso: string): string` in `lib/site/guides.ts` (`'2026-11-12'` → `'November 12, 2026'`, throws on anything that is not a real date); `guideGraph(guide: Guide, siteUrl: string): object` (`Article` with `headline`, `description`, `dateModified`, `about`, `publisher` and `isPartOf` ids, plus a two-step `BreadcrumbList`); `GuidePage` takes `guide: Guide`; `guideMetadata` adds `modifiedTime: guide.checked` to `openGraph`; `sitemapEntries(live: boolean, siteUrl: string): { url: string; priority: number; lastModified?: string }[]`.

- [ ] Tests first: `longDate` exact values and three throws (`'2026-02-30'`, `'11/12/2026'`, `''`); every guide's `checked` is a real date not after today; `guideGraph` exact `dateModified` and breadcrumb; `sitemapEntries` gives a guide its `checked` as `lastModified` and gives no other page one; the frame prints "Checked against what the USMLE publishes on" with a `<time dateTime>`; the metadata test expects `modifiedTime`.
- [ ] Run. Expected: FAIL.
- [ ] Implement.
- [ ] Run the two files, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 3: The 2026 changes guide

**Files:**
- Create: `app/step-1-2026-changes/page.tsx`
- Modify: `lib/site/guides.ts` (`changes2026`), `lib/site/url.ts`, `app/page.tsx`, `components/site/SiteChrome.tsx`, `test/unit/guides.test.mjs`

**Interfaces:**
- Produces: `GUIDES.changes2026 = { path: '/step-1-2026-changes', title: 'Step 1 changes in 2026: 14 blocks of 30 minutes', description, link: 'What changed in 2026', short: 'The 2026 changes', checked: '2026-11-16' }`.

- [ ] Tests first, in `guides.test.mjs`: the page states the current format from `POLICY` (blocks, minutes, questions, break, tutorial, hours) and the earlier one as the USMLE states it (7 blocks, 60 minutes, up to 40, at least 45 minutes, 15-minute tutorial, at most 280 in both); it links to `https://www.usmle.org/step-exams/step-1`; the existing loops (title length, canonical, sitemap, landing and footer links, limits, materials link) now cover it.
- [ ] Run. Expected: FAIL.
- [ ] Write the page in the guide frame; add the path to the indexed list; add its links.
- [ ] Run, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 4: The full-rehearsal guide

**Files:**
- Create: `app/step-1-practice-exam/page.tsx`
- Modify: `lib/site/guides.ts` (`fullRehearsal`), `lib/site/url.ts`, `app/page.tsx`, `components/site/SiteChrome.tsx`, `test/unit/guides.test.mjs`

**Interfaces:**
- Produces: `GUIDES.fullRehearsal = { path: '/step-1-practice-exam', title: 'Step 1 practice exam: a full test-day rehearsal', description, link: 'A full rehearsal, step by step', short: 'A full rehearsal', checked: '2026-11-16' }`.

- [ ] Tests first: the search words are in `GUIDES.fullRehearsal.description` (`/practice exam/`, `/simulation/`); the word-ban test now reads guide descriptions separately (they may say "simulation") and strips exactly one sentence of this page, which must appear once: "You may have seen it called a full-length practice exam or a test-day simulation."; the page states the day from `POLICY`; it links to the test-day guide, the exam-screen guide, the USMLE materials and `nbme.org/examinees/self-assessments`.
- [ ] Run. Expected: FAIL.
- [ ] Write the page; add path and links.
- [ ] Run, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 5: About, and the plans page's own description

**Files:**
- Create: `app/about/page.tsx`, `test/unit/about-page.test.mjs`
- Modify: `lib/site/url.ts`, `lib/site/pricing-copy.ts` (`plansDescription(offer)`), `app/pricing/page.tsx`, `lib/site/structured-data.ts` (`aboutGraph`), `components/site/SiteChrome.tsx` (footer link), `test/unit/structured-data.test.mjs`

**Interfaces:**
- Produces: `plansDescription(offer: FullAccessOffer): string` (110 to 160 characters, names USMLE Step 1 and the offer's price sentence); `aboutGraph(siteUrl: string): object` (`AboutPage` + breadcrumb).

- [ ] Tests first: the About page rendered with offers on states the shown offer's price sentence and links to `/pricing`; rendered with offers off it does neither; it names the operator through `<Operator />` and the contact address; it passes the guides' word bans; it never says "physician". `plansDescription` fits and carries the price for both offers.
- [ ] Run. Expected: FAIL.
- [ ] Implement.
- [ ] Run, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 6: The assistants' index and the Bing notifier

**Files:**
- Create: `lib/site/llms.ts`, `app/llms.txt/route.ts`, `lib/site/indexnow.ts`, `public/<key>.txt`, `tools/indexnow.mjs`, `test/unit/llms.test.mjs`, `test/unit/indexnow.test.mjs`
- Modify: `package.json` (script `indexnow`)

**Interfaces:**
- Produces: `llmsText(siteUrl: string, offer: ShownOffer): string`; `INDEXNOW_KEY` (32 hex characters); `indexNowRequest(siteUrl: string, urls: string[]): { endpoint: 'https://api.indexnow.org/indexnow'; body: { host, key, keyLocation, urlList } }` (throws unless `siteUrl` is `https` and every url is on its host).

- [ ] Tests first: `llmsText` opens with `# firstpass`, carries the tagline, the independence sentence, one line per guide with its absolute address and description, the About and sample lines, the price only when an offer is shown, and every address on the one host; `indexNowRequest` exact body, and throws for `http://`, for a foreign host and for an empty list; `public/${INDEXNOW_KEY}.txt` exists and holds the key.
- [ ] Run. Expected: FAIL.
- [ ] Implement. The script reads `<site>/sitemap.xml`, prints what it will send, and sends only with `--send`.
- [ ] Run, then `npm run -s test:unit`. Expected: PASS.
- [ ] Commit.

### Task 7: Built-site tests and the written record

**Files:**
- Modify: `test/web/findable.test.mjs`, `test/web/site.test.mjs`, `docs/POSITIONING.md` ("Search", "Words"), `README.md` (the pages meant to be found), `docs/GO-LIVE.md` (the notifier beside the Search Console item)

- [ ] Extend the web tests: the three new pages are indexed, canonical and public; `/llms.txt` is `text/plain` on the sitemap's host; the key file is served; every guide carries one `Article` with its date; each guide links to another guide.
- [ ] `npm run -s build`, then run `test/web/findable.test.mjs` and `test/web/site.test.mjs` alone. Expected: PASS.
- [ ] Update the three documents.
- [ ] `npm test`. Expected: PASS.
- [ ] Commit.
