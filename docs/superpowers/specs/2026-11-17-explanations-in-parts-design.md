# Explanations in parts: design

2026-11-17. Approved by Logan the same day, by his answers to three questions
(the format, who sees explanations, the size of the first batch).

## Why

A student who finishes a study block can read it again one question at a time
(`/dashboard/blocks/<id>`), but no question has any teaching text. Logan asked
for students to be able to study the reasoning behind each question. The order
he was shown in a mockup: the point of the question; why the answer the
student gave was wrong; why the correct answer is right; the other options.
That order depends on the answer given, so an explanation has to be stored in
parts, with one entry for every wrong option.

## What Logan decided

- **The format** below: parts beside the plain text, no migration.
- **Explanations are free for every account.** The block review page already
  is, so nothing is built for this.
- **The first batch is 20 questions.**
- **The pages of First Aid are for review only** (his answer to "Should
  students also see the First Aid page under each explanation?", the same
  day). They stay in the repository, in the drafts and on an approved entry
  in the manifest; they are not stored in the database and not shown to
  students.

## Goals, and what is not one

- An explanation is shown in the mockup's order on the block review page.
- A draft cannot reach a student. It becomes an approved explanation only
  after Logan has read it, with the name, time and source of that review
  given by him and never written by a tool.
- Every statement of fact in a draft is recorded with the page of First Aid
  for the USMLE Step 1 2026 it was checked on, or is marked as having none.
- Not in this change: the public wording that says firstpass has no answer
  explanations (it stays true until some are approved and Logan approves new
  wording); the exam-day review's layout; any load into the live database.

## Approaches

1. **Parts beside the text (chosen).** The stored record keeps its six fields
   and gains `parts`. The column's check requires the six fields and allows
   others (`supabase/migrations/20261114130000_approved_explanations.sql`), so
   there is no migration. `text` is written from the parts by one function,
   and a record whose text is not the one its parts give is not shown. The
   places that print an explanation whole keep working unchanged.
2. **Parts only.** A cleaner record, but the column's check requires `text`,
   so it needs a migration, and the exam-day review and the end screen would
   have to be rewritten before anything could be shown.
3. **A table of its own.** A migration and new access rules for the same
   content, with nothing gained at this size.

## The format

```
{ status, questionHash, reviewedBy, reviewedAt, source,
  text,                       // written from the parts: textOf()
  parts: { point, right, wrong: { A: "...", C: "..." } } }
```

- `wrong` has exactly one entry for every option that is not the key, by its
  letter. The options are never reordered for a student, and `questionHash`
  binds their order, so a letter names one option for as long as the record is
  shown at all.
- Each part is one paragraph of plain words, at most 2,000 characters.
- A record without `parts` is still valid and is shown as its paragraphs.
- A record whose parts do not fit the question, or whose text is not theirs,
  shows nothing: half of a damaged record would be worse than none.

## Where it is shown

- **Block review page**: Explanation; the point; "Why D is not correct" (the
  answer given, when it was a wrong one); "Why B is correct"; "The other
  options". With a right answer, or none, every wrong option is among the
  others. The order is a rule of `lib/exam/block-review-core.ts`
  (`teachingOf`).
- **End screen of a study block**: the point only. Each question number there
  already links to the question on the review page. (Before this, the whole
  text would have been printed under every row of the answer key.)
- **Exam-day review**: unchanged. It prints the text whole, which for a record
  in parts reads: the point, why the key is correct, why each other option is
  not.

## Drafts

- `data/draft-explanations.json`, apart from the manifest. A draft is
  `{ id, questionHash, parts, checks }` and nothing else: any field of a
  review on it is refused. `checks` holds each statement of fact, the part it
  is in, and the page of the book (or `null` and why). A page is the page printed
  in the physical book, and is always shown with the book's name beside it
  ("First Aid 2026, p. 296"), as Logan asked on 2026-11-17.
- Nothing reads the file but `tools/draft-explanations.mjs`. It is not
  seeded, and it is not a file the site serves.
- `node tools/draft-explanations.mjs sheet` writes one page for Logan to read
  the drafts on (not committed). `... approve --reviewed-by --reviewed-at
  --source <ids>` moves the drafts he has read into the manifest.

## Decisions in here that are Logan's to overrule

- The end screen shows the point only.
- The headings on the review page: "Why D is not correct", "Why B is
  correct", "The other options".
- The first batch is spread over all eleven systems and every shape of
  question (a table of options, a chart in the stem, a figure, four to seven
  options), not drawn from one system.

## A question without an explanation shows nothing

When this was designed, a block that held an explained question said "An
explanation is not available for this question." under each of its other
questions (the review page's rule since PR #88), and the exam-day review said
it under every question without one. With 20 of 684 explained that would
have been most questions of most blocks. Logan decided on 2026-11-17: "if an
explanation is not available, simply don't highlight that". Both pages now
show nothing in its place, and `BlockReview.explained`, which only that line
read, is gone.

## Afterwards: the first batch was approved (2026-11-17)

Logan read the 20 drafts on the reading page and said: "They look good,
approve all 20". `approve` moved all 20 into the manifest with his name, the
time of that message (2026-11-17T17:16:56Z) and the version he read
(`data/draft-explanations.json` at commit `aaf869a`). The drafts file is
empty again. Nothing was seeded into a database, and the public wording that
says firstpass has no answer explanations was not changed.

## Afterwards: a second batch was approved (2026-11-17)

Since the first approval the first 20 were seeded into the live bank (17:33
UTC) and the public wording was changed to say "in-depth explanations",
"being added in reviewed batches" (`docs/POSITIONING.md`). A second batch of
20 was drafted and checked the same way. Logan said "Approve all 20", and
`approve` moved them into the manifest with his name, the time of that
message (2026-11-17T18:03:29Z) and the version he read
(`data/draft-explanations.json` at commit `650ef4d`). The manifest holds 40.
The drafts file is empty again. On his "Merge and load" the bank was seeded
again at 18:12 UTC, and all 40 were read back from the live database.

A third batch of 20 followed the same day: approved at 18:26:48 UTC as read
at commit `c928e67`, merged (#94) and seeded at 18:30 UTC. The manifest holds
60, and all 60 were read back from the live database.

A fourth batch of 20 was approved at 18:46:07 UTC as read at commit
`b842d58` and merged (#95) without a seed. A fifth was approved at 18:58:46
UTC as read at commit `b4e3831` and merged (#96); the live bank was then
seeded at 18:59 UTC with both. The manifest holds 100, and all 100 were read
back from the live database.

A sixth batch of 20 was approved at 19:36:16 UTC as read at commit
`8812910`, merged (#97) and seeded at 19:44 UTC. The manifest holds 120, and
all 120 were read back from the live database.

A seventh batch of 20, five of them human development, was approved at
21:24:11 UTC as read at commit `247bffa` and merged (#100) without a seed.
An eighth was approved at 21:50:41 UTC as read at commit `bb53005` and
merged (#101); the live bank was then seeded at 21:51 UTC with both. The
manifest holds 160, and all 160 were read back from the live database.

A ninth batch of 20 was approved at 22:51:37 UTC as read at commit
`6b6326b`, merged (#104) and seeded at 22:53 UTC. The manifest holds 180, and
all 180 were read back from the live database.
