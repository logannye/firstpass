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

> **The Nutrition row is its own row.** On 2026-11-10 the page was read as
> eleven rows with Nutrition (15–20%) and Biochemistry (5–15%) separate,
> where this project's 2026-08-18 record had ten rows with a single
> "Biochemistry & Nutrition 5–15%". Those readings were of the page's text by
> an automated fetch. On 2026-11-14 the table was read again from a
> screenshot of the page as a browser draws it: Nutrition 15–20% and
> Biochemistry 5–15% are separate rows, so the August record had merged two.
> No person has checked the row; the reading is this project's.

## 5. How a question is built (published)

- **Presentation.** The patient scenario may be presented as a
  narrative vignette or a chart with labeled sections. The April 2026 booklet
  illustrates both. [USMLE sample formats, printed p. 3](https://www.usmle.org/sites/default/files/2021-10/Step_1_Sample_Items.pdf#page=4)
- **One best answer.** "Other options may be partially correct, but there is
  only ONE BEST answer."
- **Four or more options, lettered.** No maximum is stated. The official
  format page illustrates both five- and six-option items.
- **Graphics.** "A portion of the questions involves interpretation of graphic
  or pictorial materials." No share is given. For the item-by-item sample
  census, modality choices, accessibility, and independent exhibit review,
  see [Using visuals in FirstPass Step 1 questions](STEP1-VISUAL-AUTHORING.md).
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
| Images | choose an exhibit when interpreting it advances the objective. Use authentic public-domain clinical images for photographed or acquired findings and original figures for schematic tasks | the [visual authoring guide](STEP1-VISUAL-AUTHORING.md) documents the released examples and the review required for the item and its explanation |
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
- An option-table item names its columns in `optionHeaders` (Title Case) and
  gives every option one `cells` entry per column, in words: `"Increased"`,
  `"Decreased"`, and where needed `"Normal"` or `"No change"`, as the current
  official sample booklet does (section 12). The renderer still accepts
  `"↑"` / `"↓"`, but no item uses them. `text` restates the cells joined by
  `", "`. Its options keep a logical order instead of an alphabetical one.
- Other options are in the booklet's order: alphabetical by first letter,
  skipping a leading numeral or Greek letter ("5α-Reductase" files under R),
  with numbers inside an option compared as numbers ("Interleukin-4" before
  "Interleukin-12"); all-numeric options ascend. Gated by
  `test/unit/questions.test.mjs`.

`tools/seed-items.mjs` writes `disciplines` and `option_headers` to the
database, which needs the migration
`supabase/migrations/20261110000000_item_disciplines_and_option_headers.sql`
applied first. `disciplines` is never sent to the browser.

### Author each question with its explanation

Choose a distinct teaching point against the topic ledger and verify it in
*First Aid for the USMLE Step 1 2026*. Use the official USMLE specifications
to allocate content and the measurements in section 12 to vary how it is
tested. Write a new vignette, choices and any exhibit in original language.

In the same change, draft the teaching point, the reason the keyed choice
fits this patient or experiment, and a specific reason each distractor fails.
Record the printed First Aid page for each supported claim. If the book does
not cover a detail, identify an authoritative source or show how the finding
follows from the case. Keep the source book outside the repository.

Give an independent reader only the student-facing stem, options and exhibit.
Resolve ambiguity and have revised items solved again before sealing the key.
The repository checks that each question has a revision-matched draft or
approved explanation. Submit the pair for editorial review together. The
production seed requires an approved explanation for every live question and
writes each pair in the same row.

## 10. Bank expansion through q8023

### q7984–q8023

The cumulative 8,000-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 104 words, with the middle half at 86–121. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7984-q8023.json).

### q7944–q7983

The cumulative 7,960-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 88–122. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7944-q7983.json).

### q7904–q7943

The cumulative 7,920-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 114 words, with the middle half at 97–129. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7904-q7943.json).

### q7864–q7903

The cumulative 7,880-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 114 words, with the middle half at 98–131. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7864-q7903.json).

### q7824–q7863

The cumulative 7,840-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 118 words, with the middle half at 100–130. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7824-q7863.json).

### q7784–q7823

The cumulative 7,800-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 11 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 89–126. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7784-q7823.json).

### q7744–q7783

The cumulative 7,760-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 79–120. It includes 7 exhibits (3 original drawings and 4 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7744-q7783.json).

### q7704–q7743

The cumulative 7,720-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 104 words, with the middle half at 82–129. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7704-q7743.json).

### q7664–q7703

The cumulative 7,680-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 76–128. It includes 8 exhibits (2 original drawings and 6 licensed clinical images) and 9 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7664-q7703.json).

### q7624–q7663

The cumulative 7,640-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 90–125. It includes 5 exhibits (2 original drawings and 3 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7624-q7663.json).

### q7584–q7623

The cumulative 7,600-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 84–116. It includes 7 exhibits (1 original drawings and 6 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7584-q7623.json).

### q7544–q7583

The cumulative 7,560-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 87–118. It includes 9 exhibits (2 original drawings and 7 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7544-q7583.json).

### q7504–q7543

The cumulative 7,520-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 10 diagnostic questions, 3 communication questions and 3 questions on interpreting studies. Median vignette length is 102 words, with the middle half at 86–122. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7504-q7543.json).

### q7464–q7503

The cumulative 7,480-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 8 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 101 words, with the middle half at 84–116. It includes 8 exhibits (3 original drawings and 5 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7464-q7503.json).

### q7424–q7463

The cumulative 7,440-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 83–124. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7424-q7463.json).

### q7384–q7423

The cumulative 7,400-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 23 foundational-science questions, 12 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 75–126. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7384-q7423.json).

### q7344–q7383

The cumulative 7,360-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 76–117. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 9 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7344-q7383.json).

### q7304–q7343

The cumulative 7,320-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 80–104. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7304-q7343.json).

### q7264–q7303

The cumulative 7,280-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 80–108. It includes 8 exhibits (2 original drawings and 6 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7264-q7303.json).

### q7224–q7263

The cumulative 7,240-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 83 words, with the middle half at 71–100. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7224-q7263.json).

### q7184–q7223

The cumulative 7,200-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 76–106. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7184-q7223.json).

### q7144–q7183

The cumulative 7,160-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 79–105. It includes 8 exhibits (2 original drawings and 6 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7144-q7183.json).

### q7104–q7143

The cumulative 7,120-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 77–102. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7104-q7143.json).

### q7064–q7103

The cumulative 7,080-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 76–102. It includes 8 exhibits (2 original drawings and 6 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7064-q7103.json).

### q7024–q7063

The cumulative 7,040-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 78–110. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q7024-q7063.json).

### q6984–q7023

The cumulative 7,000-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 90–136. It includes 5 exhibits (2 original drawings and 3 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6984-q7023.json).

### q6944–q6983

The cumulative 6,960-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 110 words, with the middle half at 97–124. It includes 7 exhibits (1 original drawings and 6 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6944-q6983.json).

### q6904–q6943

The cumulative 6,920-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 81–122. It includes 8 exhibits (3 original drawings and 5 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6904-q6943.json).

### q6864–q6903

The cumulative 6,880-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 84–132. It includes 9 exhibits (3 original drawings and 6 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6864-q6903.json).

### q6824–q6863

The cumulative 6,840-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 88–122. It includes 7 exhibits (4 original drawings and 3 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6824-q6863.json).

### q6784–q6823

The cumulative 6,800-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 82 words, with the middle half at 72–122. It includes 9 exhibits (1 original drawings and 8 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6784-q6823.json).

### q6744–q6783

The cumulative 6,760-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 82 words, with the middle half at 62–105. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6744-q6783.json).

### q6704–q6743

The cumulative 6,720-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 69–122. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6704-q6743.json).

### q6664–q6703

The cumulative 6,680-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 82 words, with the middle half at 68–109. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6664-q6703.json).

### q6624–q6663

The cumulative 6,640-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 70–122. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6624-q6663.json).

### q6584–q6623

The cumulative 6,600-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 72 words, with the middle half at 53–91. It includes 8 exhibits (0 original drawings and 8 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6584-q6623.json).

### q6544–q6583

The cumulative 6,560-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 76 words, with the middle half at 60–97. It includes 9 exhibits (0 original drawings and 9 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6544-q6583.json).

### q6504–q6543

The cumulative 6,520-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 8 diagnostic questions, 3 communication questions and 3 questions on interpreting studies. Median vignette length is 74 words, with the middle half at 56–94. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6504-q6543.json).

### q6464–q6503

The cumulative 6,480-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 81–103. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6464-q6503.json).

### q6424–q6463

The cumulative 6,440-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 99 words, with the middle half at 82–110. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6424-q6463.json).

### q6384–q6423

The cumulative 6,400-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 105 words, with the middle half at 93–121. It includes 2 exhibits (1 original drawings and 1 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6384-q6423.json).

### q6344–q6383

The cumulative 6,360-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 113 words, with the middle half at 96–122. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6344-q6383.json).

### q6304–q6343

The cumulative 6,320-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 107 words, with the middle half at 95–117. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6304-q6343.json).

### q6264–q6303

The cumulative 6,280-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 80–105. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6264-q6303.json).

### q6224–q6263

The cumulative 6,240-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 92–114. It includes 2 exhibits (0 original drawings and 2 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6224-q6263.json).

### q6184–q6223

The cumulative 6,200-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 100–122. It includes 2 exhibits (0 original drawings and 2 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6184-q6223.json).

### q6144–q6183

The cumulative 6,160-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 110 words, with the middle half at 96–124. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6144-q6183.json).

### q6104–q6143

The cumulative 6,120-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 118 words, with the middle half at 100–127. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6104-q6143.json).

### q6064–q6103

The cumulative 6,080-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 77 words, with the middle half at 66–99. It includes 2 exhibits (0 original drawings and 2 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6064-q6103.json).

### q6024–q6063

The cumulative 6,040-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 73 words, with the middle half at 66–85. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q6024-q6063.json).

### q5984–q6023

The cumulative 6,000-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 66–108. It includes 6 exhibits (2 original drawings and 4 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5984-q6023.json).

### q5944–q5983

The cumulative 5,960-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 76–108. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5944-q5983.json).

### q5904–q5943

The cumulative 5,920-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 84 words, with the middle half at 71–103. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5904-q5943.json).

### q5864–q5903

The cumulative 5,880-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 75 words, with the middle half at 59–105. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5864-q5903.json).

### q5824–q5863

The cumulative 5,840-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 87 words, with the middle half at 62–124. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5824-q5863.json).

### q5784–q5823

The cumulative 5,800-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 62–126. It includes 8 exhibits (2 original drawings and 6 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5784-q5823.json).

### q5744–q5783

The cumulative 5,760-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 82 words, with the middle half at 56–127. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5744-q5783.json).

### q5704–q5743

The cumulative 5,720-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 87 words, with the middle half at 60–127. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5704-q5743.json).

### q5664–q5703

The cumulative 5,680-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 102 words, with the middle half at 86–127. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5664-q5703.json).

### q5624–q5663

The cumulative 5,640-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 69–136. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5624-q5663.json).

### q5584–q5623

The cumulative 5,600-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 88–129. It includes 6 exhibits (0 original drawings and 6 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5584-q5623.json).

### q5544–q5583

The cumulative 5,560-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 92–136. It includes 7 exhibits (1 original drawings and 6 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5544-q5583.json).

### q5504–q5543

The cumulative 5,520-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 113 words, with the middle half at 94–132. It includes 2 exhibits (1 original drawings and 1 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5504-q5543.json).

### q5464–q5503

The cumulative 5,480-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 118 words, with the middle half at 91–132. It includes 6 exhibits (3 original drawings and 3 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5464-q5503.json).

### q5424–q5463

The cumulative 5,440-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 114 words, with the middle half at 91–124. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5424-q5463.json).

### q5384–q5423

The cumulative 5,400-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 8 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 99 words, with the middle half at 87–117. It includes 5 exhibits (2 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5384-q5423.json).

### q5344–q5383

The cumulative 5,360-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 104 words, with the middle half at 82–126. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5344-q5383.json).

### q5304–q5343

The cumulative 5,320-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 81–127. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5304-q5343.json).

### q5264–q5303

The cumulative 5,280-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 73–136. It includes 6 exhibits (3 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5264-q5303.json).

### q5224–q5263

The cumulative 5,240-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 101 words, with the middle half at 76–126. It includes 5 exhibits (2 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5224-q5263.json).

### q5184–q5223

The cumulative 5,200-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 79–107. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5184-q5223.json).

### q5144–q5183

The cumulative 5,160-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 83 words, with the middle half at 78–119. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5144-q5183.json).

### q5104–q5143

The cumulative 5,120-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 65–125. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5104-q5143.json).

### q5064–q5103

The cumulative 5,080-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 70–111. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5064-q5103.json).

### q5024–q5063

The cumulative 5,040-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 80 words, with the middle half at 74–95. It includes 7 exhibits (2 original drawings and 5 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q5024-q5063.json).

### q4987–q5022

The cumulative 5,000-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 36-item addition includes 22 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 84 words, with the middle half at 77–100. It includes 3 exhibits (2 original drawings and 1 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4987-q5022.json).

### q4947–q4986

The cumulative 4,964-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 80–123. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 14 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4947-q4986.json).

### q4907–q4946

The cumulative 4,924-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 87 words, with the middle half at 68–112. It includes 3 exhibits (2 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4907-q4946.json).

### q4867–q4906

The cumulative 4,884-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 116 words, with the middle half at 102–134. It includes 3 exhibits (2 original drawings and 1 licensed clinical images) and 9 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4867-q4906.json).

### q4827–q4866

The cumulative 4,844-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 73–112. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 12 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4827-q4866.json).

### q4787–q4826

The cumulative 4,804-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 73–102. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4787-q4826.json).

### q4747–q4786

The cumulative 4,764-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 79–113. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4747-q4786.json).

### q4707–q4746

The cumulative 4,724-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 120 words, with the middle half at 102–130. It includes 2 exhibits (1 original drawings and 1 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4707-q4746.json).

### q4667–q4706

The cumulative 4,684-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 78–110. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4667-q4706.json).

### q4627–q4666

The cumulative 4,644-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 115 words, with the middle half at 91–128. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 11 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4627-q4666.json).

### q4587–q4626

The cumulative 4,604-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 73–116. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4587-q4626.json).

### q4547–q4586

The cumulative 4,564-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 114 words, with the middle half at 99–128. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4547-q4586.json).

### q4507–q4546

The cumulative 4,524-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 75 words, with the middle half at 66–94. It includes 2 exhibits (1 original drawings and 1 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4507-q4546.json).

### q4467–q4506

The cumulative 4,484-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 116 words, with the middle half at 104–127. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4467-q4506.json).

### q4427–q4466

The cumulative 4,444-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 80–115. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 9 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4427-q4466.json).

### q4387–q4426

The cumulative 4,404-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 105 words, with the middle half at 89–120. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4387-q4426.json).

### q4347–q4386

The cumulative 4,364-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 78–114. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4347-q4386.json).

### q4307–q4346

The cumulative 4,324-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 111 words, with the middle half at 100–129. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4307-q4346.json).

### q4267–q4306

The cumulative 4,284-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 75–115. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4267-q4306.json).

### q4227–q4266

The cumulative 4,244-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 110 words, with the middle half at 94–132. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4227-q4266.json).

### q4187–q4226

The cumulative 4,204-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 74–98. It includes 2 exhibits (1 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4187-q4226.json).

### q4147–q4186

The cumulative 4,164-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 112 words, with the middle half at 93–126. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4147-q4186.json).

### q4107–q4146

The cumulative 4,124-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 73–111. It includes 4 exhibits (3 original drawings and 1 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4107-q4146.json).

### q4067–q4106

The cumulative 4,084-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 24 foundational-science questions, 11 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 87–130. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4067-q4106.json).

### q4027–q4066

The cumulative 4,044-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 82–115. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q4027-q4066.json).

### q3965–q4004

The cumulative 4,004-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 108 words, with the middle half at 84–128. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3965-q4004.json).

### q3925–q3964

The cumulative 3,964-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 80–110. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3925-q3964.json).

### q3885–q3924

The cumulative 3,924-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 85–116. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3885-q3924.json).

### q3845–q3884

The cumulative 3,884-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 81–119. It includes 2 exhibits (0 original drawings and 2 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3845-q3884.json).

### q3805–q3844

The cumulative 3,844-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 82–116. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 8 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3805-q3844.json).

### q3765–q3804

The cumulative 3,804-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 80–114. It includes 3 exhibits (1 original drawings and 2 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3765-q3804.json).

### q3725–q3764

The cumulative 3,764-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 84–120. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 11 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3725-q3764.json).

### q3685–q3724

The cumulative 3,724-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 78–125. It includes 4 exhibits (0 original drawings and 4 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3685-q3724.json).

### q3645–q3684

The cumulative 3,684-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 103 words, with the middle half at 76–120. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3645-q3684.json).

### q3605–q3644

The cumulative 3,644-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 85–124. It includes 2 exhibits (0 original drawings and 2 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3605-q3644.json).

### q3565–q3604

The cumulative 3,604-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 102 words, with the middle half at 83–124. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3565-q3604.json).

### q3525–q3564

The cumulative 3,564-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 105 words, with the middle half at 90–127. It includes 4 exhibits (1 original drawings and 3 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3525-q3564.json).

### q3485–q3524

The cumulative 3,524-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 104 words, with the middle half at 80–124. It includes 5 exhibits (2 original drawings and 3 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3485-q3524.json).

### q3445–q3484

The cumulative 3,484-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 77–126. It includes 4 exhibits (0 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3445-q3484.json).

### q3405–q3444

The cumulative 3,444-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 84–132. It includes 4 exhibits (2 original drawings and 2 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3405-q3444.json).

### q3365–q3404

The cumulative 3,404-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 28 foundational-science questions, 7 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 97 words, with the middle half at 87–126. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3365-q3404.json).

### q3325–q3364

The cumulative 3,364-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 82–121. It includes 6 exhibits (1 original drawings and 5 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3325-q3364.json).

### q3285–q3324

The cumulative 3,324-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 86–128. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3285-q3324.json).

### q3245–q3284

The cumulative 3,284-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 83–100. It includes 5 exhibits (1 original drawings and 4 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3245-q3284.json).

### q3205–q3244

The cumulative 3,244-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 84–99. It includes 7 exhibits (1 original drawings and 6 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3205-q3244.json).

### q3165–q3204

The cumulative 3,204-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 84 words, with the middle half at 71–104. It includes 7 exhibits (3 original drawings and 4 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3165-q3204.json).

### q3125–q3164

The cumulative 3,164-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 80 words, with the middle half at 69–92. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3125-q3164.json).

### q3085–q3124

The cumulative 3,124-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 8 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 78 words, with the middle half at 67–89. It includes 4 exhibits (0 original drawings and 4 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3085-q3124.json).

### q3045–q3084

The cumulative 3,084-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 25 foundational-science questions, 10 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 80 words, with the middle half at 73–93. It includes 3 exhibits (0 original drawings and 3 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3045-q3084.json).

### q3005–q3044

The cumulative 3,044-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 80 words, with the middle half at 68–98. It includes 5 exhibits (0 original drawings and 5 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q3005-q3044.json).

### q2965–q3004

The cumulative 3,004-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 76–117. It includes 8 exhibits (8 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2965-q3004.json).

### q2925–q2964

The cumulative 2,964-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 74–105. It includes 6 exhibits (6 original drawings and 0 licensed clinical images) and 7 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2925-q2964.json).

### q2885–q2924

The cumulative 2,924-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 74–126. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2885-q2924.json).

### q2845–q2884

The cumulative 2,884-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 81–110. It includes 9 exhibits (9 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2845-q2884.json).

### q2805–q2844

The cumulative 2,844-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 76–97. It includes 5 exhibits (4 original drawings and 1 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2805-q2844.json).

### q2765–q2804

The cumulative 2,804-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 79–102. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2765-q2804.json).

### q2725–q2764

The cumulative 2,764-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 83–111. It includes 8 exhibits (8 original drawings and 0 licensed clinical images) and 9 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2725-q2764.json).

### q2685–q2724

The cumulative 2,724-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 79–123. It includes 6 exhibits (6 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2685-q2724.json).

### q2645–q2684

The cumulative 2,684-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 76–110. It includes 7 exhibits (5 original drawings and 2 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2645-q2684.json).

### q2605–q2644

The cumulative 2,644-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 78–128. It includes 9 exhibits (8 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2605-q2644.json).

### q2565–q2604

The cumulative 2,604-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 84 words, with the middle half at 76–120. It includes 5 exhibits (4 original drawings and 1 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2565-q2604.json).

### q2525–q2564

The cumulative 2,564-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 78–118. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2525-q2564.json).

### q2485–q2524

The cumulative 2,524-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 81–112. It includes 8 exhibits (8 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2485-q2524.json).

### q2445–q2484

The cumulative 2,484-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 73–123. It includes 6 exhibits (6 original drawings and 0 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2445-q2484.json).

### q2405–q2444

The cumulative 2,444-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 75–111. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2405-q2444.json).

### q2365–q2404

The cumulative 2,404-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 83 words, with the middle half at 73–105. It includes 9 exhibits (9 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2365-q2404.json).

### q2325–q2364

The cumulative 2,364-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 85 words, with the middle half at 72–124. It includes 5 exhibits (5 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2325-q2364.json).

### q2285–q2324

The cumulative 2,324-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 73–131. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2285-q2324.json).

### q2245–q2284

The cumulative 2,284-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 81–115. It includes 8 exhibits (6 original drawings and 2 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2245-q2284.json).

### q2205–q2244

The cumulative 2,244-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 85 words, with the middle half at 74–116. It includes 6 exhibits (5 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2205-q2244.json).

### q2165–q2204

The cumulative 2,204-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 77–118. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2165-q2204.json).

### q2125–q2164

The cumulative 2,164-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 78–116. It includes 9 exhibits (7 original drawings and 2 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2125-q2164.json).

### q2085–q2124

The cumulative 2,124-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 72–126. It includes 5 exhibits (3 original drawings and 2 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2085-q2124.json).

### q2045–q2084

The cumulative 2,084-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 76–111. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2045-q2084.json).

### q2005–q2044

The cumulative 2,044-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 97 words, with the middle half at 76–125. It includes 8 exhibits (8 original drawings and 0 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q2005-q2044.json).

### q1965–q2004

The cumulative 2,004-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 90 words, with the middle half at 75–127. It includes 6 exhibits (6 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1965-q2004.json).

### q1925–q1964

The cumulative 1,964-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 74–129. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1925-q1964.json).

### q1885–q1924

The cumulative 1,924-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 81–125. It includes 9 exhibits (9 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1885-q1924.json).

### q1845–q1884

The cumulative 1,884-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 77–122. It includes 5 exhibits (4 original drawings and 1 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1845-q1884.json).

### q1805–q1844

The cumulative 1,844-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 73–127. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1805-q1844.json).

### q1765–q1804

The cumulative 1,804-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 84 words, with the middle half at 77–136. It includes 8 exhibits (8 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1765-q1804.json).

### q1725–q1764

The cumulative 1,764-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 76–126. It includes 6 exhibits (5 original drawings and 1 licensed clinical images) and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1725-q1764.json).

### q1685–q1724

The cumulative 1,724-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 79–126. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 6 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1685-q1724.json).

### q1645–q1684

The cumulative 1,684-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 78–132. It includes 9 exhibits (8 original drawings and 1 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1645-q1684.json).

### q1605–q1644

The cumulative 1,644-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 27 foundational-science questions, 9 diagnostic questions, 2 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 71–112. It includes 5 exhibits (4 original drawings and 1 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1605-q1644.json).

### q1565–q1604

The cumulative 1,604-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 86 words, with the middle half at 73–128. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1565-q1604.json).

### q1525–q1564

The cumulative 1,564-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 96 words, with the middle half at 78–138. It includes 8 exhibits (7 original drawings and 1 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1525-q1564.json).

### q1485–q1524

The cumulative 1,524-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 80–124. It includes 6 exhibits (5 original drawings and 1 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1485-q1524.json).

### q1445–q1484

The cumulative 1,484-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 87 words, with the middle half at 78–128. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1445-q1484.json).

### q1405–q1444

The cumulative 1,444-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 76–132. It includes 9 exhibits (8 original drawings and 1 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1405-q1444.json).

### q1365–q1404

The cumulative 1,404-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 72–123. It includes 5 exhibits (3 original drawings and 2 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1365-q1404.json).

### q1325–q1364

The cumulative 1,364-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 98 words, with the middle half at 78–132. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1325-q1364.json).

### q1285–q1324

The cumulative 1,324-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 99 words, with the middle half at 73–139. It includes 8 exhibits (6 original drawings and 2 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1285-q1324.json).

### q1245–q1284

The cumulative 1,284-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 94 words, with the middle half at 68–132. It includes 6 exhibits (3 original drawings and 3 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1245-q1284.json).

### q1205–q1244

The cumulative 1,244-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 100 words, with the middle half at 73–121. It includes 7 exhibits (6 original drawings and 1 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1205-q1244.json).

### q1165–q1204

The cumulative 1,204-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 95 words, with the middle half at 72–130. It includes 7 exhibits (4 original drawings and 3 licensed clinical images) and 2 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1165-q1204.json).

### q1125–q1164

The cumulative 1,164-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 82 words, with the middle half at 69–111. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 1 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1125-q1164.json).

### q1085–q1124

The cumulative 1,124-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 89 words, with the middle half at 80–108. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1085-q1124.json).

### q1045–q1084

The cumulative 1,084-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 92 words, with the middle half at 71–126. It includes 7 exhibits (4 original drawings and 3 licensed clinical images) and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1045-q1084.json).

### q1005–q1044

The cumulative 1,044-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 91 words, with the middle half at 73–122. It includes 7 exhibits (7 original drawings and 0 licensed clinical images) and 0 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q1005-q1044.json).

### q965–q1004

The cumulative 1,004-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 10 diagnostic questions, 3 communication questions and 1 questions on interpreting studies. Median vignette length is 102 words, with the middle half at 80–119. It includes 7 original exhibits and 5 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q965-q1004.json).

### q925–q964

The cumulative 964-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 85 words, with the middle half at 74–117. It includes 7 original exhibits and 3 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q925-q964.json).

### q885–q924

The cumulative 924-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 76–132. It includes 7 original exhibits and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q885-q924.json).

### q845–q884

The cumulative 884-question bank satisfies the published ranges for all 11 systems, four competencies and 11 disciplines. This 40-item addition includes 26 foundational-science questions, 9 diagnostic questions, 3 communication questions and 2 questions on interpreting studies. Median vignette length is 88 words, with the middle half at 69–113. It includes 7 original exhibits and 4 answer tables. The independent blind reads, source tallies and review revision are in [the batch review](evidence/bank-review/q845-q884.json).

### q805–q844, November 17, 2026 (Pacific)

The block adds 27 foundational-science questions, nine diagnostic questions,
two communication questions and two on interpreting studies. It covers all
11 system categories. All 26 published ranges are satisfied. Independent rounding at 844
assigns 63 Communication items and 62 Social Sciences items. To preserve the
pairings used in both planners, the release has 62 Communication items and
42 Practice-based Learning items. Largest-remainder allocation of the other
740 seats gives 550 Medical Knowledge and 190 Diagnosis items. [USMLE Step 1 content specifications](https://www.usmle.org/exam-resources/step-1-materials/step-1-content-outline-and-specifications)

Section 12 records the project’s measurements from the 119-item public
sample booklet. For this block, vignette length excludes tabulated laboratory
lines and includes the closing question. Percentages are rounded.

| Feature | This block of 40 | Public sample |
| --- | ---: | ---: |
| Vignette words, 25th / 50th / 75th percentiles | 83 / 94 / 120 | 77 / 96 / 127 |
| Shortest to longest vignette | 55–154 words | 41–233 words |
| Median words per answer option | 2 | 3 |
| Five answer choices | 32 of 40 (80%) | 76% |
| Requires a figure | 7 of 40 (18%) | 18% |
| Laboratory panel | 3 of 40 (8%) | 12% |

Four questions have four choices and four have six. Two use answer tables.
The 35 patient vignettes span infancy through older adulthood and include 18
female and 17 male patients. The other five use a study or experimental
setting. The original exhibits cover antibody kinetics, nerve conduction, a
bone lesion, an electrocardiographic conduction pattern, tidal airflow,
abdominal vascular anatomy and a drug concentration-response experiment.

Writers checked concepts against the 804-item ledger before drafting. Readers
solved other writers’ questions without the keys or explanations. Their
findings led to a vitamin D question requiring interpretation of two skin
experiments, competing physiologic mechanisms for impaired urine concentration,
and a breast mass case that requires a diagnosis before biopsy. A second
round removed answer-choice cues in the pursed-lip breathing and renal items.
An independent automated reader matched the key for all 40 final questions
and checked the seven diagrams against their text descriptions. A comparison
of question stems, options and teaching paragraphs found no 12-word match in
the local First Aid 2026 text or the three captured files used by
`tools/check-verbatim.mjs`.

Logan approved the 40 explanations together and requested publication on November 17.

### q765–q804, November 17, 2026 (Pacific)

The new block covers all 11 systems. It adds 26 questions on applying
foundational science, nine on diagnosis, three on communication and two on
practice-based learning. Across 804 items, each system, competency and
discipline falls within its published range. The audit uses the public
[Step 1 content specifications](https://www.usmle.org/exam-resources/step-1-materials/step-1-content-outline-and-specifications).

Eight original figures ask students to interpret ear pressure traces, a
patient’s visual search, an inflammatory joint pattern, atrial and wedge
pressures, upper abdominal arteries, paired sugar challenge curves, a
pedigree and a screening timeline. Seven questions use answer tables and four
provide laboratory panels. Eight questions have four choices, 26 have five
and six have six.

Writers compared the proposed concepts with the topic ledger and wrote a
teaching point and separate explanations for the key and each distractor.
Readers then solved other writers’ questions with the keys and explanations
withheld. Their critiques led to changes in the transfusion reaction options,
the dermatophyte vignette, the tendon pairs, the duodenal artery drawing and
the hormone tables. Six figure descriptions were expanded with the actual
observations so a reader using text alone can interpret them. A final
independent automated reader interpreted the exhibits and chose the intended
answer on all 40 final questions. A check of
the stems, choices and teaching paragraphs found no matching run of 12
normalized words in the local First Aid 2026 text or the three captured
reference files used by `tools/check-verbatim.mjs`.

Logan approved the 40 explanations together on November 17. The approval
history is in `docs/APPROVED_EXPLANATIONS.md`.

### q725–q764, November 17, 2026 (Pacific)

The 40 new items span all 11 system categories. They add 26 foundational
science questions, nine diagnostic questions, three communication questions and
two on practice-based learning. The full bank falls inside all 26 system,
competency and discipline ranges in the published tables. The tables were
checked on November 17. [USMLE Step 1 exam content](https://www.usmle.org/exam-resources/step-1-materials/step-1-content-outline-and-specifications)

Eight original exhibits require students to interpret a platelet response,
splenic anatomy, a bone lesion, a rhythm strip, two blood gas curves, ovarian
hormones, an enzyme distribution or trial confidence intervals. Six items use
tabular answer choices. Four contain laboratory panels. Seven items have four
options, 29 have five and four have six.

Four writers checked concepts against the 724-item ledger. Editorial review
replaced an antithrombin question with two defensible answers, and adjusted
the batch to include more clinical microbiology. Automated readers solved
questions written by others from stems, choices and exhibits, without keys
or rationales. Their comments led to revisions including comparable hip
examination findings, a rhythm strip with visible flutter waves between QRS
complexes, and a positional vertigo item that distinguishes eye movements
by direction. A separate reader then solved the complete batch and re-read
the final edits. All 40 final answers matched their recorded keys.
A 12-word overlap check on the new stems, choices and teaching paragraphs
found no matches in the local First Aid 2026 text or in the three captured
reference files used by `tools/check-verbatim.mjs`.

Each question has a draft teaching point, a rationale for the key and a
rationale for every other choice. Logan approved all 40 together on November 17.
See `docs/APPROVED_EXPLANATIONS.md` for the review record.

### Previous expansion through q724

The third 40-question batch in the 604-to-724 plan is q685–q724. The development
bank now contains 724 questions. Its 11 system rows, four competency rows and
11 discipline rows all fall inside the published ranges. There are 122 exhibit
items, including 84 original drawings and 38 sourced pictures. The nine new
exhibits are original drawings. The published ranges apply to a whole form.

Four writing assignments of ten were checked against the topic ledger. An
editorial read of all 40 preceded a cross-reading by automated readers. Each
reader received only the stems, choices, headers and exhibits for items
written by someone else. All 40 first-pass choices matched their intended
keys. Critique still led to changes. The original q699 tested an effect already
covered by q283, so the team replaced it with a question about rate-dependent
conduction slowing. The q696 control solution now explicitly contains calcium.
The q700 tracings show the fraction of systole occupied by a murmur. The q710
and q713 tables now have distractors that share individual correct cells.
Readers solved each changed version again. On the final item texts all 40 blind
choices matched the keys, with no outstanding reader correction. The key
record was extended after those readings. The new stems, choices and teaching
paragraphs also had zero 12-word matches after case and punctuation normalization
against the local First Aid 2026 text and the three captured reference files
used by `tools/check-verbatim.mjs`.

The four competencies contributed 26 foundational-science, nine diagnosis,
three communication and two practice-based learning questions. Logan approved one explanation for each of the 40 new items in a single review. See
`docs/APPROVED_EXPLANATIONS.md` for approval and live-loading status.

### Previous audit at 684 items (2026-11-14)

The following notes describe the bank at 684. `docs/BANK-AUDIT.md` contains the current measurements.

- **The bank has 684 items; an exam day uses 280 of them.** It grew from
  444 to 604 in four batches of 40
  (`docs/superpowers/plans/2026-11-13-bank-expansion-to-670.md`; q445 to
  q484 were the first, q485 to q524 the second, q525 to q564 the third and
  q565 to q604 the fourth) and is being grown to 724 in three more
  (`docs/superpowers/plans/2026-11-14-bank-next-120-to-724.md`), of which
  q605 to q644 are the first and q645 to q684 the second. `docs/bank-topic-ledger.json` names the condition and
  the tested fact of every item, so a new item can be checked against what
  the bank already asks. Search it by concept when a batch is allocated, not
  only by the wording of the key: two of the fourth batch's allocations
  repeated q123 and q481 and were replaced before the reading.
- **A full exam day completes on it with no item repeated** (`planExamBlock`
  in `js/blockplan.js`). Each block used to be planned alone: a 20-item block takes a fixed number of items
  from each system (2 or 3; none from Human Development), fourteen of those
  need 28 Gastrointestinal items where a bank apportioned for 280 holds 22,
  and over 500 simulated days the unused pool ran out at block 12 every time
  (block 5 on the 120-item bank). The day is now apportioned as a whole and
  dealt into blocks. Over 500 simulated days on this bank every day completed
  with 280 distinct items, every block held Medical Knowledge 13 and Patient
  Care: Diagnosis 4 or 5, and Human Development's 5 items were served;
  `test/unit/examday.test.mjs` drives all fourteen blocks, on the shipped bank
  as well as on a synthetic 280. At 684 a day is still 280 distinct items and
  leaves 404 unserved, and every system now holds at least two days' quota.
  Days are dealt without regard to one another, though: in 400 simulated
  pairs of days the second repeated 99 to 134 of the first day's items (116
  on average; it was 131 at 604 and 123 at 644).
- **113 items (16.5%) show a figure: 75 drawings and 38 pictures.** The
  official sample booklet depends on a picture in about one item in six
  (section 12). q445 to q484 carry two drawings (an electroencephalogram and
  a frequency curve with three lettered lines), q485 to q524 five (a
  length-tension curve and tubular fluid to plasma ratios answered by
  letter, insulin after oral and intravenous glucose, two quantal
  dose-response curves, and an epidemic curve), q525 to q564 eight (the
  clotting cascade, the brachial plexus, bilirubin handling, the thyroid
  follicle and the cell cycle, all answered by letter, a rhythm strip, a
  phonocardiogram in inspiration and expiration, and a chart of each
  participant's follow-up in a cohort), q565 to q604 eight more (cardiac
  cycle pressures, the groin below the inguinal ligament, adrenal steroid
  synthesis and four targets showing accuracy and precision, all answered by
  letter, a rhythm strip with a short PR interval and a slurred upstroke,
  the ventilatory response to carbon dioxide before and after a drug, blood
  pressure and heart rate through an infusion, and a temperature chart),
  q605 to q644 seven (a section of a lymph node, the knee from the front,
  the coronary arteries and the breakdown of sphingolipids, all answered by
  letter, steady-state concentration against dose, lung volume against
  transpulmonary pressure, and a hormone and bicarbonate output through an
  infusion into the duodenum) and q645 to q684 five (the ventral surface of
  the brainstem, answered by letter, the uptake of two inhaled anesthetics,
  the four pressures across a capillary wall, cross sections of a cilium,
  and a Southern blot of a family). The
  first two batches drew too few and the share fell from 16.9% to 15.6%; the
  third brought it back to 16.0%, the fourth to 16.2% and the fifth to
  16.3%; the sixth, with three pictures as well as its drawings, to 16.5%.
  Reaching the booklet's share needs pictures, which are files taken
  from outside the repository, and each needs a yes before it is
  downloaded. q645 to q684 carry three of the nine the plan asked for; the
  batch to 724 is planned to carry the rest.
  - The 75 drawings are original, drawn by `tools/gen-figures.mjs` into
    `img/`. The first 17 are two rhythm strips, a pressure-volume loop, a
    flow-volume loop, a lung-volume tracing, renal glucose titration, two
    pedigrees, oxygen-content curves, a cord section, an audiogram, esophageal
    manometry, a calcium and parathyroid hormone curve, a dose-response curve,
    a double reciprocal plot, a survival curve and a forest plot. The second
    17 (q321 onward) add laboratory techniques (a Southern blot, a Northern
    blot, flow cytometry plots), lettered anatomy (a nephron, the visual
    pathway, a skin section, a hepatic lobule), an acid-base diagram and
    menstrual-cycle hormone curves answered by letter, and more tracings and
    graphs (ventricular and aortic pressures, pacemaker potentials, renal
    clearance, repetitive nerve stimulation, a growth chart, a plasma
    concentration curve, a scatter plot, and incidence and prevalence curves).
    Six more came with q361 to q400: two lettered diagrams (the arteries at
    the base of the brain, the biliary tract), cardiac output and venous
    return curves and forced-expiration curves answered by letter, a
    water-deprivation graph, and a receiver operating characteristic curve.
    The other 35 came with the expansion and are named above. Four older
    items carry an inline graph.
  - 35 of the 38 pictures came with q401 to q444: 21 photomicrographs (blood smears,
    tissue sections, stained organisms, crystals under polarized light), 6
    photographs of gross specimens, 3 clinical photographs, a chest x-ray, a
    CT scan, an MRI scan, a fundus photograph and a karyotype. This bank cannot draw these, so they are other people's
    work: 13 from the CDC Public Health Image Library and 3 from other United
    States Government bodies (public domain), 8 released under CC0 by their
    authors, and 11 under CC BY 2.0 or 4.0. All 35 were taken from Wikimedia
    Commons on 2026-11-12. For the CDC and journal images the licence was read
    at the original record as well; the Flickr and CC0 own-work images rest on
    what Wikimedia Commons records. Nothing under a NonCommercial,
    NoDerivatives or ShareAlike term is used, no picture shows an identifiable
    person, and none comes from `reference/`.
    Three more came with q645 to q684, taken from Wikimedia Commons on
    2026-11-14 after a yes for each file: a photomicrograph of a skin
    scraping (CC BY 2.0, from Flickr, on the Wikimedia Commons Flickr
    review), a photomicrograph of a breast biopsy specimen (CC0, own work of
    its uploader) and a photograph of a gross specimen. The last is marked
    on Wikimedia Commons as a work of the United States Government, from the
    AFIP Atlas of Tumor Pathology by way of the PEIR Digital Library, and
    PEIR says that the atlas holds copyrighted material as well and that it
    tried to remove it; the image was not checked against the atlas. It has
    the weakest provenance of the 38 and is the first to replace if that
    statement is questioned. A fourth file, of normal colonic mucosa (CC0),
    was downloaded and is not used: at high power a reader took it for
    inflamed mucosa.
  - Every picture's source page, author, licence and changes are in
    `docs/image-sources.json`, which is never served because it says which
    item shows which picture. The credits the licences ask for are published
    at `/credits` without item numbers or file names, and with a title only
    for the CC BY works. `test/unit/figures.test.mjs` holds the drawings to
    the generator and the pictures to that record (a file that changes, a
    licence that is not allowed, embedded metadata, or a credit that names an
    item fails), and checks that no figure's alternative text names the
    finding.
  - What a picture item must do that a drawn one need not: the stem says what
    kind of specimen and stain is shown only where an examinee would be told,
    and never names the finding. Look at the picture at the size the exhibit
    shows it before writing the stem: three of the first 35 did not match
    their stems (rods too small to see without an arrow, a crop that cut away
    the feature, and a chest film with a fluid level at the base that lent a
    distractor support). A small finding gets an arrow, and the stem says the
    arrow is there. In about two thirds of these items the picture is the
    only place the finding appears. In the rest (the readers named q412,
    q413, q416, q419, q421, q422, q424, q426, q430, q435 and q437) the
    vignette already points to the answer and the picture confirms it, as in
    many real items; that is accepted, but it is not what a picture item
    should aim for. Pictures skew the discipline mix toward pathology
    and microbiology (see below), so a picture batch needs text items
    written against it.
- **A full set of vital signs is now given as often as in the official
  booklet** (27% of items against 27%), but any mention of vital signs is
  still less frequent (55% against 58%; section 12). They were added only
  where the values were safe for the diagnosis.
- Two pairs of items sit close in subject: q134 and q191 (fat-soluble vitamin
  deficiency in cystic fibrosis), and q44, q89, q125 and q167 (cobalamin
  deficiency from four causes). Each asks something different, and the
  overlap gate passes, but a block can draw two of them.
- Several discipline rows sit within a few items of the edge of their
  published range. At 684: nutrition 15.9% against a floor of 15% (109
  items, six above the fewest that meets it at this size), physiology 31.3%
  against 30% (214 items, eight above), anatomy 10.7% and behavioral
  sciences 10.8% against 10% (73 and 74 items, four and five above),
  histology 7.0% against 5%, and genetics 8.5% against a ceiling of 10%.
  Seven of q645 to q684 carry nutrition and nine physiology, which is
  what keeps those rows off their floors; anatomy and behavioral sciences
  gained five each and stay, with physiology, the rows with the least room. Each batch is
  allocated against all eleven rows before it is written.
  Each new batch has to be planned against all eleven rows at once, because
  adding items to one row lowers every other row's share. The 35 picture
  items of q401 to q444 are mostly pathology and microbiology (now 46.9% and
  12.1%); the nine text items of that batch were written in physiology,
  nutrition and behavioral sciences to keep those rows above their floors,
  and nutrition and physiology are now the rows with the least room.
- **The patient mix was moved by q361 to q400**, which were written mostly
  about women, adolescents and adults aged 65 years or older (57% male
  before, adolescents 5%, older adults 11%). After q401 to q444 patient
  vignettes are 52.7% male and 47.0% female, adolescents 5.9% and older
  adults 14.3%; at 684 items they are 52.6% and 47.1%, 5.8% and 16.5%.
  Nothing is published
  about this mix, so there is no target; `docs/BANK-AUDIT.md` reports it.
- **Bank allocations preserve the planner’s two system and competency
  pairings.** All Communication items sit in Social Sciences, and all
  Practice-based Learning items sit in Biostatistics. The planner repairs
  competency counts by swapping within a system. In an earlier trial at 701
  items, a Practice-based Learning item placed in a clinical system was never
  served in 20,000 study blocks or 400 exam days.
- Through 804 items, releases used sizes where both independently rounded
  tables agreed on the pairs. Starting at 844, the system counts fix the
  paired competency counts whenever independent rounding disagrees. The
  remaining seats are apportioned between Medical Knowledge and Diagnosis
  using their published midpoints. The release suite checks the exact
  allocation, the published ranges, and reachability in the actual planners.
- The Nutrition row (15–20%) is met. Its transcription was read again on
  2026-11-14 from the page as drawn and is a separate row (section 4).
- Cover-the-options and option homogeneity are not machine-checkable. Every
  item has now been read by a second reader who answered it without the key
  and then criticised it: q645 to q684 as written, the five drawings and
  the pictures included (40 of 40 keys agreed, read by five readers of
  eight each; two items were rated as needing a fix and 18 minor. The key
  of the option table in q659 was the only row with an unchanged
  osmolality, which the stem's unchanged sodium gives, so three rows now
  share it and the intracellular column has to be reasoned. The key of
  q660 was the only artery of the colon among the options; the distractors
  are now four other arteries of the gut. The findings were applied in 27.
  The stem of q657 described the burrows, so the photomicrograph was not
  needed; the scraping is now of a papule. The stalk on the atrial septum
  in q661 named the mass before its photograph was opened. The numbers of
  q658 were the textbook's set and one was changed in the drawing, with
  distractors that are now the errors a student makes. q645 and q649 had
  keys that stood apart in form, q671 a column its rows never tested, q674
  four organisms of the lower genital tract against one of the upper, q672
  a word of the question in the key alone, and q677 a susceptibility
  result on a virus found only by polymerase chain reaction. Low solubility
  in lipid travels with low solubility in blood, so q651 asks which
  property explains the curves. The facial and vestibulocochlear nerves of
  q650's drawing sat one above the other and were redrawn side by side.
  The 27 changed were read again by four readers, 27 of 27, with one fix
  and eight minor. The fix was q669: its picture, of normal colonic mucosa
  at high power, read as inflamed mucosa and could not be placed, and the
  item is now text only. q666 gained the dilated proximal urethra that
  tells valves from an obstruction at the bladder neck, q663 a timeline
  in which the stones follow the diet, q675 a distractor that only the
  slide excludes, q676 fewer of the features that name the syndrome
  without the blot, and q650 a second redrawing, because the thicker
  nerve looked detached from the brainstem. The 14 changed after that were
  read a third time by two readers, 14 of 14, with no fix asked and nine
  minor, of which eight were changed: a newborn who has passed a few drops
  of urine at 12 hours is not abnormal, so q666 is at 24 hours with a weak
  dribble; q676 lost the ears and a distractor that was not a change
  within a gene; q675 lost the two words that excluded its nearest
  distractor without the slide; and q682 gained an open question among
  its distractors. Those eight were read a fourth time, 8 of 8, and
  nothing new was asked. Eight keyed letters moved with reworded or
  re-sorted options: q645, q653, q656, q659, q660, q675, q676 and q682.
  Before the reading I shortened two keys that were the longest option
  (q655, q672), moved the white hairs of q656 to a patch the history
  lists, took a second description of the lesions out of q677, and gave
  q682 a distractor that does not assume a girlfriend. At allocation,
  posterior urethral valves became a text question because Respiratory &
  Renal has only the letter F unused as a key; a ketogenic diet and
  splitting were dropped for overlap with q596, q221 and q572; and the
  first picture chosen for normal tissue was under CC BY 3.0, which this
  bank does not accept. Declined: a fifth option for q668, which has four
  on purpose; a two-step question in place of the verbatim diagnosis
  question of q675, which is 1 of 40; taking the Veterans Affairs clinic
  out of q672 and the wheelchair out of q681; a question other than "found
  on further history" for q657; and, where successive readers asked for
  opposite things, the distractors of q663, the fifth row of q659, the
  balance of gaze among the options of q683, and the wording of the key
  of q682, which the first reading had moved away from "men, women, or
  both"),
  q605 to q644 as written, the seven drawings
  included (40 of 40 keys agreed, read by five readers of eight each; no
  item was rated as needing a fix, and 24 were rated minor. Their findings
  were applied in 30. The key of the option table in q630 was the only row
  made of each column's commoner entry, and one row was replaced. The key of
  q620 was the only mark on the right coronary artery, so a second mark now
  sits below its branch and the hypotension and the right-sided lead have to
  be used. Three distractors of q635 were other methods of contraception,
  which a tablet could not be. q624 named the drug it then asked about; the
  drug is now described, and tender breasts tell it from the drug of the
  nearest distractor. The stressor of q614 was a failed nursing examination,
  the textbook cue for factitious disorder. The creatine kinase and platelet
  count of q639, 20 minutes after collapse, were those of the second day.
  q627 corrected the prothrombin time in a day with a subcutaneous dose of
  vitamin K, which is absorbed erratically in cholestasis. q609 asked where somatic
  hypermutation happens on a drawing whose dark rim could be taken for a
  dark zone, and now asks about affinity maturation. The stem of q628 said
  what its graph shows, the stem of q618 excluded every distractor three
  times over, the two studies described in q641 let a student count to
  phase 2, and the distractors of q621 were murmurs no one hears in acute
  chest pain. q616 now offers type III collagen, so the classical and
  vascular forms have to be told apart. The 30 changed were read again by
  four readers, 30 of 30, with no fix asked and four rated minor: q608 and
  q635 for distractors that ran the wrong way or were of another kind than
  the key, q642 because its key was the only reply with sympathy and the
  only one ending in a question, and q606, where a lead-in I had rewritten
  to leave the drug unnamed read as a trap of wording and went back to the
  one first read. The other three, three optional changes (q619 now sets
  precapillary against postcapillary dilation, q624 offers the drug's other
  action, and q643 a reply in the key's form with the wrong figure) and the
  age of the patient in q614, now 26, made seven to read a third time, 7 of
  7, with no change asked. Eight keyed
  letters moved with reworded or re-sorted options: q611, q618, q619, q624,
  q625, q630, q642 and q643. Before the reading I added two results to q631
  that separate overproduction from a painless thyroiditis, made the patient
  of q625 13 years old, because the lens change is not a finding at 9, said
  in q634 that two findings of the nearest distractor are absent, and wrote
  out the injury of q617 in full sentences. At allocation, q630's first key
  was already a keyed row in its system and its third column became bone
  mineral density; a lettered nephron and lettered compliance curves were
  dropped because that system has used the letters A to E as keys. Declined:
  a fifth option for q605 and q626, which have four on purpose; a mechanism
  question in place of the verbatim diagnosis question of q614 and q639,
  which are 2 of 40 as the booklet's share is; taking the Veterans Affairs
  clinic out of q615; the DSM-5-TR name beside the key of q614; "this
  medication" for the two-drug pill of q635; and optional polish in others),
  q565 to q604 as written, the eight drawings
  included (40 of 40 keys agreed, read by five readers of eight each; three
  items were rated as needing a fix: the groin drawing of q587 gave its key
  away, because the keyed mark was the only opening below the ligament, and
  it was redrawn with six like dots; q596 said the episodes followed feedings
  rich in carbohydrate and keyed a low-carbohydrate diet; and q599 called the
  rash rose-pink and keyed roseola, with an opening that put the rash on a
  different day from its chart. The readers' other findings were applied in
  18 more, among them a plan to start digoxin in q565 that is not current
  practice, a closing question in q568 that called the anemia a hormone
  deficiency, a table row in q592 made of each column's commoner entry, and
  four of the other drawings: the atrial v wave of q581 peaked before the
  lettered point, the QT interval of q578 was too long and its slurred
  upstroke indistinct, the two lines of q584 began at the same ventilation,
  and a mark sat on the bull's-eye of the target in q600 that is meant to
  miss it. The 21 changed were read again, 21 of 21, with no fix asked, and
  the four changed after that a third time, 4 of 4, with no change asked.
  Between those two readings q584 and q597 stopped offering a list of drug
  names and now offer mechanisms, as section 12 says drug items do; readers
  raised it in both rounds, and I had declined it for q597 the first time.
  The second reader of q587 could not tell its unlabeled structures apart,
  so the nerve, artery and vein are now named. Five keyed letters moved with
  reworded options: q565, q582, q584, q595 and q597. Before the reading I
  replaced two allocations of mine that repeated items already in the bank
  (q569 mirrored q123 and q601 mirrored q481), made the patient of q591 a
  boy with early virilization, because 11β-hydroxylase deficiency does not
  first show as clitoral enlargement at 3 years, and took a route of
  administration out of q584 that did not fit every option. Declined: a
  hostile reply in place of a distractor in q603, because the reply
  suggested also asked for information and risked a second defensible
  answer; a longer key for q589; two-step questions in place of the
  diagnosis asked by q566, q573, q576 and q599, which would move diagnosis
  items into Medical Knowledge; and optional polish in eight others),
  q525 to q564 as written, the eight drawings
  included (40 of 40 keys agreed, read by five readers of eight each; q556
  was rated as needing a fix because its stem named phenylketonuria and its
  key was phenylalanine, so the mother's disorder is now described and not
  named; minor findings were applied in 18 more, among them a table row in
  q543 that every column converged on, an option set in q553 that age alone
  answered, a closing question in q547 that named the virus by itself, a drug
  in q539's history that pointed to the node without the strip, and a kidney
  added to the bilirubin diagram of q549. The 19 changed were read again, 19
  of 19; the seven changed after that a third time, 7 of 7; and the two
  changed again a fourth time, 2 of 2, with no change asked. Four keyed
  letters moved: q545 and q555 from D to C, q553 from D to E and q548 from A
  to B. Before the reading I replaced a distractor in q531 that was partly
  true of the keyed protein and a row in q548 that real cases also show.
  Declined: naming one anaerobe as q545's key, a histology question for q553,
  which would move a diagnosis item into Medical Knowledge, and taking the
  drug's name out of q555; q527's key is still the one plasma protein among
  antigens on cells, which the topic forces), q485 to q524 as written, the five drawings included
  (40 of 40 keys agreed, read by five readers of eight each; minor findings
  were applied in 19 items, among them a length-tension curve redrawn with
  the two slopes of its rising limb, a stem sentence of mine on q520 that
  gave the answer away, and three biopsy, laboratory and history details
  that only repeated a diagnosis. The 19 changed were read again, 19 of 19;
  q504 was rated as needing a fix by two readers independently, because its
  biopsy description spelled out the name of its key, and it now asks for
  the cause, keyed to adaptive hyperfiltration. The four changed again were
  read a third time, 4 of 4, and the three changed after that a fourth time,
  3 of 3; q496 was re-keyed from A to B along the way, so that the shortest
  sarcomere is the near-miss and not the answer. Five keyed letters moved
  with reworded options. Before the reading, q503 was keyed to inulin, not
  chloride: on a lettered figure the key is the letter, and the test that
  no two items in a system share a key counts letters too. Declined: a fifth
  option for q506 and q508, which keep the bank's four-option items at 5%;
  plotting q520 against clock time; and moving point C of q496 further from
  the edge of the plateau), q445 to q484 as written, the two drawings included
  (40 of 40 keys agreed; three items were rated as needing a fix, all for a
  cue: q454 named the tuberculosis test ordered before the drug, q456 paired
  contraception counselling with the only option about a fetus and now asks
  which fetal defect follows, and q458 advised aspirin before each dose, which
  pointed to the prostaglandin; minor findings were applied in 13 more, and
  three keyed letters moved with them (q459 and q471, tables put in one
  order, and q473, a replaced option). The 16 items changed were read again,
  16 of 16. One second reader then judged the electroencephalogram of q453
  faster than three complexes a second, against a first reader who measured
  3.0; it was redrawn with a cleaner spike and wave and read a third time with
  q464 and q477, which had changed again, 3 of 3, measured at 3.0 a second.
  One first reader stopped partway, and its ten items were read again in two
  halves. Declined: a fifth option for q448 and q475, which have four on
  purpose; a drug question in place of q451's diagnosis; and two cues judged
  weak, in q453, whose history already points to what the tracing shows, and
  q477, where two options share the words "fatty acids"), q401 to q444 as written, pictures included (44 of 44
  keys agreed; four items were rated as needing a fix, three of them because
  the picture did not match the stem, and 13 as minor; the findings were
  applied and three pictures were reprocessed; the 24 items changed were read
  again, 24 of 24, the nine changed a second time were read a third time, 9
  of 9, and the five changed a third time were read a fourth time, 5 of 5.
  One item, q438, was rebuilt after the second reading to ask about the mass
  in its photograph instead of about iron studies the photograph did nothing
  for. Two notes from the last reading were left: the liver photograph in
  q422 confirms the vignette and is not needed to answer, and q439 can be
  answered by eliminating the options its stem rules out), q361 to q400 as
  written, figures included (40 of 40
  keys agreed and no item was rated as needing a fix; the readers' suggestions were applied, mostly wording, distractors swapped to spread the keyed letters, and three figures relabelled, and the 17 items changed were read again, 17 of 17; three one-sentence edits made after that second reading, to q366, q375 and q388, were not re-read), q321 to q360 as written, figures included (40 of 40
  keys agreed; the readers' findings were applied, the 18 items changed were read again, 18 of 18, and the six changed a second time were read a third time, 6 of 6; what the readers flagged most was a figure the stem made redundant, and q346 was rewritten for it), q281 to q320 as written, figures included (40 of 40
  keys agreed; the readers' findings were applied and the 14 items changed were read again, 14 of 14), q231 to q280 as written (50 of 50 keys agreed), and
  q01 to q230 after the restyle of 2026-11-11 (227 of 227; the three graph
  items q68, q88 and q111 were not re-read). The readers' findings were
  applied, including three items where the reader found a second defensible
  answer or an inconsistency (q70, q104, q149) and one inherited error
  (q158). Those readers were automated, not physicians. Logan is a
  physician and reads the questions himself. That reading is his own and is
  not a step of this process: by his decision of 2026-11-14, neither merging
  a batch nor loading it into the live database waits for it. What he has
  read is not recorded here.
- **The public sample block has five questions of its own**
  (`data/sample-items.js`, served at `/sample` with no account). They are not
  in the bank and are not counted above; `test/unit/sample.test.mjs` fails if
  one shares an id, a stem or an opening with a bank item. One question each
  on immunology, renal pharmacology, biostatistics, communication and
  biochemistry, with five different keyed letters. They had the bank's blind
  read, five times: all five as written (5 of 5 keys agreed), the three
  changed (3 of 3), all five again by a new reader (5 of 5), the three changed
  after that (3 of 3), and the one changed after that (1 of 1). Every reader
  landed on every key, and the last three readings, which were asked for it
  question by question, found no second defensible answer. What the readers
  did find was two cues, one now closed and one recorded: the table of changes could be
  narrowed by taking the commoner word in a column (its six rows now read
  three Decreased and three Increased in every column, and the unit test holds
  that), and in the communication question the key is the only open,
  non-judgmental response. The last reader called that a property of the
  question type on the real exam and not a defect of this one; it stands. As
  with the bank, the readers were automated, not physicians.

## 11. Outside content guides

Topic coverage for new items is planned against a standard Step 1 review
text held outside this repository. It is used as an outline and for
fact-checking only. Every vignette, option set and figure in the bank is
original; none of that text's wording, mnemonics, tables or images is copied
here, and it is not to be added to the repository.

## 12. The official sample booklet, measured

Section 7 lists what the USMLE does not publish as a number. The form of a
question can still be measured from the one set of real items the USMLE gives
away: the "Sample Test Questions, Step 1" booklet on usmle.org (119 items in
the edition updated April 2026, measured 2026-11-11). The booklet is
copyrighted. It is held outside this repository, none of its items is
reproduced or paraphrased here, and it is used only to count how questions
are built. The figures below are our counts from one booklet, not published
statistics; a sample booklet need not match a live form.

**The vignette**

- Opens "A/An N-year-old man / woman / boy / girl" (boy and girl through 17).
  The patient "comes to" or "is brought to" the office, the emergency
  department, the physician or the clinic. The clinician is always "the
  physician".
- The reason is almost always "because of a(n) N-day / week / month history
  of" followed by the symptom in the patient's own words (shortness of
  breath, not dyspnea). "N minutes / hours after" opens the acute ones;
  "for a follow-up / well-child / routine examination" opens about one in
  eight.
- Fixed order: age, sex, setting, concern; the history of the illness; past
  history; medications; family; social; appearance; height, weight and BMI;
  vital signs; oxygen saturation; physical examination; laboratory studies;
  imaging or biopsy; the question.
- Never used: "presents", "complains of", "denies", EKG, BUN, WBC, possessive
  eponyms, brand names, pack-years. Used instead: ECG, x-ray, CT scan,
  ultrasonography, operation, leukocyte, erythrocyte, T lymphocyte,
  "concentration" (never "level"), generic drug names, numbers under ten
  spelled out, "has smoked one pack of cigarettes daily for N years".
- Vital signs are given in full in about a quarter of items, in part in about
  one in seven, as "within normal limits" in about one in six, and not at all
  in about four in ten. When given they follow one template: temperature in
  °C with °F in parentheses, pulse per minute, respirations per minute, blood
  pressure in mm Hg, in that order; oxygen saturation is a separate sentence.
- Laboratory values are tabulated in about one item in eight, under "Results
  of laboratory studies are shown:" or "Laboratory studies show:", with no
  reference ranges unless the analyte is unusual. Otherwise they sit in the
  sentence ("Serum studies show a urea nitrogen concentration of ...").
- Length: median 96 words, middle half 77 to 127, range 41 to 233.
- About one item in six depends on a picture. About one in sixteen has no
  patient at all (a study, an experiment, a mechanism).

**The closing question**

- One positively worded sentence; "most likely" appears in about three in
  four.
- About half of items never name the diagnosis and ask something that depends
  on it: the cause or mechanism (about three in ten), the finding a further
  study would show (about one in six), the structure or pathway involved
  (about one in ten), how the right drug works (about one in twelve).
- "Which of the following is the most likely diagnosis?" verbatim is only
  about one in twenty. Drugs are asked by mechanism, class or target, not as a
  list of drug names.

**The options**

- Five options in about three of four items; four in one of ten; six in one
  of nine; more is rare.
- Alphabetical, or ascending when numeric. Short parallel noun phrases with no
  full stop: median three words, and nearly half are one or two words.
- The key is the longest or tied-longest option in about one item in six,
  near chance for five options.
- Option tables (about 3%) have title-case column headings and the words
  "Increased" and "Decreased" in the cells, not arrows.

**Communication and biostatistics**

- Communication items are short, quote the patient, and offer five complete
  first-person replies in quotation marks; the keyed reply is open-ended and
  acknowledges the patient before it informs or advises.
- Biostatistics items describe a study in prose, with its numbers, and ask
  for an estimate, a count or the name of a concept. Options are concept
  terms, ascending integers or unevaluated expressions.

**Where the bank stands against this (2026-11-14).** Items q231 to q444 were
written to these conventions. Items q01 to q230, written before the booklet
was measured, were rewritten to them on 2026-11-11: vignettes re-ordered and
lengthened, options cut to short noun phrases, arrows replaced by words, the
verbatim diagnosis question reworded in all but a few, confirmatory findings
removed where the item stood without them, and vital signs added to 62 items.
The medicine and the keyed answers were not changed except where a reader
found a fault.

| Measure | Official booklet | This bank (684) |
|---|---|---|
| Vignette length, words (quartiles) | 77 / 96 / 127 | 90 / 106 / 119 |
| Option length, words (median) | 3 | 3 |
| Five options | 76% | 79% |
| "Which of the following is the most likely diagnosis?" verbatim | 5% | 4% |
| Opens the reason for the visit with "N-day history of" | 40% | 51% |
| Full vital signs / partial / "within normal limits" / none | 27 / 15 / 16 / 42% | 27 / 17 / 11 / 45% |
| Laboratory values tabulated | 12% | 13% |
| Depends on a picture | 18% | 17% (75 drawings and 38 photographs, radiographs, scans and micrographs; four more items carry an inline graph) |

The bank's column was recounted at 684 items on 2026-11-14 by a short script
over `data/questions.js` that counts vignette words without the laboratory
lines. Run on the 444-item bank it gave 86 / 101 / 116 where the earlier hand
count gave 89 / 104 / 116, so the two methods agree to a few words. It is not
part of `tools/audit-bank.mjs`; recount after any large edit.
