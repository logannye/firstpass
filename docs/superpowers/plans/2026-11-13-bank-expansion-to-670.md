# Growing the question bank by half: 444 to 670

Written 2026-11-13 from `docs/BANK-AUDIT.md`, `docs/STEP1-BLUEPRINT.md` and
`reference/step1-specifications.json` as they stand on `main`. It plans what
the next 226 questions are. It does not write them.

## The size: 670, not 666

Half again of 444 is 666, and 666 cannot be used. Every Communication
question sits in the Social Sciences system, so a size works only where the
system table and the competency table give those two rows the same count
(blueprint, section 10). 666 gives 49 and 50. The nearest sizes that work are
661, 670, 671 and 672. This plan uses **670: 226 new questions, 50.9% more**.

At 670 an exam day still draws 280 with none repeated, and two days in a row
can share as few as none: every system holds at least twice its quota for a
day.

## What 670 needs, row by row

The two published tables that are gated fix these counts exactly.

| System | Now | At 670 | New |
|---|---:|---:|---:|
| Human Development | 9 | 13 | 4 |
| Blood & Lymphoreticular/Immune | 48 | 73 | 25 |
| Behavioral Health & Nervous/Special Senses | 52 | 79 | 27 |
| Musculoskeletal, Skin & Subcutaneous Tissue | 44 | 66 | 22 |
| Cardiovascular | 39 | 59 | 20 |
| Respiratory & Renal/Urinary | 57 | 86 | 29 |
| Gastrointestinal | 35 | 53 | 18 |
| Reproductive & Endocrine | 61 | 92 | 31 |
| Multisystem Processes & Disorders | 44 | 66 | 22 |
| Biostatistics & Epidemiology/Population Health | 22 | 33 | 11 |
| Social Sciences: Communication | 33 | 50 | 17 |

| Competency | Now | At 670 | New |
|---|---:|---:|---:|
| Medical Knowledge: Applying Foundational Science | 289 | 436 | 147 |
| Patient Care: Diagnosis | 100 | 151 | 51 |
| Communication and Interpersonal Skills | 33 | 50 | 17 |
| Practice-based Learning & Improvement | 22 | 33 | 11 |

The 51 diagnosis questions are spread over the nine clinical systems in
proportion to their size, as the 100 are now.

## Disciplines: where this batch has to lean

A question counts toward every discipline it carries, so these are tags, not
questions. The floor and ceiling are what the published range allows at 670.
Six rows are below their floor at the new size, so the batch is not free to
follow the old proportions.

| Discipline | Now | Allowed at 670 | Plan to add | Lands at |
|---|---:|---|---:|---|
| Pathology | 214 | 302 to 368 | 105 | 319 (47.6%) |
| Physiology | 135 | 201 to 268 | 78 | 213 (31.8%) |
| Nutrition | 67 | 101 to 134 | 42 | 109 (16.3%) |
| Gross Anatomy & Embryology | 47 | 67 to 134 | 30 | 77 (11.5%) |
| Microbiology | 58 | 67 to 134 | 26 | 84 (12.5%) |
| Pharmacology | 65 | 67 to 134 | 32 | 97 (14.5%) |
| Behavioral Sciences | 46 | 67 to 100 | 30 | 76 (11.3%) |
| Biochemistry | 40 | 34 to 100 | 22 | 62 (9.3%) |
| Histology & Cell Biology | 30 | 34 to 100 | 18 | 48 (7.2%) |
| Immunology | 40 | 34 to 100 | 20 | 60 (9.0%) |
| Genetics | 39 | 34 to 67 | 14 | 53 (7.9%) |

That is about 417 tags on 226 questions, 1.85 a question against 1.76 today.
Three rows need the most care:

- **Nutrition** needs 34 more just to stay legal and gets 42. It is the row
  most easily starved, because few questions are about nutrition alone. Plan
  it into other systems: vitamins and trace elements, malabsorption, feeding
  in infancy and pregnancy, refeeding, obesity and its drugs, alcohol.
- **Physiology** needs 66 and gets 78. Favour questions answered from a
  curve, a table of directional changes or a calculation.
- **Behavioral sciences** needs 21 and gets 30: the 17 communication
  questions carry most of it, and psychiatry carries the rest.

Genetics has the least room above (28) and gets 14.

## Kinds of question

Nothing is published for most of this, so the aim is to keep what the
official sample booklet shows (blueprint, section 12) and to fill what the
audit shows is thin.

| Kind | Now | Add | Why |
|---|---|---:|---|
| Shows a figure | 75 (16.9%) | 38 | Holds the booklet's one in six |
| of which drawn (tracings, graphs, pedigrees, lettered anatomy) | 40 | 20 | We draw these; no licence to clear |
| of which pictures (micrographs, gross, clinical, imaging) | 35 | 18 | Other people's work; each needs a cleared licence |
| Options as a table of changes | 17 (3.8%) | 14 | Carries physiology; the format the USMLE's own page shows |
| Laboratory panel set out in lines | 52 (11.7%) | 28 | Holds the share |
| Numeric answer or calculation | 15 | 10 | Biostatistics, pharmacokinetics, renal and respiratory physiology |
| No patient (experiment, study, concept) | 38 (8.6%) | 22 | Holds the share; most biostatistics and some cell biology |
| Closing question on a drug's mechanism or adverse effect | 17 (3.8%) | 24 | Thin today, and pharmacology sits at its floor |
| Closing question on the next step | 6 (1.4%) | 6 | Step 1 asks few; keep it few |

Option counts keep today's mix: about 5% with four, 78% with five, 15% with
six, 2% with seven. Keyed letters stay spread. The key is neither the longest
nor the shortest option more often than chance.

Patients: keep men and women near even. Raise adults aged 65 and over (14%
today) and inpatients (8%), which are low against how often the sample
booklet uses them. Keep infants, children and adolescents near 20% together.

## Variety: what each system gets

**Corrected 2026-11-13, after the ledger was built.** The first draft of this
section listed topics a word search of the stems could not find. Most of them
were in the bank all along: a good stem does not name its diagnosis, so the
search missed Huntington disease, serotonin syndrome, minimal change disease,
Cushing disease, preeclampsia, McArdle disease, phenylketonuria, secondary
syphilis, the number needed to treat, child abuse, the impaired colleague and
others. That list is withdrawn.

`docs/bank-topic-ledger.json` now has one line for each of the 444: the
condition behind it, the fact its key tests and what it asks. Gaps are read
from the ledger and nothing else. What the ledger shows is not there at all:

- **Blood & Immune:** severe combined immunodeficiency, the transplant
  rejections, immune thrombocytopenia, the porphyrias, inherited
  thrombophilia, polycythemia vera, follicular lymphoma, hemolytic disease
  of the newborn, the drugs that suppress rejection.
- **Behavioral & Nervous:** Alzheimer disease, middle cerebral artery
  stroke, glaucoma, absence seizures and the anticonvulsants, alcohol and
  opioid withdrawal, the facial nerve, brain tumors other than meningioma,
  prion disease, the neurocutaneous syndromes, obsessive-compulsive and
  post-traumatic stress disorders, attention deficit, lithium.
- **Musculoskeletal & Skin:** rheumatoid arthritis and its drugs,
  osteoarthritis, dermatomyositis, scleroderma, Marfan and Ehlers-Danlos
  syndromes, Ewing sarcoma, acne and isotretinoin, squamous cell carcinoma
  of the skin, atopic and contact dermatitis, neuromuscular blockers.
- **Cardiovascular:** the mechanical complications of infarction, the
  shunts and transposition, dilated and restrictive cardiomyopathy,
  myocarditis, the lipid drugs by mechanism, calcium channel blockers,
  shock by hemodynamic table, deep venous thrombosis, renovascular
  hypertension, conduction blocks and pre-excitation.
- **Respiratory & Renal:** membranous and focal segmental disease, the
  renal tubular acidoses, the inherited tubular disorders, potassium, uric
  acid and cystine stones, bladder and Wilms tumors, asthma's other drugs,
  the pneumoconioses other than asbestosis, pulmonary hypertension, sleep
  apnea, ventilation and perfusion, croup and bronchiolitis, lung
  adenocarcinoma, pleural effusion.
- **Gastrointestinal:** Wilson disease, Meckel diverticulum and the other
  defects of the embryonic gut, the hereditary hyperbilirubinemias beyond
  Gilbert, hepatitis A, C and E, hepatocellular carcinoma, acute
  pancreatitis, gastrinoma, gastric and esophageal cancer, familial
  polyposis, bacterial enteritis, the acid-suppressing and antiemetic drugs.
- **Reproductive & Endocrine:** the newer diabetes drugs, Klinefelter
  syndrome, tamoxifen, hypoparathyroidism, germ cell tumors other than
  seminoma, postpartum pituitary necrosis, placental disorders, gestational
  diabetes, ovarian epithelial and stromal tumors, benign prostatic
  hyperplasia, thyroid hormone synthesis and the antithyroid drugs,
  multiple endocrine neoplasia type 1, insulinoma.
- **Multisystem:** the lysosomal storage diseases, glycogen storage other
  than McArdle, fatty acid oxidation, maple syrup urine disease, imprinting
  and the other trisomies, antimicrobial resistance and most antibiotic
  classes by mechanism, antiviral drugs, the autonomic drugs, most
  antidotes, the childhood exanthems, most helminths, laboratory
  techniques beyond the two blots, the cell cycle and oncogenes.
- **Biostatistics:** likelihood ratios, the shape of a distribution,
  choosing a test, confidence intervals, specificity and negative
  predictive value, length-time bias, selection and observer bias, study
  designs other than cohort and case-control, incidence by person-years.
- **Communication:** leaving against advice, gifts, asking about suicide
  in an adult, conflicts of interest, research consent, organ donation and
  brain death, advance directives, handoffs and checklists, a colleague's
  error, cost and access.
- **Human Development:** milestones at other ages, puberty in girls,
  infant reflexes, the elderly patient's handling of drugs.

Themes by system, with the new count:

- **Human Development (4):** developmental milestones, puberty and its
  staging, normal aging, the newborn's change of circulation.
- **Blood & Immune (25):** primary immunodeficiencies; the four
  hypersensitivity types; transplant rejection and its drugs; hemophilia,
  von Willebrand disease and heparin's complications; hemolytic anemias and
  porphyria; leukemias and lymphomas by smear and translocation; transfusion
  reactions; anticoagulants and antiplatelet drugs.
- **Behavioral & Nervous (27):** movement disorders; demyelination; the
  dementias; stroke and brainstem localisation with lettered sections;
  cranial nerves and the eye, glaucoma drugs included; adverse effects of
  psychiatric drugs; withdrawal states; sleep; anesthetics and
  anticonvulsants; defence mechanisms and personality disorders.
- **Musculoskeletal & Skin (22):** muscular dystrophies; bone tumors by age
  and x-ray; metabolic bone disease; crystal and inflammatory arthritis;
  connective tissue disorders; blistering diseases and psoriasis by layer;
  skin cancers; nerve injuries of arm and leg; drugs at the neuromuscular
  junction.
- **Cardiovascular (20):** endocarditis; congenital defects and their
  embryology; murmurs and manoeuvres; cardiomyopathies; antiarrhythmics by
  action potential; antihypertensives and lipid drugs; shock by hemodynamic
  table; vasculitis.
- **Respiratory & Renal (29):** nephrotic and nephritic disease by biopsy;
  renal tubular acidosis and acid-base; diuretics by site; sodium, potassium
  and water; stones; cystic kidney disease; asthma and its drugs;
  restrictive disease and sarcoidosis; ventilation and perfusion, altitude,
  sleep apnea; lung tumors and what they secrete; pneumonia by host.
- **Gastrointestinal (18):** the surgical abdomen of infancy and its
  embryology; malabsorption; inflammatory bowel disease; iron and copper
  overload; bilirubin; gut hormones; hepatitis serology; the pancreas; acid
  suppression and antiemetics.
- **Reproductive & Endocrine (31):** cortisol excess and adrenal steroid
  synthesis; multiple endocrine neoplasia; growth hormone; diabetes, its
  emergencies and its drugs; thyroid and calcium; disorders of pregnancy and
  the placenta; teratogens; breast, ovarian and testicular tumors; disorders
  of sex development; contraceptive and fertility drugs.
- **Multisystem (22):** inborn errors of metabolism; chromosomal and repeat
  disorders; systemic infections (syphilis, Lyme disease, malaria,
  helminths); antimicrobial resistance; poisoning and antidotes; vitamins;
  the principles of neoplasia; pharmacokinetics; sepsis.
- **Biostatistics (11):** number needed to treat and to harm; kinds of bias;
  study design; choosing a test; power and error; lead-time and length-time
  bias; likelihood ratios; predictive value as prevalence changes; survival
  curves.
- **Communication (17):** abuse and neglect, and what must be reported; the
  impaired colleague; disclosing an error and patient safety; working
  through an interpreter; goals of care at the end of life; minors and
  consent; the limits of confidentiality; capacity; motivational
  interviewing; teach-back and health literacy; breaking bad news.

## How it gets written

Six batches, each landing on a size that works, so `main` is never left at a
size the tests reject: **484, 524, 564, 604, 634, 670** (40, 40, 40, 40, 30,
36 questions).

1. **A topic ledger first.** Done: `docs/bank-topic-ledger.json`, one line
   for each question, kept out of anything the site serves. Every batch
   adds its own lines to it.
2. **An allocation sheet for each batch**, before a stem is written: for
   every question its system, competency, disciplines, kind, patient and the
   concept from the ledger. The sheet is checked against all the tables
   above at the size the batch lands on.
3. **Writing**, to the form measured from the official sample booklet
   (blueprint, section 12). Form only: no item or wording from the booklet
   or from First Aid, which stays an outline to check facts against.
4. **Figures.** Drawings from `tools/gen-figures.mjs`. Pictures only under
   public domain, CC0 or CC BY, each recorded in `docs/image-sources.json`
   and looked at at the exhibit's size before its stem is written.
5. **Gates.** `tools/audit-bank.mjs`, the overlap gate, the record of right
   answers (`tools/right-answers.mjs`) and the unit tier.
6. **A blind second reader for every question:** answers without the key,
   then criticises. Findings are applied, and every changed question is read
   again until a reading changes nothing.
7. **One pull request a batch**, merged on Logan's word. Loading a batch
   into the live database is a second step that also needs his word.

## What this plan does not settle

- The readers are automated. No physician has reviewed the bank, and this
  plan does not add one.
- The discipline tags are our own reading of each question.
- Nothing here is said on a public page, and no public page states the size
  of the bank.
- Where a block is dealt the bank is still read in one request. That has to
  be paged before 1,000 live questions; 670 does not reach it.
