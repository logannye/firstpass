# The daily dashboard: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement
> this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After sign-in a student lands on a dashboard that says what to do today, how they
are doing and where they are weak, from answers already stored.

**Architecture:** Worked out on each request, as the exam-day report is. The rules are a
pure module, `lib/exam/progress-core.ts`, beside `report-core.ts` and sharing its
definitions. `lib/exam/progress.ts` reads one student's rows with the service client.
`app/dashboard/page.tsx` renders it, each section failing on its own.

**Tech stack:** Next.js 16 (read `node_modules/next/dist/docs/` before writing Next code),
React 19, Tailwind 4, Supabase, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-13-study-dashboard-design.md`

## Global constraints

- Three pull requests, merged in this order, each on Logan's yes: the privacy page; the
  index; the dashboard. The dashboard is a draft until the privacy page is in.
- No question id, stem, option or key on the page or in its response.
- No count of any kind for an exam day that is still running.
- A percent is shown only for ten or more given (`MIN_FOR_PERCENT`), rounded by `percentOf`.
- Only blocks started on or after `REPORTS_START` are read.
- Every query on `blocks`, `exam_sessions` carries the student's id; `responses` and
  `items` are read only for blocks that came out of such a query.
- No public page states the size of the bank.
- Test first; a test that passes at once is proven by breaking the rule. `npm test`, the
  type check and the build pass before a pull request is opened.
- The full web tier is never looped: it sends four real emails a run. A web test file is
  run alone.
- Applying a migration to the live database needs Logan's yes.

## Review focus

1. A student with thousands of answers: every read is paged (`readAll`, `inPieces`).
2. A question first met in an abandoned block, then answered in a finished one: counts
   nowhere in the headline figures. Test in Task 3.
3. A block of an exam day that is still running: not counted, and its questions are not
   "new". Test in Task 3.
4. A question whose row is missing from `items`: the figures throw and the page shows
   that section as unavailable, with the way into the exam still there. Tests in Tasks 3
   and 5.
5. A study block open since last week: the Today row says the day it was started. Test in
   Task 5.

---

### Task 1: the privacy page names the use (its own pull request)

**Files:** modify `app/privacy/page.tsx`, `lib/site/legal.ts` (`effective`, only if the
merge day is not November 13, 2026), `test/unit/legal.test.mjs`.

- [ ] Test: the policy says "show you how you are doing across your blocks and exam days:
      your answers counted over time and by subject". See it fail.
- [ ] Add the clause to the "To run the service" item. See it pass. Unit tier green.
- [ ] Branch `site/privacy-names-the-dashboard`, pull request, not merged.

### Task 2: the index (its own pull request)

**Files:** create `supabase/migrations/20261113000000_blocks_by_user.sql`; modify whichever
unit test lists the migrations, if one does.

- [ ] `create index if not exists blocks_user_started on blocks (user_id, started_at);`
- [ ] Unit tier green. Pull request. It says: not applied to the live database.

### Task 3: the rules

**Files:** create `lib/exam/progress-core.ts`, `test/unit/progress-core.test.mjs`.

**Interfaces (produces):**

```ts
export type ProgressBlock = {
  id: string; mode: 'study' | 'exam'; status: string; size: number; item_ids: string[];
  started_at: string; ended_at: string | null; deadline_at: string | null;
  dayOver: boolean;            // exam blocks: is the day over; study blocks: true
};
export type LiveItem = { id: string; system: string; disciplines: string[] | null };
export type SubjectRow = Tally & { key: string; state: 'scored' | 'few' | 'none' };
export type WeekRow = Tally & { weekStart: string };          // 'YYYY-MM-DD', a Monday, UTC
export type RecentBlock = { id: string; endedAt: string; size: number; correct: number; given: number };
export type Progress = {
  started: boolean;                 // some first attempt has been counted
  allTime: Tally; last7Days: Tally; newToYou: number;
  weeks: WeekRow[];                 // at most 8, oldest first, only weeks with something given
  bySystem: SubjectRow[]; byDiscipline: SubjectRow[];
  recent: RecentBlock[];            // at most 8, newest first
};
export function buildProgress(input: {
  blocks: ProgressBlock[]; answers: AnswerRow[]; items: ItemRow[]; live: LiveItem[];
  order: { systems: string[]; disciplines: string[] }; now: number;
}): Progress;
```

Tests, one behaviour each, written and seen failing before the code (design rules in
brackets): finished blocks of both modes count and abandoned and open ones do not [1]; an
exam block counts only when its day is over [1]; a blank is given and not correct, and a
row with nothing chosen is a blank [2]; a question given twice counts once, by its first
block in order of start, ties by id [3]; a question first met in an abandoned block never
counts [3]; a recent block's score includes its repeats [4]; an exam block ends at the
earlier of its stamp and its deadline, and the last 7 days is 168 hours back from `now`
[5]; new to you leaves out questions in any block of any status and counts only live ones
[6]; a retired question stays in the totals [7]; no percent under ten [8]; weakest first,
then more given, then outline order, then the few, then not started [9]; blocks before
`REPORTS_START` are ignored [10]; weeks start on Monday in UTC, add up to all time, and
only the last eight are kept [11]; a question with two disciplines counts in both and one
with none in neither; a question missing from `items` throws.

- [ ] Write the tests; see them fail. Write `buildProgress`; see them pass.
- [ ] Break each rule once and see a test fail (a script in the scratchpad, as for the
      report).

### Task 4: the reading

**Files:** create `lib/exam/progress.ts`; modify `lib/exam/report.ts` (export `pageOf`,
`answersOf`, `questionsOf`).

```ts
export type OpenBlock = { size: number; startedAt: string; answered: number };
export async function loadProgress(db: Db, userId: string, now?: number):
  Promise<{ progress: Progress; open: OpenBlock | null }>;
```

Reads, all paged: the student's blocks since `REPORTS_START`; their exam days' status,
bringing a running one up to date as `report.ts` does; answers for finished blocks; the
key and subjects of every question in them; every live question's id and subjects; and
for an open study block, how many of its answers have a letter.

- [ ] Covered by Task 5's page test against the real database.

### Task 5: the page

**Files:** modify `app/dashboard/page.tsx`; create `components/site/Progress.tsx` if the
page passes 250 lines; create `test/web/dashboard.test.mjs`; modify
`test/unit/report-premises.test.mjs` (the privacy sentence of Task 1).

Sections and their words are the design's "What the student sees". Full exam days sat come
from `listExamDays`: a listed day with a report in which `opened === blockCount`.

Page test, as two accounts of its own, rows written through the admin API and removed
afterwards: a new account sees "Start with 10 questions." and "Your numbers appear here
after your first block."; an account with two finished study blocks sees its all-time
line, its subject rows and its recent blocks, to the digit; a question repeated in the
second block is not counted twice; an open block from two days ago shows "Resume your
block" and its day; no question id, stem or key is in the response; the other account's
numbers are not; nothing scrolls sideways at 375 px.

- [ ] Write the page test; see it fail. Build the page; see it pass.
- [ ] Break it on purpose: drop the owner filter; count every attempt; count an open block.

### Task 6: the start screen takes a size

**Files:** modify `js/app.js` (where the launcher is rendered); `test/launcher-flow.test.mjs`.

- [ ] Test: `/exam?size=10` opens the start screen with 10 selected; `?size=7` is ignored.
      See it fail, then pass. The dashboard's first button links to `/exam?size=10`.

### Task 7: words, checks, pull request

- [ ] `docs/GO-LIVE.md`: the entry that says a study block's score is not kept.
      `README.md`: a section, "The daily dashboard".
- [ ] `npm test`, type check, build, the page test alone, leftover rows counted.
- [ ] Time the dashboard for a test account holding 2,000 and 5,000 answers.
- [ ] Pull request, a draft until Task 1 is merged.
