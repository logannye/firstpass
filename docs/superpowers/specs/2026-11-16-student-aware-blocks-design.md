# Study blocks that know the student

## What was asked

Logan asked how a practice block's questions and their order are chosen, and said what he wants: the order
and variety shuffled "to get as close to the distribution of questions that students need to prepare for as
possible". He was shown what the sampler does today and four changes, and answered "Yes, build it".

## What is true today (measured 2026-11-16)

Measured by running `js/blockplan.js`, the file the server runs, on the repository's 684-question file. The
live database was not read.

- A study block is planned by `plan(bank, n, spec, rng)`: seats per system by largest remainder over the
  published ranges' midpoints, a random draw inside each system, swaps inside a system toward the published
  physician-task mix, then an order in which no two neighbours share a system.
- **It has no memory.** The server never reads what the student has already been given. By a student's
  tenth 20-question block, 27% of the block is questions they have met; by the 34th, 64%, with only 61% of
  the bank met.
- **The rounding is the same every block.** Twenty seats always split the same way, so the 13 Human
  Development questions are never served at 10 or 20 questions, and Social Sciences is always 5% of a
  20-question block against a published 6 to 9%.
- **A bias.** The swap step takes the first suitable question in the order the bank arrives in. One
  question appeared in 27% of 20-question blocks, where an even share is about 3%.
- **Discipline is not steered.** Behavioral Sciences averages 7.3% of a block against a published 10 to
  15%. The bank itself holds 10.8%; the shortfall comes from the Social Sciences rounding above.

## Goals

1. A student is given questions they have not met before any question is repeated, system by system.
2. Over a student's blocks the mix converges on the published one, including the cells no single small
   block has a seat for. Every block still looks like the exam on its own.
3. No question is favoured because of where it sits in the bank.
4. The discipline mix is nudged toward its published ranges, without costing any of the above.

Not goals: any change to Exam Mode's day planner; weighting by what a student gets wrong; a stored plan or a
new table.

What would make this a failure: a block that cannot start because the history could not be read; a block
whose system mix leaves the floor or ceiling of its own share; a slower start a student can feel.

## Approaches

1. **Plan each block from the bank and the student's earlier blocks, storing nothing.** The planner is a
   pure function of the bank, the history and a random source, as the exam-day planner already is. Chosen.
   It needs no migration, resumes after a deploy, and absorbs a bank that changes under it.
2. A stored per-student queue (a shuffled tour of the bank, consumed block by block). It gives a perfect
   tour, but it is state to migrate every time the bank changes, and the mix would have to be re-planned
   anyway when a student changes block size.
3. Random draws with a penalty for recently seen questions. It reduces repeats without ending them, and
   does nothing for the rounding.

## The design

`planStudyBlock(bank, history, n, spec, rng)` in `js/blockplan.js`. `history` is the item ids of the
student's earlier blocks, oldest first. `plan(bank, n, spec, rng)` becomes the same call with no history,
so there is one code path.

1. **Seats per system, with the rounding carried.** Each system gets the whole part of its share of `n`.
   The seats left over go to the systems the student is owed the most: the largest
   `(served + n) x share - served_k - whole part`. A block's count for a system is therefore always the
   floor or the ceiling of its own share, and the running total follows the published mix. With no history
   this is exactly today's largest-remainder split. Integer arithmetic throughout, so a tie is a real tie
   and breaks by key name. At a size where every cell has a whole number inside its published range (40,
   of the sizes on offer), the count is also kept inside that range. At 10, 20 and 30 that cannot hold for
   every cell at once, and holding it for some starves the rest for good: at 20 the ten cells that have
   such a number pin all twenty seats, which is why Human Development is never served today.
2. **Unseen first.** Inside a system: questions never given to this student, in random order, then the
   rest, least recently given first.
3. **One search over swaps** (a drawn question for an undrawn one of the same system), which lowers, in
   this order:
   1. physician-task counts outside their published range for this block size;
   2. questions the student has met, then how recently;
   3. distance from the physician-task target, which carries its own rounding: the running total's share,
      held between the floor and ceiling of this block's;
   4. disciplines whose running total is more than one question outside their published range.

   Among the swaps that are equally the best, one is taken at random. That is what removes the bias.
4. **Order**, unchanged: no two neighbours share a system.

The discipline ranges reach the planner from the server only (`lib/exam/plan.ts` reads them from
`reference/step1-specifications.json`, as `lib/exam/report-labels.ts` already does). `data/step1-spec.js`,
the copy the browser is sent, still carries no discipline table. A spec without one is not steered by
discipline.

### The server

`lib/exam/history.ts`: `blocksGiven(db, userId)` reads the student's most recent 1,000 blocks (one request),
every mode and every status, and returns their item ids oldest first. The study path of
`app/api/block/route.ts` passes that to the planner. No migration.

## Decisions made here, Logan's to overrule

- **Every block counts as given**, whatever became of it, as the dashboard's "New to you" already counts.
  An abandoned block's unanswered questions count as met.
- **A repeat is worse than a small miss inside the published range.** Step 3 puts "met before" above the
  physician-task target, and below the published range itself.
- **If the history cannot be read, the block starts anyway**, planned as for a new student, and the failure
  is logged.
- **Exam Mode is left as it is.** A day never repeats a question within itself, but it does not look at
  earlier days or at study blocks.
- **Only the most recent 1,000 blocks are read.** Older ones are forgotten by the planner.
- Discipline is a nudge: it never causes a repeat and never moves a system or physician-task count. It
  allows one question of slack, which was measured: held to the range exactly, the few questions that can
  supply a missing discipline were given up to four times as often as the rest in a new student's first
  block. With the slack, no question got more than 1.4 times its even share, and over 100 students and
  1,400 questions each no discipline's running total was more than that one question outside its range at
  20, 30 or 40 questions (at 10: two questions, once in 154,000 checks). With no steering the totals
  strayed by up to 13.
- **Below 40 questions a single block can sit one question outside a published system range**, because a
  count is the floor or the ceiling of its exact share. Today's blocks never do, at the price above. The
  running total is inside every range from 100 questions on.
- **At 10 questions, the published ranges cost some repeats late in a pass through the bank.** The only
  whole number of Diagnosis questions inside 20 to 25% of ten is 2. Measured: in blocks 66 to 74, 28 to 38
  questions are repeated while unmet Diagnosis questions remain. Never at 20, 30 or 40.

## How it will be checked

Unit tests, written first, on the shipped bank and on small made-up banks: floor or ceiling per block; the
running mix within a measured bound; Human Development served at every size; no repeat while a system has
an unseen question; nothing from the block before; shares that do not depend on the bank's order; an
unknown or retired id in the history; the server passing the history and surviving a failed read. Then the
same measurements as above, before and after, and mutation checks on the new rules.
