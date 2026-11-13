# The dashboard a student opens every day: design

**Date:** 2026-11-13
**Status:** proposed, not approved. Nothing is built. A reviewer that had not seen the work
read the first draft against the code; what it found is folded in, and the six questions it
raised are answered under "Decisions" as Claude's calls.
**Decided by Logan (2026-11-13):** after sign-up or sign-in a student lands on the
dashboard, and it should show at a glance what a student tracks while studying for Step 1
each day. The bank will grow, gradually, to thousands of practice questions.
**Also decided by Logan (2026-11-13, on reading the first version):** the headline figures
count first attempts only; blanks count against every percent; a student may give a test
date, and it is optional; and the dashboard is a high-level, at-a-glance summary of how the
student is performing on question sets, with the other key figures that guide preparation
for exam day.
**Everything else in this document is Claude's proposal** unless it says "Logan". The calls
that most deserve a look are numbered under "Decisions".

## Why

A first-year student who signs up lands on the dashboard at once (there is no confirmation
email). It says "Ready when you are.", has one button, "Open the exam", an empty list of
exam days, and two paragraphs describing the modes. The button leads to the exam's start
screen, where the choice is between an eight-hour day and a study block.

That student will not sit eight hours on the first day, and nothing tells them a
ten-question block is the place to start. When they finish that block, its score is shown
once and never again. The dashboard they come back to the next day is the same page with
nothing on it. Every answer they gave is stored; none of it is shown.

A student studying for Step 1 asks three things each day: what do I do today, how am I
doing, and where am I weak. The dashboard should answer them in that order.

## What exists today

Read in the code on 2026-11-13, by Claude and then by the reviewer.

- Sign-up (`app/signup/actions.ts`) signs the new student in and redirects to `/dashboard`.
  Sign-in goes to the page the student was asked to sign in for, and to `/dashboard`
  otherwise.
- A study block is a row in `blocks` (`mode = 'study'`, `size` 10, 20, 30 or 40, `seconds`,
  `item_ids`, `status`, `started_at`, `ended_at`). Exam-day blocks are in the same table
  with `mode = 'exam'`.
- Answers are rows in `responses` (`block_id`, `item_id`, `chosen`, `marked`,
  `updated_at`). A row is not an answer: a blank that was submitted, and a question that
  was only marked, have a row with `chosen` empty, and a block nobody finished by hand has
  rows only for the questions that were touched. An answer is a row whose `chosen` is set.
- Each question (`items`) carries one system, one physician task, its key, and a list of
  disciplines that can hold several or none. 22 questions of today's bank have none.
- **A study block's clock runs in the browser.** It counts down while the tab is open and
  is kept in the browser's storage (`js/timer.js`). The server stores when the block
  started, the seconds allowed, and when the request to end it arrived. So the time a
  student used on a study block is not stored, and `ended_at - started_at` can be days.
- **A study block can stay open for ever.** Only ending it or abandoning it, from the exam
  screen, changes its status. Nothing on the server ends one whose time has run out, and
  while it is open the student cannot start an exam day.
- **No score is stored.** A study block's score is worked out against the key when the
  block ends, shown once, and not kept.
- The exam's start screen opens with the student's last block size selected, and 40 for a
  student who has never chosen one (`js/launcher.js`).
- `lib/exam/report-core.ts` already holds the rules the exam-day report uses: what counts
  as given, as correct and as left blank; `percentOf`; `MIN_FOR_PERCENT` (10); and
  `REPORTS_START` (2026-11-13 00:00 UTC), before which answers are not comparable with
  today's key. `lib/exam/report.ts` reads one student's rows with the service client, every
  query carrying that student's id, because a student's own session cannot read `items`,
  where the keys are.
- Since #48 a live question keeps its right answer at its letter, so an old answer can be
  scored against today's key.
- Three limits that a bank of thousands turns from notes into work:
  1. Both places that deal a block read the whole bank in one request, and one answer holds
     at most 1,000 rows (`app/api/block/route.ts`, `max_rows`). Past 1,000 the rest is
     dropped without an error, and which 1,000 come back is not fixed.
  2. Nothing remembers which questions a student has been given, so a block is dealt
     without regard to what they have seen.
  3. No index covers all of a student's blocks. The one index on `blocks.user_id` holds
     only blocks that are open.

## Goals

1. A new student knows what to do first, and it takes about fifteen minutes.
2. A returning student sees, without a click, how much they have done, how they are scoring
   and which subjects are weakest.
3. One click starts or resumes today's work.
4. Every number is one the student could check by counting, and none is shown before there
   is enough behind it to mean something.

## Not goals

- The answer to each past question, or a review of missed questions. Logan chose totals only
  for the exam-day report; this follows it.
- A study plan or schedule. The pace line in section 2 is arithmetic, not a plan.
- Time per question, or time used on a study block. Neither is stored (see "What exists
  today").
- A layout of the exam itself for a phone. The dashboard page does fit a phone.

## What would make it a failure even if it works

- A predicted Step 1 score, a pass likelihood, or a percentile against other students.
  Nothing here supports one.
- A percent that rises because the student has seen the questions before.
- Streaks, badges or anything that rewards opening the site over learning.
- Any count for an exam day that is still running.
- A question, an option or a key on the page or in its response.

## Constraints

- No public page states the size of the bank. The dashboard is signed-in only, and see
  decision 3.
- The privacy policy promises to name a new use of stored answers before it takes effect.
- The dashboard must stand when its numbers cannot be read: the way into the exam matters
  more than the numbers.
- The exam-day report's words and rules are not changed by this.

## Approaches

**A. Work it out on each request, from the rows already stored** (chosen). The dashboard
reads the student's finished blocks and their answers and counts them, as the exam-day
report does. No count is stored (the exam date is the one new thing kept), the rules live in one tested module beside the
report's, and a correction to a rule corrects every number at once. Its cost grows with the
student and with the bank. Each visit reads the student's blocks, their answers in pieces,
the keys and subjects of the questions they have met in pieces, and the id of every live
question for "New to you". For a student with 5,000 answers and a bank of 3,000 that is
some tens of requests. Whether that is fast enough is measured before merging, not
assumed. It needs the index named above.

**B. Keep running totals.** A row per student and subject, updated when a block ends. The
dashboard is one small read however much the student has done. But the totals are a second
copy of the truth: a corrected key, a retired question or a changed rule means rebuilding
them, and a missed update is a wrong number nobody sees. It is the right second step, and
only once A is measurably slow.

**C. Count in the database, in one SQL function.** Fast and with no second copy, but the
rules would then live in SQL and in TypeScript, and the report's rules are tested in
TypeScript.

A is chosen because it is the report's approach, already built and reviewed, and because
the numbers stay correct by construction while the rules are still being settled. The
design says when to move to B.

## What the student sees

Top to bottom. On a phone each section is full width and the tables stack, as the report's
do.

### 1. Today

One heading, one sentence and one main button, chosen by where the student is:

| Where the student is | Heading and button |
| --- | --- |
| An exam day is running | "Your exam day is running." Says the block or break, as the list of exam days does now, and no count. Button: "Open the exam" |
| A study block is open | "You have a block open." Says its size, the day it was started and how many questions have an answer saved. Button: "Resume your block" |
| Has never finished a block | "Start with 10 questions." About fifteen minutes. Button: "Start a 10-question block" |
| Otherwise | "Ready when you are." Button: "Start a study block" |

The first row that applies is the one shown. Beside the button, quieter: "Sit a full exam
day" (not shown while a block or a day is open). Every button leads to the exam's start
screen, as today. The ten-question button opens it with 10 selected, not 40; see decision 4.

### 2. Your exam date (optional)

A student who has given a test date sees one line: "Step 1 in 143 days. 2,140 questions
are still new to you: about 15 a day." The pace is the questions new to them divided by the
days left, rounded up, and is left out when either is zero. A student who has not given a
date sees a quiet link, "Add your exam date", and nothing else; nothing on the dashboard
depends on it. The date is set, changed or removed on a small page of its own,
`/account/exam-date`, linked from this line and the footer. A date in the past shows "Your
exam date has passed" with the link to change it, and no pace.

### 3. How you are doing

Three figures in a row.

- **All time:** "312 of 480 correct (65%)": correct of the questions given, and the
  percent when there are at least ten.
- **Last 7 days:** the same.
- **New to you:** one count, the questions in the bank the student has not yet been given.

Under them, **week by week**: for each of the last eight weeks in which the student
finished a block, the questions given for the first time and the percent correct, as a row
of small bars with the numbers beside them. A week with fewer than ten shows its counts and
no bar. It answers "am I improving", which a single percent cannot. Weeks run Monday to
Sunday in UTC until the page is live in the browser, and are labelled by their first day.

And one line on rehearsal: "Full exam days sat: 2. Latest: 71%, on March 3." A full day is
one in which all fourteen blocks were opened. It links to that day's report. With none: "You
have not sat a full exam day yet."

Before the first finished block this section is one sentence: "Your numbers appear here
after your first block."

### 4. By subject

A table, weakest first: subject, correct of given, percent, and a bar. Two views, by system
and by discipline, with system shown first. A subject with fewer than ten questions given
shows its counts and no percent or bar, and sorts below those that have one. A subject with
none given is listed last, as "not started". Only subjects the bank has a live question for
are listed.

A question with several disciplines counts in each of them, and one with none counts in no
row, as in the exam-day report. The discipline view says so in one line: its rows do not add
up to the total.

### 5. Recent blocks

The last eight finished study blocks, newest first: the date it ended, its size, and correct
of given. A block that was abandoned is not listed. There is no time column: see decision 5.

### 6. Your exam days

As it is today, unchanged.

### What goes

The two paragraphs that describe the modes. Section 1 does their work, and the start screen
of the exam still describes both.

## What the numbers mean

1. **Which blocks count.** Finished blocks only (`status = 'ended'`), of both modes, started
   on or after `REPORTS_START`. A block of an exam day counts only when that day is over.
   Abandoned blocks never count.
2. **Given, correct, blank.** As the exam-day report defines them: every question of a
   counted block was given; it is correct when the chosen letter is today's key; a blank is
   given and not correct. Every percent is correct of given, so a blank counts against it,
   as it does on the real exam.
3. **First time only.** Every figure in sections 3 and 4 counts a question once: the first
   time the student was given it, in any block of any status since `REPORTS_START`, in
   order of the blocks' start. If that first block is a counted one, its answer is the one
   that counts. If it is not (the block was abandoned, or is still open), the question
   counts nowhere in those sections, then or later. A student cannot look at a block,
   abandon it, and score its questions as new. This is the exam-day report's rule for what
   was "given before", and it is what keeps a percent from rising with familiarity.
4. **Recent blocks are the exception.** Section 5 shows each block's own score, repeats
   included. It is counted against today's key. A score is not stored, so after a key is
   corrected a block's line can differ from what the student was shown when it ended. Such
   a correction is rare and is written into `data/right-answers.json` with its reason.
5. **When a block ended.** A study block: `ended_at`. An exam block: the earlier of
   `ended_at` and `deadline_at`, as the report takes it. **Last 7 days** means first
   attempts in blocks that ended in the last 168 hours.
6. **New to you** is the number of live questions that are in none of the student's blocks,
   of any status, since `REPORTS_START`.
7. **A retired question** stays in the totals and the subject rows of a student who was
   given it, and is not in "New to you".
8. **Percent** is rounded as the report rounds it and is shown only for ten or more given.
9. **Weakest first** is by percent, then more given first, then the USMLE outline's order.
10. **A student whose only blocks began before `REPORTS_START`** is a new student to every
    figure. An open block from before it still shows "Resume", and never counts.
11. **Week by week** puts a first attempt in the week its block ended (rule 5). It is the
    same count as "All time", cut by week, so the weeks add up to it.
12. **Days to the exam** is whole days from today to the date, in the student's own zone
    once the page is live in the browser, and in UTC before that.
13. **A full exam day** is a day that is over and in which fourteen blocks were opened. Its
    percent is the report's own total for the day, repeats included, so the line and the
    report it links to never disagree.

## The exam date is the one new thing stored

A table of its own, one row per student who gives a date: the student's id and the date.
The student can read and write only their own row, and deleting the account deletes it.
Nothing else is kept with it: not when it was set, not earlier values. It is a migration,
and applying a migration to the live database needs Logan's yes.

## The privacy page goes first

The policy's line about uses now names scoring a study block and the exam-day report. This
adds a use: showing a student their results across blocks, by subject. It also adds
something collected: the exam date, if the student gives one, and what it is used for. That line changes in
a pull request of its own, merged before the dashboard, as #47 was before the report, and
`LEGAL.effective` is set to the day it is merged. `test/unit/report-premises.test.mjs`
gains a check of the new sentence.

## The pieces

1. **Privacy page**, its own pull request, first.
2. **An index** on `blocks (user_id, started_at)`, a migration, its own pull request. The
   report's count of repeats needs it too.
3. **The rules**, `lib/exam/progress-core.ts`, with no database and no clock, tested like
   `report-core.ts` and sharing its definitions of given and correct.
4. **The reading**, in `lib/exam/progress.ts`: the service client after the student is
   known, every query carrying the student's id, in pages, as `lib/exam/report.ts` does.
5. **The page**, `app/dashboard/page.tsx`, with each section failing on its own.
6. **The exam date:** its table, the page `/account/exam-date` with its form, and the line
   on the dashboard. Built last, so that everything before it stands without it.
7. **The start screen takes a size from the address** (`/exam?size=10`), so the first
   button opens it with 10 selected. One of the four sizes or it is ignored.
8. **Words that change elsewhere:** `docs/GO-LIVE.md`, where it says a study block's score
   is not kept and the dashboard shows nothing about past study blocks; and the Study Mode
   sentence on the start screen (`js/launcher.js`), if it no longer reads true.

## How it is checked

- Each rule above has a unit test seen failing first, and is then broken on purpose to see
  a test fail, as the report's rules were.
- A page test against the built site and the live database, as two test accounts: a new
  account sees the first-block state; an account with finished blocks sees its figures;
  no question id, stem, option or key is in the response; one account never sees another's
  numbers; nothing scrolls sideways at 375 px.
- The exam date: a student can set, change and remove it; one account cannot read or write
  another's; deleting the account removes it; a student with none sees no line that depends
  on it; the pace is right on the last day and absent after it.
- Measured once before merging: the time to render the dashboard for an account holding
  2,000 and 5,000 answers.

## When to stop working it out on each request

When the dashboard for a real account takes more than about one second to render, or an
account passes about 5,000 answers, move to approach B. The measurement above sets the real
number.

## Decisions

Claude's calls, for Logan to strike or change.

1. **First attempts only** in the headline figures and the subject table (rule 3). The
   alternative, counting every attempt, flatters a student who repeats questions.
   **Logan: yes (2026-11-13).**
2. **Exam-day answers count** toward the figures once the day is over. The alternative is
   study blocks only, which would hide a student's largest single sitting.
3. **"New to you" shows a number on a signed-in page**, from which the bank's size can be
   worked out by adding. The rule against stating the bank's size is about public pages. If
   that is too close, this figure becomes a share ("you have seen about a third").
4. **The buttons lead to the exam's start screen and do not start a block themselves.** The
   one change inside the exam is that the start screen can be opened with a size already
   selected, so "Start a 10-question block" does not land on 40. The reviewer found that
   it would have. Starting a block in one click is under "Later".
5. **No time column for study blocks.** The reviewer found the time used is not stored: the
   clock is the browser's. Storing it is a new fact about the student and is under "Later".
6. **Blanks count against every percent** (rule 2), as in the exam-day report.
   **Logan: yes (2026-11-13).**
7. **A question first met in an abandoned or open block never counts** (rule 3). The
   alternative lets a student preview a block and score it as new.
8. **A study block left open stays open.** The dashboard says the day it was started and
   offers "Resume". Nothing here ends it for the student, and it still stops an exam day
   from starting until they end or abandon it on the exam screen. Having the server close a
   block whose time ran out changes the exam's behaviour and is under "Later".
9. **Numbers follow today's key** (rules 4 and 7). After a corrected key a past figure can
   move without notice.
10. **The test date is in, and optional. Logan (2026-11-13).** Claude's calls within it:
    it is a line and not a large countdown; the pace is questions new to the student over
    days left; it lives in a table of its own; a past date is said plainly and not hidden.
13. **Two figures added after Logan asked for the key metrics that guide preparation:** the
    week-by-week row and the line on full exam days. Both come from answers already stored.
    The alternatives considered and left out: a single "readiness" number (nothing supports
    one), and time per question (not stored).
14. **Decision 3 was not answered** when Logan read the first version, so "New to you"
    stays a number. The pace line shows the same number.
11. **No streak, no badge, no comparison with others**, now or later, unless Logan asks.
12. **The first block suggested is 10 questions.** It is the smallest the exam offers.

## Left to the builder

- The bar's look, within the site's existing type and colours.
- Whether the two subject views are tabs or two tables one above the other.
- The exact page size for reading answers.
- Before writing the index's migration, check the hosted database for one that already
  covers it. The reviewer read only the repository.

## Later, and not part of this

1. **Deal unseen questions first.** With thousands of questions this matters more than
   anything on the dashboard: "New to you" only falls steadily if blocks prefer what the
   student has not seen.
2. **Read the bank in pages where a block is dealt.** Required before the bank passes 1,000
   live questions, whatever happens to the dashboard.
3. **Choose a subject for a study block**, so the weakest row of the table can be acted on.
4. **Start a block from the dashboard in one click.**
5. **The server closes a study block whose time has run out**, so a forgotten block does
   not sit open and stop an exam day.
6. **Store the time used on a study block**, and then show it.
7. **Running totals** (approach B), when the measurement says so.
8. **Review of missed questions**, if Logan reverses "totals only" for study blocks.
