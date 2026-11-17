# Study blocks deal only explained questions: design

2026-11-17. Asked for by Logan the same day: "only those that have
explanations generated can be used in practice tests ... so students can
review them after taking practice test blocks". He chose, when asked, that
the rule covers study blocks and not the exam day.

## Why

A finished study block is read again one question at a time, and the
explanation is what a student studies there. With 120 of 684 questions
explained, most questions of most blocks had nothing to study.

## What Logan decided

- **Study blocks** deal only questions that have an explanation.
- **The exam day is not narrowed.** It needs 280 questions. Planned from the
  120 explained on 2026-11-17, a day came out as 120 different questions and
  160 repeats; from the whole bank it has none. Its review shows an
  explanation where one exists, as before.

## Approaches

1. **Filter where the block is planned (chosen).** `planBlock` in
   `lib/exam/plan.ts` hands the planner only the stored questions whose
   explanation the review page would show (`hasShownExplanation` in
   `lib/exam/explanations.ts`, the same judgment the page makes). No
   migration and no change to any stored question. A question joins study
   blocks the moment its explanation is seeded, and leaves them if its
   wording changes after the review, with nothing to keep in step by hand.
2. **Mark the unexplained questions not live in the database.** The exam day
   reads the same mark, so it would need a second one; every batch would have
   to change marks as well as load text; and a mark can disagree with what the
   review page shows.
3. **A column or view in the database that says "explained".** The check
   hashes the question's content, which the site does in code; a copy of it in
   SQL is a second judgment that can drift from the first.

## What it does

- `studyBank(bank)` keeps the questions with an explanation to show;
  `planBlock` plans from those. The route is unchanged: it still reads every
  live question whole and passes the student's earlier blocks.
- A question with no explanation, a draft, a damaged record, or an
  explanation reviewed against an earlier wording is not dealt.
- The planner's other rules are untouched: seats by system, questions not yet
  met first, the physician-task ranges.
- Nothing already stored changes. A block in progress resumes with its own
  questions, and finished blocks open as before.

## Measured on 2026-11-17, with 120 explained

- Every size on the start screen (10, 20, 30, 40) can be filled.
- Repeats, as a mean over 200 simulated students with no earlier blocks:
  blocks of 10 have none in the first five; blocks of 20 none in the first
  two and 0.3 in the third; blocks of 30 none in the first and 0.1 in the
  second; blocks of 40 none in the first and 4.0 in the second. After about
  120 questions every block is questions met before, least recently given
  first.
- Explained questions by system: cardiovascular 12, respiratory-renal 17,
  social sciences 7, reproductive-endocrine 17, blood-immune 12,
  behavioral-nervous 12, gastrointestinal 12, musculoskeletal-skin 12,
  multisystem 12, biostatistics-epidemiology 6, human development 1 (q17).
  The one human development question is given whenever that system has a
  seat.

## Left as it is, and Logan's to overrule

- The dashboard's "New to you" still counts every live question the student
  has not been given, which an exam day can still deal. A study block draws
  from fewer. (Later the same day Logan decided that the size of the bank is
  disclosed nowhere on the site, and the figure was removed from the
  dashboard.)
- If the explained questions cannot fill a block of the size asked for, the
  start is refused as before ("item bank cannot satisfy a block of this
  size"). With 120 explained that does not happen at any size offered.
- The sample block on the public site is a fixed set and is not part of this.
