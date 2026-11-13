# Exam-Day Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A student whose exam day is over opens a report of it from the dashboard: totals only, how the day ran, and how many questions were repeats, worked out from what is already stored.

**Architecture:** Three pull requests, in the design's order. First the privacy page names the new use. Then a recorded file and a unit test hold every live question's right answer at its letter, and the seed tool refuses a bank that breaks that. Then the report: one pure module holds every rule, a loader reads the rows with the service role after the user has been looked up, two server-rendered pages show the numbers, and the exam's last screen points to them.

**Tech Stack:** Next.js 16.4.6 (App Router, server components), React 19, TypeScript 7, Tailwind 4, Supabase (Postgres through PostgREST), Node 24's test runner, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-13-exam-day-report-design.md`, approved by Logan as written on 2026-11-13. Its rules are cited below as "rule 1" to "rule 17".

## Global Constraints

- Read `node_modules/next/dist/docs/` before writing Next code (`AGENTS.md`). Page props are Promises: `params: Promise<{ id: string }>`.
- No new table, column, function or policy. No migration. No settings push.
- The key stays on the server. No question id, stem, option or key is in the response body of either page.
- A running day shows no score anywhere.
- Words follow `docs/POSITIONING.md`: no promise of a result, no list of what the product lacks, no bank size on a public page. The report says once: "This is your percent correct on this day's questions. It is not a predicted Step 1 result."
- Runtime dependencies stay exactly the five in `package.json`; `test/unit/legal.test.mjs` holds that.
- Each pull request is its own branch from `origin/main`. Files are staged by name. Nothing is merged without Logan's yes for that pull request.
- `npm run test:web` sends four real emails a run and is never looped. The new web test file is run alone, sends none, uses its own `firstpass-…-test@mailinator.com` accounts and removes its rows.
- `tools/seed-items.mjs` is not run against the live database in this work.
- `docs/GO-LIVE.md` is edited on the documents branch (pull request #45) and, for the one entry the design names, in the report's pull request. The other two pull requests leave it alone, so the three do not collide.
- One departure from the design: the rules are a single TypeScript file, `lib/exam/report-core.ts`, not `report-core.js` with a `.d.ts`. The compiler checks it, and the unit tier imports it directly, as it already imports `lib/site/positioning.ts`.

## Review Focus

Five things the design implies and its own list of checks does not exercise. Each is pinned by a test in the task named.

1. **A reader west of UTC opens a day that began in their evening.** The date on the page is theirs, not the server's. Task 5, `formatInstant`.
2. **A question given twice in one day** (a bank smaller than a day recycles). Both showings count in the total, and the second counts as seen before. Task 4.
3. **An answer row that does not belong:** for a question not in its block, for a block of another day, or with a letter the question has no option for. The first two are not counted; the third is answered and not correct. Task 4.
4. **A student with more blocks than one database page holds** (1,000 rows). Seen-before reads all of them. Task 4, `readAll`.
5. **A day whose report cannot be worked out** (a given question is gone from `items`). The dashboard still renders, with "Open the exam", and says that day's report cannot be shown; the report page fails with an error and prints no total. Task 7, the web test.

---

## Files

| File | Pull request | Responsibility |
| --- | --- | --- |
| `app/privacy/page.tsx`, `test/unit/legal.test.mjs` | 1 | The purposes line names the report |
| `tools/right-answers.mjs` | 2 | The check, the recorder and the retirement plan: pure functions and a small command line |
| `data/right-answers.json` | 2 | For every live id, the key letter and the wording at that letter; allowed changes; retired ids |
| `test/unit/right-answers.test.mjs` | 2 | The gate |
| `tools/seed-items.mjs`, `test/unit/seed-items.test.mjs`, `test/unit/questions.test.mjs`, `README.md` | 2 | The seed tool refuses and retires; the rule is written down |
| `lib/exam/report-core.ts`, `test/unit/report-core.test.mjs` | 3 | Every rule of the report, with no database and no clock |
| `lib/exam/report-words.ts`, `lib/site/local-time.ts`, `lib/exam/report-labels.ts`, `components/site/LocalTime.tsx`, `test/unit/report-words.test.mjs` | 3 | Lengths of time, block numbers, dates in the reader's zone, names of the subjects |
| `lib/exam/report.ts` | 3 | Reading a user's days and one finished day |
| `app/dashboard/page.tsx`, `app/dashboard/exam-days/[id]/page.tsx`, `test/web/exam-report.test.mjs` | 3 | The list and the report |
| `js/app.js`, `css/overviews.css`, `test/launcher-flow.test.mjs` | 3 | The exam's last screen |
| `app/page.tsx`, `app/step-1-test-day/page.tsx`, `docs/POSITIONING.md`, `README.md`, `docs/GO-LIVE.md`, `test/unit/positioning.test.mjs` | 3 | Every sentence that said an exam day has no score |

---

## Pull request 1: the privacy page

Branch `site/privacy-names-the-exam-day-report`.

### Task 1: The purposes line names the report

**Files:** Modify `app/privacy/page.tsx` (the `how-we-use-it` list); Test `test/unit/legal.test.mjs`.

**Interfaces:** Consumes the test file's own `says(src, re, what)` and `PRIVACY`. Produces nothing later tasks use.

- [ ] **Step 1: Write the failing test** in `test/unit/legal.test.mjs`:

```js
test('the policy names the exam-day report among the uses of your answers', () => {
  says(PRIVACY, /score a study block, and show you a report of an exam day when it is over: your answers counted by block and by subject, and how you used the clock\./,
    'that exam-day answers are used for the report');
});
```

- [ ] **Step 2:** Run `node --test test/unit/legal.test.mjs`. Expected: this test fails with "the page no longer says".
- [ ] **Step 3:** Change the first item of the list to: `To run the service: sign you in, resume a block or exam day you left, score a study block, and show you a report of an exam day when it is over: your answers counted by block and by subject, and how you used the clock.`
- [ ] **Step 4:** Run `npm run -s test:unit` and `npx next typegen && npx tsc --noEmit`. Expected: no failure.
- [ ] **Step 5:** `LEGAL.effective` in `lib/site/legal.ts` is `'November 13, 2026'`, which is today. It stays if the merge is today. The pull request says: on any later day the date is changed to that day before the merge.
- [ ] **Step 6:** Commit `app/privacy/page.tsx` and `test/unit/legal.test.mjs`; push; open the pull request.

---

## Pull request 2: a live question keeps its right answer

Branch `bank/right-answer-keeps-its-letter`.

### Task 2: The record and the check

**Files:** Create `tools/right-answers.mjs`, `data/right-answers.json`, `test/unit/right-answers.test.mjs`.

**Interfaces — Produces:**

```js
// A bank is the array in data/questions.js. A record is the parsed JSON file.
export function rightAnswerOf(question)            // -> { answer: 'C', text: '…' }; throws if no option carries the key letter
export function checkRightAnswers({ bank, record }) // -> string[]; empty when the bank agrees with the record
export function recordNewQuestions({ bank, record }) // -> { record, added: string[] }; adds ids the record lacks, never changes an entry
export function planRetirement({ bankIds, retiredIds, liveDbIds }) // -> { retire: string[], unexplained: string[] }
export function digestOf(first, ids)                // -> sha256 hex of JSON.stringify(ids.map((id) => [id, first[id].answer, first[id].text]))
export function loadBank(file)  export function loadRecord(file)
```

The record file:

```json
{
  "_note": "The right answer of every question that has been live. The rule and the commands are in README.md, 'The question set'.",
  "first":   { "q01": { "answer": "C", "text": "…" } },
  "changes": [ { "id": "q17", "date": "2026-12-01", "kind": "key-corrected", "reason": "…", "answer": "B", "text": "…" } ],
  "retired": [ { "id": "q18", "date": "2026-12-01", "reason": "…" } ]
}
```

`first` is written once for an id and never edited. `changes` holds the two changes the design allows in place; each entry is the state after it, and the state before it is the previous change for that id or `first`. `kind` is `key-corrected` (the letter differs from before, and so does the wording: the same wording at a new letter is a moved answer) or `right-answer-reworded` (the same letter, new wording). The file ships with `changes` and `retired` empty.

`checkRightAnswers` reports, in words that name the id:
- a recorded id that is gone from the bank and not in `retired`;
- an id in `retired` that is still in the bank, or that was never recorded, or with no `date` or `reason`, or listed twice;
- a recorded id whose key letter differs from the expected one (`first` with its changes applied);
- a recorded id whose wording at that letter differs from the expected one;
- a bank id with no entry in `first` (the message gives the command that records it);
- a change with no `id`, `date` or `reason`, an unknown `kind`, an id never recorded, or one that breaks its kind's condition above.

- [ ] **Step 1: Write the failing tests** on a three-question bank built in the test (`s1` key B "Beta", `s2` key A "Alpha", `s3` key C "Gamma") and its record. Each expects an exact outcome:

```js
test('an edit to a stem, and to a wrong option, passes', …)               // assert.deepEqual(problems, [])
test('a right answer moved by re-lettering fails', …)                      // options of s1 re-sorted, key now 'A': one problem, matches /s1.*moved from B to A/
test('a right answer replaced fails', …)                                   // s1 option B now "Delta": one problem, matches /s1.*B.*"Beta".*"Delta"/
test('a question dropped from the bank fails', …)                          // bank without s3: one problem, matches /s3.*not listed as retired/
test('a dropped question that is listed as retired passes', …)             // []
test('a retired id that is still in the bank fails', …)
test('a question that was never recorded fails and names the command', …)  // matches /s4.*tools\/right-answers\.mjs --record/
test('a corrected key passes when it is recorded with a reason', …)        // bank key A, change {kind:'key-corrected', answer:'A', text:'Alpha2'} -> []
test('re-lettering recorded as a corrected key still fails', …)            // same wording at the new letter -> matches /same wording at a new letter/
test('a reworded right answer passes when recorded, and fails if the letter moved', …)
test('a change with no reason fails', …)
test('recording adds new ids and never changes an entry', …)               // an edited s1 stays as first recorded; added equals ['s4']
test('the plan for the database retires what is listed and names what is not', …)
// planRetirement({ bankIds:['a','b'], retiredIds:['c'], liveDbIds:['a','b','c','d'] }) deepEquals { retire:['c'], unexplained:['d'] }
```

- [ ] **Step 2:** Run `node --test test/unit/right-answers.test.mjs`. Expected: every test fails, the module is missing.
- [ ] **Step 3:** Implement `tools/right-answers.mjs`. Run directly, `node tools/right-answers.mjs` prints the problems and exits 1 if there are any; `--record` adds the missing ids to `data/right-answers.json` and prints them. There is no flag that rewrites an existing entry.
- [ ] **Step 4:** Run the tests. Expected: pass.
- [ ] **Step 5:** Make the first recording: `node tools/right-answers.mjs --record`. Expected: 444 ids added.
- [ ] **Step 6: Pin the recording.** Add to the test file, with the three values computed once by a throwaway script and written in as literals:

```js
test('the bank agrees with the record of right answers', () => {
  assert.deepEqual(checkRightAnswers({ bank: loadBank(), record: loadRecord() }), []);
});
test('the first 280 recordings are the bank as it was when sign-up opened (commit f470cda)', () => {
  assert.equal(digestOf(record.first, idsFrom(1, 280)), '<sha256 of the same triples read from `git show f470cda:data/questions.js`>');
});
test('the recordings made on 2026-11-13 for q281 to q444 have not been edited', () => {
  assert.equal(digestOf(record.first, idsFrom(281, 444)), '<sha256 from the bank at 49f370f>');
});
```

`idsFrom(a, b)` gives `q01` … `q99`, `q100` …. The pull request shows the command that produced each digest from the named commit.

- [ ] **Step 7: Show the gate failing on the real bank,** once for each of the design's three cases, by editing `data/questions.js` in the working tree, running `node --test test/unit/right-answers.test.mjs`, reading the failure, and undoing the edit: a question's options re-sorted with its key moved; the text of a right answer replaced; a question deleted. After each, `git diff --exit-code data/questions.js` must print nothing. The three failure messages go in the pull request.
- [ ] **Step 8:** Commit the three files.

### Task 3: The seed tool refuses and retires, and the rule is written down

**Files:** Modify `tools/seed-items.mjs`, `test/unit/questions.test.mjs`, `README.md` ("The question set"); Create `test/unit/seed-items.test.mjs`.

**Interfaces:** Consumes `checkRightAnswers`, `planRetirement`, `loadBank`, `loadRecord` from Task 2.

- [ ] **Step 1: Write the failing test** `test/unit/seed-items.test.mjs`. It starts an `http.createServer` on a free local port that records every request and answers as PostgREST would, and runs the tool as a child process with `NEXT_PUBLIC_SUPABASE_URL` set to that server, a dummy key, and `--bank <file> --record <file>` pointing at fixtures written to a temporary folder. Three tests:
  - a bank that breaks the rule: exit code 1, the problem is on stderr, and the server saw no request;
  - a record that lists `s3` as retired: the server saw `PATCH /rest/v1/items?id=in.(s3)` with body `{"status":"retired"}` after the `items` upsert, and the upsert's rows are all `status: 'live'` and do not include `s3`;
  - the database still holds a live id that the bank lacks and the record does not retire: exit code 1, and stderr names that id.
- [ ] **Step 2:** Run it. Expected: fail (the tool takes no such flags and makes no such request).
- [ ] **Step 3:** Change `tools/seed-items.mjs`: read `--bank` and `--record` (defaults `data/questions.js`, `data/right-answers.json`); run `checkRightAnswers` first and exit 1 with the problems before any request; after the `items` upsert read `items?select=id&status=eq.live`, call `planRetirement`, send the one `PATCH` for `retire` if it is not empty, and exit 1 naming `unexplained` if it is not empty.
- [ ] **Step 4:** Run `node --test test/unit/seed-items.test.mjs`. Expected: pass.
- [ ] **Step 5:** In `test/unit/questions.test.mjs`, beside the test that the database matches the bank, add one that is skipped the same way without the environment: the ids with `status = 'retired'` in the database are exactly the ids in the record's `retired`.
- [ ] **Step 6:** In `README.md`, at the end of "The question set", add "### Editing a question that is live": the rule; what may be edited freely; the two changes allowed in place and how each is recorded; that anything else is a new question with a new id and the old id retired, never deleted; the two commands; and that the unit tier and the seed tool both refuse otherwise. It states no reason beyond the one in the design: a stored answer is a letter, compared with today's key.
- [ ] **Step 7:** Run `npm run -s test:unit`. Expected: no failure. Commit by name; push; open the pull request.

---

## Pull request 3: the report

Branch `exam/day-report`.

### Task 4: The rules

**Files:** Create `lib/exam/report-core.ts`, `test/unit/report-core.test.mjs`.

**Interfaces — Produces:**

```ts
export const REPORTS_START = '2026-11-13T00:00:00.000Z';
export const MIN_FOR_PERCENT = 10;
export type DayRow    = { id: string; status: string; block_count: number; started_at: string; ended_at: string | null; break_milliseconds_remaining: number };
export type BlockRow  = { id: string; block_index: number; status: string; item_ids: string[]; started_at: string; deadline_at: string; ended_at: string | null };
export type AnswerRow = { block_id: string; item_id: string; chosen: string | null };
export type ItemRow   = { id: string; answer: string; system: string; competency: string; disciplines: string[] | null };
export type SeenBlock = { id: string; started_at: string; item_ids: string[] };
export type Tally       = { correct: number; given: number; percent: number | null };
export type CategoryRow = Tally & { key: string };
export type BlockLine   = { index: number; correct: number; given: number; blank: number; usedMs: number; allowedMs: number; breakAfterMs: number | null };
export type DaySummary  = { opened: number; blockCount: number; total: Tally };
export type ExamDayReport = {
  startedAt: string; blockCount: number; opened: number;
  notOpened: number[];              // block numbers with no row, ascending
  endedDuring: number | null;       // a day ended through the API: the block that was open
  total: Tally & { answered: number; blank: number };
  repeats: { seenBefore: number; fresh: Tally } | null;
  blocks: BlockLine[];              // the ended blocks, in order
  tutorialMs: number | null; breaksMs: number;
  fullDay: { breakLeftMs: number; dayMs: number } | null;
  lastBlockEndedAfterMs: number;
  bySystem: CategoryRow[]; byCompetency: CategoryRow[]; byDiscipline: CategoryRow[];
};
export type Order = { systems: string[]; competencies: string[]; disciplines: string[] };
export function percentOf(correct: number, given: number): number | null;
export function isOver(day: DayRow): boolean;
export function hasReport(day: DayRow, blocks: BlockRow[]): boolean;
export function summarizeDay(input: { day: DayRow; blocks: BlockRow[]; answers: AnswerRow[]; items: ItemRow[] }): DaySummary;
export function buildReport(input: { day: DayRow; blocks: BlockRow[]; answers: AnswerRow[]; items: ItemRow[]; seenBlocks: SeenBlock[]; order: Order }): ExamDayReport;
export function readAll<T>(page: (from: number, to: number) => Promise<T[]>, size?: number): Promise<T[]>;
```

Decisions the signatures leave open:
- `percentOf` is `given < 10 ? null : Math.floor((200 * correct + given) / (2 * given))`: whole numbers only, half up.
- Given questions are those of blocks whose status is `ended`. `opened` counts every block row.
- Seen before looks through `seenBlocks` and the day's own blocks together, by id, and counts a block only if it is another block, started earlier than the block in hand, and on or after `REPORTS_START`.
- `fullDay` is set only when the day is `completed` and every one of its `block_count` blocks has an `ended` row.
- A break is the next opened block's `started_at` minus this block's end, never below zero, and `null` when the next block has no row.
- Category rows follow `order`; a key not in it comes last, by name; a row nobody was given is left out. Systems and tasks add up to the total. Disciplines count every question that carries them.
- A given question with no `ItemRow` throws an `Error` naming it (rule 16). `summarizeDay` throws the same.
- `readAll` asks for `[0, size-1]`, `[size, 2*size-1]` … until a page comes back short; `size` defaults to 1000.

- [ ] **Step 1: Write the failing tests.** Fixtures: 300 questions `t001` … `t300`; question *n* has key `'ABCDE'[n % 5]`, system `['cardiovascular','gastrointestinal','multisystem'][n % 3]`, task `['medical-knowledge','patient-care-diagnosis'][n % 2]`, and disciplines none when `n % 4 === 0`, `pathology` and `physiology` when `n % 4 === 1`, `pathology` otherwise. A day starts at `2026-11-20T15:00:00.000Z`. Each test and what it asserts:

```js
// percentOf: rule 8
[[25,40,63],[189,280,68],[61,100,61],[108,168,64],[1,40,3],[3,40,8],[125,1000,13],[5,10,50],[0,10,0],[10,10,100]]  // each equals
[[1,8],[9,9],[0,0]]                                                                                                  // each is null

// one block of t001..t020: t001-t012 answered with the key, t013-t018 with a wrong letter,
// t019 has no answer row, t020 has a row with chosen null. Rules 3, 4, 5, 9, 10.
total        -> { correct: 12, given: 20, percent: 60, answered: 18, blank: 2 }
bySystem     -> [ {key:'cardiovascular',correct:4,given:6,percent:null}, {key:'gastrointestinal',correct:4,given:7,percent:null}, {key:'multisystem',correct:4,given:7,percent:null} ]
byCompetency -> [ {key:'medical-knowledge',correct:6,given:10,percent:60}, {key:'patient-care-diagnosis',correct:6,given:10,percent:60} ]
byDiscipline -> [ {key:'pathology',correct:9,given:15,percent:60}, {key:'physiology',correct:3,given:5,percent:null} ]

// the same day with three other blocks to look through. Rule 11.
//   a study block from 2026-11-19 holding t001-t005 and t030; an exam block from 2026-11-10
//   holding t006-t010; a block that started after this one holding t011
repeats -> { seenBefore: 5, fresh: { correct: 7, given: 15, percent: 47 } }
//   and with no other block: repeats === null

// a day left after block 5 (t001..t100). Correct per block 13, 12, 12, 12, 12; blanks 0, 0, 1, 1, 2.
//   Block 1 starts at +5:00 and ends at +33:10. Block 2 starts at +39:10 and runs its 30 minutes.
//   Block 3 starts at +72:10; blocks 4 and 5 start the second the one before ends.
//   Block 5's ended_at is three hours after its deadline. Rules 6, 12, 13, 14, 15.
opened 5; notOpened [6,7,8,9,10,11,12,13,14]; endedDuring null
total -> { correct: 61, given: 100, percent: 61, answered: 96, blank: 4 }
blocks[0] -> { index: 1, correct: 13, given: 20, blank: 0, usedMs: 1_690_000, allowedMs: 1_800_000, breakAfterMs: 360_000 }
blocks[1].breakAfterMs 180_000; blocks[2].breakAfterMs 0; blocks[4].usedMs 1_800_000; blocks[4].breakAfterMs null
tutorialMs 300_000; breaksMs 540_000; fullDay null; lastBlockEndedAfterMs 9_730_000

// a day of five blocks with rows for 1, 2 and 4 only
notOpened [3,5]; blocks[1].breakAfterMs null; and with no row for block 1: tutorialMs null

// a day ended through the API during block 2 (status 'abandoned', block 2's row 'abandoned'). Rule 7.
opened 2; endedDuring 2; total.given 20; blocks.length 1; hasReport true

// hasReport. Rule 1.
false for status 'break'; false for started_at '2026-11-12T23:59:59.999Z'; true for '2026-11-13T00:00:00.000Z';
false when no block is 'ended'

// a full day driven through lib/exam/session-core.js: the tutorial is finished after 2 minutes,
// every block is ended 25 minutes in, every break is ended after 3 minutes. Block rows are made
// from the engine's own phase times. Rule 15.
tutorialMs 120_000; breaksMs 39 * 60_000; fullDay -> { breakLeftMs: 89 * 60_000, dayMs: 391 * 60_000 }
fullDay.breakLeftMs === the engine's breakRemainingMs
tutorialMs + sum(usedMs) + breaksMs + fullDay.breakLeftMs === 8 * 3_600_000

// Review Focus 2: block 2 of a day holds t001 again
total.given 40; repeats.seenBefore 1
// Review Focus 3: an answer for t250 (not in the block) with its key, an answer for another day's
// block, and t001 answered 'Z'
total -> the first fixture's, with correct 11 and answered 18
// rule 16: the items list lacks t007
assert.throws(() => buildReport(…), /t007/); assert.throws(() => summarizeDay(…), /t007/)
// Review Focus 4: a page function over 2,300 rows
(await readAll(page, 1000)).length === 2300; the page function was asked for [0,999], [1000,1999], [2000,2999]
```

- [ ] **Step 2:** Run `node --test test/unit/report-core.test.mjs`. Expected: fail, the module is missing.
- [ ] **Step 3:** Implement `lib/exam/report-core.ts`, in erasable TypeScript only (no enums, no parameter properties), with no imports.
- [ ] **Step 4:** Run the tests. Expected: pass. Run `npx tsc --noEmit`.
- [ ] **Step 5: Break each rule once** and see its test fail, then undo: rule 3 (count `abandoned` blocks as given), 4 (compare without regard to the key), 5 (leave blanks out of `given`), 6 (drop `notOpened`), 11 (ignore the start date of the other block), 12 (use `ended_at` alone), 13 (a break after the last opened block). The pull request lists the seven failures.
- [ ] **Step 6:** Commit.

### Task 5: Words, time and names

**Files:** Create `lib/exam/report-words.ts`, `lib/site/local-time.ts`, `lib/exam/report-labels.ts`, `components/site/LocalTime.tsx`, `test/unit/report-words.test.mjs`.

**Interfaces — Produces:**

```ts
// lib/exam/report-words.ts
export function clockWords(ms: number): string;        // 1_690_000 -> '28:10'; 1_800_000 -> '30:00'
export function spanWords(ms: number): string;         // 0 -> 'none'; 20_000 -> 'under 1 min'; 360_000 -> '6 min'; 9_730_000 -> '2 h 42 min'; 28_800_000 -> '8 h'
export function blockNumbers(numbers: number[]): string; // [6..14] -> '6 to 14'; [3] -> '3'; [3,6..14] -> '3 and 6 to 14'; [2,3,5,7..14] -> '2, 3, 5 and 7 to 14'
export function tallyWords(t: Tally): string;          // '14 of 22 (64%)'; with no percent '2 of 3'
// lib/site/local-time.ts
export function formatInstant(iso: string, kind: 'date' | 'time', timeZone?: string): string; // 'November 28, 2026'; '6:40 PM'
// lib/exam/report-labels.ts: read from reference/step1-specifications.json, keys that start with '_' left out
export const LABELS: { systems: Record<string, string>; competencies: Record<string, string>; disciplines: Record<string, string> };
export const ORDER: Order;
// components/site/LocalTime.tsx ('use client')
export function LocalTime(props: { iso: string; kind: 'date' | 'time' }): JSX.Element; // <time dateTime>; UTC text from the server, the reader's zone once the page is live
```

- [ ] **Step 1: Write the failing tests** with the values in the comments above, and:

```js
// Review Focus 1
assert.equal(formatInstant('2026-11-28T03:30:00.000Z', 'date', 'America/Los_Angeles'), 'November 27, 2026');
assert.equal(formatInstant('2026-11-28T03:30:00.000Z', 'date', 'UTC'), 'November 28, 2026');
assert.equal(formatInstant('2026-11-28T02:40:00.000Z', 'time', 'America/New_York'), '9:40 PM');
// the names are the ones the exam screen and the database use
assert.deepEqual(LABELS.systems, labelsOf(STEP1_SPEC.systems));          // data/step1-spec.js
assert.deepEqual(LABELS.competencies, labelsOf(STEP1_SPEC.competencies));
for (const q of bank) for (const d of q.disciplines ?? []) assert.ok(LABELS.disciplines[d], d);
```

- [ ] **Step 2:** Run. Expected: fail. **Step 3:** Implement. `LocalTime` uses `useSyncExternalStore` with a server snapshot in UTC (the time kind adds " UTC") and a client snapshot in the reader's zone, so nothing is mismatched when the page comes alive. **Step 4:** Run the unit tier and the type check. **Step 5:** Commit.

### Task 6: The reading

**Files:** Create `lib/exam/report.ts`.

**Interfaces:** Consumes Task 4's functions and types, Task 5's `ORDER`, and `normalizeExamSession`, `examSessionSnapshot`, `ExamSessionRow` from `lib/exam/session.ts`. **Produces:**

```ts
export type DayListRow =
  | { kind: 'running'; id: string; startedAt: string; phase: 'tutorial' | 'block' | 'break'; blockIndex: number; blockCount: number; phaseDeadlineAt: string }
  | { kind: 'report'; id: string; startedAt: string; opened: number; blockCount: number; total: Tally }
  | { kind: 'empty'; id: string; startedAt: string; opened: number }
  | { kind: 'unavailable'; id: string; startedAt: string };
export async function listExamDays(db: Db, userId: string, now?: number): Promise<DayListRow[]>;          // newest first, at most 12
export async function loadExamDayReport(db: Db, userId: string, dayId: string, now?: number): Promise<ExamDayReport | null>;
```

Decisions:
- Every query on `exam_sessions` and `blocks` carries `.eq('user_id', userId)`. `responses` are read only for block ids that came from such a query, `items` only for ids in those blocks.
- A day whose status is `tutorial`, `block` or `break` is passed through `normalizeExamSession` first, and the row it returns is the one used.
- `loadExamDayReport` returns `null` for an id that is not a UUID, a day that is not this user's, a day that is still running after that, and a day for which `hasReport` is false. It lets a thrown rule-16 error through.
- `listExamDays` reads days that started on or after `REPORTS_START`. A day whose summary throws becomes `unavailable`, and the error is written to the server log.
- Seen-before reads the user's blocks that started on or after `REPORTS_START` and before the day's last block, through `readAll`.

This task has no unit test of its own: its queries are checked against the real database in Task 7's web test (another user's day, a running day, the totals, repeats, a broken day).

- [ ] **Step 1:** Implement. **Step 2:** `npx tsc --noEmit`. **Step 3:** Commit with Task 7.

### Task 7: The pages

**Files:** Modify `app/dashboard/page.tsx`; Create `app/dashboard/exam-days/[id]/page.tsx`, `test/web/exam-report.test.mjs`.

**Interfaces:** Consumes Tasks 4 to 6.

- [ ] **Step 1: Write the failing web test,** one file, two accounts of its own (`firstpass-exam-report-test@mailinator.com`, `firstpass-exam-report-other-test@mailinator.com`). With the service role it writes, for the first account: a study block from an hour before the day holding five of block 1's questions; a finished day of two opened blocks; a running day; and a finished day whose one block lists a question id that is not in `items`. The finished day: block 1 starts 5 minutes in and ends at 33:10, with 15 answers that match the key (those five among them), 3 that do not, one answer row with nothing chosen and one question with no row; block 2 starts 6 minutes later and its `ended_at` is three hours after its deadline, with 10 answers that match and 10 that do not. It then asserts, on the text of the response with tags and comments removed:

```js
// signed out
GET /dashboard/exam-days/<id>, no cookie         -> 307 to /login…
// the owner
GET /dashboard/exam-days/<id>                    -> 200, and the text has, in order or anywhere:
  '25 of 40 correct', '63%', '2 of 14 blocks opened', '38 answered, 2 left blank',
  'Blocks 3 to 14 were not opened', 'may not be scored',
  'It is not a predicted Step 1 result.',
  'You had been given 5 of these questions before.', '20 correct (57%)',
  '28:10 of 30:00', '30:00 of 30:00', '6 min', 'Tutorial: 5 min', 'Breaks taken: 6 min',
  'Your last block ended 1 h 9 min after the day began.'
// nothing of the questions, on the raw body, scripts included
no id of the 40; no first 40 characters of any of their stems; no text of any of their right answers; no '"answer"'; no '"chosen"'
// the other account
GET the same address with the other cookie       -> 404
// the running day
GET /dashboard/exam-days/<running id>            -> 404
// the dashboard, as the owner
200; 'Your exam days'; '2 of 14 blocks opened'; '25 of 40 correct (63%)'; 'In progress'; 'Open the exam';
the running day's row carries no 'correct'; the broken day's row says its report cannot be shown
// the broken day
GET /dashboard/exam-days/<broken id>             -> 500
// an id that is not a UUID
GET /dashboard/exam-days/not-an-id               -> 404
```

It removes every row it wrote in `after`, and `forgetHistory` already clears both accounts at the start.

- [ ] **Step 2:** Build and run that file alone: `npm run build && node --env-file=.env.local --test-global-setup=./test/web/global-setup.mjs --test test/web/exam-report.test.mjs`. Expected: fail, the page does not exist.
- [ ] **Step 3:** Write the report page: `metadata` with `robots: { index: false, follow: false }`; `createClient()` and `auth.getUser()`, then `redirect('/login')`; `loadExamDayReport`, then `notFound()` on `null`; the page laid out as in the design's "What the student sees", the block table as stacked rows under the `sm` width, no sideways scroll at 375 px. Every word of the report is in this one file.
- [ ] **Step 4:** Add "Your exam days" to the dashboard under the existing button, from `listExamDays`, inside a `try` so that a failure to read the list leaves the rest of the dashboard standing and says the list could not be shown. With no days: "Your exam-day reports appear here." Rewrite the "Exam day" description (Task 9 has the sentence). The `Delete account` link stays as `test/unit/legal.test.mjs` matches it.
- [ ] **Step 5:** Build and run the web file again. Expected: pass. Run it once more to see that it cleans up after itself.
- [ ] **Step 6:** Commit Tasks 6 and 7.

### Task 8: The exam's last screen

**Files:** Modify `js/app.js` (`sessionMarkup`, the `completed` branch and the one after it), `css/overviews.css`, `test/launcher-flow.test.mjs` (two tests added at the end of the file, where the other open change to that file does not reach).

- [ ] **Step 1: Write the failing tests.** The first runs the tutorial and block 1 as the existing Exam Mode test does, wraps `S1.api.endBlock` in the page so that its answer says the day is `completed`, ends the block, and asserts on `.sessionComplete`:

```js
assert.match(text, /Examination Complete/);
assert.match(text, /All examination blocks have ended\. As on test day, no score is shown here\./);
assert.match(text, /Your report is on your dashboard\./);
assert.equal(await page.getAttribute('.sessionComplete a[href="/dashboard"]', 'href'), '/dashboard');
assert.equal((await page.textContent('.sessionComplete a[href="/dashboard"]')).trim(), 'View your report');
assert.equal(await page.isVisible('.sessionComplete [data-session-action="return"]'), true);
assert.doesNotMatch(text, /\d/, 'no number that could be read as a score');
```

The second sends the page a session whose phase is `abandoned` and asserts the heading "Exam Session Ended", the same link, and no digit.

- [ ] **Step 2:** Run `npm run -s test:flow`. Expected: the two new tests fail.
- [ ] **Step 3:** Change the markup to the design's words. "View your report" is an `<a class="sessionPrimary" href="/dashboard">`; "Return to Start Screen" becomes `class="sessionSecondary"`; both sit in a `div.sessionActions`. Add the three rules to `css/overviews.css`, with the white-on-black scheme's colours beside the existing ones.
- [ ] **Step 4:** Run `npm test`. Expected: no failure. **Step 5:** Commit.

### Task 9: The sentences

**Files:** Modify `app/page.tsx`, `app/dashboard/page.tsx`, `app/step-1-test-day/page.tsx`, `docs/POSITIONING.md`, `README.md`, `docs/GO-LIVE.md` (the one entry), `test/unit/positioning.test.mjs`.

- [ ] **Step 1: Write the failing tests** in `test/unit/positioning.test.mjs`:

```js
test('no page says an exam day has no score, now that it has a report', () => {
  for (const [file, src] of [landing, dashboard, testDayGuide]) {
    assert.doesNotMatch(flat(src), /without a score|no score at the end/, file);
  }
  assert.match(flat(landing), /with no score on the last screen\. When the day is over, your dashboard has its report: how many you got right, block by block and subject by subject, and how you used the clock\./);
});
test('the report promises no result: the words appear only in the sentence that says what the number is', () => {
  const rest = flat(reportPage).replace('It is not a predicted Step 1 result.', '');
  assert.doesNotMatch(rest, /pass|fail|predict/i);
});
```

- [ ] **Step 2:** Run. Expected: fail. **Step 3:** Write the sentences:
  - Landing: "…your place is saved if you close the tab, and the day ends the way the real one does, with no score on the last screen. When the day is over, your dashboard has its report: how many you got right, block by block and subject by subject, and how you used the clock."
  - Dashboard: "Eight hours on the clock. The last screen shows no score, as on the real exam, and the day's report is here when it is over."
  - Test-day guide, the sentence about firstpass: "…eight hours on the clock, and a last screen with no score on it. When the day is over, your dashboard has its report. Run it once…". The two sentences there about the real exam stay.
  - `docs/POSITIONING.md`: proof point 4; the entry under "The site" and the paragraph after it, which now names one gap; and "No promise of a result", which gains: the report gives percent correct on that day's questions, always beside the two counts it came from, and says once that it is not a predicted Step 1 result; it is called "your report", never a result, and never set against a passing mark.
  - `README.md`: the two sentences at lines 22 and 84.
  - `docs/GO-LIVE.md`: the entry "An exam day ends without a score…" under "Not infrastructure, but a visitor will notice" is replaced by what is true now.
- [ ] **Step 4:** Search once more: `grep -rn -i "no score\|without a score\|does not show a score" app components lib js docs README.md`. Every hit is either about the real exam, about the last screen, or history in `docs/`. **Step 5:** Run `npm test` and the type check. **Step 6:** Commit.

### Task 10: Before the pull request opens

- [ ] `npm test`, `npx next typegen && npx tsc --noEmit`, `npm run build`: no failure.
- [ ] The web file alone, once more, against the final build.
- [ ] By eye at 1280 px and at 375 px, the dashboard and the report, from the built site: nothing scrolls sideways, the block table stacks, the three tables read.
- [ ] Count again who holds an exam day (the read-only count used for the design). If an account that is not a test account took an exam day before the privacy page changed, the report waits and the question goes to Logan.
- [ ] A fresh reviewer reads the branch against the design and this plan.
- [ ] Open the pull request, with the seven rule-break failures, the count, and what Logan has to open himself after a merge: one report on the live site.
