# Student analytics: record how a student takes the test, and report it

Design, 2026-11-15. Not built. Nothing here is live.

## Why

A question bank tells a student which subjects they miss. firstpass is a
rehearsal of test day, so the thing it can tell a student that a bank cannot
is **how they take the test**: where the time goes, what changing an answer
costs them, whether they fade as the day goes on. That is the report this
design builds, and it is on the position (`docs/POSITIONING.md`): the
medicine is the bank's job, the day is ours.

Logan's request, 2026-11-15: give students "in-depth data about their
performance, their progress, how they perform on specific test questions",
at the level the premium platforms show. He then chose **"Depth is paid"**:
recording is on for everyone; a free account sees what happened in each
block; full access sees the patterns across blocks and days. That gives full
access a second reason beyond the exam days.

## What exists today (read on `main` at `24e30ab`)

- **Recorded for each question:** the final answer and whether it was marked
  (`responses`: `chosen`, `marked`, `updated_at`). For each block: its
  questions, mode, start and end. For an exam day: the phases and breaks.
- **Not recorded:** time on a question, changes of answer, any use of the
  tools. Strike-outs, highlights and notes live only in the browser
  (`js/state.js`), and the privacy page says so.
- **Shown, free:** the dashboard (`lib/exam/progress-core.ts`): totals, week
  by week, by system and discipline, recent study blocks, how many questions
  are new to the student. A study block's score and answer key are shown
  once, when it ends, and no page shows them again.
- **Shown, full access:** the exam-day report (`lib/exam/report-core.ts`):
  score and time by block, breaks, by system, discipline and physician task;
  and a question-by-question review of a finished day
  (`lib/exam/review.ts`): the answer chosen and the key.
- An exam day is 14 blocks of 20 questions, 30 minutes each
  (`js/blockplan.js` `EXAM_DAY`).

## Goals

1. Record, for every question a signed-in student opens, how long it was
   open, each change of answer, and how often each tool was used.
2. Keep every finished block reviewable, question by question (free).
3. Report the patterns across blocks and days: pacing, answer changes, marked
   questions, stamina across an exam day, performance by question format,
   and each subject over time (full access).

## Not in this design (each is a later project, in this order)

1. **Practice from your own data:** blocks built from misses, marked or slow
   questions, and a planner that deals unseen questions first.
2. **Comparisons:** how other students answered each question, a difficulty
   label, a percentile, and the same numbers used to find flawed questions.
   It needs far more students than there are today.
3. **Readiness:** asking for the test date and the result, toward a readiness
   signal. It would change the position ("gives no predicted score") and is
   Logan's decision when the time comes.

Also out: explanations, a phone layout, export to a file, any owner-facing
dashboard, reports on tool use (recorded now, reported later).

## What would make this a failure even if it works

- Anything on the exam screen looks or behaves differently. The screen is
  measured from the exam software; recording must be invisible.
- An answer is lost, delayed or refused because of recording.
- A report gives advice, predicts a score or a result, or compares the
  student with others. This design reports what happened and stops.
- A number is shown that the data cannot support (a percent of 3 questions,
  a median of 4 timings, a zero where nothing was recorded).
- The text of a note or a highlight leaves the browser.
- A third-party analytics script appears. All of this is firstpass's own
  record of the student's practice, used for the student's reports.
- Urgency, streaks, badges or counts on a public page.

## Approaches considered

- **A log of every action.** The screen sends each action as it happens and
  reports are computed from the log. Most flexible; many more requests during
  a block, a table that grows fastest, and heavier reports.
- **A summary per question, on its own path (chosen).** The screen keeps a
  running record per question and sends it in small batches to a new
  address, stored in a new table. It covers every report here, costs little,
  and cannot disturb answer saving.
- **Extra fields on the existing answer save.** Least new code, but it puts
  recording inside the functions that save answers and enforce the exam
  cutoff, and a question that was opened and left blank has no answer row to
  carry its time.

Logan handed over the how; the second is my call. The reason is the second
failure above: the answer path stays exactly as it is.

## Design

### 1. What is recorded

One record per question per block, called the question's **activity**:

| Field | Meaning |
| --- | --- |
| visits | the ordered list of times the question was opened: when, and for how long |
| answers | the ordered list of changes of answer: when, and the letter (or cleared) |
| marks | the ordered list of changes of the mark: when, and on or off |
| tool counts | options struck out at last count, highlights at last count, whether a note exists, times the lab values were opened, times the calculator was opened |

Time open is the sum of the visits. The lists are what make three of the
reports possible, and they cannot be added later for blocks already sat: how
long a question had been open when it was answered, whether a marked
question was opened again after it was marked, and when in the block each
thing happened. Each list is capped; past the cap, later time is added to
the last entry.

One record per block as well: **how the block ended** (the clock ran out,
or the student ended it) and how much of its clock was used. The server
knows this for an exam block. For a study block it does not: that clock
runs in the browser and stops when the tab is closed, so the browser has to
say.

Rules:

- "When" is measured on the block's own clock (time used so far), not on
  the wall clock. A study block can be left open for days; its clock cannot.

- A visit's time counts only while the question is current, the block's
  clock is running, and the page is visible and not locked. Time away is not
  given to any question; it is the block's time minus the sum.
- Contents stay in the browser: which words were highlighted, which letters
  were struck out, what a note says. Only the counts are sent.
- The final answer is still the one the server accepted (`responses`). The
  activity's list is the browser's log. If its last letter differs from the
  accepted answer, that question's history is treated as incomplete and is
  left out of answer-change counts.
- The public sample block records nothing: it has no account.
- Recording starts at one instant, a constant like `REPORTS_START`. Blocks
  before it have no activity, and every report says "recorded from" that
  date and leaves those blocks out. Past blocks cannot be filled in.

### 2. How it is sent and stored

- A new module in `js/` listens to what the screen already does (moving
  between questions, answering, marking, striking out, highlighting, opening
  a panel) and keeps the running record in the block's working copy in
  `localStorage`, so a reload loses nothing.
- It sends through `js/api.js`, which stays the only place that calls
  `fetch`: a new `PATCH /api/block/[id]/activity` carrying the current
  record of each question that changed and, at the end, the block's own
  record. Values are cumulative, so sending the same record twice changes
  nothing.
- It sends when the student leaves a question, when the block ends, and when
  the page is hidden. Study blocks coalesce for two seconds, as answers do.
- **Recording never touches answering.** A failed send is silent, is retried
  with the next one, and is never shown. No answer request waits for it. The
  existing answer routes and database functions are not edited.
- The server checks who is asking and that the block is theirs, as the
  answer route does. It accepts activity while the block is active and for a
  short grace after it ends, because the last question's record can arrive
  just after the clock; activity is not scored, so the exam cutoff's rule
  for answers does not apply to it.
- The server bounds what it stores: time no longer than the block, offsets
  inside the block, capped lists, answers whose letters are options of that
  question, capped counts. Time open only ever grows.
- Two new tables, one row per block and question and one row per block,
  removed with the block (and so with the account). The existing tables are
  not altered. No browser reads the new ones directly; like the others they
  are reached only through the server.

### 3. What a free account sees

- **Every finished study block is kept for review.** A page per block, linked
  from "Recent study blocks": each question with the answer chosen, the key,
  right or wrong, marked or not, time open, and any change ("B, then D"),
  with the full question on request and its explanation when one exists.
  Filters: wrong, marked, slow, changed. "Slow" is over the exam's pace of 90
  seconds a question.
- The dashboard as it is today.

The page follows the exam-day review's rules: only an ended block, only its
owner, the key never leaves the server for a block still running.

### 4. What full access adds

A new section of the dashboard, **"How you take the test"**, over every
block since recording began. **A question counts only the first time the
student was given it**, in every figure of this section, scores and times
alike. That is the dashboard's existing rule (rule 3 of
`lib/exam/progress-core.ts`), so the new subject rows cannot disagree with
the subject table above them, and neither a score nor a time improves
because a question was seen before.

- **Pacing.** Median time on a question; the share over 90 seconds; time on
  questions answered right against wrong; questions left blank in blocks
  that ended on the clock; answers given in a block's last five minutes
  after the question had been open for under 20 seconds in all.
- **Answer changes.** How many answers were changed, and how many went wrong
  to right, right to wrong, and wrong to wrong.
- **Marked questions.** The score on marked questions against unmarked, and
  how many marked questions were never opened again after the visit in which
  they were marked.
- **Stamina.** For each finished exam day and across them: score and median
  time by block, first block to last; and blocks begun after a break against
  blocks begun straight away. A break is five minutes or more between the
  end of one block and the start of the next.
- **By question format.** Score and median time for questions with a figure
  (the item has `media`); with a table, in the options or in the stem
  (`optionHeaders` or `stemBlocks`); by length of stem (under 100 words, 100
  to 129, 130 or more); and by number of options (4, 5, 6 or more).
- **Each subject over time.** For systems and disciplines: the last four
  weeks against the four before.

The exam-day report gains the same pacing, answer-change and marked figures
for that day, and its review gains the time and change columns. Those
follow that report's own rule, not the one above: every question of the day
counts, and where a score is shown the report's existing split of new
questions from ones seen before is printed with it.

**Who sees what.** The dashboard section follows the plan the account has
now: a free account, or one whose full access has ended or been refunded,
sees the section's title, one plain line saying what it holds, and the
existing link to full access. No blurred preview. The exam-day report
follows the day: the plans page already promises that reports for days
already sat "stay yours, whether or not you have full access", so a day's
new figures stay with its report, as the report itself does today.

Rules for every figure, following the dashboard's own:

- A percent needs at least 10 questions (`MIN_FOR_PERCENT`); a median needs
  at least 10 timed questions. Below that the row says there is not enough
  yet and shows the counts.
- Facts only, in the dashboard's voice (`lib/exam/report-words.ts`): what
  happened, no advice, no prediction, nothing about other students.
- Every chart has the same numbers in a table beside or beneath it. There is
  no chart library in the project; none is added without a reason.

### 5. Public pages that change

- **Privacy** (`app/privacy/page.tsx`). "Your practice record" gains: when
  and for how long each question was open, each change of answer and of the
  mark, how often you used each tool, and how each block ended. "What stays in your browser" changes from "they are not sent to
  us" to: the notes, highlights and struck-out answers themselves stay in
  the browser; firstpass records only how often each tool was used. This
  ships in the same deploy as recording, never after it, with the page's
  effective date moved.
- **Plans** (`lib/site/pricing-copy.ts`). Free gains a line that every
  finished block is kept for review. Full access gains a line for the
  reports on pacing, answer changes and stamina.
- **Positioning** (`docs/POSITIONING.md`). One proof point. "No predicted
  score" stays true.

The wording of the privacy and plans lines is Logan's to approve before it
ships.

### 6. Delivery in two steps

1. **Recording, the privacy wording, and the kept block review.** First,
   because every day before it is practice that was not recorded.
2. **"How you take the test", the additions to the exam-day report, and the
   plans page.**

### 7. How it is checked

- The exam-screen tiers (geometry, item, driver, labs, panels, pixel, flow,
  sample) pass with no baseline changed. That is the proof the screen did
  not move.
- A flow test in which the activity address fails every time, and answers
  still save and the block still ends. Shown to fail when recording is wired
  into the answer path.
- Unit tests of the report rules with exact expected values, including the
  thresholds, an incomplete history, and a block from before recording.
- Database tests of the new write: another student's block is refused,
  values are bounded, time never shrinks, the grace after the end.
- Web tests: another student's block page is not found; a free account does
  not receive the dashboard section's figures (in the response, not only
  hidden on the page); an account whose full access has ended still gets the
  full report of a day it already sat.

## Left to the builder

Table and column names, the module layout, how the charts are drawn, the
page layout inside the dashboard's existing style, the exact thresholds'
names, and the wording inside the rules above.

## Calls made here that Logan has not been asked about one by one

A reviewer read this design as someone who had to build from it and raised
four gaps. None needed a decision only Logan can make; each is settled
above and listed here.

- In "How you take the test" a question counts only the first time it was
  given, as on the dashboard today.
- The record holds when things happened, not only totals, and how each block
  ended. That is more than the first draft recorded, and the privacy wording
  says so.
- An account whose full access has ended keeps the full report of each day
  it sat, because the plans page already promises that; it loses the
  dashboard section.
- A break is five minutes or more; stems are banded at 100 and 130 words;
  "a table" covers options and stem.
- Kept block review is free; everything in section 4 is full access.
- Contents of notes, highlights and strike-outs never leave the browser;
  only counts do.
- "Slow" is over 90 seconds; a rushed answer is under 20 seconds in the last
  five minutes of a block.
- Tool use is recorded now and reported in a later project.
- The paid section is called "How you take the test".
