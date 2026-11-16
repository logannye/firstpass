# Findability: being found by search engines and AI assistants

Date: 2026-11-16. Asked for by Logan: make the site easy to surface in web
search and in AI assistants, and aim to be the product a medical student is
shown first when they ask an assistant.

## What was measured first (2026-11-16)

- **No crawler is turned away.** Requests to `/`, `/step-1-test-day` and
  `/pricing` as Googlebot, bingbot, GPTBot, OAI-SearchBot, ChatGPT-User,
  ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User,
  Applebot, DuckAssistBot, CCBot and Meta's agent all answered 200 with the
  full page in about 0.2 seconds. `robots.txt` allows everything public.
- **Every public page already has** a title, a description, a canonical
  address on one host, a social card, and its words in the first response
  (no script has to run to read them). `www` and `http` redirect to the one
  address.
- **The domain was bought on 2026-11-12 and is in no index I could query.**
  A search for the domain returned no page of the site. A search for the name
  returned unrelated products. Google Search Console and Bing Webmaster Tools
  are an open item in `docs/GO-LIVE.md` and have not been done.
- **The questions a student asks are answered today by other sites.** "Step
  1 practice exam in the real interface" returns the exam's own practice
  materials and the large question banks. "What changed in Step 1 in 2026"
  returns a dozen prep-company articles.
- **Two of the three groups of searches in `docs/POSITIONING.md` have a page.**
  The third ("Step 1 practice exam", "Step 1 test day simulation", "free Step
  1 practice block") has none.
- **The only structured data is a name, an address and a mark** on the
  landing page. Nothing says in a machine's vocabulary what firstpass is, who
  it is for, what it costs, or that it is not the other products with the
  same name.

## What decides who an assistant names (as far as it is known)

None of the assistants publishes its ranking. What is established:

1. An assistant answers a product question by running web searches and
   reading the top results. Each leans on a different index: Google's for
   Gemini, Bing's for Copilot and largely for ChatGPT, its own for
   Perplexity, and by most reports Brave's for Claude. **A page that is in
   none of those indexes cannot be named.**
2. The assistant chooses what to open from a title and a short snippet, then
   quotes pages that state the answer plainly, with numbers and a date.
3. Across the studies published so far, the strongest predictor of being
   named is **how often a product is mentioned on other sites** (forum
   threads, videos, articles), ahead of links. Those studies come from
   companies that sell visibility tools, so the sizes are indicative only.
4. `llms.txt` has no confirmed reader. Structured data has no measured
   effect on being cited; it does help a search engine tell one "firstpass"
   from another.

So the site is the smaller half. It has to be indexed, it has to answer the
question better than what ranks today, and it has to be unmistakable about
what it is. The larger half is other people mentioning it, which code cannot
do.

## Goal

For the questions that are about firstpass's one job, rehearsing the test
day, an assistant that searches finds a firstpass page that answers the
question in its first screen, and can say correctly what firstpass is, who it
is for and what it costs.

Not a goal: ranking for "best Step 1 question bank" or any question about
learning the medicine. The positioning says firstpass is not that, and no
page will pretend otherwise.

Anti-goals: thin pages written for a crawler; any claim the positioning
forbids (a rank, a result, a count, an invented review, a tie to the exam's
owners); a statement about the exam that was not read at its source the day
it was written.

## Approaches considered

1. **Plumbing only**: structured data, dates, an index file for assistants.
   Small and safe. Leaves the third group of searches unanswered, which is
   where the questions firstpass can win are.
2. **Plumbing, plus a small number of sourced pages for the questions with
   no page** (chosen). Follows the pattern of the two guides that exist, under
   the same sourcing rule and the same tests.
3. **A large content hub** (a page per tool, per topic, a blog). More
   surface, but dozens of statements about the exam to source and keep
   current, and thin pages are what search engines demote.

## What is built

**1. What firstpass is, stated for machines.** The landing page's structured
data gains a `WebApplication` (an educational application for medical
students preparing for USMLE Step 1, free to start, with the paid offer and
its price when one is on sale), alternate spellings of the name ("FirstPass",
"FirstPass MD"), and a one-line description that separates it from other
products with the name. No rating or review: there is none.

**2. Dates on the guides.** Each guide records the day its statements about
the exam were last checked against what the USMLE publishes. The page shows
it, its structured data (`Article`, `BreadcrumbList`) carries it, the shared
card says it, and the sitemap uses it as the page's last change.

**3. Two new guides**, in the frame and under the rules of the existing two:

- `/step-1-2026-changes`: what changed on May 14, 2026 (fourteen 30-minute
  blocks in place of seven 60-minute ones, 55 minutes of break in place of
  45, a 5-minute tutorial in place of 15, new software), what did not, and
  what the shorter blocks change. An assistant's own knowledge of this is out
  of date, so it has to search, and it quotes the page that states the
  before and after plainly.
- `/step-1-practice-exam`: how to rehearse the whole day. What a rehearsal
  has to match, what each kind of practice is for (the exam's own materials,
  a session at a test center, the NBME's self-assessment, a question bank,
  firstpass), how to run one, and what to look at afterwards. This is the
  page for the third group of searches.

**4. `/about`.** What firstpass is, who it is for, what is in it, what it
costs, how it was made and who runs it, as plain sentences. It is the page
an assistant quotes when asked "what is firstpass" or "is it legitimate".

**5. `/llms.txt`.** A short plain-text index of the pages above. Unproven,
and nearly free.

**6. A notifier for Bing's index (IndexNow).** A public key file and a
script that tells Bing, and the engines that share its protocol, which pages
exist. It needs no account. It is run by hand after a release, with Logan's
yes, because it sends the site's addresses to an outside service.

**7. The plans page gets its own description** for a search result, with the
price in it. Today it shows the landing page's.

**8. Links.** The footer and the landing page link to the new pages; the
guides link to each other.

## Rules for the new words

Everything in `docs/POSITIONING.md` holds. Three points are decided here:

- **"Simulation" and "practice exam"** appear in a description, where the
  positioning already allows them, and in one sentence of the rehearsal guide
  that says what other people call a full rehearsal. firstpass still does not
  call itself either.
- **No question-and-answer list about firstpass.** The new pages state facts
  under plain headings. Nothing is framed as what firstpass lacks.
- **No other product is named**, except the exam's own materials and the
  NBME's self-assessment, described by what each is for.

The About page names the operator as the legal pages already do. It does not
say that the operator is a physician; that sentence is Logan's to add.

## How it is checked afterwards

A fixed list of questions, asked of ChatGPT, Claude, Gemini, Perplexity and
Copilot on the first of each month, recording for each whether firstpass is
named, in what position, and which page is cited:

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

Beside it: the pages Google Search Console and Bing Webmaster Tools report
as indexed, and the searches they report the site being shown for.

## Off the site (Logan's, in order of effect)

1. Add the site to Google Search Console and Bing Webmaster Tools. Until
   this is done the site may not be crawled for weeks.
2. Be mentioned where students and assistants read: the Step 1 and medical
   school communities on Reddit, Student Doctor Network, and a short screen
   recording on YouTube. As the maker, said in the post.
3. Ask to be listed where Step 1 resources are listed: medical school
   library guides and student-run resource lists.

## Left to whoever builds it

The exact wording of each page, inside the rules above; the shape of the
structured data; where each link sits.
