# Step 1 blueprint: what the exam's questions are, and what this bank must become

This is the reference for anyone writing or reviewing items for `data/questions.js`.
It separates three things that are easy to blur:

1. **Published** — the USMLE program states it. Machine-readable copy with
   URLs and retrieval dates: `reference/step1-specifications.json`.
2. **House rules** — NBME item-writing guidance. Rules of construction, not
   frequencies.
3. **Ours** — working targets this project chooses where nothing is
   published. They are labelled as ours everywhere they appear.

The bank is measured against all of it by `node tools/audit-bank.mjs`; the
latest result is `docs/BANK-AUDIT.md`.

The USMLE says of every percentage below that it is "subject to change at any
time". Systems and competencies were last re-read on 2026-11-10 and were
unchanged since 2026-08-18.

## 1. The form (published)

For examinations on or after 2026-05-14:

| | |
|---|---|
| Blocks | 14 |
| Minutes per block | 30 |
| Questions per block | varies by form, never more than 20 |
| Session | one 8-hour day |
| Break time | at least 55 minutes, plus a 5-minute optional tutorial |

So a day is at most 280 questions. The page does not state an overall total
for this structure; 280 is 14 × 20. (Before that date: seven 60-minute blocks
of up to 40, and a stated maximum of 280.)

The published content ranges describe a **whole form**. They are not promised
of any single block, and some cannot hold in one: one question is 5% of a
20-question block, so Human Development's 1–3% is either absent or
over-represented.

## 2. Content by organ system (published — Table 1)

| System | Range |
|---|---|
| Human Development | 1–3% |
| Blood & Lymphoreticular/Immune Systems | 9–13% |
| Behavioral Health & Nervous Systems/Special Senses | 10–14% |
| Musculoskeletal, Skin & Subcutaneous Tissue | 8–12% |
| Cardiovascular System | 7–11% |
| Respiratory & Renal/Urinary Systems | 11–15% |
| Gastrointestinal System | 6–10% |
| Reproductive & Endocrine Systems | 12–16% |
| Multisystem Processes & Disorders | 8–12% |
| Biostatistics & Epidemiology/Population Health | 4–6% |
| Social Sciences: Communication and Interpersonal Skills | 6–9% |

Each question is classified to one row. Foundational science is not a row of
its own: it "is distributed throughout the organ systems based on disease
process/diagnosis". Human Development covers normal age-related findings and
care of the well patient. This table is close to a partition (midpoints sum to
101.5), which is why the bank is apportioned against it.

## 3. Content by competency (published — Table 2)

| Competency | Range |
|---|---|
| Medical Knowledge: Applying Foundational Science Concepts | 60–70% |
| Patient Care: Diagnosis (history/physical examination; diagnosis) | 20–25% |
| Communication and Interpersonal Skills | 6–9% |
| Practice-based Learning & Improvement | 4–6% |

"Each test question is constructed to assess one of the competencies." About
two questions in three ask for a mechanism rather than a diagnosis.

## 4. Content by discipline (published — Table 3)

| Discipline | Range |
|---|---|
| Pathology | 45–55% |
| Physiology | 30–40% |
| Nutrition | 15–20% |
| Gross Anatomy & Embryology | 10–20% |
| Microbiology | 10–20% |
| Pharmacology | 10–20% |
| Behavioral Sciences | 10–15% |
| Biochemistry | 5–15% |
| Histology & Cell Biology | 5–15% |
| Immunology | 5–15% |
| Genetics | 5–10% |

"Step 1 test items are deliberately designed to be integrative; many items
are classified to more than one discipline. Totals add up to greater than
100%." Each row is therefore the share of all questions that *touch* that
discipline, and a question usually carries two or three.

> **Check before relying on the Nutrition row.** On 2026-11-10 the page was
> read as eleven rows with Nutrition (15–20%) and Biochemistry (5–15%)
> separate. This project's 2026-08-18 record had ten rows with a single
> "Biochemistry & Nutrition 5–15%". The page was read twice on 2026-11-10 with
> the same result, but by an automated fetch; one look by eye at the source
> settles which transcription was wrong or whether the page changed.

## 5. How a question is built (published)

- **One format.** "A single patient-centered vignette is associated with one
  question followed by four or more response options." It is the only format
  the Step 1 page describes.
- **One best answer.** "Other options may be partially correct, but there is
  only ONE BEST answer."
- **Four or more options, lettered.** No maximum is stated. The official
  sample items have five or six.
- **Graphics.** "A portion of the questions involves interpretation of graphic
  or pictorial materials." No share is given.
- **Tabular options.** The page's own example sets its options out as a
  lettered table of arrows (increase / decrease / no change) across several
  variables.
- **Audio.** The interactive sample "includes items with associated audio
  findings"; no share is given.
- **No penalty for guessing.** Unanswered questions "are automatically counted
  as wrong answers".

## 6. House rules (NBME item-writing guidance)

Summarised from guides that restate the NBME rules, not read from the current
NBME edition; check it before quoting any of this as NBME's wording.

- **Cover the options.** The vignette and closing question can be answered
  with the options hidden.
- **Closed closing question.** "Which of the following is the most likely …",
  never "which of the following is true".
- **Homogeneous options.** All diagnoses, or all mechanisms, or all drugs — or
  points on one continuum.
- **No negatives.** No EXCEPT / NOT / LEAST.
- **No cueing.** The key does not stand out by length, specificity or grammar,
  and does not echo the vignette's words.
- **Ordered options.** Alphabetical, or logical order where one exists
  (numeric).

## 7. What is not published

No official figure exists for any of these. Numbers seen elsewhere come from
test-preparation companies and examinee recall.

- how many questions have 4, 5, 6 … options
- the share with an image, a table or audio
- vignette length
- how often each kind of closing question appears
- the mix of patient age, sex or care setting
- how many questions are unscored

## 8. Working targets (ours)

These are this project's choices for building the bank, made where the
published record is silent. Revise them here, not in code comments.

| Dimension | Target | Why |
|---|---|---|
| System and competency mix | inside every published range, at whatever size the bank is | published; already gated by `test/unit/questions.test.mjs` |
| Discipline tags | every item carries `disciplines: [...]`, one to three, and the bank lands inside every published range | published; gated by `test/unit/questions.test.mjs`, which names the rows still short |
| Bank size | at least 280, so one simulated day never repeats | the form |
| Options per item | not uniform: mostly five, with some four-option and some six-or-more items, including arrow tables | published minimum is four; samples show five and six |
| Images | a real minority of items carry one | "a portion" is published; zero is not a portion |
| Tabular laboratory data | present in a real minority of vignettes | the Lab Values panel exists to be used |
| Key not cued by length | key is the longest option in about 1 in N items for N options | house rule |
| Keyed letters | roughly even | house rule |
| Encounter stated | patient vignettes say where and why the patient is seen | the "patient-centered vignette" the format describes |
| Patient mix | sex near even; all age bands present | ours |
| Closing questions | the diagnosis competency should not rest on one sentence used verbatim | ours |

## 9. Item fields

`id`, `system`, `competency`, `disciplines`, `stem`, `options[{label,text}]`,
`answer`, and optionally `stemBlocks`, `optionHeaders` (with `cells` on every
option) and `media`.

- `disciplines` is an array of keys from the specification's `disciplines`
  table (`pathology`, `physiology`, `nutrition`, `gross-anatomy-embryology`,
  `microbiology`, `pharmacology`, `behavioral-sciences`, `biochemistry`,
  `histology-cell-biology`, `immunology`, `genetics`). One to three per item;
  empty only for the biostatistics items, which the published table has no row
  for. The tags are our reading of each item: the USMLE publishes the ranges,
  not a rule for assigning an item to a row.
- A paragraph of the stem in which every line is `name: value` is drawn as an
  aligned two-column block of results. Write laboratory panels that way.
- `stemBlocks` is the structured form of a stem that carries a drawn graph
  (`{type: "chart"}`) or a ruled table. `stem` stays as its plain-text
  equivalent.
- An arrow-table item names its columns in `optionHeaders` and gives every
  option one `cells` entry per column (`"↑"`, `"↓"`, `"Normal"`, `"No change"`);
  `text` restates the cells joined by `", "`. Its options keep a logical order
  instead of an alphabetical one.

`tools/seed-items.mjs` writes `disciplines` and `option_headers` to the
database, which needs the migration
`supabase/migrations/20261110000000_item_disciplines_and_option_headers.sql`
applied first. `disciplines` is never sent to the browser.

## 10. Where the bank stands (2026-11-10)

Measured by `docs/BANK-AUDIT.md`; this is the list of what is still open.

- **No item carries a photograph, radiograph, micrograph or tracing.** Three
  carry a drawn graph. Pictorial items need original or licensed images; none
  may come from `reference/`.
- **184 items against the 280 one exam day uses.**
- Several discipline rows sit within a few items of the edge of their
  published range (nutrition 15.2%, pathology 46.7%, physiology 31.5%,
  genetics 6.5%, histology 7.1%). Each new batch has to be planned against
  all eleven rows at once, because adding items to one row lowers every other
  row's share.
- **Bank size is constrained by the block sampler.** Every Communication item
  sits in the Social Sciences system. `js/blockplan.js` repairs competency by
  swapping within a system, so a Communication item filed under any other
  system is swapped out of every 40-item block and is never served. A bank
  size is therefore usable only where the two apportionments give those rows
  the same count: 184 does (14 and 14); 179, 180 and 182 do not. Check this
  before choosing the next size.
- The Nutrition row (15–20%) is met, but its transcription is still flagged in
  the specification file as needing one look by eye at the source.
- Cover-the-options and option homogeneity are not machine-checkable and have
  not been reviewed by a second reader. Neither has the medicine: every item
  was written and checked by one author.

## 11. Outside content guides

Topic coverage for new items is planned against a standard Step 1 review
text held outside this repository. It is used as an outline and for
fact-checking only. Every vignette, option set and figure in the bank is
original; none of that text's wording, mnemonics, tables or images is copied
here, and it is not to be added to the repository.
