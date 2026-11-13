# The exam-day report: design

**Date:** 2026-11-13
**Status:** approved by Logan as written on 2026-11-13, the twelve choices under "Decisions"
included. A reviewer read the first draft against the code, and what it found is folded in.
The build follows `docs/superpowers/plans/2026-11-13-exam-day-report.md`.
**Decided by Logan:** the landing page no longer lists what firstpass lacks, and the gaps it
listed are to be closed (2026-11-13). The report shows totals only, not the answer to each
question (2026-11-13, his answer to that question).
**Everything else in this document is Claude's proposal** unless it says "Logan". The calls
that most deserve a look are numbered under "Decisions".

## Why

A student who finishes an exam day on firstpass has worked for up to eight hours and gets
nothing back. The last screen says the examination is complete, as the real one does. On the
real exam a result follows: the USMLE says results are "typically available two to four
weeks after your test date", as pass or fail. On firstpass nothing follows, on that screen or
anywhere else.

Until 2026-11-13 the landing page presented this as a question and an answer ("Why is there
no score at the end of an exam day?"). Logan took that list off the page because it
advertised its items as shortcomings, and asked that the real gaps be closed. This is the
first of them.

firstpass is positioned as an exact rehearsal of Step 1 test day (`docs/POSITIONING.md`).
So the report has two jobs: tell the student how they scored, and tell them how they ran
the day. The second is what a question bank cannot tell them, and it is what the test-day
guide already promises a full run teaches: "how long eight hours feels, when you want to
eat, and how you like to spend your breaks".

## What exists today

Read in the code, and counted in the live database, on 2026-11-13.

### What is stored

- An exam day is a row in `exam_sessions`. Each block the student opens is a row in `blocks`
  (`mode = 'exam'`, `exam_session_id`, `block_index` 1 to 14, `item_ids`, `started_at`,
  `deadline_at`, `ended_at`, `status`). Every answer is a row in `responses` (`block_id`,
  `item_id`, `chosen`, `marked`). A question's key and tags are in `items` (`answer`,
  `system`, `competency`, `disciplines`).
- So the answers and the tags a report needs are already stored. Not stored: the time spent
  on each question, and the moment a block was opened.
- A block's row is made when the browser asks for the block (`POST /api/block`), not when
  the block's clock starts. A block whose 30 minutes passed with nobody there has no row.
- The stored times need care. `started_at` is when the block's 30 minutes began on the clock
  (`app/api/block/route.ts` copies the day's `phase_started_at`), not when the student
  opened it. `deadline_at` is when they ran out. `ended_at` depends on who closed the block.
  Closed by the student or by the browser's timer, it is the moment of closing and never
  later than the deadline (`finalize_block_snapshot_atomic`). Closed by the clock with nobody
  there, it is the moment the day was next read, which can be hours later
  (`supabase/migrations/20260902030000_version_locked_exam_reconcile.sql`). The earlier of
  `ended_at` and `deadline_at` is the true end in both cases.
- Answers are saved as they are given and once more when the block is closed. A block the
  clock closed with nobody there keeps what had been saved.

### How a day ends

- The clock never stops (`lib/exam/session-core.js`). The day is a 5-minute tutorial,
  fourteen blocks of 30 minutes and a break allowance that starts at 55 minutes and grows by
  whatever the tutorial or a block leaves unused: eight hours in all. When a phase runs out
  with nobody there, the day moves on by itself. A break ends when the allowance is used up,
  and the next block's clock starts.
- A day is over when block 14 is closed, by the student or by the clock. Its status is then
  `completed`. For a student who walks away, that is exactly eight hours after they started.
- The exam screen offers no way to end a day early. "Return to Start Screen" is in the tools
  menu only in Study Mode (`js/tools.js`). The API has an `abandon` action that sets a day to
  `abandoned`, but no screen sends it, so the "Exam Session Ended" screen in `js/app.js` is
  never reached. While a day is running, opening the exam goes straight back into it
  (`routeExamSession()` in `js/app.js`), and the server refuses a study block
  (`app/api/block/route.ts`). A student who stops after block 5 therefore has a running day,
  and no Study Mode, until eight hours after they started.
- The day's own row cannot say which blocks were opened. `completed_block_count` counts
  blocks whose time has passed: a day nobody attended ends `completed` with a count of 14
  and no block rows at all (`test/unit/exam-session.test.mjs`). The `blocks` rows are the
  record of what was opened.
- In a `completed` day every block row is `ended`: a trigger closes any open block in the
  same transaction that moves the day on. In an `abandoned` day the block that was open is
  `abandoned`.
- A day whose time ran out with nobody there still says `tutorial`, `block` or `break` in
  the database until something reads it. `GET /api/exam-session` brings it up to date with
  `normalizeExamSession()` (`lib/exam/session.ts`).

### The screens

- The exam's last screen is drawn by `sessionMarkup()` in `js/app.js` (phase `completed`):
  "Examination Complete. All examination blocks have ended. Exam Mode does not show a score
  or item-level feedback." with one button, "Return to Start Screen". No test holds this
  wording today.
- `POST /api/block/[id]/end` returns a score and the answer key for a study block, and
  neither for an exam block. Its comment calls it "the ONLY endpoint where `answer` crosses
  to the browser".
- `app/dashboard/page.tsx` makes no query about past work. It has one button, "Open the
  exam".
- `items` has no row-level policy for signed-in users, on purpose: the browser cannot read
  it. The server reads it with the service role (`lib/exam/db.ts`) after it has checked who
  is signed in (`lib/supabase/server.ts`).

### Questions and their numbers

- A stored answer is a letter. `tools/seed-items.mjs` writes the bank file
  (`data/questions.js`) over the database rows that have the same ids and keeps no history.
  So an old answer can only ever be compared with today's key.
- A question's number has not always meant one question. On 2026-11-11, an hour before
  sign-up was opened (commit `f470cda`), the first 120 questions were all rewritten under
  their old numbers (commit `9297e86`), and 65 of them changed key letter.
- Since sign-up opened the bank has only grown, from 280 questions to 444. None of the 280
  has changed its stem, options or key (checked on 2026-11-13). The live database matches
  the bank file exactly (the unit tier's own check, run on 2026-11-13).
- `test/unit/questions.test.mjs` orders a question's options alphabetically, so rewording
  one option can move the letter of every option in it.
- A question that is taken out of the bank file stays in the database, still `live`: the
  seed tool only adds and overwrites. A question that has been answered cannot be deleted,
  because `responses.item_id` refers to it.

### Who holds answers today

- On 2026-11-13 at 17:24 UTC the live database held 21 accounts: 20 test accounts and one
  other. The one other had no exam day and no study block. The only exam day stored was a
  test account's, from 2026-09-03. So nobody has answers stored that the report would put
  to a new use.
- The privacy policy says answers are used to "score a study block". It also promises: "If a
  change affects how we use information we already hold about you, we will say so on the
  site or by email before it takes effect."

### Repeats

- Nothing remembers which questions a student has seen. Dealing 400 pairs of exam days with
  the production planner (`js/blockplan.js`) on the bank in `data/questions.js`, the second
  day repeated 177.5 of its 280 questions on average (range 164 to 195). The reviewer's own
  run of 400 pairs gave 177.1.

## Goals

1. A student whose exam day is over can open a report of that day from the dashboard, on a
   laptop or a phone.
2. The report says how they scored: questions correct out of questions given, for the day
   and for each block they opened, and by system, by discipline and by physician task.
3. The report says how they ran the day: clock time used in each block, questions left
   blank, blocks never opened, the breaks they took and the break time they left unused.
4. The report is honest about repeats: how many of the day's questions the student had been
   given before, and the score on the ones that were new to them.
5. The dashboard lists the student's exam days, newest first, each with its score and a link
   to its report.
6. A report stays right when the bank is edited afterwards.
7. Every sentence on the site that says an exam day ends with no score is rewritten in the
   same pull request as the report, as `docs/POSITIONING.md` requires when a gap closes.

## Not goals

- The answer to any question, a list of which questions were right or wrong, or
  explanations. (Logan: totals only.)
- A pass or fail call, a predicted score, a percentile, or a comparison with other
  students. firstpass has no data that ties its percent correct to the real exam's standard.
- A way to end an exam day early. (Claude's call; see "Decisions", 1.)
- A history of study blocks. Their data is stored the same way and the same function could
  summarise them; that is a later piece of work.
- Any change to how questions are chosen. Remembering what a student has seen is a separate
  project.
- Recording time per question.
- Sending the report by email.

## What would make it a failure even if it works

- The key, or whether a particular question was right, reaches the browser through the
  report.
- A number on the page that a student reads as "I would have passed".
- A percent for five blocks that looks like a percent for a whole day.
- A score that appears before the day is over: on the last screen, during a break, or on
  the dashboard while the day is still running.
- A report whose numbers move because a question was reworded after the day.
- A public page that again lists what firstpass lacks.

## Constraints

- Next.js 16.4.6. `AGENTS.md`: read `node_modules/next/dist/docs/` before writing any Next
  code.
- The answer key stays on the server. The service role is used only on the server, and only
  after the signed-in user has been looked up again.
- No new database table, column, function or policy, so no migration and no settings
  change. (See "Approaches".)
- Branch and pull request. Logan approves each merge.
- `docs/POSITIONING.md` governs the words. In particular: no promise of a result, and no
  list of what the product lacks.
- The privacy policy's promise of notice, quoted above, is kept.
- `/dashboard` and everything under it already require sign-in (`lib/supabase/proxy.ts`).
  Each page must still call `auth.getUser()` itself, as the dashboard does.
- The browser test tier (`npm run test:web`) sends four real emails a run. New tests there
  must send none, and the tier must not be run in a loop.

## Approaches

**A. Work it out when the page is opened (chosen).** The report page asks the database for
the day's blocks, answers and question tags, and a pure function turns them into the
numbers. Nothing new is stored.
- For: all the data is already there. No migration. If a key that was wrong is corrected,
  every report that used the question corrects itself. One function holds every rule, and
  it can be tested without a database.
- Against: an old answer is compared with today's key, so the report is only right while a
  question's right answer keeps its letter. That needs a rule for editing the bank and a
  gate that holds it. Both are in "A question keeps its right answer" below.

**B. Work it out once when the day ends and store it.** A new table holds one row per day.
- For: a report never changes, and the bank can be edited without the rule above.
- Against: a migration on the live database; a second copy of the truth that can disagree
  with the answers it came from; a write that has to happen however the day ends,
  including when the clock ends it with nobody there; and a report that stays wrong when a
  key is corrected, unless it is worked out again.

**C. A database function that returns the totals.** The key never leaves Postgres at all.
- For: the tightest boundary around the key.
- Against: a migration, rules written in SQL where the unit tier cannot test them, and a
  second pattern beside the one the block routes already use. The server already reads the
  key in `POST /api/block/[id]/end`; A adds no new exposure. C also compares with today's
  key, so it needs the same rule as A.

Not considered further: working it out in the browser (the browser must never hold the key)
and showing it on the exam's last screen (the day must end as the real one does).

## What the student sees

### The last screen of the exam (changed by one sentence and one link)

The heading and the first sentence stay. The second sentence and the controls become:

```
Examination Complete
All examination blocks have ended. As on test day, no score is shown here.
Your report is on your dashboard.

[ View your report ]   [ Return to Start Screen ]
```

"View your report" is a plain link to `/dashboard`.

### The dashboard (one new section)

Under the existing introduction and button:

```
Your exam days
  Today                In progress: block 6 of 14, on the clock until 6:40 PM    Open the exam
                       Its report will be here when the day is over.
  November 28, 2026    14 of 14 blocks opened    189 of 280 correct (68%)        View report
  November 21, 2026    5 of 14 blocks opened     61 of 100 correct (61%)         View report
  November 19, 2026    No block was opened
```

With no exam days yet the section is one line: "Your exam-day reports appear here." The
sentence in the "Exam day" description that says "no score at the end, as on the real exam"
is rewritten (see "Sentences that change").

### The report, at `/dashboard/exam-days/[id]`

A day in which every block was opened:

```
Exam day, November 28, 2026

189 of 280 correct    68%
All 14 blocks opened. 271 answered, 9 left blank.
This is your percent correct on this day's questions. It is not a predicted Step 1 result.

You had been given 112 of these questions before.
On the 168 that were new to you: 108 correct (64%).

How the day ran
  Block   Correct    Left blank   Clock time used   Break afterwards
  1       15 of 20   0            28:10 of 30:00    none
  2       14 of 20   1            30:00 of 30:00    6 min
  ...
  14      11 of 20   3            30:00 of 30:00
  Tutorial: 2 min. Breaks taken: 47 min. Break time left unused: 19 min.
  The day took 7 h 41 min of the 8 hours.

By system                              By discipline                By physician task
  Cardiovascular         14 of 22        Pathology     61 of 92       Patient Care: Diagnosis   41 of 62
  Human development       2 of 3         ...                          ...
  ...
A question can count under more than one discipline, and a few count under none.
```

A day the student left after block 5 differs in its head and in the foot of the table:

```
61 of 100 correct    61%
5 of 14 blocks opened. 96 answered, 4 left blank.
Blocks 6 to 14 were not opened, so their questions are not counted here. On test day, the
USMLE says an exam with an unopened block may not be scored.
This is your percent correct on this day's questions. It is not a predicted Step 1 result.

  ...
  5       12 of 20   2            30:00 of 30:00
  6 to 14 not opened
  Tutorial: 5 min. Breaks taken: 9 min.
  Your last block ended 2 h 44 min after the day began.
```

The sentence about the USMLE is the one the test-day guide already uses
(`app/step-1-test-day/page.tsx`), so the two pages say the same thing.

The page follows the dashboard's existing look. It must read well at 375 px wide: the
tables become stacked rows, and nothing scrolls sideways.

## What the numbers mean

One function owns these rules. Each is a test.

1. **Which days have a report.** A day that is over (`completed` or `abandoned`), that
   started on or after 2026-11-13 00:00 UTC, and that has at least one block that was opened
   and closed. The day is first brought up to date with `normalizeExamSession()`, so a day
   whose eight hours have run out is over even if the student never came back. A running
   day has no report and shows no score anywhere. The date is there because question
   numbers meant other questions before it (see "What exists today"); every day stored
   from before it belongs to a test account.
2. **Opened.** A block of the day was opened if it has a row in `blocks`. A block with no
   row was never opened: its questions were never chosen, and nothing about it is counted.
3. **Given.** A question was given if it is in an opened block whose status is `ended`.
   That includes a block the clock closed while the student was away. Time ran out on it,
   as it would on test day, and what was not answered is blank.
4. **Correct.** A given question is correct if its answer row's `chosen` equals the
   question's `answer`.
5. **Left blank.** A given question with no answer row, or with `chosen` empty, is blank. A
   blank is not correct, and it stays in the total, as on the real exam.
6. **Blocks not opened.** They are named by number in the head of the report and in the
   block table, wherever in the day they fall, with the guide's sentence about the real
   exam. The head always says how many of the 14 blocks were opened.
7. **A day ended through the API.** No screen can do this today. If a day is `abandoned`,
   the report covers its `ended` blocks, the block that was open is not counted, and the
   report says in a sentence that the day was ended during that block.
8. **Percent.** Whole percent, rounded half up, always printed beside the two counts it
   came from. A row with fewer than 10 questions shows its counts and no percent.
9. **System and physician task.** Each question has exactly one of each, so each table adds
   up to the questions given. Names come from `data/step1-spec.js`.
10. **Discipline.** A question carries none, one or several (`items.disciplines`; the keys
    and names are in `reference/step1-specifications.json`). Each row counts every question
    that carries it, so the rows add up to more than the total. The page says so.
11. **Seen before.** A given question was seen before if its id is in another block of this
    student, exam or study and of any status, that started before the block it is in and on
    or after the date in rule 1. If no question was seen before, the two lines about
    repeats are left out.
12. **Clock time used in a block.** From `started_at` to the earlier of `ended_at` and
    `deadline_at`. `started_at` is when the block's clock started, so time the student
    spent away before opening the block is part of it. The column is headed for what it is.
13. **Break after a block.** Only where the next block was also opened: that block's
    `started_at` minus this block's end as in rule 12. Otherwise the cell is empty. "Breaks
    taken" is the sum.
14. **Tutorial.** Block 1's `started_at` minus the day's `started_at`, if block 1 was
    opened. Otherwise the line leaves it out.
15. **Break time left unused, and the length of the day.** For a day in which every block
    was opened: `exam_sessions.break_milliseconds_remaining`, and the day's `ended_at`
    minus its `started_at`. The allowance grows when a block or the tutorial ends early, so
    the page prints time taken and time left, and never "of 55". For such a day the
    tutorial, the block times, the breaks and the break time left add up to eight hours,
    and a test holds that. For any other day the clock spent time with nobody there, so
    both figures are left out and the page says how long after the start the last opened
    block ended.
16. **A question that is missing.** If a given question has no row in `items`, the page
    fails with an error. It does not print a total it cannot stand behind.
17. **Dates and clock times** are shown in the reader's own time zone. Lengths of time need
    no zone.

## A question keeps its right answer

Approach A compares an old answer, which is a letter, with today's key. That is right only
while the right answer of a question is the same option at the same letter as on the day
the student answered. Today nothing holds that: an edit to the bank file overwrites the
database row, and rewording one option can re-letter the whole question.

**The rule.** Once a question is live, its right answer stays the same option at the same
letter under that question's id.

- Stems and wrong options may still be edited, as long as the right answer does not move.
- A change that would move the right answer to another letter, or put a different option in
  its place, makes a new question with a new id. The old id is retired: it leaves the bank
  file's live set, its row stays in the database with status `retired`, and it is never
  deleted, so the days that used it can still be scored. The planner already deals only
  `live` questions.
- Two changes are allowed in place, and each is recorded with the id, the date and the
  reason. A key that was wrong is corrected: the letter changes, and every report that used
  the question corrects itself, which is the behaviour wanted. The wording of the right
  answer is fixed without changing which option it is: the letter must not move.

**The gate.** A file in the repository records, for every live id, the key letter and the
wording of the option at that letter. A test in the unit tier fails when a recorded id's
letter or wording differs from the bank and no recorded change explains it, and when a
recorded id is gone from the bank without being listed as retired. The builder shows it
failing for each of the three cases: a right answer moved by re-lettering, a right answer
replaced, and a question dropped. The first recording is made from today's bank, and for
the 280 ids that existed when sign-up opened it must equal the bank at `f470cda`.

**The seed tool** learns to mark retired ids `retired`. Today it leaves them `live`.

**Where the rule is written.** In the README's section on the question set, next to the
other rules for editing the bank.

## The privacy page goes first

The report puts stored exam-day answers to a use the policy does not name, and the policy
promises to say so before a change that affects information already held takes effect.

- Today that affects nobody: no account other than a test account holds an exam day.
- To keep it so, the privacy page changes first, in its own small pull request, as soon as
  this design is approved: the purposes line names the exam-day report, and
  `LEGAL.effective` in `lib/site/legal.ts` moves to the day of that merge. From then on
  every exam day is taken under a policy that says what its answers are used for.
- Before the report itself is merged the builder counts again. If an account that is not a
  test account took an exam day before the privacy page changed, the report waits and the
  question of how that person is told goes to Logan. Sending anyone an email needs his yes.

## The pieces

In the order they are built. Each is its own pull request; the second and third may be one.

1. **The privacy page** (above).
2. **The bank rule and its gate** (above): the recorded file, the unit test, the seed
   tool's handling of retired ids, and the README's paragraph.
3. **The report.**
   - **The rules.** `lib/exam/report-core.js` with `lib/exam/report-core.d.ts`, written
     like `lib/exam/session-core.js` so that `test/unit/*.test.mjs` can `require` it. One
     function takes the day's row, its blocks, their answers, the tags and key of each
     question, and the student's other blocks, and returns the numbers above. It reads no
     database and no clock.
   - **The reading.** `lib/exam/report.ts`: one function that loads a finished day for a
     signed-in user and one that lists their days. Both use `serviceClient()` after
     `auth.getUser()`, and every query is filtered by that user's id. An id that is not a
     UUID, not this user's, or not a day with a report gives "not found".
   - **The pages.** `app/dashboard/page.tsx` gains the list.
     `app/dashboard/exam-days/[id]/page.tsx` is the report. Both are server-rendered, per
     user, and marked not to be indexed. Only the numbers and names reach the browser: no
     question ids, no stems, no options, no key.
   - **The last screen.** `sessionMarkup()` in `js/app.js`, phase `completed`, and the same
     link on the screen for phase `abandoned`.

## Sentences that change in the same pull request as the report

`docs/POSITIONING.md` says that when a gap closes, its sentence is rewritten the same day.
The builder searches the repository for every statement that an exam day has no score. On
2026-11-13 that search finds:

- `app/page.tsx`, the paragraph about exam day: "the day ends the way the real one does:
  without a score."
- `app/dashboard/page.tsx`: "no score at the end, as on the real exam."
- `app/step-1-test-day/page.tsx`, the sentence about firstpass: "eight hours on the clock,
  and no score at the end." The two sentences there about the real exam are true and stay.
- `js/app.js`: "Exam Mode does not show a score or item-level feedback."
- `docs/POSITIONING.md` (the proof point, the list under "The site", and "No promise of a
  result", which gains the words allowed for the report), `README.md`, and the entry in
  `docs/GO-LIVE.md` under "Not infrastructure, but a visitor will notice".

Each new sentence says what happens, in the present tense: the day ends as the real one
does, and the report is on the dashboard when it is over.

## How it is checked

Tests are written first and seen to fail.

- **Unit, exact values** (`test/unit/`): hand-built days with known keys. A full day; a day
  with blanks; a day left after block 5; a day with an unopened block in the middle; a
  block the clock closed, with an `ended_at` hours after its deadline; a day ended through
  the API with a block open; a day before the date in rule 1; questions with two
  disciplines and with none; a day with repeats and one with none; rounding at the half; a
  row under 10 questions; a given question missing from `items`. Each expected number is
  written out, so a rule that is wrong fails by a visible amount. For a full day the times
  add up to eight hours. For each of rules 3, 4, 5, 6, 11, 12 and 13, break the rule in the
  code once and see its test fail.
- **The bank gate** (`test/unit/`): shown failing for the three cases above, and passing on
  an edit to a stem and to a wrong option.
- **Against the built site and the real database** (`test/web/`, one new file with its own
  test user, in the manner of `test/web/block-api.test.mjs`): signed out, the report
  redirects to sign-in; another user's day is "not found"; a running day is "not found";
  a finished day shows the expected totals; and the page's HTML contains none of the day's
  question ids, no stem and no key. The last one is asserted on the response body. The file
  sends no email and removes the rows it makes.
- **The exam screen** (`test/launcher-flow.test.mjs`): the last screen has its heading, the
  link to the dashboard, and no number that could be a score.
- **The words** (`test/unit/positioning.test.mjs`): the landing page's new sentence; and the
  report page's source contains none of "pass", "fail", "predict" outside the one sentence
  that says what the number is.
- **By eye**, on a local build at 1280 px and 375 px, with screenshots of the dashboard and
  the report in the pull request.
- **Before the report is merged:** the count of accounts that hold an exam day, as under
  "The privacy page goes first".
- **After the merge:** the production gate. The report itself cannot be read on the live
  site by Claude, who does not sign in there; Logan opens one.

## Decisions

**Logan's**
- The landing page does not list what firstpass lacks; the gaps are closed instead.
- Totals only.

**Claude's, approved by Logan as written on 2026-11-13.** The first three came out of the
reviewer's check and change what gets built.

1. **No way to end an exam day early is added here.** A student who stops after block 5
   sees that day as in progress, and has no Study Mode, until eight hours after they
   started. The report is there after that and says 5 of 14 blocks were opened. That is how
   exam days work today; the report makes it visible. A control on the dashboard that ends
   the day at once would lift both limits. It is left out because it changes what an exam
   day is, which is a decision of its own, and it is first under "Later".
2. **A live question keeps its right answer, and a gate holds that.** Moving or replacing a
   right answer means a new question with a new number. The other way to keep reports right
   is to store each day's totals when the day ends (approach B).
3. **The privacy page changes first, in its own pull request.**
4. Days from before 2026-11-13 have no report. All of them belong to test accounts.
5. The report says in one sentence that its percent is not a predicted Step 1 result. This
   is a sentence about what something is not, on a signed-in page. It is there because a
   student who reads 68% as a pass and then fails is the worst outcome this page can cause.
6. The exam's last screen gains a sentence and a link pointing to the report. It still
   shows no score.
7. A block the clock closed while the student was away counts, with its blanks.
8. Blocks never opened are left out of the totals and named, with the guide's sentence.
9. The report says how many questions the student had been given before, and scores the
   new ones separately.
10. Nothing is stored; the report is worked out each time it is opened (approach A).
11. No percent on a row of fewer than 10 questions.
12. Study blocks stay out of this piece of work.

## Left to the builder

- The layout and type of the two pages, within the site's existing styles.
- The exact wording of each sentence, within `docs/POSITIONING.md`. Logan reads the words
  in the pull request.
- The shape of the file that records each question's right answer, and of the record of
  allowed changes.
- How dates are put into the reader's time zone.
- How many days the dashboard lists before it needs a second page.

## Later, and not part of this

- **Ending an exam day early.** A control on the dashboard, not on the exam screen, with a
  step to confirm. The API's `abandon` action exists and is tested, but it refuses a day
  whose stored phase is `block`, so the server needs a small change too. Rule 7 already
  gives such a day its report.
- A history of study blocks on the dashboard.
- Remembering what each student has seen, so that the planner prefers new questions. With
  today's bank a second day would still repeat at least 116 of its 280.
- A larger bank, explanations, and a physician's reading of the questions.
- What a phone gets: the second gap the landing page used to name. The report page is the
  first part of it, because it reads on a phone.
