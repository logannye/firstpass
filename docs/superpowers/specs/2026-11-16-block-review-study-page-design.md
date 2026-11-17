# A finished study block, as a page to study from

## What was asked

Logan finished a 10-question block and was shown the end screen: the score,
the answer key, and one button, "Return to Start Screen". He asked whether a
student can review each question afterwards, and how that should be designed.
He was shown what exists, a mockup and three ways to build it, and said
**"Yes, build the page"**: the review page first, teaching text to follow in
batches.

## What was true before

- `/dashboard/blocks/<id>` already reviews a finished study block: every
  question on one page, each with its result, the answer given, the key, the
  time it was open, the answers it went through, and the question itself
  behind "Show the question". It is free for every account.
- Only the dashboard links to it. The end screen of the exam does not.
- No question has an approved explanation (`data/approved-explanations.json`
  is empty), so every question on the page read "An explanation is not
  available for this question."

## Ways considered

1. **Review inside the exam screen.** Tables and charts would be drawn
   exactly as tested. But the exam screen is the product's one promise (it is
   the exam's, to the pixel), teaching text needs a page made for reading, and
   the exam screen has no layout for a phone. Not taken.
2. **Explanations on the end screen only.** The smallest change, and already
   wired. But the end screen shows no question text, so there is nothing to
   study from, and it is gone when the student leaves it. Not taken.
3. **The review page, made into a page to study from, and linked from the
   end screen.** Taken.

## What is built

### The end screen (the exam's own code, Study Mode only)

- Under the score and above the key, a link drawn as the exam's button:
  **"Review this block"**, to `/dashboard/blocks/<id>`, with "Return to Start
  Screen" beside it. (Changed in review: the button used to sit under the
  key, it takes the keyboard, and the browser scrolled to it, which put the
  score and the link out of sight on a block of twenty or more.)
- Each question number in the answer key is a link to that question on the
  review page (`?q=N`).
- Both appear only when the server graded the block (there is a key on the
  screen). The sample has no block on the server and gets neither. Exam Mode
  ends a block without a key and is unchanged.
- "Return to Start Screen" keeps the keyboard.
- A block the review page will not show (begun before `REPORTS_START`) gets
  no link.

### The review page

One question at a time, shown open.

- **The rail** lists every question of the block with its result (correct,
  incorrect, not answered) and whether it was marked. The question on the
  page is named as current.
- **The filters** stay as they are (All, Incorrect, Marked, Over 90 seconds,
  Changed answer). A filter decides what Previous and Next walk through.
  Questions outside the filter stay in the rail, quieter, and choosing one
  drops the filter.
- **The question** is drawn whole: its stem, figures and options. The answer
  given and the correct answer are marked on the options themselves, in words
  ("Your answer", "Correct answer") and not by colour alone.
- **What happened**: time open, the answers it went through, marked. The
  question's system and disciplines are named, from the bank's own labels.
- **Previous and Next**, as links, and the left and right arrow keys. A link
  to a question lands on the question (`#question`), not on the top of the
  page. The rail's links are not fetched ahead of time.
- **The title** names the question on the page ("Question 4 of 10 · Study
  block"), so a tab, the history and a screen reader are told when it
  changes.
- **The explanation**, when an approved one exists, under the options. While
  no question of a block has one, the page says nothing about explanations;
  once any does, a question without one says so.

### The address

- `/dashboard/blocks/<id>`: every question, the first one shown.
- `?show=<filter>`: that filter, its first question shown.
- `?q=<n>`: question n. With a filter that does not hold question n, the
  question wins and the filter is dropped.
- Anything the page does not know (a filter it does not have, a number that
  is not a question of the block) is ignored.

## What is not in this change

- **Teaching text.** There is none to show yet. The order shown in the mockup
  (the point, why the answer given was wrong, why the key is right, the other
  options) needs explanations stored in parts; that format is decided with
  the first batch of explanations, not before it.
- **The public wording** that says firstpass has no answer explanations. It
  stays true until there are some.
- The exam-day review (`/dashboard/exam-days/<id>/review`), the list of
  blocks, and the dashboard.

## Decisions in here that are Logan's to overrule

- The review opens on question 1 with every question shown, not on the first
  incorrect one.
- The answer key's question numbers are the links to each question; there is
  no separate "Review" column.
- The correct answer is marked in the site's blue and a wrong answer in its
  red. The site has no green.
- A block with no explanations says nothing about them.
- "Return to Start Screen" moved from under the answer key to under the
  score, beside "Review this block".
