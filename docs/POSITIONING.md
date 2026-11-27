# Positioning

What firstpass is known for, how to say it, and where the claim stops.
Decided 2026-11-12. This is the reference for the site, for search and
social, for email, for advertising, and for how firstpass is described next
to anything else a student uses.

The lines themselves live in one file, `lib/site/positioning.ts`, and every
surface reads them from there. `test/unit/positioning.test.mjs` holds the
site to this page.

## The position

**firstpass is an exact rehearsal of USMLE Step 1 test day.** A student
practices on the same screen, with the same tools, against the same clock and
through the same eight-hour schedule, as many times as it takes for none of
it to be new. Then the real exam is one more block.

Everything else firstpass has (the question bank, the blueprint weighting,
the score on a study block, the in-depth explanations read after it) is there
to make that rehearsal real and worth doing again. None of it is the
headline.

### Who it is for

Medical students preparing for Step 1, from first year on. For most of them
it is the most consequential exam they have taken, and they are anxious about
it in a specific way: they know the medicine can be studied, and they do not
know what the day itself will feel like. They already believe that how you
practice is how you play. Nobody has to be persuaded of that. They have to be
shown that this is the practice that matches.

### What they get

Familiarity. On test day the screen, the tools, the pace and the length of
the day are things they have already done, so their attention goes to the
questions. Say it as familiarity and habit ("second nature", "done this
before", "just another block"). Do not say it as a treatment for anxiety, and
never by raising the fear: the reader is anxious enough already, and
firstpass makes no health claim.

## The lines

| Where | Line |
| --- | --- |
| Headline | Make Step 1 feel like just another practice block. |
| One line (structured data, the web manifest, a bio) | An exact rehearsal of USMLE Step 1 test day. |
| Social card, under the headline | The same screen, the same clock, the same eight-hour day. |
| Search title | firstpass \| USMLE Step 1, exactly as on test day |
| Closing line | Walk in having done this before. |
| The idea, in the reader's own words | How you practice is how you test. |

The promise, under the headline:

> firstpass is an exact rehearsal of test day: the same screen, the same tools, the same clock, the same eight-hour schedule. Practice here until none of it is new.

Headlines that say the same thing and were not chosen, for tests and for
places the first one does not fit:

- Take Step 1 before you take Step 1.
- By test day, you will have done this before.
- Step 1, exactly as you will take it.
- The only new thing on test day should be the questions.

To change the headline: edit `lib/site/positioning.ts`, run
`npm run social-card` with the dev server up, update the two alt text files
beside the card, and run the unit tests.

## Why anyone should believe it

"Exact" is a list, and each item on it can be checked in the product. Lead
with these, in this order. The screen comes first because it is what a
visitor can see for themselves on the landing page.

1. **The screen.** The colors, the type and the dimensions were measured from
   the exam software, not estimated. The landing page shows the screen
   working, and the sample block opens the whole of it without an account.
2. **The tools.** Question list, Mark, strikeout, highlighting, notes, lab
   values with search and both unit systems, the calculator, text size and
   contrast: each where it is on test day.
3. **The clock.** Blocks run at exam pace, 90 seconds a question, on a
   countdown in the same corner.
4. **The day.** Exam day runs the current format in full: fourteen 30-minute
   blocks of 20 questions, an optional five-minute tutorial, 55 minutes of
   break time to spend between blocks, eight hours on the clock, and a last
   screen with no score on it. When the day is over, the dashboard has its
   report: how many questions were right, block by block and subject by
   subject, and how the clock was used.
5. **The questions.** Original clinical vignettes in the form of the exam's
   published sample questions, weighted to its published content outline, so
   a block reads like the exam and not like a topic quiz.

## After a block: in-depth explanations

Added 2026-11-17, when the first explanations were loaded. Logan's decision
that day: firstpass says that it includes in-depth explanations.

- **The words.** "In-depth explanations". Where there is room, say what one
  holds, in the order a student reads it: what the question is testing, why
  the right answer is right, and why each of the others is not. After a wrong
  answer, the review leads with why that answer is not correct.
- **Where they are read.** After a study block or an exam day has ended,
  never during one. A block is taken as the exam is taken.
- **Where it is said.** `/about`, in "What is in it", and the README. It is
  one of the things firstpass has. It is not the headline, and the lines in
  `lib/site/positioning.ts` do not change for it.
- **Where the claim stops.** Explanations are written and reviewed a batch
  at a time, so today some questions have one and most do not. Say that they
  are being added in reviewed batches. Never say or suggest that every
  question has one, and give no count of them ("No numbers it cannot keep").
  Both sentences are rewritten on the day every question has one.
- **A question without one.** Nothing is shown in its place. No page points
  out that an explanation is missing.
- **Not a question bank, still.** Explanations make a rehearsal worth
  reading afterwards. They do not make firstpass the answer to "which
  question bank", and no page says so.

`test/unit/positioning.test.mjs` holds the README's opening and `/about` to
this section.

## Where the claim stops

The word "exact" is about the screen, the tools, the clock and the schedule.
It is never about the exam's own questions, and never about any tie to the
people who run the exam. These hold everywhere, including a post written in
a hurry.

- **No affiliation.** firstpass is independent. It is not affiliated with,
  endorsed by or produced by the FSMB or the NBME. Every page carries that
  sentence; anything long enough to hold it (an email, a store listing, a
  press note) carries it too. "USMLE" and "Step 1" are used to say which exam
  this is for, and for nothing else. Never their logos, never "official".
- **No real exam questions.** Never "real questions", "actual questions",
  "recalls" or anything that suggests the exam's content. The questions are
  original, and saying so is a strength.
- **No promise of a result.** No pass rates, no score gains, no predicted
  score, no "guarantee". firstpass has no data that would support one. The
  exam-day report gives the percent correct on that day's questions, always
  beside the two counts it came from, and says once that it is not a
  predicted Step 1 result. It is called "your report", never a result, and
  it is never set against a passing mark.
- **No numbers it cannot keep.** Not the size of the bank, not a count of
  users, not "a thousand reps". Figures of speech stay figures of speech.
- **No invented praise.** No testimonial, rating or review until a real one
  exists and its author has agreed to it.
- **No rank.** Not "the only", "the best", "the most realistic". No
  comparison with a named product unless it was checked that day, is fair,
  and can be shown.
- **The known gaps, said plainly when asked.** Some dialog wording is
  reconstructed. It is not a secure browser and not a test center: no
  check-in, no proctor, no locker. The exam screen has one layout, the
  exam's, so a phone shows it small. The bank is smaller than a commercial
  question bank, and its in-depth explanations do not yet reach every
  question.
- **"Free" is true today.** Every line that says it has to be read again the
  day paid accounts start.

One more limit, which is about the product and not the wording. The promise
is repetition, and the bank currently holds a little more than one exam day
of questions. The screen, the tools and the timing can be rehearsed without
end; fresh questions cannot yet. The bank has to grow for the promise to
stay comfortable, and until it does no line should suggest endless new
questions.

## Words

| Say | Not |
| --- | --- |
| rehearsal, rehearse, practice | simulator, replica, clone, copy |
| test day, exam day | the big day, D-day |
| exact, the same, measured | official, real, authentic, identical |
| block, exam day, study block | quiz, mock, session |
| take a block | sit a block |
| original questions | real questions, exam questions |
| second nature, done this before | beat the exam, crush, hack |

"Simulation" and "practice exam" are what people type into a search box, so
they belong in search keywords and page descriptions where they help someone
find the site. They are not what firstpass calls itself.

One page is written for people who searched with those words.
`/step-1-practice-exam` carries them in its address, its title and its
description: "practice exam" in all three, "simulation" in the description.
Those three are what a search result prints, and the same title and
description are printed by a shared link's card, the page's structured data
and `/llms.txt`, so the words appear in each of those too.

One sentence on that page says them to a reader, once, so that someone who
searched with them knows they are in the right place: "You may have seen it
called a full-length practice exam or a test-day simulation." Everywhere else
on that page, and on every other, it is a rehearsal.
`test/unit/guides.test.mjs` holds the words to those places.

The voice is calm, plain and specific, in the second person. Short
sentences. No exclamation marks, no countdown clocks, no "don't fail". The
reader should finish a paragraph feeling steadier than when they started it.

## By channel

### The site

The landing page says the position in its first screen and makes the account
there: two fields and one button, with nothing above them but the name and
Sign in. Below it, in order: the working screen, the idea, the tools, the day
and the questions.

The landing page does not list what firstpass is not. Until 2026-11-13 it
ended with five questions and answers under the heading "What it is, and what
it isn't", and this page said that section stays. Logan took it out that day:
it advertised its five items as shortcomings. Nothing in "Where the claim
stops" moved with it. Each limit is still said on the page, once and as a
fact:

- the questions are original, in the section about them;
- firstpass is independent of the FSMB and the NBME, in the footer, as on
  every page;
- an account is free, in the box where one is made;
- an exam day ends on a screen with no score, as the real day does, and its
  report is on the dashboard afterwards, in the paragraph about the day;
- the exam screen is sized for a laptop, said to a phone visitor beside the
  sample link.

The last is a gap in the product and not only in the wording. If it is
closed, its sentence is rewritten the same day. The one before it was a gap
too, until the exam-day report: an exam day ended without a score, and
nothing showed one later. Its sentence was rewritten in the change that
built the report.

### Search

The title and description are in `lib/site/positioning.ts`. What people look
for, and what a page about it should be called:

- what the exam looks like: "Step 1 exam interface", "what does the Step 1
  screen look like", "Step 1 lab values screen"
- the day: "Step 1 test day schedule", "Step 1 break time", "how many blocks
  is Step 1"
- what changed: "Step 1 changes 2026", "is Step 1 14 blocks now", "Step 1 new
  format"
- practice in the real format: "Step 1 practice exam", "Step 1 test day
  simulation", "free Step 1 practice block"

Each group has a plain, accurate page of its own, which ends at the sample
block and at account creation: `/step-1-exam-screen` (the screen, tool by
tool), `/step-1-test-day` (the day, hour by hour), `/step-1-2026-changes`
(what changed on May 14, 2026, and what did not) and `/step-1-practice-exam`
(how to rehearse the whole day, and what each kind of practice is for). Their
addresses, titles and descriptions are in `lib/site/guides.ts`, and
`test/unit/guides.test.mjs` holds them to this page.

Those pages say more about the exam itself than any other page does, so one
rule applies to them above the rest: every statement about the exam has to be
traceable to `docs/STEP1-BLUEPRINT.md` or to a page the USMLE publishes,
opened and read on the day the sentence is written. What cannot be sourced is
left out. Where a guide gives advice of its own, or does arithmetic on the
exam's numbers, the sentence that does it says so.

Each guide records the day its statements were last read against their
sources (`checked`, in `lib/site/guides.ts`). The page shows that day, and
its structured data and the sitemap carry it. It moves only when the sources
are read again, never because the site was built or a sentence about
firstpass changed.

A guide may name the exam's own practice materials and the NBME's
self-assessment, each by what it is for. It names no other product.

`/about` says what firstpass is, who it is for, what is in it, what it costs
and who runs it, in sentences that can each be quoted alone. It is the page
someone, or an assistant, reads to answer "what is firstpass". It states
facts under plain headings and does not list what firstpass is not. Its
price follows the billing switches, and it says nothing of the operator
beyond what the legal pages say.

#### AI assistants

An assistant asked to recommend something searches the web and reads the
first results. Each leans on a different index: Google's for Gemini, Bing's
for Copilot and largely for ChatGPT, its own for Perplexity. So the order of
work is the same as for a search engine, with more weight on the last step:

1. **Be in the indexes.** Google Search Console and Bing Webmaster Tools
   (`docs/GO-LIVE.md`). A page in none of them cannot be named.
2. **Have the page that answers the question,** plainly, with the numbers and
   a date. That is what the guides are.
3. **Be unmistakable about which firstpass this is.** Other products share
   the name. The site's structured data (`lib/site/structured-data.ts`) says
   what kind of thing firstpass is, which exam it is for, who it is for and
   where it lives. Off the site, wherever the name would stand alone, write
   "USMLE Step 1" or the address beside it.
4. **Be mentioned by other people.** In the studies published so far, how
   often a product is named on other sites (forum threads, videos, lists of
   resources) predicts whether an assistant names it better than anything on
   the product's own site. No page of firstpass can do this. See "Social",
   and say in the post that you are the maker.

What firstpass can be the answer to is its one job: rehearsing the test day.
It is not written to be the answer to "which question bank", and no page
pretends to be.

`/llms.txt` (`lib/site/llms.ts`) is a short plain-text index of the pages
above for assistants that look for one. No assistant has said that it reads
the file, so it is kept to what the pages already say, and it carries the
independence sentence in full because it travels without a footer.

Being found is checked on the first of each month. Ask ChatGPT, Claude,
Gemini, Perplexity and Copilot each of these, and record whether firstpass is
named, where in the answer, and which page is cited:

1. How can I practice for Step 1 on the same screen as the real exam?
2. What does the USMLE Step 1 exam interface look like?
3. How many blocks is Step 1 now, and how long is each?
4. What changed in Step 1 in 2026?
5. How does break time work on Step 1?
6. How do I do a full-length Step 1 practice exam at home?
7. Is there a free Step 1 practice block with the real exam layout?
8. What is firstpass (firstpassmd.com)?
9. What should I use to get used to Step 1 test day?
10. What is the best way to simulate Step 1 test day?

Beside it, read what Google Search Console and Bing Webmaster Tools report:
which pages are indexed, and which searches the site was shown for.

### Social

Show the screen. A short capture of a block in use says "exact" faster than
a sentence can. Posts, as written:

- Step 1 has an interface. A question list down the left, a clock in the
  corner, lab values in a side panel. Learn where everything is before the
  day you need it. firstpassmd.com
- The first time you take an eight-hour exam should not be the day it
  counts. Rehearse the whole Step 1 day, block by block, on the same clock.
- How you practice is how you test. Practice Step 1 on the screen you will
  take it on.

When posting in a student community as the maker, say so in the post. Most
of them require it, and all of them notice.

### Email

Nothing sends email for firstpass yet except the password reset. Its words
are in `supabase/templates/recovery.html`: what to do, in the order to do
it, what happens if the reader did nothing, and the independence sentence.
It carries no line of the position: someone locked out of their account
needs the way back in and nothing else.

When there is more email, the first message a new account gets:

> **Subject:** Your first block is ready
>
> You have an account. The fastest way to see what firstpass is for is to
> take one block: 10 questions, 15 minutes, on the screen you will see on
> test day.
>
> [Open the exam]
>
> When you have a free day, run the whole thing: fourteen blocks, the breaks,
> eight hours on the clock. Do it once and test day is no longer the first
> time.
>
> firstpass is an independent practice tool. It is not affiliated with,
> endorsed by, or produced by the FSMB or the NBME.

Subject lines for later messages: "The whole day, once, before it counts",
"Where the lab values are", "A block between lectures". Each email is about
one thing a student can do today, and ends with the one button that does it.

### Advertising

Headlines, each within 30 characters:

- Step 1, Exactly as on Test Day
- Rehearse the Whole Exam Day
- The Same Screen, Tools, Clock
- Make Test Day Another Block
- Free Step 1 Practice Blocks

Descriptions, each within 90 characters:

- Practice Step 1 on the same screen, with the same tools and the same clock. Free.
- Fourteen blocks, the breaks, eight hours. Rehearse the whole day before it counts.

Advertising platforms have their own rules for another organization's
trademark in ad text, and "USMLE" is one. Check the platform's rule before a
first campaign; "Step 1" alone reads correctly to this audience.

### Next to what students already use

firstpass is not a replacement for anything a student already trusts, and
saying so is the strongest thing it can say. Describe the others by what
they are for, and firstpass by its one job.

| They already have | It is for | What firstpass says |
| --- | --- | --- |
| A question bank | Learning the medicine, question by question | Keep it. firstpass is where you rehearse the day, and its in-depth explanations are for the questions you met there. |
| The exam's own sample questions and self-assessments | The closest look at real question style, and a score | Do them. firstpass is the same experience again, as often as you want it. |
| A full-length practice exam from a prep company | Stamina, and a predicted score | firstpass rehearses the exam's own screen and schedule, measured from the exam software, and gives no predicted score. |

The one-sentence answer to "how is this different": *the others teach you
the medicine; firstpass makes the exam itself familiar.*

## Paid plans behind the switch

Until `BILLING_LIVE=1` and the valid `BILLING_LAUNCH_AT` instant has arrived, the
site's existing free wording stays and `/pricing` returns a not-found page. Existing
customers retain billing management when servicing is configured. Prospective
terms and privacy disclosure are the explicit exception. With the switch on,
account creation says "Free to start. No card needed." and the guides identify
full exam days as part of full access. The search description also ends with
"Free to start." and stays under 160 characters.

The price is $15 a month, including tax. The fourth payment is the last automatic
payment in that purchase. It grants exactly 730 days from that payment. A student may explicitly
buy a new cycle after capped access expires; nothing renews into another cycle
automatically. Payments during a pause remain part of the same purchase.

That paragraph describes the capped monthly purchase, which a new buyer has not
been offered since November 16, 2026. What a new buyer is offered follows the
server's switches ([BILLING.md](BILLING.md#live-state-november-15-2026)): one
payment of US$59 until November 17, 2026, and the renewing plans since.

The new renewing plans are US$9 a month or US$99 a year, tax included.
Annual plans bought at US$89 keep that renewal price. Each plan renews at
the agreed price until the buyer cancels. The owner's wording for what they buy is "Study blocks with no weekly
allowance, and the full exam day." No page says "unlimited", and no page states
or implies how many questions there are. The plans page and the purchase screen
say that the plan renews, how to cancel, and that the 14-day full refund covers
the first payment only. The plans do not carry the further-year promise, so
neither of those two screens mentions it.
