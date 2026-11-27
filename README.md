# firstpass

**An exact rehearsal of USMLE Step 1 test day.** Live at
[firstpassmd.com](https://firstpassmd.com).

![The firstpass exam screen, beside the headline of the site](app/opengraph-image.png)

## What it is

firstpass is a website where a medical student practices USMLE Step 1 the way
the exam is given: on the same screen, with the same tools, against the same
clock, through the same eight-hour schedule. The questions are original.
Everything around them is test day.

There are two ways to use it.

- **A study block.** 10, 20, 30 or 40 questions on the exam screen, at exam
  pace: 90 seconds a question. Ending the block shows the score and the answer
  key, and the block is kept: it can be opened again one question at a time,
  with the answer given, the correct answer and how long the question was
  open.
- **An exam day.** The whole day in the current format: an optional
  five-minute tutorial, fourteen 30-minute blocks of 20 questions, 55 minutes
  of break time to spend between blocks, and eight hours on the clock. It ends
  the way the exam does, on a screen with no score. When the day is over, the
  dashboard has its report: how many questions were right, block by block and
  subject by subject, and how the clock was used.

In Study Mode, choose an organ system or subject to practice alongside a course,
or build a mixed block. Choose feedback after each question or after the block.
In-depth explanations show what the question is testing, why the right answer
is right, and why each of the others is not. In Exam Mode, answers and
explanations open after the whole day ends.

A student who signs in lands on a dashboard: what to do today, how they are
doing, and which systems and disciplines are weakest. A study block is
planned for the student it is given to, with the questions they have not
been given first.

A five-question sample block at
[firstpassmd.com/sample](https://firstpassmd.com/sample) opens the whole
screen without an account. An account takes an email address and a password,
and it is free to start: a free account has a weekly allowance of study
questions. Full access adds the exam day and study blocks without the
allowance, for one payment of US$59, refunded in full on request within 14
days.

"Exact" is a list, and each item on it can be checked in the product:

- **The screen.** Its colors, type and dimensions were measured from the exam
  software, not estimated.
- **The tools.** The question list, Mark, strikeout, highlighting, notes, lab
  values with search and both unit systems, the calculator, text size and
  contrast: each where it is on test day.
- **The clock.** A countdown in the same corner, at the exam's pace.
- **The day.** The exam's current schedule in full, with its tutorial and its
  break time.
- **The questions.** Original clinical vignettes in the form of the exam's
  published sample questions, weighted to its published content outline.

## Who it is for, and what it is for

firstpass is for first-year US medical students preparing for USMLE Step 1,
and for the same students in every year until they take it.

Step 1 asks two things of a student at once. One is the medicine. The other
is the exam itself: an unfamiliar screen, a clock in the corner, and eight
hours of both. Coursework and a question bank take care of the first.
firstpass takes care of the second. Its main purpose is to make the exam
itself familiar, long before the day it counts.

Familiarity comes from repetition, and repetition takes time. A first-year
student has more of it before the exam than anyone.

- **During the year, a block between lectures.** Ten questions take fifteen
  minutes, on the screen that will be there on test day. A block draws on the
  whole of the exam's content and not on one course, so early on many of its
  questions are about medicine the student has not been taught yet. That is
  expected, and the score is not what these blocks are for. They are for the
  rest: where the lab values are, how to mark a question and come back to it,
  what 90 seconds a question feels like.
- **Closer to the exam, the whole day.** Fourteen blocks, the breaks, eight
  hours on the clock, once or more than once. After that, test day is not the
  first time.

By then the screen, the tools, the pace and the length of the day are things
the student has already done, and on test day their attention goes to the
questions.

firstpass replaces nothing a student already trusts. A question bank teaches
the medicine and explains its answers. The exam's own sample questions and
self-assessments are the closest look at its questions. firstpass makes the
exam itself familiar.

## What it is not

firstpass is an independent practice tool. It is not affiliated with, endorsed
by, or produced by the FSMB or the NBME.

- **Not the exam's questions.** "Exact" is about the screen, the tools, the
  clock and the schedule. Every question is original.
- **Not a promise.** An exam day's report gives the percent correct on that
  day's questions. Nothing here predicts a result on the exam.
- **Not a question bank.** The bank is smaller than a commercial one.
- **Not a test center.** There is no check-in and no proctor, and a web page
  cannot lock a computer the way a testing workstation is locked.
- **Not for a phone.** The exam screen has one layout, the exam's, so it is
  for a laptop or a desktop.

## This repository

This is the code for the site and for the exam screen. From here down the
file is for whoever works on it: how to run it, how the exam screen and the
question bank are built and measured, how the site and its accounts work, and
how all of it is tested. `docs/POSITIONING.md` is the reference for how
firstpass is described anywhere else, and `docs/GO-LIVE.md` lists what is done
and what is left for the site to be fully live. `docs/BILLING.md` is the
record of the paid plan, and `docs/APPROVED_EXPLANATIONS.md` of how an
explanation is reviewed and loaded.

The repository is private and has to stay private. `reference/` holds
captures of the exam software, kept as what the screen is measured against
and never served.

## Run it

The production path is the authenticated Next.js application. Configure the
Supabase variables in `.env.local`, apply the migrations, then run:

```bash
npm install
npx supabase db push
npm run dev
```

Open `http://localhost:3000/exam`. The standalone shell can still be served
for visual work, but API-backed blocks and Exam Mode require Next.js:

```bash
npm start   # static visual shell only, http://localhost:8123
```

## What changed from November 13 to 17, 2026

Roughly in the order it was merged. Each line names the section of this
file, or the document, that has the detail.

- **A live question's right answer keeps its letter** (pull request #48),
  so an old answer stays comparable with today's key: **Editing a question
  that is live**.
- **The exam-day report** (#49). A finished day has a report on the
  dashboard: **The report after an exam day**.
- **The daily dashboard** (#53): what to do today, how the student is doing,
  and where they are weakest. **The daily dashboard**.
- **The bank grew from 444 questions to 684** (#56 to #59, #73, #74): **The
  question set**.
- **Paid plans** (#60 to #79). A free account and full access; new purchases
  opened on November 15, and since November 16 a new buyer is offered one
  payment. **Plans and payment**, and `docs/BILLING.md`.
- **How a block is taken is recorded, and a finished study block can be
  opened again** (#81), then read one question at a time and reached from
  the end screen (#88): **A study block, opened again**.
- **Findability** (#82): two more guides, an About page, and the files
  crawlers and assistants read. **What the site says it is** and **What a
  search engine and a browser are told**.
- **The public pages know when the reader is signed in** (#83): **What a
  signed-in reader is shown**.
- **The start screen is the confirm step** for the block a dashboard button
  asked for (#84, #85), the last question's button reads "End Block" (#86),
  and the start screen has a link back to the dashboard (#90): **The
  pre-test screen** and **The daily dashboard**.
- **Study blocks are planned for the student** (#87): questions they have
  not been given first, and the content mix carried across their blocks.
  **The pre-test screen**.
- **Explanations** (#89, #92, #94, #95, #96, #97, #100, #101, #104). An explanation is stored in parts, so the
  review page can lead with why the answer given was not correct. The first
  180 were approved and loaded on November 17, in nine batches of 20. A
  question without one shows nothing in its place.
  **Explanations**.
- **Study blocks deal only explained questions.** A question is used in a
  study block only once it has an approved explanation, so every question
  of a finished block can be studied on its review page. The exam day still
  deals from the whole bank. **Explanations**.

## The pre-test screen

The app opens on a launcher with two paths: **Exam Mode** runs the post-May 14,
2026 day (optional five-minute tutorial, fourteen 20-item/30-minute blocks,
55-minute shared break bank, eight-hour authoritative deadline); **Study
Mode** offers four single-block lengths. Exam Mode is drawn first unless the
link that opened the page asked for a study block (see **The daily dashboard**
below), in which case Study Mode is. The requested mode leads in a centered
white panel above a blue rule. The other mode follows beneath it on the same
sheet. Block lengths appear as a vertical list with their durations. The
initial keyboard focus is on the requested mode’s start button when it is
visible. Otherwise the chooser opens at its heading.
The launcher uses colours from `reference/step1-orientation-01.png`.
A link above the title returns students to
their dashboard. The public sample has its own start screen. The USMLE wordmark,
formal examination heading and FSMB/NBME copyright line in the reference are
omitted under the project's [NOTICE](NOTICE).

| Choose | Clock | Content mix |
|---|---|---|
| 10 questions | 15 minutes | closest achievable |
| 20 questions | 30 minutes | closest achievable |
| 30 questions | 45 minutes | closest achievable |
| 40 questions | 1 hour | matches every published range |

**The clock is 90 seconds per question.** That is not a preference: it is the
rate the real exam uses under *both* its published formats — 60 minutes for
40 items before 2026-05-14, and 30 minutes for 20 items after it. A gate
derives it from both and fails if they ever stop agreeing.

**Only a 40-question block can satisfy every published content range**, and
the reason is arithmetic rather than a shortcut in the selection. Human
Development's published share is 1–3%; at 20 items that spans 0.2 to 0.6
questions, so 0 is under and 1 is over and no whole number works. For a
student's first block the gate states the achievable claim precisely: *every
cell either lands inside its published range, or is one no integer count
could satisfy at that size* — so a selection that missed a cell it **could**
have hit still fails. What is held for the blocks after the first is set out
under "Every block is planned for the student who asked for it", below.

Cells no integer can satisfy, by size (computed in
`test/unit/blockplan.test.mjs`, not asserted from a table):

| Size | Unsatisfiable cells |
|---|---|
| 40 | none |
| 30 | Human Development, Biostatistics & Epidemiology, Practice-based Learning |
| 20 | Human Development, Social Sciences, Communication |
| 10 | 7 of the 15 cells |

**Every block is planned for the student who asked for it.**
`planStudyBlock()` in `js/blockplan.js` builds a Study Mode block from the
pool of questions with approved explanations **and from the blocks that student has already been given**
(`lib/exam/history.ts` reads them; every block counts, of either mode and
whatever became of it. That is the dashboard's rule for when a question has
been met, except that the dashboard counts blocks from 2026-11-13 on and the
planner counts them all). Nothing is stored: the plan is a function of the bank and the
history.

1. **Seats.** Every system gets the whole part of its exact share of the
   block. The seats left over go to the systems this student is owed the
   most, counting everything they have been given so far. So a block's count
   for a system is always the floor or the ceiling of its own share, and the
   running total follows the published mix. At the four sizes on offer a
   first block is the largest-remainder apportionment exactly. A system is
   never dealt a seat above that whole part that the bank has no question to
   fill.
2. **Draw.** Inside a system: questions the student has not been given, at
   random, then the rest, given longest ago first. "Longest ago" is counted
   in spans of a quarter of the bank, at random inside a span, and nothing is
   taken from the block just before while anything else will do.
3. **Search.** Swap a drawn question for an undrawn one *of the same system*
   while that lowers, in this order: physician-task counts outside their
   published range; questions already met; distance from the physician-task
   target, which carries its rounding as the seats do; and disciplines whose
   running total is more than one question outside their published range. Of
   the swaps that are equally the best, one is taken at random.
4. **Arrange** the block so no two consecutive items share a system.

What that changed, measured on the bank in this repository by running the
old sampler and this one side by side (100 simulated students, 1,400
questions each; the live database was not read):

| | Before | Now |
|---|---|---|
| Share of a student's 10th / 17th / 34th block of 20 that they had already met | 26% / 42% / 65% | 0% / 0% / 5% |
| Share of the bank met after 680 questions, in blocks of 20 | 61% | 99% |
| Questions from Human Development in a student's first 200, in blocks of 20 | 0 | 4 |
| Social Sciences, running share in blocks of 20 (published 6–9%) | 5.0% | 7.4% |
| Behavioral Sciences, running share in blocks of 20 (published 10–15%) | 7.3% | 10.7% |
| The most favoured question in a first block of 20, against an even share | 10.0× | 1.4× |
| Furthest a discipline's running total strayed outside its range, in blocks of 20 | 50 questions | 1 question |
| Time to plan one block of 20 | 0.2 ms | 1.7 ms for a new student, 3.2 ms with 1,000 earlier blocks |

The old sampler planned every block from the bank alone. It had no memory;
twenty seats split the same way every time, so a cell too small for a seat
was never served; and its repair step took the first suitable question in the
order the bank arrived in, so one question turned up in 27% of 20-question
blocks. Reversing the bank moved that to a different question.

**What it costs, and what is held.**

- *Below 40 questions, a block can sit one question outside a published
  system range even where a whole number would have fitted it.* The old
  sampler always hit such a number, and paid for it in the cells that have
  none: at 20 questions the nine systems that have one take nineteen of the
  twenty seats, which left one seat for Social Sciences and none, ever, for
  Human Development. Now a count is the floor or the ceiling of its exact
  share. Of the system counts a whole number could have fitted, 21.7% are
  one question outside it in blocks of 20 (about two of the nine in a
  block), 10.5% in blocks of 10, and none in blocks of 40. From 100
  questions on, every system's and every physician task's running share was
  inside its published range at every check, at every size and with sizes
  mixed (489,000 checks over 500 simulated students).
- *A 40-question block still satisfies every published range*, whatever came
  before it: at a size where every cell has a whole number inside its range
  and the seats can all be dealt inside those numbers, the count is held
  there as well. Of the four sizes on offer that is 40.
- *After 34 blocks of 20 a student has met 99% of the bank*, so from then on
  nearly every question is one they have met. Which ones come back is the
  draw above. Measured over 100 students and 1,400 questions each: no
  question came back from the block before; none came back sooner than 320
  questions after it was last given (470 at 10, 480 at 20 and 30); and a
  block shared 21 to 28% of its questions with any one earlier block on
  average, 50% at the worst. Over 12 students: held to the exact block
  instead of to spans, a block of 20, 30 or 40 was on average 67 to 80% one
  earlier block; the old sampler, drawing at random, shared 16 to 21%, and 6
  to 12% of its repeats came straight back from the block before.
- *The published physician-task ranges rank above freshness.* At 20, 30 and
  40 questions that never cost a repeat in simulation. At 10 it does, late in
  a pass through the bank: the only whole number of Diagnosis questions
  inside 20–25% of ten is 2, so a student working in tens runs out of unmet
  Medical Knowledge questions while about thirty unmet Diagnosis questions
  are still being given two at a time. Measured over 100 students: 22 to 37
  such repeats each, all in blocks 66 to 74.
- *Discipline is steered, not apportioned.* A question counts toward every
  discipline it is classified to, so that table is not a partition. The term
  has one question of slack, and the slack was measured: held to the range
  exactly, the few questions that could supply a missing discipline were
  given up to four times as often as the rest in a first block. The table
  reaches the planner on the server only (`lib/exam/plan.ts`);
  `data/step1-spec.js`, the copy the browser is sent, still has none.
- *If a student's earlier blocks cannot be read, the block starts anyway*,
  planned as for a new student, and the failure is logged.
- *Only the most recent 1,000 blocks are read* (one request). Planning is
  slowest at 40 questions with that many behind it: 6.7 ms on average and 10
  ms at the worst, on the machine these were measured on.
- *A bank too thin to fill a block refuses it with a message.* Being owed a
  question the bank does not hold never stops a block: a system is not dealt
  a seat above the whole part of its share that the bank cannot fill. If a
  system cannot fill even that whole part, `/api/block` answers 409 with
  "item bank cannot satisfy a block of this size" and logs it.
- *Exam Mode is unchanged.* A day never repeats a question within itself, but
  it does not look at earlier days or at study blocks.

`test/unit/studyblock.test.mjs` holds each of these on the shipped bank, by
simulating students block after block; `test/unit/study-history.test.mjs`
holds the read and the hand-off. `plan()` is the same call with no history,
so `test/unit/blockplan.test.mjs` gates the same code. Both take an optional
random source, so tests pin a block with a seed while the app gets a fresh
one. A reloaded block is restored from its stored item ids, so resume is the
same block for free.

**Getting back.** A reload resumes the authoritative Exam Mode phase or the
Study Mode block in progress. In Exam Mode, **End Block** advances to an
authorized break (or completes the examination after block 14) and never
reveals correctness. In Study Mode it retains the explicit result panel and a
*Return to Start Screen* Settings row. Display preferences survive transitions.

**The last question.** The button under the answers reads *Proceed to Next
Item* on every question but the last, where there is no next item. There it
reads *End Block* and asks the question the footer's End Block asks; nothing
ends until that is answered. This is the app's own choice, not something
sampled from the driver.

## The question set

`data/questions.js` ships a bank of 8000 original items whose subject-matter mix
is proportioned to the **published USMLE Step 1 test specifications** — the
percentage ranges recorded, with source URLs and a retrieval date, in
`reference/step1-specifications.json`.

The first 3,004 questions follow largest-remainder apportionment over the
published range midpoints. For q3005–q4004, the coverage review assigned
each question a system, physician task and topic family in
`reference/step1-expansion-4004.json`. Release checks verify those
assignments by ID and the whole bank against the published ranges.
The subsequent 996 positions follow `reference/step1-expansion-5000.json`. Retired IDs from earlier editions remain reserved for saved learner history. The next 1,000 commissioned positions are listed in `reference/step1-expansion-6000.json`. The 6,000 to 7,000 expansion allocation is recorded in `reference/step1-expansion-7000.json`. The 7,000 to 8,000 expansion allocation is recorded in `reference/step1-expansion-8000.json`. The study and exam planners continue to allocate questions by blueprint. At 5,000 active questions, the additional reviewed successors are documented in `reference/step1-5000-supersession-reviews.json`; the previous identifiers remain available in learner history. At 4,004 active questions, 22 commissioned positions received independently reviewed successors q4005–q4026. Original identities stay available in saved learner history. See `reference/step1-supersession-reviews.json`.

| System | n | % | published |
|---|---:|---:|---|
| Human Development | 162 | 2.0 | 1–3 |
| Blood & Lymphoreticular/Immune Systems | 869 | 10.9 | 9–13 |
| Behavioral Health & Nervous Systems/Special Senses | 946 | 11.8 | 10–14 |
| Musculoskeletal, Skin & Subcutaneous Tissue | 790 | 9.9 | 8–12 |
| Cardiovascular System | 709 | 8.9 | 7–11 |
| Respiratory & Renal/Urinary Systems | 1026 | 12.8 | 11–15 |
| Gastrointestinal System | 633 | 7.9 | 6–10 |
| Reproductive & Endocrine Systems | 1101 | 13.8 | 12–16 |
| Multisystem Processes & Disorders | 780 | 9.8 | 8–12 |
| Biostatistics & Epidemiology/Population Health | 394 | 4.9 | 4–6 |
| Social Sciences: Communication and Interpersonal Skills | 590 | 7.4 | 6–9 |

| Physician task / competency | n | % | published |
|---|---:|---:|---|
| Medical Knowledge: Applying Foundational Science Concepts | 5195 | 64.9 | 60–70 |
| Patient Care: Diagnosis | 1821 | 22.8 | 20–25 |
| Communication and Interpersonal Skills | 590 | 7.4 | 6–9 |
| Practice-based Learning & Improvement | 394 | 4.9 | 4–6 |

The tests also check each discipline against its published range. Many items
carry multiple discipline tags, so the percentages sum to more than 100%.

Two things this does **not** claim. First, the published percentages describe
a whole *form* of up to 280 items, not one block — and some cells cannot even
be represented in a 20-item block (Human Development's 1–3% admits neither 0
items nor 1). The bank as a whole meets each range. Second, **40 items in one 60-minute block is the pre-2026 format
and exists only in Study Mode.** Exam Mode uses fourteen 30-minute blocks of at
most 20 items, matching the current form and the capture ("Item: 1 of 20",
"Block Time Remaining: 29:38"). Those fourteen blocks are planned as one day:
280 seats are apportioned over the system table, and each block is dealt out
of what the day still owes, so a block's system counts are the floor or the
ceiling of the day's quota (Gastrointestinal owes 22 items over 14 blocks, so
1 or 2 a block) and the fourteen blocks sum to the apportionment of 280
exactly, Human Development's 5 items included. A bank holding at least that
many live items in every system (280 items apportioned as above is the
smallest) is served with no item repeated in the day. The bank shipped here
holds 8000, so a day draws 280 of them and repeats none. A smaller bank
recycles: only the systems that have run out, least recently used item first,
never an item twice in one block or in two consecutive blocks.
`test/unit/examday.test.mjs` drives all fourteen blocks on both kinds of bank.

### Editing a question that is live

A stored answer is a letter, and it is compared with today's key. So once a
question is live, its right answer stays the same option at the same letter
under that question's id.

`data/right-answers.json` records, for every question that has been live, the
key letter and the wording of the option at that letter. An entry under
`first` is written once and never edited.

**What may be edited freely.** The stem and the wrong options may be edited,
as long as the right answer does not move. The options are kept in
alphabetical order (numerical where they are numbers), so rewording one wrong
option can move the letter of every option in the question.

**What may be changed in place.** Two changes to a right answer are allowed.
Each is added by hand as an entry under `changes`, with the `id`, the `date`
(written `2026-12-01`), the `kind`, the `reason`, and the `answer` and `text`
after the change:

- `key-corrected`: the key was wrong. The letter changes, and the wording at
  the key changes with it. The same wording at a new letter is a moved answer.
- `right-answer-reworded`: the wording of the right answer is fixed. The
  letter stays.

**Anything else is a new question with a new id.** That is a right answer
moved to another letter, or a different option put in its place. The old id is
retired, never deleted. The question is taken out of `data/questions.js`, and
the id is added by hand under `retired` with the `date` and the `reason`. Its
row stays in the database, where `tools/seed-items.mjs` marks it `retired`.

```bash
node tools/right-answers.mjs            # lists what breaks the rule, and exits 1 if anything does
node tools/right-answers.mjs --record   # records the questions the record has never seen
```

`--record` adds ids. It never changes an entry that is already recorded, and no
flag does.

While the bank and the record disagree, the unit tier fails
(`test/unit/right-answers.test.mjs`) and `tools/seed-items.mjs` sends nothing
to the database. The same test file holds a digest of every entry under
`first`, so an edit to one of them fails as well. Only the unit tier reads the
digests, not the seed tool; the unit tier runs on every pull request. The seed
tool also ends with an error when the database holds a live question that is
not in the bank and not listed under `retired`.

**Adding questions.** Give each one a new id, record them with `--record`, and
run the unit tier. It fails until the new recordings have a digest of their own
in `test/unit/right-answers.test.mjs`, and the failure gives the entry to add.
Add it in the same commit, then seed.

`data/right-answers.json` is the key of every question, so it is never served.
`test/web/exam-assets.test.mjs` holds the exam's and the sample's routes to
that, `test/web/exam-serves.test.mjs` asks the built site for the file while
signed in, and `test/web/production-gate.test.mjs` asks the live site for it.

## Load your own questions

Edit `data/questions.js`:

```js
window.STEP1_QUESTIONS = [
  {
    id: "q1",
    system: "respiratory-renal",             // key of reference/step1-specifications.json
    competency: "medical-knowledge",         // same
    stem: "A 58-year-old man comes to the office because of ...",
    options: [
      { label: "A", text: "Formation of non-caseating granulomas" },
      { label: "B", text: "Progressive interstitial fibrosis" }
    ],
    answer: "A",                                   // optional
    media: { src: "img/hand.jpg", alt: "..." }     // optional
  }
];
```

Then sync the source-of-truth file into the server-side bank:

```bash
node --env-file-if-exists=.env.local tools/seed-items.mjs
```

The browser never downloads `data/questions.js`; authenticated block APIs read
the Supabase copy so answer keys stay server-side.

The seed tool sends nothing while `data/questions.js` disagrees with
`data/right-answers.json`, the record of every live question's right answer.
On this deployment students' answers are stored against these questions, so
the bank is added to and edited under the rule in "Editing a question that is
live", and the record is never emptied. Only a copy of this repository whose
database holds no answers may start a record of its own.

Follow the [Step 1 visual authoring guide](docs/STEP1-VISUAL-AUTHORING.md)
when drafting a question and its explanation, picking the medium, and reviewing
the student-facing exhibit blind. An item's `media` opens in the exhibit viewer.
`img/` holds two kinds of figure.

**Drawings** (`.svg`) are original: rhythm strips, loops, curves, pedigrees,
blots, lettered diagrams and the like, written by `tools/gen-figures.mjs`.
Change the generator and run `node tools/gen-figures.mjs`, never the SVG files.

**Pictures** (`.jpg`, `.png`) show actual patients, specimens, microscopic
fields, or acquired diagnostic studies. Use a real photograph or study when
its appearance supplies clinical evidence. Every new or replacement picture
must have an individual source record establishing U.S. government public-domain
status or the rights holder's CC0 1.0 dedication. AI-generated clinical pictures
and generative edits that invent findings are ineligible. The twelve previously
published CC BY pictures keep their original credits.

Choose a picture with no identifiable person. Record its source page, author,
rights, changes and final SHA-256 in `docs/image-sources.json`. Name the file for its item and its kind
(`q405-radiograph.jpg`), never for what it shows, and save it without embedded
metadata. After adding or replacing one, run
`node tools/image-credits.mjs --write`: that rewrites
`lib/site/image-credits.json`, which is all the public `/credits` page reads.
`docs/image-sources.json` itself is never served, because it says which item
shows which picture and a picture's title is usually the item's answer; for the
same reason the public credits carry no item number and no file name, and give
a title only for the CC BY works, whose licence requires it.

`test/unit/figures.test.mjs` fails if a drawing differs from what the generator
draws, if an item names a figure that is not there or `img/` holds one no item
uses, if a picture has no source on record or is not the file the record
describes, if a picture's licence is not an allowed one, if a picture carries
metadata, if the public credits differ from the record or name an item, or if a
figure's alternative text names the finding the item asks for. Deploy the
figures before seeding the items that use them.

`system` and `competency` are what the distribution gate reads. If you replace
the bank with your own items, either tag them the same way or drop
`test/unit/questions.test.mjs` — it asserts a bank proportioned to the
published ranges, and it will fail loudly rather than quietly stop meaning
anything.

Options are ordered **alphabetically** (numerically where they are numbers),
which is the real exam's convention and is what makes the position of the
correct answer arbitrary rather than an authorial choice. That is gated, as is
the spread of keyed answers across the five letters: a bank that under-uses a
letter teaches a heuristic the real exam does not reward. The bank is also
checked for near-duplicates by **rare-word overlap** — words carried by at most
three stems — rather than by shared phrases, because shared phrases here are
the exam's own boilerplate and are supposed to recur.

## What the question bank is measured against

`docs/STEP1-BLUEPRINT.md` records what the USMLE publishes about Step 1's
questions — the form, the system, competency and discipline ranges, and how an
item is built — alongside the NBME item-writing rules and this project's own
working targets where nothing is published. The machine-readable copy, with
source URLs and retrieval dates, is `reference/step1-specifications.json`.

`node tools/audit-bank.mjs` measures `data/questions.js` against all of it;
`--write` refreshes `docs/BANK-AUDIT.md`, and a unit test fails if that report
no longer matches the bank. Re-run it after every change to the bank.

Every item carries `disciplines`, and every published discipline row is in
range; items have four to seven options, some as
option tables; laboratory panels are set out as aligned results; 1092 items
show a figure in the exhibit viewer (549 drawings and 543 photographs,
radiographs, scans and micrographs) and 7 additional questions carry inline graphs. Every
item is written to the form measured from the official sample booklet
(`docs/STEP1-BLUEPRINT.md`, section 12). What is still short of the published
record is listed in section 10 of that file.

## Lab Values data

`data/labvalues.js` is generated — `node tools/gen-labs.mjs` — from the real
driver's own captured DOM (`reference/itd-panels.txt`, FRAME `ExhibitFrame`):
four tabs, 120 table rows (Serum 72, Cerebrospinal 7, Blood 31, Urine and BMI
10), kept row for row as `[tag, class, text]` cells together with each
table's own `cellspacing`/`cellpadding`. Nothing is hand-transcribed, merged
or invented, and `test/unit/labs.test.mjs` fails if the file and the capture
disagree.

One reversible re-encoding: the driver raises and lowers characters (Na⁺,
HCO₃⁻, mm³) with a shifted inline `<span>`; the data stores them as Unicode
super/subscripts so every cell is plain, searchable text, and `js/labs.js`
draws them back as the driver's span.

History, because it explains the tests: an early version had one tab
transcribed from a screenshot and three invented; its replacement was
machine-extracted and value-correct but flattened the table into
`{name, conv, si}` records, merging continuation rows with ` // ` — a string
the driver itself prints inside nine cells — so the panel broke lines the
driver does not and dropped rules it draws.

## What works

Exam Mode (tutorial, 14 blocks, authorized breaks, authoritative eight-hour
deadline, resume by phase, no scoring) · a report of each exam day on the
dashboard once the day is over (totals only) · Study Mode (10/20/30/40 items
and end-of-block score with the answer key, which leads to the block's
review) · a finished study block opened again one question at a time, with
its explanation where one is approved · the daily dashboard · a free plan
with a weekly allowance of study questions, and full access by one payment
· a public five-question sample
block at `/sample` · item/rail navigation · letter-key answers · Mark
Question · button or right-click strikeout, cleared when the option is chosen
· persistent highlights · per-item notes · structured prose, tables, and charts
· draggable image/audio/video gallery with Invert/Contrast/Zoom · Lab Values
with SI units, four tabs and a search that underlines every tab holding a
match · keyboard-enabled calculator · exact four-row Exam Mode Settings · full
Help manual · Exam and Timing overviews · complete/incomplete End Block alerts
· five-minute warnings for the block's time and the day's · automatic Time
Expired transition · locking Unauthorized Break screen, reached in Exam Mode
after five idle minutes (with a 30-second warning) or by leaving the window.

Local interaction state persists to `localStorage`; exam phase and timing are
server-authoritative and restored on reload.

Exam answers and marks are sent immediately, with writes to each question
kept in order. The server accepts them only before the earlier block/day
deadline, measured by the database clock after its session and block locks
are acquired. A final snapshot received after that cutoff closes the block
without changing the answers already saved. There is no late-delivery grace
period: an edit sent before zero but received after it, including a browser
draft saved while offline, does not enter the exam-day score. Study Mode
keeps its coalesced writes and final-snapshot behavior.

If a Study block ends but its grading data cannot be read, the endpoint
returns a retriable 503 instead of a zero score. The ended block stays sealed;
retrying retrieves its score without accepting a second response snapshot.

`test/database/exam-deadline.test.mjs` exercises the cutoff, lock waiting,
idempotency and day-truncated legacy recovery against disposable PostgreSQL.
The `database` workflow runs it without any production credentials. The
migration `20261114010000_exam_final_answer_cutoff.sql` must be applied before
the new exam cutoff is active; a code deployment alone does not change SQL.

## The public sample block

`/sample` serves the exam shell to a visitor with no account: `sample.html`,
which is `index.html` with `js/api.js` replaced by `data/sample-items.js` and
`js/sample-api.js`, and `js/sample.js` added for its start screen and for the
way to an account on the finished block. Nothing in it calls the server; the
browser grades the block, and its state lives under its own `localStorage`
keys, so it cannot collide with a real block.

The five questions were written for the sample and are not in the bank.
`data/sample-items.js` is public, answers included, which is why nothing from
`data/questions.js` may be copied into it: `test/unit/sample.test.mjs` fails
if a sample question shares an id, a stem or an opening with a bank item. The
route (`app/sample/[[...path]]/route.ts`) can reach the shell's scripts and
styles, the lab values and the sample questions, and nothing else: not the
bank, not `img/`, not `media/`.

## What the site says it is

firstpass is positioned as one thing: an exact rehearsal of Step 1 test day.
`docs/POSITIONING.md` is the reference for that: who it is for, the lines,
the reasons to believe them, the words to use, how to say it in search,
social, email and advertising, and where the claim stops (no tie to the
exam's owners, no real exam questions, no promised result, no counts).

The lines themselves are in `lib/site/positioning.ts`. The landing page, the
page title and description, the structured data, the web manifest and the
social card all read them from there, and `test/unit/positioning.test.mjs`
fails if one of those retypes a line, if a line outgrows a search result, or
if the landing page loses the section that says what the site is not.

Four pages are written for what students search for, or ask an assistant,
before the exam: `/step-1-exam-screen` (what the screen looks like, tool by
tool), `/step-1-test-day` (how the day runs, hour by hour),
`/step-1-2026-changes` (what changed on May 14, 2026) and
`/step-1-practice-exam` (how to rehearse the whole day). Their addresses,
titles and descriptions are in `lib/site/guides.ts`. They share one frame,
`components/site/Guide.tsx`, which ends every guide at the sample block and
at account creation, and the example day on the second page is data,
`lib/site/day-plan.ts`. Each statement they make about the exam was checked
against `docs/STEP1-BLUEPRINT.md` or a page the USMLE publishes, and the pull
request that added them lists the source of each one; a new statement gets
the same check or is left out. `test/unit/guides.test.mjs` holds the pages to
the positioning's limits and the example day to the exam day's own numbers.

Each guide records the day its statements were last read against their
sources: `checked`, in `lib/site/guides.ts`. The page prints it, its
structured data and its card carry it, and the sitemap gives it as the
page's last change. Read the sources again before moving it. A date that is
not a real day fails `test/unit/guides.test.mjs`.

`/about` says what firstpass is, who it is for, what is in it, what it costs
and who runs it. Its price follows the billing switches, its operator and
address come from `lib/site/legal.ts`, and the day it describes is held to
the exam shell's by `test/unit/about-page.test.mjs`.

The landing page and `/step-1-exam-screen` both show a working sample of the
exam screen, `components/site/ExamPreview.tsx`, and invite the visitor to
choose an answer and strike one out. The sample keeps the exam's rule that the
chosen answer is never struck out: choosing a struck-out answer removes its
strikeout, and the strikeout button does nothing on the answer that is chosen.
The rule is in `lib/site/preview-answer.ts`, which also says where it was read
and tried. `test/unit/preview-answer.test.mjs` holds the rule, and
`test/web/exam-preview.test.mjs` drives the sample on both pages in a browser.

What `/step-1-exam-screen` says a tool does is read as a promise about
firstpass, which the reader opens next. `test/unit/exam-screen-page.test.mjs`
holds five of its sentences twice: word for word, and against the rule of the
exam shell that makes each one true of firstpass. They are the lab search's
underlined tabs and its word-by-word matching, the strikeout that comes off
when its answer is chosen, and the two five-minute warnings. The test also
says where each was read. Change a sentence or a rule and it fails: read the
source again before changing either.

An account is made on the landing page itself: the sign-up form
(`app/signup/SignupForm.tsx`) is in the first screen, and `/signup` shows the
same form on its own. `test/web/landing-signup.test.mjs` creates an account
through it in a browser and deletes it again.

## The card a shared link shows

`app/opengraph-image.png` and `app/twitter-image.png` are one picture,
1200 by 630, composed inside the running landing page so that it uses the
page's own type and its own sample screen. Its words are the positioning's:
the headline, read off the page, and the line under it. Nothing rebuilds it.
After a change to either line, the wordmark or the sample screen on the
landing page:

```bash
npm run dev            # in one terminal
npm run social-card    # in another
```

Then put the new headline in `app/opengraph-image.alt.txt` and
`app/twitter-image.alt.txt`. The unit tests fail while the alt text quotes a
headline the site no longer has, which is the reminder that the picture is
stale too.

## What's simplified or not replicated

Being direct about the gaps, rather than letting the CSS quietly stand in
for research that was never done:

- **Some dialog wording is reconstructed.** The captured materials establish
  the Help structure and the separate alert geometry, but not every live Lock,
  Time Expired, or End Block sentence. Their behavior and visual families are
  reproduced; the uncaptured prose is a concise, non-verbatim reconstruction.
  The two warnings added in November 2026 (five minutes left; no activity)
  take their headings and button label from the driver and their sentences
  from this build. The driver's own wording can now be read in public
  (`docs/FINDINGS.md`, "The driver itself, in public") and is not copied.
- **This is not a secure testing kiosk.** Exam Mode puts up the
  unauthorized-break screen after five idle minutes, as the driver does, and
  when the window loses focus, which is this build's own guard. A normal web
  page cannot provide the operating-system lockdown or proctor controls used
  at a Prometric workstation.
- **Questions can recur on a second exam day.** Exam Mode draws 280 distinct
  questions from the 8000-item bank across fourteen blocks. Each day is drawn
  independently. In 400 simulated pairs, the second day repeated 74 to 115
  questions from the first, averaging 94 of 280. A bank that is short in some system (an earlier, smaller
  seed still in the database, for instance) recycles instead: once a system's
  unseen items run out it reuses its least recently used ones, never within a
  block or in consecutive blocks. On recycled seats the competency mix is not
  repaired, so those blocks can drift from the published competency ranges.
- **The shell has one layout, the exam's.** On a phone the exam screen and the
  sample block are the desktop screen scaled down: readable sideways, very
  small upright. The landing page says so to phone visitors next to the
  sample link.
- **Branding and licensed test content are intentionally absent.** The shell
  and interactions are replicated; USMLE/NBME marks and proprietary questions
  are not.
- **Two empirical uncertainties remain.** The timed screens (the five-minute
  warnings, the inactivity warning) were produced by calling the public
  driver's own functions and never watched arising in a timed block, because
  no public session of the driver is timed. And the screenshot gate carries
  sub-percent cross-browser font/antialiasing differences. Both are recorded
  in `docs/FINDINGS.md`.

## What a search engine and a browser are told

The site's address is decided in one place, `lib/site/url.ts`: the
`NEXT_PUBLIC_SITE_URL` variable if it is set, otherwise the Vercel project's
production domain, otherwise `localhost`. `robots.txt`, `sitemap.xml`, every
canonical link, the structured data on the landing page and the address of
the social card are all built from it, so moving the domain moves all of them
at the next production build.

Eleven pages are meant to be found and are in the sitemap: `/`, the four
guides (`/step-1-exam-screen`, `/step-1-test-day`, `/step-1-2026-changes`,
`/step-1-practice-exam`), `/about`, `/signup`, `/login`, `/privacy`, `/terms`
and `/credits`. `/pricing` joins them while a plan is on sale. Everything
behind sign-in answers
with `X-Robots-Tag: noindex`, and the pages nobody should land on from a
search (the password reset, the goodbye page, the 404) say `noindex`
themselves. `/sample` may be crawled.

What the site is, in the vocabulary a search engine and an assistant read
(schema.org), is built in `lib/site/structured-data.ts` and printed by
`components/site/JsonLd.tsx`: on the landing page the site, its publisher and
the application (which exam, for whom, and the price of what is on sale); on
each guide an article with the day it was checked; on `/about` the page
itself. No rating and no review is stated, because there is none.
`test/unit/structured-data.test.mjs` holds it.

A page's title, description, canonical address and card are built in one
place, `lib/site/page-metadata.ts`, for the guides, `/about` and the plans
page.

`/llms.txt` is a short plain-text index of the guides and `/about` for
assistants that look for one (`lib/site/llms.ts`). A page's line is that
page's own title and description, and the tagline, the promise, the
independence sentence (`lib/site/independence.ts`) and the price are read
from where the site keeps them.

Every guide lists the other guides under its last section
(`components/site/Guide.tsx`), so each leads to all the others from its own
column and not only from the footer.

Bing, and the search engines that share its IndexNow protocol, can be told
which pages exist instead of being left to find them. Google does not take
part. After a release that adds or changes a public page:

```bash
npm run indexnow              # shows what would be sent; sends nothing
npm run indexnow -- --send    # sends it
```

It sends the addresses in the live sitemap and the site's public key
(`lib/site/indexnow.ts`, served from `public/`) to `api.indexnow.org`. That
is a message to an outside service in the site's name, so it is sent by hand
and never by a build. The tool refuses a site that is not `https` and any
address on another host, and it checks that the key file is being served
before it sends. `test/unit/indexnow.test.mjs` runs every path without the
network.

The favicon, the Apple touch icon and the two manifest icons are drawn from
`app/icon.svg`. After changing the mark:

```bash
node tools/icons.mjs
```

Every response carries a content security policy and the usual companions
(no framing, no MIME sniffing, a referrer policy, a permissions policy), set
in `next.config.ts` from `lib/site/security-headers.ts`. There are two
policies. The site's pages allow inline scripts, because the framework writes
its own. The exam shell (`/exam`, `/sample`) does not: its scripts must come
from this origin, and the one inline line each shell page has is allowed by
its hash, which is read from the page when the site is built. Adding a second
inline script to `index.html` or `sample.html` needs no other change; adding
an inline event handler (`onclick=`) will be refused by the browser, and
`test/web/headers.test.mjs` fails on one.

## What a signed-in reader is shown

The public pages (the landing page, the plans page, the guides, `/about`, the policies and the "not
found" page) are drawn for whoever asks for them. A visitor is shown them as a crawler is: "Sign in",
"Create account", the sign-up form. A reader who is signed in is shown that they are, and is not invited
to sign in or to make an account again:

- every header has a "Dashboard" button, with their email beside it from tablet width up, and every
  footer has "Dashboard" and "Sign out";
- the landing page's sign-up form becomes a box that says which account is signed in and leads to the
  dashboard;
- the closing band of the landing page and of each guide leads to the dashboard;
- the plans page says "Your current plan" on the Free card for a reader on the free plan, and "You have
  full access." in place of the purchase button for a reader who has it.

How it works:

- `lib/site/viewer.ts` reads the session cookie that `proxy.ts` has already refreshed, once per request.
  It only decides what is drawn. What an account may open is still decided by the proxy, the dashboard
  and the API routes. If the session cannot be read, the page is drawn for a visitor.
- `components/site/Viewer.tsx` has `ForViewer`, a server component with a `signedIn` and a `signedOut`
  branch. Each invitation on a public page is the `signedOut` branch of one, unchanged. The page is drawn
  on the server, so a signed-in reader never sees the invitation first.
- `app/pricing/PlanHeld.tsx` does the same for the plan a reader holds.
- Every word a signed-in reader is newly shown is in `lib/site/signed-in-copy.ts`.
- The header reads the session, so it is server code. A file that runs in the browser (`'use client'`)
  must not import `components/site/SiteChrome.tsx`; the buttons' class names are in
  `components/site/buttons.ts` for that reason, and `test/unit/viewer.test.mjs` walks the imports.

The pages are sent `Cache-Control: private, no-store`, so a page drawn for one reader is never kept for
another. `test/web/signed-in.test.mjs` signs a test account in on the built site and reads every page;
`test/unit/signed-in-*.test.mjs` hold what each page draws for each reader.

A visitor is every crawler, so what a visitor is sent in those places is held to the byte:
`test/unit/visitor-markup.test.mjs` compares it with `test/unit/fixtures/visitor-markup.json`, rendered
from the source before the change. To change what a visitor sees there on purpose, take the fixture again
(`node test/unit/visitor-regions.mjs > test/unit/fixtures/visitor-markup.json`) and read the diff.

## Who runs it, and where to write

The privacy policy and the terms say who operates firstpass, where, and the
address to write to. Those facts are written once, in `lib/site/legal.ts`,
beside the others the two pages share (the minimum age, where data is kept,
the governing law). `components/site/Legal.tsx` turns them into the phrases
both pages use. `test/unit/legal.test.mjs` fails if a page types the
operator's name or place for itself, if the place gains a number (a street
address or a postcode is not published), or if the policy's list of who else
handles personal information changes without the test.

The address is not a mailbox of its own. Mail to it is forwarded to the
operator's inbox, which is why the privacy policy names a forwarder and a
mailbox provider. `docs/GO-LIVE.md` has how that was set up and what the
first test of it showed. Change where the mail is read, and that paragraph of
the policy changes with it.

`/.well-known/security.txt` gives the same address to someone who has found a
weakness, with a date after which the file should not be trusted and the
file's own address on the domain. The date is 330 days after the build that
wrote the file: each deployment renews it, and a site that is no longer
deployed stops vouching for the address (`lib/site/security-txt.ts`).
`test/unit/security-txt.test.mjs` holds the file's lines, and
`test/web/findable.test.mjs` reads the served file and checks its address
against the privacy policy's.

## Limits on an account

An account may draw 600 questions in any 24 hours (`lib/exam/limits.ts`). It
is checked when a study block or an exam day is started, never at a block
inside an exam day, and a refusal says when the account can start again. The
start screen shows that sentence; it does not report a lost connection.

An account is deleted by its owner at `/account/delete`, after typing its
email address. The action deletes the sign-in record, and the database's own
rules delete every block, answer and exam day with it.


## Plans and payment

There are two plans, and what an account may start is decided in
`lib/billing/start-decision.ts`:

- **A free account** may start study blocks until it has been given 100
  study questions in the last seven days (`WEEKLY_QUESTION_LIMIT` in
  `lib/billing/terms.ts`, counted by `lib/billing/allowance-core.ts`). A
  block started below the allowance is served whole, a block under way can
  always be resumed, and a refusal says when the account can start again. An
  exam day needs full access.
- **Full access** adds the exam day and study blocks without the weekly
  allowance. The limit under **Limits on an account** still holds.

Reading a finished block, the dashboard and the exam-day report are not
behind either plan.

What a new buyer is offered follows the server's billing switches
(`lib/billing/runtime.ts`). The amounts are written once, in
`lib/site/legal.ts`, and the sentences that state them in
`lib/site/pricing-copy.ts`, which `/pricing`, `/about` and the purchase
screen at `/full-access` share. Earlier on 2026-11-17 the live `/about` page read: a free account
has 100 study questions a week, and full access is one payment of US$59,
including tax, for 730 days, refunded in full on request within 14 days.
`docs/BILLING.md` records that that offer was live from 2026-11-16,
that new purchases first opened on 2026-11-15 with a capped monthly offer
that is no longer offered to a new buyer, and what has not been proven on
production: a completed purchase, for one. Read its first section, "Live
state", before changing anything here.

Since 2026-11-18, 00:10 UTC (2026-11-17 in Pacific time) a new buyer is offered
renewing plans in place of that one payment, and the live `/about` page read
after the change: US$9 a month, or US$89 a year, tax included; the plan renews
each month or each year until cancelled; the first payment is refunded in full
on request within 14 days, and the refund covers the first payment only.
`BILLING_RENEWING` is on in production. `docs/BILLING.md`, "Renewing plans",
has what was done and read that day and what has not been run: no purchase of a
renewing plan has been made, in a sandbox or live.

The annual-price update offers new annual buyers US$99 and keeps US$9 monthly
pricing. Existing US$89 annual subscriptions renew at the agreed price. See
[the cutover steps](docs/BILLING.md#us99-annual-price-cutover) for the separate
Stripe price, environment setting and database migration.

Setting `BILLING_LIVE_PURCHASES=0` pauses new purchases and keeps everything
else running. A health check at `/api/billing/health` is asked every ten
minutes by an outside monitor, which emails the support address when the
answer stops being healthy (`docs/BILLING_WATCHDOG.md`). The recovery worker
is deployed on its own and before the site whenever the consent wording's
version changes (`docs/BILLING_CAP_WORKER.md`).

## The report after an exam day

Exam Mode's last screen shows no score, as the exam's does, and links to the
dashboard. The dashboard lists the account's exam days, newest first, and a
day that is over has a report at `/dashboard/exam-days/<id>`: how many
questions were correct for the day, for each block, and by system, discipline
and physician task; how many of the questions the student had been given
before; and how the clock was used. It is totals only. No question, answer or
key is on either page or in anything they send, and a day that is still
running shows no count anywhere.

A day has a report once it is over and one of its blocks was opened and
closed. A day's clock can run out with the exam closed and no block opened,
and such a day is listed with no report. So the last screen says "Your report
is on your dashboard" only in the page that loaded a block of that day itself.
For a day it finds already over, and for a day the server ended early, it
says the day is on the dashboard and promises nothing more (`sessionMarkup()`
in `js/app.js`).

A stored day says it is running until something reads it. Both pages bring a
day up to date before they say anything about it, as `GET /api/exam-session`
does, so the first request after a day's time ran out finds a finished day.

Nothing is stored for the report. It is worked out, each time it is opened,
from the day, its blocks, the answers given and each question's key and tags.

- `lib/exam/report-core.ts` holds every rule, numbered as in the design
  (`docs/superpowers/specs/2026-11-13-exam-day-report-design.md`), with no
  database and no clock in it. `test/unit/report-core.test.mjs` holds each
  rule against a day built by hand.
- `lib/exam/report.ts` reads the rows. It uses the service role, which can
  read every account's rows and the key, so the page asks the sign-in service
  who is signed in first and every query carries that id.
- `lib/exam/db.ts` gives every request of that client a signal of its own.
  While a page is rendered, Next.js hands two identical reads one answer, and
  a day that was just brought up to date has to be read again from the
  database. `test/unit/db-client.test.mjs` holds it.
- `lib/exam/report-words.ts` and `lib/exam/report-labels.ts` turn lengths of
  time, block numbers and the subjects' keys into words. Dates and times are
  shown in the reader's own zone by `components/site/LocalTime.tsx`. The
  server cannot know that zone, so what it sends says UTC and is labelled UTC
  until the page is live.
- The pages are `app/dashboard/page.tsx` and
  `app/dashboard/exam-days/[id]/page.tsx`. Every word of the report is in the
  second.

Two things keep an old answer comparable with today's key. Days that began
before `REPORTS_START` in `lib/exam/report-core.ts` have no report: the first
questions were rewritten under their old numbers before that date. And from
that date on, a question that is live keeps its right answer at its letter
("Editing a question that is live"). `test/unit/report-premises.test.mjs`
fails if the report is ever without the record that holds that rule, or
without the privacy page's line that names the report.

`test/web/exam-report.test.mjs` reads both pages from the built site against
the live database, as two accounts of its own: what a finished day shows, that
no question id, stem or right answer is in either response, that another
account, a running day and an unknown address get a 404, that a day left
running when its time ran out is finished by the first request for it, and
that a phone is not scrolled sideways. It sends no email and removes its rows,
so it can be run alone:

```bash
npm run -s build && WEB_TEST_PORT=3111 node --env-file=.env.local \
  --test-global-setup=./test/web/global-setup.mjs --test test/web/exam-report.test.mjs
```

## The daily dashboard

`/dashboard` is where a student lands after signing in. From the top: what to
do today (the exam day that is running, the study block left open, a first
ten-question block for a new account, or a new study block), how they are
doing (all time, the last 7 days, how many live questions they have not been
given, week by week, and the full exam days they have sat), the same count by
system and by discipline with the weakest first, the last eight study blocks
with each block's own score, and the exam days with their reports.

What a number means is decided in one file, `lib/exam/progress-core.ts`, and
written out in `docs/superpowers/specs/2026-11-13-study-dashboard-design.md`
under "What the numbers mean". In short:

- **A question counts once**, in the first block it was given in. A second
  attempt changes no headline figure. A recent study block's own line is the
  one place that shows a block's score with its repeats.
- **A question left blank counts as given and not correct**, as it does in
  the exam-day report.
- **Only a finished block counts**, and a block of an exam day only once that
  day is over. An abandoned block and an open block add nothing, though their
  questions are no longer "new to you".
- **A percent is shown from ten questions up.** Below that the counts are
  shown without one.
- **Blocks begun before November 13, 2026 are not read.**

Nothing is stored for the dashboard. Each request reads the student's blocks
and answers and counts them (`lib/exam/progress.ts`), with the service key, so
every query on blocks and exam days carries the signed-in student's id. The
page holds totals only: no question id, stem, option or key.

The dashboard actions use the exam addresses defined in `lib/exam/launch-link.ts`.

| Button | Address | Where it leads |
|---|---|---|
| Start 10 questions | `/exam/index.html?size=10&start=study` | Starts ten questions on an ordinary dashboard activation in the same tab |
| Customize block, Resume your block | `/exam?start=study` | Study Mode setup or the open study block |
| Sit a full exam day, Open the exam | `/exam` | Exam Mode first |

The exam's redirect carries a size over only if it is 10, 20, 30 or 40, the
word `study` only as `start`, and nothing else of the address. The immediate
ten-question start also requires a one-time intent set in the dashboard tab
when the student activates the link. Visiting or prefetching the address
alone opens setup. On the start screen, the half that leads is drawn
as the card and has the keyboard on its button, so Enter begins what the
dashboard's button named. The study button says which block it begins
("Begin 10-question block") and follows the size chosen. A size in the address
is followed once; that the reader came for a study block holds for as long as
the page is open, so the start screen after a block still leads with Study
Mode.

A study block's clock runs in the browser, and the dashboard shows no time.
A study block's score is not stored: a recent block's line is counted again
from the stored answers and today's key. Each line's date links to that
block's own page, and "All study blocks" to the list of every finished one:
see **A study block, opened again** below.

`test/web/dashboard.test.mjs` reads the page from the built site against the
live database, as two accounts of its own: that a repeat is not counted twice,
that a blank counts against the percent, that an abandoned and an open block
add nothing, that another account sees none of it, that no question id, stem
or option is in the response, and that a phone is not scrolled sideways. It
sends no email and removes its rows, so it can be run alone:

```bash
npm run -s build && WEB_TEST_PORT=3111 node --env-file=.env.local \
  --test-global-setup=./test/web/global-setup.mjs --test test/web/dashboard.test.mjs
```

## A study block, opened again

A finished study block is kept. `/dashboard/blocks/<id>` shows it one
question at a time, whole: the stem, its figures and the options, with the
answer given and the correct answer marked on the options in words ("Your
answer", "Correct answer"), the question's system and disciplines, whether it
was marked, how long it was open, the answers it went through, and the
explanation when an approved one exists. A question without one shows
nothing in its place: no line says that an explanation is missing (see
**Explanations** below).

A rail lists every question of the block with its result. Links at the top
show only the questions that were incorrect, marked, open for more than 90
seconds, or changed, and Previous, Next and the left and right arrow keys
(`ReviewKeys.tsx`, held by `test/unit/review-keys.test.mjs`) walk the
questions of that filter. The address says where the reader is:
`?show=<filter>` for a filter, `?q=<n>` for a question, and a question its
filter does not hold is shown with the filter dropped. What the address does
not know is ignored. `/dashboard/blocks` lists every finished study block,
newest first.

Three things about the page were measured and are held by
`test/web/block-review.test.mjs`:

- A link to a question ends in `#question` and lands on the question. On a
  375 by 667 screen, without it, the next question's heading arrived 493px
  down the screen, under the rail.
- The title names the question ("Question 4 of 10 · Study block"). The path
  does not change from one question to the next, and the title is what a
  screen reader is read when a link is followed.
- The rail's links are not fetched ahead of time (`prefetch={false}`). With
  the default, a block of ten made nine requests ahead for each question
  read, each through the sign-in check. Previous and Next are fetched ahead.

The end screen of a Study Mode block leads here. The server's answer to
`POST /api/block/<id>/end` carries the block's review address (`review`), and
the exam screen (`js/modals.js`) draws "Review this block" beside "Return to
Start Screen", under the score and above the key, and makes each question
number of the answer key a link to that question. The exam screen checks the
address's shape and builds none of its own, so the sample, which has no block
on the server, has no link. A block begun before `REPORTS_START` has no
review page, and the server gives it no address.

An option that is a row of a
table is written with the names of its columns ("Serum Calcium: Increased;
…"), as the exam screen reads it aloud, and a chart in a stem is shown as its
numbers. A stem with a part the page cannot show (a table or a list in the
stem: the bank has none today) is shown as its plain words, and
`test/unit/block-review-core.test.mjs` fails on the day the bank gains one.

The page states what happened and nothing else: no advice, no prediction, and
nothing about any other student. Its rules are in one file,
`lib/exam/block-review-core.ts`; which rows are read, and whose, is in
`lib/exam/block-review.ts`. The block is read by its id and its owner's id,
and nothing else is read until it is found. An open block, an exam block
(its day has its own report), an abandoned block, a block begun before
November 13, 2026 and another account's block are all "no such page".

### How a block is taken is recorded

From the instant in `ACTIVITY_START` (`lib/exam/activity-core.ts`), the exam
screen keeps, for each question of a block: when it was open and for how
long, each change of answer and of mark and when in the block it happened,
how many answers are struck out, how many highlights there are, whether
there is a note, and how often the lab values and the calculator were
opened. For the block: whether its clock or the student ended it, and how
much of its clock was used. Time counts only while the page is visible and
the screen is not locked.

Nothing recorded is shown for a block that began before that instant, and
its page says from when times are recorded. Such a block was open when
recording was turned on, so its record begins part-way through it and its
times would be too short. This is why `ACTIVITY_START` is set a little after
the release that records went live, never before it. A later block with
nothing recorded says that no time was recorded for it.

What a note says, which words are highlighted and which answers are struck
out never leave the browser. `js/activity.js` takes a count, a count and a
yes-or-no from them, and `test/unit/legal.test.mjs` holds that file, the
table's columns and the privacy page to each other.

Recording must never cost an answer. So it has a path of its own, end to end:

- `js/activity.js` makes the record and hands it to `S1.api.syncActivity`,
  which never throws and returns nothing. The public sample does not load
  the recorder at all.
- `js/api.js` sends recordings one request at a time to
  `PATCH /api/block/<id>/activity`, gives up on one after 20 seconds, and
  keeps what it could not deliver. `flush()`, `endBlock()` and
  `abandonBlock()` never send a recording and never wait for one.
- The route (`app/api/block/[id]/activity/route.ts`) keeps a question's
  record whole or drops it whole (`cleanActivity`), and calls
  `save_block_activity`, which keeps the record with the longer time open.
- The tables (`block_item_activity`, `block_activity`) have **no foreign key
  to `blocks`**. One was measured making the save of an answer wait almost
  three seconds behind a recording: the check on a foreign key holds the
  block's row, and saving an answer locks that row. A trigger on `blocks`
  deletes a block's recordings with it instead, and an advisory lock on the
  block's id keeps a recording in flight from outliving its block.
  `supabase/migrations/20261116000000_block_activity.sql` says how, and
  `test/database/block-activity.test.mjs` holds it on a real database: an
  answer is saved while a recording is still in flight.

`test/web/block-review.test.mjs` reads the pages from the built site against
the live database, as two accounts of its own, and its last test runs the
whole chain in a browser: exam screen, request, database, and the page as
reached from the end screen's own link. It sends no
email and removes its rows, so it can be run alone:

```bash
npm run -s build && WEB_TEST_PORT=3111 node --env-file=.env.local \
  --test-global-setup=./test/web/global-setup.mjs --test test/web/block-review.test.mjs
```

## Explanations

This release pairs all 8000 questions with approved explanations. Every new question is authored with its teaching point, answer rationale, and distractor explanations. During the owner-authorized expansion through 8,000, independent blind solving and editorial review precede each release. The approval manifest identifies the actual reviewer and the release authorization. See `docs/APPROVED_EXPLANATIONS.md` for the record.

**Where it is.** `data/approved-explanations.json` is the manifest of
approved explanations, and the seed (`tools/seed-items.mjs --explanations`)
writes each into its question's private `items.explanation` column. On
2026-11-17 the manifest held 180 of the bank's 684 questions
(`node tools/approved-explanations.mjs` prints the count), approved in nine
batches of 20. The live bank was seeded seven times that day (17:33, 18:12,
18:30, 18:59, 19:44, 21:51 and 22:53 UTC; the 18:59 load carried the fourth
and fifth batches, the 21:51 load the seventh and eighth). Read back from
the database after the last: 684 live
questions, each the same as the bank's, 180 of them with a stored
explanation, and each of the 180 passing the check the
site makes before it shows one. The pages have not been read with one of
them in a signed-in browser on the live site. A later batch reaches a
student the same way: approved into the manifest, then seeded.

**What a study block may deal.** Only the questions that have an explanation
the review page would show (`studyBank` in `lib/exam/plan.ts`, which asks
`hasShownExplanation` in `lib/exam/explanations.ts`; Logan, 2026-11-17). A
question joins study blocks when its explanation is seeded and leaves them if
its wording changes after the review. The exam day is not narrowed: it needs
280 questions and deals from the whole bank. Measured that day when 120
were explained (not measured again since): every size on the start screen can be filled, and a new student
meets no repeat in two blocks of 20 or one block of 40. Design and the rest
of the measurements:
`docs/superpowers/specs/2026-11-17-study-blocks-explained-only-design.md`.

**Its parts.** A record keeps the plain `text` it always had and, beside it,
`parts`: the point of the question, why the correct answer is correct, and
one entry for every other option, by its letter. The text is written from the
parts by one function (`textOf` in `lib/exam/explanations.ts`). A record is
shown only if its `questionHash` is the question's as it is today, its parts
fit the question's options, and its text is the one its parts give.
Otherwise nothing of it is shown. The column allows the added field, so the
format needed no migration.

**Where it is shown.**

- The block review page, in this order: the point; why the answer the
  student gave is not correct, when it was a wrong one; why the correct
  answer is; the other options (`teachingOf` in
  `lib/exam/block-review-core.ts`). The page is open to every account.
- The end screen of a study block: the point, under the question's row of
  the answer key. The question number beside it links to that question on
  the review page.
- The exam-day review (`/dashboard/exam-days/<id>/review`): the text whole.
- A question without an approved explanation shows nothing in its place on
  any of the three.

**Drafts.** `data/draft-explanations.json` holds what has been written and
not yet read. A draft carries no approval, and the file is neither seeded
nor served. Each statement of fact in a draft is listed with the page of
First Aid for the USMLE Step 1 2026 it was checked on, written "First Aid
2026, p. 296" (the page printed in the book), or marked as not in the book
with the reason. The book is used to check a statement and never copied
from. The pages stay in the repository and are not shown to students.

```bash
node tools/draft-explanations.mjs          # check the drafts against the bank and the manifest
node tools/draft-explanations.mjs sheet    # write explanation-drafts.html, one page to read and mark
node tools/draft-explanations.mjs approve --reviewed-by "…" --reviewed-at <UTC time> --source "…" q01 q02
```

`approve` moves the named drafts into the manifest. The reviewer's name, the
time of the review and the version that was read are given to it and are
never written by a tool. `test/unit/explanation-parts.test.mjs` and
`test/unit/draft-explanations.test.mjs` hold the format and the drafts.

## Resetting a password

One address, `/forgot-password`. Which screen a visitor sees is decided on
the server from what they arrive with (`app/forgot-password/page.tsx`). Which
words the screens use is decided by one switch, `RESET_EMAIL_HAS_CODE` in
`lib/site/reset.ts`, because the reset can run on either of two emails: the
site's own, which is the one that goes out, and Supabase's default, which
goes out only if the site's own is parked.

### The email that goes out: a code, and a link for any browser

`supabase/templates/recovery.html`, with the subject "Reset your firstpass
password", from `firstpass <no-reply@firstpassmd.com>`, delivered through
Resend and signed for the site's own domain. It carries an eight-digit
code, and a link to `/forgot-password?token_hash=…`. Either one finishes
the reset. The switch is `true`, and the screens are these:

- **An email address**, and "Email me a code". An address with no account
  gets the same next screen. That does not hide who has an account, and
  nothing on the site does: see the two limits under "Either way".
- **"Check your email."** One form: the code from the email, and the new
  password. A code typed with a space or a hyphen in it is read as its
  digits. A code that does not work is said so on the form, and nothing
  that was typed is lost. A cookie (`fp_reset`, one hour, holding the
  address that asked) keeps the visitor on this screen across a reload and
  tells the form whose code it is. It is the only cookie the site sets for
  itself, the privacy policy says so, and `test/unit/legal.test.mjs` holds
  the two together. Under the form are "Send a new code" and "Use a
  different email".
- **The link** opens "Choose a new password" in any browser, on any device:
  one field. Opening it redeems nothing. The token is spent when the form
  is sent, so a mail scanner that fetches the link before its reader does
  leaves it working. A link that has been used, or is too old, goes back to
  the first screen, which says so and offers a new one.

Its rules belong to the sign-in service (GoTrue v2.195.0 on the live
project when they were read and run; v2.197.0 since, on 2026-11-13). Each
is read in the service's source at the earlier version, and run where a
date says so:

- **One email, used once, either way.** The code and the link are two
  readings of the one reset token the service keeps for an account, so
  finishing by either spends both. Run on 2026-11-13 (UTC), both ways
  round, first with a code and token from the service's admin interface
  and no email, then with a real email each way: the code typed, then the
  same email's link refused in a browser that never asked; the link used,
  then the same email's code refused on the page that asked. After each
  refusal the password chosen first still signed in.
- **For an hour**, counted from when the email was sent (`otp_expiry` in
  `supabase/config.toml`). The email and the page both say an hour, and
  `test/unit/password-reset.test.mjs` holds them to that number.
- **The newest email is the one that works.** Each email the service sends
  replaces the token, so the code and link in an earlier email stop
  working, and the page says so when a new one is sent. A request the
  service refuses, inside the minute or over the hourly limit, sends
  nothing and replaces nothing: the email already in the inbox still
  works.
- **Nothing kept in the browser decides it.** Supabase's default link can
  only be finished with a cookie the sign-in library leaves in the browser
  that asked (below). The site's own email needs none, so while it is the
  one going out the site takes those cookies out again as they are written
  ("What the site removes", below). The reset cookie only says whose code
  is being typed, and the link carries all it needs.
  The service marks a token that was asked for the library's way (`pkce_`
  in front of it): its source accepts a typed code against a token so
  marked, and looks the link's token up exactly as the email carries it.
  The browser tests and the rehearsal take their token from the admin
  interface, which does not mark it, so only a real email runs that part.
  The two of 2026-11-13 were asked for the library's way, and both
  finished ("How it is tested", below).

### If the site's own email is parked: Supabase's default

A link and no code, subject "Reset your password" (and, through Supabase's
built-in sender, from "Supabase Auth"). It is what went out until the
site's own email was registered, and what would go out again if that
registration were parked. Supabase takes an email of ours only from a
project that sends through a mail sender of its own or is on a paid plan.
On 2026-11-12, with its built-in sender, it answered: "Email template
modification is not available for free tier projects using the default
email provider. Please upgrade your plan or configure a custom SMTP
provider." The refusal takes every other sign-in setting in the same push
down with it. So if the project ever stops sending through a sender of its
own, the three lines that register the email in `supabase/config.toml` go
back behind `# ` and the switch goes back to `false`, in one change.
`test/unit/password-reset.test.mjs` holds the switch to those lines: parked
and `false`, or live and `true`, never one without the other.

With the switch `false` the screens are these:

- **An email address**, and "Email me a link". An address with no account
  gets the same next screen. That does not hide who has an account, and
  nothing on the site does: see the two limits under "Either way".
- **"Check your email."** Nothing to type. The screen says the two things
  that decide whether the link works: open it in this browser, and within
  five minutes. A cookie (`fp_reset`, one hour, holding the address that
  asked) keeps the visitor on this screen across a reload. It is the only
  cookie the site sets for itself, the privacy policy says so, and
  `test/unit/legal.test.mjs` holds the two together. Under it are "Send a
  new link" and "Use a different email".
- **The link** goes to the sign-in service and comes back to
  `/auth/callback?code=…` (`app/auth/callback/route.ts`), which exchanges
  the code for a session and sends the browser on (`afterEmailLink` in
  `lib/site/reset.ts`). A link that opens goes to `/account/password`: one
  field, and whose password it is. A link that does not open goes back to
  `/forgot-password` in a browser that asked, which keeps its place and
  says the link has expired or been used; anywhere else it goes to the
  sign-in page, which says why and how to get a new one.

That link has rules of its own. They belong to the sign-in service (GoTrue
v2.195.0 on the live project) and to its libraries (`@supabase/ssr` and
`@supabase/auth-js`), not to the site, and the site can only say them and
stay out of their way. Each was measured against the live service with a
real email on 2026-11-13 (UTC), from a local build, unless it says
otherwise. The libraries were then at 0.12.5 and 2.112.4. They were upgraded
later that day, to 0.12.7 and 2.119.0, and no email of this kind has been
run on those: it is not the email going out. The upgrade changed nothing in
what the libraries keep in a browser. How that is known, and what holds it
from here on, is under "The newest ask wins".

- **Only in the browser that asked.** When a reset is asked for, the library
  leaves a cookie in that browser, and the link cannot be finished without
  it. Supabase's guide says the same, and the one time a link met the wrong
  cookie (below) it failed. A fresh link was not opened in a second
  browser.
- **For five minutes.** What the service keeps to finish a link lasts 300
  seconds, counted from when the link was asked for and not from when it is
  opened (its source says so, and Supabase's guide to this kind of link
  gives the same five minutes). A link opened 14 seconds after asking
  finished the reset. One opened 330 seconds after asking, in the browser
  that asked, did not: the service still handed over a code, the exchange
  failed, and the browser was sent back to "Check your email" with its
  place kept. The token in the link is good for an hour (`otp_expiry`),
  which is not the limit that bites.
- **The newest ask wins, a refused one included.** The service notes every
  request for a reset before it decides whether to send anything, and
  finishes a link against the newest request it has noted for the account.
  The browser, for its part, is left holding what goes with the newest
  request it made. So "Send a new link" pressed inside the minute, which is
  refused and sends nothing, does not break the link already in the inbox:
  asked, refused at once, then the first email's link opened in that
  browser, and the reset finished. What the browser is left with is the
  work of two libraries and the design of neither: `@supabase/auth-js`
  writes the new cookie before it asks and, when the service refuses, asks
  for it to be removed again; `@supabase/ssr` sends the write to the
  browser at once and never sends that removal from a server action. So the
  cookie has to be left exactly as they leave it. Holding the earlier
  cookie back, so that the earlier link would keep its own, was tried, and
  that link then failed (see `send()` in `app/forgot-password/actions.ts`).
  By the same rule an ask from a second browser should move the link there.
  That was not tried.

  Two tests hold the libraries to this. `test/unit/reset-cookies.test.mjs`
  runs them with the sign-in service stubbed out, so it needs no network
  and runs with the unit tier on every pull request, a dependency update
  included: the cookie follows the newest ask, a refused ask leaves its
  value there, and a link is finished with that value.
  `test/web/password-reset.test.mjs` ("asking again too soon") holds the
  same in a browser against the live service. No pull request runs that
  tier, so it is still the one to run by hand after an upgrade of either
  library.

  The upgrade of 2026-11-13, from 2.112.4 and 0.12.5 to 2.119.0 and 0.12.7,
  changed none of it. In auth-js the functions that ask for a reset,
  exchange a link's code, and write, read and remove these cookies are the
  same in both versions, compared function against function. In
  `@supabase/ssr` the file that handles cookies changed in one function, in
  how it takes its `cookies` option and hands over response headers, and
  not in which cookies it passes on. With the service stubbed out, both
  pairs of versions passed the unit test and left the same cookies in every
  case tried. And the browser test passed after the upgrade.

  The cookie a link is finished with has one fixed name, and it is not the
  only one the libraries leave. auth-js also keeps each request's value in
  a cookie of its own, and a list of those: the newest five. So one ask
  leaves three cookies, and asking again leaves up to seven, each for 400
  days. Left to the libraries, finishing the reset does not clear them:
  finished with the site's own email, by the code or by the link, every one
  of them stays, and finished by a default link, the fixed one goes and the
  others stay. Signing out clears them all. Creating an account leaves the
  same three, since the library prepares for a confirmation link whether or
  not the service will send one. Three asks on a local build left the fixed
  cookie, three of the other kind and the list in a real browser, each for
  400 days; the rest was run with the service stubbed out, on both pairs of
  versions (2026-11-13). While the default email is the one going out, the
  site leaves all of this exactly as it is. While the site's own is, it
  removes them ("What the site removes", below). A link is finished
  with the fixed cookie because `/auth/callback` does not say which request
  it is finishing. The library's source calls its write of the fixed cookie
  a "deprecation-window dual write", so a later version may stop writing
  it. Both tests fail on that day, and the callback will then have to name
  the request.
- **Once.** The service spends the link the first time it is opened, whether
  or not the reset is then finished. The late link above, opened a second
  time in a browser that never asked, landed on the sign-in page. A mail
  scanner that fetches a link before its reader does would spend it the
  same way. That was not tried.
- **A link the service will not honour** (used, or never real) comes back
  with no code and with the service's own account of the error, twice: in
  the query of `/auth/callback`, which the route does not read (no code is
  all it needs to know), and again after a `#`, which the browser carries
  along to whichever page the site sends it to. Nothing reads that either,
  and a test that waits for an exact address will not see one. A link that
  is only too old is different: it comes back with a code, and fails when
  the code is exchanged.

### Either way

The password is saved and the account is signed in, and the dashboard says
"Your password has been changed." Saving a password ends the account's
other sessions at the sign-in service. A browser that was signed in is
turned away at once by the pages that ask the service who it is, which are
the dashboard and the account pages. The token it already holds still passes
the first gate (`proxy.ts`), which checks a signature and asks nobody, until
that token runs out. A signed-in account changes its password at
`/account/password`, with one field.

The sign-in service then emails the account: "Your firstpass password was
changed" (`supabase/templates/password-changed.html`, turned on in
`supabase/config.toml`, since 2026-11-13). It goes out by itself whenever a
password is saved, at the end of a reset or from `/account/password`, so
the owner of an account hears of a change they did not make. It names the
account and carries one link, to `/forgot-password`, and nothing that signs
its reader in. Nothing on the site waits for it: in the service's source
(GoTrue v2.197.0, `internal/api/user.go`) a notice that cannot be sent is
noted in its log and the password is saved all the same. A password that
is the one the account already has is refused before that point, so
saving the same one again sends nothing. `test/unit/password-notice.test.mjs`
holds the email and its setting. Two things follow for anyone running the
tests: a reset is two emails now, the code and the notice; and the service
cannot leave some accounts out, so every password the browser tests save
sends a real notice to one of their own test inboxes, four to a run.

Two limits belong to the sign-in service, not to the site. It will not email
one address twice in a minute: the page says one was just sent and how long
to wait. And it allows the whole project a set number of emails an hour:
past that, the page says to try again in an hour. The number was two with
Supabase's built-in sender. With a sender of our own it is the one in
Supabase's dashboard under Authentication, Rate Limits, which read 25 on
2026-11-13, as Resend's set-up left it, and the note above `email_sent` in
`supabase/config.toml` says why it is not set from this repository. Resend
has limits of its own beneath that one: on its free plan, 100 emails a day
and 3,000 a month. The two refusals carry the same error code and differ only in
their sentence (`lib/site/reset.ts`). The hour is a fixed window, counted
from when the service last started, and not the sixty minutes before the
request: its source says so, and on 2026-11-13 four emails were accepted
between 00:17 and 00:43 UTC, which a rolling hour of two would have refused.

Both refusals come only for an address that has an account. For one that
has none, the service answers as if it had sent and applies neither limit
(its source returns before it reaches them, and the browser tests rely on
it: they ask twice in a row for an address with no account, and nothing is
sent). So the reset page does tell an address with an account from one
without, as sign-up does outright when it says an address already has one.
Hiding that starts with a confirmation email at sign-up, which the built-in
sender could not carry and a sender of our own can: turning it on is a
decision of its own (`docs/GO-LIVE.md`).

### What the site removes

The sign-in library keeps cookies in the browser for a link in one of
Supabase's default emails: three for every reset asked for and for every
new account, up to seven after several asks, each for 400 days ("The newest
ask wins", above). While the reset email is the site's own and sign-up
signs the visitor straight in, no such link is ever sent, and nothing reads
them. The privacy policy says firstpass sets only the cookies it needs. So
since 2026-11-13 the server actions take them out in the same answer that
would have set them, and the browser never keeps one:

- when an account is made and signed straight in (`app/signup/actions.ts`);
- when a reset is asked for, whether the service accepts or refuses it;
- when a reset is finished, and when someone signs in. These two are for a
  browser that made its account or asked for a reset before the site did
  this: what it was left with goes the next time it does either.

`lib/site/link-cookies.ts` is the rule and the reason. All but the first
run only while `RESET_EMAIL_HAS_CODE` is `true`: while Supabase's default
email is the one going out its link opens with these cookies and nothing
else, so they are left exactly as the libraries leave them, and
`/auth/callback` never removes one. `test/unit/reset-cookies.test.mjs` runs
the removal on what the two libraries really write, with the service
stubbed out, so a library that starts keeping a cookie under a name the
site does not know fails on the pull request that brings it. The browser
tests hold all four against the live service: a new account from the
landing page; an ask that is accepted, a reset finished by its link and a
sign-in, each in a browser that arrives carrying cookies from before; and
an ask that is refused, and "Send a new code" pressed too soon. A browser
that has such cookies and never signs in, asks or signs out again keeps
them until they run out.

### Applying sign-in settings

`supabase config push` has no preview. Without a terminal it takes silence
for a yes, after one millisecond, and it compares the whole of
`supabase/config.toml` with the live project, not the line that was edited.
`tools/config-push.py` runs it inside a terminal of its own, so that the
questions wait for an answer:

```bash
python3 tools/config-push.py rehearse   # proves, on a harmless local command, that answers are waited for and obeyed
python3 tools/config-push.py preview    # answers no to every section, prints the differences and their fingerprint
python3 tools/config-push.py apply --differences <fingerprint>   # yes to the sign-in section, for those differences only
```

`apply` says yes only if the differences still have the fingerprint that
`preview` printed, that is, only to what somebody read, and it says no to
every other section. `preview` hides any value that looks like a secret, and
a hidden value is not one anybody read, so `apply` also says no to
differences that change one, unless it is given `--hidden-values-ok`. At a
question nobody answers the CLI answers yes by itself after ten minutes; the
tool's own timer ends a stalled run after two, and cannot be set past five.
`--project-ref` names a project other than the linked one.
`test/unit/config-push.test.mjs` runs the tool's own check of what it would
answer.

The mail sender is not in that file. It is connected from Resend's own
dashboard, and `[auth.email.smtp]` stays commented out: with the table left
out a push neither compares nor sends anything about the sender, and
declared it would overwrite the live sender or switch it off (the note
above the table says which). `test/unit/password-reset.test.mjs` fails if
the table is declared.

Connecting the sender still changed one setting that is in the file. On
2026-11-13 Resend's set-up for Supabase left the live project willing to
email one address as often as once a second (`max_frequency`), where the
file says once a minute. The next `preview` showed it beside the reset
email's subject and body, and one push, on Logan's yes for each, registered
the email and put the minute back. The minute is the one to keep: the page
says "less than a minute ago" when the service refuses, and two browser
tests mint a reset and then ask, leaning on that refusal to send nothing.
At one second their ask would be accepted and a real email would go out.
`test/unit/password-reset.test.mjs` holds the file to the minute, so the
answer to that difference is a push and never an edit. After a sender is
connected again, run `preview` before the browser tests.

A push is not live the moment it lands. After that one, `preview` said the
project was up to date within a minute, and an email asked for 48 seconds
after the push still went out as the old one. One asked for seven minutes
after it was the site's own. `preview` reads the setting as stored, not the
service as it is running, so the check that a change to an email took is an
email.

### How it is tested

`test/web/password-reset.test.mjs` takes the screens through a browser and
sends no reset email. Codes and link tokens for its test accounts are made
through the sign-in service's admin interface, which hands back what an
email would have carried. What a run does send, since the password-changed
email was turned on, is four of those: one for each password a test saves,
each to one of the tier's own test inboxes ("Either way", above). It
follows the switch: while the email carries a code, "by code" and the test
that the site removes the library's cookies run, and the tests of the
default email's waiting screen and of the cookie its link opens with are
skipped.

`test/unit/reset-cookies.test.mjs` is the one part of this that needs no
live service. It runs the two sign-in libraries with the service stubbed
out and holds what they keep in a browser for a default link ("The newest
ask wins", above), and that the site's removal takes all of it and nothing
else ("What the site removes").

Two things are out of its reach. `tools/reset-email-check.mjs` does both, by
hand and never as part of a test tier.

**The email itself**: that it arrives, who it is from, what it says, and
that nothing was added to it on the way. `ask` sends one real email, to a
throwaway account and a public test inbox. `finish` reads that inbox and
checks the email (`tools/reset-email-read.mjs`): one code, one link to
`/forgot-password` on the domain, no link to anywhere else and no picture.
A sender set to follow clicks or opens would add the last two. It then
finishes the reset on a local build, by the code (`PLAN=code`, the default)
or by the link in a browser that never asked (`PLAN=link`), and shows that
the other half of the same email is refused afterwards. The link in a real
email goes to the live domain whichever build asked, so the script takes
the link's token and opens the same page on the local build. `rehearse` is
the same steps with no reset email (the password it saves sets off one
password-changed email, to its own test inbox): it asks for an address that
has no account yet, which the service accepts while emailing nobody, then makes the
account and fills the email's own markup in with the code and token the
admin interface gives for it. Both plans were rehearsed on 2026-11-13
(UTC), and then run with a real email each, from a local build against
the live sign-in service. Every step went as expected:

- **By the code** (04:02 UTC). The email was in the test inbox 6 seconds
  after asking, from "firstpass", under the subject above: one code, one
  link to `/forgot-password` on the domain, no link to anywhere else, no
  picture. The code, typed 8 seconds after asking in the browser that
  asked, saved the password, the dashboard said so, and a second browser
  signed in with it. The same email's link, opened afterwards in a browser
  that never asked, opened the page and was refused when the form was sent.
- **By the link** (04:02 UTC). The same email, again 6 seconds after
  asking. The link, opened 8 seconds after asking in a browser that never
  asked, showed one field and saved the password, and another browser
  signed in with it. The same email's code, typed afterwards on the page
  that asked, was refused.

How an email travels was read from one sent through Resend earlier the same
hour (03:47 UTC, before the site's own email was registered): from
`firstpass <no-reply@firstpassmd.com>`, signed for `firstpassmd.com` (DKIM,
selector `resend`), handed over by Amazon SES with a return address under
`rsend.firstpassmd.com`, with no reply-to address. Not run: the email
opened in a real mail program (the test inbox shows its markup in a
browser), delivery to a mailbox that filters what it takes, such as Gmail
or Outlook (the test inbox takes everything, and the domain has no DMARC
record yet), and anything on the domain itself, which is on the go-live
list.

**A link from Supabase's default email that opens.** Only a reset the site
itself asked for has such a link, and only while that email is the one
going out. So this part runs with the switch `false`: `ask` and `finish`
then follow the default email's link, from a local build on port 3000 (the
one local address the project lists as a return address). The `probe` and
`dead` steps send nothing and run either way: the first prints which return
addresses the service accepts, the second what the service hands the
callback for a link it will not honour, and where the browser lands. It was
run for real twice on 2026-11-13, while the default email was the one going
out:

- **Asked, pressed "Send a new link" at once, then "Use a different email",
  then opened the link** (00:39 UTC). The email arrived in 13 seconds. The
  second ask was refused as too soon and sent nothing. The link, opened 14
  seconds after asking in the browser that asked, went through the sign-in
  service to `/auth/callback?code=…` and on to `/account/password`, though
  the reset cookie was gone by then. The password was saved, the dashboard
  said so, and a second browser signed in with it.
- **Asked, and opened the link 330 seconds later** (00:42 UTC), in the
  browser that asked: back to `/forgot-password?expired=1`, with "Check
  your email", the address, the note and "Send a new link" all in place.
  Then the same link in a browser that never asked: the sign-in page, with
  its note.

Two earlier attempts the same evening are why the code reads as it does.
The first lost its email: the script waited on an inbox page that never
refreshed, gave up, and deleted its account. The second ran with the change
described above, which held back the cookie from the first ask, and its
link ended on the sign-in page. Not run: the plain case of asking and
opening the link at once with nothing else pressed (the late run is the
plain case, opened late); a second browser asking in between; and anything
on the domain itself, which is on the go-live list.

## Tests

Two workflows run on GitHub. `.github/workflows/tests.yml` runs on Linux for
every pull request and every push to `main`: the type check, the unit tier,
the shell geometry, the launcher flow, the recording flow and the sample
block.
`.github/workflows/exam-screen.yml` runs on macOS, and only when the exam
screen, its data, the captures or the tests change: `test:item`,
`test:driver`, `test:labs` and `test:panels`. Those four measure text to half
a pixel against captures made with Arial, and a Linux runner sets the same
text in another face. `test:web` and `test:pixel` are run by hand: the first
signs in against the live database, the second compares screenshots made on
one particular Mac. `test:web` serves the built site on port 3100; a second
checkout of the repository on the same machine runs it on a port of its own
with `WEB_TEST_PORT=3180 npm run test:web`.

```bash
npm test           # unit + shell/item/driver/panel geometry + launcher flow + recording flow + sample flow
npm run test:pixel # visual diff against the captured reference
npm run test:all   # every stage, in one command
```

The shell geometry gate reads its expected values from
`reference/itd-measure.json` — computed styles captured from the real
driver — so those tests cannot drift from the thing they replicate.

`npm test`'s unit tier also gates the question set's content mix against
`reference/step1-specifications.json` — see **The question set** above.

`npm run test:flow` drives the real page end to end: which screen opens, what
Begin actually builds at each size, that the clock does not run behind the
launcher, that a reload resumes, and that all three ways out of a block leave
no resumable session behind. The unit tests either side of it cannot see any of
that — a perfect apportionment the launcher never calls passes every one of
them. It also runs an Exam Mode block on a clock moved by hand: the inactivity
warning after 4½ idle minutes and the break that follows it, the five-minute
warnings for the block and the day, and what each of those does to the other
and to whatever is open.

`npm run test:activity` drives the real page for what is recorded about a
block: what a question's record holds when it is left, what ending the block
sends, that hiding the page hands over what is unsent and stops the count,
and that answers save and the block ends when every recording request fails
and when one never answers.

`npm run test:sample` does the same for the public sample block, opened from
disk: five questions on a 7:30 clock, the score and the answer key, a reload
that resumes, the five-minute warning at 5:00 and no inactivity timeout, and
not one request leaving the page.

`npm run test:driver` holds the item body to the driver itself. It rebuilds
the driver's item frame from the stylesheet and DOM captured in
`reference/itd-item-frame.txt`, renders the same item in the app, and
compares eighteen elements' rectangles to half a pixel; it then scans the
app's render of the captured item for the same ink
`reference/step1-new-03.png` shows (Mark Question, the stem's six lines, the
options box, option A, Proceed to Next Item and its fill colour).

`npm run test:labs` does the same for the Lab Values panel. It rebuilds the
driver's frame from `reference/itd-panels.txt` and compares the header
controls, the tab strip and every cell of every row — box and text origin —
on all four tabs, with the SI column hidden and shown, to half a pixel. It
then checks sixteen pixel landmarks against `reference/step1-new-labs.png`
(the frame's border, close button, search field, tab strip, the rule above
each row, each line of text, the scrollbar gutter). Four further tests
re-create defects it was written for and require that they are reported. The
search is held to the driver as well: the same marks in the same boxes, the
underline on every tab that holds a match, and a table that does not scroll.

`npm run test:panels` gates the calculator's display: that the value fits
between its borders rather than being sheared by `overflow: hidden`, and
that the taller display does not push the keypad out of a fixed-height
dialog. It also holds the two warnings' text to the driver where the typeface
decides the size: the Return to Exam button, and the three lines of the
inactivity sentence.

`npm run test:item` gates the item column itself. `itd-measure.json`
captures 38 *shell* selectors and nothing inside the item, so until this
gate existed the question block — the thing this project is named for — had
no geometry assertion at all. It asserts the driver's own width ladder
(`reference/itd-item-frame.txt:2557-2560`), the `hasViewer` branch
(`:2648`, `:2652`), and the layout those widths are supposed to produce.
Every assertion in it has been watched go red against a deliberate
perturbation.

### The pixel gate's browser problem

`npm run test:pixel` screenshots in the `playwright` npm package's
Chromium. Every PNG under `reference/` was captured in a *different*
browser (the Claude-in-Chrome extension driving a real Chrome). The two
have already disagreed on a real defect once: the same page measured
1159px wide in one and 1174px in the other (a scrollbar-width difference,
fixed in commit `ed797c8`). So a raw diff against `reference/` conflates
two different things — actual CSS bugs, and pure cross-browser rendering
variance (font substitution, anti-aliasing, sub-pixel layout) — and the
test file says so up front rather than picking a pass/fail number that
can't tell them apart.

What the gate actually does:

1. **Self-check** — diffs the reference's own navy header band against a
   same-size strip of its own white body. This asserts a real difference
   (>50%) purely within one file, proving the harness can see one at all,
   plus a true-zero check (an identical crop diffed against itself must
   read exactly 0).
2. **Per-region gate** — diffs `left-rail`/`header`/`footer` against the
   reference and asserts each stays under a calibrated threshold.

The noise floor this environment couldn't establish (the Claude-in-Chrome
MCP extension wasn't connected when this gate was first built) was
measured independently in review: our own page, rendered identically in
both browsers and diffed against each other, agreed to within ~1% per
region. That means the multi-point residual this gate measures against
`reference/` is real, not environmental, and the per-region checks now
assert on it — `left-rail` ≤1%, `header` ≤4%, `footer` ≤2%, plus a Labs crop
at ≤5%. Current residuals are 0.43% / 0.79% / 0.52% / 3.06%, leaving
headroom against ordinary cross-run font-rendering jitter rather than hiding
a known gap.
See `test/pixel.test.mjs`'s file header for the full numbers and citation
trail, and `css/shell.css`'s `#railHeading` comment for a real defect (an
uncited `padding: 4px 0 0` pushing the rail heading ~3px low) that review
round found and fixed; restoring the driver's DOM order later reduced the
remaining rail residual from 3.15% to 0.43%.

`left-rail` keeps the most headroom: per-row pixel comparison confirms the
heading text now matches the reference exactly, and the remaining residual
localizes to numeral glyph rendering and a 1-2px difference in the
unanswered-dot icon whose container (`.navans`) was never captured in
`reference/itd-measure.json` — the icon's own SVG source is byte-identical
to the driver's, so there's no further citable fix without a live capture.
Run `npm run test:pixel` yourself and read `test/output/diff-*.png` to
judge.

## Fidelity

Colours, fonts and dimensions were measured from the live driver rather
than estimated. See `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`.

## Licence and attribution

Icons: Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0). See `NOTICE`.

This project replicates the visual design of the USMLE test delivery interface
for study purposes. The application itself ships no NBME stylesheets and no
NBME question content — every rule in `css/` is written fresh from the
measurements in `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`,
and `data/questions.js`'s items are original. Files under `reference/`
(`itd-inline.css`, `fred-classic.css`, two `.txt` captures and screenshots)
are captured NBME material kept as measurement source only — see `NOTICE` —
and are never served by the application. USMLE is a registered trademark of
the FSMB and NBME; this project is not affiliated with or endorsed by either.
