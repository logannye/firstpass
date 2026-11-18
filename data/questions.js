// An 804-item BANK whose content mix matches the published USMLE Step 1 test
// specifications. js/blockplan.js draws each block from it.
//
// ---------------------------------------------------------------------------
// Provenance
// ---------------------------------------------------------------------------
// The percentage ranges live in reference/step1-specifications.json, recorded
// from usmle.org on 2026-08-18 with the source URLs. The per-system and
// per-competency counts below are NOT hand-chosen: they are the largest-
// remainder (Hamilton) apportionment of 804 seats over each table's range
// midpoints, and test/unit/questions.test.mjs recomputes that apportionment
// from the JSON and checks this file against it. Every resulting cell lands
// inside its published range:
//
//   System                                                    n       %  range
//   Human Development                                        16   1.99%  1-3
//   Blood & Lymphoreticular/Immune Systems                   87  10.82%  9-13
//   Behavioral Health & Nervous Systems/Special Senses       95  11.82%  10-14
//   Musculoskeletal, Skin & Subcutaneous Tissue              79   9.83%  8-12
//   Cardiovascular System                                    71   8.83%  7-11
//   Respiratory & Renal/Urinary Systems                      103  12.81%  11-15
//   Gastrointestinal System                                  63   7.84%  6-10
//   Reproductive & Endocrine Systems                         111  13.81%  12-16
//   Multisystem Processes & Disorders                        79   9.83%  8-12
//   Biostatistics & Epidemiology/Population Health           40   4.98%  4-6
//   Social Sciences: Communication and Interpersonal Skills  60   7.46%  6-9
//
//   Competency                                                  n       %  range
//   Medical Knowledge: Applying Foundational Science Concepts 523  65.05%  60-70
//   Patient Care: Diagnosis                                   181  22.51%  20-25
//   Communication and Interpersonal Skills                     60   7.46%  6-9
//   Practice-based Learning & Improvement                      40   4.98%  4-6
//
// The specifications' third table (Discipline) is not a partition: the USMLE
// states items are integrative and many are classified to more than one
// discipline, so the ranges sum past 100% and there is no apportionment to
// recompute. Each item instead carries `disciplines`, this project's own
// reading of which published rows it belongs to (none, for biostatistics), and
// test/unit/questions.test.mjs holds each row's share of the bank inside its
// published range, apart from the gaps it names. docs/BANK-AUDIT.md prints the
// table.
//
// ---------------------------------------------------------------------------
// Two things this mix does NOT claim
// ---------------------------------------------------------------------------
// The published percentages describe a whole FORM (up to 280 items), not one
// block. A single block is a sample, and some cells cannot even be
// represented in one: at 20 items, Human Development's 1-3% range admits
// neither 0 items (0%) nor 1 item (5%). So "matches the specifications" is
// true of this 40-item set as a set, and is not a property either half of it
// inherits.
//
// Since 2026-05-14 a real Step 1 block is 30 minutes and at most 20 items
// (reference/step1-specifications.json `_form`, and the capture this replica
// is built against reads "Item: 1 of 20" / "Block Time Remaining: 29:38").
// 40 items in one 60-minute block is the PRE-2026 format. This file is the
// item bank; how it is divided into blocks is js/state.js's business, and the
// replica still has only the one block.
//
// ---------------------------------------------------------------------------
// The items themselves
// ---------------------------------------------------------------------------
// Original, written for this project. No NBME item, distractor or stem is
// reproduced here — see NOTICE. They follow the published Step 1 item format
// (single best answer, one clinical vignette, four or more options in
// alphabetical or logical order) because that format is described publicly, not because any
// real item was copied.
//
// Shape: { id, system, competency, disciplines: [...], stem,
//          stemBlocks?, optionHeaders?, options: [{label, text, cells?}],
//          answer, media? }.
// `system`, `competency` and `disciplines` are keys of
// reference/step1-specifications.json. Options number four or more (the
// published minimum) and are in alphabetical or numeric order, except on
// arrow-table items: those name their columns in `optionHeaders`, give every
// option one `cells` entry per column, and keep a logical order. `stemBlocks`
// is the structured form of a stem that carries a figure; `stem` is always
// present as its plain-text equivalent.

window.STEP1_QUESTIONS = [
  {
    id: "q01",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 74-year-old man comes to the office because of two episodes of light-headedness while climbing stairs during the past month. He has a 1-year history of decreasing exercise tolerance. He has not had chest pain or fainting. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 72/min, respirations are 16/min, and blood pressure is 118/78 mm Hg. Cardiac examination shows a grade 3/6, crescendo-decrescendo systolic murmur that is heard best at the right second intercostal space and radiates to both carotid arteries. The carotid upstrokes are delayed and decreased in amplitude. A single second heart sound is heard. The lungs are clear to auscultation. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Aortic regurgitation" },
      { label: "B", text: "Aortic stenosis" },
      { label: "C", text: "Hypertrophic cardiomyopathy" },
      { label: "D", text: "Mitral regurgitation" },
      { label: "E", text: "Mitral stenosis" },
      { label: "F", text: "Pulmonic stenosis" },
      { label: "G", text: "Ventricular septal defect" }
    ],
    answer: "B"
  },
  {
    id: "q02",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology"],
    stem: "A 58-year-old man comes to the office because of an 8-month history of progressive shortness of breath with exertion and a dry cough. He worked for 22 years installing pipe insulation at a shipyard and retired 15 years ago. He has smoked one pack of cigarettes daily for 30 years. Vital signs are within normal limits. Pulse oximetry on room air shows an oxygen saturation of 93%. Physical examination shows clubbing of the fingers and fine, late inspiratory crackles at both lung bases. High-resolution CT scan of the chest shows bilateral calcified pleural plaques and subpleural reticular opacities that are most prominent in the lower lobes. Which of the following is the most likely underlying pathologic process in this patient's lungs?",
    options: [
      { label: "A", text: "Diffuse interstitial fibrosis" },
      { label: "B", text: "Immune complex deposition in alveolar walls" },
      { label: "C", text: "Malignant proliferation of mesothelial cells" },
      { label: "D", text: "Neutrophilic inflammation of small airways" },
      { label: "E", text: "Noncaseating granuloma formation" }
    ],
    answer: "A"
  },
  {
    id: "q03",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 54-year-old woman is brought to the emergency department by her 12-year-old son because of a 6-hour history of abdominal pain. She speaks only Haitian Creole. Her son, who speaks English and Haitian Creole, says, \"I can translate for my mom.\" The hospital has a telephone interpreter service that is available at all hours. Which of the following is the most appropriate action by the physician to communicate with this patient?",
    options: [
      { label: "A", text: "Ask the son to interpret" },
      { label: "B", text: "Ask whether a staff member speaks Haitian Creole" },
      { label: "C", text: "Use the professional interpreter service" },
      { label: "D", text: "Wait for an English-speaking adult relative" }
    ],
    answer: "C"
  },
  {
    id: "q04",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "biochemistry"],
    stem: "A 52-year-old woman comes to the office for a follow-up examination 3 months after she began metformin therapy for newly diagnosed type 2 diabetes mellitus. She has had no nausea, diarrhea, or episodes of hypoglycemia. She has no other history of serious illness and takes no other medications. Her weight is unchanged since her last visit; BMI is 31 kg/m². Vital signs are within normal limits. Physical examination shows no abnormalities. Her hemoglobin A1c has decreased from 8.4% to 7.1% during this period. Which of the following best describes the primary mechanism of action of this drug?",
    options: [
      { label: "A", text: "Decreased hepatic gluconeogenesis" },
      { label: "B", text: "Decreased pancreatic glucagon secretion" },
      { label: "C", text: "Increased pancreatic insulin secretion" },
      { label: "D", text: "Increased renal glucose excretion" },
      { label: "E", text: "Inhibition of intestinal α-glucosidase" }
    ],
    answer: "A"
  },
  {
    id: "q05",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 34-year-old woman comes to the office because of a 4-month history of fatigue. She has had heavy menstrual periods since menarche at the age of 12 years. She has not had black or bloody stools. She has no history of serious illness and takes no medications. Physical examination shows pale conjunctivae and brittle nails. The remainder of the examination shows no abnormalities. Laboratory studies show:\n\nHemoglobin: 9.2 g/dL\nMean corpuscular volume: 71 μm³\nRed cell distribution width: 18% (N=11.5–14.5)\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Anemia of chronic disease" },
      { label: "B", text: "Hemoglobin H disease" },
      { label: "C", text: "Iron deficiency anemia" },
      { label: "D", text: "Lead poisoning" },
      { label: "E", text: "Sideroblastic anemia" },
      { label: "F", text: "β-Thalassemia trait" }
    ],
    answer: "C"
  },
  {
    id: "q06",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology"],
    stem: "A 71-year-old man comes to the office because of a 3-year history of a tremor of his right hand at rest, slowed movements, and a shuffling gait. He has no history of serious illness and takes no medications. Neurologic examination shows decreased facial expression and cogwheel rigidity of the right upper extremity. Treatment with carbidopa-levodopa is begun, and his symptoms improve. He dies of pneumonia 6 years later. At autopsy, examination of the brain shows loss of pigmentation in the substantia nigra. Microscopic examination of the remaining neurons shows round, eosinophilic, intracytoplasmic inclusions. These inclusions are most likely composed primarily of which of the following proteins?",
    options: [
      { label: "A", text: "β-Amyloid" },
      { label: "B", text: "Huntingtin" },
      { label: "C", text: "Prion protein" },
      { label: "D", text: "α-Synuclein" },
      { label: "E", text: "Tau" }
    ],
    answer: "D"
  },
  {
    id: "q07",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 24-year-old woman comes to the student health clinic for hepatitis B screening before she begins nursing school. She feels well. She has no history of serious illness, including liver disease, and takes no medications. She does not use illicit drugs. She does not have her immunization records. Vital signs are within normal limits. Physical examination shows no abnormalities. Results of serologic studies are shown:\n\nHepatitis B surface antigen (HBsAg): negative\nAntibody to hepatitis B surface antigen (anti-HBs): positive\nAntibody to hepatitis B core antigen (anti-HBc), total: negative\n\nWhich of the following best explains these findings?",
    options: [
      { label: "A", text: "Acute hepatitis B" },
      { label: "B", text: "Chronic hepatitis B" },
      { label: "C", text: "Immunity from resolved infection" },
      { label: "D", text: "Immunity from vaccination" },
      { label: "E", text: "Window period of acute infection" }
    ],
    answer: "D"
  },
  {
    id: "q08",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 56-year-old man comes to the emergency department 8 hours after he was awakened from sleep by severe pain and swelling of his right great toe. He has hypertension treated with hydrochlorothiazide. He drinks three beers daily. Temperature is 37.4°C (99.3°F), pulse is 92/min, respirations are 16/min, and blood pressure is 138/86 mm Hg. Physical examination shows warmth, erythema, and exquisite tenderness of the right first metatarsophalangeal joint. The remainder of the examination shows no abnormalities. Arthrocentesis yields cloudy fluid with a leukocyte count of 32,000/mm³; a Gram stain shows no organisms. Which of the following is the most likely cause of this patient's joint pain?",
    options: [
      { label: "A", text: "Calcium pyrophosphate deposition disease" },
      { label: "B", text: "Gout" },
      { label: "C", text: "Osteoarthritis" },
      { label: "D", text: "Reactive arthritis" },
      { label: "E", text: "Rheumatoid arthritis" },
      { label: "F", text: "Septic arthritis" }
    ],
    answer: "B"
  },
  {
    id: "q09",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology", "biochemistry"],
    stem: "A 19-year-old woman is brought to the emergency department by her roommate 36 hours after she ingested approximately 25 g of acetaminophen in a suicide attempt. She began to have nausea and vomiting 6 hours after the ingestion. She has no history of serious illness and takes no medications. She does not drink alcohol. She appears lethargic. Temperature is 37.0°C (98.6°F), pulse is 104/min, respirations are 18/min, and blood pressure is 108/68 mm Hg. Abdominal examination shows tenderness of the right upper quadrant. There is no jaundice. Laboratory studies show a serum AST activity of 4200 U/L and a prolonged prothrombin time. Which of the following best explains the hepatocellular injury in this patient?",
    options: [
      { label: "A", text: "Direct binding of drug to hepatocyte DNA" },
      { label: "B", text: "Immune complex deposition in hepatic sinusoids" },
      { label: "C", text: "Inhibition of hepatic bilirubin conjugation" },
      { label: "D", text: "Reactive metabolite accumulation after glutathione depletion" },
      { label: "E", text: "Uncoupling of mitochondrial oxidative phosphorylation" }
    ],
    answer: "D"
  },
  {
    id: "q10",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 68-year-old man is admitted to the hospital because of a 1-week history of progressive shortness of breath and swelling of both legs. He has a 5-year history of heart failure. Temperature is 36.8°C (98.2°F), pulse is 96/min, respirations are 24/min, and blood pressure is 142/86 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 92%. Physical examination shows jugular venous distention, crackles at both lung bases, and 2+ pitting edema of the lower extremities. Intravenous furosemide is administered. During the next 6 hours, his urine output increases markedly. Urine studies show increased excretion of sodium, potassium, calcium, and magnesium. The diuretic effect of this drug is most likely caused by inhibition of which of the following?",
    options: [
      { label: "A", text: "Angiotensin II receptors" },
      { label: "B", text: "Carbonic anhydrase" },
      { label: "C", text: "Epithelial sodium channels" },
      { label: "D", text: "Mineralocorticoid receptors" },
      { label: "E", text: "Na⁺–Cl⁻ cotransporter" },
      { label: "F", text: "Na⁺–K⁺–2Cl⁻ cotransporter" }
    ],
    answer: "F"
  },
  {
    id: "q11",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A study is conducted to evaluate a new serum assay for a parasitic infection using stool microscopy as the reference standard. Of 200 participants with infection confirmed by microscopy, 180 have a positive assay result. Of 800 participants without the infection, 40 have a positive assay result. Which of the following is the sensitivity of the new assay?",
    options: [
      { label: "A", text: "5%" },
      { label: "B", text: "10%" },
      { label: "C", text: "82%" },
      { label: "D", text: "90%" },
      { label: "E", text: "95%" },
      { label: "F", text: "97%" }
    ],
    answer: "D"
  },
  {
    id: "q12",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 62-year-old woman comes to the office for a follow-up examination. She has a 2-year history of stable angina pectoris and hypertension. Her medications are aspirin, metoprolol, atorvastatin, and sublingual nitroglycerin as needed. She says that she has pressure in the center of her chest when she walks up two flights of stairs and that the pressure resolves within 3 minutes after she takes nitroglycerin. She has not had chest pressure at rest. Physical examination shows no abnormalities. Which of the following best explains the relief of this patient's symptoms after she takes nitroglycerin?",
    options: [
      { label: "A", text: "Decreased coronary arteriolar resistance" },
      { label: "B", text: "Decreased ventricular preload" },
      { label: "C", text: "Increased diastolic filling time" },
      { label: "D", text: "Increased myocardial contractility" },
      { label: "E", text: "Increased systemic arteriolar resistance" }
    ],
    answer: "B"
  },
  {
    id: "q13",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 42-year-old woman comes to the office 8 weeks after the death of her husband. Since his death, she has had a depressed mood and loss of interest in nearly all activities on most days. She has difficulty falling asleep and concentrating at work, and she has had a 6-kg (13-lb) weight loss. She says, \"I feel worthless. Sometimes I think my children would be better off without me.\" She has no history of psychiatric illness and takes no medications. She does not drink alcohol. Vital signs are within normal limits. Physical examination shows no abnormalities. Results of laboratory studies, including thyroid function tests, are within the reference ranges. Which of the following is the most likely explanation for this patient's symptoms?",
    options: [
      { label: "A", text: "Adjustment disorder" },
      { label: "B", text: "Major depressive disorder" },
      { label: "C", text: "Normal grief" },
      { label: "D", text: "Persistent depressive disorder" }
    ],
    answer: "B"
  },
  {
    id: "q14",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 32-year-old woman comes to the office because of a 4-month history of palpitations, heat intolerance, and a 7-kg (15-lb) weight loss despite an increased appetite. She has no history of serious illness and takes no medications. Temperature is 37.3°C (99.1°F), pulse is 108/min, respirations are 18/min, and blood pressure is 138/62 mm Hg. Physical examination shows warm, moist skin and a fine tremor of the outstretched hands. There is lid lag and bilateral proptosis. The thyroid gland is diffusely enlarged and nontender, and a bruit is heard over it. Serum studies show an undetectable thyroid-stimulating hormone concentration and an increased free thyroxine concentration. Which of the following is the most likely cause of this patient's hyperthyroidism?",
    options: [
      { label: "A", text: "Exogenous thyroid hormone use" },
      { label: "B", text: "Graves disease" },
      { label: "C", text: "Painless thyroiditis" },
      { label: "D", text: "Subacute granulomatous thyroiditis" },
      { label: "E", text: "Toxic adenoma" },
      { label: "F", text: "Toxic multinodular goiter" }
    ],
    answer: "B"
  },
  {
    id: "q15",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 4-year-old boy is brought to the office by his mother because of a 6-month history of difficulty climbing stairs and frequent falls. He was born at term and began walking at the age of 18 months. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows a waddling gait. He pushes on his thighs with his hands to rise from the floor. The calf muscles are enlarged and firm. There is weakness of the proximal muscles of the lower extremities. Serum creatine kinase activity is 15,000 U/L. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Autoantibodies against peripheral myelin" },
      { label: "B", text: "Deficiency of acid α-glucosidase" },
      { label: "C", text: "Missense mutation in the emerin gene" },
      { label: "D", text: "Missense mutation in the fibrillin-1 gene" },
      { label: "E", text: "Out-of-frame deletion in the dystrophin gene" }
    ],
    answer: "E"
  },
  {
    id: "q16",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "microbiology", "pathology"],
    stem: "A 3-year-old boy is brought to the clinic by his parents because of a 3-day history of a painful swelling on his right thigh. During the past 2 years, he has had four other skin abscesses caused by Staphylococcus aureus and one episode of pneumonia caused by Serratia marcescens. He takes no medications. He is at the 25th percentile for height and weight. Physical examination shows a 3-cm, erythematous, fluctuant, tender mass on the right thigh. Serum immunoglobulin concentrations and lymphocyte subset counts are within the reference ranges. Flow cytometry of his neutrophils with dihydrorhodamine shows no fluorescence after stimulation. The most likely cause of this patient's recurrent infections is a deficiency of which of the following?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "Bruton tyrosine kinase" },
      { label: "C", text: "CD18" },
      { label: "D", text: "Complement components C5–C9" },
      { label: "E", text: "Myeloperoxidase" },
      { label: "F", text: "NADPH oxidase" }
    ],
    answer: "F"
  },
  {
    id: "q17",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 9-month-old boy is brought to the office by his parents for a well-child examination. He was born at term after an uncomplicated pregnancy and delivery and has had no medical problems. His immunizations are up-to-date. His parents say that he babbles, enjoys playing peekaboo, and sits without support. He is at the 50th percentile for length, weight, and head circumference. Vital signs are within normal limits. Physical examination shows no abnormalities. Which of the following developmental milestones is this child most likely to have achieved?",
    options: [
      { label: "A", text: "Building a tower of two cubes" },
      { label: "B", text: "Pulling to a standing position" },
      { label: "C", text: "Speaking in two-word phrases" },
      { label: "D", text: "Walking independently" }
    ],
    answer: "B"
  },
  {
    id: "q18",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 5-year-old boy is brought to the office by his mother because of a 1-week history of swelling around his eyes. He had an upper respiratory tract infection 3 weeks ago. He has no history of serious illness and takes no medications. Blood pressure is 96/60 mm Hg. Physical examination shows periorbital edema and pitting edema of both ankles. Serum albumin concentration is 1.9 g/dL, and serum creatinine concentration is 0.4 mg/dL. Urinalysis shows 4+ protein and no erythrocytes or casts. Which of the following is the most likely cause of this patient's edema?",
    options: [
      { label: "A", text: "Focal segmental glomerulosclerosis" },
      { label: "B", text: "IgA nephropathy" },
      { label: "C", text: "Membranoproliferative glomerulonephritis" },
      { label: "D", text: "Membranous nephropathy" },
      { label: "E", text: "Minimal change disease" },
      { label: "F", text: "Postinfectious glomerulonephritis" }
    ],
    answer: "E"
  },
  {
    id: "q19",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology", "microbiology"],
    stem: "A 70-year-old man is brought to the emergency department from a skilled nursing care facility because of a 1-day history of fever and confusion. He has an indwelling urinary catheter. Temperature is 39.1°C (102.4°F), pulse is 122/min, respirations are 26/min, and blood pressure is 78/40 mm Hg. He is oriented to person only. The extremities are warm, and capillary refill time is less than 2 seconds. After administration of 3 L of intravenous crystalloid, blood pressure is 80/44 mm Hg. Serum lactate concentration is 4.5 mmol/L (N=0.5–2.0). Hemodynamic monitoring shows an increased cardiac index and decreased systemic vascular resistance. Which of the following types of shock is most likely in this patient?",
    options: [
      { label: "A", text: "Cardiogenic" },
      { label: "B", text: "Hypovolemic" },
      { label: "C", text: "Neurogenic" },
      { label: "D", text: "Obstructive" },
      { label: "E", text: "Septic" }
    ],
    answer: "E"
  },
  {
    id: "q20",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 68-year-old man with newly diagnosed stage II colon cancer comes to the office with his adult children. He says, \"I have decided not to have the operation my surgeon recommended.\" He accurately describes his diagnosis, the purpose and risks of hemicolectomy, and the likely consequences of declining it. Mental status examination shows no abnormalities. His children ask the physician to change his mind. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Ask the children to provide consent" },
      { label: "B", text: "Explore the patient's reasons for his decision" },
      { label: "C", text: "Obtain a court order for the operation" },
      { label: "D", text: "Request psychiatric evaluation of decision-making capacity" },
      { label: "E", text: "Schedule the operation and readdress consent later" }
    ],
    answer: "B"
  },
  {
    id: "q21",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology", "nutrition"],
    stem: "A 28-year-old woman comes to the office because of a 1-year history of intermittent diarrhea and bloating. She has had a 5-kg (11-lb) weight loss during this period. She also has had an intensely itchy rash on both elbows for 3 months. She has no history of serious illness and takes no medications. She has not traveled outside the USA. Physical examination shows grouped vesicles and excoriations over the extensor surfaces of both elbows. Laboratory studies show:\n\nHemoglobin: 10.4 g/dL\nMean corpuscular volume: 74 μm³\nSerum ferritin: 8 ng/mL\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Celiac disease" },
      { label: "B", text: "Crohn disease" },
      { label: "C", text: "Irritable bowel syndrome" },
      { label: "D", text: "Lactase deficiency" },
      { label: "E", text: "Tropical sprue" },
      { label: "F", text: "Ulcerative colitis" },
      { label: "G", text: "Whipple disease" }
    ],
    answer: "A"
  },
  {
    id: "q22",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology"],
    stem: "Investigators studying the pathogenesis of atherosclerosis examine aortic specimens obtained at autopsy from persons of increasing age. The earliest lesions consist of collections of lipid-laden macrophages in the intima beneath an intact endothelium. Which of the following events most likely preceded the formation of these lesions?",
    options: [
      { label: "A", text: "Apoptosis of medial smooth muscle cells" },
      { label: "B", text: "Calcification of the internal elastic lamina" },
      { label: "C", text: "Endothelial dysfunction with lipoprotein entry" },
      { label: "D", text: "Formation of a fibrous cap" },
      { label: "E", text: "Platelet adhesion to subendothelial collagen" }
    ],
    answer: "C"
  },
  {
    id: "q23",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 68-year-old man is brought to the emergency department by his wife 2 hours after the sudden onset of weakness of his right leg. He has a 15-year history of hypertension and type 2 diabetes mellitus. He has smoked one pack of cigarettes daily for 40 years. He has been incontinent of urine since arrival. Pulse is 84/min and regular, and blood pressure is 168/96 mm Hg. He is awake but appears apathetic and does not speak unless spoken to. Neurologic examination shows marked weakness and decreased sensation of the right lower extremity and mild weakness of the right upper extremity; the face is spared. CT angiography shows occlusion of an intracranial artery. Which of the following arteries is most likely occluded in this patient?",
    options: [
      { label: "A", text: "Anterior cerebral" },
      { label: "B", text: "Anterior inferior cerebellar" },
      { label: "C", text: "Basilar" },
      { label: "D", text: "Lenticulostriate" },
      { label: "E", text: "Middle cerebral" },
      { label: "F", text: "Posterior cerebral" },
      { label: "G", text: "Posterior inferior cerebellar" }
    ],
    answer: "A"
  },
  {
    id: "q24",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 38-year-old woman comes to the office because of a 1-year history of weight gain, easy bruising, and difficulty climbing stairs and rising from a chair. She has no history of serious illness and takes no medications. She is 160 cm (5 ft 3 in) tall and weighs 79 kg (174 lb); BMI is 31 kg/m². Blood pressure is 158/96 mm Hg. Physical examination shows central obesity, purple striae over the abdomen, and proximal muscle weakness. Twenty-four-hour urine free cortisol excretion is increased. Serum ACTH concentration is increased. Serum cortisol concentration does not decrease after administration of low-dose dexamethasone but decreases by 75% after administration of high-dose dexamethasone. Which of the following is the most likely source of this patient's hormone excess?",
    options: [
      { label: "A", text: "Adrenocortical adenoma" },
      { label: "B", text: "Adrenocortical carcinoma" },
      { label: "C", text: "Exogenous glucocorticoids" },
      { label: "D", text: "Pituitary adenoma" },
      { label: "E", text: "Small cell carcinoma of the lung" }
    ],
    answer: "D"
  },
  {
    id: "q25",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "pathology"],
    stem: "An 8-year-old boy with sickle cell disease is brought to the emergency department by his mother because of a 6-hour history of severe pain in both thighs. He has had three similar episodes during the past 2 years. His medications are hydroxyurea and folic acid. Temperature is 37.2°C (99.0°F), pulse is 112/min, respirations are 22/min, and blood pressure is 104/64 mm Hg. Physical examination shows scleral icterus and tenderness of both thighs; there is no swelling or erythema. His hemoglobin concentration is 7.8 g/dL. This patient's disorder is caused by substitution of valine for glutamic acid at position 6 of the β-globin chain. Which of the following consequences of this substitution best explains the vaso-occlusion in this patient?",
    options: [
      { label: "A", text: "Decreased synthesis of β-globin chains" },
      { label: "B", text: "Impaired binding of spectrin to ankyrin" },
      { label: "C", text: "Increased oxygen affinity of hemoglobin" },
      { label: "D", text: "Oxidation of heme iron to the ferric state" },
      { label: "E", text: "Polymerization of deoxygenated hemoglobin" }
    ],
    answer: "E"
  },
  {
    id: "q26",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 66-year-old woman comes to the office to discuss the results of bone densitometry done as part of a routine health maintenance examination. Menopause occurred at the age of 51 years. She has no history of fractures or serious illness, and her only medications are calcium and vitamin D supplements. She does not smoke cigarettes or drink alcohol. She is 160 cm (5 ft 3 in) tall and weighs 54 kg (119 lb); BMI is 21 kg/m². Vital signs are within normal limits. Physical examination shows no abnormalities. Bone densitometry shows a T-score of −2.8 at the lumbar spine. Treatment with alendronate is begun. Which of the following best describes the mechanism of action of this drug?",
    options: [
      { label: "A", text: "Inhibition of farnesyl pyrophosphate synthase" },
      { label: "B", text: "Inhibition of RANK ligand" },
      { label: "C", text: "Inhibition of renal 1α-hydroxylase" },
      { label: "D", text: "Modulation of estrogen receptors" },
      { label: "E", text: "Stimulation of parathyroid hormone receptors" }
    ],
    answer: "A"
  },
  {
    id: "q27",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "physiology"],
    stem: "A male newborn is delivered at 29 weeks' gestation to a 24-year-old primigravid woman after spontaneous preterm labor. One hour after birth, he has rapid breathing, nasal flaring, and expiratory grunting. He weighs 1200 g (2 lb 10 oz). Pulse is 162/min, and respirations are 74/min. Pulse oximetry on room air shows an oxygen saturation of 84%. Physical examination shows subcostal and intercostal retractions. Chest x-ray shows low lung volumes and a diffuse reticulogranular pattern with air bronchograms. These findings are most likely caused by deficiency of a substance produced by which of the following cells?",
    options: [
      { label: "A", text: "Alveolar macrophages" },
      { label: "B", text: "Ciliated columnar cells" },
      { label: "C", text: "Club cells" },
      { label: "D", text: "Type I pneumocytes" },
      { label: "E", text: "Type II pneumocytes" }
    ],
    answer: "E"
  },
  {
    id: "q28",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A case-control study is conducted to assess the association between pesticide exposure and non-Hodgkin lymphoma. Exposure is determined by interviewing participants about their occupational history during the preceding 20 years. Participants with lymphoma, who have previously considered possible causes of their illness, report past exposures in greater detail than control participants do. Which of the following best describes the resulting threat to the validity of this study?",
    options: [
      { label: "A", text: "Confounding" },
      { label: "B", text: "Lead-time bias" },
      { label: "C", text: "Recall bias" },
      { label: "D", text: "Selection bias" }
    ],
    answer: "C"
  },
  {
    id: "q29",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 64-year-old man with multiple myeloma is admitted to the hospital because of a 3-month history of progressive shortness of breath with exertion and swelling of both legs. Temperature is 36.8°C (98.2°F), pulse is 92/min, respirations are 20/min, and blood pressure is 102/64 mm Hg. Physical examination shows an enlarged tongue, purpura around both eyes, jugular venous distention, and 2+ pitting edema of the lower extremities. Echocardiography shows thickened ventricular walls and a left ventricular ejection fraction of 60%. Examination of an endomyocardial biopsy specimen shows amorphous, extracellular, eosinophilic material that stains with Congo red and has apple-green birefringence under polarized light. Which of the following best describes the material deposited in this patient's myocardium?",
    options: [
      { label: "A", text: "Aggregates of intermediate filaments" },
      { label: "B", text: "Cross-linked triple helices of collagen" },
      { label: "C", text: "Glycosaminoglycan-rich ground substance" },
      { label: "D", text: "Polymers of cross-linked fibrin" },
      { label: "E", text: "Proteins folded into β-pleated sheets" }
    ],
    answer: "E"
  },
  {
    id: "q30",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 47-year-old woman comes to the office because of a 5-day history of decreased hearing in her left ear. She has not had dizziness, ringing in the ears, ear pain, or fever. She has no history of serious illness or ear infections and takes no medications. A vibrating 512-Hz tuning fork placed on the middle of the forehead is heard more loudly in the left ear. When the tuning fork is placed on the mastoid process and then held beside the ear, bone conduction is greater than air conduction on the left, and air conduction is greater than bone conduction on the right. Which of the following is the most likely cause of this patient's hearing loss?",
    options: [
      { label: "A", text: "Cerumen impaction" },
      { label: "B", text: "Gentamicin ototoxicity" },
      { label: "C", text: "Noise-induced cochlear injury" },
      { label: "D", text: "Vestibular schwannoma" }
    ],
    answer: "A"
  },
  {
    id: "q31",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 3-month-old boy is brought to the office by his mother because of a 1-month history of episodes in which he turns blue, breathes rapidly, and then becomes limp. The episodes usually occur during crying or feeding. His mother has noticed that they end sooner when she holds his knees against his chest. Temperature is 37.0°C (98.6°F), pulse is 144/min, respirations are 46/min, and blood pressure is 82/50 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 84%. Physical examination shows cyanosis of the lips and oral mucosa. A harsh, grade 3/6 systolic ejection murmur is heard best at the left upper sternal border. Chest x-ray shows a normal-sized heart with an upturned apex and a concave main pulmonary artery segment. Which of the following is the most likely underlying cardiac defect?",
    options: [
      { label: "A", text: "Atrial septal defect" },
      { label: "B", text: "Coarctation of the aorta" },
      { label: "C", text: "Patent ductus arteriosus" },
      { label: "D", text: "Tetralogy of Fallot" },
      { label: "E", text: "Total anomalous pulmonary venous return" },
      { label: "F", text: "Transposition of the great arteries" },
      { label: "G", text: "Tricuspid atresia" }
    ],
    answer: "D"
  },
  {
    id: "q32",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 24-year-old woman comes to the office because of irregular menstrual periods since menarche at the age of 13 years. Her periods occur at 45- to 90-day intervals. During the past 3 years, she has had increasing growth of coarse hair on her upper lip and chin. She has no history of serious illness and takes no medications. She is 165 cm (5 ft 5 in) tall and weighs 87 kg (192 lb); BMI is 32 kg/m². Serum studies show a mildly increased total testosterone concentration, a dehydroepiandrosterone sulfate concentration within the reference range, and an increased ratio of luteinizing hormone to follicle-stimulating hormone. Fasting serum insulin concentration is increased. Which of the following best explains this patient's hirsutism?",
    options: [
      { label: "A", text: "Decreased adrenal 21-hydroxylase activity" },
      { label: "B", text: "Increased adrenal cortisol secretion" },
      { label: "C", text: "Increased ovarian androgen production" },
      { label: "D", text: "Increased peripheral aromatization of androgens" },
      { label: "E", text: "Increased pituitary prolactin secretion" }
    ],
    answer: "C"
  },
  {
    id: "q33",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology", "nutrition"],
    stem: "A 16-year-old boy is brought to the office by his mother because of a 1-year history of bloating, flatulence, and watery diarrhea. The symptoms begin within 2 hours after he drinks milk. He has not had weight loss or blood in his stools, and the symptoms do not awaken him at night. He has no history of serious illness and takes no medications. He is at the 60th percentile for height and 55th percentile for weight. Vital signs are within normal limits. Abdominal examination shows no abnormalities. Stool studies show an increased osmotic gap and a pH of 5.0. Which of the following best explains this patient's diarrhea?",
    options: [
      { label: "A", text: "Deficiency of a brush border disaccharidase" },
      { label: "B", text: "Immune-mediated destruction of intestinal villi" },
      { label: "C", text: "Increased intestinal motility" },
      { label: "D", text: "Inflammatory exudation from intestinal mucosa" },
      { label: "E", text: "Toxin-mediated activation of adenylate cyclase" }
    ],
    answer: "A"
  },
  {
    id: "q34",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pharmacology", "pathology"],
    stem: "A 61-year-old woman is hospitalized for treatment of infective endocarditis with high-dose intravenous penicillin G. On the eighth day of therapy, she has fatigue and yellowing of her eyes. She has no history of anemia and has not received a blood transfusion. Physical examination shows pale conjunctivae and scleral icterus. Her hemoglobin concentration has decreased from 12.6 g/dL on admission to 8.4 g/dL. Laboratory studies also show an increased reticulocyte count and a decreased serum haptoglobin concentration. A direct antiglobulin (Coombs) test is positive for IgG and negative for C3. Which of the following mechanisms best explains this patient's anemia?",
    options: [
      { label: "A", text: "Antibody binding to drug-coated erythrocytes" },
      { label: "B", text: "CD8⁺ T-lymphocyte cytotoxicity against erythroid precursors" },
      { label: "C", text: "Complement-mediated lysis by IgM autoantibodies" },
      { label: "D", text: "Drug-induced oxidative injury to erythrocytes" },
      { label: "E", text: "Immune complex deposition in vessel walls" }
    ],
    answer: "A"
  },
  {
    id: "q35",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "An 18-year-old woman with type 1 diabetes mellitus is brought to the emergency department because of a 1-day history of vomiting and rapid, deep breathing. She has not taken her insulin for the past 2 days. Temperature is 37.0°C (98.6°F), pulse is 118/min, respirations are 30/min, and blood pressure is 98/60 mm Hg. Physical examination shows dry mucous membranes. Arterial blood gas analysis on room air shows:\n\npH: 7.21\nPCO₂: 22 mm Hg\nHCO₃⁻: 9 mEq/L\n\nSerum Na⁺ concentration is 134 mEq/L, and serum Cl⁻ concentration is 96 mEq/L. Which of the following best describes this patient's acid-base status?",
    options: [
      { label: "A", text: "Increased anion gap metabolic acidosis with respiratory acidosis" },
      { label: "B", text: "Increased anion gap metabolic acidosis with respiratory compensation" },
      { label: "C", text: "Normal anion gap metabolic acidosis with respiratory compensation" },
      { label: "D", text: "Respiratory alkalosis with metabolic alkalosis" },
      { label: "E", text: "Respiratory alkalosis with metabolic compensation" }
    ],
    answer: "B"
  },
  {
    id: "q36",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 31-year-old man comes to the office because of a 6-month history of a mildly itchy, scaly rash on his elbows and knees. He has not had joint pain. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows well-demarcated, erythematous plaques with adherent silvery scale over the extensor surfaces of both elbows and knees. Removal of the scale causes pinpoint bleeding. Examination of a biopsy specimen of a plaque shows acanthosis with elongation of the rete ridges, parakeratosis, loss of the granular layer, and neutrophils in the stratum corneum. Which of the following best explains the epidermal changes in this patient?",
    options: [
      { label: "A", text: "Autoantibodies against desmoglein 3" },
      { label: "B", text: "Autoantibodies against hemidesmosomes" },
      { label: "C", text: "Increased proliferation of keratinocytes" },
      { label: "D", text: "Intercellular edema of the epidermis" },
      { label: "E", text: "Neoplastic proliferation of melanocytes" }
    ],
    answer: "C"
  },
  {
    id: "q37",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 59-year-old woman comes to the office to discuss the results of a CT scan of the abdomen that was done because of a 3-month history of weight loss and abdominal pain. The scan shows a mass in the pancreas and multiple lesions in the liver. She is alone and appears anxious. The physician sits with her in a private room. Which of the following is the most appropriate opening statement by the physician?",
    options: [
      { label: "A", text: "\"Before we go over the results, would you like to hear about treatment options?\"" },
      { label: "B", text: "\"I am sorry to tell you that you have cancer that cannot be cured.\"" },
      { label: "C", text: "\"The scan shows a mass in the pancreas and several lesions in the liver.\"" },
      { label: "D", text: "\"We should wait to talk until someone from your family can be here.\"" },
      { label: "E", text: "\"What is your understanding of why we did the CT scan?\"" }
    ],
    answer: "E"
  },
  {
    id: "q38",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology", "physiology"],
    stem: "A 29-year-old woman comes to the office because of a 3-month history of drooping of both eyelids and double vision. Her symptoms are mild when she awakens and are worst in the evening. During the past month, she also has had difficulty holding her arms up to brush her hair. She has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows bilateral ptosis that worsens with sustained upward gaze. Strength of the proximal muscles of the upper and lower extremities decreases with repeated testing. Deep tendon reflexes and sensation are normal. Repetitive nerve stimulation at low frequency shows a decremental response. This patient most likely has antibodies against which of the following?",
    options: [
      { label: "A", text: "Acetylcholine receptors" },
      { label: "B", text: "Acetylcholinesterase" },
      { label: "C", text: "Myelin basic protein" },
      { label: "D", text: "Voltage-gated calcium channels" },
      { label: "E", text: "Voltage-gated sodium channels" }
    ],
    answer: "A"
  },
  {
    id: "q39",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 26-year-old man is brought to the emergency department 10 minutes after he was stung by a wasp while working in his yard. He has an itchy rash over his entire body, swelling of the lips, and difficulty breathing. He was stung by a wasp once before, 2 years ago, and had only swelling at the site of the sting. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 130/min, respirations are 28/min, and blood pressure is 76/40 mm Hg. Physical examination shows diffuse urticaria and edema of the lips. Inspiratory stridor and diffuse wheezes are heard on auscultation. Which of the following immunologic mechanisms best explains this patient's condition?",
    options: [
      { label: "A", text: "Binding of IgG to cell surface antigens" },
      { label: "B", text: "Cross-linking of IgE on mast cells" },
      { label: "C", text: "Deposition of antigen-antibody complexes" },
      { label: "D", text: "Direct activation of the alternative complement pathway" },
      { label: "E", text: "Granuloma formation by sensitized T lymphocytes" }
    ],
    answer: "B"
  },
  {
    id: "q40",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 27-year-old primigravid woman at 33 weeks' gestation comes to the office for a prenatal visit. She has a 1-week history of mild headache and swelling of her feet. Her pregnancy had been uncomplicated. She has no history of serious illness, and her only medication is a prenatal vitamin. Her blood pressure is 158/104 mm Hg; at her last visit 2 weeks ago, it was 118/74 mm Hg. Physical examination shows 2+ pitting edema of the lower extremities. Fetal heart rate is 144/min. Urinalysis shows 2+ protein. Which of the following placental abnormalities is the most likely initiating event in this patient's condition?",
    options: [
      { label: "A", text: "Failure of trophoblastic remodeling of spiral arteries" },
      { label: "B", text: "Implantation of placenta over the internal cervical os" },
      { label: "C", text: "Invasion of villi through the myometrium" },
      { label: "D", text: "Premature separation of a normally implanted placenta" },
      { label: "E", text: "Proliferation of hydropic villi without a fetus" }
    ],
    answer: "A"
  },
  {
    id: "q41",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An 11-year-old boy is brought to the office by his mother for a well-child examination. He feels well. He has no history of serious illness and receives no medications. He is at the 55th percentile for height and the 60th percentile for weight; his growth velocity is unchanged from previous visits. Vital signs are within normal limits. Physical examination shows no axillary or pubic hair, and sexual maturity rating is stage 1 for genital development. Which of the following is most likely to occur first during puberty in this patient?",
    options: [
      { label: "A", text: "Deepening of the voice" },
      { label: "B", text: "Enlargement of the testes" },
      { label: "C", text: "Peak height velocity" },
      { label: "D", text: "Spermarche" }
    ],
    answer: "B"
  },
  {
    id: "q42",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics", "physiology"],
    stem: "A 6-year-old boy is brought to the office by his mother because of a 1-day history of pain and swelling of the right knee that began after he bumped it on a table. Since he began walking, he has had recurrent episodes of bleeding into his knees and ankles after minor injuries. A maternal uncle had a similar disorder. Physical examination shows a swollen, warm right knee with decreased range of motion. Results of laboratory studies are shown:\n\nPlatelet count: 260,000/mm³\nBleeding time: 5 min (N=2–7)\nProthrombin time: 12 sec\nPartial thromboplastin time (activated): 68 sec\n\nThe partial thromboplastin time corrects when the patient's plasma is mixed with normal plasma. This patient most likely has a deficiency of which of the following?",
    options: [
      { label: "A", text: "Factor V" },
      { label: "B", text: "Factor VII" },
      { label: "C", text: "Factor VIII" },
      { label: "D", text: "Factor XIII" },
      { label: "E", text: "Fibrinogen" },
      { label: "F", text: "von Willebrand factor" }
    ],
    answer: "C"
  },
  {
    id: "q43",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "pharmacology"],
    stem: "A 22-year-old man of Mediterranean descent comes to the clinic because of a 1-day history of fatigue and dark urine. Three days ago, he began taking primaquine for malaria prophylaxis before a planned trip abroad. He has no history of serious illness and takes no other medications. Temperature is 37.0°C (98.6°F), pulse is 104/min, respirations are 16/min, and blood pressure is 118/72 mm Hg. Physical examination shows scleral icterus and conjunctival pallor. His hemoglobin concentration is 9.8 g/dL; 2 weeks ago, it was 14.1 g/dL. A peripheral blood smear stained with crystal violet shows dark inclusions within erythrocytes, and some erythrocytes appear to have had a portion of the cell removed. These findings are most likely caused by a deficiency of an enzyme with which of the following functions?",
    options: [
      { label: "A", text: "Generation of ATP by glycolysis" },
      { label: "B", text: "Generation of NADPH for glutathione reduction" },
      { label: "C", text: "Incorporation of iron into protoporphyrin" },
      { label: "D", text: "Reduction of methemoglobin to hemoglobin" },
      { label: "E", text: "Synthesis of α-globin chains" }
    ],
    answer: "B"
  },
  {
    id: "q44",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology", "biochemistry"],
    stem: "A 68-year-old woman comes to the office because of a 6-month history of progressive fatigue and tingling of both feet. During the past month, she has also felt unsteady when walking in the dark. She has no history of serious illness and takes no medications. She does not drink alcohol. Physical examination shows pale conjunctivae and a smooth, red tongue. Vibratory sensation and proprioception are decreased in both feet. Laboratory studies show:\n\nHemoglobin: 9.4 g/dL\nMean corpuscular volume: 114 μm³\nSerum total homocysteine: increased\n\nA peripheral blood smear shows hypersegmented neutrophils. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Cobalamin deficiency" },
      { label: "B", text: "Folate deficiency" },
      { label: "C", text: "Hypothyroidism" },
      { label: "D", text: "Myelodysplastic syndrome" },
      { label: "E", text: "Pyridoxine deficiency" }
    ],
    answer: "A"
  },
  {
    id: "q45",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 19-year-old woman comes to the office because of a 1-week history of fatigue and yellowing of her eyes. She has had similar episodes intermittently since childhood. She takes no medications. Her father underwent cholecystectomy at the age of 24 years. Physical examination shows scleral icterus. Laboratory studies show:\n\nHemoglobin: 10.6 g/dL\nMean corpuscular hemoglobin concentration: 38% Hb/cell (N=31–36)\nReticulocyte count: 8%\nDirect antiglobulin test: negative\n\nA peripheral blood smear shows small, round erythrocytes that lack central pallor. These cells are most likely to be removed from the circulation by which of the following mechanisms?",
    options: [
      { label: "A", text: "Complement-mediated intravascular lysis" },
      { label: "B", text: "Mechanical shearing by fibrin strands" },
      { label: "C", text: "Opsonization by circulating IgM" },
      { label: "D", text: "Phagocytosis in the splenic red pulp" },
      { label: "E", text: "Sequestration in hepatic sinusoids" }
    ],
    answer: "D"
  },
  {
    id: "q46",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "genetics", "microbiology"],
    stem: "A 10-month-old boy is brought to the office by his parents because of recurrent infections. Since the age of 6 months, he has had three episodes of otitis media caused by Streptococcus pneumoniae and one episode of pneumonia caused by Haemophilus influenzae. His immunizations are up-to-date. He has two healthy older sisters. Physical examination shows scarring of both tympanic membranes. The tonsils are not visible, and no lymph nodes are palpable. Serum concentrations of IgG, IgA, and IgM are markedly decreased. Flow cytometry of peripheral blood shows no CD19⁺ cells and a normal number of CD3⁺ cells. Failure of which of the following processes best explains this patient's recurrent infections?",
    options: [
      { label: "A", text: "Adhesion of neutrophils to endothelium" },
      { label: "B", text: "Immunoglobulin class switching" },
      { label: "C", text: "Maturation of pre-B lymphocytes" },
      { label: "D", text: "Positive selection of thymocytes" },
      { label: "E", text: "Respiratory burst in phagocytes" }
    ],
    answer: "C"
  },
  {
    id: "q47",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "immunology", "genetics"],
    stem: "A male newborn is examined in the nursery 6 hours after delivery because of a heart murmur. He was born at term to a 29-year-old woman following an uncomplicated pregnancy. Physical examination shows a cleft palate and a small mandible. A grade 3/6 systolic murmur is heard along the left sternal border. Echocardiography shows an interrupted aortic arch. On the second day of life, he has a generalized tonic-clonic seizure. His serum calcium concentration is 5.8 mg/dL. A chest x-ray shows no thymic shadow. Abnormal development of which of the following embryologic structures best explains these findings?",
    options: [
      { label: "A", text: "Dorsal pancreatic bud" },
      { label: "B", text: "First and second pharyngeal pouches" },
      { label: "C", text: "First pharyngeal cleft" },
      { label: "D", text: "Third and fourth pharyngeal pouches" },
      { label: "E", text: "Ureteric bud" }
    ],
    answer: "D"
  },
  {
    id: "q48",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 24-year-old man comes to the office because of a 3-month history of a painless lump on the left side of his neck, drenching night sweats, and a 6-kg (13-lb) weight loss. He has no history of serious illness and takes no medications. Physical examination shows several firm, nontender, mobile lymph nodes in the left cervical and supraclavicular regions. An excisional biopsy specimen of a cervical lymph node shows scattered large binucleate cells with prominent eosinophilic nucleoli in a background of lymphocytes, eosinophils, and plasma cells, with bands of fibrosis. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Burkitt lymphoma" },
      { label: "B", text: "Classic Hodgkin lymphoma" },
      { label: "C", text: "Diffuse large B-cell lymphoma" },
      { label: "D", text: "Follicular lymphoma" },
      { label: "E", text: "Mantle cell lymphoma" },
      { label: "F", text: "Marginal zone lymphoma" }
    ],
    answer: "B"
  },
  {
    id: "q49",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 69-year-old man comes to the office for a routine health maintenance examination. He feels well. He has not had fever, night sweats, or weight loss. He has hypertension treated with amlodipine. Physical examination shows multiple nontender, mobile lymph nodes in the cervical and axillary regions bilaterally. Laboratory studies show:\n\nHemoglobin: 14.2 g/dL\nLeukocyte count: 78,000/mm³\nPlatelet count: 215,000/mm³\n\nA peripheral blood smear shows that 88% of the leukocytes are small, mature-appearing lymphocytes; numerous ruptured lymphocytes are also seen. Flow cytometry shows a monoclonal population of B lymphocytes that express CD5, CD19, and CD23. Which of the following is the most likely cause of this patient's lymphocytosis?",
    options: [
      { label: "A", text: "Acute lymphoblastic leukemia" },
      { label: "B", text: "Acute myeloid leukemia" },
      { label: "C", text: "Chronic lymphocytic leukemia" },
      { label: "D", text: "Chronic myeloid leukemia" },
      { label: "E", text: "Hairy cell leukemia" },
      { label: "F", text: "Infectious mononucleosis" }
    ],
    answer: "C"
  },
  {
    id: "q50",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 33-year-old woman is brought to the emergency department by her husband because of a 1-day history of fever and confusion. She has no history of serious illness and takes no medications. She is oriented to person but not to place or time. Temperature is 38.6°C (101.5°F), pulse is 108/min, respirations are 18/min, and blood pressure is 126/78 mm Hg. Physical examination shows conjunctival pallor and scattered petechiae over the trunk and lower extremities. Laboratory studies show:\n\nHemoglobin: 8.1 g/dL\nPlatelet count: 18,000/mm³\nCreatinine: 2.4 mg/dL\nProthrombin time: 12 sec\nPartial thromboplastin time (activated): 30 sec\nPlasma fibrinogen: 320 mg/dL (N=200–400)\n\nA peripheral blood smear shows schistocytes. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Antiphospholipid syndrome" },
      { label: "B", text: "Disseminated intravascular coagulation" },
      { label: "C", text: "Heparin-induced thrombocytopenia" },
      { label: "D", text: "Immune thrombocytopenic purpura" },
      { label: "E", text: "Thrombotic thrombocytopenic purpura" }
    ],
    answer: "E"
  },
  {
    id: "q51",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "immunology"],
    stem: "A 29-year-old woman comes to the office because of three episodes of neurologic symptoms during the past 2 years. She had two episodes of loss of vision in the right eye and one episode of numbness of the left leg; each episode lasted several days and resolved without treatment. Visual acuity is 20/40 in the right eye and 20/20 in the left eye. Deep tendon reflexes are 3+ in the left lower extremity. An MRI of the brain shows multiple ovoid periventricular lesions on T2-weighted images. Cerebrospinal fluid analysis shows oligoclonal IgG bands that are not present in serum. Which of the following best describes the underlying pathologic process in this patient?",
    options: [
      { label: "A", text: "Axonal degeneration of peripheral sensory nerves" },
      { label: "B", text: "Immune-mediated destruction of central myelin" },
      { label: "C", text: "Ischemic infarction of watershed zones" },
      { label: "D", text: "Spongiform change with neuronal vacuolation" },
      { label: "E", text: "Vasculitis of small leptomeningeal arteries" }
    ],
    answer: "B"
  },
  {
    id: "q52",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 36-year-old man with HIV infection is brought to the emergency department 30 minutes after he had a generalized tonic-clonic seizure. He has had a headache for 1 week. He has not taken any medications during the past year. On arrival, he is drowsy but responds to questions. Temperature is 37.4°C (99.3°F), pulse is 96/min, respirations are 16/min, and blood pressure is 118/74 mm Hg. Neurologic examination shows mild weakness of the right upper extremity. His CD4⁺ T-lymphocyte count is 62/mm³. An MRI of the brain shows multiple ring-enhancing lesions at the gray-white matter junction and in the basal ganglia. Serum IgG antibodies to the causal organism are present. This patient most likely first acquired the causal organism by which of the following routes?",
    options: [
      { label: "A", text: "Bite of an Anopheles mosquito" },
      { label: "B", text: "Ingestion of undercooked meat" },
      { label: "C", text: "Inhalation of yeast from bird droppings" },
      { label: "D", text: "Penetration of skin by larvae" },
      { label: "E", text: "Sexual contact with an infected partner" }
    ],
    answer: "B"
  },
  {
    id: "q53",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 46-year-old man comes to the office because of a 1-year history of persistent, excessive worry about his finances and health. He has also had muscle tension and difficulty sleeping, and he says that he cannot control the worrying. He has no history of serious illness and takes no medications. He drinks one beer weekly and does not use illicit drugs. Vital signs are within normal limits. Physical examination shows no abnormalities. On mental status examination, he appears restless and has an anxious mood. Generalized anxiety disorder is diagnosed, and a short course of lorazepam is prescribed. The anxiolytic effect of this drug is most likely caused by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of dopamine D2 receptors" },
      { label: "B", text: "Increased duration of chloride channel opening" },
      { label: "C", text: "Increased frequency of chloride channel opening" },
      { label: "D", text: "Inhibition of serotonin reuptake" }
    ],
    answer: "C"
  },
  {
    id: "q54",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 72-year-old right-handed man is evaluated in the hospital 3 days after he had a stroke. He has hypertension and atrial fibrillation. He is alert. He speaks fluently at a normal rate, but his sentences contain made-up words and convey little meaning. He is unable to follow one-step spoken commands or to repeat a simple phrase. He does not appear to be aware that his speech is abnormal. There is no weakness of the face or extremities. A lesion in which of the following locations best explains these findings?",
    options: [
      { label: "A", text: "Arcuate fasciculus" },
      { label: "B", text: "Left inferior frontal gyrus" },
      { label: "C", text: "Left superior temporal gyrus" },
      { label: "D", text: "Supplementary motor area" },
      { label: "E", text: "Thalamic pulvinar" }
    ],
    answer: "C"
  },
  {
    id: "q55",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "gross-anatomy-embryology"],
    stem: "A 27-year-old man with schizophrenia comes to the clinic for a follow-up examination 10 days after beginning treatment with haloperidol. He says that the voices he had been hearing are less frequent, but he has noticed that he walks more slowly and that his hands shake when he is sitting still. He has no other history of serious illness and takes no other medications. Vital signs are within normal limits. Physical examination shows decreased facial expression, a resting tremor of both hands, and increased tone in the upper extremities. He walks with a shuffling gait and decreased arm swing. These new findings are most likely caused by blockade of dopamine receptors in which of the following pathways?",
    options: [
      { label: "A", text: "Mesocortical" },
      { label: "B", text: "Mesolimbic" },
      { label: "C", text: "Nigrostriatal" },
      { label: "D", text: "Tuberoinfundibular" }
    ],
    answer: "C"
  },
  {
    id: "q56",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 58-year-old man comes to the office because of a 3-week history of drooping of his right eyelid. He has also had pain in the right shoulder for 2 months. He has smoked two packs of cigarettes daily for 20 years. Physical examination shows ptosis of the right eyelid. In dim light, the right pupil is 3 mm in diameter and the left pupil is 5 mm in diameter; both pupils constrict briskly to light. There is no sweating on the right side of the face. A CT scan of the chest shows a mass at the apex of the right lung. Damage to which of the following structures is the most likely cause of this patient's ocular findings?",
    options: [
      { label: "A", text: "Cervical sympathetic chain" },
      { label: "B", text: "Ciliary ganglion" },
      { label: "C", text: "Edinger-Westphal nucleus" },
      { label: "D", text: "Internal carotid plexus" },
      { label: "E", text: "Oculomotor nerve" }
    ],
    answer: "A"
  },
  {
    id: "q57",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 21-year-old man is brought to the office by his parents because of a 9-month history of increasing social withdrawal and declining academic performance. For the past 7 months, he has believed that his professors are transmitting messages to him through the classroom lighting, and he hears two voices commenting on his actions. His parents say that he has not had periods of depressed or unusually elevated mood. He takes no medications and does not drink alcohol or use illicit drugs. On mental status examination, he has a flat affect, and his speech is at times disorganized. Physical examination and laboratory studies show no abnormalities, and urine toxicology screening is negative. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Brief psychotic disorder" },
      { label: "B", text: "Delusional disorder" },
      { label: "C", text: "Schizoaffective disorder" },
      { label: "D", text: "Schizophrenia" },
      { label: "E", text: "Schizophreniform disorder" },
      { label: "F", text: "Schizotypal personality disorder" }
    ],
    answer: "D"
  },
  {
    id: "q58",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 44-year-old man comes to the emergency department because of a 4-day history of progressive weakness of both legs. Since this morning, he has also had difficulty gripping objects with his hands. Three weeks ago, he had a diarrheal illness. Temperature is 37.0°C (98.6°F), pulse is 92/min, respirations are 18/min, and blood pressure is 132/82 mm Hg. Cranial nerves are intact. Muscle strength is 3/5 in the proximal muscles and 4/5 in the distal muscles of the lower extremities bilaterally; hand grip is 4/5 bilaterally. Deep tendon reflexes are absent throughout. Sensation to light touch and pinprick is intact. Cerebrospinal fluid analysis shows a protein concentration of 92 mg/dL and a leukocyte count of 2/mm³. Which of the following is the most likely cause of this patient's weakness?",
    options: [
      { label: "A", text: "Amyotrophic lateral sclerosis" },
      { label: "B", text: "Botulism" },
      { label: "C", text: "Guillain-Barré syndrome" },
      { label: "D", text: "Myasthenia gravis" },
      { label: "E", text: "Transverse myelitis" }
    ],
    answer: "C"
  },
  {
    id: "q59",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 20-year-old man is brought to the emergency department by his roommate because of an 8-hour history of fever, headache, and neck stiffness. He is a college student and lives in a dormitory. He appears ill. Temperature is 39.2°C (102.6°F), pulse is 112/min, respirations are 20/min, and blood pressure is 108/66 mm Hg. Physical examination shows nuchal rigidity and photophobia. There are no focal neurologic findings. A lumbar puncture yields cloudy cerebrospinal fluid. Results of cerebrospinal fluid analysis are shown:\n\nLeukocyte count: 2400/mm³\nSegmented neutrophils: 92%\nGlucose: 22 mg/dL\nProtein: 180 mg/dL\n\nSerum glucose concentration is 96 mg/dL. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Bacterial meningitis" },
      { label: "B", text: "Cryptococcal meningitis" },
      { label: "C", text: "Herpes simplex encephalitis" },
      { label: "D", text: "Subarachnoid hemorrhage" },
      { label: "E", text: "Tuberculous meningitis" },
      { label: "F", text: "Viral meningitis" }
    ],
    answer: "A"
  },
  {
    id: "q60",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 23-year-old man is brought to the emergency department 45 minutes after he was involved in a motorcycle collision. He has severe pain in the right arm. Temperature is 37.0°C (98.6°F), pulse is 108/min, respirations are 18/min, and blood pressure is 126/78 mm Hg. Physical examination shows swelling, ecchymosis, and tenderness over the middle of the right upper arm. He is unable to extend the right wrist or the metacarpophalangeal joints of the right hand. Extension of the right elbow is intact. Sensation to pinprick is decreased over the dorsum of the right hand between the thumb and index finger. An x-ray of the right arm shows a fracture of the midshaft of the humerus. Which of the following nerves is most likely injured in this patient?",
    options: [
      { label: "A", text: "Axillary" },
      { label: "B", text: "Long thoracic" },
      { label: "C", text: "Median" },
      { label: "D", text: "Musculocutaneous" },
      { label: "E", text: "Radial" },
      { label: "F", text: "Ulnar" }
    ],
    answer: "E"
  },
  {
    id: "q61",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 17-year-old boy is admitted to the hospital for an appendectomy because of acute appendicitis. He has no history of serious illness and has not undergone any previous operations. He takes no medications. Before the operation, his temperature is 37.8°C (100.0°F). During induction of general anesthesia, he receives succinylcholine and isoflurane. Forty minutes later, his temperature is 41.1°C (106.0°F), pulse is 144/min, and blood pressure is 156/94 mm Hg. The masseter muscles are rigid, and the extremities are stiff. End-tidal carbon dioxide concentration increases sharply despite an increase in minute ventilation. An abnormality of which of the following best explains this patient's reaction?",
    options: [
      { label: "A", text: "Mitochondrial complex I" },
      { label: "B", text: "Nicotinic acetylcholine receptor" },
      { label: "C", text: "Plasma cholinesterase" },
      { label: "D", text: "Ryanodine receptor" },
      { label: "E", text: "Sarcoplasmic reticulum calcium ATPase" }
    ],
    answer: "D"
  },
  {
    id: "q62",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology", "physiology"],
    stem: "A 14-month-old girl is brought to the office by her mother because of a 3-month history of progressive bowing of both legs. She has been breast-fed since birth and has not received vitamin supplements. The family lives in an apartment, and she rarely goes outdoors. She began walking at the age of 12 months. She is at the 20th percentile for length and the 30th percentile for weight. Physical examination shows bowing of both legs, widening of the wrists, and prominence of the costochondral junctions. An x-ray of the left wrist shows cupping and fraying of the distal radial metaphysis. Compared with a healthy child, this patient is most likely to have which of the following sets of serum findings?",
    optionHeaders: ["Serum Calcium", "Serum Phosphorus", "Serum Parathyroid Hormone"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Normal, Normal, Normal", cells: ["Normal", "Normal", "Normal"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "F", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] }
    ],
    answer: "E"
  },
  {
    id: "q63",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 7-year-old girl is brought to the office by her father because of a 4-day history of a rash around her nose and mouth. The rash began as small red bumps that turned into blisters and then broke open. It is mildly itchy but not painful. She has no history of serious illness and receives no medications. Physical examination shows clustered erosions covered by honey-colored crusts around the nares and mouth. Culture of a lesion grows gram-positive cocci in clusters that are catalase-positive and coagulase-positive. Which of the following virulence factors of this organism interferes with opsonization by binding the Fc portion of IgG?",
    options: [
      { label: "A", text: "Exfoliative toxin" },
      { label: "B", text: "Hyaluronidase" },
      { label: "C", text: "Protein A" },
      { label: "D", text: "Streptolysin O" },
      { label: "E", text: "Toxic shock syndrome toxin-1" }
    ],
    answer: "C"
  },
  {
    id: "q64",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology"],
    stem: "A 51-year-old man comes to the office because of a 3-month history of an enlarging mole on his back that his wife first noticed. The lesion does not itch or bleed. He had several blistering sunburns as a child. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows a 9-mm pigmented lesion over the left scapula that has an irregular border and variable brown-to-black coloration. There is no axillary or cervical lymphadenopathy. An excisional biopsy specimen shows atypical melanocytes within the epidermis that extend into the papillary dermis. Which of the following features of this lesion is most strongly associated with the risk for metastasis?",
    options: [
      { label: "A", text: "Degree of pigment variation" },
      { label: "B", text: "Depth of dermal invasion" },
      { label: "C", text: "Diameter at the skin surface" },
      { label: "D", text: "Irregularity of the border" },
      { label: "E", text: "Presence of lymphocytic infiltrate" }
    ],
    answer: "B"
  },
  {
    id: "q65",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["genetics", "biochemistry", "pathology"],
    stem: "A 5-year-old boy is brought to the office by his mother for a follow-up examination 1 week after he sustained a fracture of the left radius when he tripped while walking. He has had three other fractures after minor falls since the age of 2 years. His mother has had several fractures and has had hearing loss since the age of 28 years. Physical examination shows blue-gray sclerae. The teeth are translucent and yellow-brown, and several are worn. Serum concentrations of calcium and phosphorus and serum alkaline phosphatase activity are within the reference ranges. The most likely cause of this patient's condition is a defect in the synthesis of which of the following?",
    options: [
      { label: "A", text: "Carbonic anhydrase II" },
      { label: "B", text: "Elastin" },
      { label: "C", text: "Fibrillin-1" },
      { label: "D", text: "Type I collagen" },
      { label: "E", text: "Type III collagen" }
    ],
    answer: "D"
  },
  {
    id: "q66",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 42-year-old man comes to the emergency department because of a 2-day history of increasing pain and swelling of the right knee. He has not had any injury to the knee. He has injected heroin daily for 5 years. Temperature is 38.9°C (102.0°F), pulse is 108/min, respirations are 18/min, and blood pressure is 124/76 mm Hg. Physical examination shows a warm, erythematous, swollen right knee; he does not allow the knee to be moved because of pain. Arthrocentesis yields turbid fluid. Synovial fluid analysis shows a leukocyte count of 68,000/mm³ (94% neutrophils), and polarized light microscopy shows no crystals. Which of the following is the most likely cause of this patient's knee pain?",
    options: [
      { label: "A", text: "Calcium pyrophosphate deposition disease" },
      { label: "B", text: "Gout" },
      { label: "C", text: "Lyme arthritis" },
      { label: "D", text: "Reactive arthritis" },
      { label: "E", text: "Rheumatoid arthritis" },
      { label: "F", text: "Septic arthritis" }
    ],
    answer: "F"
  },
  {
    id: "q67",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pharmacology", "pathology", "immunology"],
    stem: "A 26-year-old woman comes to the emergency department because of a 2-day history of fever and a painful rash. She has also had burning of the eyes and pain with swallowing. Ten days ago, she began taking lamotrigine for bipolar disorder. She takes no other medications. Temperature is 38.7°C (101.7°F), pulse is 104/min, respirations are 18/min, and blood pressure is 112/70 mm Hg. Physical examination shows dusky erythematous macules over the trunk that coalesce into flaccid bullae. Light lateral pressure on normal-appearing skin causes the epidermis to shear away. There are erosions of the oral and conjunctival mucosa. Approximately 6% of the body surface area is involved. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Bullous pemphigoid" },
      { label: "B", text: "Erythema multiforme minor" },
      { label: "C", text: "Pemphigus vulgaris" },
      { label: "D", text: "Staphylococcal scalded skin syndrome" },
      { label: "E", text: "Stevens-Johnson syndrome" }
    ],
    answer: "E"
  },
  {
    id: "q68",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "Investigators studying ventricular performance measure stroke volume across a range of end-diastolic volumes in an isolated heart preparation at constant afterload and contractility. The results are shown. Which of the following best explains this relationship at the level of the sarcomere?",
    stemBlocks: [
      {"type":"paragraph","text":"Investigators studying ventricular performance measure stroke volume across a range of end-diastolic volumes in an isolated heart preparation at constant afterload and contractility. The results are shown."},
      {"type":"chart","variant":"line","title":"Stroke volume at increasing end-diastolic volume","labels":["80","100","120","140","160"],"values":[38,54,67,77,83],"caption":"Stroke volume (vertical axis) at each end-diastolic volume in mL (horizontal axis)"},
      {"type":"paragraph","text":"Which of the following best explains this relationship at the level of the sarcomere?"}
    ],
    options: [
      { label: "A", text: "β₁-Adrenergic receptor stimulation" },
      { label: "B", text: "Decreased aortic impedance" },
      { label: "C", text: "Decreased diastolic filling time" },
      { label: "D", text: "Increased myofilament calcium sensitivity" },
      { label: "E", text: "Increased phospholamban phosphorylation" }
    ],
    answer: "D"
  },
  {
    id: "q69",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 64-year-old man comes to the office for a follow-up examination. He has a 1-year history of heart failure with reduced ejection fraction. His medications are lisinopril and furosemide. He has shortness of breath when he climbs one flight of stairs. Physical examination shows no jugular venous distention or peripheral edema, and the lungs are clear to auscultation. Echocardiography shows a left ventricular ejection fraction of 30%. Low-dose carvedilol is added to his medication regimen, and the dose is gradually increased. Six months later, he can climb two flights of stairs without shortness of breath, and echocardiography shows an ejection fraction of 40%. Which of the following best explains the long-term benefit of β-adrenergic blockade in this patient?",
    options: [
      { label: "A", text: "Blockade of ventricular sodium channels" },
      { label: "B", text: "Decreased catecholamine-induced myocyte injury" },
      { label: "C", text: "Decreased vascular resistance from α1 blockade" },
      { label: "D", text: "Direct increase in myocardial contractility" },
      { label: "E", text: "Increased renal excretion of sodium" }
    ],
    answer: "B"
  },
  {
    id: "q70",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "During an experiment, the transmembrane potential of an isolated ventricular myocyte is recorded. After the rapid upstroke of the action potential, the membrane potential remains near 0 mV for approximately 200 milliseconds before repolarization occurs. Which of the following best explains this plateau?",
    options: [
      { label: "A", text: "Calcium influx through L-type channels" },
      { label: "B", text: "Chloride influx through background channels" },
      { label: "C", text: "Continued sodium influx through fast channels" },
      { label: "D", text: "Electrogenic activity of Na⁺-K⁺-ATPase" },
      { label: "E", text: "Potassium influx through inward rectifier channels" }
    ],
    answer: "A"
  },
  {
    id: "q71",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "gross-anatomy-embryology"],
    stem: "A 55-year-old man donates 500 mL of blood at a community blood drive. He has no history of serious illness and takes no medications. Before the donation, his pulse is 72/min and blood pressure is 128/80 mm Hg. When he stands up shortly after the donation, he feels light-headed, and his blood pressure is 104/62 mm Hg. Within seconds, his pulse increases to 104/min, his blood pressure returns to 124/82 mm Hg, and the light-headedness resolves. This compensatory response is most likely initiated by decreased firing of receptors in which of the following locations?",
    options: [
      { label: "A", text: "Anterior hypothalamus" },
      { label: "B", text: "Aortic and carotid bodies" },
      { label: "C", text: "Carotid sinus and aortic arch" },
      { label: "D", text: "Juxtaglomerular apparatus" },
      { label: "E", text: "Pulmonary airways" }
    ],
    answer: "C"
  },
  {
    id: "q72",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 58-year-old man is admitted to the hospital because of a 1-week history of fever, fatigue, and night sweats. He underwent a dental extraction 2 weeks ago. He has mitral valve prolapse and takes no medications. Temperature is 38.4°C (101.1°F), pulse is 96/min, respirations are 16/min, and blood pressure is 124/70 mm Hg. Physical examination shows a grade 3/6 holosystolic murmur at the apex that was not heard at an examination 1 year ago. Blood cultures grow gram-positive cocci in chains that are α-hemolytic, catalase-negative, and optochin-resistant. Echocardiography shows vegetations on the mitral valve. Which of the following properties of this organism most directly accounts for its ability to establish infection on this patient's valve?",
    options: [
      { label: "A", text: "Expression of polysaccharide capsule" },
      { label: "B", text: "Production of fibrin-binding dextrans" },
      { label: "C", text: "Production of IgA protease" },
      { label: "D", text: "Secretion of pore-forming exotoxin" },
      { label: "E", text: "Survival within macrophage phagolysosomes" }
    ],
    answer: "B"
  },
  {
    id: "q73",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 76-year-old woman comes to the office for a follow-up examination 2 weeks after beginning treatment with digoxin for heart failure and atrial fibrillation. She says that she can now walk two blocks without shortness of breath; previously, she had to stop after one block. Her other medications are lisinopril, furosemide, and warfarin. Pulse is 76/min and irregularly irregular, and blood pressure is 122/74 mm Hg. Physical examination shows no jugular venous distention. The lungs are clear to auscultation. There is trace edema of both ankles. Which of the following best describes the mechanism by which this drug increases myocardial contractility?",
    options: [
      { label: "A", text: "Activation of adenylyl cyclase" },
      { label: "B", text: "Blockade of L-type calcium channels" },
      { label: "C", text: "Inhibition of Na⁺-K⁺-ATPase" },
      { label: "D", text: "Opening of ryanodine receptors" },
      { label: "E", text: "Opening of T-type calcium channels" }
    ],
    answer: "C"
  },
  {
    id: "q74",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 41-year-old woman comes to the office because of a 6-month history of shortness of breath with exertion and palpitations. She immigrated to the USA from a rural area of Southeast Asia 15 years ago. At the age of 9 years, she had an illness with several weeks of fever and painful, swollen joints. The lungs are clear to auscultation. Cardiac examination shows a loud first heart sound and an opening snap shortly after the second heart sound, followed by a low-pitched diastolic rumble heard best at the apex with the patient in the left lateral decubitus position. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Aortic regurgitation" },
      { label: "B", text: "Atrial myxoma" },
      { label: "C", text: "Mitral stenosis" },
      { label: "D", text: "Mitral valve prolapse" },
      { label: "E", text: "Tricuspid regurgitation" }
    ],
    answer: "C"
  },
  {
    id: "q75",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 62-year-old man is admitted to the hospital because of a 3-day history of fever, cough productive of yellow sputum, and shortness of breath. Temperature is 38.8°C (101.8°F), pulse is 104/min, respirations are 24/min, and blood pressure is 132/80 mm Hg. Crackles and bronchial breath sounds are heard over the right lower lung field. A chest x-ray shows consolidation of the right lower lobe. Arterial blood gas analysis on room air shows a PCO₂ of 33 mm Hg and a PO₂ of 54 mm Hg. After he breathes 100% oxygen through a nonrebreather mask for 10 minutes, arterial PO₂ is 385 mm Hg. Which of the following is the most likely cause of this patient's hypoxemia?",
    options: [
      { label: "A", text: "Anatomic right-to-left shunt" },
      { label: "B", text: "Decreased inspired oxygen tension" },
      { label: "C", text: "Diffusion impairment" },
      { label: "D", text: "Hypoventilation" },
      { label: "E", text: "Ventilation-perfusion mismatch" }
    ],
    answer: "E"
  },
  {
    id: "q76",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "During an experiment, investigators measure the oxygen-hemoglobin dissociation curve in blood samples obtained from the venous outflow of exercising skeletal muscle. Compared with the curve for arterial blood, the curve for blood from the exercising muscle is shifted to the right. Which of the following changes in the local environment best explains this shift?",
    options: [
      { label: "A", text: "Decreased 2,3-bisphosphoglycerate concentration" },
      { label: "B", text: "Decreased temperature" },
      { label: "C", text: "Increased PCO₂" },
      { label: "D", text: "Increased pH" }
    ],
    answer: "C"
  },
  {
    id: "q77",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics", "biochemistry"],
    stem: "A 41-year-old woman comes to the office because of a 2-year history of progressive shortness of breath with exertion. She has never smoked cigarettes. Temperature is 37.0°C (98.6°F), pulse is 82/min, respirations are 18/min, and blood pressure is 116/72 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 93%. Physical examination shows decreased breath sounds bilaterally and a prolonged expiratory phase. Pulmonary function testing shows a decreased FEV₁/FVC ratio, increased total lung capacity, and decreased diffusing capacity for carbon monoxide. A CT scan of the chest shows emphysematous changes that are most prominent at the lung bases. Serum AST and ALT activities are increased. Which of the following best explains the destruction of alveolar walls in this patient?",
    options: [
      { label: "A", text: "Autoantibodies against basement membrane collagen" },
      { label: "B", text: "Deficiency of a neutrophil elastase inhibitor" },
      { label: "C", text: "Granulomatous inflammation of the interstitium" },
      { label: "D", text: "Impaired mucociliary clearance of the airways" },
      { label: "E", text: "Repeated aspiration of gastric contents" }
    ],
    answer: "B"
  },
  {
    id: "q78",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 54-year-old woman comes to the office because of a 2-month history of increasing abdominal girth and swelling of both legs. She has a 5-year history of cirrhosis caused by chronic hepatitis C. She has not seen a physician during the past year and takes no medications. She does not drink alcohol. Physical examination shows scleral icterus and spider angiomata over the chest. The abdomen is distended, and there is shifting dullness. There is pitting edema to the knees bilaterally. Serum sodium concentration is 128 mEq/L. Compared with a healthy person, this patient is most likely to have which of the following sets of findings?",
    optionHeaders: ["Effective Arterial Blood Volume", "Plasma Renin Activity", "Urine Sodium"],
    options: [
      { label: "A", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "D", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "E", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q79",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 67-year-old man is admitted to the hospital because of a 3-day history of lethargy and nausea. Small cell carcinoma of the lung was diagnosed 1 month ago. He takes no medications. He has smoked one pack of cigarettes daily for 45 years. He is drowsy but arousable and is oriented to person and place only. Vital signs are within normal limits. Physical examination shows moist mucous membranes and normal skin turgor. There is no jugular venous distention or peripheral edema. Laboratory studies show:\n\nSerum Na⁺: 118 mEq/L\nSerum osmolality: 248 mOsmol/kg H₂O\nUrine osmolality: 540 mOsmol/kg H₂O\nUrine Na⁺: 62 mEq/L\n\nSerum cortisol and thyroid-stimulating hormone concentrations are within the reference ranges. Which of the following best explains these findings?",
    options: [
      { label: "A", text: "Excessive free water intake" },
      { label: "B", text: "Extrarenal loss of sodium" },
      { label: "C", text: "Inappropriate secretion of antidiuretic hormone" },
      { label: "D", text: "Osmotic diuresis caused by hyperglycemia" },
      { label: "E", text: "Renal resistance to antidiuretic hormone" }
    ],
    answer: "C"
  },
  {
    id: "q80",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An investigator is studying the mechanism by which the kidney concentrates urine in an experimental animal. Selective inhibition of active solute transport in the thick ascending limb of the loop of Henle abolishes the corticopapillary osmotic gradient. Which of the following best describes the role of this segment in generating the gradient?",
    options: [
      { label: "A", text: "Antidiuretic hormone–induced insertion of aquaporin-2" },
      { label: "B", text: "Osmotic equilibration of water with the interstitium" },
      { label: "C", text: "Reabsorption of solute without water" },
      { label: "D", text: "Reabsorption of water without solute" },
      { label: "E", text: "Secretion of urea into the tubular lumen" }
    ],
    answer: "C"
  },
  {
    id: "q81",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 17-year-old girl is brought to the office by her mother because of a 10-day history of dry cough, low-grade fever, and headache. Several of her classmates have had a similar illness during the past month. She has no history of serious illness and takes no medications. Temperature is 37.9°C (100.2°F). Physical examination shows scattered crackles at both lung bases. A chest x-ray shows bilateral interstitial infiltrates that are more extensive than expected from the examination findings. Cold agglutinin titer is increased. Gram stain of sputum shows numerous neutrophils but no organisms. The absence of which of the following structures in the causal organism best explains both the Gram stain result and the organism's resistance to β-lactam antibiotics?",
    options: [
      { label: "A", text: "Cell wall peptidoglycan" },
      { label: "B", text: "Cytoplasmic membrane sterols" },
      { label: "C", text: "Outer membrane lipopolysaccharide" },
      { label: "D", text: "Polysaccharide capsule" },
      { label: "E", text: "Surface adhesin proteins" }
    ],
    answer: "A"
  },
  {
    id: "q82",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 58-year-old woman comes to the emergency department 1 hour after the sudden onset of shortness of breath and sharp chest pain that worsens when she takes a deep breath. Six days ago, she underwent right total knee arthroplasty for osteoarthritis. She has hypertension treated with lisinopril. She does not smoke cigarettes. Temperature is 37.4°C (99.3°F), pulse is 116/min, respirations are 26/min, and blood pressure is 126/78 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 89%. The lungs are clear to auscultation. A chest x-ray shows no abnormalities. ECG shows sinus tachycardia. Which of the following is the most likely cause of this patient's shortness of breath?",
    options: [
      { label: "A", text: "Acute myocardial infarction" },
      { label: "B", text: "Aortic dissection" },
      { label: "C", text: "Community-acquired pneumonia" },
      { label: "D", text: "Costochondritis" },
      { label: "E", text: "Pericarditis" },
      { label: "F", text: "Pulmonary embolism" },
      { label: "G", text: "Spontaneous pneumothorax" }
    ],
    answer: "F"
  },
  {
    id: "q83",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 17-year-old girl comes to the office because of a 2-day history of fever, right flank pain, and nausea. During the 3 days before these symptoms began, she had burning with urination and urinary frequency. She has no history of serious illness and takes no medications. She is sexually active with one male partner, and they use condoms consistently. Temperature is 38.8°C (101.8°F), pulse is 108/min, respirations are 18/min, and blood pressure is 112/68 mm Hg. Physical examination shows right costovertebral angle tenderness. The abdomen is soft, and there is mild suprapubic tenderness. Urinalysis shows numerous leukocytes and leukocyte casts. A Gram stain of the urine shows gram-negative rods. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Acute cystitis" },
      { label: "B", text: "Acute interstitial nephritis" },
      { label: "C", text: "Acute pyelonephritis" },
      { label: "D", text: "Nephrolithiasis" },
      { label: "E", text: "Urethritis" }
    ],
    answer: "C"
  },
  {
    id: "q84",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 23-year-old man comes to the emergency department because of a 2-day history of coughing up blood. He has also noticed that his urine is dark. He has no history of serious illness and takes no medications. He has smoked one pack of cigarettes daily for 5 years. Blood pressure is 152/94 mm Hg. Physical examination shows crackles over both lung fields. Serum creatinine concentration is 3.1 mg/dL. Urinalysis shows dysmorphic erythrocytes and erythrocyte casts. A chest x-ray shows bilateral alveolar opacities. A kidney biopsy specimen shows crescentic glomerulonephritis; immunofluorescence shows linear deposition of IgG along the glomerular basement membrane. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Goodpasture syndrome" },
      { label: "B", text: "Granulomatosis with polyangiitis" },
      { label: "C", text: "IgA nephropathy" },
      { label: "D", text: "Lupus nephritis" },
      { label: "E", text: "Postinfectious glomerulonephritis" }
    ],
    answer: "A"
  },
  {
    id: "q85",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 48-year-old woman comes to the office because of a 3-month history of burning upper abdominal pain that improves after eating. The pain sometimes awakens her at night. She has not had vomiting, weight loss, or black stools. She has no history of serious illness and takes no medications. She does not smoke cigarettes or drink alcohol. Vital signs are within normal limits. Physical examination shows mild epigastric tenderness. Test of the stool for occult blood is negative. Upper endoscopy shows a 1-cm ulcer in the duodenal bulb. A biopsy specimen of the gastric antrum shows curved gram-negative rods within the surface mucus. Which of the following properties of this organism most directly allows it to survive in the gastric lumen?",
    options: [
      { label: "A", text: "Formation of endospores" },
      { label: "B", text: "Hydrolysis of urea" },
      { label: "C", text: "Intracellular survival in parietal cells" },
      { label: "D", text: "Production of heat-labile enterotoxin" },
      { label: "E", text: "Secretion of IgA protease" }
    ],
    answer: "B"
  },
  {
    id: "q86",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 57-year-old man is brought to the emergency department 1 hour after he vomited a large amount of bright red blood. He has a 3-year history of alcohol-associated cirrhosis and takes no medications. He drinks 12 beers daily. Temperature is 36.8°C (98.2°F), pulse is 118/min, respirations are 22/min, and blood pressure is 94/58 mm Hg. Physical examination shows jaundice, gynecomastia, and palmar erythema. The abdomen is protuberant with a fluid wave, and the spleen tip is palpated 3 cm below the left costal margin. After fluid resuscitation, upper endoscopy shows bleeding varices in the distal esophagus. This patient's varices most likely developed at a portosystemic anastomosis between which of the following pairs of vessels?",
    options: [
      { label: "A", text: "Inferior mesenteric vein and inferior vena cava" },
      { label: "B", text: "Left gastric and azygos veins" },
      { label: "C", text: "Middle rectal and superior rectal veins" },
      { label: "D", text: "Paraumbilical and superficial epigastric veins" },
      { label: "E", text: "Splenic and left renal veins" }
    ],
    answer: "B"
  },
  {
    id: "q87",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics"],
    stem: "A 17-year-old boy is brought to the office by his mother because of a 3-day history of fever, muscle aches, and cough. This morning, she noticed that his eyes appeared yellow. He has eaten very little since the illness began. He has had similar mild yellowing of the eyes during previous illnesses and after fasting; each episode resolved without treatment. He takes no medications. Temperature is 38.3°C (100.9°F). Physical examination shows scleral icterus. The liver and spleen are not palpable. Laboratory studies show:\n\nHemoglobin: 14.6 g/dL\nBilirubin (total): 3.1 mg/dL\nBilirubin (direct): 0.3 mg/dL\nAST: 22 U/L\nALT: 24 U/L\nAlkaline phosphatase: 112 U/L\n\nReduced activity of which of the following best explains these findings?",
    options: [
      { label: "A", text: "Canalicular multidrug resistance–associated protein 2" },
      { label: "B", text: "Hepatic UDP-glucuronosyltransferase" },
      { label: "C", text: "Intestinal β-glucuronidase" },
      { label: "D", text: "Reticuloendothelial heme oxygenase" },
      { label: "E", text: "Sinusoidal organic anion transporting polypeptide" }
    ],
    answer: "B"
  },
  {
    id: "q88",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A physiologist infuses a lipid-rich solution into the duodenum of a healthy volunteer and measures the plasma concentration of a circulating peptide over the following 40 minutes. The results are shown. The rise in this peptide is followed by gallbladder contraction and increased pancreatic enzyme secretion. Which of the following hormones was most likely measured?",
    stemBlocks: [
      {"type":"paragraph","text":"A physiologist infuses a lipid-rich solution into the duodenum of a healthy volunteer and measures the plasma concentration of a circulating peptide over the following 40 minutes. The results are shown."},
      {"type":"chart","variant":"line","title":"Plasma peptide concentration after duodenal lipid infusion","labels":["0","10","20","30","40"],"values":[2,9,14,11,6],"caption":"Plasma peptide concentration (vertical axis) by minutes after the infusion (horizontal axis)"},
      {"type":"paragraph","text":"The rise in this peptide is followed by gallbladder contraction and increased pancreatic enzyme secretion. Which of the following hormones was most likely measured?"}
    ],
    options: [
      { label: "A", text: "Cholecystokinin" },
      { label: "B", text: "Gastrin" },
      { label: "C", text: "Secretin" },
      { label: "D", text: "Somatostatin" }
    ],
    answer: "A"
  },
  {
    id: "q89",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 63-year-old woman comes to the office because of a 3-month history of fatigue. Four years ago, she underwent total gastrectomy for gastric adenocarcinoma. She has not returned for follow-up examinations during the past 3 years and takes no medications or supplements. She eats a balanced diet that includes meat, dairy products, and green vegetables. She does not drink alcohol. Physical examination shows pale conjunctivae and a smooth, red tongue. Vibration sense is decreased in both feet. Laboratory studies show a hemoglobin concentration of 9.4 g/dL and a mean corpuscular volume of 112 μm³. Which of the following is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Impaired duodenal absorption of folate" },
      { label: "B", text: "Impaired hepatic storage of fat-soluble vitamins" },
      { label: "C", text: "Impaired reduction of dietary iron" },
      { label: "D", text: "Loss of intrinsic factor secretion" },
      { label: "E", text: "Loss of pepsinogen secretion" }
    ],
    answer: "D"
  },
  {
    id: "q90",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "An 18-year-old man comes to the emergency department because of a 14-hour history of abdominal pain. The pain began around the umbilicus and has since moved to the right lower quadrant. He has vomited twice and has had no appetite since the pain began. He has not had diarrhea or pain with urination. He has no history of serious illness and takes no medications. Temperature is 38.1°C (100.6°F), pulse is 98/min, respirations are 18/min, and blood pressure is 124/76 mm Hg. Abdominal examination shows tenderness at a point two-thirds of the distance from the umbilicus to the right anterior superior iliac spine, with guarding and rebound tenderness. Bowel sounds are decreased. Leukocyte count is 15,200/mm³. Which of the following is the most likely cause of this patient's pain?",
    options: [
      { label: "A", text: "Acute appendicitis" },
      { label: "B", text: "Acute cholecystitis" },
      { label: "C", text: "Acute diverticulitis" },
      { label: "D", text: "Meckel diverticulitis" },
      { label: "E", text: "Mesenteric adenitis" },
      { label: "F", text: "Ureteral colic" }
    ],
    answer: "A"
  },
  {
    id: "q91",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "A 45-year-old woman comes to the office for a follow-up examination. Hashimoto thyroiditis was diagnosed 2 years ago after she developed fatigue, constipation, and a 4.5-kg (10-lb) weight gain. Her symptoms have resolved with levothyroxine therapy. Vital signs are within normal limits. Physical examination shows a firm, nontender, diffusely enlarged thyroid gland. Serum studies at the time of diagnosis showed antibodies directed against a protein of the thyroid follicular cell. This protein is normally required for both the oxidation of iodide and its attachment to tyrosine residues on thyroglobulin. This patient's antibodies are most likely directed against which of the following?",
    options: [
      { label: "A", text: "5′-Deiodinase" },
      { label: "B", text: "Sodium-iodide symporter" },
      { label: "C", text: "Thyroid peroxidase" },
      { label: "D", text: "Thyroid-stimulating hormone receptor" },
      { label: "E", text: "Thyroxine-binding globulin" }
    ],
    answer: "C"
  },
  {
    id: "q92",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry", "histology-cell-biology"],
    stem: "Investigators are studying glucose uptake in skeletal muscle before and after administration of insulin. Binding of insulin to its receptor initiates a signaling cascade that increases glucose entry into the cells within minutes and does not require new protein synthesis. Which of the following best explains this rapid increase?",
    options: [
      { label: "A", text: "Increased expression of sodium-glucose cotransporter 2" },
      { label: "B", text: "Increased transcription of the hexokinase gene" },
      { label: "C", text: "Intracellular trapping of glucose by phosphorylation" },
      { label: "D", text: "Opening of ligand-gated glucose channels" },
      { label: "E", text: "Translocation of GLUT4 to the plasma membrane" }
    ],
    answer: "E"
  },
  {
    id: "q93",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 24-year-old woman participates in a study of the menstrual cycle. Menses occur at regular 28-day intervals. She takes no medications. Serum hormone concentrations are measured daily during one cycle. On day 13, estradiol concentration is markedly increased, and concentrations of luteinizing hormone and follicle-stimulating hormone are increasing sharply. Which of the following best explains the gonadotropin surge at this point in the cycle?",
    options: [
      { label: "A", text: "Estradiol-mediated positive feedback on the pituitary" },
      { label: "B", text: "Increased hepatic clearance of gonadotropins" },
      { label: "C", text: "Loss of progesterone-mediated negative feedback" },
      { label: "D", text: "Stimulation of pituitary gonadotropes by inhibin B" },
      { label: "E", text: "Withdrawal of estradiol-mediated negative feedback" }
    ],
    answer: "A"
  },
  {
    id: "q94",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "gross-anatomy-embryology", "genetics"],
    stem: "A newborn is evaluated in the nursery because of ambiguous external genitalia. The newborn was delivered at term after an uncomplicated pregnancy. Physical examination shows a small phallus and a blind-ending perineal opening. Testes are palpable in both inguinal canals. Karyotype is 46,XY. Pelvic ultrasonography shows no müllerian structures. Serum electrolyte concentrations are within the reference ranges. Serum testosterone concentration is within the reference range for age, and the ratio of testosterone to dihydrotestosterone is increased. At a follow-up examination at the age of 14 years, the phallus has enlarged and the voice has deepened. The most likely cause of these findings is a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "Aromatase" },
      { label: "B", text: "17α-Hydroxylase" },
      { label: "C", text: "21-Hydroxylase" },
      { label: "D", text: "17β-Hydroxysteroid dehydrogenase" },
      { label: "E", text: "Placental sulfatase" },
      { label: "F", text: "5α-Reductase" }
    ],
    answer: "F"
  },
  {
    id: "q95",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 25-year-old man participates in a study of renal physiology. He receives an intravenous infusion of parathyroid hormone, and the renal response is measured. Which of the following sets of changes is most likely to occur in this man?",
    optionHeaders: ["Calcium Reabsorption", "Phosphate Reabsorption", "1,25-Dihydroxycholecalciferol Synthesis"],
    options: [
      { label: "A", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "B", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "C", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "D", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "E", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "F", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q96",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "pathology"],
    stem: "A 6-day-old female newborn is brought to the emergency department by her parents because of a 1-day history of vomiting, poor feeding, and lethargy. She was born at home at term after an uncomplicated pregnancy. She appears lethargic. Temperature is 36.7°C (98.1°F), pulse is 176/min, respirations are 56/min, and blood pressure is 54/30 mm Hg. Physical examination shows dry mucous membranes, a sunken anterior fontanelle, clitoromegaly, and fusion of the labioscrotal folds. No gonads are palpable. Karyotype is 46,XX. Serum studies show:\n\nNa⁺: 122 mEq/L\nK⁺: 6.9 mEq/L\n17-Hydroxyprogesterone: markedly increased\n\nThe most likely cause of these findings is a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "Aldosterone synthase" },
      { label: "B", text: "11β-Hydroxylase" },
      { label: "C", text: "17α-Hydroxylase" },
      { label: "D", text: "21-Hydroxylase" },
      { label: "E", text: "3β-Hydroxysteroid dehydrogenase" },
      { label: "F", text: "5α-Reductase" }
    ],
    answer: "D"
  },
  {
    id: "q97",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "Two days after undergoing total abdominal hysterectomy for symptomatic leiomyomata uteri, a 46-year-old woman has right flank pain and fever. During the operation, brisk bleeding lateral to the cervix required rapid clamping of tissue near the uterine artery. She has no history of serious illness. Temperature is 38.3°C (100.9°F). Physical examination shows right costovertebral angle tenderness. The abdominal incision is clean and dry, and there is no surrounding erythema. Serum creatinine concentration is 0.9 mg/dL. Renal ultrasonography shows right-sided hydronephrosis. Which of the following structures was most likely injured during the operation?",
    options: [
      { label: "A", text: "Internal iliac artery" },
      { label: "B", text: "Obturator nerve" },
      { label: "C", text: "Ovarian vein" },
      { label: "D", text: "Round ligament of the uterus" },
      { label: "E", text: "Ureter" }
    ],
    answer: "E"
  },
  {
    id: "q98",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 27-year-old woman comes to the office because she had a positive home pregnancy test this morning. Her menstrual period is 12 days late; menses previously occurred at regular 28-day intervals. She has been trying to conceive for 4 months. She has no history of serious illness, and her only medication is a prenatal vitamin. Vital signs are within normal limits. Physical examination shows no abnormalities. A urine pregnancy test in the office is positive. This test detects a glycoprotein hormone secreted by the syncytiotrophoblast. Which of the following best describes the principal function of this hormone in early pregnancy?",
    options: [
      { label: "A", text: "Decidualization of the endometrial stroma" },
      { label: "B", text: "Development of maternal mammary alveoli" },
      { label: "C", text: "Maintenance of the corpus luteum" },
      { label: "D", text: "Maturation of the fetal lungs" },
      { label: "E", text: "Suppression of maternal thyroid hormone production" }
    ],
    answer: "C"
  },
  {
    id: "q99",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 44-year-old woman comes to the office because her wedding ring and shoes no longer fit. She says that her facial features have become coarser during the past 5 years. She has also had increased sweating and frequent headaches. She has no history of serious illness and takes no medications. Physical examination shows prominent supraorbital ridges, an enlarged tongue, and widely spaced teeth. The hands and feet are large with thickened soft tissue. Serum growth hormone concentration is not suppressed after an oral glucose load. The growth-promoting effects of growth hormone on this patient's peripheral tissues are most likely mediated by increased hepatic production of which of the following?",
    options: [
      { label: "A", text: "Corticosteroid-binding globulin" },
      { label: "B", text: "Growth hormone–releasing hormone" },
      { label: "C", text: "Insulin-like growth factor 1" },
      { label: "D", text: "Sex hormone-binding globulin" },
      { label: "E", text: "Somatostatin" }
    ],
    answer: "C"
  },
  {
    id: "q100",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 14-year-old boy is brought to the emergency department by his father because of a 3-week history of increasing thirst and frequent urination. He has had a 5-kg (11-lb) weight loss during this period. He has vomited twice today. He has no history of serious illness and takes no medications. He is at the 50th percentile for height and 20th percentile for weight. Temperature is 37.0°C (98.6°F), pulse is 116/min, respirations are 28/min, and blood pressure is 102/64 mm Hg. Physical examination shows dry mucous membranes and deep, rapid respirations. Laboratory studies show:\n\nSerum glucose: 486 mg/dL\nSerum HCO₃⁻: 11 mEq/L\nSerum C-peptide: 0.2 ng/mL (N=0.8–3.1)\nUrine ketones: 3+\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Hyperosmolar hyperglycemic state" },
      { label: "B", text: "Maturity-onset diabetes of the young" },
      { label: "C", text: "Starvation ketosis" },
      { label: "D", text: "Type 1 diabetes mellitus" },
      { label: "E", text: "Type 2 diabetes mellitus" }
    ],
    answer: "D"
  },
  {
    id: "q101",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 26-year-old woman comes to the emergency department because of a 6-hour history of right lower abdominal pain and light vaginal bleeding. Her last menstrual period was 7 weeks ago. She has no history of serious illness and takes no medications. Temperature is 37.1°C (98.8°F), pulse is 104/min, respirations are 18/min, and blood pressure is 104/64 mm Hg. Abdominal examination shows right lower quadrant tenderness. Pelvic examination shows a small amount of dark blood in the vaginal vault, a closed cervical os, and right adnexal tenderness. Serum β-human chorionic gonadotropin concentration is 3100 mIU/mL. Transvaginal ultrasonography shows no intrauterine gestational sac, a 3-cm right adnexal mass, and free fluid in the pelvis. Which of the following is the most likely cause of this patient's pain?",
    options: [
      { label: "A", text: "Acute appendicitis" },
      { label: "B", text: "Complete hydatidiform mole" },
      { label: "C", text: "Ectopic pregnancy" },
      { label: "D", text: "Ovarian torsion" },
      { label: "E", text: "Pelvic inflammatory disease" },
      { label: "F", text: "Ruptured corpus luteum cyst" },
      { label: "G", text: "Threatened abortion" }
    ],
    answer: "C"
  },
  {
    id: "q102",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 61-year-old woman comes to the office because of a 6-month history of constipation and mild fatigue. She has hypertension treated with amlodipine. She takes no other medications. Vital signs are within normal limits. Physical examination shows no abnormalities. Laboratory studies show:\n\nSerum calcium: 11.6 mg/dL\nSerum phosphorus: 2.3 mg/dL\nSerum creatinine: 0.8 mg/dL\nSerum intact parathyroid hormone: 92 pg/mL (N=10–65)\nUrine calcium excretion (24-hour): increased\n\nWhich of the following is the most likely cause of this patient's hypercalcemia?",
    options: [
      { label: "A", text: "Familial hypocalciuric hypercalcemia" },
      { label: "B", text: "Humoral hypercalcemia of malignancy" },
      { label: "C", text: "Hypervitaminosis D" },
      { label: "D", text: "Milk-alkali syndrome" },
      { label: "E", text: "Primary hyperparathyroidism" }
    ],
    answer: "E"
  },
  {
    id: "q103",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry"],
    stem: "A 52-year-old man is brought to the emergency department by his brother because of a 2-day history of confusion. He has alcohol use disorder and has drunk 1 pint of vodka daily for 15 years. His brother says that he has eaten very little during the past month. He takes no medications. He is oriented to person but not to place or time. Temperature is 36.7°C (98.1°F), pulse is 96/min, respirations are 16/min, and blood pressure is 112/70 mm Hg. Physical examination shows horizontal nystagmus and bilateral lateral rectus palsy. His gait is broad-based and unsteady. An intravenous vitamin is administered before any glucose-containing fluids are given. This vitamin is a required cofactor for which of the following enzymes?",
    options: [
      { label: "A", text: "Glucose-6-phosphate dehydrogenase" },
      { label: "B", text: "Methionine synthase" },
      { label: "C", text: "Pyruvate carboxylase" },
      { label: "D", text: "Pyruvate dehydrogenase" },
      { label: "E", text: "Succinate dehydrogenase" }
    ],
    answer: "D"
  },
  {
    id: "q104",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A pathologist examines two areas of injured tissue in a biopsy specimen. In the first area, the cells are shrunken, the chromatin is condensed into dense masses, and the cells have fragmented into membrane-bound bodies; there is no inflammatory infiltrate. In the second area, the cells are swollen, the plasma membranes are ruptured, and neutrophils surround the area. Compared with the process in the second area, the process in the first area is best characterized by which of the following?",
    options: [
      { label: "A", text: "Early depletion of cellular ATP" },
      { label: "B", text: "Energy-dependent, regulated mechanism" },
      { label: "C", text: "Extracellular release of lysosomal enzymes" },
      { label: "D", text: "Requirement for an external toxic insult" },
      { label: "E", text: "Requirement for complement fixation" }
    ],
    answer: "B"
  },
  {
    id: "q105",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology", "biochemistry"],
    stem: "A 42-year-old man is brought to the emergency department 30 minutes after he was rescued from a house fire. He has a headache, nausea, and dizziness. He has no history of serious illness and takes no medications. He is confused. Temperature is 37.0°C (98.6°F), pulse is 114/min, respirations are 22/min, and blood pressure is 122/76 mm Hg. Physical examination shows pink skin. There are no burns, and the lungs are clear to auscultation. Carboxyhemoglobin concentration is 32%, and serum lactate concentration is increased. Compared with normal values, arterial blood studies obtained while this patient is breathing room air are most likely to show which of the following sets of findings?",
    optionHeaders: ["PO₂", "Oxyhemoglobin Saturation", "Oxygen Content"],
    options: [
      { label: "A", text: "Normal, Normal, Decreased", cells: ["Normal", "Normal", "Decreased"] },
      { label: "B", text: "Normal, Decreased, Decreased", cells: ["Normal", "Decreased", "Decreased"] },
      { label: "C", text: "Decreased, Normal, Normal", cells: ["Decreased", "Normal", "Normal"] },
      { label: "D", text: "Decreased, Normal, Decreased", cells: ["Decreased", "Normal", "Decreased"] },
      { label: "E", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "B"
  },
  {
    id: "q106",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "In an experimental animal model, investigators occlude a coronary artery for 20 minutes and then restore blood flow. Histologic examination shows that some myocytes that were viable at the end of the occlusion become necrotic after blood flow is restored. Which of the following best explains the additional injury that follows restoration of blood flow?",
    options: [
      { label: "A", text: "Continued anaerobic glycolysis" },
      { label: "B", text: "Depletion of intracellular glycogen" },
      { label: "C", text: "Generation of reactive oxygen species" },
      { label: "D", text: "Loss of collateral circulation" },
      { label: "E", text: "Washout of extracellular potassium" }
    ],
    answer: "C"
  },
  {
    id: "q107",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "histology-cell-biology"],
    stem: "A 2-year-old girl is brought to the clinic by her parents because they have noticed a white reflection in both of her pupils in recent photographs. She has no history of serious illness and receives no medications. Her father was treated for retinoblastoma of one eye during childhood. Vital signs are within normal limits. Ophthalmologic examination shows an absent red reflex and a retinal mass in each eye. Bilateral retinoblastoma is diagnosed. Molecular analysis of tumor tissue shows loss of function of both alleles of the RB1 gene; her peripheral blood leukocytes have one inactivated allele. Which of the following best explains the earlier onset and bilateral involvement in this patient compared with patients who have sporadic disease?",
    options: [
      { label: "A", text: "Genomic imprinting of the maternal allele" },
      { label: "B", text: "Germline gain-of-function mutation in a proto-oncogene" },
      { label: "C", text: "Inherited mutation requiring only one somatic event" },
      { label: "D", text: "Mitochondrial inheritance with heteroplasmy" },
      { label: "E", text: "Trinucleotide repeat expansion with anticipation" }
    ],
    answer: "C"
  },
  {
    id: "q108",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "genetics", "pathology"],
    stem: "A 31-year-old man comes to the emergency department because of a 5-hour history of swelling of the lips and tongue. During the past 2 years, he has had three similar episodes and two episodes of severe abdominal pain that resolved spontaneously within 3 days. He has not had itching or hives. He has no history of serious illness and takes no medications. His mother has had similar episodes. Vital signs are within normal limits. Physical examination shows nonpitting swelling of the lips and tongue without erythema. There is no stridor, and the lungs are clear to auscultation. Serum C4 concentration is decreased. Which of the following is the most likely cause of this patient's recurrent swelling?",
    options: [
      { label: "A", text: "ACE inhibitor–induced angioedema" },
      { label: "B", text: "Anaphylaxis" },
      { label: "C", text: "Chronic idiopathic urticaria" },
      { label: "D", text: "Hereditary angioedema" },
      { label: "E", text: "Mast cell activation syndrome" }
    ],
    answer: "D"
  },
  {
    id: "q109",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 3-year-old boy is brought to the office by his mother because of a 2-month history of irritability, abdominal pain, and constipation. He has no history of serious illness and receives no medications. He eats a varied diet. His hemoglobin concentration was 12.2 g/dL at the age of 12 months. The family lives in a house that was built in 1920. He is at the 40th percentile for height and 35th percentile for weight. Physical examination shows pale conjunctivae. The abdomen is soft and nontender, and there is no hepatosplenomegaly. Hemoglobin concentration is 9.1 g/dL, and mean corpuscular volume is 68 μm³. Serum ferritin concentration is within the reference range. A peripheral blood smear shows basophilic stippling of erythrocytes. Which of the following is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Anemia of chronic disease" },
      { label: "B", text: "Iron deficiency" },
      { label: "C", text: "Lead poisoning" },
      { label: "D", text: "Pyridoxine deficiency" },
      { label: "E", text: "β-Thalassemia minor" }
    ],
    answer: "C"
  },
  {
    id: "q110",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "pathology"],
    stem: "A 29-year-old woman comes to the office because of a 5-month history of fatigue, pain in the joints of her hands and knees, and a facial rash that worsens with sun exposure. She has no history of serious illness and takes no medications. Physical examination shows an erythematous rash over the cheeks and bridge of the nose that spares the nasolabial folds. There are two painless ulcers on the hard palate. The metacarpophalangeal joints and knees are tender to palpation; there are no deformities. Laboratory studies show:\n\nLeukocyte count: 3100/mm³\nPlatelet count: 96,000/mm³\nUrine protein: 2+\nAntinuclear antibody titer: 1:1280\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Dermatomyositis" },
      { label: "B", text: "Mixed connective tissue disease" },
      { label: "C", text: "Psoriatic arthritis" },
      { label: "D", text: "Rheumatoid arthritis" },
      { label: "E", text: "Rosacea" },
      { label: "F", text: "Systemic lupus erythematosus" },
      { label: "G", text: "Systemic sclerosis" }
    ],
    answer: "F"
  },
  {
    id: "q111",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "In a randomized trial of a new anticoagulant for stroke prevention, participants are followed for 2 years. The proportion of participants in each group who had a stroke is shown. Which of the following is the number of patients who must be treated for 2 years to prevent one stroke?",
    stemBlocks: [
      {"type":"paragraph","text":"In a randomized trial of a new anticoagulant for stroke prevention, participants are followed for 2 years. The proportion of participants in each group who had a stroke is shown."},
      {"type":"chart","title":"Participants with a stroke during 2 years of follow-up","labels":["Placebo: 12%","Anticoagulant: 8%"],"values":[12,8],"caption":"Participants who had a stroke during follow-up, by assigned group"},
      {"type":"paragraph","text":"Which of the following is the number of patients who must be treated for 2 years to prevent one stroke?"}
    ],
    options: [
      { label: "A", text: "4" },
      { label: "B", text: "8" },
      { label: "C", text: "12" },
      { label: "D", text: "25" },
      { label: "E", text: "33" },
      { label: "F", text: "50" }
    ],
    answer: "D"
  },
  {
    id: "q112",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A cohort study is conducted to assess the association between use of a medication and myocardial infarction. The relative risk of myocardial infarction among users of the medication compared with nonusers is 1.4 (95% confidence interval, 0.9 to 2.2). Which of the following is the most appropriate interpretation of this result?",
    options: [
      { label: "A", text: "Absolute risk increase of 40% among users" },
      { label: "B", text: "No statistically significant association" },
      { label: "C", text: "95% probability that the true relative risk is 1.4" },
      { label: "D", text: "Proof that the medication has no effect" },
      { label: "E", text: "Protective effect of the medication" }
    ],
    answer: "B"
  },
  {
    id: "q113",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators report that coffee drinking is associated with lung cancer. When the analysis is stratified by cigarette smoking status, the association is no longer present among either the smokers or the nonsmokers. Which of the following best describes the role of smoking in the original analysis?",
    options: [
      { label: "A", text: "Confounder" },
      { label: "B", text: "Effect modifier" },
      { label: "C", text: "Intermediate variable in the causal pathway" },
      { label: "D", text: "Random error" }
    ],
    answer: "A"
  },
  {
    id: "q114",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A new treatment for a chronic disease prolongs survival but does not cure the disease and has no effect on the development of new cases. Five years after the treatment is introduced, which of the following sets of changes in the frequency of the disease is most likely?",
    optionHeaders: ["Incidence", "Prevalence"],
    options: [
      { label: "A", text: "Increased, Increased", cells: ["Increased", "Increased"] },
      { label: "B", text: "Increased, No change", cells: ["Increased", "No change"] },
      { label: "C", text: "No change, Decreased", cells: ["No change", "Decreased"] },
      { label: "D", text: "No change, Increased", cells: ["No change", "Increased"] },
      { label: "E", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "F", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q115",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "An 82-year-old man who is hospitalized for pneumonia and hypoxemia becomes acutely disoriented and refuses further intravenous antibiotics. He says, \"The staff are trying to poison me.\" He has no advance directive. His daughter, with whom he lives, is at the bedside. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Accept the refusal and stop the antibiotics" },
      { label: "B", text: "Administer antibiotics covertly in the patient's food" },
      { label: "C", text: "Assess the patient's decision-making capacity" },
      { label: "D", text: "Discharge the patient against medical advice" },
      { label: "E", text: "Request emergency guardianship through the hospital attorney" }
    ],
    answer: "C"
  },
  {
    id: "q116",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A physician realizes that a 58-year-old man who is hospitalized for deep venous thrombosis received twice the intended dose of an anticoagulant because of a transcription error. The patient has had no bleeding and feels well. His hemoglobin concentration is unchanged from the previous day. He is unaware of the error. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Disclose the error to the patient and apologize" },
      { label: "B", text: "Document the error without informing the patient" },
      { label: "C", text: "Inform the patient only if bleeding occurs" },
      { label: "D", text: "Inform the patient's family instead of the patient" },
      { label: "E", text: "Refer the decision about disclosure to risk management" }
    ],
    answer: "A"
  },
  {
    id: "q117",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 48-year-old man comes to the office for a follow-up examination for hypertension. He has smoked one pack of cigarettes daily for 30 years. When the physician asks about his smoking, the patient says, \"I know I should quit, but honestly I enjoy it, and it's the only thing that gets me through the workday.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Do you understand that smoking is the leading preventable cause of death?\"" },
      { label: "B", text: "\"I'd like you to set a quit date before you leave today.\"" },
      { label: "C", text: "\"Let me show you what your lungs will look like in 10 years.\"" },
      { label: "D", text: "\"We can talk about it once your blood pressure is under control.\"" },
      { label: "E", text: "\"What do you think might be better for you if you stopped smoking?\"" }
    ],
    answer: "E"
  },
  {
    id: "q118",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 16-year-old girl comes to the office alone and requests testing for sexually transmitted infections. She is sexually active and asks that her parents not be told about the visit. She has no symptoms and appears to understand what the testing involves. State law permits minors to consent to the diagnosis and treatment of sexually transmitted infections. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Perform testing and discuss confidentiality with her" },
      { label: "B", text: "Perform testing and inform her parents of the results" },
      { label: "C", text: "Perform testing only if she agrees to tell her parents" },
      { label: "D", text: "Require parental consent before testing" }
    ],
    answer: "A"
  },
  {
    id: "q119",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 39-year-old woman comes to the office because of a 3-day history of low back pain. She has had no fever or weight loss and has no history of cancer. Neurologic examination shows no abnormalities. She says, \"I would like an MRI. A relative of mine was just found to have a tumor in her spine.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"An MRI is not indicated for back pain like yours.\"" },
      { label: "B", text: "\"I will order the MRI so that you can stop worrying.\"" },
      { label: "C", text: "\"What worries you most about your back pain?\"" },
      { label: "D", text: "\"Would you be willing to have an x-ray of your back instead?\"" },
      { label: "E", text: "\"Your insurance is unlikely to pay for an MRI.\"" }
    ],
    answer: "C"
  },
  {
    id: "q120",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 71-year-old woman with advanced dementia is admitted to the hospital because of aspiration pneumonia and respiratory failure. She has no written advance directive. Her husband says, \"She told me many times that she would never want to be kept alive on a breathing machine.\" Her son disagrees and says, \"I want everything done.\" Which of the following should most directly guide the decision about mechanical ventilation?",
    options: [
      { label: "A", text: "Consensus of the hospital ethics committee" },
      { label: "B", text: "Judgment of the treating team about her best interests" },
      { label: "C", text: "Order of the legal next-of-kin hierarchy" },
      { label: "D", text: "Preference of the family member most involved in her care" },
      { label: "E", text: "Previously expressed wishes of the patient" }
    ],
    answer: "E"
  },
  {
    id: "q121",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An 82-year-old man comes to the office for a routine health maintenance examination. He feels well and walks 2 miles daily. He has no history of serious illness and takes no medications. He has never smoked cigarettes. Vital signs are within normal limits. Physical examination shows no abnormalities. Compared with his values at age 30 years, pulmonary function testing in this patient is most likely to show which of the following sets of findings?",
    optionHeaders: ["FEV₁", "Residual Volume", "Total Lung Capacity"],
    options: [
      { label: "A", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "B", text: "Decreased, Increased, No change", cells: ["Decreased", "Increased", "No change"] },
      { label: "C", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] },
      { label: "D", text: "No change, No change, No change", cells: ["No change", "No change", "No change"] },
      { label: "E", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] }
    ],
    answer: "B"
  },
  {
    id: "q122",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 5-day-old male newborn is brought to the emergency department by his parents because of a 1-day history of bleeding from the umbilical stump and blood in the stool. He was born at home at term after an uncomplicated pregnancy. He has been exclusively breast-fed and received no medications after delivery. There is no family history of bleeding disorders. He appears alert. Temperature is 37.0°C (98.6°F), pulse is 144/min, respirations are 44/min, and blood pressure is 72/46 mm Hg. Physical examination shows oozing of blood from the umbilical stump and no other abnormalities. Laboratory studies show prolonged prothrombin and activated partial thromboplastin times; platelet count is within the reference range. This patient most likely has a deficiency of a nutrient that is required for which of the following reactions?",
    options: [
      { label: "A", text: "γ-Carboxylation of glutamate residues" },
      { label: "B", text: "Hydroxylation of proline residues" },
      { label: "C", text: "Reduction of ferric iron" },
      { label: "D", text: "Transamination of amino acids" },
      { label: "E", text: "Transfer of one-carbon units" }
    ],
    answer: "A"
  },
  {
    id: "q123",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 47-year-old man comes to the clinic because of a 2-month history of fatigue and a sore tongue. He has alcohol use disorder. He eats one meal daily, usually canned soup, and no fresh fruits or vegetables. He takes no medications. Physical examination shows pale conjunctivae and a smooth, red tongue. Neurologic examination shows no abnormalities. Laboratory studies show:\n\nHemoglobin: 8.9 g/dL\nMean corpuscular volume: 112 μm³\nSerum methylmalonic acid: 190 nmol/L (N=70–270)\nSerum total homocysteine: 42 μmol/L (N=5–15)\n\nWhich of the following is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Cobalamin deficiency" },
      { label: "B", text: "Folate deficiency" },
      { label: "C", text: "Iron deficiency" },
      { label: "D", text: "Orotic aciduria" },
      { label: "E", text: "Pyridoxine deficiency" },
      { label: "F", text: "Thiamine deficiency" }
    ],
    answer: "B"
  },
  {
    id: "q124",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 9-year-old girl with sickle cell disease is brought to the emergency department by her mother because of a 3-day history of worsening fatigue and pallor. Two weeks ago, her younger brother had a fever and bright red cheeks. Her only medication is folic acid. Temperature is 37.2°C (99.0°F), pulse is 128/min, respirations are 22/min, and blood pressure is 96/58 mm Hg. Physical examination shows pale conjunctivae and a grade 2/6 systolic ejection murmur. The spleen is not palpable. Her hemoglobin concentration is 4.8 g/dL (baseline 8.5 g/dL), and reticulocyte count is 0.2%. Which of the following best describes the most likely causal organism?",
    options: [
      { label: "A", text: "Enveloped, double-stranded DNA virus" },
      { label: "B", text: "Enveloped, single-stranded RNA virus" },
      { label: "C", text: "Nonenveloped, double-stranded DNA virus" },
      { label: "D", text: "Nonenveloped, single-stranded DNA virus" },
      { label: "E", text: "Nonenveloped, single-stranded RNA virus" }
    ],
    answer: "D"
  },
  {
    id: "q125",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "gross-anatomy-embryology", "pathology"],
    stem: "A 34-year-old woman comes to the office because of a 4-month history of numbness and tingling in both feet and unsteadiness when walking in the dark. She has no history of serious illness and takes no medications or vitamin supplements. She has followed a strict vegan diet for 9 years. She does not drink alcohol. Neurologic examination shows decreased vibration and position sense in the toes; sensation to pinprick is intact. Romberg sign is present. Knee reflexes are brisk, and Babinski sign is present bilaterally. Degeneration of which of the following pairs of spinal cord structures best explains these findings?",
    options: [
      { label: "A", text: "Anterior horns and lateral corticospinal tracts" },
      { label: "B", text: "Dorsal columns and dorsal roots" },
      { label: "C", text: "Dorsal columns and lateral corticospinal tracts" },
      { label: "D", text: "Spinothalamic tracts and anterior horns" },
      { label: "E", text: "Spinothalamic tracts and lateral corticospinal tracts" }
    ],
    answer: "C"
  },
  {
    id: "q126",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences", "nutrition"],
    stem: "A 20-year-old woman is brought to the emergency department 30 minutes after she fainted at her dance studio. She says that several times a week for the past year, she has eaten very large amounts of food, felt unable to stop, and been \"disgusted\" with herself afterward. She takes no medications. BMI is 22 kg/m². Temperature is 36.8°C (98.2°F), pulse is 96/min, respirations are 14/min, and blood pressure is 98/60 mm Hg. Physical examination shows bilateral, nontender swelling at the angles of the jaw, erosion of the enamel on the lingual surfaces of the upper teeth, and calluses over the knuckles of the right hand. Serum studies show a potassium concentration of 2.9 mEq/L and a bicarbonate concentration of 34 mEq/L. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Anorexia nervosa, binge-eating/purging type" },
      { label: "B", text: "Avoidant/restrictive food intake disorder" },
      { label: "C", text: "Binge-eating disorder" },
      { label: "D", text: "Body dysmorphic disorder" },
      { label: "E", text: "Bulimia nervosa" }
    ],
    answer: "E"
  },
  {
    id: "q127",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pharmacology"],
    stem: "A 41-year-old man comes to the clinic because of a 3-week history of burning pain and numbness in both feet. Four months ago, he began multidrug treatment for pulmonary tuberculosis. He stopped taking the vitamin supplement that was prescribed with the treatment after 2 weeks. He has no history of diabetes mellitus and does not drink alcohol. Physical examination shows decreased sensation to pinprick in a stocking distribution and absent ankle reflexes. Muscle strength is normal. The drug most likely responsible for this adverse effect causes a functional deficiency of the cofactor for which of the following types of reactions?",
    options: [
      { label: "A", text: "Carboxylation of pyruvate" },
      { label: "B", text: "Hydroxylation of dopamine" },
      { label: "C", text: "Methylation of homocysteine" },
      { label: "D", text: "Oxidative decarboxylation of α-keto acids" },
      { label: "E", text: "Transamination of amino acids" }
    ],
    answer: "E"
  },
  {
    id: "q128",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "pathology"],
    stem: "A 68-year-old man is brought to the office by his daughter because of a 2-month history of bleeding gums and easy bruising. He lives alone, and his diet consists almost entirely of crackers and black coffee. He has no history of serious illness and takes no medications. He does not drink alcohol. Physical examination shows swollen, friable gingivae, perifollicular hemorrhages with corkscrew hairs on both legs, and a poorly healed laceration on the right shin. Platelet count and coagulation studies are within the reference ranges. Impairment of which of the following steps in collagen synthesis best explains these findings?",
    options: [
      { label: "A", text: "Cleavage of procollagen propeptides" },
      { label: "B", text: "Cross-linking of tropocollagen" },
      { label: "C", text: "Glycosylation of hydroxylysine residues" },
      { label: "D", text: "Hydroxylation of proline residues" },
      { label: "E", text: "Translation of collagen α-chains" }
    ],
    answer: "D"
  },
  {
    id: "q129",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 52-year-old woman comes to the clinic because of a 2-month history of rash, watery diarrhea, and forgetfulness. She recently arrived in the USA from a refugee camp, where her diet consisted almost entirely of maize porridge. She takes no medications and does not drink alcohol. Physical examination shows a sharply demarcated, hyperpigmented, scaling rash over the dorsal forearms and in a band around the neck. On mental status examination, she is oriented to person but not to place or time. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Biotin deficiency" },
      { label: "B", text: "Niacin deficiency" },
      { label: "C", text: "Porphyria cutanea tarda" },
      { label: "D", text: "Riboflavin deficiency" },
      { label: "E", text: "Vitamin A excess" },
      { label: "F", text: "Zinc deficiency" }
    ],
    answer: "B"
  },
  {
    id: "q130",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 44-year-old man comes to the office because of a 6-month history of progressive shortness of breath on exertion and swelling of his legs. He emigrated from rural Bolivia 12 years ago. As a child, he lived in a house with mud walls and a thatched roof. He has no history of hypertension and takes no medications. He does not smoke cigarettes or drink alcohol. Physical examination shows jugular venous distention, a laterally displaced apical impulse, and an S₃. There is 2+ pitting edema of both lower extremities. Echocardiography shows a dilated left ventricle with an apical aneurysm. The organism most likely responsible for this patient's condition is transmitted by which of the following?",
    options: [
      { label: "A", text: "Anopheles mosquito" },
      { label: "B", text: "Ixodes tick" },
      { label: "C", text: "Reduviid bug" },
      { label: "D", text: "Tsetse fly" },
      { label: "E", text: "Undercooked pork" }
    ],
    answer: "C"
  },
  {
    id: "q131",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 39-year-old man is brought to the emergency department because of a 2-week history of shortness of breath and swelling of both legs. For the past year, his diet has consisted almost entirely of polished white rice. He does not drink alcohol. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 112/min, respirations are 22/min, and blood pressure is 118/52 mm Hg. Physical examination shows warm extremities, bounding pulses, jugular venous distention, and pitting edema to the knees. Compared with a healthy person, hemodynamic studies in this patient are most likely to show which of the following sets of findings?",
    optionHeaders: ["Cardiac Output", "Systemic Vascular Resistance", "Mixed Venous Oxygen Saturation"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "D", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "B"
  },
  {
    id: "q132",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 36-year-old woman comes to the office 1 week after passing a kidney stone. This is her third kidney stone in 2 years. She has Crohn disease and underwent resection of 110 cm of the distal ileum 4 years ago. Since the operation, she has had bulky, greasy stools. Vital signs are within normal limits. Physical examination shows a well-healed abdominal scar and no other abnormalities. Analysis of the stone shows calcium oxalate. Serum calcium concentration is within the reference range. A 24-hour urine collection shows decreased calcium excretion. Which of the following best explains the formation of this patient's kidney stones?",
    options: [
      { label: "A", text: "Binding of intestinal calcium by fatty acids" },
      { label: "B", text: "Decreased renal tubular reabsorption of calcium" },
      { label: "C", text: "Increased bone resorption by parathyroid hormone" },
      { label: "D", text: "Increased intestinal calcium absorption by calcitriol" },
      { label: "E", text: "Urinary infection with urease-producing bacteria" }
    ],
    answer: "A"
  },
  {
    id: "q133",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 63-year-old man is admitted to the hospital because of a 3-day history of fever, dry cough, confusion, and watery diarrhea. One week ago, he returned from a conference at a hotel that has a large decorative fountain. He has smoked one pack of cigarettes daily for 40 years. Temperature is 39.8°C (103.6°F), pulse is 84/min, respirations are 22/min, and blood pressure is 128/76 mm Hg. Crackles are heard over the left lower lung field. Serum sodium concentration is 126 mEq/L. Chest x-ray shows a patchy infiltrate in the left lower lobe. A Gram stain of sputum shows many neutrophils and no organisms. Culture of the causal organism requires which of the following media?",
    options: [
      { label: "A", text: "Charcoal yeast extract agar" },
      { label: "B", text: "Chocolate agar with factors V and X" },
      { label: "C", text: "Eaton agar" },
      { label: "D", text: "Löwenstein-Jensen medium" },
      { label: "E", text: "Thayer-Martin agar" }
    ],
    answer: "A"
  },
  {
    id: "q134",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 4-year-old boy is brought to the office by his mother because of a 2-month history of difficulty seeing in dim light. He has had three episodes of pneumonia during the past 2 years. His mother says that his stools are bulky and foul-smelling and that they float. He is at the 25th percentile for height and 5th percentile for weight. Physical examination shows dry conjunctivae with foamy gray patches, nasal polyps, and digital clubbing. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Abetalipoproteinemia" },
      { label: "B", text: "Celiac disease" },
      { label: "C", text: "Cystic fibrosis" },
      { label: "D", text: "Primary ciliary dyskinesia" },
      { label: "E", text: "Selective IgA deficiency" }
    ],
    answer: "C"
  },
  {
    id: "q135",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 29-year-old woman comes to the office for a follow-up examination. Three months ago, she was diagnosed with iron deficiency anemia caused by heavy menstrual bleeding, and treatment with an oral iron supplement was begun. She takes the tablet each morning with her coffee. She has no other history of serious illness and takes no other medications. Her hemoglobin concentration today is 9.4 g/dL, unchanged from 3 months ago. The physician advises her to take the tablet with a glass of orange juice instead. Which of the following best explains how this change increases iron absorption?",
    options: [
      { label: "A", text: "Increased expression of basolateral ferroportin" },
      { label: "B", text: "Inhibition of hepatic hepcidin synthesis" },
      { label: "C", text: "Maintenance of iron in the ferrous state" },
      { label: "D", text: "Stimulation of intrinsic factor secretion" },
      { label: "E", text: "Upregulation of enterocyte transferrin receptors" }
    ],
    answer: "C"
  },
  {
    id: "q136",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 71-year-old woman who is hospitalized for treatment of osteomyelitis has fever, cramping abdominal pain, and profuse watery diarrhea on the ninth day of therapy with clindamycin. She has type 2 diabetes mellitus. Temperature is 38.6°C (101.5°F), pulse is 104/min, respirations are 18/min, and blood pressure is 108/64 mm Hg. Abdominal examination shows diffuse tenderness to palpation without rebound. Leukocyte count is 24,000/mm³. Sigmoidoscopy shows raised yellow-white plaques adherent to erythematous colonic mucosa. Which of the following is the most likely mechanism by which the causal organism damages the colonic epithelium?",
    options: [
      { label: "A", text: "ADP-ribosylation of elongation factor 2" },
      { label: "B", text: "Cleavage of 28S ribosomal RNA" },
      { label: "C", text: "Inactivation of Rho GTPases" },
      { label: "D", text: "Invasion of M cells" },
      { label: "E", text: "Persistent activation of Gs protein" }
    ],
    answer: "C"
  },
  {
    id: "q137",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "gross-anatomy-embryology"],
    stem: "A 28-year-old woman comes to the office for counseling because she wishes to become pregnant within the next year. She has epilepsy that has been well controlled with valproic acid; her last seizure was 3 years ago. She has no other history of serious illness and takes no other medications. Physical examination shows no abnormalities. The physician discusses changing her antiepileptic medication and recommends that she begin taking a high-dose vitamin supplement daily now. This supplement is intended primarily to decrease the risk for failure of which of the following embryologic processes?",
    options: [
      { label: "A", text: "Closure of the neuropores" },
      { label: "B", text: "Fusion of the maxillary and medial nasal prominences" },
      { label: "C", text: "Migration of neural crest cells to the colon" },
      { label: "D", text: "Rotation of the midgut" },
      { label: "E", text: "Septation of the truncus arteriosus" }
    ],
    answer: "A"
  },
  {
    id: "q138",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 31-year-old woman comes to a visiting clinic in a remote mountain village because of a 5-year history of a slowly enlarging swelling in the front of her neck. She has had no difficulty swallowing or breathing. Her diet consists of locally grown grains and vegetables, and salt in the region is not fortified. Many of her neighbors have similar swellings. Pulse is 72/min. Physical examination shows a diffusely enlarged, soft, nontender thyroid gland with no palpable nodules. Serum thyroxine concentration is at the lower limit of the reference range. Which of the following is the most direct cause of this patient's thyroid enlargement?",
    options: [
      { label: "A", text: "Granulomatous inflammation after viral infection" },
      { label: "B", text: "Increased pituitary secretion of thyrotropin" },
      { label: "C", text: "Lymphocytic infiltration with germinal centers" },
      { label: "D", text: "Monoclonal proliferation of follicular cells" },
      { label: "E", text: "Stimulating autoantibodies to the thyrotropin receptor" }
    ],
    answer: "B"
  },
  {
    id: "q139",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 33-year-old man comes to the office because of a 3-week history of intense thirst and urination every hour, day and night. One month ago, he sustained a basilar skull fracture in a motor vehicle collision. He has no other history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows dry mucous membranes. Laboratory studies show:\n\nSerum Na⁺: 146 mEq/L\nSerum glucose: 92 mg/dL\nUrine osmolality: 110 mOsmol/kg H₂O\n\nAfter 6 hours of water deprivation, urine osmolality is 125 mOsmol/kg H₂O; 1 hour after administration of desmopressin, it is 610 mOsmol/kg H₂O. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Central diabetes insipidus" },
      { label: "B", text: "Cerebral salt wasting" },
      { label: "C", text: "Nephrogenic diabetes insipidus" },
      { label: "D", text: "Primary polydipsia" },
      { label: "E", text: "Syndrome of inappropriate antidiuretic hormone secretion" },
      { label: "F", text: "Type 2 diabetes mellitus" }
    ],
    answer: "A"
  },
  {
    id: "q140",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology", "physiology"],
    stem: "A 3-year-old boy is brought to a rural clinic by his mother because of a 1-month history of swelling of his feet and abdomen. He was weaned 8 months ago when his sister was born, and his diet since then has consisted mainly of thin cassava gruel. He appears listless. Physical examination shows sparse, depigmented hair and patches of peeling skin. The abdomen is protuberant, and a smooth liver edge is palpated 5 cm below the right costal margin. There is pitting edema of both lower extremities. Which of the following best explains the enlargement of this patient's liver?",
    options: [
      { label: "A", text: "Accumulation of glycogen in hepatocytes" },
      { label: "B", text: "Decreased hepatic synthesis of apolipoproteins" },
      { label: "C", text: "Extramedullary hematopoiesis in hepatic sinusoids" },
      { label: "D", text: "Lymphocytic infiltration of portal tracts" },
      { label: "E", text: "Passive congestion of hepatic sinusoids" }
    ],
    answer: "B"
  },
  {
    id: "q141",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology"],
    stem: "A 46-year-old woman is evaluated in the hospital because of a 2-week history of rash. She has received total parenteral nutrition for 4 months since she underwent extensive resection of the small bowel, and part of the surgical incision has not healed. She says that the food she is allowed to taste has lost its flavor. Physical examination shows erythematous, scaling, crusted plaques around the mouth, nostrils, and anus. There is diffuse thinning of the scalp hair. A pharmacy review shows that the trace element additive was omitted from her infusions. A deficiency of which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Chromium" },
      { label: "B", text: "Copper" },
      { label: "C", text: "Iodine" },
      { label: "D", text: "Manganese" },
      { label: "E", text: "Selenium" },
      { label: "F", text: "Zinc" }
    ],
    answer: "F"
  },
  {
    id: "q142",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators conduct a randomized, placebo-controlled trial of a daily vitamin supplement for the prevention of hip fracture in 4000 older adults. During the 3-year study, 22% of participants assigned to the supplement stop taking it, and 9% of participants assigned to placebo begin taking the supplement on their own. The investigators analyze all participants according to the groups to which they were originally assigned. Which of the following is the principal reason for analyzing the data in this way?",
    options: [
      { label: "A", text: "Elimination of the need for blinding" },
      { label: "B", text: "Increase in the measured treatment effect" },
      { label: "C", text: "Measurement of efficacy among adherent participants" },
      { label: "D", text: "Preservation of prognostic balance between groups" },
      { label: "E", text: "Reduction in the required sample size" }
    ],
    answer: "D"
  },
  {
    id: "q143",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 2-month-old girl is brought to the office by her mother for a well-child examination. The infant is healthy, and physical examination shows no abnormalities. When the physician mentions the scheduled immunizations, the mother says, \"I'm not sure. I've been reading things online that scared me.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"Can you tell me what you have read that worries you?\"" },
      { label: "B", text: "\"I cannot continue to see your daughter if she is not immunized.\"" },
      { label: "C", text: "\"Most of what is written online about vaccines is wrong.\"" },
      { label: "D", text: "\"Vaccines are required for school, so she will need them eventually.\"" },
      { label: "E", text: "\"Would you prefer to skip them today and talk again at the next visit?\"" }
    ],
    answer: "A"
  },
  {
    id: "q144",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences", "nutrition"],
    stem: "A 45-year-old man comes to the office for a follow-up examination of hypertension. His only medication is lisinopril. During the past 2 years, his BMI has increased from 31 kg/m² to 34 kg/m². He has not mentioned his weight during this or previous visits. Blood pressure today is 148/92 mm Hg. The physician believes that weight loss and dietary change would improve his blood pressure. Which of the following is the most appropriate opening statement by the physician?",
    options: [
      { label: "A", text: "\"Have you thought about how your eating habits affect your family?\"" },
      { label: "B", text: "\"I am referring you to a dietitian, who will tell you what to eat.\"" },
      { label: "C", text: "\"Most people your size eat too much and move too little.\"" },
      { label: "D", text: "\"Would it be all right if we talked about your weight today?\"" },
      { label: "E", text: "\"You need to lose at least 30 pounds to improve your blood pressure.\"" }
    ],
    answer: "D"
  },
  {
    id: "q145",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 5-year-old girl is brought to the office by her father 2 weeks after the death of her grandmother, who lived with the family. He is concerned because the girl has asked several times when her grandmother will wake up and come home. She has been eating, sleeping, and playing normally. Vital signs are within normal limits. Physical examination shows no abnormalities. Which of the following best explains this patient's questions?",
    options: [
      { label: "A", text: "Adjustment disorder" },
      { label: "B", text: "Denial" },
      { label: "C", text: "Normal cognitive development" },
      { label: "D", text: "Prolonged grief disorder" },
      { label: "E", text: "Regression" }
    ],
    answer: "C"
  },
  {
    id: "q146",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 66-year-old man comes to the office for routine monitoring of warfarin therapy for atrial fibrillation. During the past year, his INR has been between 2.3 and 2.8; today, it is 1.4. He has taken every dose of warfarin and has started no new medications or herbal supplements. One month ago, he began eating a large spinach and kale salad every day. He does not drink alcohol. Pulse is 78/min and irregularly irregular, and blood pressure is 128/78 mm Hg. Which of the following best explains the change in this patient's INR?",
    options: [
      { label: "A", text: "Decreased intestinal absorption of warfarin" },
      { label: "B", text: "Displacement of warfarin from albumin" },
      { label: "C", text: "Increased availability of reduced vitamin K" },
      { label: "D", text: "Increased hepatic clearance of warfarin" },
      { label: "E", text: "Increased hepatic synthesis of antithrombin" }
    ],
    answer: "C"
  },
  {
    id: "q147",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "immunology", "microbiology"],
    stem: "A 24-year-old man is brought to the emergency department 6 hours after the onset of fever, confusion, and a spreading purple rash. He underwent splenectomy after a motorcycle collision 3 years ago and received no immunizations afterward. He takes no medications. Temperature is 39.6°C (103.3°F), pulse is 132/min, respirations are 28/min, and blood pressure is 74/40 mm Hg. Physical examination shows purpuric lesions over the trunk and extremities. Blood cultures grow lancet-shaped, gram-positive diplococci. Loss of which of the following splenic functions most directly accounts for this patient's susceptibility to this infection?",
    options: [
      { label: "A", text: "Antigen presentation to T lymphocytes" },
      { label: "B", text: "Clearance of opsonized bacteria by macrophages" },
      { label: "C", text: "Removal of senescent erythrocytes" },
      { label: "D", text: "Sequestration of circulating platelets" },
      { label: "E", text: "Synthesis of terminal complement components" }
    ],
    answer: "B"
  },
  {
    id: "q148",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 71-year-old woman comes to the office because of a 3-month history of low back pain and fatigue. She has no history of serious illness and takes no medications. Physical examination shows pale conjunctivae and tenderness to palpation over the lumbar spine. Laboratory studies show:\n\nHemoglobin: 9.6 g/dL\nSerum calcium: 11.9 mg/dL\nSerum creatinine: 2.1 mg/dL\nSerum total protein: 9.8 g/dL\nSerum albumin: 3.1 g/dL\n\nX-rays of the spine show multiple lytic lesions. A peripheral blood smear shows erythrocytes stacked in linear arrays. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Metastatic breast carcinoma" },
      { label: "B", text: "Multiple myeloma" },
      { label: "C", text: "Osteoporosis" },
      { label: "D", text: "Paget disease of bone" },
      { label: "E", text: "Primary hyperparathyroidism" },
      { label: "F", text: "Waldenström macroglobulinemia" }
    ],
    answer: "B"
  },
  {
    id: "q149",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 26-year-old man is brought to the emergency department 30 minutes after he was stabbed in the back. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 18/min, and blood pressure is 124/78 mm Hg. Physical examination shows a 2-cm stab wound near the midline of the midthoracic region of the back. Muscle strength and sensation in the upper extremities are normal. There is weakness and loss of vibration and position sense in the right lower extremity. Pain and temperature sensation are absent over the left side of the trunk and the left lower extremity, beginning two segments below the level of the wound. Which of the following best describes this patient's lesion?",
    options: [
      { label: "A", text: "Central lesion of the cervical cord" },
      { label: "B", text: "Complete transection of the thoracic cord" },
      { label: "C", text: "Left hemisection of the thoracic cord" },
      { label: "D", text: "Occlusion of the anterior spinal artery" },
      { label: "E", text: "Right hemisection of the thoracic cord" }
    ],
    answer: "E"
  },
  {
    id: "q150",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 67-year-old man comes to the office because of a 3-week history of nausea and light-headedness when he stands. He has Parkinson disease. Three weeks ago, he began taking levodopa alone, which a relative sent from abroad. His tremor has improved only slightly. Blood pressure is 132/80 mm Hg while supine and 108/64 mm Hg while standing. Physical examination shows a resting tremor of the right hand and cogwheel rigidity of the right upper extremity. The physician replaces the medication with a tablet that combines levodopa and carbidopa. Which of the following best describes the mechanism by which carbidopa improves this patient's treatment?",
    options: [
      { label: "A", text: "Activation of striatal dopamine D2 receptors" },
      { label: "B", text: "Blockade of striatal muscarinic receptors" },
      { label: "C", text: "Inhibition of central monoamine oxidase B" },
      { label: "D", text: "Inhibition of peripheral catechol-O-methyltransferase" },
      { label: "E", text: "Inhibition of peripheral dopa decarboxylase" }
    ],
    answer: "E"
  },
  {
    id: "q151",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 29-year-old woman who is a surgical resident comes to the employee health clinic because she was unable to sleep last night. She says that yesterday, an attending physician criticized her harshly in front of the team, and she said nothing. That evening, she shouted at her roommate for leaving a dish in the sink. She has no history of serious illness and takes no medications. Which of the following defense mechanisms best explains this patient's behavior toward her roommate?",
    options: [
      { label: "A", text: "Displacement" },
      { label: "B", text: "Projection" },
      { label: "C", text: "Reaction formation" },
      { label: "D", text: "Regression" },
      { label: "E", text: "Splitting" },
      { label: "F", text: "Sublimation" }
    ],
    answer: "A"
  },
  {
    id: "q152",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences", "physiology"],
    stem: "A 19-year-old man comes to the student health clinic because of an 8-month history of overwhelming daytime sleepiness despite sleeping 8 hours each night. Twice, while laughing hard, his knees buckled and he slid to the floor; he remained fully awake during these episodes. He sometimes sees vivid figures in his room as he is falling asleep, and he has awakened unable to move for approximately 1 minute. He has no history of serious illness and takes no medications. He does not drink alcohol or use illicit drugs. BMI is 23 kg/m². Vital signs are within normal limits. Physical examination shows no abnormalities. Overnight polysomnography shows no episodes of apnea. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Absence seizures" },
      { label: "B", text: "Delayed sleep-wake phase disorder" },
      { label: "C", text: "Narcolepsy" },
      { label: "D", text: "Obstructive sleep apnea" },
      { label: "E", text: "Vasovagal syncope" }
    ],
    answer: "C"
  },
  {
    id: "q153",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A male newborn is examined in the nursery 12 hours after vaginal delivery that was complicated by shoulder dystocia. He was born at term to a 31-year-old woman whose pregnancy was complicated by gestational diabetes. Birth weight was 4600 g (10 lb 2 oz). Physical examination shows that the right arm hangs at the side, adducted and internally rotated, with the elbow extended and the forearm pronated. The grasp reflex is intact in both hands. The Moro reflex is absent on the right. No crepitus is felt over the clavicles. Injury to which of the following structures is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Axillary nerve" },
      { label: "B", text: "Long thoracic nerve" },
      { label: "C", text: "Lower trunk of the brachial plexus" },
      { label: "D", text: "Posterior cord of the brachial plexus" },
      { label: "E", text: "Upper trunk of the brachial plexus" }
    ],
    answer: "E"
  },
  {
    id: "q154",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 22-year-old man comes to the emergency department 1 hour after he was kicked on the outside of his left leg just below the knee during a soccer match. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 86/min, respirations are 14/min, and blood pressure is 124/76 mm Hg. Physical examination shows swelling and tenderness over the lateral aspect of the proximal left leg. He is unable to dorsiflex or evert the left foot, and sensation is decreased over the dorsum of the foot. Plantar flexion and inversion are intact, and sensation over the sole is normal. Pedal pulses are palpable. An x-ray shows a fracture of the neck of the fibula. Which of the following nerves is most likely injured in this patient?",
    options: [
      { label: "A", text: "Common fibular" },
      { label: "B", text: "Deep fibular" },
      { label: "C", text: "Femoral" },
      { label: "D", text: "Obturator" },
      { label: "E", text: "Superficial fibular" },
      { label: "F", text: "Tibial" }
    ],
    answer: "A"
  },
  {
    id: "q155",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "physiology"],
    stem: "Investigators use electron microscopy to compare relaxed skeletal muscle fibers with fibers fixed during maximal contraction. Compared with the relaxed fibers, the widths of the sarcomere bands in the contracted fibers are most likely to show which of the following sets of changes?",
    optionHeaders: ["A Band", "I Band", "H Zone"],
    options: [
      { label: "A", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] },
      { label: "B", text: "Decreased, No change, Decreased", cells: ["Decreased", "No change", "Decreased"] },
      { label: "C", text: "No change, Decreased, No change", cells: ["No change", "Decreased", "No change"] },
      { label: "D", text: "No change, Decreased, Decreased", cells: ["No change", "Decreased", "Decreased"] },
      { label: "E", text: "No change, No change, Decreased", cells: ["No change", "No change", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q156",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 58-year-old woman comes to the office because of a 6-month history of diffuse bone pain and difficulty rising from a chair. She underwent Roux-en-Y gastric bypass 8 years ago and takes no vitamin or mineral supplements. She takes no medications. She wears clothing that covers her arms and legs throughout the year. Physical examination shows tenderness to palpation over the lower ribs and pelvis and weakness of the hip flexors bilaterally. Serum studies show:\n\nCalcium: 8.2 mg/dL\nPhosphorus: 2.1 mg/dL\nAlkaline phosphatase: 290 U/L\nParathyroid hormone: 148 pg/mL (N=10–65)\n25-Hydroxyvitamin D: 7 ng/mL (N=30–100)\n\nX-rays of the pelvis show symmetric, thin radiolucent lines perpendicular to the cortex of both femoral necks. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Osteomalacia" },
      { label: "B", text: "Osteoporosis" },
      { label: "C", text: "Paget disease of bone" },
      { label: "D", text: "Polymyalgia rheumatica" },
      { label: "E", text: "Primary hyperparathyroidism" },
      { label: "F", text: "Renal osteodystrophy" }
    ],
    answer: "A"
  },
  {
    id: "q157",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 57-year-old woman comes to the office because of a 5-week history of dry cough. The cough occurs throughout the day and is not worse at night or when she lies down. She has had no fever, shortness of breath, heartburn, or nasal congestion. She has hypertension, and treatment with lisinopril was begun 2 months ago. She takes no other medications and has never smoked cigarettes. Vital signs are within normal limits. The lungs are clear to auscultation. A chest x-ray shows no abnormalities. Accumulation of which of the following substances is the most likely cause of this patient's cough?",
    options: [
      { label: "A", text: "Aldosterone" },
      { label: "B", text: "Angiotensin I" },
      { label: "C", text: "Bradykinin" },
      { label: "D", text: "Histamine" },
      { label: "E", text: "Leukotriene C₄" },
      { label: "F", text: "Renin" }
    ],
    answer: "C"
  },
  {
    id: "q158",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 61-year-old man is brought to the emergency department 1 hour after the sudden onset of crushing substernal chest pain. He has hypertension and type 2 diabetes mellitus. He has smoked one pack of cigarettes daily for 35 years. Temperature is 37.0°C (98.6°F), pulse is 102/min, respirations are 20/min, and blood pressure is 146/90 mm Hg. An ECG shows ST-segment elevation in leads V1 through V4. He is admitted to the hospital. Two days after the onset of his pain, he has ventricular fibrillation and dies despite resuscitative efforts. At autopsy, the anterior wall of the left ventricle is mottled with a yellow-tan center. Microscopic examination of this area of myocardium is most likely to show which of the following?",
    options: [
      { label: "A", text: "Coagulative necrosis with neutrophilic infiltrate" },
      { label: "B", text: "Dense collagenous scar" },
      { label: "C", text: "Granulation tissue with new capillaries" },
      { label: "D", text: "Macrophage infiltrate with phagocytosis of debris" },
      { label: "E", text: "No visible abnormalities" }
    ],
    answer: "A"
  },
  {
    id: "q159",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 3-year-old boy is brought to the emergency department by his mother because of a 6-day history of fever. He has been irritable and has had a poor appetite during this period. Acetaminophen has not relieved the fever. He has no history of serious illness, and his immunizations are up-to-date. Temperature is 39.6°C (103.3°F), pulse is 148/min, and respirations are 28/min. Physical examination shows bilateral conjunctival injection without exudate, cracked red lips, and a strawberry tongue. There is a 2-cm right cervical lymph node. An erythematous maculopapular rash is present over the trunk, and the hands and feet are swollen. Platelet count is 620,000/mm³. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Adenovirus infection" },
      { label: "B", text: "Kawasaki disease" },
      { label: "C", text: "Measles" },
      { label: "D", text: "Scarlet fever" },
      { label: "E", text: "Stevens-Johnson syndrome" },
      { label: "F", text: "Toxic shock syndrome" }
    ],
    answer: "B"
  },
  {
    id: "q160",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 2-year-old boy is brought to the emergency department by his parents 30 minutes after the sudden onset of coughing and wheezing while he was eating peanuts. He was sitting upright at the time. He has no history of serious illness and receives no medications. Temperature is 37.0°C (98.6°F), pulse is 126/min, respirations are 32/min, and blood pressure is 94/58 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 95%. Physical examination shows decreased breath sounds over the right lung. A chest x-ray obtained during expiration shows hyperinflation of the right lung. Which of the following features of the right main bronchus best explains the location of the aspirated object in this patient?",
    options: [
      { label: "A", text: "Course beneath the aortic arch" },
      { label: "B", text: "Fewer cartilaginous rings" },
      { label: "C", text: "Longer length and narrower lumen" },
      { label: "D", text: "More posterior origin from the trachea" },
      { label: "E", text: "Wider lumen and more vertical course" }
    ],
    answer: "E"
  },
  {
    id: "q161",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 14-year-old girl is brought to the emergency department by her father because of a 2-hour history of wheezing and chest tightness that began while she was running outdoors in cold weather. She has had two similar but milder episodes during soccer practice in the past year. She has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 104/min, respirations are 24/min, and blood pressure is 112/70 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 95%. Physical examination shows diffuse expiratory wheezes bilaterally. Inhaled albuterol is administered, and her symptoms resolve within 10 minutes. The beneficial effect of this drug is most likely mediated by which of the following events in bronchial smooth muscle cells?",
    options: [
      { label: "A", text: "Activation of adenylate cyclase" },
      { label: "B", text: "Activation of phospholipase C" },
      { label: "C", text: "Inhibition of guanylate cyclase" },
      { label: "D", text: "Inhibition of phosphodiesterase type 5" },
      { label: "E", text: "Opening of ligand-gated sodium channels" }
    ],
    answer: "A"
  },
  {
    id: "q162",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology", "pathology"],
    stem: "A 38-year-old man comes to the emergency department because of a 3-week history of progressive shortness of breath with exertion and a dry cough. He has also had a low-grade fever during this period. He has not seen a physician in many years and takes no medications. Temperature is 38.1°C (100.6°F), pulse is 104/min, respirations are 26/min, and blood pressure is 118/72 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 86%, which decreases to 78% with walking. Physical examination shows white plaques on the buccal mucosa that are easily scraped off. A chest x-ray shows diffuse bilateral interstitial infiltrates. Silver stain of bronchoalveolar lavage fluid shows cup-shaped cysts. The most appropriate pharmacotherapy for this patient has which of the following mechanisms of action?",
    options: [
      { label: "A", text: "Binding to ergosterol in the cell membrane" },
      { label: "B", text: "Inhibition of DNA gyrase" },
      { label: "C", text: "Inhibition of folate synthesis" },
      { label: "D", text: "Inhibition of mycolic acid synthesis" },
      { label: "E", text: "Inhibition of the 30S ribosomal subunit" }
    ],
    answer: "C"
  },
  {
    id: "q163",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 25-year-old woman participates in a study of renal function. During a constant intravenous infusion of inulin, the plasma inulin concentration is 0.5 mg/mL, the urine inulin concentration is 30 mg/mL, and the urine flow rate is 2 mL/min. Which of the following is this participant's glomerular filtration rate?",
    options: [
      { label: "A", text: "15 mL/min" },
      { label: "B", text: "30 mL/min" },
      { label: "C", text: "60 mL/min" },
      { label: "D", text: "120 mL/min" },
      { label: "E", text: "240 mL/min" }
    ],
    answer: "D"
  },
  {
    id: "q164",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "microbiology"],
    stem: "A 7-year-old boy is brought to the office by his mother because of a 2-day history of cola-colored urine and puffy eyelids. Three weeks ago, he had a skin infection with crusted sores on both shins that healed without treatment. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 90/min, and blood pressure is 138/88 mm Hg. Physical examination shows periorbital edema and 1+ pitting edema of both ankles. Urinalysis shows 1+ protein and erythrocyte casts. Serum C3 concentration is decreased. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Alport syndrome" },
      { label: "B", text: "Hemolytic uremic syndrome" },
      { label: "C", text: "IgA nephropathy" },
      { label: "D", text: "Membranoproliferative glomerulonephritis" },
      { label: "E", text: "Minimal change disease" },
      { label: "F", text: "Poststreptococcal glomerulonephritis" }
    ],
    answer: "F"
  },
  {
    id: "q165",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 3-month-old boy is brought to the office by his mother because of a 2-week history of a bulge in the right groin that appears when he cries and disappears when he is calm. He was born at 35 weeks' gestation and has been feeding well. Physical examination shows a soft, nontender mass in the right inguinal region that extends into the scrotum and is easily reduced. Both testes are palpable in the scrotum. During an operation to repair the defect, the hernia sac is found to pass through the deep inguinal ring. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Defect in the linea alba" },
      { label: "B", text: "Incomplete closure of the umbilical ring" },
      { label: "C", text: "Patent processus vaginalis" },
      { label: "D", text: "Weakness of the transversalis fascia" },
      { label: "E", text: "Widening of the femoral ring" }
    ],
    answer: "C"
  },
  {
    id: "q166",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "pathology"],
    stem: "A 54-year-old man comes to the office because of a 12-year history of heartburn that occurs after meals and when he lies down. Over-the-counter antacids provide partial relief. He has had no difficulty swallowing or weight loss. He has smoked one pack of cigarettes daily for 30 years and drinks two beers daily. He is 178 cm (5 ft 10 in) tall and weighs 104 kg (229 lb); BMI is 33 kg/m². Physical examination shows no abnormalities. Endoscopy shows salmon-colored tongues of mucosa extending 4 cm above the gastroesophageal junction. A biopsy specimen of this mucosa is most likely to show which of the following?",
    options: [
      { label: "A", text: "Columnar epithelium with goblet cells" },
      { label: "B", text: "Keratinizing squamous epithelium with atypia" },
      { label: "C", text: "Multinucleated squamous cells with nuclear molding" },
      { label: "D", text: "Squamous epithelium with invasive pseudohyphae" },
      { label: "E", text: "Squamous epithelium with numerous eosinophils" }
    ],
    answer: "A"
  },
  {
    id: "q167",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "nutrition", "pathology"],
    stem: "A 49-year-old man comes to the clinic because of a 4-month history of fatigue and tingling in both feet. During the past month, he has also noticed flat white segments in his stool. He works as a fishing guide on a northern lake and often eats raw freshwater fish. He has no history of serious illness and takes no medications. He does not drink alcohol. Physical examination shows pale conjunctivae and decreased vibration sense in both feet. His hemoglobin concentration is 9.8 g/dL, and mean corpuscular volume is 116 μm³. Serum vitamin B₁₂ (cobalamin) concentration is decreased. Which of the following infectious agents is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Ancylostoma duodenale" },
      { label: "B", text: "Diphyllobothrium latum" },
      { label: "C", text: "Giardia lamblia" },
      { label: "D", text: "Strongyloides stercoralis" },
      { label: "E", text: "Taenia solium" },
      { label: "F", text: "Trichuris trichiura" }
    ],
    answer: "B"
  },
  {
    id: "q168",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 6-year-old girl is brought to the office by her mother because of a 1-month history of a painless lump in the front of her neck. The lump has not changed in size. She has had no fever, difficulty swallowing, or change in her voice. She has no history of serious illness and takes no medications. Growth and development are appropriate for age. Vital signs are within normal limits. Physical examination shows a 2-cm, smooth, nontender, midline mass just inferior to the hyoid bone. The mass moves upward when she protrudes her tongue. There is no cervical lymphadenopathy. This mass is most likely a remnant of a structure that originated at which of the following sites?",
    options: [
      { label: "A", text: "Foramen cecum" },
      { label: "B", text: "Fourth pharyngeal arch" },
      { label: "C", text: "Second pharyngeal cleft" },
      { label: "D", text: "Third pharyngeal pouch" },
      { label: "E", text: "Ultimobranchial body" }
    ],
    answer: "A"
  },
  {
    id: "q169",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 59-year-old man comes to the office for a follow-up examination. He has a 6-year history of type 2 diabetes mellitus that is inadequately controlled with metformin. He also has hypertension treated with lisinopril. His hemoglobin A1c is 8.6%. Glipizide is added to his regimen. Two weeks later, he has an episode of sweating, tremor, and palpitations shortly before lunch; the symptoms resolve within minutes after he drinks fruit juice. The added drug stimulates insulin release by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of glucagon-like peptide-1 receptors" },
      { label: "B", text: "Activation of peroxisome proliferator-activated receptor-γ" },
      { label: "C", text: "Closure of ATP-sensitive potassium channels" },
      { label: "D", text: "Inhibition of dipeptidyl peptidase-4" },
      { label: "E", text: "Opening of voltage-gated potassium channels" }
    ],
    answer: "C"
  },
  {
    id: "q170",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "physiology"],
    stem: "Investigators studying spermatogenesis selectively ablate one cell type in the testes of adult rats. After the ablation, serum follicle-stimulating hormone concentration is markedly increased, serum luteinizing hormone and testosterone concentrations are unchanged, and the blood-testis barrier is disrupted. Which of the following cell types was most likely ablated?",
    options: [
      { label: "A", text: "Leydig cells" },
      { label: "B", text: "Peritubular myoid cells" },
      { label: "C", text: "Primary spermatocytes" },
      { label: "D", text: "Sertoli cells" },
      { label: "E", text: "Spermatogonia" }
    ],
    answer: "D"
  },
  {
    id: "q171",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 62-year-old man comes to the office for a follow-up examination. He has stage 4 chronic kidney disease caused by diabetic nephropathy. He has a 2-month history of fatigue and generalized itching. His medications are insulin, lisinopril, and furosemide. Physical examination shows 1+ pitting edema of both lower extremities. Serum studies show:\n\nCalcium: 8.0 mg/dL\nPhosphorus: 6.1 mg/dL\nCreatinine: 3.4 mg/dL\nParathyroid hormone: 310 pg/mL (N=10–65)\n25-Hydroxyvitamin D: 36 ng/mL (N=30–100)\n\nDecreased activity of which of the following enzymes is most likely contributing to these laboratory findings?",
    options: [
      { label: "A", text: "Alkaline phosphatase" },
      { label: "B", text: "Carbonic anhydrase" },
      { label: "C", text: "1α-Hydroxylase" },
      { label: "D", text: "24-Hydroxylase" },
      { label: "E", text: "25-Hydroxylase" }
    ],
    answer: "C"
  },
  {
    id: "q172",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 29-year-old woman comes to the office because she has not had a menstrual period for 7 months. During this time, she has also noticed a milky discharge from both nipples and has had frequent headaches. Menses previously occurred at regular 28-day intervals. She has no history of serious illness and takes no medications. A urine pregnancy test is negative. Physical examination shows white discharge that can be expressed from both nipples. Visual field testing shows loss of the temporal fields in both eyes. Serum prolactin concentration is 280 ng/mL (N<25), and serum thyroid-stimulating hormone concentration is within the reference range. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Craniopharyngioma" },
      { label: "B", text: "Polycystic ovary syndrome" },
      { label: "C", text: "Primary hypothyroidism" },
      { label: "D", text: "Primary ovarian insufficiency" },
      { label: "E", text: "Prolactinoma" }
    ],
    answer: "E"
  },
  {
    id: "q173",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 45-year-old man who works on a farm is brought to the emergency department 1 hour after he was accidentally sprayed with an insecticide. He is drooling and tearing and has vomited twice. Pulse is 44/min, respirations are 28/min, and blood pressure is 96/58 mm Hg. Physical examination shows pinpoint pupils, diffuse wheezes, and muscle fasciculations in all extremities. His clothing is removed, and his skin is washed. Atropine is administered, followed by a second drug that is effective only if it is given soon after exposure. Which of the following best describes the mechanism of action of the second drug?",
    options: [
      { label: "A", text: "Activation of β₂-adrenergic receptors" },
      { label: "B", text: "Competitive antagonism at muscarinic receptors" },
      { label: "C", text: "Competitive antagonism at nicotinic receptors" },
      { label: "D", text: "Inhibition of acetylcholine release" },
      { label: "E", text: "Reactivation of acetylcholinesterase" }
    ],
    answer: "E"
  },
  {
    id: "q174",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old woman with end-stage renal disease is admitted to the hospital because of sepsis. Treatment with an antibiotic that is eliminated entirely by the kidneys is planned. The volume of distribution of the drug is not changed by renal failure. Compared with the dosing regimen for a patient with normal renal function, the regimen for this patient is most appropriately modified by which of the following sets of changes?",
    optionHeaders: ["Loading Dose", "Maintenance Dose"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, No change", cells: ["Decreased", "No change"] },
      { label: "C", text: "No change, Decreased", cells: ["No change", "Decreased"] },
      { label: "D", text: "No change, No change", cells: ["No change", "No change"] },
      { label: "E", text: "Increased, Decreased", cells: ["Increased", "Decreased"] }
    ],
    answer: "C"
  },
  {
    id: "q175",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology", "pathology"],
    stem: "A 19-year-old woman is brought to the emergency department because of a 1-day history of fever, vomiting, and light-headedness. Three days ago, nasal packing was placed for a nosebleed. She has no history of serious illness and takes no medications. Temperature is 39.9°C (103.8°F), pulse is 128/min, respirations are 22/min, and blood pressure is 78/44 mm Hg. Physical examination shows a diffuse, blanching, erythematous rash that resembles a sunburn. The nasal packing is removed, and appropriate treatment is begun. One week later, the skin of her palms and soles peels. The toxin responsible for this patient's illness acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "ADP-ribosylation of a host GTP-binding protein" },
      { label: "B", text: "Antigen-independent linking of MHC class II to T-cell receptors" },
      { label: "C", text: "Binding of lipid A to Toll-like receptor 4 on macrophages" },
      { label: "D", text: "Cleavage of SNARE proteins in nerve terminals" },
      { label: "E", text: "Degradation of desmoglein 1 in the epidermis" }
    ],
    answer: "B"
  },
  {
    id: "q176",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "physiology"],
    stem: "A 24-year-old woman is admitted to the hospital because of severe weight loss caused by anorexia nervosa. She has an 8-month history of restricting her food intake. She takes no medications. She is 165 cm (5 ft 5 in) tall and weighs 37.5 kg (83 lb); BMI is 13.8 kg/m². Serum electrolyte concentrations on admission are within the reference ranges, and nasogastric tube feeding is begun. On the third hospital day, she has weakness, confusion, and new swelling of both legs. Serum studies show:\n\nK⁺: 2.8 mEq/L\nGlucose: 148 mg/dL\nMg²⁺: 0.9 mEq/L\nPhosphorus: 0.9 mg/dL\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Adrenal insufficiency" },
      { label: "B", text: "Diabetic ketoacidosis" },
      { label: "C", text: "Hungry bone syndrome" },
      { label: "D", text: "Refeeding syndrome" },
      { label: "E", text: "Surreptitious diuretic use" },
      { label: "F", text: "Wernicke encephalopathy" }
    ],
    answer: "D"
  },
  {
    id: "q177",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A health department screens adults for diabetes mellitus by measuring fasting plasma glucose concentration; a concentration of 126 mg/dL or greater is considered a positive result. To decrease the number of missed cases, the department lowers the threshold to 110 mg/dL. The reference standard for diagnosis is unchanged. Compared with the original threshold, the new threshold will most likely result in which of the following sets of changes in the performance of the screening test?",
    optionHeaders: ["Sensitivity", "Specificity"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "No change, No change", cells: ["No change", "No change"] },
      { label: "D", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "E", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q178",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators plan a randomized trial to compare the effects of two antihypertensive drugs. A preliminary calculation shows that the planned study has a 60% probability of detecting a true difference of 5 mm Hg in systolic blood pressure at a significance level of 0.05. Which of the following changes is most likely to increase the power of this study?",
    options: [
      { label: "A", text: "Decreasing the significance level to 0.01" },
      { label: "B", text: "Increasing the number of participants" },
      { label: "C", text: "Shortening the follow-up period" },
      { label: "D", text: "Using a less precise blood pressure device" },
      { label: "E", text: "Using a two-tailed instead of a one-tailed test" }
    ],
    answer: "B"
  },
  {
    id: "q179",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A physician notices that a colleague in her group practice has smelled of alcohol on three mornings during the past month. Yesterday, the colleague made a prescribing error that was caught by a pharmacist before the patient received the drug. No patients have been harmed. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Advise the colleague's patients to seek care elsewhere" },
      { label: "B", text: "Ask the pharmacist to monitor the colleague's prescriptions" },
      { label: "C", text: "Confront the colleague in front of the office staff" },
      { label: "D", text: "Report the concern to the physician health program" },
      { label: "E", text: "Take no action" }
    ],
    answer: "D"
  },
  {
    id: "q180",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 63-year-old woman is about to be discharged from the hospital after treatment for newly diagnosed heart failure. Four new medications have been prescribed. She left school after the sixth grade. While the physician explains the regimen, she nods and says, \"I have no questions.\" Which of the following statements by the physician is most appropriate to confirm that this patient understands her medication regimen?",
    options: [
      { label: "A", text: "\"Do you understand how to take these medicines?\"" },
      { label: "B", text: "\"I will ask the pharmacist to call you next week to review your medicines.\"" },
      { label: "C", text: "\"I will give you the package inserts so that you can read them at home.\"" },
      { label: "D", text: "\"I will repeat the instructions more slowly and loudly.\"" },
      { label: "E", text: "\"Please tell me how you will take each medicine when you are at home.\"" }
    ],
    answer: "E"
  },
  {
    id: "q181",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 16-year-old girl is brought to the office by her mother. While her mother is in the waiting room, she requests a prescription for an oral contraceptive. She is sexually active with one male partner who is also 16 years old, and she says the relationship is consensual. The patient says, \"Please don't tell my mom about this.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"I can prescribe this only if your partner comes in for an examination.\"" },
      { label: "B", text: "\"I can prescribe this, and what we discuss today stays between us.\"" },
      { label: "C", text: "\"I need to tell your mother before I can prescribe anything.\"" },
      { label: "D", text: "\"I will prescribe this, but I am required to report your relationship.\"" },
      { label: "E", text: "\"I would prefer that you wait until you are 18 years old to make this decision.\"" }
    ],
    answer: "B"
  },
  {
    id: "q182",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "physiology"],
    stem: "A 48-year-old man comes to the office because of a 1-year history of fatigue, pain in the joints of both hands, and gradual darkening of his skin. He has no history of serious illness and takes no medications or dietary supplements. He has never received a blood transfusion and does not drink alcohol. His brother has cirrhosis and also does not drink alcohol. Vital signs are within normal limits. Physical examination shows diffuse hyperpigmentation of the skin and tenderness of the second and third metacarpophalangeal joints bilaterally. The liver edge is palpated 3 cm below the right costal margin. Laboratory studies show:\n\nHemoglobin: 15.4 g/dL\nMean corpuscular volume: 90 μm³\nFerritin: 2100 ng/mL\nTransferrin saturation: 82% (N=20–50)\n\nWhich of the following is the most likely mechanism of iron accumulation in this patient?",
    options: [
      { label: "A", text: "Decreased hepcidin production" },
      { label: "B", text: "Decreased transferrin synthesis" },
      { label: "C", text: "Increased ferritin expression in enterocytes" },
      { label: "D", text: "Increased splenic destruction of erythrocytes" },
      { label: "E", text: "Ineffective erythropoiesis" }
    ],
    answer: "A"
  },
  {
    id: "q183",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "physiology"],
    stem: "A 31-year-old woman comes to the office because of a 3-day history of blurred vision in her right eye and pain when she moves that eye. She has no history of serious illness and takes no medications. Visual acuity is 20/100 in the right eye and 20/20 in the left eye. In ambient light, the pupils are equal in size. When a light is shone into the left eye, both pupils constrict briskly. When the light is then swung to the right eye, both pupils dilate. Extraocular movements are full. The remainder of the neurologic examination shows no abnormalities. A lesion at which of the following sites best explains these findings?",
    options: [
      { label: "A", text: "Left optic tract" },
      { label: "B", text: "Optic chiasm" },
      { label: "C", text: "Right Edinger-Westphal nucleus" },
      { label: "D", text: "Right oculomotor nerve" },
      { label: "E", text: "Right optic nerve" },
      { label: "F", text: "Right superior cervical ganglion" }
    ],
    answer: "E"
  },
  {
    id: "q184",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 34-year-old woman comes to the office because of a 3-month history of dry cough and shortness of breath with exertion. During the past 2 weeks, she has also had painful red bumps on both shins. She has had no fever, night sweats, or weight loss. She has no history of serious illness and takes no medications. She works as an accountant and has never smoked cigarettes. Physical examination shows several 2- to 3-cm, tender, erythematous nodules over the anterior aspects of both lower legs. The lungs are clear to auscultation. Serum calcium concentration is 11.4 mg/dL. A chest x-ray shows bilateral hilar lymphadenopathy. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Hodgkin lymphoma" },
      { label: "B", text: "Hypersensitivity pneumonitis" },
      { label: "C", text: "Miliary tuberculosis" },
      { label: "D", text: "Sarcoidosis" },
      { label: "E", text: "Silicosis" }
    ],
    answer: "D"
  },
  {
    id: "q185",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 4-month-old girl is brought to the office by her parents for a well-child examination. She was born at term after an uncomplicated pregnancy and delivery. She is exclusively breast-fed and receives a daily vitamin D supplement. Her length, weight, and head circumference have been at the 50th percentile since birth. She holds her head steady, laughs, and reaches for objects. Physical examination shows no abnormalities. The physician recommends that the parents begin feeding her iron-fortified cereal within the next 2 months. Which of the following best explains this recommendation?",
    options: [
      { label: "A", text: "Decreased erythropoietin production" },
      { label: "B", text: "Decreased gastric acid secretion" },
      { label: "C", text: "Depletion of prenatal iron stores" },
      { label: "D", text: "Inhibition of iron absorption by vitamin D" },
      { label: "E", text: "Poor absorption of iron from breast milk" }
    ],
    answer: "C"
  },
  {
    id: "q186",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology", "pathology"],
    stem: "A 67-year-old woman is admitted to the hospital for elective total knee replacement because of osteoarthritis. She has hypertension treated with amlodipine. Subcutaneous unfractionated heparin is begun after the operation. On hospital day 7, she has pain and swelling of the left calf. Temperature is 37.2°C (99.0°F), pulse is 88/min, respirations are 16/min, and blood pressure is 134/82 mm Hg. Physical examination shows edema and tenderness of the left calf; the surgical incision is clean and dry. Duplex ultrasonography shows a thrombus in the left popliteal vein. Her platelet count, which was 260,000/mm³ on admission, is now 95,000/mm³. Prothrombin time and plasma fibrinogen concentration are within the reference ranges. Which of the following is the most likely mechanism of these findings?",
    options: [
      { label: "A", text: "Antibodies against heparin-platelet factor 4 complexes" },
      { label: "B", text: "Autoantibodies against ADAMTS13" },
      { label: "C", text: "Consumption of platelets and coagulation factors" },
      { label: "D", text: "Direct toxicity of heparin to megakaryocytes" },
      { label: "E", text: "Splenic sequestration of platelets" }
    ],
    answer: "A"
  },
  {
    id: "q187",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 54-year-old man is admitted to the hospital because of a 1-day history of black, tarry stools. His blood group is O, Rh-positive. His hemoglobin concentration is 6.8 g/dL, and blood pressure is 124/78 mm Hg. A transfusion of packed red blood cells is begun. Ten minutes after the transfusion is started, he has fever, chills, and severe flank pain. Temperature is 38.9°C (102.0°F), pulse is 124/min, and blood pressure is 86/50 mm Hg. His urine is dark red. The transfusion is stopped. Which of the following best describes the mechanism of this patient's reaction?",
    options: [
      { label: "A", text: "Cytokine accumulation in the stored unit" },
      { label: "B", text: "Donor antibodies against recipient leukocytes" },
      { label: "C", text: "Donor T-lymphocyte attack on host tissues" },
      { label: "D", text: "IgE-mediated mast cell degranulation" },
      { label: "E", text: "Preformed IgM antibodies against donor erythrocytes" }
    ],
    answer: "E"
  },
  {
    id: "q188",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "pharmacology"],
    stem: "A 52-year-old man comes to the office because of a 2-month history of fatigue and a sensation of fullness in the left upper abdomen. He feels full after eating small amounts of food and has had a 3.6-kg (8-lb) weight loss during this period. He has no history of serious illness and takes no medications. Physical examination shows no lymphadenopathy. The spleen tip is palpated 8 cm below the left costal margin. Laboratory studies show:\n\nHemoglobin: 11.4 g/dL\nLeukocyte count: 148,000/mm³\nPlatelet count: 510,000/mm³\n\nA peripheral blood smear shows neutrophils at all stages of maturation and an increased number of basophils. The most appropriate pharmacotherapy for this patient inhibits which of the following?",
    options: [
      { label: "A", text: "BCR-ABL tyrosine kinase" },
      { label: "B", text: "Bruton tyrosine kinase" },
      { label: "C", text: "CD20" },
      { label: "D", text: "Dihydrofolate reductase" },
      { label: "E", text: "Proteasome" },
      { label: "F", text: "Topoisomerase II" }
    ],
    answer: "A"
  },
  {
    id: "q189",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "genetics"],
    stem: "A 2-year-old boy is brought to the office by his mother because of a 3-day history of fever and cough. He has been treated for pneumonia twice previously; the first episode, at the age of 8 months, was caused by Pneumocystis jirovecii. A maternal uncle died of an infection in early childhood. Temperature is 38.8°C (101.8°F). Physical examination shows crackles over the right lower lung field. A chest x-ray shows a right lower lobe infiltrate. Serum studies show:\n\nIgG: 85 mg/dL (N=420–1050)\nIgA: <5 mg/dL (N=15–120)\nIgM: 460 mg/dL (N=50–170)\n\nFlow cytometry shows normal numbers of B and T lymphocytes. A defect in which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "Bruton tyrosine kinase" },
      { label: "C", text: "CD40 ligand" },
      { label: "D", text: "Interleukin-2 receptor γ chain" },
      { label: "E", text: "NADPH oxidase" },
      { label: "F", text: "Wiskott-Aldrich syndrome protein" }
    ],
    answer: "C"
  },
  {
    id: "q190",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 31-year-old woman, gravida 2, para 1, at 36 weeks' gestation is brought to the emergency department 1 hour after the sudden onset of severe abdominal pain and vaginal bleeding. Her pregnancy had been uncomplicated. Temperature is 37.0°C (98.6°F), pulse is 118/min, respirations are 22/min, and blood pressure is 94/58 mm Hg. Physical examination shows a rigid, tender uterus. Fetal heart tones are absent. Two hours later, she has bleeding from the gums and from venipuncture sites. Laboratory studies show:\n\nPlatelet count: 48,000/mm³\nProthrombin time: 24 sec\nPartial thromboplastin time: 62 sec\nFibrinogen: 70 mg/dL (N=200–400)\nD-dimer: 8.5 μg/mL (N<0.5)\n\nA peripheral blood smear shows fragmented erythrocytes. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Acquired factor VIII inhibitor" },
      { label: "B", text: "Disseminated intravascular coagulation" },
      { label: "C", text: "Immune thrombocytopenia" },
      { label: "D", text: "Thrombotic thrombocytopenic purpura" },
      { label: "E", text: "Vitamin K deficiency" },
      { label: "F", text: "von Willebrand disease" }
    ],
    answer: "B"
  },
  {
    id: "q191",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "physiology"],
    stem: "A 9-year-old boy with cystic fibrosis is brought to the office by his mother because of a 2-month history of difficulty seeing at dusk. He frequently trips over objects in dimly lit rooms. He has not taken his pancreatic enzyme or vitamin supplements during the past year. He is at the 10th percentile for height and 5th percentile for weight. Visual acuity in bright light is 20/20 in both eyes. Physical examination shows dry conjunctivae with small, foamy gray patches on the temporal aspect of each eye. Impaired synthesis of which of the following is the most likely cause of this patient's visual symptoms?",
    options: [
      { label: "A", text: "Collagen" },
      { label: "B", text: "Glutathione" },
      { label: "C", text: "Melanin" },
      { label: "D", text: "Myelin" },
      { label: "E", text: "Rhodopsin" }
    ],
    answer: "E"
  },
  {
    id: "q192",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "nutrition"],
    stem: "A 3-year-old boy is brought to the clinic by his parents because of developmental delay and two seizures during the past 6 months. He was born at home in a region where newborn screening is not available. He does not yet speak. His parents and siblings have dark hair. Physical examination shows fair skin, light blond hair, an eczematous rash on the trunk and extremities, and a musty body odor. The diagnosis is confirmed by laboratory studies, and a diet restricted in one amino acid is begun. Which of the following amino acids must now also be supplied in this patient's diet because he is unable to synthesize it in adequate amounts?",
    options: [
      { label: "A", text: "Alanine" },
      { label: "B", text: "Cysteine" },
      { label: "C", text: "Glutamine" },
      { label: "D", text: "Serine" },
      { label: "E", text: "Tyrosine" }
    ],
    answer: "E"
  },
  {
    id: "q193",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 4-year-old girl is brought to the office by her father because of a 3-month history of temper tantrums in the grocery store. Her father says that when she screams at the checkout counter, he buys her candy so that she will stop. During this period, the tantrums have become more frequent and now occur on nearly every visit to the store. She has no history of serious illness, and her development is appropriate for age. Physical examination shows no abnormalities. The increase in the frequency of this patient's tantrums is best explained by which of the following?",
    options: [
      { label: "A", text: "Classical conditioning" },
      { label: "B", text: "Extinction" },
      { label: "C", text: "Modeling" },
      { label: "D", text: "Negative reinforcement" },
      { label: "E", text: "Positive reinforcement" }
    ],
    answer: "E"
  },
  {
    id: "q194",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 17-year-old boy is brought to the emergency department 40 minutes after he was struck on the right side of the head by a baseball. He lost consciousness briefly and then was alert and talking; during the past 10 minutes, he has become drowsy and has vomited twice. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 60/min, respirations are 14/min, and blood pressure is 152/88 mm Hg. Physical examination shows swelling and tenderness over the right temple. The right pupil is dilated and reacts sluggishly to light. CT scan of the head shows a fracture of the right temporal bone and an adjacent biconvex, hyperdense collection that does not cross suture lines. Which of the following vessels is the most likely source of this patient's bleeding?",
    options: [
      { label: "A", text: "Anterior communicating artery" },
      { label: "B", text: "Basilar artery" },
      { label: "C", text: "Bridging veins" },
      { label: "D", text: "Lenticulostriate arteries" },
      { label: "E", text: "Middle meningeal artery" }
    ],
    answer: "E"
  },
  {
    id: "q195",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "An 81-year-old woman is evaluated in the hospital 2 days after operative repair of a right hip fracture because she has been pulling at her intravenous line and calling out during the night. In the morning, she is calm and answers questions appropriately. By evening, she cannot follow a conversation, does not know the day of the week, and says that children are playing in the corner of her room. Her daughter says that before admission, the patient lived alone and managed her own finances and medications. She has hypertension treated with amlodipine. She received diphenhydramine for sleep on each of the past 2 nights. Vital signs are within normal limits. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Alzheimer disease" },
      { label: "B", text: "Brief psychotic disorder" },
      { label: "C", text: "Delirium" },
      { label: "D", text: "Dementia with Lewy bodies" },
      { label: "E", text: "Late-onset schizophrenia" }
    ],
    answer: "C"
  },
  {
    id: "q196",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 34-year-old woman at 30 weeks' gestation comes to the office because of a 3-week history of numbness and tingling in her right thumb, index finger, and middle finger. The symptoms awaken her at night and improve when she shakes her hand. She has no history of serious illness, and her only medication is a prenatal vitamin. Physical examination shows mild edema of both hands and ankles. Sensation to light touch is decreased over the palmar surface of the right thumb and index finger; sensation over the thenar eminence is intact. Tapping over the volar surface of the right wrist reproduces the tingling. If this patient's condition progresses, atrophy of which of the following muscles is most likely?",
    options: [
      { label: "A", text: "Abductor pollicis brevis" },
      { label: "B", text: "Adductor pollicis" },
      { label: "C", text: "Extensor pollicis longus" },
      { label: "D", text: "First dorsal interosseous" },
      { label: "E", text: "Flexor pollicis longus" }
    ],
    answer: "A"
  },
  {
    id: "q197",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 46-year-old man comes to the office because of a 2-week history of a limp. The limp began the day after he received an intramuscular injection of an antibiotic in the right buttock. He has had no back pain, numbness, or tingling. He has no history of serious illness and takes no medications. When he stands on his right leg, the left side of his pelvis drops. Muscle strength is 5/5 on hip extension, knee extension, knee flexion, and ankle dorsiflexion bilaterally. Sensation to light touch is intact over both lower extremities. Deep tendon reflexes are 2+ at the knees and ankles. Which of the following nerves was most likely injured in this patient?",
    options: [
      { label: "A", text: "Femoral" },
      { label: "B", text: "Inferior gluteal" },
      { label: "C", text: "Obturator" },
      { label: "D", text: "Sciatic" },
      { label: "E", text: "Superior gluteal" }
    ],
    answer: "E"
  },
  {
    id: "q198",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "immunology", "histology-cell-biology"],
    stem: "A 76-year-old man comes to the office because of a 3-week history of intensely itchy blisters on his thighs and forearms. He has hypertension treated with amlodipine. He has had no fever or recent changes in his medications. Physical examination shows tense bullae, 1 to 3 cm in diameter, on an erythematous base over the medial thighs and the flexor surfaces of the forearms; the bullae do not rupture or extend with lateral pressure. The oral mucosa shows no abnormalities. Direct immunofluorescence of perilesional skin shows a linear band of IgG and C3 along the basement membrane zone. The autoantibodies in this patient are most likely directed against a component of which of the following structures?",
    options: [
      { label: "A", text: "Adherens junctions" },
      { label: "B", text: "Desmosomes" },
      { label: "C", text: "Gap junctions" },
      { label: "D", text: "Hemidesmosomes" },
      { label: "E", text: "Tight junctions" }
    ],
    answer: "D"
  },
  {
    id: "q199",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology", "histology-cell-biology"],
    stem: "A 72-year-old woman comes to the office to discuss treatment options 6 weeks after she sustained a compression fracture of a lumbar vertebra while lifting a box. She has osteoporosis, hypertension, and stage 4 chronic kidney disease. Medications are amlodipine, calcium carbonate, and vitamin D. She does not smoke cigarettes or drink alcohol. She is 157 cm (5 ft 2 in) tall and weighs 52 kg (115 lb); BMI is 21 kg/m². Physical examination shows mild thoracic kyphosis. Serum calcium concentration is 9.4 mg/dL. The physician recommends a monoclonal antibody that is injected subcutaneously every 6 months. Which of the following best describes the mechanism of action of this drug?",
    options: [
      { label: "A", text: "Activation of the calcium-sensing receptor" },
      { label: "B", text: "Binding to bone hydroxyapatite" },
      { label: "C", text: "Neutralization of RANK ligand" },
      { label: "D", text: "Neutralization of sclerostin" },
      { label: "E", text: "Stimulation of the parathyroid hormone receptor" }
    ],
    answer: "C"
  },
  {
    id: "q200",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 38-year-old man comes to the office in July because of a 5-day history of an expanding rash on his left thigh. During this period, he also has had fatigue and muscle aches. He returned 10 days ago from a camping trip in Connecticut. He does not recall any insect bites. He has no history of serious illness and takes no medications. Temperature is 37.9°C (100.2°F), pulse is 86/min, respirations are 14/min, and blood pressure is 122/76 mm Hg. Physical examination shows a 12-cm, annular, erythematous patch with central clearing over the lateral aspect of the left thigh; the lesion is neither tender nor scaly. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Borrelia burgdorferi" },
      { label: "B", text: "Francisella tularensis" },
      { label: "C", text: "Rickettsia rickettsii" },
      { label: "D", text: "Sporothrix schenckii" },
      { label: "E", text: "Trichophyton rubrum" }
    ],
    answer: "A"
  },
  {
    id: "q201",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "nutrition"],
    stem: "A 7-year-old boy is brought to the emergency department by his parents because of a 1-day history of severe upper abdominal pain and vomiting. His older sister has had two episodes of pancreatitis. Temperature is 37.9°C (100.2°F), pulse is 116/min, respirations are 22/min, and blood pressure is 104/64 mm Hg. Physical examination shows clusters of small yellow papules on the buttocks and the extensor surfaces of the arms. The liver edge is palpable 3 cm below the right costal margin. A blood sample appears milky; after it stands overnight in a refrigerator, a creamy layer forms at the top of the tube. Serum triglyceride concentration is 3400 mg/dL. After he recovers, his serum triglyceride concentration decreases markedly on a diet very low in fat. Deficient activity of which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "HMG-CoA reductase" },
      { label: "B", text: "Hormone-sensitive lipase" },
      { label: "C", text: "LDL receptor" },
      { label: "D", text: "Lecithin-cholesterol acyltransferase" },
      { label: "E", text: "Lipoprotein lipase" }
    ],
    answer: "E"
  },
  {
    id: "q202",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 48-year-old man is brought to the emergency department 2 hours after the onset of a severe headache. He has a 10-year history of hypertension and stopped taking his medications 1 month ago. He is alert and oriented. Pulse is 84/min, and blood pressure is 218/124 mm Hg. Neurologic examination shows no focal findings. He is given an intravenous drug that directly relaxes arteriolar smooth muscle and has no direct effect on veins or on the heart. Compared with the values before administration of the drug, which of the following sets of changes is most likely in this patient 10 minutes later?",
    optionHeaders: ["Total Peripheral Resistance", "Heart Rate", "Plasma Renin Activity"],
    options: [
      { label: "A", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q203",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 19-year-old man comes to the office for evaluation 2 days after he fainted during a college basketball practice. He regained consciousness within 1 minute and was not confused afterward. He has no history of serious illness and takes no medications. His father died suddenly at the age of 36 years. Pulse is 68/min, and blood pressure is 118/72 mm Hg. Cardiac examination shows a harsh systolic ejection murmur at the left sternal border that becomes louder when he stands from a squatting position. The lungs are clear to auscultation. Which of the following best explains the change in this patient's murmur on standing?",
    options: [
      { label: "A", text: "Decreased myocardial contractility" },
      { label: "B", text: "Increased flow across the pulmonic valve" },
      { label: "C", text: "Increased systemic vascular resistance" },
      { label: "D", text: "Increased venous return" },
      { label: "E", text: "Reduced left ventricular cavity size" }
    ],
    answer: "E"
  },
  {
    id: "q204",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 58-year-old woman comes to the emergency department because of a 2-day history of progressive shortness of breath and light-headedness. She has had no chest pain, fever, or cough. She has metastatic breast cancer, which was diagnosed 8 months ago. Pulse is 124/min, respirations are 24/min, and blood pressure is 88/64 mm Hg; systolic blood pressure decreases by 18 mm Hg during inspiration. Pulse oximetry on room air shows an oxygen saturation of 95%. Physical examination shows jugular venous distention. Heart sounds are distant. Breath sounds are equal bilaterally, and no crackles are heard. There is no swelling of the face or upper extremities. Which of the following is the most likely cause of this patient's hypotension?",
    options: [
      { label: "A", text: "Cardiac tamponade" },
      { label: "B", text: "Constrictive pericarditis" },
      { label: "C", text: "Right ventricular infarction" },
      { label: "D", text: "Superior vena cava syndrome" },
      { label: "E", text: "Tension pneumothorax" }
    ],
    answer: "A"
  },
  {
    id: "q205",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An investigator infuses angiotensin II into a healthy volunteer at a dose that constricts the efferent arterioles of the glomeruli without affecting the afferent arterioles. Compared with the values before the infusion, which of the following sets of changes is most likely during the infusion?",
    optionHeaders: ["Renal Plasma Flow", "Glomerular Filtration Rate", "Filtration Fraction"],
    options: [
      { label: "A", text: "Increased, Increased, No change", cells: ["Increased", "Increased", "No change"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "No change, Increased, Increased", cells: ["No change", "Increased", "Increased"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Decreased, No change", cells: ["Decreased", "Decreased", "No change"] }
    ],
    answer: "D"
  },
  {
    id: "q206",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "During an influenza pandemic, investigators isolate a new strain of influenza A virus from patients with severe pneumonia. Its hemagglutinin is of a subtype not previously found in human strains, and its remaining genes closely match those of a strain that circulated in humans the previous year. Swine in the region are found to be infected with both human and avian influenza viruses. Which of the following processes most likely produced the new strain?",
    options: [
      { label: "A", text: "Accumulation of point mutations" },
      { label: "B", text: "Complementation" },
      { label: "C", text: "Homologous recombination" },
      { label: "D", text: "Phenotypic mixing" },
      { label: "E", text: "Reassortment of genome segments" }
    ],
    answer: "E"
  },
  {
    id: "q207",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology", "pathology"],
    stem: "A 44-year-old man comes to the clinic because of a 3-month history of cough, night sweats, and a 7-kg (15-lb) weight loss. During the past week, his sputum has been streaked with blood. He immigrated to the USA from India 1 year ago. He has no history of serious illness and takes no medications. Temperature is 38.0°C (100.4°F), pulse is 92/min, respirations are 18/min, and blood pressure is 118/72 mm Hg. Physical examination shows crackles over the right upper lung field. Chest x-ray shows a cavitary lesion in the apex of the right lung. Biopsy of the lesion shows granulomas with central caseous necrosis surrounded by epithelioid macrophages and multinucleated giant cells. Which of the following cytokines is most directly responsible for activating the macrophages in this patient's lesions?",
    options: [
      { label: "A", text: "Interferon-γ" },
      { label: "B", text: "Interleukin-4" },
      { label: "C", text: "Interleukin-12" },
      { label: "D", text: "Transforming growth factor-β" },
      { label: "E", text: "Tumor necrosis factor-α" }
    ],
    answer: "A"
  },
  {
    id: "q208",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 46-year-old man is admitted to the intensive care unit because of acute pancreatitis. Two days later, he has rapidly worsening shortness of breath. Temperature is 37.9°C (100.2°F), pulse is 118/min, respirations are 34/min, and blood pressure is 112/70 mm Hg. Diffuse crackles are heard over both lungs. There is no jugular venous distention or peripheral edema. Results of arterial blood gas analysis while he breathes 100% oxygen are shown:\n\npH: 7.46\nPCO₂: 32 mm Hg\nPO₂: 58 mm Hg\n\nChest x-ray shows diffuse bilateral alveolar opacities and a cardiac silhouette of normal size. Pulmonary capillary wedge pressure is 9 mm Hg. Which of the following is the most likely cause of this patient's hypoxemia?",
    options: [
      { label: "A", text: "Acute respiratory distress syndrome" },
      { label: "B", text: "Aspiration pneumonia" },
      { label: "C", text: "Cardiogenic pulmonary edema" },
      { label: "D", text: "Fat embolism syndrome" },
      { label: "E", text: "Pulmonary thromboembolism" }
    ],
    answer: "A"
  },
  {
    id: "q209",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "genetics"],
    stem: "A 42-year-old man comes to the office because of a 6-month history of intermittent left flank pain. He also had one episode of red urine 2 weeks ago. He has no history of serious illness and takes no medications. His father began hemodialysis at the age of 55 years and died of an intracranial hemorrhage. Pulse is 78/min, and blood pressure is 162/98 mm Hg. Abdominal examination shows irregular, nontender masses in both flanks. Serum creatinine concentration is 1.8 mg/dL. Urinalysis shows blood and no protein. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Alport syndrome" },
      { label: "B", text: "Autosomal dominant polycystic kidney disease" },
      { label: "C", text: "Autosomal recessive polycystic kidney disease" },
      { label: "D", text: "Bilateral renal cell carcinoma" },
      { label: "E", text: "Tuberous sclerosis" }
    ],
    answer: "B"
  },
  {
    id: "q210",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "nutrition"],
    stem: "A 7-month-old girl is brought to the emergency department by her parents because of vomiting, lethargy, and sweating that began 30 minutes after a feeding. She was exclusively breast-fed until 2 weeks ago, when her parents began giving her fruit juice and pureed fruit; similar episodes have followed several feedings since then. She was born at term after an uncomplicated pregnancy and had been growing and developing normally. Temperature is 36.8°C (98.2°F), pulse is 148/min, respirations are 36/min, and blood pressure is 86/52 mm Hg. Physical examination shows a liver edge that is palpable 4 cm below the right costal margin. Serum glucose concentration is 38 mg/dL. Urine is positive for reducing substances and negative for glucose by dipstick. Deficient activity of which of the following enzymes is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Aldolase B" },
      { label: "B", text: "Fructokinase" },
      { label: "C", text: "Galactokinase" },
      { label: "D", text: "Galactose-1-phosphate uridyltransferase" },
      { label: "E", text: "Glucose-6-phosphatase" },
      { label: "F", text: "Lactase" }
    ],
    answer: "A"
  },
  {
    id: "q211",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology", "nutrition"],
    stem: "A 55-year-old man comes to the office because of a 6-month history of bulky, foul-smelling stools that are difficult to flush and a 9-kg (20-lb) weight loss. During the past 5 years, he has had recurrent episodes of upper abdominal pain that radiates to his back. He takes no medications. He has drunk 10 to 12 beers daily for 25 years. Physical examination shows mild epigastric tenderness; no masses are palpated. Abdominal x-ray shows calcifications across the upper abdomen at the level of the first lumbar vertebra. Fecal fat excretion is increased, and urinary excretion of D-xylose after an oral dose is within the reference range. Which of the following is the most likely cause of this patient's steatorrhea?",
    options: [
      { label: "A", text: "Bacterial deconjugation of bile acids" },
      { label: "B", text: "Decreased hepatic synthesis of bile acids" },
      { label: "C", text: "Flattening of small-intestinal villi" },
      { label: "D", text: "Impaired formation of chylomicrons" },
      { label: "E", text: "Insufficient secretion of pancreatic lipase" },
      { label: "F", text: "Obstruction of intestinal lymphatics" }
    ],
    answer: "E"
  },
  {
    id: "q212",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology", "histology-cell-biology"],
    stem: "A 3-day-old male newborn with Down syndrome is evaluated in the nursery because he has not passed meconium since birth and has had two episodes of bilious vomiting. He was born at 38 weeks' gestation after an uncomplicated pregnancy and delivery. He has been feeding poorly since birth. Physical examination shows a distended abdomen. Digital rectal examination is followed by an explosive release of stool and gas. Contrast enema shows a narrow rectosigmoid segment with dilation of the colon proximal to it. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Abnormally viscous meconium" },
      { label: "B", text: "Failure of duodenal recanalization" },
      { label: "C", text: "Failure of neural crest cell migration" },
      { label: "D", text: "Incomplete rotation of the midgut" },
      { label: "E", text: "Persistence of the vitelline duct" }
    ],
    answer: "C"
  },
  {
    id: "q213",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 49-year-old woman comes to the office because of an 8-month history of generalized itching and fatigue. She has had no abdominal pain or diarrhea. She has Hashimoto thyroiditis, and her only medication is levothyroxine. She does not drink alcohol. Vital signs are within normal limits. Physical examination shows excoriations on the arms and back and yellow plaques on the medial aspects of both eyelids. Results of serum studies are shown:\n\nAlkaline phosphatase: 480 U/L\nAST: 48 U/L\nALT: 52 U/L\nBilirubin (total): 1.4 mg/dL\n\nUltrasonography of the abdomen shows no dilation of the bile ducts. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Autoimmune hepatitis" },
      { label: "B", text: "Choledocholithiasis" },
      { label: "C", text: "Hemochromatosis" },
      { label: "D", text: "Primary biliary cholangitis" },
      { label: "E", text: "Primary sclerosing cholangitis" }
    ],
    answer: "D"
  },
  {
    id: "q214",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 20-year-old woman comes to the student health clinic because she has had no menstrual periods for 8 months. Menarche occurred at the age of 13 years, and menses occurred at regular 28-day intervals until 1 year ago, when she increased her training with the university cross-country team to 15 hours weekly and began restricting her diet. She has no history of serious illness and takes no medications. BMI is 17.5 kg/m². Physical examination shows no other abnormalities. A urine pregnancy test is negative. Serum FSH, LH, and estradiol concentrations are decreased; serum prolactin and TSH concentrations are within the reference ranges. Which of the following is the most likely cause of this patient's amenorrhea?",
    options: [
      { label: "A", text: "Autoimmune destruction of ovarian follicles" },
      { label: "B", text: "Decreased secretion of gonadotropin-releasing hormone" },
      { label: "C", text: "Excess ovarian production of androgens" },
      { label: "D", text: "Intrauterine adhesions" },
      { label: "E", text: "Prolactin-secreting pituitary adenoma" }
    ],
    answer: "B"
  },
  {
    id: "q215",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 51-year-old man is admitted to the hospital because of a 3-day history of muscle cramps and tingling around his mouth. He has alcohol use disorder and has eaten very little during the past month. He takes no medications. Tapping on the cheek anterior to the ear causes twitching of the facial muscles on the same side. Results of serum studies are shown:\n\nCalcium: 6.9 mg/dL\nAlbumin: 4.0 g/dL\nPhosphorus: 3.4 mg/dL\nMagnesium: 0.7 mEq/L\nParathyroid hormone: 12 pg/mL (N=10–65)\n\nDespite repeated intravenous administration of calcium gluconate, his serum calcium concentration is 7.0 mg/dL the next day. Which of the following best explains this patient's hypocalcemia?",
    options: [
      { label: "A", text: "Autoimmune destruction of parathyroid glands" },
      { label: "B", text: "Decreased 25-hydroxylation of vitamin D" },
      { label: "C", text: "Impaired release of parathyroid hormone" },
      { label: "D", text: "Increased urinary excretion of calcium" },
      { label: "E", text: "Precipitation of calcium with phosphate" }
    ],
    answer: "C"
  },
  {
    id: "q216",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 29-year-old woman comes to the office for a routine health maintenance examination. She has no history of serious illness, and her only medication is an oral contraceptive. She has smoked one-half pack of cigarettes daily for 8 years. Pelvic examination shows no abnormalities. A Pap smear shows a high-grade squamous intraepithelial lesion. Biopsy of the cervix shows immature cells with enlarged, hyperchromatic nuclei and a high nuclear-to-cytoplasmic ratio occupying the full thickness of the epithelium; the basement membrane is intact. Testing is positive for human papillomavirus type 16. The viral E6 protein most likely contributes to this patient's lesion by which of the following mechanisms?",
    options: [
      { label: "A", text: "Constitutive activation of RAS signaling" },
      { label: "B", text: "Inactivation of retinoblastoma protein" },
      { label: "C", text: "Increased degradation of p53" },
      { label: "D", text: "Inhibition of DNA mismatch repair" },
      { label: "E", text: "Overexpression of BCL2 protein" }
    ],
    answer: "C"
  },
  {
    id: "q217",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 44-year-old woman comes to the emergency department because of a 2-day history of weakness, nausea, and light-headedness. She has rheumatoid arthritis and has taken prednisone 20 mg daily for 2 years; she ran out of the medication 4 days ago. She takes no other medications. Pulse is 104/min, and blood pressure is 92/58 mm Hg. Physical examination shows a rounded face and thin skin with scattered ecchymoses over the forearms. Serum sodium and potassium concentrations are within the reference ranges. Compared with a healthy person, serum studies in this patient are most likely to show which of the following sets of findings?",
    optionHeaders: ["ACTH", "Cortisol", "Aldosterone"],
    options: [
      { label: "A", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Normal", cells: ["Increased", "Decreased", "Normal"] },
      { label: "C", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "D", text: "Decreased, Increased, Normal", cells: ["Decreased", "Increased", "Normal"] },
      { label: "E", text: "Decreased, Decreased, Normal", cells: ["Decreased", "Decreased", "Normal"] },
      { label: "F", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "E"
  },
  {
    id: "q218",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 27-year-old man comes to the office because of a 1-month history of a painless lump in his right testicle. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows a 2-cm, firm, nontender mass in the right testis that does not transilluminate. Serum α-fetoprotein concentration is within the reference range. Ultrasonography of the scrotum shows a solid, hypoechoic mass within the right testis. A radical inguinal orchiectomy is done; histologic examination of the mass shows a seminoma confined to the testis. If this patient's tumor had spread through the lymphatics, which of the following groups of lymph nodes would most likely have been involved first?",
    options: [
      { label: "A", text: "Common iliac" },
      { label: "B", text: "External iliac" },
      { label: "C", text: "Internal iliac" },
      { label: "D", text: "Para-aortic" },
      { label: "E", text: "Superficial inguinal" }
    ],
    answer: "D"
  },
  {
    id: "q219",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 36-year-old man comes to the office because of a 4-month history of episodes of pounding headache, sweating, and a racing heartbeat. Each episode lasts approximately 20 minutes, and he feels well between episodes. The episodes occur without warning, both at rest and during activity. He has no history of serious illness and takes no medications. He does not use illicit drugs. Pulse is 104/min, and blood pressure is 178/106 mm Hg. Physical examination shows no other abnormalities. Which of the following is the most likely cause of this patient's episodes?",
    options: [
      { label: "A", text: "Carcinoid syndrome" },
      { label: "B", text: "Panic disorder" },
      { label: "C", text: "Pheochromocytoma" },
      { label: "D", text: "Primary hyperaldosteronism" },
      { label: "E", text: "Renal artery stenosis" }
    ],
    answer: "C"
  },
  {
    id: "q220",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 31-year-old woman comes to the office because she has been unable to conceive for 2 years. During the past 5 years, she has had increasingly painful menstrual periods, with pain that begins 2 days before the onset of bleeding. She also has pain during intercourse with deep penetration. Menses occur at regular 28-day intervals. She has no history of sexually transmitted infections and takes no medications. Her husband's semen analysis shows no abnormalities. Pelvic examination shows a fixed, retroverted uterus and tender nodularity of the uterosacral ligaments. Ultrasonography shows a 5-cm cyst of the left ovary with homogeneous low-level internal echoes. Which of the following is the most likely cause of this patient's infertility?",
    options: [
      { label: "A", text: "Adenomyosis" },
      { label: "B", text: "Endometriosis" },
      { label: "C", text: "Leiomyomata uteri" },
      { label: "D", text: "Pelvic inflammatory disease" },
      { label: "E", text: "Polycystic ovary syndrome" }
    ],
    answer: "B"
  },
  {
    id: "q221",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "physiology"],
    stem: "A 34-year-old man is brought to the emergency department 1 hour after he was rescued from a collapsed building, where he had been trapped for 6 days with access to water but no food. He has no history of serious illness and takes no medications. He is alert and oriented. Physical examination shows multiple abrasions over the extremities. Serum glucose concentration is 62 mg/dL. Compared with the first day he was trapped, this patient's brain has most increased its use of which of the following fuels?",
    options: [
      { label: "A", text: "Branched-chain amino acids" },
      { label: "B", text: "Free fatty acids" },
      { label: "C", text: "Glucose from hepatic glycogen" },
      { label: "D", text: "Glycerol" },
      { label: "E", text: "Ketone bodies" }
    ],
    answer: "E"
  },
  {
    id: "q222",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 26-year-old woman comes to the clinic because of a 1-week history of fever and shaking chills that recur every 48 hours. She returned 3 weeks ago from a 2-month stay in rural Ethiopia, where she took no prophylactic medications. Physical examination shows pallor of the conjunctivae and a spleen tip that is palpable 2 cm below the left costal margin. A peripheral blood smear shows enlarged erythrocytes that contain ring forms and fine pink stippling. She is treated with chloroquine alone, and her symptoms resolve. Four months later, the same symptoms recur; she has not traveled again. Which of the following best explains the recurrence of this patient's symptoms?",
    options: [
      { label: "A", text: "Antigenic variation of surface proteins" },
      { label: "B", text: "Capillary sequestration of infected erythrocytes" },
      { label: "C", text: "Chloroquine efflux by a mutant transporter" },
      { label: "D", text: "Persistence of splenic gametocytes" },
      { label: "E", text: "Reactivation of dormant liver forms" }
    ],
    answer: "E"
  },
  {
    id: "q223",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 33-year-old man comes to the emergency department because of a 2-day history of fever, an itchy rash, and pain in his wrists and knees. Nine days ago, he was treated with an equine-derived antivenom after a rattlesnake bite on the left ankle. He has no history of serious illness and takes no medications. Temperature is 38.4°C (101.1°F). Physical examination shows urticarial lesions over the trunk and swelling and tenderness of both wrists. The bite wound is healing without erythema or drainage. Serum C3 and C4 concentrations are decreased, and urinalysis shows 2+ protein. Which of the following is the most likely mechanism of this patient's condition?",
    options: [
      { label: "A", text: "Activation of sensitized T lymphocytes" },
      { label: "B", text: "Binding of IgG to cell-surface antigens" },
      { label: "C", text: "Cross-linking of mast cell IgE" },
      { label: "D", text: "Deposition of circulating immune complexes" },
      { label: "E", text: "Direct endothelial toxicity of venom" }
    ],
    answer: "D"
  },
  {
    id: "q224",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 17-year-old girl comes to the office because of a 9-day history of sore throat, fever, and fatigue. She has no history of serious illness and takes no medications. Her immunizations are up-to-date. She has never been sexually active. Temperature is 38.6°C (101.5°F). Physical examination shows enlarged tonsils with gray-white exudate, tender posterior cervical lymphadenopathy, and a spleen tip that is palpable 3 cm below the left costal margin. Her leukocyte count is 14,200/mm³ with 22% atypical lymphocytes; hemoglobin concentration and platelet count are within the reference ranges. A rapid test for group A streptococcal antigen is negative. Which of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Acute HIV infection" },
      { label: "B", text: "Acute lymphoblastic leukemia" },
      { label: "C", text: "Diphtheria" },
      { label: "D", text: "Infectious mononucleosis" },
      { label: "E", text: "Streptococcal pharyngitis" }
    ],
    answer: "D"
  },
  {
    id: "q225",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 44-year-old woman and her two children are brought to the emergency department in January because of headache, nausea, and dizziness that began during the night. Their home has been without electricity for 2 days, and they have been running a gasoline-powered generator in the attached garage. The woman has no history of serious illness and takes no medications. She is confused and cannot recall the events of the morning. Her pulse is 112/min, and respirations are 22/min. Pulse oximetry on room air shows an oxygen saturation of 99%. Arterial blood gas analysis on room air shows a PO₂ of 96 mm Hg. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Carbon monoxide poisoning" },
      { label: "B", text: "Cyanide poisoning" },
      { label: "C", text: "Methemoglobinemia" },
      { label: "D", text: "Organophosphate poisoning" },
      { label: "E", text: "Viral gastroenteritis" }
    ],
    answer: "A"
  },
  {
    id: "q226",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A new imaging test detects pancreatic cancer a mean of 2 years before symptoms would have appeared. Investigators report that patients whose cancer was detected by the test survived a mean of 3.1 years after diagnosis, compared with 1.1 years for patients whose cancer was diagnosed after symptoms developed. The mean age at death was the same in the two groups. Which of the following best explains the difference in survival after diagnosis between the two groups?",
    options: [
      { label: "A", text: "Attrition bias" },
      { label: "B", text: "Lead-time bias" },
      { label: "C", text: "Length-time bias" },
      { label: "D", text: "Observer bias" }
    ],
    answer: "B"
  },
  {
    id: "q227",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "In a case-control study, investigators compare 100 patients who have mesothelioma with 100 control subjects who do not have the disease. A history of occupational exposure to asbestos is found in 60 of the patients with mesothelioma and in 20 of the control subjects. Which of the following is the odds ratio for mesothelioma associated with exposure to asbestos?",
    options: [
      { label: "A", text: "0.17" },
      { label: "B", text: "2.0" },
      { label: "C", text: "3.0" },
      { label: "D", text: "6.0" },
      { label: "E", text: "12.0" }
    ],
    answer: "D"
  },
  {
    id: "q228",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 74-year-old woman is hospitalized for evaluation of a 3-month history of weight loss. Biopsy of a pancreatic mass shows adenocarcinoma. She is alert and has decision-making capacity. Before the physician enters her room, her son says, \"Please don't tell her it is cancer. She will give up.\" Which of the following is the most appropriate initial action by the physician?",
    options: [
      { label: "A", text: "Ask the patient how much she wants to know" },
      { label: "B", text: "Request an ethics committee consultation" },
      { label: "C", text: "Tell the patient the diagnosis immediately" },
      { label: "D", text: "Tell the son that the law requires disclosure" },
      { label: "E", text: "Withhold the diagnosis as the son requests" }
    ],
    answer: "A"
  },
  {
    id: "q229",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 28-year-old woman comes to the emergency department 2 hours after she sustained an injury to her left wrist. She says that she fell down the stairs. Her husband answers most of the questions addressed to her and declines to leave the examination room. Physical examination shows swelling and tenderness of the left wrist and bruises in various stages of healing over both upper arms and the abdomen. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Ask the husband whether he has hurt her" },
      { label: "B", text: "Confront the patient about the inconsistent history" },
      { label: "C", text: "Discharge the patient with a wrist splint" },
      { label: "D", text: "Notify the police of suspected assault" },
      { label: "E", text: "Speak with the patient privately" }
    ],
    answer: "E"
  },
  {
    id: "q230",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 52-year-old man comes to the office for a follow-up examination. He has waited 90 minutes past his scheduled appointment time because the physician was called to an emergency. When the physician enters the room, the patient says loudly, \"This is ridiculous. My time matters too.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"I can see that you are upset. Once you calm down, we can begin.\"" },
      { label: "B", text: "\"I had an emergency. I am sure you would want the same if it were you.\"" },
      { label: "C", text: "\"The front desk should have told you about the delay.\"" },
      { label: "D", text: "\"Would you prefer to reschedule with another physician?\"" },
      { label: "E", text: "\"You are right, and I am sorry you had to wait so long.\"" }
    ],
    answer: "E"
  },
  {
    id: "q231",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 58-year-old woman with a 12-year history of rheumatoid arthritis comes to the office because of a 4-month history of fatigue. Her joint pain and morning stiffness have worsened during this time despite treatment with methotrexate. She is postmenopausal and has not had blood in her stools. Physical examination shows pale conjunctivae and swelling of the metacarpophalangeal joints bilaterally. Her hemoglobin concentration is 9.8 g/dL, and mean corpuscular volume is 82 μm³. Test of the stool for occult blood is negative. Serum studies are most likely to show which of the following sets of findings?",
    optionHeaders: ["Iron", "Total Iron-binding Capacity", "Ferritin"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "D", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "E", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q232",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology", "nutrition"],
    stem: "A 34-year-old man who immigrated to the USA from rural Vietnam 2 months ago comes to the clinic because of a 6-month history of fatigue and shortness of breath with exertion. He worked barefoot in rice fields and recalls an itchy rash on his feet last year. He takes no medications. Physical examination shows pale conjunctivae. Laboratory studies show:\n\nHemoglobin: 7.9 g/dL\nMean corpuscular volume: 68 μm³\nLeukocyte count: 8200/mm³\nEosinophils: 14%\n\nMicroscopic examination of the stool shows thin-shelled, oval eggs. Which of the following is the most likely underlying cause of this patient's anemia?",
    options: [
      { label: "A", text: "Autoimmune hemolysis" },
      { label: "B", text: "Bone marrow infiltration" },
      { label: "C", text: "Cobalamin malabsorption" },
      { label: "D", text: "Folate deficiency" },
      { label: "E", text: "Intestinal blood loss" }
    ],
    answer: "E"
  },
  {
    id: "q233",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "microbiology"],
    stem: "A 19-year-old college student is brought to the emergency department because of a 6-hour history of fever, severe headache, and a rash on his legs. He was treated for bacterial meningitis at the age of 15 years, and his older brother was once hospitalized for meningococcal sepsis. Temperature is 39.4°C (102.9°F), pulse is 118/min, respirations are 22/min, and blood pressure is 96/58 mm Hg. Physical examination shows neck stiffness and scattered petechiae on the lower extremities. A Gram stain of cerebrospinal fluid shows gram-negative diplococci. Serum immunoglobulin concentrations are within the reference ranges. This patient most likely has a deficiency of which of the following?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "C1 esterase inhibitor" },
      { label: "C", text: "C8" },
      { label: "D", text: "CD18" },
      { label: "E", text: "Myeloperoxidase" }
    ],
    answer: "C"
  },
  {
    id: "q234",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "histology-cell-biology"],
    stem: "A 7-year-old boy is brought to a clinic in Uganda because of a 4-week history of a rapidly enlarging mass of the jaw. He has no history of serious illness. Physical examination shows a 6-cm, firm mass of the left mandible with loosening of the adjacent teeth. A biopsy specimen of the mass shows sheets of medium-sized lymphocytes with numerous mitotic figures; scattered among them are pale macrophages that contain cellular debris. Nearly all of the tumor cells stain for Ki-67. The tumor cells are most likely to show increased expression of which of the following?",
    options: [
      { label: "A", text: "ALK" },
      { label: "B", text: "BCL2" },
      { label: "C", text: "BCR-ABL" },
      { label: "D", text: "Cyclin D1" },
      { label: "E", text: "MYC" }
    ],
    answer: "E"
  },
  {
    id: "q235",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 4-year-old boy is brought to the office by his mother because of a 2-week history of fever, easy bruising, and refusal to walk. He has no history of serious illness and receives no medications. Temperature is 38.3°C (100.9°F), pulse is 128/min, respirations are 26/min, and blood pressure is 96/58 mm Hg. Physical examination shows pallor, scattered petechiae on the trunk, and several 1- to 2-cm, nontender cervical and axillary lymph nodes. The spleen tip is palpated 4 cm below the left costal margin. Results of laboratory studies are shown:\n\nHemoglobin: 7.2 g/dL\nLeukocyte count: 48,000/mm³\nPlatelet count: 22,000/mm³\n\nA peripheral blood smear shows numerous large cells with scant, agranular cytoplasm and fine nuclear chromatin. These cells are most likely to stain for which of the following?",
    options: [
      { label: "A", text: "Leukocyte alkaline phosphatase" },
      { label: "B", text: "Myeloperoxidase" },
      { label: "C", text: "Nonspecific esterase" },
      { label: "D", text: "Tartrate-resistant acid phosphatase" },
      { label: "E", text: "Terminal deoxynucleotidyl transferase" }
    ],
    answer: "E"
  },
  {
    id: "q236",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 28-year-old man comes to the emergency department 1 hour after he sustained a 4-cm laceration of the left forearm while working in his kitchen. He has no history of serious illness and takes no medications. Vital signs are within normal limits. The wound is clean, and sensation and strength in the left hand are intact. Lidocaine is injected around the wound. Two minutes later, he does not feel a pinprick at the wound edges but still feels pressure. The loss of pain sensation is most likely caused by which of the following actions of this drug on sensory neurons?",
    options: [
      { label: "A", text: "Activation of μ-opioid receptors" },
      { label: "B", text: "Blockade of calcium channels" },
      { label: "C", text: "Blockade of sodium channels" },
      { label: "D", text: "Inhibition of cyclooxygenase" },
      { label: "E", text: "Opening of potassium channels" }
    ],
    answer: "C"
  },
  {
    id: "q237",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 66-year-old man with hypertension and type 2 diabetes mellitus is brought to the emergency department 2 hours after the sudden onset of dizziness, hoarseness, and difficulty swallowing. Pulse is 84/min, and blood pressure is 172/98 mm Hg. Physical examination shows drooping of the left eyelid and a small left pupil. The left side of the palate does not rise when he says \"ah.\" Sensation to pinprick and temperature is decreased over the left side of the face and over the right arm and leg. Muscle strength is 5/5 in all extremities. He falls to the left when he tries to walk. This patient's findings are most likely caused by occlusion of which of the following arteries?",
    options: [
      { label: "A", text: "Anterior inferior cerebellar" },
      { label: "B", text: "Anterior spinal" },
      { label: "C", text: "Basilar" },
      { label: "D", text: "Middle cerebral" },
      { label: "E", text: "Posterior cerebral" },
      { label: "F", text: "Posterior inferior cerebellar" }
    ],
    answer: "F"
  },
  {
    id: "q238",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 34-year-old man is brought to the office by his wife because of a 1-year history of irritability and involuntary jerking movements of his hands and face. His father developed similar symptoms at the age of 52 years and died at the age of 65 years; his paternal grandfather had the onset of symptoms in his late 60s. Vital signs are within normal limits. Physical examination shows brief, irregular, nonrhythmic movements of the fingers, shoulders, and face. MRI of the brain shows atrophy of the caudate nuclei bilaterally. Which of the following best explains the progressively earlier age at onset in this family?",
    options: [
      { label: "A", text: "Genomic imprinting" },
      { label: "B", text: "Incomplete penetrance" },
      { label: "C", text: "Mitochondrial heteroplasmy" },
      { label: "D", text: "Random X inactivation" },
      { label: "E", text: "Trinucleotide repeat expansion" }
    ],
    answer: "E"
  },
  {
    id: "q239",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 24-year-old man is brought to the emergency department 30 minutes after he sustained a head injury in a motorcycle collision. He does not open his eyes or follow commands. He is intubated and mechanically ventilated. A CT scan of the head shows diffuse cerebral edema without a hematoma. An intracranial pressure monitor is placed, and the pressure is 32 mm Hg (N=5–15). The ventilator rate is temporarily increased; 5 minutes later, intracranial pressure is 20 mm Hg. Which of the following is the most likely cause of the decrease in intracranial pressure?",
    options: [
      { label: "A", text: "Cerebral vasoconstriction" },
      { label: "B", text: "Decreased cerebrospinal fluid production" },
      { label: "C", text: "Increased cerebral venous outflow" },
      { label: "D", text: "Movement of water out of neurons" },
      { label: "E", text: "Reduced cerebral metabolic rate" }
    ],
    answer: "A"
  },
  {
    id: "q240",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 23-year-old man who is a graduate student is brought to the emergency department by his roommate because of an 8-day history of sleeping only 2 hours nightly and talking constantly about a plan to start three companies. During this time he has spent his savings on computer equipment and has sent dozens of messages to his professors in the middle of the night. One year ago he had a 2-month period of low mood, excessive sleep, and missed classes. He does not drink alcoholic beverages or use other substances; urine toxicology screening is negative. On mental status examination, his speech is rapid and difficult to interrupt, and he says he feels \"better than ever.\" Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Attention-deficit/hyperactivity disorder" },
      { label: "B", text: "Bipolar I disorder" },
      { label: "C", text: "Bipolar II disorder" },
      { label: "D", text: "Cyclothymic disorder" },
      { label: "E", text: "Schizoaffective disorder" }
    ],
    answer: "B"
  },
  {
    id: "q241",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 58-year-old man comes to the office because of an 8-month history of progressive weakness of both hands; during the past month, his speech has become slurred. He has no history of serious illness and takes no medications. Physical examination shows atrophy and fasciculations of the intrinsic muscles of the hands and of the tongue. Muscle tone is increased in the lower extremities, deep tendon reflexes are 4+ at the knees and ankles, and Babinski sign is present bilaterally. Sensation to pinprick, vibration, and proprioception is intact. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Amyotrophic lateral sclerosis" },
      { label: "B", text: "Cervical spondylotic myelopathy" },
      { label: "C", text: "Multiple sclerosis" },
      { label: "D", text: "Myasthenia gravis" },
      { label: "E", text: "Syringomyelia" }
    ],
    answer: "A"
  },
  {
    id: "q242",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 52-year-old woman comes to the office 6 weeks after she underwent a left modified radical mastectomy with axillary lymph node dissection for breast cancer. She says she has difficulty raising her left arm above her head to comb her hair. Vital signs are within normal limits. Physical examination shows a well-healed incision. When she pushes against a wall with both hands, the medial border of the left scapula protrudes posteriorly. Sensation over the left upper extremity is intact. This patient's findings are most likely caused by denervation of which of the following muscles?",
    options: [
      { label: "A", text: "Deltoid" },
      { label: "B", text: "Latissimus dorsi" },
      { label: "C", text: "Rhomboid major" },
      { label: "D", text: "Serratus anterior" },
      { label: "E", text: "Supraspinatus" },
      { label: "F", text: "Trapezius" }
    ],
    answer: "D"
  },
  {
    id: "q243",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "biochemistry"],
    stem: "A 54-year-old man comes to the office for a follow-up examination. He has had three episodes of acute pain and swelling of the right great toe during the past year. He underwent kidney transplantation 3 years ago, and his medications are azathioprine and prednisone. Physical examination shows a firm, nontender nodule over the left olecranon. His serum uric acid concentration is 9.8 mg/dL. The physician prescribes a drug to prevent further episodes and decreases the dose of azathioprine to prevent toxicity. The newly prescribed drug inhibits which of the following enzymes?",
    options: [
      { label: "A", text: "Dihydrofolate reductase" },
      { label: "B", text: "Hypoxanthine-guanine phosphoribosyltransferase" },
      { label: "C", text: "Inosine monophosphate dehydrogenase" },
      { label: "D", text: "Ribonucleotide reductase" },
      { label: "E", text: "Thymidylate synthase" },
      { label: "F", text: "Xanthine oxidase" }
    ],
    answer: "F"
  },
  {
    id: "q244",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 71-year-old woman who is receiving chemotherapy for non-Hodgkin lymphoma comes to the office because of a 3-day history of burning pain on the right side of her chest, followed by a rash that appeared this morning. Temperature is 37.4°C (99.3°F). Physical examination shows grouped vesicles on an erythematous base in a band that extends from the spine to the sternum at the level of the right nipple; the rash does not cross the midline. Which of the following best explains the distribution of this patient's rash?",
    options: [
      { label: "A", text: "Contact with an external irritant" },
      { label: "B", text: "Hematogenous spread to the skin" },
      { label: "C", text: "Latent infection of circulating lymphocytes" },
      { label: "D", text: "Lymphatic spread from a skin abrasion" },
      { label: "E", text: "Reactivation in a dorsal root ganglion" }
    ],
    answer: "E"
  },
  {
    id: "q245",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "physiology"],
    stem: "A 19-year-old man comes to the office because of a 10-year history of muscle cramps and stiffness that begin within minutes of starting strenuous exercise. If he rests briefly, he is able to resume the activity with less discomfort. After a weightlifting session yesterday, his urine was dark brown for several hours. Vital signs are within normal limits. Physical examination shows no abnormalities. During a forearm exercise test, the venous lactate concentration does not increase, whereas the venous ammonia concentration increases markedly. The most likely cause of this patient's condition is a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "Acid α-glucosidase" },
      { label: "B", text: "Carnitine palmitoyltransferase II" },
      { label: "C", text: "Debranching enzyme" },
      { label: "D", text: "Glucose-6-phosphatase" },
      { label: "E", text: "Myoadenylate deaminase" },
      { label: "F", text: "Myophosphorylase" }
    ],
    answer: "F"
  },
  {
    id: "q246",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 26-year-old man comes to the office because of a 9-month history of low back pain and stiffness. The stiffness is worst on awakening, lasts more than 1 hour, and improves with exercise but not with rest. One year ago he had an episode of pain, redness, and sensitivity to light in the right eye that resolved with eye drops. Physical examination shows decreased forward flexion of the lumbar spine and decreased chest expansion. There is tenderness over both buttocks. X-rays of the pelvis are most likely to show which of the following?",
    options: [
      { label: "A", text: "Avascular necrosis of the femoral heads" },
      { label: "B", text: "Bilateral sacroiliac joint erosions" },
      { label: "C", text: "Lytic lesions of the iliac bones" },
      { label: "D", text: "Osteophytes of the hip joints" },
      { label: "E", text: "Widening of the pubic symphysis" }
    ],
    answer: "B"
  },
  {
    id: "q247",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A male newborn is evaluated in the neonatal intensive care unit 3 days after delivery at 27 weeks' gestation because of increasing difficulty breathing. Pulse is 168/min, respirations are 64/min, and blood pressure is 52/18 mm Hg. Physical examination shows bounding peripheral pulses and a continuous murmur heard best below the left clavicle. Echocardiography confirms the diagnosis. The most appropriate pharmacotherapy for this patient has which of the following mechanisms of action?",
    options: [
      { label: "A", text: "Blockade of β₁-adrenergic receptors" },
      { label: "B", text: "Inhibition of angiotensin-converting enzyme" },
      { label: "C", text: "Inhibition of phosphodiesterase type 3" },
      { label: "D", text: "Inhibition of prostaglandin synthesis" },
      { label: "E", text: "Stimulation of nitric oxide release" }
    ],
    answer: "D"
  },
  {
    id: "q248",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 68-year-old man dies in the hospital of progressive heart failure. He had a 6-year history of ischemic cardiomyopathy, and during the months before his death he had shortness of breath when lying flat and a cough productive of rust-tinged sputum. At autopsy, the lungs are heavy, firm, and brown. Microscopic examination of the lungs shows thickened alveolar septa and numerous alveolar macrophages filled with golden-brown granules that stain with Prussian blue. The pigment in these macrophages is most likely derived from which of the following?",
    options: [
      { label: "A", text: "Bile pigment" },
      { label: "B", text: "Extravasated erythrocytes" },
      { label: "C", text: "Inhaled carbon" },
      { label: "D", text: "Peroxidized membrane lipids" }
    ],
    answer: "B"
  },
  {
    id: "q249",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 24-year-old woman participates in a study of exercise physiology. Measurements are obtained while she is at rest and again during maximal exercise on a cycle ergometer. Compared with the values at rest, which of the following sets of changes is most likely during maximal exercise?",
    optionHeaders: ["Stroke Volume", "Total Peripheral Resistance", "Arteriovenous Oxygen Difference"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "B"
  },
  {
    id: "q250",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 63-year-old man is brought to the emergency department 30 minutes after the sudden onset of severe chest pain that radiates to his back between the shoulder blades. He has a 20-year history of hypertension and has not taken his medications for several months. Pulse is 108/min; blood pressure is 188/104 mm Hg in the right arm and 142/86 mm Hg in the left arm. Cardiac examination shows a grade 2/6, early diastolic murmur at the right sternal border. ECG shows sinus tachycardia with no ST-segment changes. Chest x-ray shows a widened mediastinum. CT angiography of the chest is most likely to show which of the following?",
    options: [
      { label: "A", text: "Filling defect in a pulmonary artery" },
      { label: "B", text: "Intimal flap in the ascending aorta" },
      { label: "C", text: "Pericardial thickening with calcification" },
      { label: "D", text: "Pneumomediastinum" },
      { label: "E", text: "Saccular aneurysm of the aortic arch" }
    ],
    answer: "B"
  },
  {
    id: "q251",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 15-year-old girl is brought to the office for a sports preparticipation examination. She says she gets headaches and that her legs cramp when she runs. She has no history of serious illness and takes no medications. Blood pressure is 152/94 mm Hg in the right arm. Physical examination shows weak femoral pulses that are delayed compared with the radial pulses. A grade 2/6 systolic murmur is heard over the left side of the back between the scapulae. Chest x-ray shows notching of the inferior margins of the fourth through eighth ribs. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Aneurysm of the ascending aorta" },
      { label: "B", text: "Patent ductus arteriosus" },
      { label: "C", text: "Postductal narrowing of the aorta" },
      { label: "D", text: "Stenosis of the renal arteries" },
      { label: "E", text: "Supravalvular aortic stenosis" }
    ],
    answer: "C"
  },
  {
    id: "q252",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 52-year-old man comes to the emergency department because of a 4-day history of persistent vomiting. He has a history of peptic ulcer disease and has felt full after eating small amounts for the past 2 months. He appears lethargic. Pulse is 112/min, and blood pressure is 96/60 mm Hg while supine. Physical examination shows dry mucous membranes and decreased skin turgor. Upper endoscopy shows narrowing of the pylorus by scar tissue. Arterial blood gas analysis on room air is most likely to show which of the following sets of findings?",
    optionHeaders: ["pH", "PCO₂", "HCO₃⁻"],
    options: [
      { label: "A", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "D", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "A"
  },
  {
    id: "q253",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 61-year-old man is brought to the emergency department by his neighbor because of a 2-day history of confusion. The neighbor says that for the past 3 months the patient has drunk about 5 L of beer daily and has eaten almost no solid food. Pulse is 84/min, and blood pressure is 124/76 mm Hg. Physical examination shows moist mucous membranes and no edema. He is oriented to person but not to place or time. Results of laboratory studies are shown:\n\nSerum Na⁺: 118 mEq/L\nSerum osmolality: 248 mOsmol/kg H₂O\nUrine osmolality: 60 mOsmol/kg H₂O\n\nWhich of the following is the most likely cause of this patient's hyponatremia?",
    options: [
      { label: "A", text: "Decreased effective arterial volume" },
      { label: "B", text: "Excess antidiuretic hormone" },
      { label: "C", text: "Mineralocorticoid deficiency" },
      { label: "D", text: "Osmotic shift of water from cells" },
      { label: "E", text: "Reduced dietary solute intake" }
    ],
    answer: "E"
  },
  {
    id: "q254",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 64-year-old man comes to the office because of a 3-week history of constipation, increased urination, and difficulty concentrating. He has smoked two packs of cigarettes daily for 25 years. Physical examination shows dry mucous membranes. Chest x-ray shows a 5-cm cavitary mass near the right hilum. A biopsy specimen of the mass shows nests of polygonal cells with keratin pearls and intercellular bridges. Results of serum studies are shown:\n\nCa²⁺: 13.8 mg/dL\nPhosphorus: 2.1 mg/dL\nParathyroid hormone: 6 pg/mL (N=10–65)\n\nA bone scan shows no abnormalities. Which of the following is the most likely cause of this patient's hypercalcemia?",
    options: [
      { label: "A", text: "Ectopic calcitriol production" },
      { label: "B", text: "Ectopic parathyroid hormone secretion" },
      { label: "C", text: "Osteolytic metastases" },
      { label: "D", text: "Parathyroid adenoma" },
      { label: "E", text: "Parathyroid hormone–related peptide secretion" }
    ],
    answer: "E"
  },
  {
    id: "q255",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 41-year-old man comes to the office for a follow-up examination. He has passed three kidney stones during the past 2 years; analysis of the most recent stone showed calcium oxalate. He drinks 3 L of water daily. Serum calcium and parathyroid hormone concentrations are within the reference ranges. A 24-hour urine collection shows increased calcium excretion. Hydrochlorothiazide is prescribed. This drug is most likely to decrease stone formation in this patient through which of the following effects?",
    options: [
      { label: "A", text: "Alkalinization of the urine" },
      { label: "B", text: "Decreased intestinal oxalate absorption" },
      { label: "C", text: "Decreased uric acid synthesis" },
      { label: "D", text: "Increased distal calcium reabsorption" },
      { label: "E", text: "Increased urinary citrate excretion" }
    ],
    answer: "D"
  },
  {
    id: "q256",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 2-month-old boy is brought to the office for a well-child examination. His 3-year-old sister was hospitalized last year for pneumococcal pneumonia. He receives a pneumococcal vaccine in which capsular polysaccharides are covalently linked to a carrier protein. A vaccine that contains the polysaccharides alone is not used at this age. Linking the polysaccharides to the protein improves the antibody response in infants primarily through which of the following mechanisms?",
    options: [
      { label: "A", text: "Alternative complement activation" },
      { label: "B", text: "B-lymphocyte receptor cross-linking" },
      { label: "C", text: "Cytotoxic T-lymphocyte activation" },
      { label: "D", text: "Helper T-lymphocyte activation" },
      { label: "E", text: "Natural killer cell activation" }
    ],
    answer: "D"
  },
  {
    id: "q257",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 67-year-old man is evaluated in the intensive care unit because his urine output has been 15 mL/h for the past 12 hours. Two days ago he underwent emergency repair of a ruptured abdominal aortic aneurysm; his systolic blood pressure was below 80 mm Hg for 40 minutes during the operation. Current blood pressure is 128/74 mm Hg. Results of laboratory studies are shown:\n\nSerum urea nitrogen: 48 mg/dL\nSerum creatinine: 3.2 mg/dL\nUrine Na⁺: 58 mEq/L\nFractional excretion of sodium: 3.4%\nUrine osmolality: 310 mOsmol/kg H₂O\n\nMicroscopic examination of the urine sediment is most likely to show which of the following?",
    options: [
      { label: "A", text: "Brown granular casts" },
      { label: "B", text: "Eosinophils" },
      { label: "C", text: "Erythrocyte casts" },
      { label: "D", text: "Fatty casts" },
      { label: "E", text: "Leukocyte casts" }
    ],
    answer: "A"
  },
  {
    id: "q258",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 47-year-old man comes to the office because of a 3-month history of bloody nasal discharge and facial pain; during the past 2 weeks he has also had a cough productive of blood-streaked sputum. Physical examination shows collapse of the nasal bridge and a perforation of the nasal septum. Chest x-ray shows multiple bilateral nodules, several with central cavitation. His serum creatinine concentration is 2.3 mg/dL, and urinalysis shows erythrocyte casts. Serum studies are most likely to show antibodies against which of the following?",
    options: [
      { label: "A", text: "Double-stranded DNA" },
      { label: "B", text: "Glomerular basement membrane" },
      { label: "C", text: "Myeloperoxidase" },
      { label: "D", text: "Phospholipase A2 receptor" },
      { label: "E", text: "Proteinase 3" }
    ],
    answer: "E"
  },
  {
    id: "q259",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition", "pathology"],
    stem: "A 36-year-old woman with Crohn disease comes to the office because of a 6-month history of greasy, foul-smelling stools and a 5-kg (11-lb) weight loss. One year ago she underwent resection of 120 cm of the terminal ileum because of a stricture. She says she has also had difficulty seeing at night. Physical examination shows a well-healed abdominal incision. Stool fat excretion is increased. Which of the following is the most likely cause of this patient's fat malabsorption?",
    options: [
      { label: "A", text: "Brush-border enzyme deficiency" },
      { label: "B", text: "Lymphatic obstruction" },
      { label: "C", text: "Pancreatic lipase deficiency" },
      { label: "D", text: "Reduced bile acid pool" },
      { label: "E", text: "Villous atrophy" }
    ],
    answer: "D"
  },
  {
    id: "q260",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "physiology", "nutrition"],
    stem: "A 30-year-old man is brought to a field clinic during a cholera outbreak that followed regional flooding. He has a 12-hour history of profuse watery diarrhea; the stool is pale gray with flecks of mucus. Pulse is 108/min, and blood pressure is 102/64 mm Hg. Physical examination shows sunken eyes and decreased skin turgor. He is treated with an oral rehydration solution, and his condition improves although the diarrhea continues. The effectiveness of this solution depends most directly on which of the following in the small intestine?",
    options: [
      { label: "A", text: "Chloride-bicarbonate exchange" },
      { label: "B", text: "Paracellular glucose diffusion" },
      { label: "C", text: "Sodium-glucose cotransport" },
      { label: "D", text: "Sodium-hydrogen exchange" },
      { label: "E", text: "Sodium-potassium-chloride cotransport" }
    ],
    answer: "C"
  },
  {
    id: "q261",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 38-year-old woman comes to the office because of a 3-month history of fatigue. Her mother had endometrial cancer at the age of 45 years, and a maternal uncle died of colon cancer at the age of 42 years. Physical examination shows pale conjunctivae. Her hemoglobin concentration is 9.1 g/dL, and test of the stool for occult blood is positive. Colonoscopy shows a 4-cm mass in the ascending colon and no polyps. A biopsy specimen of the mass shows adenocarcinoma. The most likely underlying cause of this patient's condition is an inherited defect in which of the following?",
    options: [
      { label: "A", text: "Base excision repair" },
      { label: "B", text: "DNA mismatch repair" },
      { label: "C", text: "Homologous recombination" },
      { label: "D", text: "Nonhomologous end joining" },
      { label: "E", text: "Nucleotide excision repair" }
    ],
    answer: "B"
  },
  {
    id: "q262",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 27-year-old man comes to the office because of a 6-week history of bloody diarrhea with mucus, lower abdominal cramps, and a frequent urge to defecate. He has not traveled recently and has not taken antibiotics. Temperature is 37.6°C (99.7°F). Abdominal examination shows mild tenderness of the left lower quadrant. Colonoscopy shows continuous erythema, friability, and shallow ulcers extending from the anal verge to the splenic flexure; the mucosa proximal to this is normal. A biopsy specimen of the affected colon is most likely to show which of the following?",
    options: [
      { label: "A", text: "Flask-shaped ulcers with trophozoites" },
      { label: "B", text: "Lymphoid aggregates in the muscularis" },
      { label: "C", text: "Noncaseating granulomas" },
      { label: "D", text: "Pseudomembranes" },
      { label: "E", text: "Superficial crypt abscesses" }
    ],
    answer: "E"
  },
  {
    id: "q263",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 45-year-old woman comes to the office because of a 4-month history of episodes of sweating, tremor, and confusion that occur about 2 hours after meals, especially meals that contain sweets; the symptoms resolve when she drinks juice. She has not had symptoms on awakening in the morning or when she skips meals. She underwent Roux-en-Y gastric bypass 18 months ago and has had a 45-kg (99-lb) weight loss. Her only medication is a multivitamin. Her fasting serum glucose concentration is 84 mg/dL. During an observed episode, serum glucose concentration is 42 mg/dL, and serum insulin and C-peptide concentrations are increased. Which of the following is the most likely cause of this patient's episodes?",
    options: [
      { label: "A", text: "Exaggerated incretin secretion" },
      { label: "B", text: "Exogenous insulin use" },
      { label: "C", text: "Glucagon deficiency" },
      { label: "D", text: "Insulin receptor antibodies" },
      { label: "E", text: "Insulin-secreting tumor" }
    ],
    answer: "A"
  },
  {
    id: "q264",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 29-year-old woman, gravida 3, para 1, aborta 2, comes to the office for evaluation before attempting another pregnancy. Her two pregnancy losses occurred at 16 and 18 weeks' gestation; her third pregnancy ended with a cesarean delivery at 34 weeks' gestation because of breech presentation. Pelvic examination shows a single cervix. MRI of the pelvis shows a uterus with two separate horns divided by a deep indentation of the fundus. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Failed canalization of the vaginal plate" },
      { label: "B", text: "Failed regression of the mesonephric ducts" },
      { label: "C", text: "Incomplete fusion of the paramesonephric ducts" },
      { label: "D", text: "Incomplete resorption of the uterovaginal septum" },
      { label: "E", text: "Paramesonephric duct agenesis" }
    ],
    answer: "C"
  },
  {
    id: "q265",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 16-year-old girl is brought to the office because she has never had a menstrual period. She is 142 cm (4 ft 8 in) tall and weighs 44 kg (97 lb); BMI is 22 kg/m². Physical examination shows a low posterior hairline and a broad chest with widely spaced nipples. Breast development is sexual maturity rating 1, and pubic hair development is sexual maturity rating 3. Her serum follicle-stimulating hormone concentration is increased. Pelvic ultrasonography shows a small uterus; the ovaries are not visualized. Chromosomal analysis is most likely to show which of the following karyotypes?",
    options: [
      { label: "A", text: "45,X" },
      { label: "B", text: "46,XX" },
      { label: "C", text: "46,XY" },
      { label: "D", text: "47,XXX" },
      { label: "E", text: "47,XXY" }
    ],
    answer: "A"
  },
  {
    id: "q266",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 62-year-old woman comes to the office for a follow-up examination 4 weeks after she underwent lumpectomy for invasive ductal carcinoma of the right breast. Her last menstrual period was 11 years ago. The tumor cells were positive for estrogen receptors and negative for HER2. The physician recommends anastrozole rather than tamoxifen because the patient has a history of deep venous thrombosis. Which of the following best describes the effect of anastrozole?",
    options: [
      { label: "A", text: "Decreased ovarian estradiol secretion" },
      { label: "B", text: "Degradation of estrogen receptors" },
      { label: "C", text: "Increased hepatic estrogen clearance" },
      { label: "D", text: "Reduced conversion of androgens to estrogens" },
      { label: "E", text: "Suppression of gonadotropin release" }
    ],
    answer: "D"
  },
  {
    id: "q267",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "pathology"],
    stem: "A 32-year-old man comes to the office because of a 2-month history of a lump in his neck. His mother died of thyroid cancer at the age of 44 years and had previously undergone removal of an adrenal tumor. Physical examination shows a 2-cm, firm nodule in the right lobe of the thyroid gland. Thyroidectomy is performed. Microscopic examination of the nodule shows nests of polygonal cells in a stroma that stains with Congo red. This patient's tumor most likely arose from which of the following cells?",
    options: [
      { label: "A", text: "Chief cells" },
      { label: "B", text: "Chromaffin cells" },
      { label: "C", text: "Follicular cells" },
      { label: "D", text: "Oxyphil cells" },
      { label: "E", text: "Parafollicular cells" }
    ],
    answer: "E"
  },
  {
    id: "q268",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 24-year-old man comes to the clinic because of a 3-day history of burning with urination and a yellow discharge from the penis. He has had the same symptoms twice during the past 2 years; each time, a Gram stain of the discharge showed gram-negative diplococci within neutrophils, and his symptoms resolved after antibiotic treatment. He has had four sexual partners during the past year and uses condoms inconsistently. Tests for HIV infection are negative. Which of the following best explains this patient's lack of immunity to reinfection with this organism?",
    options: [
      { label: "A", text: "Biofilm formation" },
      { label: "B", text: "Intracellular dormancy" },
      { label: "C", text: "Polysaccharide capsule" },
      { label: "D", text: "Superantigen production" },
      { label: "E", text: "Variation of pilus antigens" }
    ],
    answer: "E"
  },
  {
    id: "q269",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 44-year-old woman comes to the office for a follow-up examination. She has a 3-year history of hypertension that has not been controlled despite treatment with amlodipine, lisinopril, and metoprolol. She says she has had muscle weakness and has been urinating more often at night. She does not take diuretics. Blood pressure is 168/102 mm Hg. Physical examination shows no edema. Results of laboratory studies are shown:\n\nSerum Na⁺: 146 mEq/L\nSerum K⁺: 2.9 mEq/L\nSerum HCO₃⁻: 32 mEq/L\nPlasma renin activity: 0.2 ng/mL/h (N=0.6–4.0)\nSerum aldosterone: 38 ng/dL (N=2–9)\n\nWhich of the following is the most likely cause of this patient's hypertension?",
    options: [
      { label: "A", text: "Adrenal medullary tumor" },
      { label: "B", text: "Epithelial sodium channel mutation" },
      { label: "C", text: "Juxtaglomerular cell tumor" },
      { label: "D", text: "Renal artery stenosis" },
      { label: "E", text: "Zona glomerulosa adenoma" }
    ],
    answer: "E"
  },
  {
    id: "q270",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "During a phase 1 study, a healthy 30-year-old man receives a single intravenous dose of a new antibiotic that is eliminated by first-order kinetics. Plasma concentrations of the drug are shown. If the drug is instead given by continuous intravenous infusion at a constant rate, which of the following best approximates the time required for the plasma concentration to reach 94% of its steady-state value?",
    stemBlocks: [
      {"type":"paragraph","text":"During a phase 1 study, a healthy 30-year-old man receives a single intravenous dose of a new antibiotic that is eliminated by first-order kinetics. Plasma concentrations of the drug are shown."},
      {"type":"chart","variant":"line","title":"Plasma drug concentration after a single intravenous dose","labels":["0 h: 32","3 h: 16","6 h: 8","9 h: 4","12 h: 2"],"values":[32,16,8,4,2],"caption":"Each point is labelled with the hours after the dose and the plasma concentration measured at that time, in μg/mL"},
      {"type":"paragraph","text":"If the drug is instead given by continuous intravenous infusion at a constant rate, which of the following best approximates the time required for the plasma concentration to reach 94% of its steady-state value?"}
    ],
    options: [
      { label: "A", text: "3 hours" },
      { label: "B", text: "6 hours" },
      { label: "C", text: "9 hours" },
      { label: "D", text: "12 hours" },
      { label: "E", text: "24 hours" }
    ],
    answer: "D"
  },
  {
    id: "q271",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "pathology"],
    stem: "A 46-year-old man with alcohol use disorder is brought to the emergency department by police because he was found unresponsive on a park bench. A friend says that the patient has been drinking heavily for the past 3 days and has eaten nothing during this time. He appears thin. Temperature is 36.1°C (97.0°F), pulse is 104/min, and blood pressure is 102/64 mm Hg. He withdraws from painful stimuli but does not open his eyes. His serum glucose concentration is 34 mg/dL; urine ketones are present. Which of the following is the most likely cause of this patient's hypoglycemia?",
    options: [
      { label: "A", text: "Carnitine deficiency" },
      { label: "B", text: "Decreased glucagon secretion" },
      { label: "C", text: "Glycogen phosphorylase inhibition" },
      { label: "D", text: "Increased hepatic NADH/NAD⁺ ratio" },
      { label: "E", text: "Increased insulin secretion" }
    ],
    answer: "D"
  },
  {
    id: "q272",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "nutrition"],
    stem: "A 9-year-old boy is brought to the office because of a 6-month history of blurred vision. He receives special education services because of intellectual disability, and he was hospitalized 1 year ago for a deep venous thrombosis of the left leg. He is at the 97th percentile for height and 40th percentile for weight. Physical examination shows long, slender fingers and downward displacement of both lenses. Plasma homocysteine and methionine concentrations are increased. After 4 weeks of treatment with high doses of pyridoxine, both concentrations decrease markedly. The most likely cause of this patient's condition is a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "Cystathionine β-synthase" },
      { label: "B", text: "Cystathionine γ-lyase" },
      { label: "C", text: "Methionine adenosyltransferase" },
      { label: "D", text: "Methionine synthase" },
      { label: "E", text: "Methylenetetrahydrofolate reductase" }
    ],
    answer: "A"
  },
  {
    id: "q273",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 27-year-old man comes to the office because of a 2-month history of headaches, blurred vision, dry skin, hair loss, and aching in his legs. He is a competitive bodybuilder and for the past 6 months has taken large daily doses of several vitamin supplements that he purchased online. He takes no other medications. Physical examination shows swelling of both optic discs, dry and scaling skin with cracks at the corners of the mouth, and a liver edge that is palpated 3 cm below the right costal margin. A CT scan of the head shows no abnormalities. Excessive intake of which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Vitamin A" },
      { label: "B", text: "Vitamin B6" },
      { label: "C", text: "Vitamin C" },
      { label: "D", text: "Vitamin D" },
      { label: "E", text: "Vitamin E" }
    ],
    answer: "A"
  },
  {
    id: "q274",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A study is conducted to assess fasting serum total cholesterol concentrations in 10,000 adults in a community. The values are normally distributed, with a mean of 200 mg/dL and a standard deviation of 20 mg/dL. Which of the following is the best estimate of the number of adults in this study who have a concentration greater than 240 mg/dL?",
    options: [
      { label: "A", text: "50" },
      { label: "B", text: "250" },
      { label: "C", text: "500" },
      { label: "D", text: "1600" },
      { label: "E", text: "3200" }
    ],
    answer: "B"
  },
  {
    id: "q275",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators enroll 8000 nurses who do not have diabetes mellitus and record each participant's usual intake of sugar-sweetened beverages by questionnaire. The participants are contacted every 2 years for 12 years to determine who has developed type 2 diabetes mellitus. The incidence of diabetes is then compared between participants with high intake and those with low intake. Which of the following best describes this study design?",
    options: [
      { label: "A", text: "Case-control study" },
      { label: "B", text: "Cross-sectional study" },
      { label: "C", text: "Nested case-control study" },
      { label: "D", text: "Prospective cohort study" },
      { label: "E", text: "Retrospective cohort study" }
    ],
    answer: "D"
  },
  {
    id: "q276",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A cohort study is conducted to evaluate the association between use of a new oral hypoglycemic drug and hospitalization for heart failure. Overall, the relative risk among users compared with nonusers is 2.0. Among participants who have chronic kidney disease, the relative risk is 6.0; among participants who do not, it is 1.2. Participants with and without chronic kidney disease are equally likely to use the drug. Which of the following best describes the role of chronic kidney disease in this study?",
    options: [
      { label: "A", text: "Ascertainment bias" },
      { label: "B", text: "Confounding" },
      { label: "C", text: "Effect modification" },
      { label: "D", text: "Observer bias" },
      { label: "E", text: "Recall bias" },
      { label: "F", text: "Selection bias" }
    ],
    answer: "C"
  },
  {
    id: "q277",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 46-year-old man is brought to the emergency department 40 minutes after he sustained abdominal injuries in a motorcycle collision. Pulse is 118/min, and blood pressure is 98/60 mm Hg. A CT scan of the abdomen shows a splenic laceration with a large amount of blood in the peritoneal cavity. He is alert and oriented. He says he is a Jehovah's Witness and will not accept blood products even if he might die without them; he accurately repeats the risks that the physician has explained. His wife, who does not share his faith, asks the physician to give him blood if it becomes necessary during the operation. Which of the following is the most appropriate response by the physician to the patient's wife?",
    options: [
      { label: "A", text: "\"I know this is frightening, but I must respect his decision.\"" },
      { label: "B", text: "\"I will ask the hospital attorney to obtain a court order.\"" },
      { label: "C", text: "\"If he loses consciousness, you will be able to decide for him.\"" },
      { label: "D", text: "\"Let us ask a psychiatrist whether he is thinking clearly.\"" },
      { label: "E", text: "\"We will give blood only if his life is in immediate danger.\"" }
    ],
    answer: "A"
  },
  {
    id: "q278",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 58-year-old woman with hypertension and type 2 diabetes mellitus comes to the office for a follow-up examination. Blood pressure is 164/98 mm Hg, and her hemoglobin A1c is 9.4%. Pharmacy records show that she has filled her prescriptions in only 3 of the past 8 months. When asked about her medications, she looks down and says, \"I take them when I can.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"If you do not take your medications, you could have a stroke.\"" },
      { label: "B", text: "\"The pharmacy tells me that you have not been filling your prescriptions.\"" },
      { label: "C", text: "\"What gets in the way of taking them on the other days?\"" },
      { label: "D", text: "\"Why have you not been taking your medications as prescribed?\"" },
      { label: "E", text: "\"Would it help if a family member managed your medications?\"" }
    ],
    answer: "C"
  },
  {
    id: "q279",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 71-year-old man with metastatic pancreatic cancer is visited at home by his physician. He enrolled in hospice care 3 weeks ago. He rates his abdominal pain as 8 on a 10-point scale despite his current medications. As the physician prepares to leave, the patient says, \"I can't do this anymore. Can you give me something to end it?\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"I am not able to do that, because it is against the law.\"" },
      { label: "B", text: "\"I will increase your morphine so that you can sleep most of the day.\"" },
      { label: "C", text: "\"I would like a psychiatrist to see whether you are depressed.\"" },
      { label: "D", text: "\"Tell me more about what has become unbearable for you.\"" },
      { label: "E", text: "\"What does your family think about your wanting to give up?\"" }
    ],
    answer: "D"
  },
  {
    id: "q280",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 9-month-old boy is brought to the emergency department by his mother's boyfriend because he has refused to move his left leg since this morning. The boyfriend says the infant rolled off a couch yesterday. Physical examination shows swelling of the left thigh and several bruises on the back. X-rays show a spiral fracture of the left femur and healing fractures of the posterior aspects of three ribs. The boyfriend says he wants to take the infant home and return later with the mother. Which of the following is the most appropriate next step?",
    options: [
      { label: "A", text: "Admit the infant and notify child protective services" },
      { label: "B", text: "Ask the boyfriend whether he injured the infant" },
      { label: "C", text: "Discharge the infant after the mother arrives" },
      { label: "D", text: "Obtain testing for osteogenesis imperfecta" }
    ],
    answer: "A"
  },
  {
    id: "q281",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 71-year-old woman comes to the emergency department because of a 3-hour history of palpitations and light-headedness. She has hypertension treated with lisinopril. She does not smoke cigarettes or drink alcohol. Temperature is 36.8°C (98.2°F), pulse is 132/min, respirations are 18/min, and blood pressure is 118/72 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 97%. The lungs are clear to auscultation, and there is no peripheral edema. An ECG rhythm strip is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Atrial fibrillation" },
      { label: "B", text: "Atrial flutter" },
      { label: "C", text: "Multifocal atrial tachycardia" },
      { label: "D", text: "Paroxysmal supraventricular tachycardia" },
      { label: "E", text: "Sinus tachycardia" },
      { label: "F", text: "Ventricular tachycardia" }
    ],
    answer: "A",
    media: { src: "img/q281-rhythm-strip.svg", alt: "A six-second electrocardiographic rhythm strip on a millimeter grid." }
  },
  {
    id: "q282",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 34-year-old man participates in a study of cardiac function. Left ventricular pressure and volume are measured during a single cardiac cycle before and immediately after the intravenous infusion of drug X. The findings are shown. Which of the following is the most likely explanation for the change after the infusion of drug X?",
    options: [
      { label: "A", text: "Decreased preload" },
      { label: "B", text: "Increased afterload" },
      { label: "C", text: "Increased contractility" },
      { label: "D", text: "Increased heart rate" },
      { label: "E", text: "Increased preload" }
    ],
    answer: "B",
    media: { src: "img/q282-pressure-volume.svg", alt: "A graph of left ventricular pressure against left ventricular volume with two loops, one labeled Before and one labeled After." }
  },
  {
    id: "q283",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 66-year-old man is admitted to the hospital because of a 1-day history of palpitations. An ECG shows atrial flutter. He is given an intravenous antiarrhythmic drug to restore sinus rhythm. Thirty minutes later, he loses consciousness for 20 seconds. A rhythm strip recorded during the episode is shown. Serum potassium and magnesium concentrations are within the reference ranges. This adverse effect is most likely caused by which of the following actions of the drug?",
    options: [
      { label: "A", text: "Blockade of delayed rectifier potassium channels" },
      { label: "B", text: "Blockade of fast sodium channels" },
      { label: "C", text: "Blockade of L-type calcium channels" },
      { label: "D", text: "Inhibition of Na⁺-K⁺-ATPase" },
      { label: "E", text: "Stimulation of β₁-adrenergic receptors" }
    ],
    answer: "A",
    media: { src: "img/q283-rhythm-strip.svg", alt: "An electrocardiographic rhythm strip on a millimeter grid." }
  },
  {
    id: "q284",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 46-year-old woman comes to the office because of a 3-month history of progressive shortness of breath with exertion and noisy breathing. Five months ago, she was hospitalized for severe pneumonia and required endotracheal intubation and mechanical ventilation for 3 weeks. She has never smoked cigarettes. Temperature is 37.0°C (98.6°F), pulse is 82/min, respirations are 18/min, and blood pressure is 122/76 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 98%. The lungs are clear to auscultation. A chest x-ray shows no abnormalities. A flow-volume loop is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Asthma" },
      { label: "B", text: "Emphysema" },
      { label: "C", text: "Pulmonary fibrosis" },
      { label: "D", text: "Respiratory muscle weakness" },
      { label: "E", text: "Tracheal stenosis" }
    ],
    answer: "E",
    media: { src: "img/q284-flow-volume.svg", alt: "A graph of airflow against exhaled volume with two loops, one labeled Predicted and one labeled Patient." }
  },
  {
    id: "q285",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 64-year-old man comes to the office because of a 2-year history of progressive shortness of breath with exertion. He has smoked one pack of cigarettes daily for 40 years. Temperature is 37.0°C (98.6°F), pulse is 88/min, respirations are 22/min, and blood pressure is 134/82 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 91%. Physical examination shows an increased anteroposterior diameter of the chest and decreased breath sounds bilaterally. A chest x-ray shows flattening of the diaphragm and hyperlucent lung fields. A tracing of lung volumes in a healthy person is shown. Compared with this tracing, which of the following labeled measurements is most likely to be increased in this patient?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "D",
    media: { src: "img/q285-lung-volumes.svg", alt: "A tracing of lung volume over time with five intervals labeled A through E." }
  },
  {
    id: "q286",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old man with type 2 diabetes mellitus comes to the office for a follow-up examination. His hemoglobin A1c is 8.4% despite treatment with metformin, and a second drug is added to his regimen. Four weeks later, his renal handling of glucose is measured again. The graph shows the relationship between plasma glucose concentration and the renal handling of glucose before and after treatment with the new drug. Which of the following is the most likely target of the new drug?",
    options: [
      { label: "A", text: "ATP-sensitive potassium channels" },
      { label: "B", text: "Dipeptidyl peptidase-4" },
      { label: "C", text: "Intestinal α-glucosidase" },
      { label: "D", text: "Peroxisome proliferator–activated receptor γ" },
      { label: "E", text: "Sodium-glucose cotransporter 2" }
    ],
    answer: "E",
    media: { src: "img/q286-glucose-handling.svg", alt: "A graph of glucose filtered, reabsorbed, and excreted by the kidneys against plasma glucose concentration, before treatment and after treatment." }
  },
  {
    id: "q287",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 34-year-old man comes to the office because of a 3-week history of fever, dry cough, and chest pain that worsens with inspiration. During the past week, he also has had joint pain and tender red nodules on both shins. One month ago, he returned from 8 weeks of work at an archaeological excavation in the San Joaquin Valley of California. Temperature is 38.3°C (100.9°F), pulse is 92/min, respirations are 18/min, and blood pressure is 124/78 mm Hg. Crackles are heard over the right lower lung field. A chest x-ray shows an infiltrate in the right lower lobe and enlarged hilar lymph nodes. Microscopic examination of a sputum specimen shows large, thick-walled spherical structures filled with endospores. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Blastomyces dermatitidis" },
      { label: "B", text: "Coccidioides immitis" },
      { label: "C", text: "Cryptococcus neoformans" },
      { label: "D", text: "Histoplasma capsulatum" },
      { label: "E", text: "Mycobacterium tuberculosis" },
      { label: "F", text: "Pneumocystis jirovecii" }
    ],
    answer: "B"
  },
  {
    id: "q288",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 26-year-old woman with Turner syndrome undergoes a CT scan of the abdomen because of a 2-day history of right flank pain. The scan shows a 4-mm stone in the right ureter. It also shows that the lower poles of the kidneys are joined by a band of renal tissue that crosses the midline anterior to the aorta at the level of the third lumbar vertebra. During fetal development, the ascent of this patient's kidneys was most likely arrested by which of the following arteries?",
    options: [
      { label: "A", text: "Common iliac" },
      { label: "B", text: "Inferior mesenteric" },
      { label: "C", text: "Median sacral" },
      { label: "D", text: "Renal" },
      { label: "E", text: "Superior mesenteric" }
    ],
    answer: "B"
  },
  {
    id: "q289",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "immunology"],
    stem: "A 2-year-old boy is brought to the office by his mother because of a 1-year history of recurrent ear infections and an itchy, scaly rash on his cheeks and the flexor surfaces of his arms. He has also had three prolonged nosebleeds. Physical examination shows eczematous patches and scattered petechiae over the legs. Laboratory studies show a platelet count of 42,000/mm³ with small platelets, a decreased serum IgM concentration, and increased serum IgA and IgE concentrations. The family pedigree is shown; the patient is indicated by the arrow. Which of the following is the probability that the patient's sister carries the mutation that causes this condition?",
    options: [
      { label: "A", text: "25%" },
      { label: "B", text: "50%" },
      { label: "C", text: "67%" },
      { label: "D", text: "75%" },
      { label: "E", text: "100%" }
    ],
    answer: "B",
    media: { src: "img/q289-pedigree.svg", alt: "A three-generation family pedigree. The patient is marked with an arrow." }
  },
  {
    id: "q290",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 34-year-old woman comes to the office because of a 4-month history of fatigue and shortness of breath with exertion. She has had heavy menstrual periods for 2 years. Pulse oximetry on room air shows an oxygen saturation of 98%. Physical examination shows pale conjunctivae. Laboratory studies show a hemoglobin concentration of 7.4 g/dL and a mean corpuscular volume of 68 μm³. In the graph shown, curve B represents the relationship between the partial pressure of oxygen and the oxygen content of blood in a healthy person. Which of the following curves best represents this relationship in this patient?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "C",
    media: { src: "img/q290-oxygen-content.svg", alt: "A graph of the oxygen content of blood against the partial pressure of oxygen with four curves labeled A through D." }
  },
  {
    id: "q291",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 44-year-old man with acute myeloid leukemia undergoes allogeneic hematopoietic stem cell transplantation from an HLA-matched unrelated donor. Four weeks later, he develops an itchy maculopapular rash on his palms, soles, and trunk and has six to eight watery stools daily. Physical examination shows jaundice. Laboratory studies show a serum total bilirubin concentration of 4.8 mg/dL and a serum alkaline phosphatase activity of 410 U/L. A biopsy specimen of the skin shows apoptotic keratinocytes along the dermoepidermal junction and a sparse infiltrate of lymphocytes. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Donor T lymphocytes reacting against recipient antigens" },
      { label: "B", text: "Preformed recipient antibodies against donor antigens" },
      { label: "C", text: "Reactivation of latent cytomegalovirus" },
      { label: "D", text: "Recipient T lymphocytes reacting against donor antigens" },
      { label: "E", text: "Toxic effect of the conditioning regimen" }
    ],
    answer: "A"
  },
  {
    id: "q292",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 62-year-old man comes to the emergency department in August because of a 1-week history of fever, chills, fatigue, and dark urine. He underwent splenectomy 10 years ago after a motor vehicle collision. Three weeks ago, he returned from a 2-week hiking vacation on the coast of Massachusetts. Temperature is 39.2°C (102.6°F), pulse is 108/min, respirations are 20/min, and blood pressure is 112/68 mm Hg. Physical examination shows scleral icterus. Laboratory studies show a hemoglobin concentration of 8.6 g/dL, an increased serum lactate dehydrogenase activity, and a decreased serum haptoglobin concentration. A peripheral blood smear shows erythrocytes that contain small rings and occasional groups of four organisms arranged in a cross. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Anaplasma phagocytophilum" },
      { label: "B", text: "Babesia microti" },
      { label: "C", text: "Borrelia burgdorferi" },
      { label: "D", text: "Ehrlichia chaffeensis" },
      { label: "E", text: "Plasmodium falciparum" },
      { label: "F", text: "Rickettsia rickettsii" }
    ],
    answer: "B"
  },
  {
    id: "q293",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 52-year-old woman comes to the office because of a 2-week history of fatigue and painful sores in her mouth. Three months ago, she began taking a drug once weekly for a newly diagnosed inflammatory joint disease. She says that she stopped taking the vitamin supplement that was prescribed with it. Temperature is 36.9°C (98.4°F), pulse is 94/min, respirations are 16/min, and blood pressure is 118/74 mm Hg. Physical examination shows pallor and shallow ulcers of the buccal mucosa. Laboratory studies show a hemoglobin concentration of 9.4 g/dL and a mean corpuscular volume of 112 μm³. A peripheral blood smear shows hypersegmented neutrophils. Serum vitamin B12 (cobalamin) concentration is within the reference range. The drug this patient takes most likely inhibits which of the following enzymes?",
    options: [
      { label: "A", text: "Dihydrofolate reductase" },
      { label: "B", text: "Dihydroorotate dehydrogenase" },
      { label: "C", text: "Inosine monophosphate dehydrogenase" },
      { label: "D", text: "Ribonucleotide reductase" },
      { label: "E", text: "Thymidylate synthase" }
    ],
    answer: "A"
  },
  {
    id: "q294",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 31-year-old woman comes to the office because of a 6-month history of burns on her hands that she does not feel. Last week, she picked up a hot pan and did not notice the injury until she saw a blister. Physical examination shows healing burns on the fingers of both hands. Sensation to pinprick and temperature is absent over the shoulders, arms, and hands bilaterally. Sensation to light touch, vibration, and joint position is intact throughout. Muscle strength is normal. A diagram of a cross section of the cervical spinal cord is shown. Damage at which of the following labeled sites is most likely responsible for this patient's findings?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "C",
    media: { src: "img/q294-spinal-cord.svg", alt: "A diagram of a cross section of the spinal cord with five sites labeled A through E." }
  },
  {
    id: "q295",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 72-year-old man comes to the office because of a 3-year history of progressive difficulty understanding conversations, especially in crowded restaurants. He says that the voices of women and children are the hardest to understand. He worked as an accountant and has no history of exposure to loud noise. He takes no medications. Otoscopic examination shows no abnormalities. The audiogram of the right ear is shown; findings in the left ear are similar. Which of the following is the most likely cause of this patient's hearing loss?",
    options: [
      { label: "A", text: "Effusion in the middle ear" },
      { label: "B", text: "Fixation of the ossicular chain" },
      { label: "C", text: "Loss of hair cells at the cochlear apex" },
      { label: "D", text: "Loss of hair cells at the cochlear base" },
      { label: "E", text: "Tumor of the vestibulocochlear nerve" }
    ],
    answer: "D",
    media: { src: "img/q295-audiogram.svg", alt: "An audiogram that shows hearing level against frequency for air conduction and bone conduction." }
  },
  {
    id: "q296",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 44-year-old woman is brought to the emergency department because of a 6-hour history of agitation, sweating, and tremor. She has major depressive disorder that has been treated with sertraline for 2 years. Three days ago, she began taking an antibiotic for a skin infection caused by methicillin-resistant Staphylococcus aureus. Temperature is 38.9°C (102.0°F), pulse is 118/min, respirations are 22/min, and blood pressure is 158/94 mm Hg. Physical examination shows diaphoresis, dilated pupils, and hyperactive bowel sounds. Deep tendon reflexes are 4+ in the lower extremities, and there is sustained ankle clonus. The antibiotic most likely caused this patient's condition by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of dopamine D2 receptors" },
      { label: "B", text: "Blockade of muscarinic receptors" },
      { label: "C", text: "Inhibition of acetylcholinesterase" },
      { label: "D", text: "Inhibition of cytochrome P450 enzymes" },
      { label: "E", text: "Inhibition of monoamine oxidase" }
    ],
    answer: "E"
  },
  {
    id: "q297",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old man with schizophrenia is brought to the office by his sister because of a 4-month history of involuntary movements of his mouth and tongue. He has taken haloperidol for 12 years, and the dose has not changed during the past 5 years. Physical examination shows repetitive lip smacking, protrusion of the tongue, and slow writhing movements of the fingers. Muscle tone is normal, and there is no tremor at rest. Which of the following is the most likely underlying mechanism of this patient's movements?",
    options: [
      { label: "A", text: "Blockade of dopamine D2 receptors in the hypothalamus" },
      { label: "B", text: "Degeneration of dopaminergic neurons in the substantia nigra" },
      { label: "C", text: "Excessive blockade of muscarinic receptors in the striatum" },
      { label: "D", text: "Loss of GABA-producing neurons in the caudate nucleus" },
      { label: "E", text: "Supersensitivity of dopamine D2 receptors in the striatum" }
    ],
    answer: "E"
  },
  {
    id: "q298",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 36-year-old man is brought to the emergency department because of a 3-week history of headache and low-grade fever and a 2-day history of confusion. He has HIV infection and has not taken antiretroviral therapy for 2 years. Temperature is 38.1°C (100.6°F), pulse is 96/min, respirations are 16/min, and blood pressure is 128/80 mm Hg. He is oriented to person but not to place or time. Neck flexion causes mild pain. Funduscopic examination shows bilateral papilledema. CT scan of the head shows no mass. A lumbar puncture is performed. Results of cerebrospinal fluid analysis are shown:\n\nOpening pressure: 340 mm H₂O\nLeukocyte count: 22/mm³ (90% lymphocytes)\nGlucose concentration: 32 mg/dL\nProtein concentration: 96 mg/dL\n\nAn India ink preparation of the cerebrospinal fluid shows round budding yeasts, each surrounded by a wide clear halo. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Candida albicans" },
      { label: "B", text: "Coccidioides immitis" },
      { label: "C", text: "Cryptococcus neoformans" },
      { label: "D", text: "Histoplasma capsulatum" },
      { label: "E", text: "Mycobacterium tuberculosis" },
      { label: "F", text: "Toxoplasma gondii" }
    ],
    answer: "C"
  },
  {
    id: "q299",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 16-year-old boy is brought to the office because of a 3-year history of muscle cramps and weakness that begin within minutes of starting exercise. His mother, sister, and brother have similar symptoms; his sister can no longer climb stairs, and his brother is affected only during competitive sports. Physical examination shows mild weakness of the proximal muscles of the arms and legs. Serum lactate concentration at rest is 4.8 mmol/L (N=0.5–2.2). The family pedigree is shown; the patient is indicated by the arrow. Which of the following best explains the difference in severity among the affected members of this family?",
    options: [
      { label: "A", text: "Anticipation" },
      { label: "B", text: "Genomic imprinting" },
      { label: "C", text: "Heteroplasmy" },
      { label: "D", text: "Locus heterogeneity" },
      { label: "E", text: "Uniparental disomy" }
    ],
    answer: "C",
    media: { src: "img/q299-pedigree.svg", alt: "A three-generation family pedigree. The patient is marked with an arrow." }
  },
  {
    id: "q300",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 27-year-old man comes to the emergency department 2 hours after he fell from his bicycle and landed on his right elbow. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 16/min, and blood pressure is 128/78 mm Hg. Physical examination of the right hand shows decreased sensation over the little finger. He cannot spread the fingers apart against resistance. When he grips a sheet of paper between the thumb and the side of the index finger, the interphalangeal joint of the thumb flexes. An x-ray of the right elbow shows a displaced fracture of the medial epicondyle of the humerus. Which of the following nerves is most likely injured?",
    options: [
      { label: "A", text: "Axillary" },
      { label: "B", text: "Median" },
      { label: "C", text: "Musculocutaneous" },
      { label: "D", text: "Radial" },
      { label: "E", text: "Ulnar" }
    ],
    answer: "E"
  },
  {
    id: "q301",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 19-year-old man who is a member of his college wrestling team comes to the office because of a 2-week history of an itchy rash on his right forearm. Physical examination shows a 4-cm, ring-shaped, scaly red plaque with a raised border and central clearing. Microscopic examination of skin scrapings treated with potassium hydroxide shows branching septate hyphae. Treatment with topical terbinafine is begun. Which of the following is the most likely mechanism of action of this drug?",
    options: [
      { label: "A", text: "Binding to ergosterol to form membrane pores" },
      { label: "B", text: "Disruption of microtubule function" },
      { label: "C", text: "Inhibition of cell wall glucan synthesis" },
      { label: "D", text: "Inhibition of lanosterol 14α-demethylase" },
      { label: "E", text: "Inhibition of squalene epoxidase" }
    ],
    answer: "E"
  },
  {
    id: "q302",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 68-year-old man comes to the office because of a 1-year history of dull, constant pain in his right thigh. His wife has noticed that he often asks her to repeat herself. Temperature is 37.1°C (98.8°F), pulse is 76/min, respirations are 14/min, and blood pressure is 136/84 mm Hg. Physical examination shows bowing of the right femur and warmth of the overlying skin. Serum studies show a calcium concentration of 9.4 mg/dL, a phosphorus concentration of 3.6 mg/dL, and an alkaline phosphatase activity of 620 U/L. An x-ray of the right femur shows a thickened cortex and coarse trabeculae. A bone biopsy specimen shows numerous large osteoclasts, some with as many as 100 nuclei, and a mosaic pattern of woven and lamellar bone. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Fibrous dysplasia" },
      { label: "B", text: "Metastatic prostate carcinoma" },
      { label: "C", text: "Osteitis fibrosa cystica" },
      { label: "D", text: "Osteomalacia" },
      { label: "E", text: "Osteopetrosis" },
      { label: "F", text: "Paget disease of bone" }
    ],
    answer: "F"
  },
  {
    id: "q303",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 41-year-old woman comes to the office because of a 2-year history of progressive difficulty swallowing both solid foods and liquids. She often regurgitates undigested food at night and has had a 5-kg (11-lb) weight loss during the past year. Temperature is 37.0°C (98.6°F), pulse is 72/min, respirations are 14/min, and blood pressure is 116/70 mm Hg. Physical examination shows no abnormalities. Upper endoscopy shows retained food in the esophagus but no mass or stricture. Esophageal manometry is performed. The pressure tracings recorded during a swallow of water are shown. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Degeneration of inhibitory myenteric neurons" },
      { label: "B", text: "Eosinophilic infiltration of the mucosa" },
      { label: "C", text: "Fibrous replacement of smooth muscle" },
      { label: "D", text: "Outpouching of pharyngeal mucosa" },
      { label: "E", text: "Peptic stricture formation" }
    ],
    answer: "A",
    media: { src: "img/q303-manometry.svg", alt: "Esophageal pressure tracings recorded at several levels over time during a swallow." }
  },
  {
    id: "q304",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["genetics", "nutrition", "pathology"],
    stem: "A 9-month-old girl is brought to the office because of poor weight gain and foul-smelling, greasy stools since the age of 2 months. Her parents are first cousins. She is at the 3rd percentile for weight. Physical examination shows a distended abdomen. A peripheral blood smear shows erythrocytes with irregular spiny projections. Serum studies show a total cholesterol concentration of 32 mg/dL, a triglyceride concentration of 8 mg/dL, and a decreased vitamin E concentration. A biopsy specimen of the duodenum obtained after an overnight fast shows enterocytes distended with clear lipid droplets. This patient's condition is most likely caused by a defect in which of the following proteins?",
    options: [
      { label: "A", text: "Apolipoprotein C-II" },
      { label: "B", text: "Cystic fibrosis transmembrane conductance regulator" },
      { label: "C", text: "Lipoprotein lipase" },
      { label: "D", text: "Low-density lipoprotein receptor" },
      { label: "E", text: "Microsomal triglyceride transfer protein" }
    ],
    answer: "E"
  },
  {
    id: "q305",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 29-year-old man comes to the office because of a 2-week history of abdominal cramps and bloody diarrhea with mucus. Six weeks ago, he returned from a 3-month stay in a rural village in South Asia, where he drank untreated well water. Temperature is 38.4°C (101.1°F), pulse is 98/min, respirations are 16/min, and blood pressure is 118/74 mm Hg. Abdominal examination shows tenderness of the right lower quadrant. Colonoscopy shows multiple ulcers in the cecum and ascending colon; the mucosa between the ulcers appears normal. A biopsy specimen shows a flask-shaped ulcer that undermines the adjacent mucosa. At its base are organisms that contain ingested erythrocytes. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Campylobacter jejuni" },
      { label: "B", text: "Clostridioides difficile" },
      { label: "C", text: "Cryptosporidium parvum" },
      { label: "D", text: "Entamoeba histolytica" },
      { label: "E", text: "Giardia lamblia" },
      { label: "F", text: "Shigella sonnei" }
    ],
    answer: "D"
  },
  {
    id: "q306",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "genetics"],
    stem: "A 24-year-old woman comes to the office for a routine health maintenance examination. She feels well. Her father and her brother have both been told that their serum calcium concentrations are high; neither has had kidney stones or fractures. Physical examination shows no abnormalities. The graph shows the relationship between serum calcium concentration and parathyroid hormone secretion in this patient and in healthy persons. Results of laboratory studies are shown:\n\nSerum calcium: 11.0 mg/dL\nSerum phosphorus: 3.1 mg/dL\nSerum parathyroid hormone: 58 pg/mL (N=10–65)\nUrine calcium (24-hour): 45 mg (N=100–300)\n\nWhich of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Activating mutation of the calcium-sensing receptor" },
      { label: "B", text: "Excess intake of vitamin D" },
      { label: "C", text: "Inactivating mutation of the calcium-sensing receptor" },
      { label: "D", text: "Parathyroid adenoma" },
      { label: "E", text: "Secretion of parathyroid hormone–related peptide" }
    ],
    answer: "C",
    media: { src: "img/q306-calcium-pth.svg", alt: "A graph of parathyroid hormone secretion against serum calcium concentration with two curves, one for healthy persons and one for the patient." }
  },
  {
    id: "q307",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 71-year-old man with metastatic adenocarcinoma of the prostate begins treatment with monthly depot injections of leuprolide. During the first week of treatment, his bone pain worsens. Two months later, his bone pain has improved, and his serum testosterone concentration has decreased from 480 ng/dL to 18 ng/dL. Which of the following best explains the decrease in this patient's serum testosterone concentration?",
    options: [
      { label: "A", text: "Competitive blockade of androgen receptors" },
      { label: "B", text: "Competitive blockade of gonadotropin-releasing hormone receptors" },
      { label: "C", text: "Downregulation of pituitary gonadotropin-releasing hormone receptors" },
      { label: "D", text: "Inhibition of 5α-reductase" },
      { label: "E", text: "Inhibition of 17α-hydroxylase" }
    ],
    answer: "C"
  },
  {
    id: "q308",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A male newborn is examined in the nursery 6 hours after an uncomplicated vaginal delivery at term. Physical examination shows that the urethral opening is on the ventral surface of the shaft of the penis, 1 cm proximal to the glans. The foreskin is incomplete ventrally and forms a hood over the dorsal surface of the glans. Both testes are palpable in the scrotum. Which of the following is the most likely cause of this patient's urethral abnormality?",
    options: [
      { label: "A", text: "Abnormal position of the genital tubercle" },
      { label: "B", text: "Incomplete closure of the processus vaginalis" },
      { label: "C", text: "Incomplete fusion of the labioscrotal swellings" },
      { label: "D", text: "Incomplete fusion of the urethral folds" },
      { label: "E", text: "Incomplete obliteration of the urachus" }
    ],
    answer: "D"
  },
  {
    id: "q309",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 26-year-old man comes to the office because of a 2-week history of fatigue and low-grade fever and a 1-week history of a rash. Two months ago, he had a painless ulcer on his penis that healed without treatment. He has had four sexual partners during the past year and uses condoms inconsistently. Temperature is 37.9°C (100.2°F), pulse is 84/min, respirations are 14/min, and blood pressure is 122/76 mm Hg. Physical examination shows a diffuse maculopapular rash that involves the palms and soles and does not itch. There is generalized nontender lymphadenopathy. Flat, moist, gray-white plaques are seen in the perianal region. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Chlamydia trachomatis" },
      { label: "B", text: "Haemophilus ducreyi" },
      { label: "C", text: "Herpes simplex virus 2" },
      { label: "D", text: "Human papillomavirus" },
      { label: "E", text: "Klebsiella granulomatis" },
      { label: "F", text: "Treponema pallidum" }
    ],
    answer: "F"
  },
  {
    id: "q310",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "genetics"],
    stem: "A 3-year-old boy is brought to the office because of rapid weight gain since the age of 4 months. His parents say that he is constantly hungry, cries for food between meals, and searches for food at night. His parents are of normal weight; they are first cousins. He is at the 50th percentile for height and above the 99th percentile for weight. Physical examination shows no dysmorphic features, and development is appropriate for age. Serum insulin concentration is increased. Genetic testing shows a homozygous frameshift mutation in a gene that encodes a hormone that normally decreases appetite. This patient most likely has a deficiency of which of the following hormones?",
    options: [
      { label: "A", text: "Adiponectin" },
      { label: "B", text: "Cholecystokinin" },
      { label: "C", text: "Glucagon-like peptide-1" },
      { label: "D", text: "Leptin" },
      { label: "E", text: "Peptide YY" }
    ],
    answer: "D"
  },
  {
    id: "q311",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "An investigator studies the effect of a new drug, drug X, on the contraction of isolated vascular smooth muscle. A dose-response curve is obtained for drug X alone and then for drug X in the presence of a fixed concentration of drug Y. Drug Y has no effect on contraction when it is given alone. The results are shown. Which of the following best describes drug Y?",
    options: [
      { label: "A", text: "Competitive antagonist" },
      { label: "B", text: "Full agonist" },
      { label: "C", text: "Inverse agonist" },
      { label: "D", text: "Noncompetitive antagonist" },
      { label: "E", text: "Partial agonist" }
    ],
    answer: "D",
    media: { src: "img/q311-dose-response.svg", alt: "A graph of contraction against the concentration of drug X with two curves, one for drug X alone and one for drug X with drug Y." }
  },
  {
    id: "q312",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "pharmacology"],
    stem: "A 43-year-old man is brought to the emergency department 18 hours after he drank windshield washer fluid. He has blurred vision. Pulse is 104/min, respirations are 26/min, and blood pressure is 128/82 mm Hg. Laboratory studies show metabolic acidosis with an increased anion gap. Treatment with intravenous fomepizole is begun. The graph shows the activity of the enzyme that this drug inhibits, measured without the drug and with the drug. Which of the following sets of changes in the kinetic properties of the enzyme is most likely caused by this drug?",
    optionHeaders: ["Km", "Vmax"],
    options: [
      { label: "A", text: "Increased, Increased", cells: ["Increased", "Increased"] },
      { label: "B", text: "Increased, No change", cells: ["Increased", "No change"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "No change, Decreased", cells: ["No change", "Decreased"] },
      { label: "E", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] }
    ],
    answer: "B",
    media: { src: "img/q312-enzyme-kinetics.svg", alt: "A double reciprocal plot of reaction velocity against substrate concentration with two lines, one without the drug and one with the drug." }
  },
  {
    id: "q313",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics"],
    stem: "A 29-year-old man comes to the office with his wife for counseling before they try to conceive. His wife is a known carrier of a mutation that causes an autosomal recessive metabolic disorder. He is healthy, has no family history of the disorder, and has not had genetic testing. The disorder affects 1 in 2500 newborns in the general population, which is in Hardy-Weinberg equilibrium for this gene. Which of the following is closest to the probability that this man is a carrier of a mutation that causes the disorder?",
    options: [
      { label: "A", text: "0.04%" },
      { label: "B", text: "2%" },
      { label: "C", text: "4%" },
      { label: "D", text: "50%" }
    ],
    answer: "C"
  },
  {
    id: "q314",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 54-year-old woman with type 1 diabetes mellitus is brought to the emergency department because of a 2-day history of right-sided facial pain, headache, and bloody nasal discharge. She ran out of insulin 4 days ago. Temperature is 38.6°C (101.5°F), pulse is 112/min, respirations are 28/min, and blood pressure is 104/62 mm Hg. Her breathing is deep. Physical examination shows swelling around the right eye and a black, necrotic area on the right side of the hard palate. Serum glucose concentration is 520 mg/dL, and urinalysis shows ketones. A biopsy specimen of the palate shows broad, ribbon-like hyphae without septa that branch at right angles and invade the walls of blood vessels. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Aspergillus fumigatus" },
      { label: "B", text: "Candida albicans" },
      { label: "C", text: "Histoplasma capsulatum" },
      { label: "D", text: "Pseudomonas aeruginosa" },
      { label: "E", text: "Rhizopus oryzae" }
    ],
    answer: "E"
  },
  {
    id: "q315",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 2-week-old girl is brought to the office for a well-child examination. She was born at term after an uncomplicated pregnancy and has been exclusively breastfed. She received an intramuscular injection of vitamin K at birth. Her mother eats a varied diet that includes meat and dairy products and takes a daily prenatal vitamin. The infant has regained her birth weight. Physical examination shows no abnormalities. Daily supplementation with which of the following is most appropriate for this infant at this time?",
    options: [
      { label: "A", text: "Iron" },
      { label: "B", text: "Vitamin B12 (cobalamin)" },
      { label: "C", text: "Vitamin D" },
      { label: "D", text: "Vitamin K" }
    ],
    answer: "C"
  },
  {
    id: "q316",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A randomized, double-blind, placebo-controlled trial is conducted to evaluate a new drug for the treatment of metastatic non–small cell lung cancer. A total of 400 patients are randomly assigned in equal numbers to receive either the new drug or placebo in addition to standard chemotherapy. Survival in the two groups is shown. Based on these data, which of the following is closest to the median survival of the patients who received the new drug?",
    options: [
      { label: "A", text: "12 months" },
      { label: "B", text: "20 months" },
      { label: "C", text: "24 months" },
      { label: "D", text: "28 months" },
      { label: "E", text: "36 months" }
    ],
    answer: "B",
    media: { src: "img/q316-survival.svg", alt: "A graph of the percentage of patients alive against months after randomization, with one curve for the new drug and one for placebo." }
  },
  {
    id: "q317",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A meta-analysis is conducted to determine whether a new oral anticoagulant decreases the risk for stroke in patients with atrial fibrillation compared with warfarin. Five randomized controlled trials are included. The relative risk and 95% confidence interval for each trial and for the pooled estimate are shown. Which of the following studies, considered alone, showed a statistically significant difference between the new anticoagulant and warfarin?",
    options: [
      { label: "A", text: "Study A" },
      { label: "B", text: "Study B" },
      { label: "C", text: "Study C" },
      { label: "D", text: "Study D" },
      { label: "E", text: "Study E" }
    ],
    answer: "D",
    media: { src: "img/q317-forest-plot.svg", alt: "A forest plot of relative risk with 95% confidence intervals for five studies labeled A through E and for a pooled estimate." }
  },
  {
    id: "q318",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 34-year-old woman comes to the office because of a 3-day history of nasal congestion, sore throat, and mild cough. Temperature is 37.2°C (99.0°F). Physical examination shows clear nasal discharge and mild erythema of the pharynx without exudate. The lungs are clear to auscultation. The physician explains that she most likely has a viral infection. The patient says, \"I have a big presentation at work on Friday, and I can't afford to be sick. Last year another doctor gave me an antibiotic, and I was better in two days. I really need one.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Doctors who prescribe antibiotics for colds contribute to drug resistance.\"" },
      { label: "B", text: "\"I can see that being well by Friday matters a great deal to you. An antibiotic will not help with a virus, but let's talk about what will.\"" },
      { label: "C", text: "\"I understand that Friday is important to you. Unfortunately, there is nothing I can do for a cold.\"" },
      { label: "D", text: "\"Since an antibiotic helped you last year, I will prescribe a short course. Please be sure to finish all of it.\"" },
      { label: "E", text: "\"The antibiotic you took last year is not what made you better.\"" }
    ],
    answer: "B"
  },
  {
    id: "q319",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 38-year-old man comes to the office for a follow-up examination 6 weeks after a fracture of the left wrist. He has been a patient of the physician for 3 years. Physical examination shows that the fracture has healed. As the visit ends, he says to the physician, \"You have taken such good care of me. I would love to take you to dinner this weekend, just the two of us.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Asking your physician on a date is inappropriate, and you will need to find another doctor after today.\"" },
      { label: "B", text: "\"Dinner would be nice, but I am already seeing someone.\"" },
      { label: "C", text: "\"Let me think about it, and I will call you after office hours.\"" },
      { label: "D", text: "\"Thank you, but because I am your physician, I need to keep our relationship professional.\"" },
      { label: "E", text: "\"We could have dinner once I have transferred your care to a colleague.\"" }
    ],
    answer: "D"
  },
  {
    id: "q320",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 42-year-old woman comes to the office to discuss the results of genetic testing that was done after breast cancer was diagnosed. Testing shows a pathogenic variant in BRCA1. The physician explains that her 36-year-old sister has a 50% chance of carrying the same variant and could benefit from testing and earlier screening. The patient says, \"My sister and I have not spoken in five years. I do not want her to know anything about my health, and I am not going to tell her.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Because your sister's health is at risk, I am obligated to contact her myself.\"" },
      { label: "B", text: "\"How would you feel if your sister developed a cancer that could have been found early?\"" },
      { label: "C", text: "\"It sounds as though your relationship with your sister is difficult. What worries you most about sharing this with her?\"" },
      { label: "D", text: "\"This is your decision. We do not need to discuss it again.\"" },
      { label: "E", text: "\"You are legally required to share these results with your blood relatives.\"" }
    ],
    answer: "C"
  },
  {
    id: "q321",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 54-year-old man comes to the office because of a 6-month history of progressive shortness of breath with exertion. He also has been aware of a pounding heartbeat when he lies on his left side. He has no history of serious illness and takes no medications. Pulse is 75/min and regular, and respirations are 16/min. The lungs are clear to auscultation. Cardiac catheterization is performed. Pressure tracings recorded simultaneously from the left ventricle and the aorta are shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Aortic regurgitation" },
      { label: "B", text: "Aortic stenosis" },
      { label: "C", text: "Hypertrophic cardiomyopathy" },
      { label: "D", text: "Mitral regurgitation" },
      { label: "E", text: "Mitral stenosis" }
    ],
    answer: "A",
    media: { src: "img/q321-pressure-tracings.svg", alt: "A graph of pressure against time over two cardiac cycles with two tracings, one from the left ventricle and one from the aorta." }
  },
  {
    id: "q322",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "An investigator studies the electrical activity of isolated sinoatrial nodal cells. Membrane potential is recorded continuously while the cells are bathed in a physiologic salt solution that contains no drugs. A substance is then added to the bath, and the recording is repeated 2 minutes later. Both recordings are shown. Which of the following substances was most likely added to the bath?",
    options: [
      { label: "A", text: "Acetylcholine" },
      { label: "B", text: "Atropine" },
      { label: "C", text: "Digoxin" },
      { label: "D", text: "Ivabradine" },
      { label: "E", text: "Norepinephrine" }
    ],
    answer: "E",
    media: { src: "img/q322-membrane-potential.svg", alt: "Two recordings of membrane potential against time over 3 seconds, one labeled Before and one labeled After." }
  },
  {
    id: "q323",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics", "nutrition"],
    stem: "A 34-year-old man is brought to the emergency department because of a 1-hour history of crushing substernal chest pain. His father died of a myocardial infarction at the age of 42 years. The patient does not smoke cigarettes, and his BMI is 23 kg/m². Pulse is 96/min, and blood pressure is 142/88 mm Hg. Physical examination shows firm, nontender nodules over both Achilles tendons and a gray-white ring at the margin of each cornea. An ECG shows ST-segment elevation in leads V2 through V4. Serum total cholesterol concentration is 412 mg/dL, and serum triglyceride concentration is 110 mg/dL. A defect in which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Apolipoprotein C-II" },
      { label: "B", text: "Apolipoprotein E" },
      { label: "C", text: "Lipoprotein lipase" },
      { label: "D", text: "Low-density lipoprotein receptor" },
      { label: "E", text: "Microsomal triglyceride transfer protein" }
    ],
    answer: "D"
  },
  {
    id: "q324",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "immunology", "microbiology"],
    stem: "A 9-year-old girl is brought to the office because of a 5-day history of fever and joint pain that began in her right knee and has since moved to her left ankle and right wrist. Three weeks ago, she had a sore throat that resolved without treatment. Temperature is 38.4°C (101.1°F), pulse is 118/min, respirations are 22/min, and blood pressure is 100/62 mm Hg. The left ankle and right wrist are swollen, warm, and tender. A grade 3/6 holosystolic murmur is heard best at the cardiac apex; no murmur was noted at a well-child examination 6 months ago. Serum antistreptolysin O titer is increased. Which of the following is the most likely mechanism of this patient's cardiac findings?",
    options: [
      { label: "A", text: "Antibodies cross-reacting with cardiac antigens" },
      { label: "B", text: "Deposition of immune complexes in the valves" },
      { label: "C", text: "Direct bacterial infection of the valve leaflets" },
      { label: "D", text: "Exotoxin-mediated necrosis of cardiac myocytes" },
      { label: "E", text: "Superantigen activation of T lymphocytes" }
    ],
    answer: "A"
  },
  {
    id: "q325",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 4-week-old boy is brought to the emergency department because of a 5-day history of forceful vomiting after every feeding. He appears lethargic. Pulse is 164/min, respirations are 24/min, and blood pressure is 74/46 mm Hg. Physical examination shows dry mucous membranes and a sunken anterior fontanelle. A firm, mobile, 2-cm mass is palpated in the epigastrium. The graph shown relates arterial pH, plasma bicarbonate concentration, and PCO₂; the point labeled N represents normal values. Which of the following labeled points best represents this patient's arterial blood values?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "E",
    media: { src: "img/q325-acid-base.svg", alt: "A graph of plasma bicarbonate concentration against arterial pH with three curves of constant PCO2 and six labeled points, N and A through E." }
  },
  {
    id: "q326",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 29-year-old woman comes to the office because of a 2-month history of daily headaches and brief episodes of blurred vision when she bends forward. BMI is 36 kg/m². Funduscopic examination shows bilateral papilledema. MRI of the brain shows no abnormalities. Lumbar puncture shows an opening pressure of 310 mm H₂O; analysis of the cerebrospinal fluid shows no abnormalities. Treatment with a drug is begun. Two weeks later, her headaches have improved. Serum bicarbonate concentration is 18 mEq/L, and urine pH is 7.5. A diagram of a nephron is shown. This drug acts primarily at which of the following labeled sites?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "A",
    media: { src: "img/q326-nephron.svg", alt: "A diagram of a nephron with five sites labeled A through E." }
  },
  {
    id: "q327",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 58-year-old man undergoes bronchoscopy because of a 3-month history of cough. He has smoked one pack of cigarettes daily for 35 years. A biopsy specimen from the right main bronchus shows that the ciliated pseudostratified columnar epithelium has been replaced by stratified squamous epithelium. The squamous cells are uniform in size and shape and mature in an orderly way from the basal layer to the surface. Mitotic figures are confined to the basal layer, and the basement membrane is intact. Which of the following best describes this epithelial change?",
    options: [
      { label: "A", text: "Atrophy" },
      { label: "B", text: "Dysplasia" },
      { label: "C", text: "Hyperplasia" },
      { label: "D", text: "Hypertrophy" },
      { label: "E", text: "Metaplasia" }
    ],
    answer: "E"
  },
  {
    id: "q328",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 22-year-old man comes to the office because of a 1-day history of cola-colored urine. Two days ago, he developed a sore throat, nasal congestion, and a nonproductive cough. He had a similar episode of dark urine 1 year ago during a cold; it resolved within 3 days. Temperature is 37.4°C (99.3°F), pulse is 78/min, respirations are 14/min, and blood pressure is 138/88 mm Hg. The pharynx is erythematous without exudate. There is no edema or rash. Results of laboratory studies are shown:\n\nSerum creatinine: 1.0 mg/dL\nSerum C3: 118 mg/dL (N=90–180)\nUrine blood: 3+\nUrine protein: 1+\nUrine erythrocytes: more than 50/hpf, dysmorphic\nUrine casts: erythrocyte\n\nWhich of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Alport syndrome" },
      { label: "B", text: "Goodpasture syndrome" },
      { label: "C", text: "IgA nephropathy" },
      { label: "D", text: "Minimal change disease" },
      { label: "E", text: "Poststreptococcal glomerulonephritis" }
    ],
    answer: "C"
  },
  {
    id: "q329",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "In a study of renal function, a healthy 26-year-old man receives continuous intravenous infusions of inulin and of substance X. The infusion rate of substance X is increased in steps, and the renal clearance of each substance is measured at each plasma concentration of substance X. The results are shown. Which of the following best describes the renal handling of substance X?",
    options: [
      { label: "A", text: "Filtered and completely reabsorbed" },
      { label: "B", text: "Filtered and partially reabsorbed" },
      { label: "C", text: "Filtered and secreted" },
      { label: "D", text: "Filtered only" },
      { label: "E", text: "Neither filtered nor secreted" }
    ],
    answer: "C",
    media: { src: "img/q329-renal-clearance.svg", alt: "A graph of renal clearance against the plasma concentration of substance X with two lines, one for inulin and one for substance X." }
  },
  {
    id: "q330",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "immunology"],
    stem: "A 61-year-old man comes to the office because of a 3-month history of painless swelling in his neck and left armpit. He has had no fever, night sweats, or weight loss. Temperature is 37.0°C (98.6°F), pulse is 76/min, respirations are 14/min, and blood pressure is 128/78 mm Hg. Physical examination shows nontender, rubbery, 2- to 3-cm cervical and left axillary lymph nodes. A cervical lymph node is excised. DNA is extracted from the lymph node and from the patient's granulocytes, digested with a restriction endonuclease, and analyzed by Southern blotting with a probe for the joining region of the immunoglobulin heavy-chain gene. The result is shown. Which of the following is the most likely explanation for the finding in the lymph node?",
    options: [
      { label: "A", text: "Amplification of an oncogene" },
      { label: "B", text: "Loss of heterozygosity at a tumor suppressor gene" },
      { label: "C", text: "Monoclonal proliferation of B lymphocytes" },
      { label: "D", text: "Monoclonal proliferation of T lymphocytes" },
      { label: "E", text: "Polyclonal proliferation of B lymphocytes" }
    ],
    answer: "C",
    media: { src: "img/q330-southern-blot.svg", alt: "A Southern blot with three lanes labeled Size markers, Granulocytes, and Lymph node." }
  },
  {
    id: "q331",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 32-year-old woman comes to the office because of a 4-month history of fatigue and episodes of dark urine. She takes no medications. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 16/min, and blood pressure is 112/70 mm Hg. Physical examination shows pale conjunctivae and scleral icterus. Results of laboratory studies are shown:\n\nHemoglobin: 8.1 g/dL\nLeukocyte count: 5400/mm³\nPlatelet count: 188,000/mm³\nReticulocyte count: 8%\nSerum lactate dehydrogenase: 1240 U/L\nDirect antiglobulin test: negative\n\nFlow cytometry of erythrocytes from the patient and from a healthy control is shown. This patient's condition is most likely caused by impaired synthesis of which of the following?",
    options: [
      { label: "A", text: "Ankyrin" },
      { label: "B", text: "Glucose-6-phosphate dehydrogenase" },
      { label: "C", text: "Glycosylphosphatidylinositol" },
      { label: "D", text: "Pyruvate kinase" },
      { label: "E", text: "Uroporphyrinogen decarboxylase" }
    ],
    answer: "C",
    media: { src: "img/q331-flow-cytometry.svg", alt: "Two flow cytometry dot plots of erythrocytes, one from a healthy control and one from the patient, with CD59 on the horizontal axis and CD55 on the vertical axis." }
  },
  {
    id: "q332",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 19-year-old woman comes to the office because of heavy menstrual periods since menarche at the age of 12 years. Her periods occur every 28 days, last 8 days, and require her to change a pad every 2 hours. She has had frequent nosebleeds since childhood, and she bled for 2 days after extraction of a wisdom tooth. Her mother and maternal grandfather bruise easily. She takes no medications. Temperature is 36.8°C (98.2°F), pulse is 88/min, respirations are 14/min, and blood pressure is 110/68 mm Hg. Physical examination shows several ecchymoses over the shins. Results of laboratory studies are shown:\n\nHemoglobin: 10.4 g/dL\nPlatelet count: 262,000/mm³\nProthrombin time: 12 sec (N=11–15)\nPartial thromboplastin time: 44 sec (N=25–40)\nPlatelet aggregation with ristocetin: decreased\n\nWhich of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Bernard-Soulier syndrome" },
      { label: "B", text: "Glanzmann thrombasthenia" },
      { label: "C", text: "Hemophilia A" },
      { label: "D", text: "Immune thrombocytopenia" },
      { label: "E", text: "von Willebrand disease" }
    ],
    answer: "E"
  },
  {
    id: "q333",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 46-year-old man undergoes upper endoscopy for evaluation of difficulty swallowing. Benzocaine spray is applied to the oropharynx before the procedure. Twenty minutes later, he becomes short of breath, and his lips and nail beds appear blue-gray. Temperature is 37.0°C (98.6°F), pulse is 112/min, respirations are 24/min, and blood pressure is 126/78 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 85%, which does not change after he is given 100% oxygen by face mask. The lungs are clear to auscultation. A sample of arterial blood obtained while he is breathing 100% oxygen is dark brown and does not turn red when it is exposed to air; analysis shows a PO₂ of 380 mm Hg. Which of the following is the most appropriate pharmacotherapy?",
    options: [
      { label: "A", text: "Acetylcysteine" },
      { label: "B", text: "Deferoxamine" },
      { label: "C", text: "Flumazenil" },
      { label: "D", text: "Hydroxocobalamin" },
      { label: "E", text: "Methylene blue" }
    ],
    answer: "E"
  },
  {
    id: "q334",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 44-year-old woman comes to the office for a follow-up examination 3 weeks after she underwent resection of the anterior portion of the right temporal lobe for treatment of epilepsy that had not responded to medication. She has had no seizures since the operation. Visual acuity is 20/20 in each eye. The pupils are equal and react to light. Visual field testing shows loss of vision in the left upper quadrant of the visual field of each eye. A diagram of the visual pathway as seen from above is shown. Damage at which of the following labeled sites is most likely responsible for this patient's visual field defect?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "D",
    media: { src: "img/q334-visual-pathway.svg", alt: "A diagram of the visual pathway seen from above, from the eyes to the occipital cortex, with five sites labeled A through E." }
  },
  {
    id: "q335",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 63-year-old man comes to the office because of a 3-month history of difficulty climbing stairs and rising from a chair. He has smoked one pack of cigarettes daily for 40 years. Temperature is 37.0°C (98.6°F), pulse is 82/min, respirations are 16/min, and blood pressure is 124/76 mm Hg. Muscle strength is 4/5 in the proximal muscles of the lower extremities. A chest x-ray shows a 3-cm mass at the right hilum. Compound muscle action potentials recorded from a hand muscle during repetitive stimulation of the ulnar nerve are shown. This patient most likely has antibodies against which of the following?",
    options: [
      { label: "A", text: "Histidyl-tRNA synthetase" },
      { label: "B", text: "Muscle-specific tyrosine kinase" },
      { label: "C", text: "Postsynaptic acetylcholine receptors" },
      { label: "D", text: "Presynaptic voltage-gated calcium channels" },
      { label: "E", text: "Voltage-gated potassium channels" }
    ],
    answer: "D",
    media: { src: "img/q335-nerve-stimulation.svg", alt: "A recording of ten successive compound muscle action potentials during repetitive nerve stimulation at 30 per second." }
  },
  {
    id: "q336",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "nutrition", "gross-anatomy-embryology"],
    stem: "A 52-year-old man is brought to the emergency department by police officers who found him wandering in a parking lot. He has a long history of alcohol use disorder and has been living on the street. He appears thin and disheveled. Temperature is 36.2°C (97.2°F), pulse is 102/min, respirations are 16/min, and blood pressure is 108/66 mm Hg. He is oriented to person but not to place or time. There is horizontal nystagmus on gaze to either side, and neither eye abducts fully. His gait is wide-based and unsteady. MRI of the brain is most likely to show lesions in which of the following structures?",
    options: [
      { label: "A", text: "Amygdala" },
      { label: "B", text: "Caudate nucleus" },
      { label: "C", text: "Mammillary bodies" },
      { label: "D", text: "Substantia nigra" },
      { label: "E", text: "Subthalamic nucleus" }
    ],
    answer: "C"
  },
  {
    id: "q337",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology"],
    stem: "A 9-year-old boy is brought to the office because of a 1-year history of clumsiness and frequent falls. He has cystic fibrosis. His parents say that he has not been given his pancreatic enzyme and vitamin supplements for the past 3 years because the family could not afford them. Since then, he has had bulky, foul-smelling stools and has gained little weight. Physical examination shows a wide-based gait. Vibration and joint position sense are absent in the feet. Deep tendon reflexes are absent at the knees and ankles. Laboratory studies show a hemoglobin concentration of 10.2 g/dL, a reticulocyte count of 6%, and a serum vitamin B12 (cobalamin) concentration within the reference range. Deficiency of which of the following is the most likely cause of this patient's findings?",
    options: [
      { label: "A", text: "Vitamin A" },
      { label: "B", text: "Vitamin B1 (thiamine)" },
      { label: "C", text: "Vitamin B6 (pyridoxine)" },
      { label: "D", text: "Vitamin B12 (cobalamin)" },
      { label: "E", text: "Vitamin E" },
      { label: "F", text: "Vitamin K" }
    ],
    answer: "E"
  },
  {
    id: "q338",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 27-year-old woman comes to the office because of a 3-month history of sudden episodes of a racing heart, shortness of breath, trembling, and a fear that she is about to die. The episodes begin without warning, reach their peak within 10 minutes, and resolve within 30 minutes. She has had eight episodes; two awakened her from sleep. Between episodes, she worries constantly about having another one, and she has stopped driving because of this concern. She does not drink caffeinated beverages or use illicit drugs. Temperature is 36.9°C (98.4°F), pulse is 76/min, respirations are 14/min, and blood pressure is 116/72 mm Hg. Physical examination shows no abnormalities. Serum thyroid-stimulating hormone concentration is within the reference range, and an ECG shows no abnormalities. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Agoraphobia" },
      { label: "B", text: "Generalized anxiety disorder" },
      { label: "C", text: "Illness anxiety disorder" },
      { label: "D", text: "Panic disorder" },
      { label: "E", text: "Social anxiety disorder" },
      { label: "F", text: "Specific phobia" }
    ],
    answer: "D"
  },
  {
    id: "q339",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 48-year-old woman comes to the office because of a 2-month history of painful sores in her mouth and blisters on her chest and back. The blisters rupture easily and leave raw, crusted areas. Physical examination shows several erosions of the buccal mucosa and flaccid bullae over the trunk. Gentle sideways pressure on normal-appearing skin next to a bulla causes the surface of the skin to slide off. Direct immunofluorescence of a biopsy specimen shows IgG deposited between keratinocytes in a netlike pattern. A diagram of a cross section of the skin is shown. The plane of separation in this patient's blisters is most likely located at which of the following labeled levels?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "C",
    media: { src: "img/q339-skin-section.svg", alt: "A diagram of a cross section of the skin with five levels labeled A through E." }
  },
  {
    id: "q340",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology", "genetics"],
    stem: "A 2-year-old boy is brought to the office for a well-child examination. His height is below the 3rd percentile, and his head circumference is above the 97th percentile. His parents are of average height; his father was 46 years old when the patient was born. Physical examination shows a prominent forehead, a flattened nasal bridge, and shortening of the upper arms and thighs. The length of the trunk is normal. He speaks in two-word phrases and plays alongside other children. Which of the following processes is most likely impaired in this patient?",
    options: [
      { label: "A", text: "Mineralization of osteoid matrix" },
      { label: "B", text: "Proliferation of chondrocytes" },
      { label: "C", text: "Resorption of bone by osteoclasts" },
      { label: "D", text: "Synthesis of fibrillin-1" },
      { label: "E", text: "Synthesis of type I collagen" }
    ],
    answer: "B"
  },
  {
    id: "q341",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 15-year-old boy is brought to the office because of a 2-month history of pain above his left knee that awakens him at night. He recalls no injury. Temperature is 37.2°C (99.0°F), pulse is 80/min, respirations are 14/min, and blood pressure is 112/68 mm Hg. Physical examination shows a firm, tender, 6-cm mass over the distal left thigh. Flexion of the left knee is limited by pain. Serum alkaline phosphatase activity is increased for his age. An x-ray of the left femur shows a poorly defined lesion in the distal metaphysis with areas of bone destruction, new bone formation that extends into the soft tissue, and elevation of the periosteum. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Chondrosarcoma" },
      { label: "B", text: "Ewing sarcoma" },
      { label: "C", text: "Giant cell tumor of bone" },
      { label: "D", text: "Osteochondroma" },
      { label: "E", text: "Osteoid osteoma" },
      { label: "F", text: "Osteosarcoma" }
    ],
    answer: "F"
  },
  {
    id: "q342",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 67-year-old man is admitted to the intensive care unit after emergency repair of a ruptured abdominal aortic aneurysm. During the operation, his systolic blood pressure was below 70 mm Hg for 40 minutes. Two days later, serum AST activity is 4200 U/L, and serum ALT activity is 3800 U/L; both were within the reference ranges before the operation. A diagram of a hepatic lobule is shown. Which of the following labeled sites is most likely to show the most extensive necrosis of hepatocytes?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "D",
    media: { src: "img/q342-hepatic-lobule.svg", alt: "A diagram of a hepatic lobule with four sites labeled A through D." }
  },
  {
    id: "q343",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition"],
    stem: "A 6-day-old girl is brought to the emergency department because of a 2-day history of vomiting, poor feeding, and lethargy. She was born at term after an uncomplicated pregnancy and has been exclusively breast-fed. Temperature is 36.1°C (97.0°F), pulse is 170/min, respirations are 52/min, and blood pressure is 62/38 mm Hg. She appears jaundiced. The liver edge is palpated 4 cm below the right costal margin. Ophthalmologic examination shows clouding of both lenses. Serum glucose concentration is 38 mg/dL. Urine is positive for reducing substances and negative for glucose. A blood culture grows Escherichia coli. Which of the following enzymes is most likely deficient in this patient?",
    options: [
      { label: "A", text: "Aldolase B" },
      { label: "B", text: "Fructose-1,6-bisphosphatase" },
      { label: "C", text: "Galactokinase" },
      { label: "D", text: "Galactose-1-phosphate uridyltransferase" },
      { label: "E", text: "Glucose-6-phosphatase" }
    ],
    answer: "D"
  },
  {
    id: "q344",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 68-year-old man comes to the office because of a 3-week history of yellowing of his skin, itching, and dark urine. His stools have been pale. He has had a 7-kg (15-lb) weight loss during the past 3 months. He has had no abdominal pain or fever. He has smoked one pack of cigarettes daily for 45 years. Temperature is 37.0°C (98.6°F), pulse is 78/min, respirations are 14/min, and blood pressure is 128/76 mm Hg. Physical examination shows scleral icterus and a nontender, palpable gallbladder. Results of laboratory studies are shown:\n\nSerum total bilirubin: 9.8 mg/dL\nSerum direct bilirubin: 8.1 mg/dL\nSerum alkaline phosphatase: 620 U/L\nSerum AST: 68 U/L\nSerum ALT: 74 U/L\n\nWhich of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute viral hepatitis" },
      { label: "B", text: "Choledocholithiasis" },
      { label: "C", text: "Hepatocellular carcinoma" },
      { label: "D", text: "Pancreatic adenocarcinoma" },
      { label: "E", text: "Primary biliary cholangitis" }
    ],
    answer: "D"
  },
  {
    id: "q345",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 27-year-old woman comes to the office because she and her husband have been trying to conceive for 4 months. Menses occur at regular 28-day intervals. She has measured her temperature each morning before getting out of bed for the past 3 months. During the 2 weeks before each menstrual period, her temperature is consistently about 0.4°C (0.7°F) higher than during the 2 weeks after the period begins. The graph shows the serum concentrations of four hormones during a normal menstrual cycle. The hormone represented by which of the following curves is most likely responsible for this change in her temperature?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "C",
    media: { src: "img/q345-cycle-hormones.svg", alt: "A graph of the relative serum concentrations of four hormones against the day of the menstrual cycle, with curves labeled A through D." }
  },
  {
    id: "q346",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 14-year-old boy is brought to the office because he is concerned that he is the shortest boy in his class. He has no history of serious illness and takes no medications. He does well in school. His mother's height is 163 cm (5 ft 4 in), and his father's height is 177 cm (5 ft 10 in). Temperature is 36.9°C (98.4°F), pulse is 72/min, respirations are 14/min, and blood pressure is 108/66 mm Hg. Physical examination shows no facial, axillary, or pubic hair. Testicular volume is 3 mL bilaterally. An x-ray of the left hand shows a bone age of 11 years. His growth chart is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Constitutional growth delay" },
      { label: "B", text: "Familial short stature" },
      { label: "C", text: "Growth hormone deficiency" },
      { label: "D", text: "Hypothyroidism" },
      { label: "E", text: "Klinefelter syndrome" }
    ],
    answer: "A",
    media: { src: "img/q346-growth-chart.svg", alt: "A growth chart of height against age from 2 to 16 years, with the 5th, 50th, and 95th percentile curves and the height of the patient plotted each year from 2 to 14 years." }
  },
  {
    id: "q347",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 38-year-old woman comes to the office because of a 6-month history of fatigue, weakness, nausea, and a 6-kg (13-lb) weight loss. She craves salty foods and becomes light-headed when she stands. She has Hashimoto thyroiditis treated with levothyroxine. Temperature is 36.8°C (98.2°F), pulse is 98/min, and respirations are 14/min. Blood pressure is 92/58 mm Hg while supine and 78/50 mm Hg while standing. Physical examination shows darkening of the palmar creases, the buccal mucosa, and an old appendectomy scar. Results of laboratory studies are shown:\n\nSerum sodium: 128 mEq/L\nSerum potassium: 5.8 mEq/L\nSerum bicarbonate: 18 mEq/L\nSerum glucose: 62 mg/dL\nSerum cortisol (8 AM): 2 μg/dL (N=5–23)\n\nWhich of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Hypothyroidism" },
      { label: "B", text: "Primary adrenal insufficiency" },
      { label: "C", text: "Primary hyperaldosteronism" },
      { label: "D", text: "Secondary adrenal insufficiency" },
      { label: "E", text: "Syndrome of inappropriate antidiuretic hormone secretion" }
    ],
    answer: "B"
  },
  {
    id: "q348",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 24-year-old man comes to the office because of a 6-month history of a dull ache and a sense of heaviness in his scrotum that worsens when he stands for long periods. Physical examination while he is standing shows a soft, nontender, compressible mass of dilated, tortuous vessels above the left testis. The mass enlarges when he performs the Valsalva maneuver and disappears when he lies down. The right side of the scrotum shows no abnormalities. Increased pressure in which of the following veins is most likely to be transmitted directly to the dilated vessels in this patient?",
    options: [
      { label: "A", text: "Inferior vena cava" },
      { label: "B", text: "Left common iliac vein" },
      { label: "C", text: "Left internal iliac vein" },
      { label: "D", text: "Left renal vein" },
      { label: "E", text: "Superior mesenteric vein" }
    ],
    answer: "D"
  },
  {
    id: "q349",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics"],
    stem: "A 36-year-old woman comes to the office because of a 2-cm mass in her left breast that she first noticed 3 weeks ago. Her mother died of ovarian cancer at the age of 44 years, and a maternal aunt was diagnosed with breast cancer at the age of 39 years. A core needle biopsy of the mass shows invasive ductal carcinoma. Genetic testing shows a germline mutation in the BRCA1 gene that results in a truncated protein. The protein encoded by this gene normally participates in which of the following DNA repair processes?",
    options: [
      { label: "A", text: "Base excision repair" },
      { label: "B", text: "Homologous recombination" },
      { label: "C", text: "Mismatch repair" },
      { label: "D", text: "Nonhomologous end joining" },
      { label: "E", text: "Nucleotide excision repair" }
    ],
    answer: "B"
  },
  {
    id: "q350",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 29-year-old woman comes to the office because she has been unable to conceive for 18 months. Menses occur at irregular intervals of 45 to 90 days. BMI is 31 kg/m². Physical examination shows coarse, dark hair on the upper lip and chin. Analysis of her husband's semen shows no abnormalities. Treatment with clomiphene is begun. Which of the following is the most likely mechanism by which this drug induces ovulation?",
    options: [
      { label: "A", text: "Blockade of estrogen receptors in the hypothalamus" },
      { label: "B", text: "Inhibition of aromatase in granulosa cells" },
      { label: "C", text: "Sensitization of peripheral tissues to insulin" },
      { label: "D", text: "Stimulation of dopamine D2 receptors in the pituitary" },
      { label: "E", text: "Stimulation of luteinizing hormone receptors in the ovary" }
    ],
    answer: "A"
  },
  {
    id: "q351",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "histology-cell-biology"],
    stem: "An investigator studies the expression of a gene in two human tissues. Southern blot analysis of genomic DNA shows the same pattern in thyroid and in brain. Transcription of the gene begins at the same nucleotide in both tissues. RNA from each tissue is analyzed by Northern blotting with a probe complementary to the first exon of the gene. The result is shown. Which of the following is the most likely explanation for the difference between the two tissues?",
    options: [
      { label: "A", text: "Alternative RNA splicing" },
      { label: "B", text: "Gene amplification" },
      { label: "C", text: "Genomic imprinting" },
      { label: "D", text: "Promoter methylation" },
      { label: "E", text: "Somatic gene rearrangement" }
    ],
    answer: "A",
    media: { src: "img/q351-northern-blot.svg", alt: "A Northern blot with three lanes labeled Size markers, Thyroid, and Brain." }
  },
  {
    id: "q352",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A healthy 70-kg (154-lb) man participates in a study of a new antibiotic. He receives a single 1000-mg dose as an intravenous bolus, and the plasma concentration of the drug is measured at intervals during the next 12 hours. The results are shown. Which of the following is closest to the volume of distribution of this drug?",
    options: [
      { label: "A", text: "5 L" },
      { label: "B", text: "10 L" },
      { label: "C", text: "20 L" },
      { label: "D", text: "40 L" },
      { label: "E", text: "80 L" }
    ],
    answer: "C",
    media: { src: "img/q352-plasma-concentration.svg", alt: "A graph of plasma drug concentration on a logarithmic scale against time after the dose, with measured points that lie on a straight line." }
  },
  {
    id: "q353",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 9-year-old boy is brought to the emergency department in June because of a 4-day history of fever, headache, and muscle pain and a 1-day history of rash. One week ago, he returned from a camping trip with his family in North Carolina. Temperature is 39.6°C (103.3°F), pulse is 124/min, respirations are 22/min, and blood pressure is 96/58 mm Hg. Physical examination shows blanching red macules and scattered petechiae that began on the wrists and ankles and now involve the palms, soles, and trunk. Laboratory studies show a platelet count of 88,000/mm³ and a serum sodium concentration of 129 mEq/L. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Borrelia burgdorferi" },
      { label: "B", text: "Coxsackievirus A" },
      { label: "C", text: "Ehrlichia chaffeensis" },
      { label: "D", text: "Neisseria meningitidis" },
      { label: "E", text: "Rickettsia rickettsii" },
      { label: "F", text: "Treponema pallidum" }
    ],
    answer: "E"
  },
  {
    id: "q354",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "nutrition"],
    stem: "A 3-day-old boy is brought to the emergency department because of a 1-day history of poor feeding, vomiting, and increasing sleepiness. He was born at term and fed well for the first 36 hours. A maternal uncle died during the first week of life. Temperature is 36.0°C (96.8°F), pulse is 150/min, respirations are 64/min, and blood pressure is 68/42 mm Hg. He responds only to painful stimuli. Results of laboratory studies are shown:\n\nPlasma ammonia: 840 μmol/L (N=20–100)\nSerum glucose: 78 mg/dL\nArterial pH: 7.49\nPlasma citrulline: decreased\nUrine orotic acid: increased\n\nWhich of the following enzymes is most likely deficient in this patient?",
    options: [
      { label: "A", text: "Argininosuccinate synthetase" },
      { label: "B", text: "Carbamoyl phosphate synthetase I" },
      { label: "C", text: "Medium-chain acyl-CoA dehydrogenase" },
      { label: "D", text: "Ornithine transcarbamylase" },
      { label: "E", text: "Uridine monophosphate synthase" }
    ],
    answer: "D"
  },
  {
    id: "q355",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["immunology", "nutrition"],
    stem: "A 2-month-old girl is brought to the office for a well-child examination. She has been exclusively breast-fed since birth and has had no illnesses. Her 3-year-old brother attends a child care center and has had two episodes of gastroenteritis during the past 2 months. Her growth and development are appropriate for age. The mother asks how breast-feeding helps to protect her daughter from intestinal infections. Which of the following best characterizes the immunoglobulin in breast milk that is primarily responsible for this protection?",
    options: [
      { label: "A", text: "Binds to mast cells and basophils" },
      { label: "B", text: "Crosses the placenta" },
      { label: "C", text: "Fixes complement most efficiently" },
      { label: "D", text: "Is expressed on naive B lymphocytes with IgM" },
      { label: "E", text: "Is transported across epithelial cells as a dimer" }
    ],
    answer: "E"
  },
  {
    id: "q356",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "An investigator studies the relationship between regular exercise and resting heart rate in 40 healthy adults aged 25 to 45 years. Each participant keeps an exercise diary for 3 months, and resting heart rate is measured at the end of the study. The results are shown. Which of the following is closest to the correlation coefficient for these data?",
    options: [
      { label: "A", text: "−0.9" },
      { label: "B", text: "−0.3" },
      { label: "C", text: "0" },
      { label: "D", text: "0.3" },
      { label: "E", text: "0.9" }
    ],
    answer: "A",
    media: { src: "img/q356-scatter-plot.svg", alt: "A scatter plot of resting heart rate against hours of exercise per week for 40 participants." }
  },
  {
    id: "q357",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "The graph shows the annual incidence and the prevalence of a chronic disease in a large population during a 20-year period. The size and age distribution of the population did not change during this time, and there were no changes in screening practices or in the criteria used for diagnosis. Which of the following is the most likely explanation for the change in prevalence after year 10?",
    options: [
      { label: "A", text: "Emigration of persons with the disease" },
      { label: "B", text: "Improved survival of affected persons" },
      { label: "C", text: "Increased exposure to a risk factor" },
      { label: "D", text: "Introduction of a curative treatment" },
      { label: "E", text: "Introduction of an effective vaccine" }
    ],
    answer: "B",
    media: { src: "img/q357-incidence-prevalence.svg", alt: "A graph of incidence and prevalence per 100,000 population against year, with one line for each." }
  },
  {
    id: "q358",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 7-year-old boy is brought to the emergency department 30 minutes after he was struck by a car while riding his bicycle. Temperature is 36.0°C (96.8°F), pulse is 148/min, respirations are 28/min, and blood pressure is 68/40 mm Hg. He is pale and responds only to painful stimuli. The abdomen is distended and tense. Ultrasonography shows a large amount of free fluid in the abdomen. The trauma surgeon determines that the patient will die within the hour without a blood transfusion and an operation. The parents, who are at the bedside, say that they are Jehovah's Witnesses and that they do not consent to transfusion for their son. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Administer the transfusion" },
      { label: "B", text: "Ask the hospital ethics committee to review the case" },
      { label: "C", text: "Obtain a court order before transfusing the patient" },
      { label: "D", text: "Operate without transfusion as the parents request" },
      { label: "E", text: "Transfer the patient to another hospital" }
    ],
    answer: "A"
  },
  {
    id: "q359",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 26-year-old patient comes to the office to establish care. The medical record lists the patient's name as Michael and the patient's sex as male. When the medical assistant calls for Michael in the waiting room, the patient hesitates before standing. In the examination room, the patient says, \"I go by Maya. I have been living as a woman for the past year.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"Are you planning to take hormones or have an operation?\"" },
      { label: "B", text: "\"For your care, I first need to confirm the sex you were assigned at birth.\"" },
      { label: "C", text: "\"Have you seen a mental health professional about these feelings?\"" },
      { label: "D", text: "\"I am glad you told me, Maya. I will refer you to a clinic that specializes in transgender care.\"" },
      { label: "E", text: "\"Thank you for telling me, Maya. What pronouns would you like me to use?\"" }
    ],
    answer: "E"
  },
  {
    id: "q360",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 31-year-old man comes to the office for a follow-up examination. He began treatment for major depressive disorder 2 months ago after he lost his job. During the visit, he says that his former supervisor ruined his life. He says that he bought a handgun last week and plans to shoot the supervisor in the company parking lot on Friday evening. He names the supervisor and describes the car he drives. He refuses admission to the hospital and leaves the office before the visit is finished. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Ask the patient's family to remove the handgun from the home" },
      { label: "B", text: "Document the statement and maintain confidentiality" },
      { label: "C", text: "Schedule a follow-up visit for the next day" },
      { label: "D", text: "Telephone the patient and ask him to reconsider" },
      { label: "E", text: "Warn the supervisor and notify the police" }
    ],
    answer: "E"
  },
  {
    id: "q361",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 13-year-old girl is brought to the office by her mother for a well-child examination. Menarche occurred 4 months ago; she has had three menstrual periods, each lasting 5 days. She has grown 8 cm (3 in) during the past year. She eats a varied diet that includes meat and dairy products, and she takes no medications or supplements. Vital signs are within normal limits. She is at the 60th percentile for height and the 50th percentile for weight. Breast development and pubic hair development are sexual maturity rating 4. Her mother asks whether her daughter's nutritional needs have changed. The onset of menstruation has most increased this patient's daily requirement for which of the following?",
    options: [
      { label: "A", text: "Calcium" },
      { label: "B", text: "Folate" },
      { label: "C", text: "Iodine" },
      { label: "D", text: "Iron" },
      { label: "E", text: "Vitamin D" },
      { label: "F", text: "Zinc" }
    ],
    answer: "D"
  },
  {
    id: "q362",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 16-year-old boy with sickle cell disease comes to the office for a follow-up examination. During the past year, he has been hospitalized four times because of severe pain in his back and legs and once because of fever, chest pain, and a new pulmonary infiltrate. His only medication is folic acid. Temperature is 36.8°C (98.2°F), pulse is 88/min, respirations are 16/min, and blood pressure is 112/68 mm Hg. Physical examination shows scleral icterus. Hemoglobin concentration is 7.9 g/dL. Which of the following is the most appropriate pharmacotherapy to decrease the frequency of these episodes?",
    options: [
      { label: "A", text: "Aspirin" },
      { label: "B", text: "Deferoxamine" },
      { label: "C", text: "Erythropoietin" },
      { label: "D", text: "Filgrastim" },
      { label: "E", text: "Hydroxyurea" }
    ],
    answer: "E"
  },
  {
    id: "q363",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "genetics"],
    stem: "A 17-year-old girl comes to the office for a health maintenance examination before she leaves for college. She feels well. Her parents emigrated from Greece, and her father was once told that he has mild anemia. Menses occur at regular 28-day intervals and last 4 days. She takes no medications. Vital signs are within normal limits. Physical examination shows no abnormalities. Results of laboratory studies are shown:\n\nHemoglobin: 11.2 g/dL\nErythrocyte count: 5.6 million/mm³\nMean corpuscular volume: 64 μm³\nSerum ferritin: 85 ng/mL (N=15–150)\n\nA peripheral blood smear shows small, pale erythrocytes and target cells. Which of the following is most likely to confirm the diagnosis?",
    options: [
      { label: "A", text: "Bone marrow biopsy" },
      { label: "B", text: "Direct antiglobulin test" },
      { label: "C", text: "Hemoglobin electrophoresis" },
      { label: "D", text: "Osmotic fragility test" },
      { label: "E", text: "Serum lead concentration" }
    ],
    answer: "C"
  },
  {
    id: "q364",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "biochemistry"],
    stem: "A 66-year-old woman comes to the office because of a 1-week history of fatigue, sore throat, and easy bruising. She received a kidney transplant 3 years ago and takes azathioprine and prednisone. Four weeks ago, allopurinol was added to her regimen after a second episode of acute gout. Temperature is 38.2°C (100.8°F), pulse is 104/min, respirations are 18/min, and blood pressure is 124/76 mm Hg. Physical examination shows pallor, shallow oral ulcers, and petechiae over the lower extremities. Results of laboratory studies are shown:\n\nHemoglobin: 7.8 g/dL\nLeukocyte count: 1400/mm³\nPlatelet count: 38,000/mm³\n\nWhich of the following is the most likely cause of this patient's laboratory findings?",
    options: [
      { label: "A", text: "Autoimmune destruction of hematopoietic stem cells" },
      { label: "B", text: "Decreased inactivation of 6-mercaptopurine" },
      { label: "C", text: "Displacement of azathioprine from plasma proteins" },
      { label: "D", text: "Induction of hepatic cytochrome P450 enzymes" },
      { label: "E", text: "Inhibition of dihydrofolate reductase" }
    ],
    answer: "B"
  },
  {
    id: "q365",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 58-year-old woman comes to the office because of a 4-month history of fatigue and increasing difficulty walking. For the past 2 years, she has taken several high-dose zinc tablets daily because she read that they prevent colds. She eats a balanced diet that includes meat, dairy products, and vegetables, and she does not drink alcohol. Temperature is 36.9°C (98.4°F), pulse is 92/min, respirations are 14/min, and blood pressure is 118/72 mm Hg. Physical examination shows pallor. Vibration and joint position sense are decreased in the feet, and her gait is stiff and wide-based. Results of laboratory studies are shown:\n\nHemoglobin: 8.9 g/dL\nMean corpuscular volume: 102 μm³\nLeukocyte count: 2600/mm³\nSegmented neutrophils: 28%\nPlatelet count: 240,000/mm³\n\nSerum vitamin B12 (cobalamin) and folate concentrations are within the reference ranges. This patient most likely has a deficiency of which of the following?",
    options: [
      { label: "A", text: "Copper" },
      { label: "B", text: "Iron" },
      { label: "C", text: "Selenium" },
      { label: "D", text: "Vitamin B1 (thiamine)" },
      { label: "E", text: "Vitamin B6 (pyridoxine)" },
      { label: "F", text: "Vitamin E" }
    ],
    answer: "A"
  },
  {
    id: "q366",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 52-year-old woman is brought to the emergency department because of a 6-hour history of severe headache that began suddenly while she was lifting a box. She has hypertension and has smoked one pack of cigarettes daily for 30 years. Temperature is 37.2°C (99.0°F), pulse is 96/min, respirations are 18/min, and blood pressure is 172/98 mm Hg. She is alert. The right eyelid droops. The right pupil is 6 mm and does not react to light; the left pupil is 3 mm and reacts briskly. When she looks straight ahead, the right eye is directed downward and outward. There is resistance to passive flexion of the neck. A CT scan of the head shows blood in the subarachnoid space. A diagram of the arteries at the base of the brain as seen from below is shown. An aneurysm at which of the following labeled sites is the most likely cause of this patient's findings?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "B",
    media: { src: "img/q366-cerebral-arteries.svg", alt: "A diagram of the arteries at the base of the brain as seen from below, with five sites labeled A through E." }
  },
  {
    id: "q367",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 76-year-old woman is brought to the emergency department by her daughter because of a 2-day history of confusion; she has been unable to urinate since the previous evening. Ten days ago, amitriptyline was prescribed for burning pain in her feet caused by diabetic neuropathy. Her other medications are metformin and lisinopril. Temperature is 37.4°C (99.3°F), pulse is 108/min, respirations are 16/min, and blood pressure is 134/82 mm Hg. She is oriented to person only. The pupils are 6 mm and react sluggishly to light. The oral mucosa is dry, and the skin is warm and flushed. Bowel sounds are decreased. A suprapubic mass is palpated; catheterization of the bladder yields 900 mL of urine. Which of the following actions of the new drug is the most likely cause of this patient's current condition?",
    options: [
      { label: "A", text: "Blockade of cardiac sodium channels" },
      { label: "B", text: "Blockade of histamine H1 receptors" },
      { label: "C", text: "Blockade of muscarinic receptors" },
      { label: "D", text: "Inhibition of norepinephrine reuptake" },
      { label: "E", text: "Inhibition of serotonin reuptake" }
    ],
    answer: "C"
  },
  {
    id: "q368",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences", "nutrition"],
    stem: "A 15-year-old girl is brought to the office by her mother because of a 6-month history of weight loss. Her mother says that her daughter cuts her food into small pieces, eats only vegetables and rice cakes, and runs 8 km (5 mi) every morning before school. The patient says that her thighs are fat and that she wants to lose another 2 kg (4.4 lb). She has not had a menstrual period for 4 months. She does not induce vomiting or use laxatives. She is an honors student. She is 163 cm (5 ft 4 in) tall and weighs 41 kg (90 lb); BMI is 15.4 kg/m². Temperature is 35.9°C (96.6°F), pulse is 48/min, respirations are 12/min, and blood pressure is 84/52 mm Hg. Physical examination shows dry skin and fine, soft hair over the back and arms. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Anorexia nervosa" },
      { label: "B", text: "Avoidant/restrictive food intake disorder" },
      { label: "C", text: "Body dysmorphic disorder" },
      { label: "D", text: "Bulimia nervosa" },
      { label: "E", text: "Hyperthyroidism" },
      { label: "F", text: "Major depressive disorder" }
    ],
    answer: "A"
  },
  {
    id: "q369",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences", "physiology"],
    stem: "A 74-year-old woman comes to the office because she is concerned about her sleep. During the past several years, she has gone to bed and awakened earlier than she used to. She awakens two or three times each night but falls back to sleep within minutes. She feels rested during the day and naps for 20 minutes most afternoons. Her husband says that she does not snore. She drinks one cup of coffee each morning and does not drink alcohol. She takes no medications. She says that her mood is good and that she enjoys volunteering at a library. Vital signs are within normal limits. Physical examination shows no abnormalities. Compared with a healthy 25-year-old woman, polysomnography in this patient is most likely to show which of the following?",
    options: [
      { label: "A", text: "Decreased slow-wave sleep" },
      { label: "B", text: "Decreased stage N1 sleep" },
      { label: "C", text: "Increased REM sleep" },
      { label: "D", text: "Increased sleep efficiency" },
      { label: "E", text: "Increased total sleep time" }
    ],
    answer: "A"
  },
  {
    id: "q370",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "An 81-year-old woman is brought to the emergency department 1 hour after she fell while stepping off a curb. She has osteoporosis. She is unable to bear weight on her right leg. Temperature is 36.8°C (98.2°F), pulse is 98/min, respirations are 18/min, and blood pressure is 148/84 mm Hg. The right lower extremity is shortened and externally rotated. An x-ray of the right hip shows a displaced fracture through the neck of the femur. This patient is at greatest risk for osteonecrosis of the femoral head because of injury to branches of which of the following arteries?",
    options: [
      { label: "A", text: "Inferior gluteal" },
      { label: "B", text: "Lateral circumflex femoral" },
      { label: "C", text: "Medial circumflex femoral" },
      { label: "D", text: "Obturator" },
      { label: "E", text: "Superior gluteal" }
    ],
    answer: "C"
  },
  {
    id: "q371",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 72-year-old woman comes to the emergency department because of sudden pain at the back of her right ankle that began 1 hour ago while she was climbing stairs; she says that she felt a pop. She has polymyalgia rheumatica treated with prednisone. Five days ago, she began a 7-day course of an oral antibiotic for community-acquired pneumonia. Temperature is 37.0°C (98.6°F), pulse is 84/min, respirations are 16/min, and blood pressure is 136/80 mm Hg. There is swelling above the right heel, and a gap is palpated 4 cm (1.6 in) proximal to the calcaneus. When the right calf is squeezed, the foot does not plantar flex. Which of the following antibiotics was most likely prescribed?",
    options: [
      { label: "A", text: "Amoxicillin" },
      { label: "B", text: "Azithromycin" },
      { label: "C", text: "Cefuroxime" },
      { label: "D", text: "Doxycycline" },
      { label: "E", text: "Levofloxacin" }
    ],
    answer: "E"
  },
  {
    id: "q372",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 79-year-old woman is brought to the office by her niece because of a 2-month history of a sore mouth and burning, itchy eyes. Since her husband died 8 months ago, she has eaten almost nothing except white rice, broth, and tea; she eats no meat, eggs, dairy products, or green vegetables. She takes no medications. Temperature is 36.7°C (98.1°F), pulse is 76/min, respirations are 14/min, and blood pressure is 124/70 mm Hg. Physical examination shows painful fissures at the corners of the mouth, a smooth magenta tongue, and a greasy, scaling rash in the nasolabial folds. Slit-lamp examination shows small blood vessels growing into both corneas. Sensation and gait are normal, and she is oriented to person, place, and time. Hemoglobin concentration is 12.4 g/dL. A deficiency of which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Vitamin A" },
      { label: "B", text: "Vitamin B2 (riboflavin)" },
      { label: "C", text: "Vitamin B7 (biotin)" },
      { label: "D", text: "Vitamin C" },
      { label: "E", text: "Vitamin K" },
      { label: "F", text: "Zinc" }
    ],
    answer: "B"
  },
  {
    id: "q373",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 70-year-old man is brought to the emergency department 45 minutes after he fell onto his outstretched right arm while walking his dog. He holds the right arm slightly abducted and externally rotated and supports it with his left hand. Pulse is 92/min, and blood pressure is 150/88 mm Hg. The normal rounded contour of the right shoulder is lost, and the acromion is prominent. X-rays show the head of the humerus anterior and inferior to the glenoid fossa. After reduction, he is unable to abduct the right arm beyond 15 degrees, and sensation to pinprick is decreased over the lateral aspect of the upper arm. Which of the following nerves was most likely injured in this patient?",
    options: [
      { label: "A", text: "Axillary" },
      { label: "B", text: "Long thoracic" },
      { label: "C", text: "Musculocutaneous" },
      { label: "D", text: "Radial" },
      { label: "E", text: "Suprascapular" }
    ],
    answer: "A"
  },
  {
    id: "q374",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 58-year-old woman undergoes cardiac catheterization for evaluation of a 6-month history of shortness of breath with exertion. Pulse is 80/min, and blood pressure is 124/76 mm Hg. Hemoglobin concentration is 14 g/dL. Her oxygen consumption at rest is 240 mL/min. The oxygen content of blood sampled from the femoral artery is 190 mL/L, and the oxygen content of blood sampled from the pulmonary artery is 130 mL/L. Which of the following is closest to this patient's cardiac output?",
    options: [
      { label: "A", text: "1.3 L/min" },
      { label: "B", text: "1.8 L/min" },
      { label: "C", text: "2.4 L/min" },
      { label: "D", text: "4.0 L/min" },
      { label: "E", text: "6.0 L/min" }
    ],
    answer: "D"
  },
  {
    id: "q375",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "In a study of cardiovascular physiology, a healthy 24-year-old woman receives 1.5 L of isotonic saline intravenously over 15 minutes. The graph shows cardiac output and venous return as functions of right atrial pressure. The solid curves and the point labeled N represent her values before the infusion; the dashed curves show other possible positions of each curve. Heart rate, contractility, and total peripheral resistance do not change during the infusion. Which of the following labeled points best represents her values immediately after the infusion?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "C",
    media: { src: "img/q375-cardiac-output.svg", alt: "A graph of cardiac output and venous return against right atrial pressure, with three curves of each and six labeled points, N and A through E." }
  },
  {
    id: "q376",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 64-year-old woman comes to the office because of a 1-week history of aching and weakness in her thighs and shoulders; her urine has been dark since yesterday. She has hypercholesterolemia and has taken simvastatin for 5 years without adverse effects. Three weeks ago, she began a diet that includes two large glasses of grapefruit juice each day. She takes no other medications or supplements. Temperature is 37.0°C (98.6°F), pulse is 88/min, respirations are 14/min, and blood pressure is 128/78 mm Hg. The proximal muscles of the upper and lower extremities are tender to palpation. Serum creatine kinase activity is 9800 U/L. Urine is positive for blood by dipstick; microscopic examination of the urine shows no erythrocytes. Which of the following effects of this patient's new diet on simvastatin is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Decreased biliary excretion" },
      { label: "B", text: "Decreased first-pass metabolism" },
      { label: "C", text: "Decreased protein binding" },
      { label: "D", text: "Decreased renal clearance" },
      { label: "E", text: "Increased volume of distribution" }
    ],
    answer: "B"
  },
  {
    id: "q377",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 72-year-old woman comes to the office because of a 3-week history of a throbbing headache over her right temple and pain in her jaw when she chews. She also has had morning stiffness in her shoulders and hips for 2 months and a 3-kg (6.6-lb) weight loss. Temperature is 37.9°C (100.2°F), pulse is 88/min, respirations are 14/min, and blood pressure is 132/78 mm Hg. The right temporal artery is thickened and tender, and its pulse is diminished. Erythrocyte sedimentation rate is 96 mm/h. If this patient's condition is not treated, she is at greatest risk for which of the following?",
    options: [
      { label: "A", text: "Hemoptysis" },
      { label: "B", text: "Intestinal infarction" },
      { label: "C", text: "Renal failure" },
      { label: "D", text: "Saddle nose deformity" },
      { label: "E", text: "Vision loss" }
    ],
    answer: "E"
  },
  {
    id: "q378",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 24-year-old woman is brought to the emergency department 30 minutes after her roommate found her unresponsive. An empty bottle of oxycodone tablets was beside her. Temperature is 36.4°C (97.5°F), pulse is 58/min, respirations are 6/min and shallow, and blood pressure is 96/60 mm Hg. The pupils are 2 mm in diameter. The lungs are clear to auscultation. Arterial blood gas analysis while she is breathing room air at sea level shows a PO₂ of 45 mm Hg and a PCO₂ of 80 mm Hg. Assuming a respiratory quotient of 0.8, which of the following is closest to this patient's alveolar-arterial oxygen gradient?",
    options: [
      { label: "A", text: "5 mm Hg" },
      { label: "B", text: "15 mm Hg" },
      { label: "C", text: "25 mm Hg" },
      { label: "D", text: "55 mm Hg" },
      { label: "E", text: "105 mm Hg" }
    ],
    answer: "A"
  },
  {
    id: "q379",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 68-year-old woman comes to the office because of a 1-year history of progressive shortness of breath with exertion and a nonproductive cough. She has never smoked cigarettes. Temperature is 36.9°C (98.4°F), pulse is 88/min, respirations are 22/min, and blood pressure is 126/76 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 91%. Physical examination shows clubbing of the fingers. Fine crackles are heard at both lung bases at the end of inspiration. A chest x-ray shows reticular opacities that are most prominent at the lung bases. The graph shows the volume exhaled during a forced expiration after a maximal inspiration for four women of the same age and height. Which of the following curves best represents this patient's results?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "C",
    media: { src: "img/q379-forced-expiration.svg", alt: "A graph of volume exhaled against time during a forced expiration, with four curves labeled A through D." }
  },
  {
    id: "q380",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology", "pathology"],
    stem: "A 77-year-old woman comes to the office because of a 3-day history of fatigue, nausea, and decreased urine output. She has hypertension and heart failure treated with lisinopril and furosemide. Ten days ago, she began taking ibuprofen three times daily for pain in her knees caused by osteoarthritis. Temperature is 36.8°C (98.2°F), pulse is 92/min, respirations are 16/min, and blood pressure is 108/64 mm Hg. Mucous membranes are dry. Serum urea nitrogen concentration is 62 mg/dL, and serum creatinine concentration is 2.9 mg/dL; serum creatinine concentration was 1.0 mg/dL 2 months ago. Urinalysis shows no blood, protein, or casts. The addition of ibuprofen most likely decreased this patient's glomerular filtration rate by which of the following mechanisms?",
    options: [
      { label: "A", text: "Constriction of the afferent arterioles" },
      { label: "B", text: "Constriction of the efferent arterioles" },
      { label: "C", text: "Dilation of the efferent arterioles" },
      { label: "D", text: "Necrosis of proximal tubular epithelial cells" },
      { label: "E", text: "Obstruction of the collecting ducts by crystals" }
    ],
    answer: "A"
  },
  {
    id: "q381",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 78-year-old woman who lives in a skilled nursing facility is brought to the emergency department because of a 2-day history of fever and left flank pain. She has had an indwelling urinary catheter for 6 months because of urinary retention after a stroke. Temperature is 38.9°C (102.0°F), pulse is 110/min, respirations are 20/min, and blood pressure is 104/62 mm Hg. There is tenderness at the left costovertebral angle. Urinalysis shows a pH of 8.5 and numerous leukocytes. A CT scan of the abdomen shows a branching calculus that fills the left renal pelvis and calyces. A urine culture grows an organism that spreads in successive waves across the surface of the agar. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Enterobacter cloacae" },
      { label: "B", text: "Escherichia coli" },
      { label: "C", text: "Klebsiella pneumoniae" },
      { label: "D", text: "Proteus mirabilis" },
      { label: "E", text: "Pseudomonas aeruginosa" },
      { label: "F", text: "Serratia marcescens" }
    ],
    answer: "D"
  },
  {
    id: "q382",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 64-year-old man comes to the office because of a 2-month history of hoarseness and a 5-kg (11-lb) weight loss. He has smoked two packs of cigarettes daily for 40 years. Temperature is 37.0°C (98.6°F), pulse is 84/min, respirations are 16/min, and blood pressure is 134/82 mm Hg. His voice is weak and breathy. Laryngoscopy shows that the left vocal fold does not move during phonation; the right vocal fold moves normally. A CT scan of the chest shows a 4-cm mass in the left upper lobe that extends into the mediastinum between the arch of the aorta and the left pulmonary artery. This patient's hoarseness is most likely caused by compression of which of the following nerves?",
    options: [
      { label: "A", text: "Left glossopharyngeal" },
      { label: "B", text: "Left hypoglossal" },
      { label: "C", text: "Left phrenic" },
      { label: "D", text: "Left recurrent laryngeal" },
      { label: "E", text: "Left superior laryngeal" }
    ],
    answer: "D"
  },
  {
    id: "q383",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 44-year-old woman comes to the emergency department because of a 10-hour history of constant pain in the right upper quadrant of the abdomen that radiates to her right shoulder blade. During the past 6 months, she has had several briefer episodes of similar pain after eating fried food. BMI is 33 kg/m². Temperature is 38.6°C (101.5°F), pulse is 102/min, respirations are 18/min, and blood pressure is 128/80 mm Hg. The sclerae are not icteric. When the right upper quadrant is palpated during a deep breath, she abruptly stops inhaling because of pain. Results of laboratory studies are shown:\n\nLeukocyte count: 15,200/mm³\nSerum total bilirubin: 0.8 mg/dL\nSerum alkaline phosphatase: 88 U/L (N=30–120)\nSerum lipase: 32 U/L (N=10–140)\n\nA diagram of the biliary tract is shown. A gallstone lodged at which of the following labeled sites is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "B",
    media: { src: "img/q383-biliary-tract.svg", alt: "A diagram of the liver, gallbladder, bile ducts, pancreas, and duodenum, with five sites labeled A through E." }
  },
  {
    id: "q384",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "pathology"],
    stem: "A 62-year-old woman comes to the office because of a 6-month history of watery diarrhea and episodes of flushing of her face and neck that last several minutes. During the past month, she also has developed a scaly, darkly pigmented rash on her forearms and the back of her neck. Temperature is 37.0°C (98.6°F), pulse is 92/min, respirations are 18/min, and blood pressure is 118/70 mm Hg. Expiratory wheezes are heard in both lungs. A holosystolic murmur that becomes louder with inspiration is heard at the left lower sternal border. The liver edge is firm and nodular and is palpated 5 cm below the right costal margin. Urinary excretion of 5-hydroxyindoleacetic acid is markedly increased. This patient's rash is most likely caused by increased consumption of which of the following amino acids by her tumor?",
    options: [
      { label: "A", text: "Arginine" },
      { label: "B", text: "Histidine" },
      { label: "C", text: "Methionine" },
      { label: "D", text: "Phenylalanine" },
      { label: "E", text: "Tryptophan" }
    ],
    answer: "E"
  },
  {
    id: "q385",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 14-year-old girl is brought to the office because of a 4-month history of crampy abdominal pain, nonbloody diarrhea, and a 4-kg (8.8-lb) weight loss. During the past 2 years, her height has decreased from the 50th percentile to the 10th percentile, and she has not yet had a menstrual period. Temperature is 37.8°C (100.0°F), pulse is 92/min, respirations are 16/min, and blood pressure is 104/64 mm Hg. Physical examination shows shallow ulcers on the buccal mucosa and a tender mass in the right lower quadrant of the abdomen. There is a draining opening in the skin beside the anus. Hemoglobin concentration is 9.8 g/dL, and erythrocyte sedimentation rate is 62 mm/h. Colonoscopy with examination of the terminal ileum is performed. Biopsy specimens are most likely to show which of the following?",
    options: [
      { label: "A", text: "Blunted villi with intraepithelial lymphocytes" },
      { label: "B", text: "Crypt abscesses with continuous mucosal inflammation" },
      { label: "C", text: "Macrophages filled with PAS-positive granules" },
      { label: "D", text: "Noncaseating granulomas in the lamina propria" },
      { label: "E", text: "Pseudomembranes of fibrin and neutrophils" }
    ],
    answer: "D"
  },
  {
    id: "q386",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "physiology"],
    stem: "A 29-year-old woman comes to the office because of a 3-week history of oily stools, abdominal cramps, and leakage of oily liquid when she passes flatus. One month ago, she began taking an over-the-counter drug to lose weight; she takes it with each meal. Her symptoms are worst after she eats pizza or fried food. BMI is 32 kg/m². Vital signs are within normal limits. Abdominal examination shows no abnormalities. The drug this patient is taking most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of glucagon-like peptide-1 receptors" },
      { label: "B", text: "Binding of bile acids in the intestinal lumen" },
      { label: "C", text: "Inhibition of gastric and pancreatic lipases" },
      { label: "D", text: "Inhibition of intestinal α-glucosidases" },
      { label: "E", text: "Release of norepinephrine in the hypothalamus" }
    ],
    answer: "C"
  },
  {
    id: "q387",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 34-year-old woman comes to the office because of a 3-month history of constant thirst and frequent urination. She awakens four times each night to urinate and drinks about 6 L of water daily. She has had bipolar disorder for 6 years; it is well controlled with lithium. Temperature is 36.8°C (98.2°F), pulse is 78/min, respirations are 14/min, and blood pressure is 116/72 mm Hg. Physical examination shows no abnormalities. Serum sodium concentration is 143 mEq/L, serum calcium concentration is 9.4 mg/dL, and serum glucose concentration is 92 mg/dL. She is admitted to the hospital, and water is withheld for 8 hours; during this time, her serum osmolality increases from 292 mOsmol/kg H₂O to 306 mOsmol/kg H₂O. Her urine osmolality during this period and after a subcutaneous injection of desmopressin is shown. Which of the following is the most likely cause of this patient's increased urination?",
    options: [
      { label: "A", text: "Decreased renal response to antidiuretic hormone" },
      { label: "B", text: "Decreased secretion of antidiuretic hormone" },
      { label: "C", text: "Excessive intake of water" },
      { label: "D", text: "Increased secretion of atrial natriuretic peptide" },
      { label: "E", text: "Osmotic diuresis" }
    ],
    answer: "A",
    media: { src: "img/q387-urine-osmolality.svg", alt: "A graph of urine osmolality against time during 8 hours without water and for 2 hours after an injection of desmopressin." }
  },
  {
    id: "q388",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 17-year-old girl is brought to the emergency department because of a 3-hour history of severe pain in the right lower quadrant of the abdomen that began suddenly during soccer practice. She has vomited twice. Her last menstrual period began 2 weeks ago. She has never been sexually active. Temperature is 37.3°C (99.1°F), pulse is 112/min, respirations are 20/min, and blood pressure is 118/74 mm Hg. There is marked tenderness in the right lower quadrant. A urine pregnancy test result is negative. Pelvic ultrasonography shows a 7-cm cystic mass in the right ovary; Doppler studies show no blood flow within the ovary. At operation, the right ovary is dusky and has rotated twice on its attachments. The ovarian artery and vein are most likely compressed within which of the following structures?",
    options: [
      { label: "A", text: "Cardinal ligament" },
      { label: "B", text: "Mesosalpinx" },
      { label: "C", text: "Ovarian ligament" },
      { label: "D", text: "Round ligament of the uterus" },
      { label: "E", text: "Suspensory ligament of the ovary" }
    ],
    answer: "E"
  },
  {
    id: "q389",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "genetics"],
    stem: "A 16-year-old girl is brought to the office because she has never had a menstrual period. Breast development began at the age of 11 years. She is 173 cm (5 ft 8 in) tall and weighs 61 kg (134 lb). Vital signs are within normal limits. Breast development is sexual maturity rating 5. There is no axillary hair, and pubic hair is sparse. A firm, nontender, 2-cm mass is palpated in each inguinal canal. Pelvic examination shows a vagina that ends in a blind pouch 4 cm from the introitus; no cervix is seen. Serum testosterone concentration is 620 ng/dL (N=15–70 for women). Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Androgen insensitivity syndrome" },
      { label: "B", text: "Imperforate hymen" },
      { label: "C", text: "Kallmann syndrome" },
      { label: "D", text: "Müllerian agenesis" },
      { label: "E", text: "Polycystic ovary syndrome" },
      { label: "F", text: "Turner syndrome" }
    ],
    answer: "A"
  },
  {
    id: "q390",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 79-year-old woman is brought to the emergency department by her daughter because of a 3-day history of increasing lethargy. She has type 2 diabetes mellitus. For the past week, she has had a cough productive of yellow sputum and has been drinking very little. Temperature is 38.1°C (100.6°F), pulse is 118/min, respirations are 18/min, and blood pressure is 92/56 mm Hg. She opens her eyes when her name is called but does not answer questions. Mucous membranes are dry, and skin turgor is decreased. Results of laboratory studies are shown:\n\nSerum sodium: 150 mEq/L\nSerum potassium: 4.4 mEq/L\nSerum bicarbonate: 24 mEq/L\nSerum urea nitrogen: 56 mg/dL\nSerum glucose: 900 mg/dL\nSerum ketones: negative\n\nWhich of the following is closest to this patient's calculated serum osmolality?",
    options: [
      { label: "A", text: "320 mOsmol/kg H₂O" },
      { label: "B", text: "350 mOsmol/kg H₂O" },
      { label: "C", text: "370 mOsmol/kg H₂O" },
      { label: "D", text: "400 mOsmol/kg H₂O" },
      { label: "E", text: "420 mOsmol/kg H₂O" }
    ],
    answer: "C"
  },
  {
    id: "q391",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 63-year-old woman comes to the office because of a 2-month history of intermittent vaginal bleeding. Menopause occurred at the age of 54 years. She has never been pregnant. She has type 2 diabetes mellitus and hypertension. She is 160 cm (5 ft 3 in) tall and weighs 97 kg (214 lb); BMI is 38 kg/m². Temperature is 36.9°C (98.4°F), pulse is 80/min, respirations are 14/min, and blood pressure is 142/88 mm Hg. Pelvic examination shows a small amount of blood at the cervical os. The cervix appears normal, the uterus is not enlarged, and no adnexal masses are palpated. Which of the following is most likely to establish the diagnosis?",
    options: [
      { label: "A", text: "Cervical cytology" },
      { label: "B", text: "Coagulation studies" },
      { label: "C", text: "Colposcopy" },
      { label: "D", text: "CT scan of the pelvis" },
      { label: "E", text: "Endometrial biopsy" }
    ],
    answer: "E"
  },
  {
    id: "q392",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 70-year-old man is admitted to the hospital for treatment of a serious infection. He is to receive an antibiotic by continuous intravenous infusion. In patients with his degree of renal function, the drug has a clearance of 5 L/h, a volume of distribution of 40 L, and a half-life of 5.5 hours. The target plasma concentration at steady state is 12 mg/L. Which of the following infusion rates is most likely to achieve this concentration?",
    options: [
      { label: "A", text: "12 mg/h" },
      { label: "B", text: "30 mg/h" },
      { label: "C", text: "60 mg/h" },
      { label: "D", text: "240 mg/h" },
      { label: "E", text: "480 mg/h" }
    ],
    answer: "C"
  },
  {
    id: "q393",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry"],
    stem: "A 22-year-old woman comes to the office because of a 2-month history of a scaly red rash around her eyes, nose, and mouth, thinning of her hair, and tingling in her hands and feet. She is training for a bodybuilding competition; for the past 6 months, most of her diet has consisted of protein shakes that she makes with 10 to 12 raw egg whites daily. She takes no medications. Vital signs are within normal limits. Physical examination shows diffuse thinning of the scalp hair and an erythematous, scaling rash around the eyes, nostrils, and mouth. This patient's diet has most likely decreased the activity of which of the following enzymes?",
    options: [
      { label: "A", text: "Glucose-6-phosphate dehydrogenase" },
      { label: "B", text: "Methionine synthase" },
      { label: "C", text: "Prolyl hydroxylase" },
      { label: "D", text: "Pyruvate carboxylase" },
      { label: "E", text: "Pyruvate dehydrogenase" }
    ],
    answer: "D"
  },
  {
    id: "q394",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 71-year-old woman is brought to the office by her son because of a 2-week history of confusion, constipation, and increased thirst and urination. She has osteoporosis. Her son says that for the past 4 months she has taken several over-the-counter vitamin preparations in doses much larger than those recommended on the labels because she wants to strengthen her bones. Temperature is 36.9°C (98.4°F), pulse is 96/min, respirations are 14/min, and blood pressure is 102/60 mm Hg. Mucous membranes are dry. She is oriented to person but not to place or time. Results of laboratory studies are shown:\n\nSerum calcium: 13.6 mg/dL\nSerum phosphorus: 5.1 mg/dL (N=3.0–4.5)\nSerum parathyroid hormone: 6 pg/mL (N=10–65)\nSerum 25-hydroxyvitamin D: 210 ng/mL (N=30–60)\n\nWhich of the following is the most likely mechanism of this patient's hypercalcemia?",
    options: [
      { label: "A", text: "Decreased renal excretion of calcium" },
      { label: "B", text: "Increased intestinal absorption of calcium" },
      { label: "C", text: "Increased production of calcitriol by macrophages" },
      { label: "D", text: "Increased secretion of parathyroid hormone" },
      { label: "E", text: "Secretion of parathyroid hormone–related peptide" }
    ],
    answer: "B"
  },
  {
    id: "q395",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology"],
    stem: "A 66-year-old man is hospitalized for treatment of cellulitis of the left leg caused by methicillin-resistant Staphylococcus aureus. Vancomycin, which he has never received before, is begun by intravenous infusion over 20 minutes. Ten minutes after the infusion is started, he develops itching and a feeling of warmth. Temperature is 37.6°C (99.7°F), pulse is 104/min, respirations are 18/min, and blood pressure is 112/70 mm Hg. There is diffuse erythema of the face, neck, and upper chest. The lungs are clear to auscultation, and the lips and tongue are not swollen. The infusion is stopped, and the erythema resolves within 30 minutes. The next dose is given over 2 hours without a reaction. Which of the following is the most likely mechanism of this patient's reaction?",
    options: [
      { label: "A", text: "Activation of complement by immune complexes" },
      { label: "B", text: "Cross-linking of drug-specific IgE on mast cells" },
      { label: "C", text: "Cytotoxic T-lymphocyte killing of keratinocytes" },
      { label: "D", text: "Direct activation of mast cells by the drug" },
      { label: "E", text: "Drug-specific IgG binding to cell surfaces" }
    ],
    answer: "D"
  },
  {
    id: "q396",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A new rapid assay for a sexually transmitted infection has a sensitivity of 90% and a specificity of 95%. The assay is used to screen 1000 adolescents at a clinic where the prevalence of the infection is 10%. Which of the following is closest to the probability that an adolescent who has a positive assay result has the infection?",
    options: [
      { label: "A", text: "10%" },
      { label: "B", text: "50%" },
      { label: "C", text: "67%" },
      { label: "D", text: "90%" },
      { label: "E", text: "95%" }
    ],
    answer: "C"
  },
  {
    id: "q397",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators develop a blood test to detect pulmonary embolism in patients who come to the emergency department because of chest pain. The plasma concentration of a marker is measured, and a result above a chosen threshold is reported as positive. The graph shows the receiver operating characteristic curve for the test; four possible thresholds are labeled. The investigators want a negative result to exclude pulmonary embolism as reliably as possible so that patients who have a negative result do not need imaging. Which of the following labeled thresholds is most appropriate for this purpose?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "D",
    media: { src: "img/q397-roc-curve.svg", alt: "A receiver operating characteristic curve of sensitivity against 1 minus specificity, with four points labeled A through D." }
  },
  {
    id: "q398",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 15-year-old girl comes to the office alone for a sports physical examination. During the interview, she becomes tearful and says that since her boyfriend ended their relationship 3 weeks ago she has thought every day about killing herself. She has been saving her mother's sleeping pills and plans to take them this weekend while her parents are away. She says, \"You have to promise that you won't tell my parents. They would never understand.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Everything you tell me is confidential, so I will not tell your parents.\"" },
      { label: "B", text: "\"I am worried about your safety, so I need to involve your parents.\"" },
      { label: "C", text: "\"I will keep this between us if you promise not to hurt yourself.\"" },
      { label: "D", text: "\"Many teenagers feel this way after a breakup, and the feeling passes.\"" },
      { label: "E", text: "\"Your parents have a legal right to know everything we discuss.\"" }
    ],
    answer: "B"
  },
  {
    id: "q399",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "An 81-year-old woman with moderate dementia is brought to the office by her son, with whom she lives, for a routine examination. She has lost 6 kg (13 lb) since her last visit 4 months ago. Her clothes are soiled, and she smells of urine. Physical examination shows bruises of different colors on both upper arms and a shallow ulcer over the sacrum. When the physician asks about the bruises, the son says that she bruises easily; he adds that he is exhausted and has no help. When the patient is interviewed alone, she says, \"He gets so angry with me.\" Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Advise the son to hire a home health aide" },
      { label: "B", text: "Arrange a follow-up visit in 1 month to recheck her weight" },
      { label: "C", text: "Notify adult protective services" },
      { label: "D", text: "Prescribe a nutritional supplement and a barrier cream" },
      { label: "E", text: "Recommend that the son join a caregiver support group" }
    ],
    answer: "C"
  },
  {
    id: "q400",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A first-year resident is asked by the attending surgeon to obtain informed consent from a 67-year-old woman who is scheduled to undergo laparoscopic resection of the sigmoid colon the next morning. The resident has never seen this operation and is not familiar with its risks or with the alternatives to it. The surgeon, who is in the operating room, says that the form must be signed before the end of the day. When the resident enters the room, the patient says, \"I'll sign whatever you need, doctor.\" Which of the following is the most appropriate action by the resident?",
    options: [
      { label: "A", text: "Ask a senior resident to sign the form as the person who obtained consent" },
      { label: "B", text: "Ask the surgeon to obtain consent from the patient" },
      { label: "C", text: "Describe the operation to the patient by reading from a surgical textbook" },
      { label: "D", text: "Have the patient sign the form now and answer her questions later" },
      { label: "E", text: "Tell the patient that the surgeon will explain the operation after it is done" }
    ],
    answer: "B"
  },
  {
    id: "q401",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 62-year-old man comes to the office because of a 3-week history of fatigue, fever, and bleeding from his gums when he brushes his teeth. He has no history of serious illness and takes no medications. Temperature is 38.4°C (101.1°F), pulse is 104/min, respirations are 18/min, and blood pressure is 118/72 mm Hg. Physical examination shows pallor and scattered petechiae over both lower extremities. Results of laboratory studies are shown:\n\nHemoglobin: 7.6 g/dL\nLeukocyte count: 48,000/mm³\nPlatelet count: 22,000/mm³\n\nA photomicrograph of a peripheral blood smear is shown. The structure indicated by the arrow is most likely derived from which of the following?",
    options: [
      { label: "A", text: "Denatured hemoglobin" },
      { label: "B", text: "Fused azurophilic granules" },
      { label: "C", text: "Immunoglobulin-filled endoplasmic reticulum" },
      { label: "D", text: "Iron-laden mitochondria" },
      { label: "E", text: "Nuclear remnants" }
    ],
    answer: "B",
    media: { src: "img/q401-photomicrograph.jpg", alt: "A photomicrograph of a stained blood smear showing several large cells with round nuclei, fine chromatin, and a rim of pale blue cytoplasm; an arrow points to a thin red rod in the cytoplasm of one of these cells." }
  },
  {
    id: "q402",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 34-year-old man is brought to the emergency department by his wife because of a 2-day history of agitation, confusion, and difficulty swallowing. He gags and becomes distressed when he is offered water. Five weeks ago, during a camping trip in Texas, he awoke to find a bat in his tent; he did not seek medical care. For the past week, he has had tingling of the left hand. Temperature is 38.9°C (102.0°F), pulse is 124/min, respirations are 24/min, and blood pressure is 152/94 mm Hg. He is disoriented and has copious oral secretions. Despite supportive care, he dies 6 days later. A photomicrograph of brain tissue obtained at autopsy is shown. The causal organism most likely reached this patient's central nervous system by which of the following routes?",
    options: [
      { label: "A", text: "Direct extension through the cribriform plate" },
      { label: "B", text: "Hematogenous spread across the blood-brain barrier" },
      { label: "C", text: "Migration within infected monocytes" },
      { label: "D", text: "Passage through the choroid plexus into the cerebrospinal fluid" },
      { label: "E", text: "Retrograde transport within peripheral nerve axons" }
    ],
    answer: "E",
    media: { src: "img/q402-photomicrograph.jpg", alt: "A photomicrograph of brain tissue showing a large neuron whose cytoplasm contains several round, sharply outlined, dark pink inclusions." }
  },
  {
    id: "q403",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 47-year-old woman comes to the office because a pigmented lesion on her upper back has enlarged and darkened during the past 4 months. She has fair skin and had several blistering sunburns during childhood. She has no history of serious illness and takes no medications. A photograph of the lesion is shown. An excisional biopsy is performed, and immunohistochemical staining of the specimen is positive for S-100. The cells that gave rise to this lesion are derived from which of the following embryonic tissues?",
    options: [
      { label: "A", text: "Neural crest" },
      { label: "B", text: "Neural tube" },
      { label: "C", text: "Paraxial mesoderm" },
      { label: "D", text: "Splanchnic mesoderm" },
      { label: "E", text: "Surface ectoderm" }
    ],
    answer: "A",
    media: { src: "img/q403-photograph.jpg", alt: "A photograph of skin showing an asymmetric pigmented lesion with irregular, notched borders and areas of black, brown, and blue-gray color." }
  },
  {
    id: "q404",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 57-year-old man collapses at home 5 hours after the onset of severe, crushing substernal chest pain that he had attributed to indigestion. Paramedics find him pulseless, and resuscitation is unsuccessful. He had hypertension and hypercholesterolemia, and he had smoked one pack of cigarettes daily for 30 years. At autopsy, the left anterior descending coronary artery is occluded by a thrombus overlying a ruptured atherosclerotic plaque. A photomicrograph of the anterior wall of the left ventricle is shown. Which of the following is the most likely cause of this patient's death?",
    options: [
      { label: "A", text: "Cardiac tamponade" },
      { label: "B", text: "Papillary muscle rupture" },
      { label: "C", text: "Ventricular aneurysm" },
      { label: "D", text: "Ventricular fibrillation" },
      { label: "E", text: "Ventricular septal rupture" }
    ],
    answer: "D",
    media: { src: "img/q404-photomicrograph.jpg", alt: "A photomicrograph of heart muscle showing thin, elongated, wavy fibers separated by widened spaces; nuclei are preserved, and there are no inflammatory cells." }
  },
  {
    id: "q405",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 58-year-old woman with breast cancer undergoes placement of an implanted venous access port through the left subclavian vein in preparation for chemotherapy. One hour after the procedure, she has shortness of breath and sharp pain on the left side of her chest. Temperature is 37.0°C (98.6°F), pulse is 112/min, respirations are 26/min, and blood pressure is 126/78 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 91%. Breath sounds are decreased over the left lung. A chest x-ray is shown. Which of the following is the most likely mechanism of this patient's condition?",
    options: [
      { label: "A", text: "Decreased compliance of the chest wall" },
      { label: "B", text: "Decreased production of surfactant" },
      { label: "C", text: "Loss of negative intrapleural pressure" },
      { label: "D", text: "Obstruction of the left main bronchus by secretions" },
      { label: "E", text: "Paralysis of the left hemidiaphragm" }
    ],
    answer: "C",
    media: { src: "img/q405-radiograph.jpg", alt: "A frontal chest x-ray showing an implanted port over the left upper chest with its catheter crossing to the right of the midline; the upper part of the left hemithorax is darker than the right and has no lung markings, and the left lung is smaller than the right." }
  },
  {
    id: "q406",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 79-year-old woman who lives in a skilled nursing care facility is brought to the emergency department because of a 4-day history of fever, abdominal pain, and frequent watery stools. Two weeks ago, she completed a course of ceftriaxone for pneumonia. Temperature is 39.1°C (102.4°F), pulse is 122/min, respirations are 22/min, and blood pressure is 88/54 mm Hg. The abdomen is distended and diffusely tender. Leukocyte count is 31,000/mm³. An x-ray of the abdomen shows marked dilation of the colon. She undergoes emergency colectomy. A photograph of the mucosal surface of the resected colon is shown. Which of the following measures is most likely to prevent transmission of the causal organism to other residents of the facility?",
    options: [
      { label: "A", text: "Airborne isolation in a negative-pressure room" },
      { label: "B", text: "Hand hygiene with an alcohol-based rub" },
      { label: "C", text: "Handwashing with soap and water" },
      { label: "D", text: "Prophylactic oral antibiotics for her roommates" },
      { label: "E", text: "Use of N95 respirators by staff" }
    ],
    answer: "C",
    media: { src: "img/q406-specimen.jpg", alt: "A photograph of the opened colon showing the mucosal surface almost completely covered by raised, yellow-green plaques, with red mucosa visible between them." }
  },
  {
    id: "q407",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 36-year-old woman comes to the office because of a painless lump in the front of her neck that she first noticed 2 months ago. At the age of 9 years, she received radiation therapy to the neck and chest for Hodgkin lymphoma. She takes no medications. Vital signs are within normal limits. Physical examination shows a 2-cm, firm, nontender nodule in the left lobe of the thyroid gland and a 1-cm, firm left cervical lymph node. Serum thyroid-stimulating hormone concentration is within the reference range. Total thyroidectomy is performed. A photomicrograph of the tumor is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Anaplastic carcinoma" },
      { label: "B", text: "Follicular adenoma" },
      { label: "C", text: "Follicular carcinoma" },
      { label: "D", text: "Medullary carcinoma" },
      { label: "E", text: "Papillary carcinoma" }
    ],
    answer: "E",
    media: { src: "img/q407-photomicrograph.jpg", alt: "A photomicrograph showing branching fronds with fibrovascular cores lined by crowded, overlapping cells whose nuclei are enlarged, pale, and optically clear; several nuclei have grooves." }
  },
  {
    id: "q408",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics"],
    stem: "A male newborn is evaluated in the nursery 6 hours after delivery because of poor feeding and decreased muscle tone. He was born at 38 weeks' gestation to a 41-year-old woman who did not undergo prenatal screening. Physical examination shows upslanting palpebral fissures, a flat facial profile, a single transverse crease on each palm, and a wide gap between the first and second toes. A grade 3/6 holosystolic murmur is heard along the left sternal border. The karyotype of one of the newborn's peripheral blood lymphocytes is shown; the findings are the same in all 30 cells examined. Which of the following is the most likely mechanism of this newborn's chromosomal abnormality?",
    options: [
      { label: "A", text: "Isochromosome formation" },
      { label: "B", text: "Meiotic nondisjunction" },
      { label: "C", text: "Mitotic nondisjunction" },
      { label: "D", text: "Reciprocal translocation" },
      { label: "E", text: "Robertsonian translocation" }
    ],
    answer: "B",
    media: { src: "img/q408-karyotype.png", alt: "A karyotype showing 47 chromosomes arranged in numbered groups: there are three separate copies of chromosome 21, two copies of every other autosome, and one X and one Y chromosome." }
  },
  {
    id: "q409",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 7-year-old boy is brought to the emergency department by his parents because of a 5-day history of fever and progressively worsening pain in his left thigh. The family emigrated from Nigeria 1 year ago. Since infancy, he has had several episodes of severe pain in his arms and legs that resolved after a few days. Temperature is 39.4°C (102.9°F), pulse is 128/min, respirations are 24/min, and blood pressure is 102/62 mm Hg. The conjunctivae are pale, and the sclerae are icteric. The distal left thigh is warm, swollen, and exquisitely tender. Hemoglobin concentration is 7.4 g/dL, and leukocyte count is 21,000/mm³. A photomicrograph of a peripheral blood smear is shown. An MRI of the left femur shows marrow edema and a subperiosteal fluid collection. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Bartonella henselae" },
      { label: "B", text: "Kingella kingae" },
      { label: "C", text: "Pasteurella multocida" },
      { label: "D", text: "Pseudomonas aeruginosa" },
      { label: "E", text: "Salmonella enterica" }
    ],
    answer: "E",
    media: { src: "img/q409-photomicrograph.jpg", alt: "A photomicrograph of a peripheral blood smear showing many elongated, crescent-shaped erythrocytes with pointed ends among round erythrocytes and occasional target cells." }
  },
  {
    id: "q410",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 54-year-old woman is brought to the emergency department 30 minutes after a generalized tonic-clonic seizure. During the past 6 months, she has had gradually worsening headaches and weakness of the right leg. She has no history of serious illness and takes no medications. Vital signs are within normal limits. Muscle strength is 4/5 in the right lower extremity. An MRI of the brain shows a 4-cm, well-circumscribed, uniformly enhancing mass that is attached to the falx cerebri and compresses the left frontal lobe without invading it. The mass is resected. A photomicrograph of the tumor is shown. This tumor most likely arose from which of the following cells?",
    options: [
      { label: "A", text: "Arachnoid cells" },
      { label: "B", text: "Astrocytes" },
      { label: "C", text: "Ependymal cells" },
      { label: "D", text: "Oligodendrocytes" },
      { label: "E", text: "Schwann cells" }
    ],
    answer: "A",
    media: { src: "img/q410-photomicrograph.jpg", alt: "A photomicrograph showing spindle-shaped cells arranged in tight concentric whorls; one whorl surrounds a round, laminated, calcified body." }
  },
  {
    id: "q411",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 71-year-old man comes to the office because of a sore on the side of his nose that has enlarged slowly during the past year and bleeds when he washes his face. He worked as a farmer for 45 years. He has no history of serious illness and takes no medications. Physical examination shows a 9-mm, pink, dome-shaped papule with a small central erosion on the right nasal ala. There is no palpable lymphadenopathy. A photomicrograph of a biopsy specimen of the lesion is shown; the arrows indicate the edge of a nest of cells that extends into the dermis. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Actinic keratosis" },
      { label: "B", text: "Basal cell carcinoma" },
      { label: "C", text: "Keratoacanthoma" },
      { label: "D", text: "Melanoma" },
      { label: "E", text: "Seborrheic keratosis" },
      { label: "F", text: "Squamous cell carcinoma" }
    ],
    answer: "B",
    media: { src: "img/q411-photomicrograph.jpg", alt: "A photomicrograph of skin showing a large, rounded nest of crowded, dark-staining cells in the dermis beneath an intact epidermis; two arrows point to the edge of the nest, where the cells are lined up side by side in a single row." }
  },
  {
    id: "q412",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 64-year-old man is brought to the emergency department 40 minutes after the sudden onset of shortness of breath and light-headedness. Twelve days ago, he underwent open repair of a fracture of the right femur, and he has been largely confined to bed since then. Temperature is 37.2°C (99.0°F), pulse is 128/min, respirations are 30/min, and blood pressure is 82/50 mm Hg. Pulse oximetry while he breathes 100% oxygen by face mask shows an oxygen saturation of 88%. The jugular veins are distended. The lungs are clear to auscultation. The right calf is swollen and tender. A CT scan of the chest obtained after the intravenous administration of contrast is shown; the arrows indicate the abnormalities. Which of the following is the most likely cause of this patient's hypotension?",
    options: [
      { label: "A", text: "Decreased circulating blood volume" },
      { label: "B", text: "Decreased contractility of the left ventricle" },
      { label: "C", text: "Decreased systemic vascular resistance" },
      { label: "D", text: "Increased intrapericardial pressure" },
      { label: "E", text: "Increased pulmonary vascular resistance" }
    ],
    answer: "E",
    media: { src: "img/q412-ct-scan.jpg", alt: "An axial CT scan of the chest with intravenous contrast; two arrows point to dark filling defects within the contrast-filled main arteries to the right and left lungs." }
  },
  {
    id: "q413",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 44-year-old man comes to the clinic because of a 2-month history of cough productive of blood-streaked sputum, night sweats, and a 6-kg (13-lb) weight loss. He was released from a correctional facility 4 months ago. Temperature is 38.2°C (100.8°F), pulse is 96/min, respirations are 18/min, and blood pressure is 118/74 mm Hg. Crackles are heard over the right upper lung field. A chest x-ray shows a cavity in the right upper lobe. A photomicrograph of a stained smear of his sputum is shown. Treatment with four drugs is begun. Ten days later, he returns because his urine, sweat, and tears have turned orange-red. The drug responsible for this change has which of the following mechanisms of action?",
    options: [
      { label: "A", text: "Inhibition of arabinosyltransferase" },
      { label: "B", text: "Inhibition of DNA-dependent RNA polymerase" },
      { label: "C", text: "Inhibition of mycolic acid synthesis" },
      { label: "D", text: "Inhibition of protein synthesis at the 30S ribosomal subunit" },
      { label: "E", text: "Inhibition of topoisomerase II" }
    ],
    answer: "B",
    media: { src: "img/q413-photomicrograph.jpg", alt: "A photomicrograph of a stained sputum smear showing slender, slightly curved, bright red rods scattered singly and in small groups against a blue background." }
  },
  {
    id: "q414",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 29-year-old man comes to the office because of a 3-week history of foul-smelling, greasy stools, abdominal bloating, and excessive flatus. He has not had fever or blood in his stools. Four weeks ago, he returned from a 10-day backpacking trip in the Rocky Mountains, during which he drank untreated water from streams. He has lost 3 kg (7 lb). Vital signs are within normal limits. The abdomen is mildly distended, and bowel sounds are active; there is no tenderness. A photomicrograph of a Giemsa-stained preparation of organisms recovered from his stool is shown. The most appropriate pharmacotherapy for this patient has which of the following mechanisms of action?",
    options: [
      { label: "A", text: "Formation of reactive intermediates that damage DNA" },
      { label: "B", text: "Increased permeability of the parasite tegument to calcium" },
      { label: "C", text: "Inhibition of dihydrofolate reductase" },
      { label: "D", text: "Inhibition of ergosterol synthesis" },
      { label: "E", text: "Inhibition of heme polymerization" }
    ],
    answer: "A",
    media: { src: "img/q414-photomicrograph.jpg", alt: "A photomicrograph of stained organisms that are pear-shaped, each with two nuclei side by side and several trailing flagella." }
  },
  {
    id: "q415",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 19-year-old woman comes to the emergency department because of a 2-week history of vaginal bleeding, severe nausea and vomiting, palpitations, and tremor of her hands. Her last menstrual period was 12 weeks ago. Temperature is 37.3°C (99.1°F), pulse is 118/min, respirations are 18/min, and blood pressure is 148/92 mm Hg. The thyroid gland is not enlarged, and there is no proptosis. The uterine fundus is palpated at the level of the umbilicus. A urine pregnancy test is positive. Results of serum studies are shown:\n\nThyroid-stimulating hormone: 0.01 μU/mL\nFree thyroxine (FT4): 3.4 ng/dL (N=0.9–1.7)\n\nTransvaginal ultrasonography shows a uterus filled with echogenic material that contains numerous small cystic spaces; no fetus is seen. The uterus is evacuated by suction curettage. A photograph of the tissue removed is shown. This patient's thyroid function test results are most likely caused by an increased serum concentration of which of the following?",
    options: [
      { label: "A", text: "Estradiol" },
      { label: "B", text: "Human chorionic gonadotropin" },
      { label: "C", text: "Human placental lactogen" },
      { label: "D", text: "Thyroid-stimulating immunoglobulin" },
      { label: "E", text: "Thyrotropin-releasing hormone" },
      { label: "F", text: "Thyroxine-binding globulin" }
    ],
    answer: "B",
    media: { src: "img/q415-specimen.jpg", alt: "A photograph of tissue consisting of a mass of thin-walled, translucent, fluid-filled vesicles of varying size that resembles a cluster of grapes." }
  },
  {
    id: "q416",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 59-year-old woman comes to the office because of a 3-month history of swelling of both legs and a 1-month history of early satiety. She has had rheumatoid arthritis for 24 years; the disease has been poorly controlled because she has taken her medications only intermittently. Temperature is 37.0°C (98.6°F), pulse is 84/min, respirations are 16/min, and blood pressure is 108/64 mm Hg. Physical examination shows ulnar deviation of the fingers, hepatomegaly, and 3+ pitting edema of both lower extremities. Serum albumin concentration is 2.1 g/dL, and 24-hour urine protein excretion is 7.2 g. Serum and urine protein electrophoresis with immunofixation shows no monoclonal protein. Upper endoscopy is performed, and a biopsy specimen of the gastric mucosa is obtained. A photomicrograph of the specimen after staining with Congo red, viewed under polarized light, is shown. The deposited material in this patient is most likely derived from which of the following?",
    options: [
      { label: "A", text: "Calcitonin" },
      { label: "B", text: "Immunoglobulin light chains" },
      { label: "C", text: "β₂-Microglobulin" },
      { label: "D", text: "Serum amyloid A" },
      { label: "E", text: "Transthyretin" }
    ],
    answer: "D",
    media: { src: "img/q416-photomicrograph.jpg", alt: "A photomicrograph taken under polarized light showing bright apple-green and yellow material in the walls of several small blood vessels against a dark background." }
  },
  {
    id: "q417",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 31-year-old man comes to the emergency department because of a 9-day history of high fever, shaking chills, headache, and muscle aches. Two weeks ago, he returned from a 3-week trip to Ghana, where he worked as a volunteer in a rural clinic. He did not take the prophylactic medication that was prescribed before the trip. Temperature is 40.1°C (104.2°F), pulse is 118/min, respirations are 22/min, and blood pressure is 104/62 mm Hg. Physical examination shows scleral icterus and a palpable spleen tip. Hemoglobin concentration is 9.2 g/dL, and platelet count is 68,000/mm³. A photomicrograph of a Giemsa-stained peripheral blood smear is shown. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Babesia microti" },
      { label: "B", text: "Plasmodium falciparum" },
      { label: "C", text: "Plasmodium malariae" },
      { label: "D", text: "Plasmodium vivax" },
      { label: "E", text: "Trypanosoma brucei" }
    ],
    answer: "B",
    media: { src: "img/q417-photomicrograph.jpg", alt: "A photomicrograph of a stained peripheral blood smear showing a single elongated, crescent-shaped organism with a central cluster of dark pigment lying among normal erythrocytes." }
  },
  {
    id: "q418",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 46-year-old woman comes to the office because of a 2-week history of floaters and blurred vision in her right eye. She has had type 1 diabetes mellitus for 29 years and has not had an eye examination for 8 years. Her hemoglobin A1c is 10.4%. Visual acuity is 20/80 in the right eye and 20/30 in the left eye. The pupils are equal and reactive to light. A photograph of the fundus of the right eye is shown. The changes at the optic disc in this photograph are most likely the result of increased local production of which of the following?",
    options: [
      { label: "A", text: "Epidermal growth factor" },
      { label: "B", text: "Nerve growth factor" },
      { label: "C", text: "Platelet-derived growth factor" },
      { label: "D", text: "Transforming growth factor-β" },
      { label: "E", text: "Vascular endothelial growth factor" }
    ],
    answer: "E",
    media: { src: "img/q418-fundus-photograph.jpg", alt: "A photograph of the fundus showing networks of fine, irregular new vessels and pale fibrous tissue on and around the optic disc, with scattered white patches on the retina." }
  },
  {
    id: "q419",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 56-year-old man comes to the emergency department because of a 10-hour history of severe pain and swelling of the right elbow that awakened him from sleep. He drank six beers at a party the previous evening. He has hypertension treated with hydrochlorothiazide. Temperature is 37.9°C (100.2°F), pulse is 96/min, respirations are 16/min, and blood pressure is 142/88 mm Hg. The right elbow is red, warm, swollen, and exquisitely tender; he resists any movement of the joint. Fluid aspirated from the joint is cloudy; the leukocyte count is 38,000/mm³, and a Gram stain shows no organisms. A photomicrograph of crystals from the fluid, viewed under polarized light, is shown. Treatment with an oral drug is begun, and his pain improves within 24 hours; he then develops nausea, abdominal cramps, and watery diarrhea. The drug most likely to have caused these adverse effects acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Inhibition of cyclooxygenase" },
      { label: "B", text: "Inhibition of microtubule polymerization" },
      { label: "C", text: "Inhibition of phospholipase A2" },
      { label: "D", text: "Inhibition of urate reabsorption in the proximal tubule" },
      { label: "E", text: "Inhibition of xanthine oxidase" }
    ],
    answer: "B",
    media: { src: "img/q419-photomicrograph.jpg", alt: "A photomicrograph taken under polarized light showing numerous thin, needle-shaped crystals that appear bright yellow or blue depending on their orientation." }
  },
  {
    id: "q420",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "physiology"],
    stem: "A 28-year-old woman comes to the emergency department in August because of a 2-day history of light-headedness and one episode of fainting. Five weeks ago, while she was working at a summer camp in Maryland, a rash appeared on the back of her arm; it expanded for 2 weeks and then resolved without treatment. A photograph of the rash that she took at that time is shown. She has no history of serious illness and takes no medications. Temperature is 37.4°C (99.3°F), pulse is 38/min and regular, respirations are 16/min, and blood pressure is 96/58 mm Hg. On cardiac examination, the intensity of S1 varies from beat to beat; no murmurs are heard. An ECG is most likely to show which of the following?",
    options: [
      { label: "A", text: "Complete dissociation of P waves and QRS complexes" },
      { label: "B", text: "Delta waves" },
      { label: "C", text: "Diffuse ST-segment elevation with PR-segment depression" },
      { label: "D", text: "Peaked T waves" },
      { label: "E", text: "Prominent U waves" }
    ],
    answer: "A",
    media: { src: "img/q420-photograph.jpg", alt: "A photograph of the back of an upper arm showing a large, round, red patch with a darker red center surrounded by a paler ring and a red outer border." }
  },
  {
    id: "q421",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "histology-cell-biology"],
    stem: "A 51-year-old man dies of a ruptured cerebral aneurysm. Hypertension was diagnosed at the age of 32 years, and his serum creatinine concentration had increased steadily during the past 5 years. His mother began hemodialysis at the age of 58 years, and a maternal uncle died suddenly at the age of 44 years. At autopsy, the liver contains several fluid-filled cysts. A photograph of the kidneys is shown. The protein encoded by the gene that is most likely mutated in this patient is normally located in which of the following structures of renal tubular epithelial cells?",
    options: [
      { label: "A", text: "Lysosomes" },
      { label: "B", text: "Mitochondria" },
      { label: "C", text: "Peroxisomes" },
      { label: "D", text: "Primary cilia" },
      { label: "E", text: "Proteasomes" }
    ],
    answer: "D",
    media: { src: "img/q421-specimen.jpg", alt: "A photograph of two markedly enlarged kidneys with attached ureters; the normal tissue of both is replaced by numerous round, fluid-filled cysts of varying size." }
  },
  {
    id: "q422",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 58-year-old man is brought to the emergency department 1 hour after he began vomiting bright red blood. He has drunk approximately 1 pint of vodka daily for 30 years. Pulse is 132/min, and blood pressure is 78/44 mm Hg. Physical examination shows enlargement of both breasts, multiple spider angiomata over the chest, palmar erythema, small testes, and ascites. Despite resuscitation, he dies 3 hours after arrival. A photograph of the cut surface of the liver obtained at autopsy is shown. The breast and skin findings in this patient are best explained by which of the following?",
    options: [
      { label: "A", text: "Decreased hepatic metabolism of estrogens" },
      { label: "B", text: "Decreased hepatic synthesis of albumin" },
      { label: "C", text: "Increased pituitary secretion of prolactin" },
      { label: "D", text: "Increased portal venous pressure" },
      { label: "E", text: "Increased testicular secretion of human chorionic gonadotropin" }
    ],
    answer: "A",
    media: { src: "img/q422-specimen.jpg", alt: "A photograph of the cut surface of a liver that is diffusely pale tan and firm, with a fine network of pale scar tissue throughout." }
  },
  {
    id: "q423",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 24-year-old woman comes to the office because of a 6-month history of intermittent, dull pain in the right lower abdomen. Menses occur at regular 28-day intervals. She has no history of serious illness and takes no medications. Vital signs are within normal limits. Pelvic examination shows a 9-cm, mobile, nontender right adnexal mass. A urine pregnancy test is negative. Pelvic ultrasonography shows a 9-cm, complex cystic mass of the right ovary. Right ovarian cystectomy is performed. A photograph of the opened specimen is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Dysgerminoma" },
      { label: "B", text: "Endometrioma" },
      { label: "C", text: "Mature cystic teratoma" },
      { label: "D", text: "Mucinous cystadenoma" },
      { label: "E", text: "Serous cystadenocarcinoma" }
    ],
    answer: "C",
    media: { src: "img/q423-specimen.jpg", alt: "A photograph of an opened cystic mass that contains strands of dark hair, thick yellow greasy material, and firm white nodules." }
  },
  {
    id: "q424",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology"],
    stem: "A 52-year-old man who is hospitalized for induction chemotherapy for acute myeloid leukemia has had fever for 5 days despite treatment with broad-spectrum antibiotics. He has a cough productive of small amounts of sputum. A central venous catheter was placed 3 weeks ago. Temperature is 39.2°C (102.6°F), pulse is 116/min, respirations are 22/min, and blood pressure is 98/58 mm Hg. Leukocyte count is 300/mm³ with 5% segmented neutrophils. A photomicrograph of a wet-mount preparation of his sputum is shown. Two days later, blood cultures grow the same organism. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Aspergillus fumigatus" },
      { label: "B", text: "Candida albicans" },
      { label: "C", text: "Cryptococcus neoformans" },
      { label: "D", text: "Histoplasma capsulatum" },
      { label: "E", text: "Rhizopus oryzae" }
    ],
    answer: "B",
    media: { src: "img/q424-photomicrograph.jpg", alt: "A photomicrograph of a wet-mount preparation showing oval budding yeast cells attached to elongated, branching filaments that are constricted where the cells join; some filaments end in large, round, thick-walled cells." }
  },
  {
    id: "q425",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 63-year-old woman comes to the emergency department because of a 2-week history of progressive shortness of breath, dry cough, and low-grade fever. For the past 4 months, she has taken high-dose prednisone for giant cell arteritis. Temperature is 38.0°C (100.4°F), pulse is 108/min, respirations are 28/min, and blood pressure is 124/76 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 86%. Fine crackles are heard at both lung bases. A chest x-ray shows diffuse, bilateral interstitial infiltrates. Serum lactate dehydrogenase activity is increased. A photomicrograph of a lung biopsy specimen stained with methenamine silver is shown. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Aspergillus fumigatus" },
      { label: "B", text: "Cryptococcus neoformans" },
      { label: "C", text: "Histoplasma capsulatum" },
      { label: "D", text: "Pneumocystis jirovecii" },
      { label: "E", text: "Toxoplasma gondii" }
    ],
    answer: "D",
    media: { src: "img/q425-photomicrograph.jpg", alt: "A photomicrograph of silver-stained lung tissue showing clusters of round and cup-shaped, dark-walled cysts, some with a central dark dot, against a green background." }
  },
  {
    id: "q426",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 43-year-old man comes to the office because of a 1-year history of headaches. During the past 6 months, he has twice sideswiped parked cars while driving. His wedding ring no longer fits, and his shoe size has increased by two sizes during the past 5 years. Temperature is 36.9°C (98.4°F), pulse is 78/min, respirations are 14/min, and blood pressure is 148/92 mm Hg. Physical examination shows a prominent brow and jaw, widely spaced teeth, and large, doughy hands. A coronal MRI of the brain is shown. Visual field testing is most likely to show which of the following?",
    options: [
      { label: "A", text: "Binasal hemianopia" },
      { label: "B", text: "Bitemporal hemianopia" },
      { label: "C", text: "Central scotoma of the right eye" },
      { label: "D", text: "Left homonymous hemianopia" },
      { label: "E", text: "Right homonymous superior quadrantanopia" }
    ],
    answer: "B",
    media: { src: "img/q426-mri-scan.jpg", alt: "A coronal MRI of the brain showing a large, rounded mass that fills and expands the sella turcica and extends upward above it toward the base of the brain." }
  },
  {
    id: "q427",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry", "nutrition"],
    stem: "A 19-year-old college sprinter comes to the office for a preparticipation examination. He says that several of his teammates take a daily creatine monohydrate supplement, and he asks how it is supposed to improve performance. He eats a balanced diet, takes no medications, and does not use tobacco, alcohol, or illicit drugs. Vital signs are within normal limits. Physical examination shows no abnormalities. In skeletal muscle, the phosphorylated form of this compound serves primarily as which of the following?",
    options: [
      { label: "A", text: "Buffer for hydrogen ions produced during glycolysis" },
      { label: "B", text: "Carrier of fatty acids into the mitochondrial matrix" },
      { label: "C", text: "Cofactor for glycogen phosphorylase" },
      { label: "D", text: "Precursor for synthesis of contractile proteins" },
      { label: "E", text: "Reservoir of phosphate for regeneration of ATP" }
    ],
    answer: "E"
  },
  {
    id: "q428",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 61-year-old woman comes to the office because of a 2-month history of progressive swelling of both legs and foamy urine. She has had type 2 diabetes mellitus for 22 years. Her most recent hemoglobin A1c was 9.8%. Temperature is 36.8°C (98.2°F), pulse is 80/min, respirations are 14/min, and blood pressure is 156/94 mm Hg. Physical examination shows 2+ pitting edema of both lower extremities and decreased sensation to light touch in both feet. Serum creatinine concentration is 1.9 mg/dL, and 24-hour urine protein excretion is 5.8 g. A photomicrograph of a kidney biopsy specimen is shown. Which of the following processes is the most likely underlying cause of the changes shown?",
    options: [
      { label: "A", text: "Antibodies against the glomerular basement membrane" },
      { label: "B", text: "Deposition of circulating immune complexes" },
      { label: "C", text: "Deposition of immunoglobulin light chains" },
      { label: "D", text: "Mutation in a gene encoding type IV collagen" },
      { label: "E", text: "Nonenzymatic glycation of proteins" }
    ],
    answer: "E",
    media: { src: "img/q428-photomicrograph.jpg", alt: "A photomicrograph of kidney tissue showing glomeruli in which the capillary tufts are replaced by round, pale pink, acellular nodules." }
  },
  {
    id: "q429",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 23-year-old man comes to the clinic because of a 3-day history of burning with urination and a thick, yellow discharge from his penis. He had unprotected intercourse with a new partner 6 days ago. He has no history of serious illness and takes no medications. Temperature is 37.1°C (98.8°F). Physical examination shows a purulent urethral discharge; there are no genital lesions, and there is no inguinal lymphadenopathy. A photomicrograph of a Gram-stained smear of the discharge is shown. The most appropriate pharmacotherapy for the organism shown acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Inhibition of dihydrofolate reductase" },
      { label: "B", text: "Inhibition of DNA gyrase" },
      { label: "C", text: "Inhibition of protein synthesis at the 30S ribosomal subunit" },
      { label: "D", text: "Inhibition of protein synthesis at the 50S ribosomal subunit" },
      { label: "E", text: "Inhibition of transpeptidases" }
    ],
    answer: "E",
    media: { src: "img/q429-photomicrograph.jpg", alt: "A photomicrograph of a Gram-stained smear showing many neutrophils, several of which contain numerous small, paired cocci within their cytoplasm." }
  },
  {
    id: "q430",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 49-year-old man is brought to the emergency department because of a 2-week history of headache and low-grade fever and a 1-day history of confusion. He received a liver transplant 14 months ago and takes tacrolimus and prednisone. He keeps pigeons on the roof of his apartment building. Temperature is 38.3°C (100.9°F), pulse is 96/min, respirations are 16/min, and blood pressure is 138/84 mm Hg. He is oriented to person only. There is resistance to passive flexion of the neck. A lumbar puncture is performed; the opening pressure is 340 mm H₂O. A photomicrograph of an India ink preparation of the cerebrospinal fluid is shown. Treatment with an intravenous drug is begun. During the first infusion, he has shaking chills and fever, and during the next week his serum potassium and magnesium concentrations decrease. This drug acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Binding to D-alanyl-D-alanine in cell wall precursors" },
      { label: "B", text: "Binding to ergosterol in the cell membrane" },
      { label: "C", text: "Inhibition of ergosterol synthesis" },
      { label: "D", text: "Inhibition of glucan synthesis in the cell wall" },
      { label: "E", text: "Inhibition of thymidylate synthase" }
    ],
    answer: "B",
    media: { src: "img/q430-photomicrograph.jpg", alt: "A photomicrograph of an India ink preparation showing round yeast cells of varying size, each surrounded by a wide, clear halo against a dark background; some cells are budding." }
  },
  {
    id: "q431",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 47-year-old woman comes to the emergency department because of a 1-week history of fever, dry cough, and shortness of breath. Ten weeks ago, she received a kidney transplant from a deceased donor. She stopped taking the antiviral drug that was prescribed for prophylaxis 4 weeks ago because it caused nausea. Her current medications are tacrolimus, mycophenolate mofetil, and prednisone. Temperature is 38.6°C (101.5°F), pulse is 104/min, respirations are 24/min, and blood pressure is 126/78 mm Hg. Leukocyte count is 2400/mm³. A chest x-ray shows bilateral interstitial infiltrates. A photomicrograph of a transbronchial lung biopsy specimen is shown. Which of the following is the most appropriate pharmacotherapy?",
    options: [
      { label: "A", text: "Acyclovir" },
      { label: "B", text: "Ganciclovir" },
      { label: "C", text: "Oseltamivir" },
      { label: "D", text: "Ribavirin" },
      { label: "E", text: "Zidovudine" }
    ],
    answer: "B",
    media: { src: "img/q431-photomicrograph.jpg", alt: "A photomicrograph of lung tissue showing a markedly enlarged cell with a large, dark, round inclusion in its nucleus that is surrounded by a clear halo." }
  },
  {
    id: "q432",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "microbiology"],
    stem: "A 68-year-old man comes to the office because of a 4-day history of burning pain on the left side of his abdomen, followed 2 days ago by a rash in the same area. He has type 2 diabetes mellitus. Temperature is 37.3°C (99.1°F). The rash does not cross the midline, and light touch in the area of the rash causes severe pain. A photograph of the left side of his abdomen is shown; the umbilicus is at the left edge of the photograph. The lesions shown are in the area of skin supplied by which of the following spinal nerves?",
    options: [
      { label: "A", text: "T4" },
      { label: "B", text: "T6" },
      { label: "C", text: "T8" },
      { label: "D", text: "T10" },
      { label: "E", text: "T12" }
    ],
    answer: "D",
    media: { src: "img/q432-photograph.jpg", alt: "A photograph of the abdomen showing clusters of small blisters on red bases arranged in a horizontal band at the level of the umbilicus, which is visible at the edge of the photograph." }
  },
  {
    id: "q433",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "A healthy 27-year-old woman who lives at sea level travels to a research station at an altitude of 4200 m (13,800 ft). On her third day at the station, she has a mild headache and sleeps poorly, but she is able to work. Pulse is 96/min, and respirations are 22/min. Arterial blood gas analysis while she breathes room air shows:\n\npH: 7.47\nPCO₂: 30 mm Hg\nPO₂: 52 mm Hg\n\nThe partial pressure of oxygen at which her hemoglobin is 50% saturated, measured under standard conditions, is 31 mm Hg (N=26–28). Which of the following changes in this patient's erythrocytes best explains the change in the affinity of her hemoglobin for oxygen?",
    options: [
      { label: "A", text: "Increased concentration of 2,3-bisphosphoglycerate" },
      { label: "B", text: "Increased concentration of carboxyhemoglobin" },
      { label: "C", text: "Increased concentration of fetal hemoglobin" },
      { label: "D", text: "Increased concentration of methemoglobin" },
      { label: "E", text: "Increased intracellular pH" }
    ],
    answer: "A"
  },
  {
    id: "q434",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics"],
    stem: "A 59-year-old man comes to the office because of a 2-month history of intermittent blood in his urine and a dull ache in his left flank. He has smoked one pack of cigarettes daily for 35 years. Temperature is 37.0°C (98.6°F), pulse is 82/min, respirations are 14/min, and blood pressure is 152/90 mm Hg. A firm mass is palpated in the left flank. A CT scan of the abdomen shows a 7-cm, heterogeneous mass arising from the upper pole of the left kidney. Left nephrectomy is performed. A photomicrograph of the tumor is shown. This tumor most likely developed after inactivation of which of the following genes?",
    options: [
      { label: "A", text: "APC" },
      { label: "B", text: "NF1" },
      { label: "C", text: "RB1" },
      { label: "D", text: "TSC1" },
      { label: "E", text: "VHL" }
    ],
    answer: "E",
    media: { src: "img/q434-photomicrograph.jpg", alt: "A photomicrograph showing nests of polygonal cells with abundant clear cytoplasm, distinct cell borders, and small round nuclei, separated by a network of delicate, thin-walled vessels." }
  },
  {
    id: "q435",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology"],
    stem: "A 27-year-old woman comes to the office because of a 1-week history of a thin, gray vaginal discharge with an unpleasant odor that is more noticeable after intercourse. She has not had itching, pain with urination, or pain during intercourse. She has had one male sexual partner for the past 2 years. Temperature is 36.9°C (98.4°F). Pelvic examination shows a thin, gray-white discharge; the vaginal mucosa and cervix are not erythematous. The pH of the discharge is 5.5. A photomicrograph of a saline wet-mount preparation of the discharge is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Bacterial vaginosis" },
      { label: "B", text: "Candidal vulvovaginitis" },
      { label: "C", text: "Chlamydial cervicitis" },
      { label: "D", text: "Gonococcal cervicitis" },
      { label: "E", text: "Trichomoniasis" }
    ],
    answer: "A",
    media: { src: "img/q435-photomicrograph.jpg", alt: "A photomicrograph of a wet-mount preparation showing squamous epithelial cells whose surfaces are stippled with adherent small organisms that obscure the cell borders." }
  },
  {
    id: "q436",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 61-year-old man has remained dependent on mechanical ventilation for 9 days after an operation for a perforated colon. Since the operation, he has received all of his nutrition through a central venous catheter. Five days ago, the infusion was increased, and the solution now provides 3400 kcal daily, 85% of which is dextrose. During the past 4 days, the minute ventilation required to keep his arterial PCO₂ at 40 mm Hg has increased from 8 L/min to 13 L/min. Temperature is 37.1°C (98.8°F), pulse is 88/min, and blood pressure is 124/76 mm Hg. The lungs are clear to auscultation, and a chest x-ray shows no new abnormalities. Indirect calorimetry shows oxygen consumption of 280 mL/min and carbon dioxide production of 322 mL/min. Which of the following metabolic processes best explains the results of calorimetry in this patient?",
    options: [
      { label: "A", text: "Gluconeogenesis from glucogenic amino acids" },
      { label: "B", text: "Oxidation of fatty acids" },
      { label: "C", text: "Oxidation of glucose" },
      { label: "D", text: "Synthesis of fatty acids from glucose" },
      { label: "E", text: "Synthesis of glycogen from glucose" }
    ],
    answer: "D"
  },
  {
    id: "q437",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 26-year-old man comes to the clinic because of a 3-month history of blood in his urine that is most noticeable at the end of urination. He immigrated to the USA 6 months ago from a farming village along the Nile River in Egypt. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows no abnormalities. Urinalysis shows numerous erythrocytes. A photomicrograph of the urine sediment is shown. Which of the following exposures is the most likely source of this patient's infection?",
    options: [
      { label: "A", text: "Bathing in fresh water" },
      { label: "B", text: "Bite of a sandfly" },
      { label: "C", text: "Consumption of raw freshwater crabs" },
      { label: "D", text: "Consumption of undercooked pork" },
      { label: "E", text: "Walking barefoot on soil" }
    ],
    answer: "A",
    media: { src: "img/q437-photomicrograph.jpg", alt: "A photomicrograph showing a large oval egg with a pointed spine projecting from one end." }
  },
  {
    id: "q438",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 44-year-old woman comes to the office because of a 1-year history of increasingly heavy menstrual bleeding and a 3-month history of fatigue and shortness of breath with exertion. Menses occur at regular 28-day intervals and last 9 days; on the heaviest days, she passes clots and soaks a pad every hour. She takes no medications. Pulse is 104/min, and blood pressure is 112/68 mm Hg. The conjunctivae are pale. The uterus is enlarged and is consistent in size with a 14-week gestation. Hemoglobin concentration is 7.8 g/dL, and mean corpuscular volume is 68 μm³. Six weeks later, she undergoes hysterectomy. A photograph of a bisected mass removed from the wall of the uterus is shown. Microscopic examination of this mass is most likely to show which of the following?",
    options: [
      { label: "A", text: "Atypical spindle cells with necrosis and numerous mitotic figures" },
      { label: "B", text: "Crowded glands lined by atypical columnar cells" },
      { label: "C", text: "Interlacing bundles of uniform spindle cells" },
      { label: "D", text: "Islands of endometrial glands and stroma within smooth muscle" },
      { label: "E", text: "Scattered fibroblasts in dense collagen" }
    ],
    answer: "C",
    media: { src: "img/q438-specimen.jpg", alt: "A photograph of a round, firm, well-circumscribed mass that has been cut in half; the cut surface is pale tan-white and bulging, with a whorled pattern." }
  },
  {
    id: "q439",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 72-year-old woman comes to the office for a routine health maintenance examination. She feels well. She is concerned because she has gained 5 kg (11 lb) during the past 10 years. Her diet has not changed during this time. She has walked for 30 minutes daily for the past 20 years, and her other daily activities have not changed. She takes no medications. She is 163 cm (5 ft 4 in) tall and weighs 68 kg (150 lb); BMI is 26 kg/m². Vital signs are within normal limits. Physical examination shows no abnormalities. Serum thyroid-stimulating hormone concentration is within the reference range. Which of the following is the most likely explanation for this patient's weight gain?",
    options: [
      { label: "A", text: "Decreased basal metabolic rate" },
      { label: "B", text: "Decreased energy expended in physical activity" },
      { label: "C", text: "Increased absorption of dietary fat" },
      { label: "D", text: "Increased energy intake" },
      { label: "E", text: "Increased total body water" }
    ],
    answer: "A"
  },
  {
    id: "q440",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A randomized, double-blind trial compares a new antiplatelet drug with aspirin for the prevention of recurrent stroke in 6000 patients. After 3 years, the incidence of recurrent stroke does not differ between the two groups (relative risk 0.98; 95% confidence interval 0.86 to 1.12). The investigators then compare the two treatments within each of 20 subgroups that were not specified before the trial began, including subgroups defined by age, sex, blood type, and month of birth. Among patients who were born in March, the new drug is associated with a lower incidence of recurrent stroke (p=0.04); no difference is found in the other 19 subgroups. Which of the following is the most likely explanation for the finding in patients who were born in March?",
    options: [
      { label: "A", text: "Confounding by an unmeasured variable" },
      { label: "B", text: "Effect modification" },
      { label: "C", text: "Inflation of the type I error rate" },
      { label: "D", text: "Insufficient statistical power" },
      { label: "E", text: "Measurement bias" }
    ],
    answer: "C"
  },
  {
    id: "q441",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "In a prospective cohort study, 4000 adults who work night shifts and 6000 adults who work day shifts are followed for 10 years. None of the participants has diabetes mellitus at enrollment. During the study, type 2 diabetes mellitus develops in 480 of the night-shift workers and in 300 of the day-shift workers. Assuming that the association is causal, how many cases of type 2 diabetes mellitus per 1000 night-shift workers during the 10 years are attributable to night-shift work?",
    options: [
      { label: "A", text: "28" },
      { label: "B", text: "50" },
      { label: "C", text: "58" },
      { label: "D", text: "70" },
      { label: "E", text: "120" }
    ],
    answer: "D"
  },
  {
    id: "q442",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 46-year-old woman undergoes a biopsy of a breast mass. Two days later, before the physician has discussed the results with her, her husband telephones the office. He says that his wife has been very anxious, and he asks the physician to tell him the biopsy results first so that he can be prepared to support her. The patient has not given the office any instructions about sharing her medical information. Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Because you are her husband, I can go over the results with you now.\"" },
      { label: "B", text: "\"I am sorry, but the results have not yet come back from the pathology laboratory.\"" },
      { label: "C", text: "\"I can hear how worried you are, but I need her permission to share her results.\"" },
      { label: "D", text: "\"I will tell you now if you agree to let me be the one who tells your wife.\"" },
      { label: "E", text: "\"It would be better for her if you did not become involved in this.\"" }
    ],
    answer: "C"
  },
  {
    id: "q443",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 22-year-old woman comes to an urgent care clinic 18 hours after a condom broke during intercourse. She requests a prescription for ulipristal for emergency contraception. She has no history of serious illness, and a urine pregnancy test is negative. The physician who sees her has a religious objection to prescribing emergency contraception. Which of the following is the most appropriate action by this physician?",
    options: [
      { label: "A", text: "Arrange for another physician to see her today" },
      { label: "B", text: "Ask her how she would feel about becoming pregnant" },
      { label: "C", text: "Discuss the religious objection to emergency contraception with her" },
      { label: "D", text: "Recommend that she return if her next menstrual period is late" },
      { label: "E", text: "Tell her that she will need to go to another clinic" }
    ],
    answer: "A"
  },
  {
    id: "q444",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 38-year-old man comes to the office to discuss the results of laboratory studies obtained 1 week ago; an HIV antigen-antibody test and a confirmatory test are positive. He has been married for 9 years, and he says that he had unprotected intercourse with another person during a business trip 1 year ago. He and his wife do not use condoms. After the physician explains the diagnosis and the plan for treatment, the patient says, \"You cannot tell my wife. She would leave me.\" Despite a long discussion of his concerns, he refuses to inform her or to allow the physician to do so. Which of the following is the most appropriate next step?",
    options: [
      { label: "A", text: "Call the patient's wife and tell her the diagnosis" },
      { label: "B", text: "Discharge the patient from the practice" },
      { label: "C", text: "Document the refusal and take no further action" },
      { label: "D", text: "Report the case to the health department for partner notification" },
      { label: "E", text: "Withhold antiretroviral therapy until he agrees to inform his wife" }
    ],
    answer: "D"
  },
  {
    id: "q445",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "biochemistry", "genetics"],
    stem: "A 5-month-old boy is brought to the office because of a 2-month history of persistent diarrhea and poor weight gain. He has been treated twice for pneumonia and has had oral thrush since the age of 6 weeks. An older sister died of an infection at the age of 8 months. Temperature is 37.8°C (100.0°F), pulse is 140/min, respirations are 36/min, and blood pressure is 80/50 mm Hg. Physical examination shows white plaques on the buccal mucosa; no tonsils or lymph nodes are found. Leukocyte count is 4200/mm³ with 5% lymphocytes. Flow cytometry shows decreased numbers of T lymphocytes, B lymphocytes, and natural killer cells. Chest x-ray shows no thymic shadow and flaring of the anterior rib ends. Which of the following is the most likely cause of this patient's lymphopenia?",
    options: [
      { label: "A", text: "Accumulation of deoxyadenosine nucleotides" },
      { label: "B", text: "Defective signaling through the common γ chain" },
      { label: "C", text: "Failure of V(D)J recombination" },
      { label: "D", text: "Lack of MHC class II expression" },
      { label: "E", text: "Mutation of Bruton tyrosine kinase" }
    ],
    answer: "A"
  },
  {
    id: "q446",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 48-year-old woman with end-stage renal disease caused by autosomal dominant polycystic kidney disease undergoes transplantation of a kidney from a deceased donor. She has received hemodialysis for 3 years and has had multiple blood transfusions. She has three children. The donor and the patient have the same ABO blood group. Ten minutes after the vascular anastomoses are completed and the clamps are released, the graft becomes swollen, mottled, and cyanotic, and no urine is produced. The graft is removed. Microscopic examination of the kidney shows fibrin thrombi in the glomerular capillaries and arterioles, fibrinoid necrosis of vessel walls, and neutrophils in the vessel lumens. Which of the following is the most likely mechanism of the graft failure in this patient?",
    options: [
      { label: "A", text: "Cytotoxic T-lymphocyte killing of tubular cells" },
      { label: "B", text: "Donor lymphocyte attack on host tissue" },
      { label: "C", text: "Immune complex deposition in glomeruli" },
      { label: "D", text: "Macrophage-mediated intimal smooth muscle proliferation" },
      { label: "E", text: "Preformed antibodies against donor antigens" }
    ],
    answer: "E"
  },
  {
    id: "q447",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition"],
    stem: "A 24-year-old woman is brought to the emergency department because of a 2-day history of severe, diffuse abdominal pain, nausea, and constipation. She also has had tingling in her hands and feet, and she says she feels anxious and cannot sleep. Six days ago, she began a diet of 500 kcal daily to lose weight. She takes no medications. Temperature is 37.2°C (99.0°F), pulse is 118/min, respirations are 18/min, and blood pressure is 158/96 mm Hg. The abdomen is soft with no rebound tenderness or guarding. Serum sodium concentration is 127 mEq/L. A urine sample is pale yellow when collected and turns dark red after standing in sunlight for 2 hours. This patient most likely has a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "δ-Aminolevulinate synthase" },
      { label: "B", text: "Ferrochelatase" },
      { label: "C", text: "Homogentisate oxidase" },
      { label: "D", text: "Porphobilinogen deaminase" },
      { label: "E", text: "Uroporphyrinogen decarboxylase" }
    ],
    answer: "D"
  },
  {
    id: "q448",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 6-year-old girl is brought to the office by her father because of a 2-day history of a rash on her legs and one nosebleed. Two weeks ago, she had a fever, runny nose, and cough that resolved without treatment. She has no history of serious illness and takes no medications. Vital signs are within normal limits. Physical examination shows numerous petechiae over both lower extremities. There is no lymphadenopathy, and the liver and spleen are not palpable. Laboratory studies show:\n\nHemoglobin: 12.6 g/dL\nLeukocyte count: 7800/mm³\nPlatelet count: 14,000/mm³\nProthrombin time: 12 sec\nPartial thromboplastin time: 30 sec\n\nA peripheral blood smear shows few platelets, some of which are large; erythrocyte and leukocyte morphology is normal. Which of the following is the most likely cause of this patient's thrombocytopenia?",
    options: [
      { label: "A", text: "Acquired deficiency of ADAMTS13" },
      { label: "B", text: "Antibodies against platelet glycoproteins" },
      { label: "C", text: "Infiltration of bone marrow by lymphoblasts" },
      { label: "D", text: "Viral suppression of megakaryocytes" }
    ],
    answer: "B"
  },
  {
    id: "q449",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 67-year-old man comes to the office for a routine eye examination. He has no eye pain, redness, or headaches. He has type 2 diabetes mellitus treated with metformin. His father became blind in both eyes at the age of 75 years. Visual acuity is 20/25 in both eyes. Intraocular pressure is 28 mm Hg in the right eye and 27 mm Hg in the left eye (N=10–21). Gonioscopy shows open anterior chamber angles bilaterally. Funduscopic examination shows enlarged optic cups in both eyes. Visual field testing shows loss of peripheral vision bilaterally. Eye drops are prescribed, and the physician tells him that the color of his irises may darken. Which of the following is the most likely mechanism by which this drug decreases intraocular pressure?",
    options: [
      { label: "A", text: "Contraction of the ciliary muscle" },
      { label: "B", text: "Decreased bicarbonate secretion by the ciliary epithelium" },
      { label: "C", text: "Increased uveoscleral outflow of aqueous humor" },
      { label: "D", text: "Inhibition of ciliary β-adrenergic receptors" },
      { label: "E", text: "Stimulation of α2-adrenergic receptors" }
    ],
    answer: "C"
  },
  {
    id: "q450",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 78-year-old woman is brought to the office by her daughter because of a 4-year history of progressive memory loss. She initially forgot recent conversations and misplaced objects; during the past year, she has become lost in her neighborhood and can no longer manage her finances or prepare meals. Neurologic examination shows no focal findings. She recalls none of three objects after 5 minutes and cannot draw a clock face. During the next 5 years, she becomes mute and bedbound, and she dies of aspiration pneumonia. At autopsy, the brain shows marked atrophy of the hippocampi and of the temporal and parietal cortex. Microscopic examination shows extracellular plaques and flame-shaped, silver-staining inclusions in the cytoplasm of cortical neurons. The intraneuronal inclusions are most likely composed of which of the following?",
    options: [
      { label: "A", text: "Amyloid-β peptide" },
      { label: "B", text: "Copper-zinc superoxide dismutase" },
      { label: "C", text: "Huntingtin" },
      { label: "D", text: "Hyperphosphorylated tau protein" },
      { label: "E", text: "α-Synuclein" }
    ],
    answer: "D"
  },
  {
    id: "q451",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences", "pathology"],
    stem: "A 52-year-old man has agitation and confusion 2 days after undergoing an elective right total hip replacement. He has become restless and has tried to brush insects off his bedsheets, although there are none. His wife says that he has drunk six to eight beers every evening for 20 years. His medications are enoxaparin and oxycodone; he last took oxycodone 3 hours ago. He is sweating profusely and is oriented to person only. Temperature is 37.9°C (100.2°F), pulse is 124/min, respirations are 22/min, and blood pressure is 172/104 mm Hg. Examination shows a coarse tremor of both outstretched hands. The surgical wound is clean and dry. Fingerstick blood glucose concentration is 104 mg/dL. Which of the following is the most likely explanation for this patient's condition?",
    options: [
      { label: "A", text: "Alcohol withdrawal" },
      { label: "B", text: "Anticholinergic toxicity" },
      { label: "C", text: "Hypoglycemia" },
      { label: "D", text: "Opioid withdrawal" },
      { label: "E", text: "Thyroid storm" }
    ],
    answer: "A"
  },
  {
    id: "q452",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 71-year-old right-handed woman is brought to the emergency department 1 hour after the sudden onset of weakness of her right arm and difficulty speaking. She has atrial fibrillation and stopped taking apixaban 2 weeks ago. Pulse is 112/min and irregularly irregular; blood pressure is 164/92 mm Hg. Her speech is slow and effortful and consists of single words, and she cannot repeat a short phrase. She follows two-step commands. Examination shows flattening of the right nasolabial fold with symmetric wrinkling of the forehead. Muscle strength is 2/5 in the right upper extremity and 4/5 in the right lower extremity. Sensation is decreased over the right side of the face and the right arm. Occlusion of which of the following arteries is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Basilar" },
      { label: "B", text: "Left anterior cerebral" },
      { label: "C", text: "Left middle cerebral" },
      { label: "D", text: "Left posterior cerebral" },
      { label: "E", text: "Right middle cerebral" }
    ],
    answer: "C"
  },
  {
    id: "q453",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 7-year-old girl is brought to the office by her mother because of a 2-month history of brief staring spells first noticed by her teacher. The episodes occur many times daily and last a few seconds; during an episode, she stops speaking, her eyelids flutter, and she does not respond to her name. She then resumes her activity immediately and does not recall the episode. She has never fallen or had jerking of her limbs. Growth and development are appropriate for age. Physical and neurologic examinations show no abnormalities. When she is asked to breathe rapidly and deeply for 2 minutes, a typical episode occurs. An electroencephalogram recorded during the episode is shown. Which of the following is the mechanism of action of the most appropriate pharmacotherapy for this patient?",
    options: [
      { label: "A", text: "Binding to synaptic vesicle protein 2A" },
      { label: "B", text: "Blockade of NMDA glutamate receptors" },
      { label: "C", text: "Increased duration of chloride channel opening" },
      { label: "D", text: "Inhibition of GABA reuptake" },
      { label: "E", text: "Inhibition of T-type calcium channels" }
    ],
    answer: "E",
    media: { src: "img/q453-electroencephalogram.svg", alt: "An electroencephalogram with six traces, each labeled by a pair of scalp electrodes. The pattern changes abruptly and at the same moment in all six traces for the middle part of the recording and then returns to its earlier appearance; a scale bar marks 1 second." }
  },
  {
    id: "q454",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology", "microbiology"],
    stem: "A 44-year-old woman comes to the office because of a 6-month history of worsening pain and swelling of both hands and morning stiffness that lasts 90 minutes. She has had rheumatoid arthritis for 3 years; her symptoms have progressed despite treatment with methotrexate at the maximum tolerated dose. She emigrated from the Philippines 10 years ago and works as a nursing assistant in a long-term care facility. Physical examination shows swelling and tenderness of both wrists and of the metacarpophalangeal and proximal interphalangeal joints of both hands. The lungs are clear to auscultation. The physician plans to add adalimumab to her regimen. This drug is most likely to impair which of the following?",
    options: [
      { label: "A", text: "Formation of the membrane attack complex" },
      { label: "B", text: "Maintenance of granulomas" },
      { label: "C", text: "Opsonization of encapsulated bacteria" },
      { label: "D", text: "Oxidative burst in neutrophils" },
      { label: "E", text: "Production of secretory IgA" }
    ],
    answer: "B"
  },
  {
    id: "q455",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 35-year-old man is hospitalized in the burn unit 10 days after sustaining burns over 40% of his body surface area in a house fire. During the past 12 hours, he has had fever and increasing difficulty breathing, and the physician decides to perform endotracheal intubation. Temperature is 38.9°C (102.0°F), pulse is 118/min, respirations are 30/min, and blood pressure is 104/62 mm Hg. Pulse oximetry on 4 L/min of oxygen by nasal cannula shows an oxygen saturation of 86%. Serum potassium concentration this morning was 4.4 mEq/L. Etomidate and succinylcholine are administered intravenously. Two minutes later, ECG monitoring shows tall, peaked T waves followed by ventricular fibrillation. Serum potassium concentration is now 7.9 mEq/L. Which of the following changes in this patient's skeletal muscle is the most likely cause of this complication?",
    options: [
      { label: "A", text: "Decreased acetylcholinesterase activity" },
      { label: "B", text: "Decreased Na⁺-K⁺-ATPase activity" },
      { label: "C", text: "Increased ryanodine receptor calcium release" },
      { label: "D", text: "Increased sarcolemmal acetylcholine receptors" },
      { label: "E", text: "Reduced sarcoplasmic reticulum calcium uptake" }
    ],
    answer: "D"
  },
  {
    id: "q456",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "gross-anatomy-embryology"],
    stem: "A 17-year-old girl comes to the office because of a 2-year history of acne that has worsened despite treatment with topical benzoyl peroxide, topical tretinoin, and a 4-month course of oral doxycycline. She has no history of serious illness. She is sexually active with one male partner, and they use condoms inconsistently. Physical examination shows numerous inflamed nodules and cysts over the face, chest, and upper back, with scarring of both cheeks. The physician recommends oral isotretinoin and explains that she must use two forms of contraception and have a negative pregnancy test every month while taking the drug. If she becomes pregnant while taking this drug, her child is at greatest risk for which of the following?",
    options: [
      { label: "A", text: "Absent or malformed external ears" },
      { label: "B", text: "Ebstein anomaly" },
      { label: "C", text: "Limb reduction defects" },
      { label: "D", text: "Renal tubular dysgenesis" },
      { label: "E", text: "Vaginal clear cell adenocarcinoma" }
    ],
    answer: "A"
  },
  {
    id: "q457",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 54-year-old woman comes to the office because of a 3-month history of increasing difficulty climbing stairs and rising from a chair. During the past month, she has also had trouble lifting her arms to brush her hair. She has not had pain in her muscles or joints. She has no history of serious illness and takes no medications. Physical examination shows a violet discoloration of both upper eyelids with mild swelling around the eyes, and flat-topped, scaly, red papules over the knuckles of both hands. Muscle strength is 3/5 at the shoulders and hips and 5/5 in the hands and feet. Deep tendon reflexes and sensation are normal. Serum creatine kinase activity is 2900 U/L. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Amyotrophic lateral sclerosis" },
      { label: "B", text: "Cushing syndrome" },
      { label: "C", text: "Dermatomyositis" },
      { label: "D", text: "Inclusion body myositis" },
      { label: "E", text: "Polymyalgia rheumatica" },
      { label: "F", text: "Systemic lupus erythematosus" }
    ],
    answer: "C"
  },
  {
    id: "q458",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 56-year-old man comes to the office because of a 2-week history of episodes of redness, warmth, and itching of his face, neck, and chest. Two weeks ago, he began taking niacin, which he bought without a prescription after reading that it raises HDL-cholesterol. Each episode begins about 20 minutes after a dose and resolves within 1 hour. He has not had hives, wheezing, or swelling of the lips. He has hypertension treated with amlodipine. Physical examination shows no abnormalities. These episodes are most likely caused by increased cutaneous production of which of the following?",
    options: [
      { label: "A", text: "Bradykinin" },
      { label: "B", text: "Histamine" },
      { label: "C", text: "Nitric oxide" },
      { label: "D", text: "Platelet-activating factor" },
      { label: "E", text: "Prostaglandin D2" }
    ],
    answer: "E"
  },
  {
    id: "q459",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 64-year-old man is brought to the emergency department 3 hours after the onset of crushing chest pain and shortness of breath. He has hypertension and type 2 diabetes mellitus. He has smoked one pack of cigarettes daily for 40 years. He appears anxious and is diaphoretic. Temperature is 36.6°C (97.9°F), pulse is 116/min, respirations are 26/min, and blood pressure is 78/52 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 89%. Physical examination shows cool, clammy extremities, jugular venous distention, and crackles halfway up both lung fields. An S3 is heard. ECG shows ST-segment elevation in leads V1 through V5. Urine output is 10 mL during the next hour. Compared with a healthy person, this patient is most likely to have which of the following sets of hemodynamic findings?",
    optionHeaders: ["Cardiac Output", "Systemic Vascular Resistance", "Pulmonary Capillary Wedge Pressure"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "F", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q460",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 6-hour-old boy is evaluated in the newborn nursery because of bluish discoloration of the lips and trunk. He was born at term after an uncomplicated vaginal delivery. Pregnancy was complicated by maternal diabetes mellitus. Pulse is 156/min, and respirations are 62/min. Pulse oximetry on room air shows an oxygen saturation of 72%, which does not change after administration of 100% oxygen. The lungs are clear. Cardiac examination shows a single loud S2 and no murmur. A chest x-ray shows a narrow mediastinum and increased pulmonary vascular markings. Echocardiography shows that the more anterior great artery arises from the right ventricle and gives rise to the coronary arteries. Which of the following embryologic abnormalities is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Abnormal fusion of the endocardial cushions" },
      { label: "B", text: "Failure of the aorticopulmonary septum to spiral" },
      { label: "C", text: "Incomplete partitioning of the truncus arteriosus" },
      { label: "D", text: "Malalignment of the infundibular septum" },
      { label: "E", text: "Persistence of the distal left sixth aortic arch" }
    ],
    answer: "B"
  },
  {
    id: "q461",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 68-year-old woman who is hospitalized for an inferior wall myocardial infarction has the sudden onset of severe shortness of breath 4 days after admission. She underwent percutaneous coronary intervention of the right coronary artery 10 hours after her symptoms began. Medications are aspirin, clopidogrel, metoprolol, and atorvastatin. She is sitting upright and is in respiratory distress. Temperature is 37.0°C (98.6°F), pulse is 122/min, respirations are 30/min, and blood pressure is 88/56 mm Hg. Crackles are heard throughout both lung fields. Cardiac examination shows a new grade 3/6 holosystolic murmur that is loudest at the apex and radiates to the axilla; no thrill or friction rub is present. ECG shows sinus tachycardia with no new ST-segment changes. Which of the following is the most likely cause of this patient's current condition?",
    options: [
      { label: "A", text: "Fibrinous pericarditis" },
      { label: "B", text: "Interventricular septal rupture" },
      { label: "C", text: "Left ventricular aneurysm" },
      { label: "D", text: "Papillary muscle rupture" },
      { label: "E", text: "Ventricular free wall rupture" }
    ],
    answer: "D"
  },
  {
    id: "q462",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "immunology"],
    stem: "A 51-year-old man comes to the office because of a 6-week history of swelling of both legs and foamy urine. He has no history of serious illness and takes no medications. Physical examination shows pitting edema to the knees. Serum albumin concentration is 2.1 g/dL, and serum creatinine concentration is 0.9 mg/dL. Urinalysis shows 4+ protein and no blood; a 24-hour urine collection contains 8.2 g of protein. Tests for antinuclear antibodies, hepatitis B surface antigen, and hepatitis C antibody are negative. Light microscopy of a kidney biopsy specimen shows diffuse thickening of the glomerular capillary walls without increased cellularity. Immunofluorescence shows granular deposits of IgG and C3 along the capillary walls, and electron microscopy shows subepithelial deposits. This patient's serum most likely contains antibodies against which of the following?",
    options: [
      { label: "A", text: "Phospholipase A2 receptor" },
      { label: "B", text: "Proteinase 3" },
      { label: "C", text: "Smith antigen" },
      { label: "D", text: "Streptolysin O" },
      { label: "E", text: "Type IV collagen α3 chain" }
    ],
    answer: "A"
  },
  {
    id: "q463",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 63-year-old woman comes to the office for a routine follow-up examination. She has an 18-year history of type 2 diabetes mellitus complicated by retinopathy. Medications are metformin and atorvastatin. She has not had vomiting or diarrhea. Blood pressure is 138/84 mm Hg. Physical examination shows decreased sensation to light touch over both feet and no edema. Results of laboratory studies are shown:\n\nSerum sodium: 138 mEq/L\nSerum potassium: 5.9 mEq/L\nSerum chloride: 110 mEq/L\nSerum bicarbonate: 18 mEq/L\nSerum urea nitrogen: 26 mg/dL\nSerum creatinine: 1.5 mg/dL\nSerum glucose: 164 mg/dL\nArterial pH: 7.33\nArterial Pco₂: 35 mm Hg\nUrine pH: 5.2\n\nWhich of the following is the most likely cause of this patient's acid-base disturbance?",
    options: [
      { label: "A", text: "Accumulation of lactic acid" },
      { label: "B", text: "Defective proximal bicarbonate reabsorption" },
      { label: "C", text: "Deficient aldosterone activity" },
      { label: "D", text: "Retention of sulfate and phosphate" },
      { label: "E", text: "Stool loss of bicarbonate" }
    ],
    answer: "C"
  },
  {
    id: "q464",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 49-year-old man comes to the office because of a 2-month history of swelling of both legs. His wife says that for several years he has snored loudly and has had episodes during sleep when he stops breathing and then gasps. He falls asleep at work most afternoons. He has never smoked cigarettes. BMI is 41 kg/m². Blood pressure is 142/88 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 90%. Physical examination shows a thick neck, jugular venous distention, and pitting edema of both legs. The lungs are clear. A loud pulmonic component of S2 is heard. Spirometry shows no abnormalities. Echocardiography shows a dilated right ventricle, an estimated pulmonary artery systolic pressure of 58 mm Hg, a left atrium of normal size, and normal left ventricular size, systolic function, and diastolic filling. Which of the following is the most likely mechanism of this patient's increased pulmonary artery pressure?",
    options: [
      { label: "A", text: "Destruction of alveolar capillary beds" },
      { label: "B", text: "Elevated left atrial pressure" },
      { label: "C", text: "Embolic occlusion of pulmonary arteries" },
      { label: "D", text: "Fibrotic obliteration of alveolar septa" },
      { label: "E", text: "Hypoxic pulmonary vasoconstriction" }
    ],
    answer: "E"
  },
  {
    id: "q465",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology", "biochemistry"],
    stem: "A 33-year-old woman comes to the emergency department because of wheezing and shortness of breath that began 1 hour after she took aspirin for a headache. She also has had nasal congestion and a watery nasal discharge since the symptoms began. She has a 6-year history of asthma and underwent removal of nasal polyps 2 years ago. Her only other medication is inhaled albuterol as needed. She has no known food allergies. Temperature is 37.0°C (98.6°F), pulse is 108/min, respirations are 26/min, and blood pressure is 124/76 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 92%. Examination shows no rash and no swelling of the lips or tongue. Diffuse expiratory wheezes are heard bilaterally. Which of the following is the most likely mechanism of this patient's respiratory symptoms?",
    options: [
      { label: "A", text: "Cross-linking of IgE on mast cells" },
      { label: "B", text: "Increased production of leukotrienes" },
      { label: "C", text: "Increased production of thromboxane A₂" },
      { label: "D", text: "Inhibition of bradykinin degradation" },
      { label: "E", text: "Stimulation of muscarinic receptors" }
    ],
    answer: "B"
  },
  {
    id: "q466",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition", "biochemistry"],
    stem: "A 47-year-old man comes to the emergency department because of a 3-hour history of severe pain in the right flank that radiates to the groin. He has nausea and has vomited once. He has a 5-year history of gout and takes no daily medications. He eats red meat at most meals and says he drinks little water during the day. Temperature is 37.1°C (98.8°F), pulse is 102/min, respirations are 18/min, and blood pressure is 142/88 mm Hg. He is restless and cannot find a comfortable position. Examination shows right costovertebral angle tenderness. Urinalysis shows a pH of 5.0 and 20 to 30 erythrocytes/hpf. An x-ray of the abdomen shows no abnormalities. CT scan of the abdomen without contrast shows a 5-mm stone in the distal right ureter. This stone is most likely composed of which of the following?",
    options: [
      { label: "A", text: "Calcium oxalate" },
      { label: "B", text: "Calcium phosphate" },
      { label: "C", text: "Cystine" },
      { label: "D", text: "Magnesium ammonium phosphate" },
      { label: "E", text: "Uric acid" }
    ],
    answer: "E"
  },
  {
    id: "q467",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "pathology"],
    stem: "A 19-year-old woman comes to the office because of a 4-month history of tremor of both hands and slurred speech. Her roommate has noticed that she has become irritable, and her grades have declined this semester. She has no history of serious illness and takes no medications. She does not drink alcohol or use illicit drugs. Vital signs are within normal limits. Examination shows a coarse tremor of the outstretched hands and dysarthria. The liver edge is palpated 3 cm below the right costal margin. Slit-lamp examination shows a golden-brown ring at the periphery of each cornea. Serum studies show an alanine aminotransferase activity of 96 U/L and an aspartate aminotransferase activity of 88 U/L. Which of the following is the most likely underlying cause of this patient's condition?",
    options: [
      { label: "A", text: "Decreased renal excretion of copper" },
      { label: "B", text: "Deficient hepatic synthesis of ceruloplasmin" },
      { label: "C", text: "Excessive intestinal absorption of copper" },
      { label: "D", text: "Impaired biliary excretion of copper" },
      { label: "E", text: "Increased dietary intake of copper" }
    ],
    answer: "D"
  },
  {
    id: "q468",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 2-year-old boy is brought to the emergency department by his parents 2 hours after he passed a large maroon stool. He passed a second, similar stool in the waiting room. He has not had vomiting, fever, or abdominal pain, and he has been eating normally. He was born at term and has no history of serious illness. He receives no medications. He appears pale but is playful. Pulse is 136/min, and blood pressure is 88/52 mm Hg. The abdomen is soft and nontender with no masses. Rectal examination shows maroon stool and no fissures. Hemoglobin concentration is 8.9 g/dL. A technetium-99m pertechnetate scan shows a focus of increased uptake in the right lower quadrant of the abdomen. Which of the following is the most likely underlying cause of this patient's bleeding?",
    options: [
      { label: "A", text: "Failure of vitelline duct obliteration" },
      { label: "B", text: "Incomplete recanalization of the duodenum" },
      { label: "C", text: "Incomplete rotation of the midgut" },
      { label: "D", text: "Persistence of the allantois" },
      { label: "E", text: "Vascular occlusion of the fetal midgut" }
    ],
    answer: "A"
  },
  {
    id: "q469",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 26-year-old man comes to the office because of a 1-week history of fatigue, nausea, and dark urine. Four weeks ago, he returned from a 2-week trip to rural Peru, where he ate food from street vendors on several occasions. He has no history of serious illness and takes no medications. He does not drink alcohol or use illicit drugs. Temperature is 37.9°C (100.2°F), pulse is 84/min, respirations are 14/min, and blood pressure is 118/74 mm Hg. Examination shows scleral icterus and a tender liver edge palpated 2 cm below the right costal margin. Results of laboratory studies are shown:\n\nSerum alanine aminotransferase: 2140 U/L\nSerum aspartate aminotransferase: 1680 U/L\nSerum total bilirubin: 6.2 mg/dL\nIgM anti-hepatitis A virus: positive\nHepatitis B surface antigen: negative\nAnti-hepatitis C virus: negative\n\nWhich of the following best describes the virus that is causing this patient's illness?",
    options: [
      { label: "A", text: "Enveloped, partially double-stranded DNA" },
      { label: "B", text: "Enveloped, positive-sense RNA" },
      { label: "C", text: "Nonenveloped, positive-sense RNA" },
      { label: "D", text: "Nonenveloped, segmented double-stranded RNA" },
      { label: "E", text: "Nonenveloped, single-stranded DNA" }
    ],
    answer: "C"
  },
  {
    id: "q470",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old man comes to the office for a follow-up examination. He has a 6-year history of type 2 diabetes mellitus treated with metformin. Two months ago, a second oral medication was added because his hemoglobin A1c was 8.4%. Since then, he has had increased urinary frequency and, for the past week, itching and redness of the glans penis. He has lost 2 kg (4.4 lb) during this period. Blood pressure is 126/78 mm Hg; it was 138/84 mm Hg 2 months ago. Examination shows erythema of the glans with white, curdlike material beneath the foreskin. Fasting serum glucose concentration is 104 mg/dL. Urinalysis shows 3+ glucose and no ketones or leukocyte esterase. Which of the following is the most likely mechanism of action of the added medication?",
    options: [
      { label: "A", text: "Activation of glucagon-like peptide-1 receptors" },
      { label: "B", text: "Blockade of proximal tubular glucose reabsorption" },
      { label: "C", text: "Closure of ATP-sensitive potassium channels" },
      { label: "D", text: "Inhibition of dipeptidyl peptidase-4" },
      { label: "E", text: "Inhibition of intestinal α-glucosidase" }
    ],
    answer: "B"
  },
  {
    id: "q471",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "physiology"],
    stem: "A 27-year-old man comes to the office with his wife because they have been unable to conceive for 2 years. His wife's evaluation has shown no abnormalities. He has no history of serious illness and takes no medications. He says he needed extra help with reading in school. He is 193 cm (6 ft 4 in) tall and weighs 84 kg (185 lb); BMI is 23 kg/m². Examination shows long extremities, sparse facial and axillary hair, and bilateral gynecomastia. The testes are small and firm. Semen analysis shows no sperm. Compared with a healthy man of the same age, this patient is most likely to have which of the following sets of serum findings?",
    optionHeaders: ["Serum Testosterone", "Serum Luteinizing Hormone", "Serum Follicle-Stimulating Hormone"],
    options: [
      { label: "A", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "D", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "E", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "F", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q472",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 58-year-old woman comes to the office because of a 2-week history of intermittent vaginal bleeding. Menopause occurred at the age of 51 years. Three years ago, she underwent lumpectomy and radiation therapy for estrogen receptor-positive invasive ductal carcinoma of the left breast; she has taken tamoxifen daily since then. She takes no other medications and has never used hormone replacement therapy. BMI is 24 kg/m². Pelvic examination shows a small amount of dark blood in the vaginal vault; the cervix appears normal, and the uterus is not enlarged. Transvaginal ultrasonography shows an endometrial thickness of 14 mm. Which of the following actions of this patient's medication best explains these findings?",
    options: [
      { label: "A", text: "Antagonism of uterine estrogen receptors" },
      { label: "B", text: "Inhibition of peripheral aromatase" },
      { label: "C", text: "Partial agonism at uterine estrogen receptors" },
      { label: "D", text: "Stimulation of endometrial progesterone receptors" },
      { label: "E", text: "Suppression of pituitary gonadotropin secretion" }
    ],
    answer: "C"
  },
  {
    id: "q473",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 42-year-old woman has numbness around her mouth and painful cramping of both hands 1 day after undergoing total thyroidectomy for a multinodular goiter. The operation was uncomplicated. She has no other history of serious illness; her only medication is acetaminophen for incisional pain. Pulse is 88/min, and blood pressure is 124/76 mm Hg. The neck incision is clean and dry with no swelling. Tapping the skin just anterior to the right ear produces twitching of the muscles at the corner of the mouth. When a blood pressure cuff on the right arm is inflated above systolic pressure for 3 minutes, the wrist and metacarpophalangeal joints flex involuntarily. Serum calcium concentration is 7.0 mg/dL. Which of the following changes is most likely to be found in this patient?",
    options: [
      { label: "A", text: "Decreased renal phosphate reabsorption" },
      { label: "B", text: "Increased distal tubular calcium reabsorption" },
      { label: "C", text: "Increased intestinal calcium absorption" },
      { label: "D", text: "Increased osteoclastic bone resorption" },
      { label: "E", text: "Reduced renal 1α-hydroxylase activity" }
    ],
    answer: "E"
  },
  {
    id: "q474",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 3-year-old boy is brought to the office by his mother because of a 3-week history of painless swelling of the right side of his scrotum, which she noticed while bathing him. He has no history of serious illness and receives no medications. Examination shows a 3-cm, firm, nontender mass in the right testis that does not transilluminate; the left testis is normal. There is no inguinal lymphadenopathy. Serum α-fetoprotein concentration is 2400 ng/mL (N<10), and serum β-human chorionic gonadotropin concentration is within the reference range. Right radical inguinal orchiectomy is performed. Microscopic examination of the mass shows a loose network of tumor cells with structures in which a central blood vessel is ringed by tumor cells within a small cystic space, resembling primitive glomeruli. This patient's tumor is most likely which of the following?",
    options: [
      { label: "A", text: "Choriocarcinoma" },
      { label: "B", text: "Embryonal carcinoma" },
      { label: "C", text: "Seminoma" },
      { label: "D", text: "Teratoma" },
      { label: "E", text: "Yolk sac tumor" }
    ],
    answer: "E"
  },
  {
    id: "q475",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 31-year-old woman comes to the office because of a 3-month history of fatigue and feeling cold when others are comfortable. Three months ago, she delivered a healthy boy at term; the delivery was complicated by uterine atony with an estimated blood loss of 2500 mL, and she received four units of packed red blood cells. She has been unable to produce breast milk since the delivery and has had no menstrual periods. She takes no medications. Pulse is 58/min and blood pressure is 96/60 mm Hg. Physical examination shows dry skin; no milk can be expressed from either breast. Serum studies show a thyroid-stimulating hormone concentration of 0.3 μU/mL and a free thyroxine concentration of 0.5 ng/dL. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Autoimmune destruction of the thyroid gland" },
      { label: "B", text: "Ischemic necrosis of the pituitary gland" },
      { label: "C", text: "Premature depletion of ovarian follicles" },
      { label: "D", text: "Prolactin-secreting pituitary adenoma" }
    ],
    answer: "B"
  },
  {
    id: "q476",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "genetics"],
    stem: "A 5-day-old girl is brought to the emergency department by her parents because of a 2-day history of poor feeding and increasing sleepiness. She was born at term after an uncomplicated pregnancy and fed well for the first 3 days of life. Her parents say that her wet diapers have a sweet odor like burnt sugar. She is lethargic and has a weak suck. Physical examination shows alternating episodes of decreased and increased muscle tone in the extremities. Plasma studies show markedly increased concentrations of leucine, isoleucine, and valine. Urinalysis shows ketones. In addition to dietary restriction of these amino acids, supplementation with which of the following vitamins is most likely to increase the residual activity of the deficient enzyme in this patient?",
    options: [
      { label: "A", text: "Biotin" },
      { label: "B", text: "Cobalamin" },
      { label: "C", text: "Folic acid" },
      { label: "D", text: "Pyridoxine" },
      { label: "E", text: "Thiamine" }
    ],
    answer: "E"
  },
  {
    id: "q477",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition"],
    stem: "A 14-month-old boy is brought to the emergency department by his parents 30 minutes after a generalized tonic-clonic seizure that lasted 2 minutes. He has had vomiting for the past day because of a viral illness and has taken very little food or fluid. He was born at home in a rural area of another country and did not undergo newborn screening. He has been healthy until now, and his development has been appropriate for age. He is lethargic. Temperature is 37.6°C (99.7°F), pulse is 136/min, respirations are 28/min, and blood pressure is 88/52 mm Hg. Abdominal examination shows a liver edge 3 cm below the right costal margin. Serum glucose concentration is 34 mg/dL. Urinalysis shows no ketones. Plasma studies show an increased concentration of octanoylcarnitine. A primary defect in which of the following processes is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Gluconeogenesis" },
      { label: "B", text: "Glycogenolysis" },
      { label: "C", text: "β-Oxidation of fatty acids" },
      { label: "D", text: "Oxidative phosphorylation" },
      { label: "E", text: "Transport of fatty acids into mitochondria" }
    ],
    answer: "C"
  },
  {
    id: "q478",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "An investigator studies a strain of Staphylococcus aureus isolated from the surgical wound of a hospitalized patient. The isolate grows on agar that contains oxacillin, whereas a reference strain of the same species does not. Addition of a β-lactamase inhibitor to the medium does not prevent growth of the isolate. Genetic analysis of the isolate shows a gene, carried on a mobile chromosomal element, that is absent from the reference strain. Which of the following is the most likely mechanism of this isolate's resistance to oxacillin?",
    options: [
      { label: "A", text: "Altered penicillin-binding protein" },
      { label: "B", text: "Enzymatic cleavage of the β-lactam ring" },
      { label: "C", text: "Increased efflux of the drug" },
      { label: "D", text: "Methylation of ribosomal RNA" },
      { label: "E", text: "Modified peptidoglycan precursor terminus" }
    ],
    answer: "A"
  },
  {
    id: "q479",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 19-year-old woman is brought to the emergency department by her roommate 4 hours after she said that she had intentionally swallowed a large amount of an unknown substance. She has had ringing in her ears, nausea, and three episodes of vomiting. She has major depressive disorder. She is anxious and diaphoretic, and her breathing is rapid and deep. Temperature is 38.3°C (100.9°F), pulse is 116/min, respirations are 30/min, and blood pressure is 118/70 mm Hg. The pupils are 4 mm and reactive to light. The lungs are clear to auscultation. Laboratory studies, including arterial blood gas analysis on room air, show:\n\nSerum sodium: 140 mEq/L\nSerum potassium: 3.4 mEq/L\nSerum chloride: 104 mEq/L\nSerum bicarbonate: 14 mEq/L\nSerum glucose: 88 mg/dL\nArterial pH: 7.42\nArterial Pco₂: 22 mm Hg\nArterial Po₂: 110 mm Hg\n\nWhich of the following substances did this patient most likely ingest?",
    options: [
      { label: "A", text: "Acetaminophen" },
      { label: "B", text: "Alprazolam" },
      { label: "C", text: "Amitriptyline" },
      { label: "D", text: "Aspirin" },
      { label: "E", text: "Methanol" }
    ],
    answer: "D"
  },
  {
    id: "q480",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A study is conducted to describe the length of hospital stay among 400 patients admitted to a community hospital because of pneumonia. Length of stay ranged from 1 day to 28 days. A graph of the number of patients according to length of stay is shown. The lines labeled X, Y, and Z mark the mean, the median, and the mode of the distribution, in some order. Which of the following correctly identifies lines X, Y, and Z, respectively?",
    options: [
      { label: "A", text: "Mean, median, mode" },
      { label: "B", text: "Mean, mode, median" },
      { label: "C", text: "Median, mean, mode" },
      { label: "D", text: "Median, mode, mean" },
      { label: "E", text: "Mode, mean, median" },
      { label: "F", text: "Mode, median, mean" }
    ],
    answer: "F",
    media: { src: "img/q480-frequency-curve.svg", alt: "A smooth curve of number of patients against length of stay in days. The curve rises steeply to a single peak near the left side and falls gradually in a long tail toward the right. Three vertical dashed lines are labeled X, Y, and Z from left to right; X passes through the peak." }
  },
  {
    id: "q481",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A study is conducted to evaluate a new rapid antigen test for streptococcal pharyngitis, using throat culture as the reference standard. A total of 500 patients with sore throat undergo both tests. Of the 200 patients with a positive throat culture, 180 have a positive rapid test result. Of the 300 patients with a negative throat culture, 60 have a positive rapid test result. Which of the following is the positive likelihood ratio of the new test?",
    options: [
      { label: "A", text: "0.13" },
      { label: "B", text: "0.22" },
      { label: "C", text: "1.13" },
      { label: "D", text: "4.50" },
      { label: "E", text: "8.00" }
    ],
    answer: "D"
  },
  {
    id: "q482",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 58-year-old man who was admitted to the hospital yesterday because of chest pain tells the physician that he is going home. An ECG and serial serum troponin concentrations have shown no abnormalities, and a cardiac stress test is scheduled for this afternoon. He is alert and fully oriented, and he accurately describes the reason for his admission and the purpose of the planned test. He says, \"I feel fine now, and I have to get back to work. I am leaving right now.\" Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"Before you go, I need you to sign a form stating that you are leaving against medical advice.\"" },
      { label: "B", text: "\"Half of your evaluation is not done, and you could die of a heart attack if you walk out now.\"" },
      { label: "C", text: "\"I can see that getting back to work matters to you. What worries you about staying?\"" },
      { label: "D", text: "\"There is no need to worry; your first tests were normal, so going home is probably fine.\"" },
      { label: "E", text: "\"You have the right to leave whenever you wish, so I will ask the nurse to prepare your discharge.\"" }
    ],
    answer: "C"
  },
  {
    id: "q483",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 70-year-old woman comes to the office for a follow-up examination 3 months after she was hospitalized for pneumonia complicated by respiratory failure. She has been a patient of the physician for 15 years. She has recovered fully and has resumed her daily walks. At the end of the visit, she hands the physician a box that contains a gold wristwatch; the price tag, which is still attached, reads $3000. She says, \"You saved my life, and I want you to have this. Please take it.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Accepting something this expensive would be improper, and you should not have bought it.\"" },
      { label: "B", text: "\"Hospital policy does not allow this, so you will need to take the watch back to the store yourself.\"" },
      { label: "C", text: "\"Thank you; this is very generous, and I will think of you whenever I wear it.\"" },
      { label: "D", text: "\"This is far too much. A simple card would have been more appropriate.\"" },
      { label: "E", text: "\"Your kindness means a lot to me. I cannot accept the watch, but seeing you well is thanks enough.\"" }
    ],
    answer: "E"
  },
  {
    id: "q484",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 45-year-old man comes to the office for a routine health maintenance examination. He lost his job 2 months ago and has been sleeping poorly since then. When the physician asks how he has been, he looks at the floor and says, \"I have been feeling pretty down lately. Honestly, I think my family would be better off without me.\" He has no history of psychiatric illness and takes no medications. Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"After hearing that, I am concerned about you. Have you had thoughts of ending your life?\"" },
      { label: "B", text: "\"Everyone feels down from time to time, and I am sure this will pass once you are working again.\"" },
      { label: "C", text: "\"I am going to prescribe an antidepressant, which should help your mood within a few weeks.\"" },
      { label: "D", text: "\"Let's finish your examination first, and then we can come back to how you are feeling.\"" },
      { label: "E", text: "\"Your family loves you, and they would be devastated if anything happened to you.\"" }
    ],
    answer: "A"
  },
  {
    id: "q485",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 15-month-old boy is brought to the office by his mother for a well-child examination. She says that he has looked pale for the past 2 months. Since the age of 9 months, he has drunk approximately 1.4 L (48 oz) of whole cow's milk daily, and he eats little solid food. He was born at term after an uncomplicated pregnancy. He takes no medications. He lives with his parents in a house built in 2010. He is at the 60th percentile for length and 75th percentile for weight. Vital signs are within normal limits. Physical examination shows pale conjunctivae and palmar creases. There is no hepatosplenomegaly. Laboratory studies show:\n\nHemoglobin: 8.4 g/dL\nMean corpuscular volume: 62 μm³\nRed cell distribution width: 19% (N=11.5–14.5)\nSerum ferritin: 5 ng/mL\nBlood lead: 2 μg/dL\n\nWhich of the following is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Chronic inflammation" },
      { label: "B", text: "Inadequate dietary folate" },
      { label: "C", text: "Inadequate dietary iron" },
      { label: "D", text: "Lead exposure" },
      { label: "E", text: "Reduced β-globin chain synthesis" }
    ],
    answer: "C"
  },
  {
    id: "q486",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry", "genetics"],
    stem: "A 26-year-old woman comes to the emergency department because of a 2-day history of pain and swelling of her left calf. She has no history of serious illness. Her only medication is an estrogen-containing oral contraceptive that she began taking 6 weeks ago. Her mother had a pulmonary embolism at the age of 40 years. Temperature is 37.0°C (98.6°F), pulse is 88/min, respirations are 16/min, and blood pressure is 118/76 mm Hg. The left calf is swollen, warm, and tender. Compression ultrasonography shows a thrombus in the left popliteal vein. Subsequent genetic testing shows heterozygosity for a point mutation that replaces arginine with glutamine at position 506 of a plasma protein. This mutation most likely increases her risk for thrombosis by which of the following mechanisms?",
    options: [
      { label: "A", text: "Decreased antithrombin activity" },
      { label: "B", text: "Decreased protein S activity" },
      { label: "C", text: "Impaired activation of protein C" },
      { label: "D", text: "Increased prothrombin synthesis" },
      { label: "E", text: "Resistance of factor Va to inactivation" }
    ],
    answer: "E"
  },
  {
    id: "q487",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 61-year-old man comes to the office because of a 4-month history of headaches and itching of his skin after he takes a hot shower. He has no history of serious illness and takes no medications. He has never smoked cigarettes. Pulse is 78/min, and blood pressure is 152/90 mm Hg. Oxygen saturation is 97% on room air. Physical examination shows a ruddy complexion. The spleen is palpable 4 cm below the left costal margin. Laboratory studies show:\n\nHemoglobin: 19.8 g/dL\nHematocrit: 60%\nLeukocyte count: 13,500/mm³\nPlatelet count: 610,000/mm³\nSerum erythropoietin: 1.5 mU/mL (N=4–26)\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Androgen use" },
      { label: "B", text: "Carbon monoxide exposure" },
      { label: "C", text: "Chronic hypoxemia" },
      { label: "D", text: "Clonal stem cell proliferation" },
      { label: "E", text: "Erythropoietin-secreting renal tumor" },
      { label: "F", text: "Plasma volume contraction" }
    ],
    answer: "D"
  },
  {
    id: "q488",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 58-year-old man comes to the office because of a 1-year history of painless lumps in his neck and groin. The lumps have enlarged and shrunk at times but have never disappeared. He has no history of serious illness and takes no medications. Physical examination shows nontender, rubbery lymph nodes up to 3 cm in diameter in the cervical and inguinal regions bilaterally. There is no hepatosplenomegaly. A biopsy specimen of an inguinal lymph node shows effacement of the normal architecture by closely packed follicles of uniform size composed mainly of small lymphocytes with angulated, cleaved nuclei. Cytogenetic analysis shows a translocation involving the immunoglobulin heavy-chain locus. The tumor cells most likely overexpress a protein that has which of the following functions?",
    options: [
      { label: "A", text: "Activation of gene transcription" },
      { label: "B", text: "Cytoplasmic tyrosine kinase activity" },
      { label: "C", text: "Degradation of p53" },
      { label: "D", text: "Inhibition of apoptosis" },
      { label: "E", text: "Promotion of G1-to-S phase transition" }
    ],
    answer: "D"
  },
  {
    id: "q489",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "physiology"],
    stem: "A 29-year-old woman, gravida 2, para 1, at 28 weeks' gestation comes to the office for a routine prenatal visit. Her pregnancy has been uncomplicated. Her first child, who was born 3 years ago, is Rh-positive. She has no history of serious illness. Her only medication is a prenatal vitamin. Her blood group is O, Rh-negative, and her husband's blood group is O, Rh-positive. Vital signs are within normal limits. Fundal height is 28 cm. An indirect antiglobulin test shows no antibodies against erythrocyte antigens in her serum. The physician administers anti-D immune globulin intramuscularly. This treatment most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of placental IgG transfer" },
      { label: "B", text: "Clearance of fetal erythrocytes" },
      { label: "C", text: "Induction of T-lymphocyte tolerance" },
      { label: "D", text: "Neutralization of maternal antibodies" },
      { label: "E", text: "Suppression of fetal erythropoiesis" }
    ],
    answer: "B"
  },
  {
    id: "q490",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology"],
    stem: "A 52-year-old man comes to the office for a follow-up examination 6 months after kidney transplantation. He has had a fine tremor of both hands for 3 weeks. Current medications are tacrolimus, mycophenolate mofetil, and prednisone. Temperature is 37.0°C (98.6°F), pulse is 76/min, respirations are 14/min, and blood pressure is 148/92 mm Hg. Physical examination shows a fine tremor of the outstretched hands. The transplanted kidney is not tender. His serum creatinine concentration has increased from 1.2 mg/dL to 1.9 mg/dL over the past 2 months. A biopsy specimen of the transplanted kidney shows striped interstitial fibrosis and arteriolar hyalinosis with no inflammatory infiltrate. The drug most likely responsible for these findings suppresses the immune response by which of the following mechanisms?",
    options: [
      { label: "A", text: "Antagonism of the interleukin-2 receptor" },
      { label: "B", text: "Blockade of CD28 costimulation" },
      { label: "C", text: "Inhibition of calcineurin" },
      { label: "D", text: "Inhibition of inosine monophosphate dehydrogenase" },
      { label: "E", text: "Inhibition of mTOR" }
    ],
    answer: "C"
  },
  {
    id: "q491",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 34-year-old woman comes to the office because of a 3-month history of difficulty sleeping. Her symptoms began shortly after she was held at gunpoint during a robbery at the bank where she works. Since then, she has had nightmares about the robbery several times weekly and has not returned to work. She avoids the street where the bank is located. She is easily startled by sudden noises and says, \"I feel cut off from everyone, even my husband. I keep thinking it was my fault for opening the door.\" She has no history of psychiatric illness and takes no medications. She drinks one glass of wine weekly. Physical examination shows no abnormalities. On mental status examination, she appears tense and has a constricted affect. Which of the following is the most likely explanation for these symptoms?",
    options: [
      { label: "A", text: "Acute stress disorder" },
      { label: "B", text: "Adjustment disorder with anxiety" },
      { label: "C", text: "Major depressive disorder" },
      { label: "D", text: "Posttraumatic stress disorder" },
      { label: "E", text: "Specific phobia" }
    ],
    answer: "D"
  },
  {
    id: "q492",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 41-year-old man comes to the office because of a 2-month history of increased thirst and frequent urination. He urinates approximately every 2 hours during the day and awakens four times nightly to urinate. He has bipolar I disorder that has been well controlled with lithium carbonate for 8 years. He takes no other medications. Physical examination shows no abnormalities. Serum lithium concentration is within the therapeutic range, and fasting serum glucose concentration is 94 mg/dL. Compared with a healthy person, this patient is most likely to have which of the following sets of findings?",
    optionHeaders: ["Serum Sodium", "Urine Osmolality", "Plasma Antidiuretic Hormone"],
    options: [
      { label: "A", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "D", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] },
      { label: "E", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "F", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] }
    ],
    answer: "A"
  },
  {
    id: "q493",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 38-year-old man comes to the office because of drooping of the right side of his face that he noticed when he awoke this morning. Yesterday, he had a mild ache behind his right ear. He has no history of serious illness and takes no medications. Temperature is 37.0°C (98.6°F), pulse is 72/min, respirations are 14/min, and blood pressure is 124/80 mm Hg. He cannot wrinkle the right side of his forehead or close his right eye completely. When he smiles, the right corner of his mouth does not rise. There are no vesicles in or around the right ear. Which of the following additional findings is most likely in this patient?",
    options: [
      { label: "A", text: "Deviation of the tongue to the right" },
      { label: "B", text: "Hyperacusis in the right ear" },
      { label: "C", text: "Inability to abduct the right eye" },
      { label: "D", text: "Loss of sensation over the right cheek" },
      { label: "E", text: "Ptosis and miosis on the right" }
    ],
    answer: "B"
  },
  {
    id: "q494",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 63-year-old woman is brought to the office by her husband because of a 4-month history of rapidly worsening memory and unsteadiness when walking. She now needs help dressing and no longer recognizes her grandchildren. She has no history of serious illness and takes no medications. She is oriented to person only. A sudden loud noise causes brief jerking movements of her arms and legs. She walks with a wide-based, unsteady gait. An electroencephalogram shows periodic sharp-wave complexes. She dies 2 months later. At autopsy, the cerebral cortex shows numerous small vacuoles in the neuropil, loss of neurons, and gliosis with no inflammatory infiltrate. Which of the following is the most likely mechanism of this patient's disease?",
    options: [
      { label: "A", text: "Aggregation of hyperphosphorylated tau" },
      { label: "B", text: "Demyelination caused by a polyomavirus" },
      { label: "C", text: "Expansion of trinucleotide repeats" },
      { label: "D", text: "Persistent measles virus infection" },
      { label: "E", text: "Self-propagating protein misfolding" }
    ],
    answer: "E"
  },
  {
    id: "q495",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "behavioral-sciences"],
    stem: "An 8-year-old boy is brought to the office by his parents because of a 14-month history of restlessness and poor attention at school and at home. His teacher reports that he rarely finishes assignments, often loses his materials, leaves his seat during lessons, and interrupts other children. His parents say that he cannot wait his turn during games and forgets instructions with more than one step. He has no history of serious illness and takes no medications. Vision and hearing screening shows no abnormalities. Pulse is 88/min, and blood pressure is 102/64 mm Hg. Physical examination shows no abnormalities. The physician prescribes methylphenidate. This drug is most likely to improve his symptoms by which of the following mechanisms?",
    options: [
      { label: "A", text: "Agonism at α2-adrenergic receptors" },
      { label: "B", text: "Blockade of dopamine D2 receptors" },
      { label: "C", text: "Inhibition of dopamine and norepinephrine reuptake" },
      { label: "D", text: "Inhibition of monoamine oxidase" },
      { label: "E", text: "Inhibition of serotonin and norepinephrine reuptake" }
    ],
    answer: "C"
  },
  {
    id: "q496",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "In a study of skeletal muscle mechanics, single fibers are dissected from a frog muscle. Each fiber is held at a fixed length, its sarcomere length is measured by laser diffraction, and tension is recorded at rest and during tetanic stimulation; active tension is the tetanic tension minus the resting tension. The results are shown in the graph. In additional fibers fixed for electron microscopy at the length of one of the labeled points, thin filaments from the two halves of each sarcomere overlap one another at the center of the sarcomere, but a gap remains between the ends of the thick filaments and the Z discs. Which of the following labeled points corresponds to this sarcomere length?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "B",
    media: { src: "img/q496-length-tension.svg", alt: "A graph of tension, as a percentage of maximum, against sarcomere length from 1.0 to 4.0 μm, with a solid line labeled Active and a dashed line labeled Passive. Five points labeled A through E lie along the solid line." }
  },
  {
    id: "q497",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 46-year-old woman comes to the office because of a 2-year history of fingers that turn white and then blue in the cold. During the past year, the skin of her fingers and face has become tight, and she has had frequent heartburn. She has no history of serious illness. Her only medication is omeprazole. Blood pressure is 122/76 mm Hg. Physical examination shows thickened, shiny skin over the fingers that stops at the knuckles, a small oral aperture, and telangiectasias on the face and palms. The skin of the arms and trunk is normal. A firm, white nodule is present at the tip of the right index finger. The lungs are clear to auscultation. Serum studies are most likely to show antibodies against which of the following?",
    options: [
      { label: "A", text: "Centromere" },
      { label: "B", text: "Double-stranded DNA" },
      { label: "C", text: "Histones" },
      { label: "D", text: "Jo-1" },
      { label: "E", text: "Ro" },
      { label: "F", text: "Topoisomerase I" }
    ],
    answer: "A"
  },
  {
    id: "q498",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics"],
    stem: "A 13-year-old boy is brought to the office by his mother because of a 2-month history of pain and swelling of his left thigh. During this period, he has had intermittent fevers and a 4-kg (9-lb) weight loss. Temperature is 38.1°C (100.6°F), pulse is 96/min, respirations are 16/min, and blood pressure is 112/70 mm Hg. Physical examination shows a tender, warm, firm swelling over the middle of the left thigh. An x-ray of the left femur shows a poorly marginated destructive lesion in the diaphysis with multiple layers of periosteal new bone. A biopsy specimen shows sheets of uniform small round cells with scant cytoplasm that stain for CD99. Cytogenetic analysis of the tumor is most likely to show which of the following?",
    options: [
      { label: "A", text: "t(2;13)" },
      { label: "B", text: "t(8;14)" },
      { label: "C", text: "t(11;22)" },
      { label: "D", text: "t(14;18)" },
      { label: "E", text: "t(15;17)" }
    ],
    answer: "C"
  },
  {
    id: "q499",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 32-year-old woman comes to the office because of a 4-day history of an itchy rash on both earlobes. The rash began 2 days after she started wearing a new pair of inexpensive metal earrings. She has had a similar rash on her lower abdomen, where the metal button of her jeans touches the skin. She has no history of serious illness and takes no medications. Physical examination shows red, swollen plaques with tiny vesicles and crusts on both earlobes. A sharply demarcated, coin-sized, scaling red plaque is present just below the umbilicus. Which of the following cell types most directly mediates this reaction?",
    options: [
      { label: "A", text: "CD4⁺ T lymphocytes" },
      { label: "B", text: "Eosinophils" },
      { label: "C", text: "IgE-coated mast cells" },
      { label: "D", text: "Neutrophils" },
      { label: "E", text: "Plasma cells" }
    ],
    answer: "A"
  },
  {
    id: "q500",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 28-year-old woman comes to the office because her blood pressure was 162/100 mm Hg when it was measured at a pharmacy 2 weeks ago. She has had occasional headaches but no palpitations or sweating. She has no history of serious illness and takes no medications. There is no family history of hypertension. Temperature is 37.0°C (98.6°F), pulse is 76/min, respirations are 14/min, and blood pressure is 168/104 mm Hg in both arms. Physical examination shows a systolic-diastolic bruit in the right upper quadrant of the abdomen. CT angiography shows alternating areas of narrowing and dilation in the middle and distal portions of the right renal artery. Which of the following mechanisms most likely accounts for this patient's hypertension?",
    options: [
      { label: "A", text: "Aldosterone secretion by an adrenal adenoma" },
      { label: "B", text: "Catecholamine secretion by chromaffin cells" },
      { label: "C", text: "Corticotropin secretion by a pituitary adenoma" },
      { label: "D", text: "Endothelin secretion by vascular endothelium" },
      { label: "E", text: "Renin secretion by juxtaglomerular cells" }
    ],
    answer: "E"
  },
  {
    id: "q501",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "biochemistry", "physiology"],
    stem: "A 47-year-old man comes to the office for a follow-up examination. Familial hypercholesterolemia was diagnosed when he was 22 years of age, after his father died of a myocardial infarction at the age of 46 years. Two years ago, a stent was placed in his left anterior descending coronary artery. Current medications are aspirin, the maximum dose of atorvastatin, and ezetimibe. He follows a low-fat diet. Physical examination shows nodular thickening of both Achilles tendons. His fasting serum LDL-cholesterol concentration is 164 mg/dL. A monoclonal antibody given by subcutaneous injection every 2 weeks is added to his regimen. Six weeks later, his serum LDL-cholesterol concentration is 66 mg/dL. Which of the following is the most likely mechanism of action of the added drug?",
    options: [
      { label: "A", text: "Activation of lipoprotein lipase" },
      { label: "B", text: "Decreased degradation of LDL receptors" },
      { label: "C", text: "Inhibition of hepatic VLDL assembly" },
      { label: "D", text: "Inhibition of HMG-CoA reductase" },
      { label: "E", text: "Sequestration of bile acids in the intestine" }
    ],
    answer: "B"
  },
  {
    id: "q502",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 22-year-old man is brought to the emergency department because of a 3-day history of shortness of breath and dull chest pain. Two weeks ago, he had fever, muscle aches, and watery diarrhea for 4 days. He has no history of serious illness and takes no medications. He has never traveled outside the United States. Temperature is 37.8°C (100.0°F), pulse is 118/min, respirations are 24/min, and blood pressure is 102/68 mm Hg. Examination shows jugular venous distention and crackles at both lung bases. An S3 is heard; there are no murmurs. Serum troponin I concentration is increased. Echocardiography shows a dilated left ventricle with global hypokinesis. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Borrelia burgdorferi" },
      { label: "B", text: "Coxsackievirus B" },
      { label: "C", text: "Norovirus" },
      { label: "D", text: "Streptococcus pyogenes" },
      { label: "E", text: "Trypanosoma cruzi" }
    ],
    answer: "B"
  },
  {
    id: "q503",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "In an experiment in an anesthetized rat, inulin and para-aminohippuric acid are infused intravenously at constant rates to keep their plasma concentrations stable. Samples of tubular fluid are then collected by micropuncture at successive sites along the proximal convoluted tubule, and the concentrations of inulin, para-aminohippuric acid, sodium, chloride, and glucose are measured in each sample and in arterial plasma. The plasma glucose concentration is within the reference range. The ratio of each tubular fluid concentration to the plasma concentration is plotted against the distance along the proximal tubule. The graph is shown. Which of the following labeled curves most likely shows the values for inulin?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "B",
    media: { src: "img/q503-tubular-fluid.svg", alt: "A graph of the tubular fluid/plasma concentration ratio, from 0 to 4.0, against proximal tubule length from 0% to 100%. Five lines, labeled A through E at their right ends, all begin at a ratio of 1.0." }
  },
  {
    id: "q504",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 44-year-old man comes to the office because of a 2-month history of foamy urine. He has no history of serious illness and takes no medications. His BMI is 44 kg/m². Blood pressure is 142/88 mm Hg. Physical examination shows trace edema of both ankles. Laboratory studies show:\n\nSerum albumin: 3.6 g/dL\nSerum creatinine: 1.3 mg/dL\nSerum cholesterol: 214 mg/dL\nHemoglobin A1c: 5.4%\nUrine blood: negative\nUrine protein: 3.9 g/24 h\n\nSerum studies for HIV, hepatitis B surface antigen, hepatitis C antibody, and antinuclear antibodies are negative. A kidney biopsy specimen shows sclerosis of part of the capillary tuft in a minority of glomeruli; the other glomeruli are enlarged but otherwise normal. Electron microscopy shows segmental effacement of podocyte foot processes and no electron-dense deposits. Which of the following is the most likely cause of this patient's proteinuria?",
    options: [
      { label: "A", text: "Adaptive glomerular hyperfiltration" },
      { label: "B", text: "Amyloid deposition" },
      { label: "C", text: "Antibodies against phospholipase A2 receptor" },
      { label: "D", text: "Mesangial IgA deposition" },
      { label: "E", text: "Nonenzymatic glycation of basement membranes" }
    ],
    answer: "A"
  },
  {
    id: "q505",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "microbiology"],
    stem: "A 63-year-old man comes to the office because of a 2-year history of progressive shortness of breath with exertion and a dry cough. He has hypertension treated with lisinopril. For 30 years, he cut and polished sandstone blocks at a quarry and did not wear respiratory protection. He has never smoked cigarettes. Temperature is 37.0°C (98.6°F), pulse is 84/min, respirations are 20/min, and blood pressure is 134/82 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 93%. Fine crackles are heard over the upper lung fields. A chest x-ray shows numerous small nodules in both upper lobes and enlarged hilar lymph nodes with thin rims of calcification at their periphery. This patient is at increased risk for which of the following conditions?",
    options: [
      { label: "A", text: "Active tuberculosis" },
      { label: "B", text: "Hypersensitivity pneumonitis" },
      { label: "C", text: "Malignant mesothelioma" },
      { label: "D", text: "Pneumocystis pneumonia" },
      { label: "E", text: "Pulmonary embolism" }
    ],
    answer: "A"
  },
  {
    id: "q506",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "physiology"],
    stem: "A 2-year-old boy is brought to the emergency department at night by his parents because of a 6-hour history of a harsh cough that sounds like barking. For the past 2 days, he has had a runny nose and mild fever. His voice has become hoarse. He has no history of serious illness, and his immunizations are up to date. He is not drooling. Temperature is 38.1°C (100.6°F), pulse is 132/min, and respirations are 36/min. Pulse oximetry on room air shows an oxygen saturation of 96%. Inspiratory stridor is heard when he cries, and there are mild suprasternal retractions. Which of the following is the most likely causal agent?",
    options: [
      { label: "A", text: "Adenovirus" },
      { label: "B", text: "Parainfluenza virus" },
      { label: "C", text: "Respiratory syncytial virus" },
      { label: "D", text: "Rhinovirus" }
    ],
    answer: "B"
  },
  {
    id: "q507",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 72-year-old man is admitted to the hospital because of a 2-week history of worsening shortness of breath and swelling of both legs. He has heart failure with a left ventricular ejection fraction of 25%. He has not taken his furosemide for 3 weeks. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 24/min, and blood pressure is 118/74 mm Hg. The jugular veins are distended. Breath sounds are decreased, and there is dullness to percussion at both lung bases. Serum albumin concentration is 4.1 g/dL. A chest x-ray shows bilateral pleural effusions. Thoracentesis yields fluid with pleural fluid to serum ratios of 0.3 for protein and 0.4 for lactate dehydrogenase. Which of the following is the most likely mechanism of this patient's effusions?",
    options: [
      { label: "A", text: "Decreased plasma oncotic pressure" },
      { label: "B", text: "Increased capillary permeability" },
      { label: "C", text: "Increased negative intrapleural pressure" },
      { label: "D", text: "Increased pleural fluid oncotic pressure" },
      { label: "E", text: "Increased pulmonary capillary pressure" }
    ],
    answer: "E"
  },
  {
    id: "q508",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 49-year-old woman comes to the office because of a 6-month history of burning upper abdominal pain and watery diarrhea. During the past 2 years, she has had three duodenal ulcers and one ulcer of the proximal jejunum despite treatment with omeprazole. Tests for Helicobacter pylori have been negative. She does not take nonsteroidal anti-inflammatory drugs. Omeprazole was discontinued 1 week ago in preparation for testing. Physical examination shows mild epigastric tenderness. Laboratory studies show:\n\nFasting serum gastrin: 420 pg/mL (N<100)\nSerum calcium: 9.4 mg/dL\nGastric fluid pH: 1.4\n\nWhich of the following is the most likely change in this patient's serum gastrin concentration after intravenous administration of secretin?",
    options: [
      { label: "A", text: "Decreases by more than half" },
      { label: "B", text: "Decreases slightly" },
      { label: "C", text: "Does not change" },
      { label: "D", text: "Increases" }
    ],
    answer: "D"
  },
  {
    id: "q509",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "microbiology"],
    stem: "A 58-year-old man comes to the office because of a 2-month history of dull pain in the right upper abdomen and a 6-kg (13-lb) weight loss. He has had chronic hepatitis B virus infection for 25 years, and cirrhosis was diagnosed 4 years ago. He takes entecavir. He does not drink alcohol. Vital signs are within normal limits. The liver edge is firm, nodular, and palpable 4 cm below the right costal margin. A CT scan of the abdomen with contrast shows a 6-cm mass in the right lobe of the liver that enhances brightly in the arterial phase and appears darker than the surrounding liver in the delayed phase. This patient's liver mass is most likely which of the following?",
    options: [
      { label: "A", text: "Cholangiocarcinoma" },
      { label: "B", text: "Focal nodular hyperplasia" },
      { label: "C", text: "Hemangioma" },
      { label: "D", text: "Hepatic adenoma" },
      { label: "E", text: "Hepatocellular carcinoma" },
      { label: "F", text: "Metastatic adenocarcinoma" }
    ],
    answer: "E"
  },
  {
    id: "q510",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition", "gross-anatomy-embryology"],
    stem: "A 41-year-old woman comes to the office for a follow-up examination 3 months after a sleeve gastrectomy, in which about 80% of her stomach was removed along the greater curvature. Before the operation, her BMI was 46 kg/m². She has since lost 22 kg (49 lb). She says that she rarely feels hungry, even before meals, and that she is satisfied after small portions. She has type 2 diabetes mellitus, and her dose of metformin has been reduced since the operation. She also takes a daily multivitamin. She is 165 cm (5 ft 5 in) tall and weighs 103 kg (227 lb); BMI is 38 kg/m². The abdominal incisions have healed. Decreased secretion of which of the following hormones most likely contributes to this patient's reduced appetite?",
    options: [
      { label: "A", text: "Cholecystokinin" },
      { label: "B", text: "Ghrelin" },
      { label: "C", text: "Glucagon-like peptide-1" },
      { label: "D", text: "Leptin" },
      { label: "E", text: "Peptide YY" }
    ],
    answer: "B"
  },
  {
    id: "q511",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A study is conducted in healthy adult volunteers. On one day, each volunteer drinks a solution containing 75 g of glucose. On another day, the same volunteer receives an intravenous infusion of glucose that is adjusted to reproduce the plasma glucose concentrations measured after the oral load. Plasma insulin concentrations are measured for 3 hours after each challenge. The results are shown. Which of the following hormones most likely accounts for the difference between the two insulin responses?",
    options: [
      { label: "A", text: "Cholecystokinin" },
      { label: "B", text: "Gastrin" },
      { label: "C", text: "Glucagon-like peptide-1" },
      { label: "D", text: "Secretin" },
      { label: "E", text: "Somatostatin" }
    ],
    answer: "C",
    media: { src: "img/q511-insulin-curves.svg", alt: "A line graph of plasma insulin concentration in μU/mL (vertical axis, 0 to 100) against time in minutes (horizontal axis, 0 to 180), with a solid curve labeled oral glucose and a dashed curve labeled intravenous glucose." }
  },
  {
    id: "q512",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 44-year-old woman is brought to the emergency department 30 minutes after her husband found her confused and sweating heavily on awakening. During the past 4 months, she has had episodes of sweating, tremor, and confusion before breakfast or when she misses meals; each resolves within minutes after she eats. She has gained 6 kg (13 lb) during this period. She takes no medications. Temperature is 36.8°C (98.2°F), pulse is 108/min, respirations are 18/min, and blood pressure is 136/84 mm Hg. She is diaphoretic and confused; her symptoms resolve after intravenous administration of dextrose. During a supervised fast in the hospital, she becomes confused again after 16 hours. Results of laboratory studies at that time are shown:\n\nPlasma glucose: 38 mg/dL\nSerum insulin: 34 μU/mL\nSerum C-peptide: 4.6 ng/mL\nPlasma sulfonylurea screen: negative\n\nWhich of the following is the most likely cause of this patient's hypoglycemia?",
    options: [
      { label: "A", text: "Adrenal insufficiency" },
      { label: "B", text: "Exogenous insulin injection" },
      { label: "C", text: "Hypopituitarism" },
      { label: "D", text: "Pancreatic β-cell tumor" },
      { label: "E", text: "Sulfonylurea ingestion" }
    ],
    answer: "D"
  },
  {
    id: "q513",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 58-year-old woman comes to the office because of a 3-week history of vaginal bleeding. Her last menstrual period was at the age of 51 years. She has hypertension treated with amlodipine and has never taken hormone therapy. Pulse is 78/min, and blood pressure is 142/88 mm Hg. Abdominal examination shows fullness in the right lower quadrant. Pelvic examination shows a firm, mobile, 10-cm right adnexal mass. An endometrial biopsy specimen shows endometrial hyperplasia without atypia. The mass is removed. Microscopic examination shows sheets of small, uniform cells with pale, grooved nuclei; in some areas, the cells surround small spaces that contain eosinophilic material. This patient's ovarian tumor is most likely which of the following?",
    options: [
      { label: "A", text: "Dysgerminoma" },
      { label: "B", text: "Granulosa cell tumor" },
      { label: "C", text: "Mature cystic teratoma" },
      { label: "D", text: "Serous cystadenocarcinoma" },
      { label: "E", text: "Sertoli-Leydig cell tumor" }
    ],
    answer: "B"
  },
  {
    id: "q514",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 30-year-old woman, gravida 2, para 1, at 26 weeks' gestation comes to the office for a routine prenatal visit. Her first pregnancy was uncomplicated. Before this pregnancy, her fasting plasma glucose concentration and hemoglobin A1c were normal. She takes a prenatal vitamin. Her mother has type 2 diabetes mellitus. She is 163 cm (5 ft 4 in) tall and weighs 84 kg (185 lb); BMI is 32 kg/m². Fundal height is 26 cm. Her plasma glucose concentration 1 hour after a 50-g oral glucose load is 168 mg/dL. A 3-hour oral glucose tolerance test 1 week later shows plasma glucose concentrations above the diagnostic thresholds at 1, 2, and 3 hours. Increased secretion of which of the following hormones most likely contributes to this patient's condition?",
    options: [
      { label: "A", text: "Human placental lactogen" },
      { label: "B", text: "Inhibin A" },
      { label: "C", text: "Oxytocin" },
      { label: "D", text: "Parathyroid hormone–related peptide" },
      { label: "E", text: "Relaxin" }
    ],
    answer: "A"
  },
  {
    id: "q515",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "gross-anatomy-embryology"],
    stem: "A 68-year-old man comes to the office because of a 1-year history of a weak urinary stream, difficulty starting urination, and waking up to urinate three times each night. He has no history of serious illness and takes no medications. Vital signs are within normal limits. Digital rectal examination shows a smooth, firm, symmetrically enlarged prostate with no nodules. Serum prostate-specific antigen concentration is 2.4 ng/mL. A drug is prescribed. Ten days later, his urinary stream is stronger and he wakes up less often at night. Since starting the drug, he has had light-headedness when he stands up quickly and has noticed that little or no semen comes out at orgasm. This drug most likely improved his urinary symptoms by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of gonadotropin-releasing hormone receptors" },
      { label: "B", text: "Activation of β3-adrenergic receptors" },
      { label: "C", text: "Blockade of muscarinic receptors" },
      { label: "D", text: "Blockade of α1-adrenergic receptors" },
      { label: "E", text: "Inhibition of 5α-reductase" },
      { label: "F", text: "Inhibition of phosphodiesterase type 5" }
    ],
    answer: "D"
  },
  {
    id: "q516",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A new analgesic is evaluated in adults with moderate to severe pain after surgery. In a dose-ranging study, separate groups of patients receive a single intravenous dose of the drug. Each patient is assessed for a predefined degree of pain relief and for respiratory depression, defined as a respiratory rate of less than 8/min. The percentage of patients in each group with each effect is plotted against the dose, and curves are fitted to the data. The graph is shown. Which of the following is the therapeutic index of this drug?",
    options: [
      { label: "A", text: "0.05" },
      { label: "B", text: "1.3" },
      { label: "C", text: "20" },
      { label: "D", text: "95" },
      { label: "E", text: "500" }
    ],
    answer: "C",
    media: { src: "img/q516-quantal-dose-response.svg", alt: "A graph of the percentage of patients responding against dose in milligrams on a logarithmic axis from 1 to 500, with a solid S-shaped curve labeled Pain relief, a dashed S-shaped curve labeled Respiratory depression, and a horizontal dashed line at 50%." }
  },
  {
    id: "q517",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics"],
    stem: "A 19-year-old man comes to the office because of a 6-year history of episodes of burning pain in his hands and feet. The episodes last hours to days and are brought on by fever, hot weather, or exercise. He sweats very little. He has no history of serious illness and takes no medications. His maternal uncle died of kidney failure at the age of 45 years. Temperature is 37.0°C (98.6°F), pulse is 72/min, respirations are 14/min, and blood pressure is 136/88 mm Hg. Physical examination shows clusters of small, dark red papules on the lower abdomen, around the umbilicus, and on the scrotum. Urinalysis shows 2+ protein. This patient most likely has a deficiency of which of the following enzymes?",
    options: [
      { label: "A", text: "Acid sphingomyelinase" },
      { label: "B", text: "Arylsulfatase A" },
      { label: "C", text: "Galactocerebrosidase" },
      { label: "D", text: "β-Galactosidase" },
      { label: "E", text: "α-Galactosidase A" }
    ],
    answer: "E"
  },
  {
    id: "q518",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "microbiology", "immunology"],
    stem: "A 3-year-old girl is brought to the clinic by her mother because of a 5-day history of fever, cough, runny nose, and red eyes and a 2-day history of a rash that began on her face and spread downward. She has not received any vaccinations. The family arrived in the United States from a refugee camp 10 days ago. She is at the 3rd percentile for weight. Temperature is 39.6°C (103.3°F), pulse is 136/min, respirations are 30/min, and blood pressure is 94/58 mm Hg. Examination shows conjunctival injection and an erythematous maculopapular rash over the face, trunk, and extremities. There are tiny white spots on a red base on the buccal mucosa. Supplementation with which of the following is most likely to decrease her risk of complications and death?",
    options: [
      { label: "A", text: "Ascorbic acid" },
      { label: "B", text: "Cholecalciferol" },
      { label: "C", text: "Folic acid" },
      { label: "D", text: "Retinol" },
      { label: "E", text: "Zinc" }
    ],
    answer: "D"
  },
  {
    id: "q519",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["biochemistry", "physiology"],
    stem: "A 47-year-old man is brought to the emergency department by a neighbor 20 minutes after the neighbor pulled him from his burning house. The fire started in a living room with upholstered furniture and carpeting. On the way to the hospital, the patient had a generalized tonic-clonic seizure. He has no history of serious illness, takes no medications, and does not smoke cigarettes. Temperature is 37.3°C (99.1°F), pulse is 124/min, respirations are 28/min, and blood pressure is 84/52 mm Hg. He is drowsy and oriented only to person. There is soot in the nares and oropharynx. The lungs are clear to auscultation. Blood is drawn on arrival, before oxygen is given. Laboratory studies show:\n\nArterial pH: 7.22\nArterial Pco₂: 23 mm Hg\nArterial Po₂: 94 mm Hg\nSerum bicarbonate: 9 mEq/L\nBlood lactate: 14 mmol/L\nCarboxyhemoglobin: 4%\nMethemoglobin: 1%\nVenous oxygen saturation: 89%\n\nWhich of the following substances is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Carbon monoxide" },
      { label: "B", text: "Cyanide" },
      { label: "C", text: "Hydrogen chloride" },
      { label: "D", text: "Nitrogen dioxide" },
      { label: "E", text: "Phosgene" }
    ],
    answer: "B"
  },
  {
    id: "q520",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Health department investigators study an outbreak of vomiting and abdominal cramps among 120 people who attended a 3-day church retreat at a camp, where all meals were served in one dining hall. Sixty-five people became ill. The investigators plot the number of new cases in each hour, counting from the supper served on the first evening; the graph of all 65 cases is shown. This outbreak is most consistent with which of the following?",
    options: [
      { label: "A", text: "Continuous common-source exposure" },
      { label: "B", text: "Intermittent common-source exposure" },
      { label: "C", text: "Person-to-person propagation" },
      { label: "D", text: "Point-source exposure" },
      { label: "E", text: "Vector-borne transmission" }
    ],
    answer: "D",
    media: { src: "img/q520-epidemic-curve.svg", alt: "A bar graph of the number of new cases in each hour after the supper, on an axis from 0 to 10 hours, with bars in each hour from hour 1 to hour 8." }
  },
  {
    id: "q521",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A blood test for a disease has a sensitivity of 90% and a specificity of 95% when it is evaluated in a general population in which the prevalence of the disease is 1%. The same test is then used, with the same procedure and the same cutoff value, in a referral clinic in which the prevalence of the disease is 20%. Patients with the disease in the two settings have a similar range of disease severity. Compared with its use in the general population, use of the test in the referral clinic is most likely to have which of the following effects?",
    optionHeaders: ["Sensitivity", "Specificity", "Negative Predictive Value"],
    options: [
      { label: "A", text: "No change, No change, Decreased", cells: ["No change", "No change", "Decreased"] },
      { label: "B", text: "No change, No change, Increased", cells: ["No change", "No change", "Increased"] },
      { label: "C", text: "No change, No change, No change", cells: ["No change", "No change", "No change"] },
      { label: "D", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "A"
  },
  {
    id: "q522",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A first-year resident is caring for a 74-year-old man on the surgical ward 1 day after an operation to repair a hip fracture. While reviewing the patient's new orders, the resident notices that the attending physician has ordered 40 mg of morphine intravenously every 4 hours as needed for pain; the usual dose for this patient would be 2 to 4 mg. The patient's nurse says, \"I'm about to give him his first dose.\" The resident asks the nurse to wait and goes to find the attending physician, who is at the nurses' station. Which of the following is the most appropriate statement by the resident to the attending physician?",
    options: [
      { label: "A", text: "\"Could we go over his medication orders together after rounds, when you have more time?\"" },
      { label: "B", text: "\"Do you usually prefer higher doses of morphine for older patients?\"" },
      { label: "C", text: "\"I am going to report this order to the patient safety office so that it can be reviewed.\"" },
      { label: "D", text: "\"I am sure you have a reason for choosing this dose, so I will tell the nurse to go ahead and give it.\"" },
      { label: "E", text: "\"This morphine dose looks ten times higher than usual to me. What dose did you intend?\"" }
    ],
    answer: "E"
  },
  {
    id: "q523",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 17-year-old boy was admitted to the pediatric intensive care unit 3 days ago after a motor vehicle collision in which he sustained a severe head injury. He is receiving mechanical ventilation. Today, two neurologic examinations and an apnea test confirm brain death according to hospital protocol. The physician meets with his parents in a private room to discuss the results. His mother says, \"I can see his chest going up and down, and his heart is still beating on the monitor. When will he wake up?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Every patient is different, so it is too early to know when he might wake up.\"" },
      { label: "B", text: "\"He is being kept alive by the ventilator now, but his brain has been too badly injured to recover.\"" },
      { label: "C", text: "\"I am so sorry. The tests show that his brain has stopped working completely and permanently, which means that he has died. What questions do you have?\"" },
      { label: "D", text: "\"Let us wait until the rest of your family is here before we talk about that.\"" },
      { label: "E", text: "\"The examinations showed no brainstem reflexes, and he made no effort to breathe when he was taken off the ventilator, so he meets the criteria for brain death.\"" }
    ],
    answer: "C"
  },
  {
    id: "q524",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 55-year-old woman with rheumatoid arthritis comes to the office for a scheduled visit. For the past 4 months, she has been enrolled in a clinical trial of a new drug for rheumatoid arthritis. The physician, who has cared for her for 10 years, is the investigator for the trial at this site. Her joint symptoms are well controlled, and she has had no adverse effects. She says, \"I want to stop being in the study, but I'm afraid that if I quit, you won't want to keep seeing me.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"I understand, but because you signed a consent form, I will first need to get permission from the study sponsor before you can stop taking part.\"" },
      { label: "B", text: "\"If you stop now, we will lose the chance to find out whether this new drug works for you.\"" },
      { label: "C", text: "\"Of course you may stop. I will ask the study coordinator to withdraw you from the study today.\"" },
      { label: "D", text: "\"What would it take for you to stay in the study until it is finished?\"" },
      { label: "E", text: "\"You may leave the study at any time, and your care with me will not change. What is making you want to stop?\"" }
    ],
    answer: "E"
  },
  {
    id: "q525",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "physiology"],
    stem: "A female newborn is examined in the delivery room 5 minutes after a spontaneous vaginal delivery at 39 weeks' gestation. The pregnancy was uncomplicated. Her umbilical cord was clamped and cut 1 minute after birth. She is crying vigorously and breathing regularly. Pulse is 150/min, and respirations are 50/min. Her face and trunk are pink, and her hands and feet are blue. During these first minutes after birth, her foramen ovale has closed functionally. Compared with the values just before delivery, which of the following sets of changes in her circulation most directly caused this closure?",
    optionHeaders: ["Pulmonary Vascular Resistance", "Left Atrial Pressure", "Right Atrial Pressure"],
    options: [
      { label: "A", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "B", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "C", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "D", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "E", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] }
    ],
    answer: "A"
  },
  {
    id: "q526",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "pharmacology", "nutrition"],
    stem: "A 38-year-old man comes to the emergency department because of a 1-week history of fatigue, bleeding gums, and easy bruising. He has no history of serious illness and takes no medications. Temperature is 37.4°C (99.3°F), pulse is 104/min, respirations are 18/min, and blood pressure is 122/74 mm Hg. Physical examination shows pallor, oozing of blood from the gingivae, and scattered ecchymoses on the arms and legs. There is no lymphadenopathy or hepatosplenomegaly. Laboratory studies show:\n\nHemoglobin: 8.6 g/dL\nLeukocyte count: 3200/mm³\nPlatelet count: 22,000/mm³\nProthrombin time: 19 sec\nPartial thromboplastin time (activated): 46 sec\nFibrinogen: 90 mg/dL (N=200–400)\nD-dimer: 4800 ng/mL (N<500)\n\nA peripheral blood smear shows large cells with many coarse cytoplasmic granules; some contain bundles of rod-shaped inclusions. The most appropriate initial pharmacotherapy for this patient acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of tyrosine kinase activity" },
      { label: "B", text: "Cross-linking of DNA strands" },
      { label: "C", text: "Induction of cell differentiation" },
      { label: "D", text: "Inhibition of dihydrofolate reductase" },
      { label: "E", text: "Inhibition of topoisomerase II" }
    ],
    answer: "C"
  },
  {
    id: "q527",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "pathology"],
    stem: "A 46-year-old woman develops itching, throat tightness, and difficulty breathing 5 minutes after the start of a transfusion of packed red blood cells for postoperative anemia. She has no back or flank pain. She underwent an abdominal hysterectomy for leiomyomas 1 day ago, and this is her first transfusion. She has had recurrent sinus infections since childhood and two episodes of giardiasis. Temperature is 37.1°C (98.8°F), pulse is 126/min, respirations are 28/min, and blood pressure is 78/40 mm Hg. Physical examination shows diffuse urticaria and expiratory wheezes in all lung fields. Urine draining from her bladder catheter is light yellow. This reaction is most likely caused by antibodies in her serum directed at which of the following?",
    options: [
      { label: "A", text: "ABO blood group" },
      { label: "B", text: "Duffy blood group" },
      { label: "C", text: "HLA class I" },
      { label: "D", text: "Human platelet antigen 1a" },
      { label: "E", text: "Immunoglobulin A" }
    ],
    answer: "E"
  },
  {
    id: "q528",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 74-year-old woman comes to the office for a routine examination. She feels well and has not had palpitations, light-headedness, or shortness of breath. She has hypertension treated with lisinopril. She has never had abnormal bleeding. Pulse is 92/min and irregularly irregular; blood pressure is 136/82 mm Hg. Cardiac examination shows no murmurs. An ECG shows atrial fibrillation. Serum creatinine concentration is 0.8 mg/dL. Treatment with apixaban is begun to decrease her risk of stroke. A diagram of the coagulation cascade is shown. This drug directly inhibits which of the following labeled factors?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "D",
    media: { src: "img/q528-coagulation-cascade.svg", alt: "A flow diagram of the coagulation cascade in which boxed clotting factors are converted to their active forms, ending in the conversion of fibrinogen to fibrin; five of the active factors are labeled A through E." }
  },
  {
    id: "q529",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry", "nutrition"],
    stem: "A 67-year-old woman comes to the office because of a 3-month history of fatigue and a 1-month history of burning pain in both feet. Five months ago, she began treatment with isoniazid alone for latent tuberculosis infection. She takes no other medications or supplements. She does not drink alcohol. Physical examination shows pale conjunctivae and decreased sensation to pinprick over both feet. Results of laboratory studies are shown:\n\nHemoglobin: 9.0 g/dL\nMean corpuscular volume: 72 μm³\nSerum iron: 210 μg/dL\nSerum ferritin: 460 ng/mL\nTransferrin saturation: 78% (N=20–50)\n\nHer blood lead concentration is within the reference range. A bone marrow aspirate stained for iron shows erythroid precursors with iron granules that form a ring around the nucleus. Decreased activity of which of the following enzymes is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Aminolevulinate dehydratase" },
      { label: "B", text: "Aminolevulinate synthase" },
      { label: "C", text: "Ferrochelatase" },
      { label: "D", text: "Heme oxygenase" },
      { label: "E", text: "Porphobilinogen deaminase" },
      { label: "F", text: "Uroporphyrinogen decarboxylase" },
      { label: "G", text: "Uroporphyrinogen III synthase" }
    ],
    answer: "B"
  },
  {
    id: "q530",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "behavioral-sciences"],
    stem: "A 29-year-old man is evaluated in the hospital because of a 1-day history of anxiety, restlessness, abdominal cramps, diarrhea, and muscle aches. He was admitted 2 days ago for treatment of cellulitis of the left forearm and is receiving intravenous vancomycin. He has injected heroin daily for 4 years; his last injection was shortly before admission. He appears anxious, cannot sit still, and yawns repeatedly. Temperature is 37.2°C (99.0°F), pulse is 104/min, respirations are 18/min, and blood pressure is 146/88 mm Hg. Physical examination shows dilated pupils, tearing, rhinorrhea, and piloerection on the arms. Bowel sounds are hyperactive. The most appropriate pharmacotherapy for this patient's current symptoms acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Antagonism at dopamine D2 receptors" },
      { label: "B", text: "Antagonism at NMDA receptors" },
      { label: "C", text: "Antagonism at μ-opioid receptors" },
      { label: "D", text: "Enhancement of GABA-A receptor activity" },
      { label: "E", text: "Inhibition of serotonin reuptake" },
      { label: "F", text: "Partial agonism at μ-opioid receptors" }
    ],
    answer: "F"
  },
  {
    id: "q531",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "An 8-year-old girl is brought to the office by her parents because of a 2-year history of an increasing number of spots on her skin. She has no history of serious illness, and her development has been normal. Her father has similar spots and many soft bumps on his skin. Physical examination shows seven flat, uniformly tan macules on the trunk and legs; each is larger than 5 mm in diameter. There are numerous small freckles in both axillae and both inguinal regions. A 5-mm soft, nontender nodule is palpated on the back. Slit-lamp examination shows two small pigmented hamartomas of the iris. The protein encoded by the gene most likely mutated in this family normally does which of the following?",
    options: [
      { label: "A", text: "Accelerates GTP hydrolysis by Ras" },
      { label: "B", text: "Binds E2F transcription factors" },
      { label: "C", text: "Inhibits cyclin-dependent kinases" },
      { label: "D", text: "Links actin filaments to the cell membrane" },
      { label: "E", text: "Targets HIF for degradation" }
    ],
    answer: "A"
  },
  {
    id: "q532",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 68-year-old man comes to the office because of a 4-week history of weakness of his left arm and headaches that are worst on awakening. His wife says that his personality has changed; he has become apathetic and makes inappropriate jokes. He has hypertension treated with amlodipine. Physical examination shows bilateral papilledema. Muscle strength is 4/5 in the left upper and lower extremities, and there is a left pronator drift. MRI of the brain shows an irregular right frontal mass that crosses the corpus callosum into the left hemisphere; it has a thick enhancing rim around a nonenhancing center and is surrounded by edema. A biopsy specimen of the mass is most likely to show which of the following?",
    options: [
      { label: "A", text: "Homer Wright rosettes" },
      { label: "B", text: "Perinuclear halos" },
      { label: "C", text: "Perivascular pseudorosettes" },
      { label: "D", text: "Psammoma bodies" },
      { label: "E", text: "Pseudopalisading necrosis" },
      { label: "F", text: "Rosenthal fibers" }
    ],
    answer: "E"
  },
  {
    id: "q533",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 23-year-old woman comes to the office at the suggestion of her dermatologist because of a 6-month history of cracked, bleeding skin on her hands. Many times each day, she has unwanted thoughts that germs on her hands will make her family ill. She says the thoughts are excessive and upsetting. She washes her hands 40 to 60 times daily and showers in a fixed sequence of steps; in all, washing takes about 3 hours each day and relieves her distress only briefly. She is a graduate student and is now often late to classes. She has no history of psychiatric illness. Physical examination shows dry, fissured skin on the backs of both hands. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Generalized anxiety disorder" },
      { label: "B", text: "Illness anxiety disorder" },
      { label: "C", text: "Obsessive-compulsive disorder" },
      { label: "D", text: "Obsessive-compulsive personality disorder" },
      { label: "E", text: "Specific phobia" }
    ],
    answer: "C"
  },
  {
    id: "q534",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "physiology", "nutrition"],
    stem: "A 4-month-old boy is brought to the emergency department by his parents because of a 3-day history of constipation, poor feeding, and a weak cry. He was born at term and has been healthy. He is breast-fed. For the past 3 weeks, his grandmother has been dipping his pacifier in honey to soothe him. Temperature is 36.9°C (98.4°F), and pulse is 136/min. Physical examination shows bilateral ptosis and pupils that react sluggishly to light. His suck is weak, and the gag reflex is diminished. He has symmetric generalized hypotonia with poor head control, and deep tendon reflexes are decreased. The toxin responsible for this patient's condition most directly prevents which of the following?",
    options: [
      { label: "A", text: "Acetylcholinesterase activity" },
      { label: "B", text: "Binding of acetylcholine to nicotinic receptors" },
      { label: "C", text: "Opening of presynaptic calcium channels" },
      { label: "D", text: "Release of acetylcholine" },
      { label: "E", text: "Release of glycine" }
    ],
    answer: "D"
  },
  {
    id: "q535",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 19-year-old man comes to the office for a preparticipation examination before his first season of college basketball. He feels well and has had no chest pain or fainting. He has no history of serious illness and takes no medications. His father died suddenly of an aortic dissection at the age of 41 years. He is 198 cm (6 ft 6 in) tall and weighs 77 kg (170 lb); his arm span is greater than his height. Physical examination shows long, thin fingers and pectus excavatum. Slit-lamp examination shows displacement of both lenses upward and outward. Echocardiography shows dilation of the aortic root. A mutation in the gene encoding which of the following proteins is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Collagen type I" },
      { label: "B", text: "Collagen type III" },
      { label: "C", text: "Collagen type V" },
      { label: "D", text: "Cystathionine β-synthase" },
      { label: "E", text: "Elastin" },
      { label: "F", text: "Fibrillin-1" }
    ],
    answer: "F"
  },
  {
    id: "q536",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 71-year-old woman comes to the office because of a 3-year history of pain in her right knee. The pain worsens with walking and climbing stairs and improves with rest. The knee is stiff for about 10 minutes each morning. She has no history of serious illness and takes acetaminophen as needed. BMI is 31 kg/m². Physical examination shows hard, bony enlargement of several distal interphalangeal joints; the skin and nails appear normal. The right knee has crepitus, a small cool effusion, and a slight varus deformity. Erythrocyte sedimentation rate is 14 mm/h. An x-ray of the right knee shows medial joint-space narrowing, osteophytes, and subchondral sclerosis without calcification of the menisci. Which of the following is the most likely underlying cause of this patient's knee pain?",
    options: [
      { label: "A", text: "Autoimmune inflammation of the synovium" },
      { label: "B", text: "Bacterial infection of the joint" },
      { label: "C", text: "Calcium pyrophosphate deposition" },
      { label: "D", text: "Degeneration of articular cartilage" },
      { label: "E", text: "Urate crystal deposition" }
    ],
    answer: "D"
  },
  {
    id: "q537",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 72-year-old man comes to the office because of a 4-month history of an enlarging sore on the back of his right hand. He has hypertension treated with lisinopril. He is a retired farmer who worked outdoors for most of his life and rarely used sunscreen. Physical examination shows a 1.5-cm, firm, scaly, crusted nodule with central ulceration on the dorsum of the right hand. There are many rough, scaly, red macules on his forearms, face, and balding scalp. A biopsy specimen of the nodule shows nests of atypical squamous cells with keratin pearls that invade the dermis. Which of the following DNA repair mechanisms normally corrects the type of DNA damage that most likely caused this lesion?",
    options: [
      { label: "A", text: "Base excision repair" },
      { label: "B", text: "Homologous recombination" },
      { label: "C", text: "Mismatch repair" },
      { label: "D", text: "Nonhomologous DNA end joining" },
      { label: "E", text: "Nucleotide excision repair" }
    ],
    answer: "E"
  },
  {
    id: "q538",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 24-year-old man is brought to the emergency department 2 hours after he fell from a tree. As he fell, he grabbed a branch with his right hand, and his arm was wrenched upward over his head. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 18/min, and blood pressure is 134/82 mm Hg. Examination of the right upper extremity shows weakness of finger abduction, adduction, and flexion and of thumb opposition; the fingers rest in a clawed position. Sensation is decreased over the medial forearm and medial hand. Strength and reflexes at the shoulder and elbow are normal. A schematic drawing of the brachial plexus is shown. Which of the following labeled structures is most likely injured?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" },
      { label: "F", text: "F" }
    ],
    answer: "E",
    media: { src: "img/q538-brachial-plexus.svg", alt: "A schematic drawing of the brachial plexus with the spinal nerve roots C5 through T1 on the left joining, dividing and recombining toward the right; six parts are labeled A through F." }
  },
  {
    id: "q539",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "gross-anatomy-embryology"],
    stem: "A 74-year-old man comes to the office for a routine health maintenance examination. He feels well except for rare episodes of light-headedness that last a few seconds; he has not lost consciousness and has had no chest pain or shortness of breath. He has a 10-year history of hypertension treated with lisinopril. He does not smoke or drink alcohol. Pulse is 56/min and irregular, and blood pressure is 136/82 mm Hg. Cardiac examination shows no murmurs or gallops. The lungs are clear to auscultation. A lead II rhythm strip is shown. Conduction is most likely impaired in which of the following structures?",
    options: [
      { label: "A", text: "Atrioventricular node" },
      { label: "B", text: "Bundle of His" },
      { label: "C", text: "Left bundle branch" },
      { label: "D", text: "Purkinje fiber network" },
      { label: "E", text: "Sinoatrial node" }
    ],
    answer: "A",
    media: { src: "img/q539-rhythm-strip.svg", alt: "A lead II electrocardiographic rhythm strip, about 6 seconds long, on a millimeter grid recorded at 25 mm/s and 10 mm/mV." }
  },
  {
    id: "q540",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 31-year-old woman comes to the office because of a 6-month history of shortness of breath with exertion and episodes of a racing heartbeat. She has no history of serious illness and takes no medications. She does not smoke. Cardiac examination shows a grade 2/6 midsystolic murmur heard best at the left upper sternal border; no clicks are heard. The lungs are clear to auscultation. There is no peripheral edema. A phonocardiogram recorded at the left upper sternal border during inspiration and expiration is shown. Which of the following is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Aortic stenosis" },
      { label: "B", text: "Atrial septal defect" },
      { label: "C", text: "Mitral valve prolapse" },
      { label: "D", text: "Pulmonary valve stenosis" },
      { label: "E", text: "Ventricular septal defect" }
    ],
    answer: "B",
    media: { src: "img/q540-phonocardiogram.svg", alt: "A phonocardiogram with two rows of tracings labeled Inspiration and Expiration, each showing two cardiac cycles with S1, A2 and P2 marked; a scale bar marks 0.1 second." }
  },
  {
    id: "q541",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "microbiology"],
    stem: "A 52-year-old man comes to the office because of a 2-month history of fever, weight loss, muscle aches, and abdominal pain after meals. During the past week, he has also had weakness of his right foot and his left wrist. His blood pressure was normal 1 year ago. He takes no medications. Temperature is 38.1°C (100.6°F), pulse is 94/min, respirations are 16/min, and blood pressure is 162/98 mm Hg. Physical examination shows tender red nodules and a lacy violet rash on both legs. He cannot dorsiflex his right foot or extend his left wrist. The lungs are clear to auscultation. Urinalysis shows no erythrocyte casts. Angiography shows many small aneurysms of the renal and mesenteric arteries. Which of the following pathogens is most strongly associated with this patient's condition?",
    options: [
      { label: "A", text: "Cytomegalovirus" },
      { label: "B", text: "Hepatitis B virus" },
      { label: "C", text: "Hepatitis C virus" },
      { label: "D", text: "Parvovirus B19" },
      { label: "E", text: "Streptococcus pyogenes" }
    ],
    answer: "B"
  },
  {
    id: "q542",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 56-year-old woman comes to the office because of a 3-week history of shortness of breath with exertion and swelling of her ankles. She now needs three pillows to sleep. She has no history of heart disease. Eight months ago, she completed chemotherapy with doxorubicin and cyclophosphamide for HER2-negative breast cancer. She does not drink alcohol. Temperature is 36.9°C (98.4°F), pulse is 104/min, respirations are 22/min, and blood pressure is 106/70 mm Hg. Physical examination shows jugular venous distention, an S3, crackles at both lung bases, and pitting edema to the mid shins. Echocardiography shows a dilated left ventricle with global hypokinesis; the ejection fraction is 30%. Which of the following is the most likely mechanism of this patient's cardiac injury?",
    options: [
      { label: "A", text: "Antibody-mediated HER2 blockade" },
      { label: "B", text: "Coronary artery vasospasm" },
      { label: "C", text: "Free radical generation" },
      { label: "D", text: "Microtubule inhibition" },
      { label: "E", text: "Thiamine deficiency" }
    ],
    answer: "C"
  },
  {
    id: "q543",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 17-year-old boy comes to the office because high blood pressure was found at a sports physical examination 2 weeks ago. He feels well and takes no medications. His mother and her brother were both treated for hypertension beginning in their twenties. Blood pressure is 164/102 mm Hg and is similar on repeated measurements. Physical examination shows no other abnormalities. Serum bicarbonate concentration is 32 mEq/L. Genetic testing shows a gain-of-function variant in the gene encoding a subunit of the epithelial sodium channel of the renal collecting duct. Compared with a healthy person, this patient is most likely to have which of the following sets of findings?",
    optionHeaders: ["Plasma Renin Activity", "Serum Aldosterone", "Serum Potassium"],
    options: [
      { label: "A", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] },
      { label: "C", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "D", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] },
      { label: "E", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q544",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 3-year-old girl is brought to the office by her mother, who felt a firm mass in the girl's left side while bathing her yesterday. The girl has been eating, sleeping, and playing normally. She has no history of serious illness and takes no medications. She appears well. Blood pressure is 112/74 mm Hg (>95th percentile for age). Abdominal examination shows a smooth, firm, nontender mass in the left flank that does not cross the midline. Urinalysis shows microscopic hematuria. A CT scan of the abdomen shows a large, solid mass arising within the left kidney. This patient's tumor most likely arose from which of the following embryonic structures?",
    options: [
      { label: "A", text: "Mesonephric duct" },
      { label: "B", text: "Metanephric blastema" },
      { label: "C", text: "Neural crest" },
      { label: "D", text: "Paramesonephric duct" },
      { label: "E", text: "Ureteric bud" }
    ],
    answer: "B"
  },
  {
    id: "q545",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 67-year-old man is admitted to the hospital because of a 3-week history of fever and cough productive of foul-smelling sputum. He has had a 4-kg (9-lb) weight loss during this period but no night sweats or bloody sputum. Five weeks ago, he was found unresponsive after a night of heavy drinking. He has alcohol use disorder. Temperature is 38.4°C (101.1°F), pulse is 102/min, respirations are 20/min, and blood pressure is 128/76 mm Hg. His teeth are decayed, and the gums are inflamed. Crackles are heard over the right lower posterior chest. A chest x-ray shows a thick-walled cavity, partly filled with fluid, in the superior segment of the right lower lobe. Which of the following is the most likely cause of this patient's lung lesion?",
    options: [
      { label: "A", text: "Haemophilus influenzae" },
      { label: "B", text: "Klebsiella pneumoniae" },
      { label: "C", text: "Mixed anaerobic bacteria" },
      { label: "D", text: "Mycobacterium tuberculosis" },
      { label: "E", text: "Staphylococcus aureus" }
    ],
    answer: "C"
  },
  {
    id: "q546",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "biochemistry"],
    stem: "A 22-year-old man comes to the emergency department because of a 6-hour history of severe, colicky pain in the right flank that spreads to the groin. He passed his first kidney stone at the age of 15 years and has passed three more since then. His brother also forms kidney stones. He takes no medications. Temperature is 37.0°C (98.6°F), pulse is 104/min, respirations are 18/min, and blood pressure is 146/88 mm Hg. He shifts position constantly and cannot get comfortable. The right costovertebral angle is tender. Urinalysis shows blood and flat, hexagonal crystals. A urine sodium cyanide-nitroprusside test is positive. A CT scan of the abdomen shows a 6-mm stone in the right ureter. Which of the following is the most likely cause of this patient's kidney stones?",
    options: [
      { label: "A", text: "Decreased urinary citrate excretion" },
      { label: "B", text: "Defective amino acid reabsorption" },
      { label: "C", text: "Increased intestinal oxalate absorption" },
      { label: "D", text: "Increased uric acid production" },
      { label: "E", text: "Urease-producing bacterial infection" }
    ],
    answer: "B"
  },
  {
    id: "q547",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 3-month-old boy is brought to the emergency department in January because of a 2-day history of cough, rapid breathing, and poor feeding. He had a runny nose for 2 days before these symptoms began. He was born at 31 weeks' gestation. His 4-year-old sister attends day care and recently had a cold. Temperature is 38.1°C (100.6°F), pulse is 164/min, and respirations are 64/min. Pulse oximetry on room air shows an oxygen saturation of 91%. He has nasal flaring and subcostal retractions. Diffuse wheezes and fine crackles are heard over both lung fields. Severe disease caused by the most likely causal virus can be prevented in infants by an agent that binds which of the following viral proteins?",
    options: [
      { label: "A", text: "Attachment glycoprotein" },
      { label: "B", text: "Fusion protein" },
      { label: "C", text: "Hemagglutinin" },
      { label: "D", text: "Neuraminidase" },
      { label: "E", text: "Nucleocapsid protein" }
    ],
    answer: "B"
  },
  {
    id: "q548",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "microbiology", "physiology"],
    stem: "A 74-year-old woman comes to the office because of a 6-month history of bloating and loose, foul-smelling stools. She has had a 5-kg (11-lb) weight loss during this period and tingling in both feet for 2 months. A CT scan of the abdomen last year showed many jejunal diverticula. She eats a varied diet that includes meat and dairy products. She takes no medications and does not drink alcohol. The abdomen is mildly distended. Sensation to vibration is decreased in both feet. Her hemoglobin concentration is 10.4 g/dL, and mean corpuscular volume is 108 μm³. A glucose breath test shows a rise in exhaled hydrogen. Compared with a healthy person, which of the following sets of serum findings is most likely in this patient?",
    optionHeaders: ["Serum Vitamin B12", "Serum Folate", "Serum Methylmalonic Acid"],
    options: [
      { label: "A", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "B", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "C", text: "Decreased, Increased, Normal", cells: ["Decreased", "Increased", "Normal"] },
      { label: "D", text: "Normal, Decreased, Normal", cells: ["Normal", "Decreased", "Normal"] },
      { label: "E", text: "Normal, Increased, Normal", cells: ["Normal", "Increased", "Normal"] }
    ],
    answer: "B"
  },
  {
    id: "q549",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology"],
    stem: "A 24-year-old man comes to the office because of a 3-year history of mild yellowing of his eyes that comes and goes and is worse when he is ill. He is otherwise healthy and takes no medications. He does not drink alcohol. Physical examination shows mild scleral icterus. The liver is not enlarged, and the abdomen is nontender. Laboratory studies show:\n\nHemoglobin: 14.9 g/dL\nReticulocyte count: 1.0%\nBilirubin (total): 3.8 mg/dL\nBilirubin (direct): 2.9 mg/dL\nAST: 24 U/L\nALT: 19 U/L\nAlkaline phosphatase: 74 U/L\n\nA liver biopsy specimen shows coarse, dark brown-black pigment granules in otherwise normal hepatocytes. A diagram of bilirubin metabolism is shown. A defect at which of the following labeled steps is the most likely cause of this patient's findings?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "C",
    media: { src: "img/q549-bilirubin-pathway.svg", alt: "A diagram showing the blood, a hepatocyte, a bile canaliculus, the intestine, a kidney, and the urine, connected by arrows, five of which are labeled A through E." }
  },
  {
    id: "q550",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pharmacology", "nutrition", "physiology"],
    stem: "A 68-year-old man comes to the office because of a 2-week history of muscle cramps, a tremor of his hands, and tingling around his mouth. He has hypertension, hyperlipidemia, type 2 diabetes mellitus, and gastroesophageal reflux disease. He has taken amlodipine, atorvastatin, low-dose aspirin, metformin, and omeprazole daily for 6 to 9 years. He does not drink alcohol and has not had vomiting or diarrhea. Temperature is 36.8°C (98.2°F), pulse is 78/min, respirations are 14/min, and blood pressure is 132/78 mm Hg. Tapping over the facial nerve in front of the ear causes twitching at the corner of the mouth. Laboratory studies show:\n\nSerum Na⁺: 138 mEq/L\nSerum K⁺: 3.2 mEq/L\nSerum Cl⁻: 101 mEq/L\nSerum HCO₃⁻: 26 mEq/L\nSerum creatinine: 0.9 mg/dL\nSerum albumin: 4.2 g/dL\nSerum calcium: 7.4 mg/dL\nSerum magnesium: 0.8 mg/dL\nSerum phosphorus: 3.8 mg/dL\nSerum parathyroid hormone: 18 pg/mL\n\nThese laboratory abnormalities are most likely an adverse effect of a drug that acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of histamine H2 receptors" },
      { label: "B", text: "Blockade of L-type calcium channels" },
      { label: "C", text: "Inhibition of H⁺/K⁺-ATPase" },
      { label: "D", text: "Inhibition of hepatic gluconeogenesis" },
      { label: "E", text: "Inhibition of HMG-CoA reductase" },
      { label: "F", text: "Irreversible inhibition of cyclooxygenase" }
    ],
    answer: "C"
  },
  {
    id: "q551",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 34-year-old woman comes to the office because of a 2-month history of palpitations, heat intolerance, and a 4-kg (9-lb) weight loss despite an increased appetite. Pulse is 108/min, and blood pressure is 136/64 mm Hg. Examination shows proptosis of both eyes and a fine tremor of the outstretched hands. The thyroid gland is diffusely enlarged and nontender, and a bruit is heard over it. The serum thyroid-stimulating hormone concentration is below the limit of detection, and the serum free thyroxine (T₄) concentration is increased. Treatment with methimazole is begun. A diagram of thyroid hormone synthesis is shown. This drug inhibits which of the following labeled steps?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "B",
    media: { src: "img/q551-thyroid-follicle.svg", alt: "A diagram showing the blood, a thyroid follicular cell, the colloid, and a peripheral tissue, connected by arrows, four of which are labeled A through D." }
  },
  {
    id: "q552",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["genetics", "pathology"],
    stem: "A 41-year-old woman comes to the office because of an 8-month history of irregular menstrual periods that stopped 3 months ago and a milky discharge from both nipples. She passed a kidney stone 1 year ago. She takes no medications. Her father had recurrent peptic ulcers and underwent an operation on his parathyroid glands. Vital signs are within normal limits. Gentle pressure on each breast expresses milky fluid from the nipple. Visual fields are full to confrontation. A urine pregnancy test is negative. Laboratory studies show:\n\nSerum calcium: 11.4 mg/dL\nSerum phosphorus: 2.2 mg/dL\nSerum parathyroid hormone: 98 pg/mL\nSerum prolactin: 140 ng/mL\nSerum thyroid-stimulating hormone: 2.1 μU/mL\n\nAn MRI of the brain shows an 8-mm mass in the pituitary gland. This patient most likely has a germline mutation in the gene encoding which of the following proteins?",
    options: [
      { label: "A", text: "Calcium-sensing receptor" },
      { label: "B", text: "Menin" },
      { label: "C", text: "Neurofibromin" },
      { label: "D", text: "RET receptor tyrosine kinase" },
      { label: "E", text: "von Hippel-Lindau protein" }
    ],
    answer: "B"
  },
  {
    id: "q553",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 67-year-old woman comes to the office because of a 3-month history of bloating, feeling full after eating small amounts, and increasing abdominal girth. She has had a 3-kg (7-lb) weight loss during this period. She has never been pregnant. Menopause occurred at the age of 51 years, and she has had no vaginal bleeding since. Her sister was diagnosed with breast cancer at the age of 44 years. The abdomen is distended, and there is shifting dullness. Pelvic examination shows a firm, fixed, irregular mass in the left adnexa. Serum CA 125 concentration is 1140 U/mL (N<35). Transvaginal ultrasonography shows ascites and a complex solid and cystic mass of the left ovary with papillary projections. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Adult granulosa cell tumor" },
      { label: "B", text: "Brenner tumor" },
      { label: "C", text: "Fibroma" },
      { label: "D", text: "Mature cystic teratoma" },
      { label: "E", text: "Serous cystadenocarcinoma" }
    ],
    answer: "E"
  },
  {
    id: "q554",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "histology-cell-biology"],
    stem: "A 36-year-old woman, gravida 3, para 2, at 37 weeks' gestation is admitted to the hospital for a planned repeat cesarean delivery. Her two previous children were born by cesarean delivery. Ultrasonography at 20 weeks' gestation showed that the placenta was implanted low on the anterior wall of the uterus, over the scar from her previous incisions. During the operation, a healthy newborn is delivered without complication. The placenta does not separate from the uterine wall, and attempts to remove it manually cause brisk bleeding. A hysterectomy is performed. Pathologic examination of the uterus shows chorionic villi attached directly to the myometrium. This condition is most likely caused by a deficiency of which of the following?",
    options: [
      { label: "A", text: "Decidua basalis" },
      { label: "B", text: "Decidua capsularis" },
      { label: "C", text: "Decidua parietalis" },
      { label: "D", text: "Myometrium" },
      { label: "E", text: "Syncytiotrophoblast" }
    ],
    answer: "A"
  },
  {
    id: "q555",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "physiology"],
    stem: "A 45-year-old woman comes to the office for a follow-up examination 3 months after she began a reduced-calorie diet and once-weekly subcutaneous injections of semaglutide for obesity and prediabetes. At that time, her BMI was 37 kg/m², and her hemoglobin A1c was 6.2%. Since then, she has lost 7 kg (15 lb). She says that she now feels full after eating small portions and has mild nausea on the day after each injection. She takes no other medications. BMI is now 34 kg/m². Temperature is 36.8°C (98.2°F), pulse is 76/min, respirations are 14/min, and blood pressure is 124/78 mm Hg. Physical examination shows no abnormalities. This drug produces its effects by activating which of the following receptors?",
    options: [
      { label: "A", text: "Amylin receptor" },
      { label: "B", text: "Cholecystokinin receptor" },
      { label: "C", text: "Glucagon-like peptide-1 receptor" },
      { label: "D", text: "Glucose-dependent insulinotropic polypeptide receptor" },
      { label: "E", text: "Leptin receptor" }
    ],
    answer: "C"
  },
  {
    id: "q556",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry"],
    stem: "A 1-day-old boy is evaluated in the newborn nursery because of a small head and a heart murmur. He was born at term. His mother is 24 years old and has an inherited metabolic disorder that was detected by newborn screening. She followed a diet that restricted one essential amino acid until the age of 12 years and did not resume it before or during the pregnancy. She has fair skin and a musty body odor. She did not drink alcohol or take medications during the pregnancy. His weight is below the 5th percentile, and his head circumference is below the 3rd percentile. Vital signs are within normal limits. A grade 3/6, harsh holosystolic murmur is heard at the left lower sternal border. Echocardiography shows a ventricular septal defect. These findings are most likely caused by fetal exposure to increased concentrations of which of the following?",
    options: [
      { label: "A", text: "Galactose" },
      { label: "B", text: "Homocysteine" },
      { label: "C", text: "Leucine" },
      { label: "D", text: "Phenylalanine" },
      { label: "E", text: "Tyrosine" }
    ],
    answer: "D"
  },
  {
    id: "q557",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "physiology"],
    stem: "A 6-month-old girl is brought to the office because of a 2-month history of sweating and irritability when her feedings are more than 3 hours apart. Last week, she had a seizure after sleeping through a night feeding. She has round, full cheeks. Temperature is 36.8°C (98.2°F), pulse is 132/min, respirations are 34/min, and blood pressure is 88/54 mm Hg. The abdomen is protuberant; the liver edge is palpable 6 cm below the right costal margin, and the spleen is not palpable. Muscle tone is normal. Blood is drawn 4 hours after her last feeding. Laboratory studies show:\n\nSerum glucose: 38 mg/dL\nBlood lactate: 5.8 mmol/L (N=0.5–2.2)\nSerum uric acid: 9.2 mg/dL\nSerum triglycerides: 690 mg/dL\nSerum alanine aminotransferase: 66 U/L\n\nIntramuscular glucagon given at that time does not increase her serum glucose concentration. Dietary intake of which of the following should be limited in this patient?",
    options: [
      { label: "A", text: "Fructose" },
      { label: "B", text: "Glucose" },
      { label: "C", text: "Leucine" },
      { label: "D", text: "Phenylalanine" },
      { label: "E", text: "Starch" }
    ],
    answer: "A"
  },
  {
    id: "q558",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["genetics"],
    stem: "A 5-year-old boy is brought to the office because of rapid weight gain since the age of 2 years and constant hunger during the past year. He takes food from the trash and from other children's plates, and he picks at his skin. As a newborn, he was floppy and needed tube feedings. His development has been mildly delayed. He is at the 5th percentile for height and above the 99th percentile for weight. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 22/min, and blood pressure is 104/66 mm Hg. Physical examination shows almond-shaped eyes and small hands and feet. Both testes are undescended, and the scrotum is underdeveloped. Which of the following is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Deletion of chromosome 22q11.2" },
      { label: "B", text: "Expansion of CGG repeats on the X chromosome" },
      { label: "C", text: "Leptin gene mutation" },
      { label: "D", text: "Loss of maternal chromosome 15 gene expression" },
      { label: "E", text: "Loss of paternal chromosome 15 gene expression" },
      { label: "F", text: "Trisomy 21" }
    ],
    answer: "E"
  },
  {
    id: "q559",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "microbiology", "pathology"],
    stem: "Investigators study how human papillomavirus type 16 contributes to cervical cancer. They infect cultured human keratinocytes with the virus and compare the infected cells with uninfected keratinocytes from the same donor. In the infected cells, the viral E7 protein binds to a host tumor suppressor protein and inactivates it. A diagram of the cell cycle is shown. In uninfected cells, this host protein normally blocks progression of the cell cycle at which of the following labeled points?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "A",
    media: { src: "img/q559-cell-cycle.svg", alt: "A ring-shaped diagram of the cell cycle, read clockwise, divided into segments labeled G1, S, G2, and M, with a separate circle labeled G0 joined to G1 by two arrows. Four points on the ring are labeled A, B, C, and D." }
  },
  {
    id: "q560",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "In a small cohort study, adults who do not have a certain chronic disease are enrolled. Each participant is followed until the disease is diagnosed, until the participant is lost to follow-up, or until the study ends 4 years after enrollment. The follow-up of each participant is shown. Which of the following is the incidence rate of the disease per 100 person-years?",
    options: [
      { label: "A", text: "7.5" },
      { label: "B", text: "10" },
      { label: "C", text: "12.5" },
      { label: "D", text: "30" },
      { label: "E", text: "42.9" }
    ],
    answer: "B",
    media: { src: "img/q560-follow-up.svg", alt: "A chart with one horizontal line for each of 10 numbered participants, drawn against years since enrollment from 0 to 4. Each line ends in a filled circle (disease diagnosed), ends in an open circle (lost to follow-up), or runs to 4 years without a mark." }
  },
  {
    id: "q561",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "In a random sample of 100 adults, the mean fasting plasma glucose concentration is 96 mg/dL, with a 95% confidence interval of 94 to 98 mg/dL. Investigators plan a second study in the same population and want the 95% confidence interval for the mean to be half as wide. Assuming that the standard deviation does not change, which of the following is the approximate number of adults who should be included in the new sample?",
    options: [
      { label: "A", text: "141" },
      { label: "B", text: "200" },
      { label: "C", text: "400" },
      { label: "D", text: "800" },
      { label: "E", text: "1600" }
    ],
    answer: "C"
  },
  {
    id: "q562",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 62-year-old man with type 2 diabetes mellitus comes to the office for a follow-up examination. He had a myocardial infarction 2 years ago. Blood pressure is 128/78 mm Hg, and his hemoglobin A1c is 8.2% despite treatment with metformin. The physician recommends adding a newer drug that lowers cardiovascular risk and is not available in generic form. The physician has been paid by the drug's manufacturer to give educational talks to other physicians. The patient says, \"I looked you up online. It says that company pays you. Are you recommending this because they pay you?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Federal law requires these payments to be reported publicly, which is how you found them. Nothing about this arrangement is hidden from my patients.\"" },
      { label: "B", text: "\"I can assure you that those payments have never influenced my advice. I recommend only what I believe is best for each of my patients.\"" },
      { label: "C", text: "\"National guidelines recommend this kind of drug for people with diabetes who have had a heart attack, so it is the standard choice for you. Shall we start it today?\"" },
      { label: "D", text: "\"That's a fair concern. Would you like me to refer you to another physician who can review your treatment and give you an independent opinion?\"" },
      { label: "E", text: "\"You're right to ask. They have paid me to give talks. I chose this drug to protect your heart. What would you like to know about other options?\"" }
    ],
    answer: "E"
  },
  {
    id: "q563",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 58-year-old woman with chronic obstructive pulmonary disease comes to the office for a follow-up examination. She has had two exacerbations during the past year. When the physician asks about her medications, she says that she uses her daily maintenance inhaler only every few days. She says, \"I stretch it out. It costs me $90 a month, and I can't pay that and my rent.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Skipping doses can lead to a serious flare that puts you in the hospital, and a hospital stay would cost you far more than this inhaler does.\"" },
      { label: "B", text: "\"Thank you for telling me; that's a hard choice. There are lower-cost inhalers and assistance programs. Can we look at them together?\"" },
      { label: "C", text: "\"We have a social worker who handles questions about money, so I'll ask her to call you this week to go over your bills and your budget.\"" },
      { label: "D", text: "\"Why didn't you mention this at your last visit? You need to use this inhaler every day, exactly as prescribed, for it to work.\"" },
      { label: "E", text: "\"Your insurance should cover this inhaler completely, so I'll send the prescription again today and ask the pharmacy to bill your plan.\"" }
    ],
    answer: "B"
  },
  {
    id: "q564",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "An 80-year-old man with mild heart failure comes to the office for a follow-up examination. He lives with his wife, and his three adult children live nearby. His symptoms have been stable with his current medications. The physician asks whether he has thought about completing an advance directive. He says, \"My kids know what I would want. I don't see why I need to sign anything.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"It's good that your children know you well. Naming one person to speak for you and writing down your wishes will guide them. What matters most to you?\"" },
      { label: "B", text: "\"Of course. If your children already know what you would want, there is no need for any forms. Shall we use our time today to talk about your heart medicines instead?\"" },
      { label: "C", text: "\"Since your children know you best, it makes sense to let them decide together if you ever become too sick to make decisions. Does that sound right to you?\"" },
      { label: "D", text: "\"Without a signed document, you could be kept alive on a breathing machine in intensive care for weeks, even if that is the last thing you would ever want.\"" },
      { label: "E", text: "\"You're right that these documents are mostly meant for people who are near the end of life, so we can come back to this if your heart failure gets worse.\"" }
    ],
    answer: "A"
  },
  {
    id: "q565",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "An 84-year-old woman comes to the office for a routine examination. She feels well. She has hypertension treated with amlodipine. She is 157 cm (5 ft 2 in) tall and weighs 48 kg (106 lb); BMI is 19 kg/m². Pulse is 96/min and irregularly irregular, and blood pressure is 128/74 mm Hg. An ECG shows atrial fibrillation. Her serum creatinine concentration is 0.9 mg/dL, which is unchanged from the concentration measured 30 years ago. Before prescribing an anticoagulant that is excreted by the kidneys, the physician estimates her creatinine clearance to be 35 mL/min. Which of the following age-related changes best explains why this patient's serum creatinine concentration has not increased?",
    options: [
      { label: "A", text: "Decreased hepatic first-pass metabolism" },
      { label: "B", text: "Decreased number of functioning nephrons" },
      { label: "C", text: "Decreased renal plasma flow" },
      { label: "D", text: "Decreased skeletal muscle mass" },
      { label: "E", text: "Increased body fat" }
    ],
    answer: "D"
  },
  {
    id: "q566",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 4-year-old boy is brought to the emergency department by his parents because of a 2-day history of pallor, tiredness, and decreased urination. Nine days ago, 3 days after a visit to a petting zoo, he developed abdominal cramps and diarrhea that became bloody and lasted 5 days; he received no antibiotics. Temperature is 37.2°C (99.0°F), pulse is 124/min, respirations are 24/min, and blood pressure is 118/78 mm Hg. Physical examination shows pallor, puffy eyelids, and a few petechiae over both shins. Results of laboratory studies are shown:\n\nHemoglobin: 7.6 g/dL\nLeukocyte count: 14,200/mm³\nPlatelet count: 54,000/mm³\nProthrombin time: 12 sec\nPartial thromboplastin time: 29 sec\nSerum urea nitrogen: 64 mg/dL\nSerum creatinine: 3.2 mg/dL\nSerum lactate dehydrogenase: 1480 U/L\n\nA peripheral blood smear shows fragmented erythrocytes. Which of the following is the most likely cause of this patient's kidney injury?",
    options: [
      { label: "A", text: "Disseminated intravascular coagulation" },
      { label: "B", text: "Hemolytic uremic syndrome" },
      { label: "C", text: "IgA vasculitis" },
      { label: "D", text: "Poststreptococcal glomerulonephritis" },
      { label: "E", text: "Thrombotic thrombocytopenic purpura" }
    ],
    answer: "B"
  },
  {
    id: "q567",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 6-week-old boy is brought to the office by his mother because of a 2-day history of redness of the skin around his umbilicus. The umbilical cord stump has not yet separated. At the age of 2 weeks, he was treated with antibiotics for a skin infection of the scalp. He was born at term after an uncomplicated pregnancy. Temperature is 38.3°C (100.9°F). Physical examination shows erythema and induration of the skin around the umbilical cord stump; there is no purulent drainage. Leukocyte count is 46,000/mm³ with 82% segmented neutrophils. Flow cytometry shows no CD18 on the surface of the patient's leukocytes. This patient's neutrophils are most likely unable to do which of the following?",
    options: [
      { label: "A", text: "Adhere tightly to endothelium" },
      { label: "B", text: "Fuse lysosomes with phagosomes" },
      { label: "C", text: "Generate superoxide radicals" },
      { label: "D", text: "Ingest IgG-coated bacteria" },
      { label: "E", text: "Roll along endothelium" }
    ],
    answer: "A"
  },
  {
    id: "q568",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology", "histology-cell-biology"],
    stem: "A 67-year-old man comes to the office because of a 4-month history of fatigue and shortness of breath on exertion. He has a 22-year history of type 2 diabetes mellitus and also has hypertension and chronic kidney disease. Medications are insulin glargine, amlodipine, and furosemide. Pulse is 88/min, and blood pressure is 146/88 mm Hg. Physical examination shows pale conjunctivae. Test of the stool for occult blood is negative. Laboratory studies show:\n\nHemoglobin: 9.0 g/dL\nMean corpuscular volume: 88 μm³\nReticulocyte count: 0.4%\nLeukocyte count: 6800/mm³\nPlatelet count: 240,000/mm³\nSerum ferritin: 190 ng/mL\nTransferrin saturation: 28%\nSerum creatinine: 3.6 mg/dL\n\nSerum vitamin B12 (cobalamin) and folate concentrations are within the reference ranges. This patient's anemia is most likely caused by decreased secretory activity of cells in which of the following locations?",
    options: [
      { label: "A", text: "Afferent arteriolar wall" },
      { label: "B", text: "Collecting duct epithelium" },
      { label: "C", text: "Glomerular mesangium" },
      { label: "D", text: "Macula densa" },
      { label: "E", text: "Peritubular interstitium" },
      { label: "F", text: "Proximal tubular epithelium" }
    ],
    answer: "E"
  },
  {
    id: "q569",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 41-year-old woman comes to the office because of a 3-month history of fatigue and a craving for ice. Two years ago, she underwent Roux-en-Y gastric bypass for obesity; she has since lost 45 kg (99 lb). Her medications are a daily multivitamin and monthly injections of vitamin B12 (cobalamin). She has had no menstrual periods since a levonorgestrel-releasing intrauterine device was placed 3 years ago. Physical examination shows pale conjunctivae and spoon-shaped fingernails. Test of the stool for occult blood is negative. Laboratory studies show:\n\nHemoglobin: 8.9 g/dL\nMean corpuscular volume: 72 μm³\nSerum ferritin: 5 ng/mL\n\nThe nutrient that is deficient in this patient is normally absorbed mainly in which of the following parts of the gastrointestinal tract?",
    options: [
      { label: "A", text: "Duodenum" },
      { label: "B", text: "Jejunum" },
      { label: "C", text: "Stomach" },
      { label: "D", text: "Terminal ileum" }
    ],
    answer: "A"
  },
  {
    id: "q570",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "behavioral-sciences"],
    stem: "A 47-year-old woman comes to the emergency department because of a 1-hour history of severe pounding headache, palpitations, and sweating. Her symptoms began 30 minutes into a reception at which she ate aged cheese and salami and drank red wine. She has major depressive disorder that did not improve with three other drugs; treatment with phenelzine was begun 2 months ago. She takes no other medications. Temperature is 37.1°C (98.8°F), pulse is 112/min, respirations are 20/min, and blood pressure is 214/118 mm Hg. She is flushed and diaphoretic. Neurologic examination shows no focal findings. Which of the following best explains this patient's hypertension?",
    options: [
      { label: "A", text: "Blockade of presynaptic α2-adrenergic receptors" },
      { label: "B", text: "Direct activation of α1-adrenergic receptors" },
      { label: "C", text: "Increased release of stored norepinephrine" },
      { label: "D", text: "Inhibition of norepinephrine reuptake" },
      { label: "E", text: "Stimulation of nicotinic ganglionic receptors" }
    ],
    answer: "C"
  },
  {
    id: "q571",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 79-year-old man is brought to the emergency department by his daughter because of a 2-week history of increasing confusion, headache, and unsteadiness. Three weeks ago, he fell in his bathroom and struck his head; he did not lose consciousness. He has atrial fibrillation treated with warfarin. Temperature is 36.9°C (98.4°F), pulse is 84/min and irregularly irregular, respirations are 16/min, and blood pressure is 142/84 mm Hg. He is drowsy and oriented to person only. His outstretched right arm drifts slightly downward. A CT scan of the head shows a crescent-shaped collection of mixed density over the left cerebral convexity that crosses suture lines, with 5 mm of midline shift. Rupture of which of the following vessels is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Anterior communicating artery" },
      { label: "B", text: "Bridging cortical veins" },
      { label: "C", text: "Lenticulostriate arteries" },
      { label: "D", text: "Middle meningeal artery" },
      { label: "E", text: "Superior sagittal sinus" }
    ],
    answer: "B"
  },
  {
    id: "q572",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 24-year-old woman is brought to the emergency department by her roommate 1 hour after she cut her forearm with a razor. Her boyfriend of 2 months ended their relationship earlier today. This is her third such visit this year. She feels \"empty\" most of the time; her mood shifts within hours from cheerful to enraged. In several brief, intense relationships, each partner was at first \"perfect\" and then \"worthless.\" She has never had days of elevated mood or decreased need for sleep. She tells the nurse, \"You're the only one here who cares,\" and calls her previous physician \"useless.\" The left forearm has several superficial cuts and older linear scars. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Bipolar II disorder" },
      { label: "B", text: "Borderline personality disorder" },
      { label: "C", text: "Dependent personality disorder" },
      { label: "D", text: "Histrionic personality disorder" },
      { label: "E", text: "Narcissistic personality disorder" }
    ],
    answer: "B"
  },
  {
    id: "q573",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 6-year-old boy is brought to the office by his parents because of a 3-week history of headaches and vomiting in the morning and increasing clumsiness. Funduscopic examination shows swelling of both optic discs. His gait is broad-based and unsteady, and he sways when sitting unsupported. Finger-to-nose testing shows no abnormalities. An MRI of the brain shows a solid, enhancing mass in the midline of the cerebellum that fills the fourth ventricle; the lateral and third ventricles are enlarged. The mass is removed. Microscopic examination shows sheets of small cells with scant cytoplasm and dark nuclei; some of the cells are arranged in circles around a central tangle of pink fibrillar material that contains no lumen or blood vessel. This tumor is most likely which of the following?",
    options: [
      { label: "A", text: "Choroid plexus papilloma" },
      { label: "B", text: "Craniopharyngioma" },
      { label: "C", text: "Ependymoma" },
      { label: "D", text: "Hemangioblastoma" },
      { label: "E", text: "Medulloblastoma" },
      { label: "F", text: "Pilocytic astrocytoma" }
    ],
    answer: "E"
  },
  {
    id: "q574",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 44-year-old woman comes to the office because of a 4-month history of fatigue and pain and swelling of both hands and wrists. Her hands are stiff for about 90 minutes after she awakens each morning. She has no history of serious illness and takes no medications. Physical examination shows symmetric swelling and tenderness of the metacarpophalangeal and proximal interphalangeal joints of both hands and of both wrists. The distal interphalangeal joints appear normal. There is no rash, and the nails are not pitted. Erythrocyte sedimentation rate is 54 mm/h. X-rays of the hands show decreased bone density adjacent to the joints and erosions at the margins of several metacarpophalangeal joints. This patient's serum is most likely to contain antibodies directed against which of the following?",
    options: [
      { label: "A", text: "Centromere proteins" },
      { label: "B", text: "Citrullinated peptides" },
      { label: "C", text: "Double-stranded DNA" },
      { label: "D", text: "Histidyl-tRNA synthetase" },
      { label: "E", text: "Topoisomerase I" }
    ],
    answer: "B"
  },
  {
    id: "q575",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 67-year-old man comes to the office because of a 2-month history of right shoulder pain that is worse at night and with overhead reaching. Yesterday, he felt a pop in the shoulder while lifting a box onto a shelf and has since been unable to raise the arm to the side. He is a retired house painter. Examination shows no deformity of the shoulder or arm. He cannot begin to raise the right arm from his side; when it is lifted to 90 degrees and released, it drops. Strength against resistance is normal for external rotation of the arm, lifting the hand off the lower back, elbow flexion, and supination. Sensation over the lateral shoulder is normal. The tendon of which of the following muscles is most likely torn?",
    options: [
      { label: "A", text: "Biceps brachii" },
      { label: "B", text: "Infraspinatus" },
      { label: "C", text: "Subscapularis" },
      { label: "D", text: "Supraspinatus" },
      { label: "E", text: "Teres minor" }
    ],
    answer: "D"
  },
  {
    id: "q576",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "pathology"],
    stem: "A 9-month-old boy is brought to the office by his mother because of a 3-month history of an itchy rash. He rubs his face against the bedding and sleeps poorly. He has no history of serious illness and receives no medications. His father has asthma, and his sister has seasonal allergic rhinitis. No one else at home has a rash. Physical examination shows red, scaly, crusted patches with excoriations on both cheeks and on the extensor surfaces of the arms and legs. The skin is diffusely dry. The diaper area is spared. Which of the following is the most likely cause of this patient's rash?",
    options: [
      { label: "A", text: "Atopic dermatitis" },
      { label: "B", text: "Irritant contact dermatitis" },
      { label: "C", text: "Psoriasis" },
      { label: "D", text: "Scabies" },
      { label: "E", text: "Seborrheic dermatitis" }
    ],
    answer: "A"
  },
  {
    id: "q577",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "A study is conducted of the effects of endurance training on skeletal muscle. One participant is a healthy 26-year-old woman who is a competitive marathon runner. A biopsy specimen of her vastus lateralis muscle is obtained. Histochemical analysis shows that most of the fibers in the specimen are of the kind that contracts slowly and resists fatigue. Compared with the other fibers in the specimen, these fibers most likely have which of the following?",
    options: [
      { label: "A", text: "Fewer capillaries per fiber" },
      { label: "B", text: "Higher myosin ATPase activity" },
      { label: "C", text: "Larger fiber diameter" },
      { label: "D", text: "Larger glycogen stores" },
      { label: "E", text: "More mitochondria" }
    ],
    answer: "E"
  },
  {
    id: "q578",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 19-year-old man comes to the office because of a 6-month history of episodes of a sudden rapid heartbeat. He has had three episodes; each lasted 10 to 20 minutes and stopped abruptly, once when he bore down. He has not had fainting or chest pain. He has no history of serious illness and takes no medications. He is a college student and does not use illicit drugs. Pulse is 72/min and regular. Physical examination shows no abnormalities. An ECG rhythm strip recorded while he has no symptoms is shown. Which of the following best explains the findings on this patient's ECG?",
    options: [
      { label: "A", text: "Accessory atrioventricular conduction pathway" },
      { label: "B", text: "Block in the right bundle branch" },
      { label: "C", text: "Delayed conduction through the atrioventricular node" },
      { label: "D", text: "Dual conduction pathways within the atrioventricular node" },
      { label: "E", text: "Prolonged ventricular repolarization" }
    ],
    answer: "A",
    media: { src: "img/q578-rhythm-strip.svg", alt: "An ECG rhythm strip on a ruled grid, labeled 25 mm/s and 10 mm/mV, showing four evenly spaced beats, each with a P wave, a QRS complex, and a T wave." }
  },
  {
    id: "q579",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 52-year-old man comes to the office for a routine examination. He has had muscle cramps and fatigue for 2 months. He has no history of serious illness; his blood pressure 1 year ago was 126/80 mm Hg. He takes no medications. He stopped smoking cigarettes 5 months ago and since then has eaten a bag of imported black licorice candy every day. Temperature is 37.0°C (98.6°F), pulse is 76/min, respirations are 14/min, and blood pressure is 168/102 mm Hg in both arms. Physical examination shows no other abnormalities. Results of laboratory studies are shown:\n\nSerum Na⁺: 144 mEq/L\nSerum K⁺: 2.9 mEq/L\nSerum Cl⁻: 98 mEq/L\nSerum HCO₃⁻: 33 mEq/L\nSerum creatinine: 0.9 mg/dL\nPlasma renin activity: 0.2 ng/mL/h (N=0.6–4.0)\nSerum aldosterone: 1 ng/dL (N=2–9)\n\nThe most likely cause of this patient's hypertension is decreased conversion of which of the following?",
    options: [
      { label: "A", text: "Angiotensin I to angiotensin II" },
      { label: "B", text: "Cholesterol to pregnenolone" },
      { label: "C", text: "Corticosterone to aldosterone" },
      { label: "D", text: "Cortisol to cortisone" },
      { label: "E", text: "Progesterone to 11-deoxycorticosterone" }
    ],
    answer: "D"
  },
  {
    id: "q580",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 7-week-old girl is brought to the office by her mother because of a 2-week history of sweating and tiring during feedings and poor weight gain. She fed well for her first month. She was born at term after an uncomplicated pregnancy. Pulse is 168/min, and respirations are 64/min. Pulse oximetry on room air shows an oxygen saturation of 98%. There is no cyanosis. A harsh holosystolic murmur is heard best at the left lower sternal border. The liver edge is palpated 3 cm below the right costal margin. Echocardiography shows a 6-mm defect in the membranous part of the interventricular septum. Which of the following best explains why this patient's symptoms began several weeks after birth?",
    options: [
      { label: "A", text: "Closure of the ductus arteriosus" },
      { label: "B", text: "Closure of the foramen ovale" },
      { label: "C", text: "Decrease in pulmonary vascular resistance" },
      { label: "D", text: "Decrease in systemic vascular resistance" },
      { label: "E", text: "Replacement of fetal hemoglobin by hemoglobin A" }
    ],
    answer: "C"
  },
  {
    id: "q581",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 22-year-old man takes part in a study of cardiac function. During cardiac catheterization, pressures in the left ventricle, the aorta, and the left atrium are recorded at the same time. Pressures during one cardiac cycle are shown. At which labeled point does the mitral valve open?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "D",
    media: { src: "img/q581-cardiac-pressures.svg", alt: "A graph of pressure in mm Hg against time in seconds over one cardiac cycle with three curves, identified in a key as left ventricle, aorta, and left atrium. Four dots on the curves are labeled A, B, C, and D." }
  },
  {
    id: "q582",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 52-year-old woman comes to the office because of a 6-month history of fatigue and muscle weakness. She has passed two kidney stones during the past 2 years. She has had dry eyes and a dry mouth for 3 years. She takes no medications. Temperature is 37.0°C (98.6°F), pulse is 80/min, respirations are 20/min, and blood pressure is 118/74 mm Hg. Physical examination shows dry oral mucosa and mild weakness of the proximal muscles of all four extremities. Laboratory studies show:\n\nSerum Na⁺: 138 mEq/L\nSerum K⁺: 3.0 mEq/L\nSerum Cl⁻: 114 mEq/L\nSerum HCO₃⁻: 14 mEq/L\nSerum creatinine: 0.9 mg/dL\nArterial pH: 7.30\nUrine pH: 6.9\n\nUltrasonography shows calcifications in the medulla of both kidneys. Impairment of which of the following processes best explains this patient's laboratory findings?",
    options: [
      { label: "A", text: "Bicarbonate reabsorption by proximal tubular cells" },
      { label: "B", text: "Chloride reabsorption by thick ascending limb cells" },
      { label: "C", text: "Hydrogen ion secretion by α-intercalated cells" },
      { label: "D", text: "Potassium secretion by principal cells" },
      { label: "E", text: "Sodium reabsorption by distal convoluted tubular cells" }
    ],
    answer: "C"
  },
  {
    id: "q583",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "pharmacology"],
    stem: "A 71-year-old woman who is hospitalized for cellulitis of the leg with Staphylococcus aureus bacteremia develops fever and rash on the ninth day of intravenous nafcillin therapy. She has received no contrast material or nonsteroidal anti-inflammatory drugs. Temperature is 38.4°C (101.1°F), pulse is 92/min, respirations are 16/min, and blood pressure is 128/76 mm Hg. Blood pressure has not changed since admission. Examination shows a diffuse, blanching, red maculopapular rash on the trunk; the cellulitis is improving. Serum creatinine concentration was 0.8 mg/dL on admission and is 2.9 mg/dL today. Eosinophils make up 12% of leukocytes. Urinalysis shows 1+ protein, 20 to 30 leukocytes/hpf, leukocyte casts, and no erythrocyte casts; a stain of the sediment shows eosinophils. Which of the following is the most likely explanation for the increase in this patient's serum creatinine concentration?",
    options: [
      { label: "A", text: "Acute interstitial nephritis" },
      { label: "B", text: "Acute tubular necrosis" },
      { label: "C", text: "Membranous nephropathy" },
      { label: "D", text: "Postinfectious glomerulonephritis" },
      { label: "E", text: "Prerenal azotemia" }
    ],
    answer: "A"
  },
  {
    id: "q584",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "Twelve healthy adult volunteers take part in a study of the control of breathing. While at rest, each volunteer breathes a series of gas mixtures containing increasing concentrations of carbon dioxide, which raise the arterial PCO₂ step by step, and minute ventilation is measured at each step. The measurements are repeated 1 hour after administration of a single dose of a drug. Results for one volunteer are shown. The drug most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of μ-opioid receptors" },
      { label: "B", text: "Antagonism of adenosine receptors" },
      { label: "C", text: "Antagonism of μ-opioid receptors" },
      { label: "D", text: "Inhibition of carbonic anhydrase" },
      { label: "E", text: "Stimulation of progesterone receptors" },
      { label: "F", text: "Uncoupling of oxidative phosphorylation" }
    ],
    answer: "A",
    media: { src: "img/q584-ventilation-response.svg", alt: "A graph of minute ventilation in L/min against arterial PCO₂ in mm Hg with two straight lines identified in a key: a solid line, \"Before the drug\", and a dashed line, \"After the drug\"." }
  },
  {
    id: "q585",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A male newborn is evaluated in the delivery room because of severe respiratory distress and cyanosis immediately after delivery. He was born at term to a 22-year-old woman who received no prenatal care. He has nasal flaring and intercostal retractions and remains cyanotic despite supplemental oxygen. The abdomen is sunken. Breath sounds are absent over the left side of the chest, and heart sounds are loudest to the right of the sternum. He is intubated, and mechanical ventilation is begun. A chest x-ray shows air-filled loops of bowel in the left hemithorax and a mediastinum that is shifted to the right. This patient's condition most likely resulted from failure of which of the following during development?",
    options: [
      { label: "A", text: "Division of the foregut by the tracheoesophageal septum" },
      { label: "B", text: "Fusion of the pleuroperitoneal membranes" },
      { label: "C", text: "Obliteration of the processus vaginalis" },
      { label: "D", text: "Recanalization of the duodenum" },
      { label: "E", text: "Return of the midgut to the abdominal cavity" }
    ],
    answer: "B"
  },
  {
    id: "q586",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 38-year-old man comes to the office because of a 2-week history of fever, dry cough, chest tightness, and fatigue. Four weeks ago, he helped tear down an old chicken coop on a farm in southern Ohio. He has no history of serious illness and takes no medications. A test for HIV infection 1 month ago was negative. Temperature is 38.1°C (100.6°F), pulse is 92/min, respirations are 18/min, and blood pressure is 124/76 mm Hg. Scattered crackles are heard in both lungs. A chest x-ray shows patchy infiltrates in both lungs and enlarged hilar lymph nodes. Microscopic examination of bronchoalveolar lavage fluid shows macrophages that contain many small oval yeast cells. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Aspergillus fumigatus" },
      { label: "B", text: "Blastomyces dermatitidis" },
      { label: "C", text: "Coccidioides immitis" },
      { label: "D", text: "Cryptococcus neoformans" },
      { label: "E", text: "Histoplasma capsulatum" },
      { label: "F", text: "Mycobacterium tuberculosis" }
    ],
    answer: "E"
  },
  {
    id: "q587",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 72-year-old woman comes to the emergency department because of an 8-hour history of a painful lump in the right groin, nausea, and two episodes of vomiting. She has no history of serious illness and takes no medications. Temperature is 37.4°C (99.3°F), pulse is 104/min, respirations are 18/min, and blood pressure is 138/84 mm Hg. The abdomen is distended. A 3-cm, firm, tender mass is palpated in the right groin, below and lateral to the pubic tubercle; it cannot be reduced. A schematic drawing of the right groin, viewed from the front, is shown. Through which labeled site has the bowel most likely herniated?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" },
      { label: "F", text: "F" }
    ],
    answer: "E",
    media: { src: "img/q587-groin-region.svg", alt: "A schematic drawing of the right groin seen from the front, with the lateral side on the left and the medial side on the right. A band labeled inguinal ligament runs from the anterior superior iliac spine to the pubic tubercle, and three structures labeled nerve, artery, and vein pass beneath it in that order from lateral to medial. Six dots are labeled A through F: A and F lie above the band, and B, C, D, and E lie below it in order from lateral to medial." }
  },
  {
    id: "q588",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 46-year-old man comes to the office for a routine examination required for a life insurance policy. He feels well. He injected heroin in his twenties and has not used illicit drugs since then. He does not drink alcohol and takes no medications. Physical examination shows no abnormalities. Serum ALT activity is 96 U/L, and serum AST activity is 71 U/L. Hepatitis B surface antigen is negative, and antibody to hepatitis B surface antigen is positive. Antibody to hepatitis C virus is positive. Hepatitis C virus RNA is detected in serum and is detected again 6 months later. Which of the following properties of this virus best explains why the infection has persisted despite the patient's antibody response?",
    options: [
      { label: "A", text: "Antigenic variation of envelope glycoproteins" },
      { label: "B", text: "Integration of the viral genome into host DNA" },
      { label: "C", text: "Latent infection of B lymphocytes" },
      { label: "D", text: "Reassortment of genome segments" },
      { label: "E", text: "Secretion of excess noninfectious surface antigen" }
    ],
    answer: "A"
  },
  {
    id: "q589",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 46-year-old woman comes to the office for an annual examination. She has no symptoms. She has a 5-year history of type 2 diabetes mellitus and has hypertriglyceridemia. Her only medication is metformin. She does not drink alcohol. BMI is 36 kg/m². Temperature is 37.0°C (98.6°F), pulse is 76/min, respirations are 14/min, and blood pressure is 128/82 mm Hg. The liver edge is smooth and nontender and is palpated 2 cm below the right costal margin. There are no spider angiomata, and there is no jaundice. Results of laboratory studies are shown:\n\nSerum aspartate aminotransferase: 58 U/L\nSerum alanine aminotransferase: 84 U/L\nSerum alkaline phosphatase: 92 U/L\nSerum total bilirubin: 0.8 mg/dL\nSerum ferritin: 70 ng/mL\nHepatitis B surface antigen: negative\nAntibody to hepatitis C virus: negative\nAntinuclear antibody: negative\n\nUltrasonography of the abdomen shows diffusely increased echogenicity of the liver. A liver biopsy specimen is most likely to show which of the following?",
    options: [
      { label: "A", text: "Granulomatous destruction of bile ducts" },
      { label: "B", text: "Hepatocellular iron deposition" },
      { label: "C", text: "Interface hepatitis with plasma cells" },
      { label: "D", text: "Macrovesicular steatosis" },
      { label: "E", text: "Periodic acid-Schiff-positive cytoplasmic globules" }
    ],
    answer: "D"
  },
  {
    id: "q590",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "Five days after resection of the distal esophagus for adenocarcinoma, a 61-year-old man is evaluated in the hospital because of a change in the drainage from his chest tube. Two days ago, feeding through a jejunostomy tube was started with a standard formula that contains long-chain triglycerides. Since then, the chest tube drainage has increased to 600 mL/day and has turned milky. The triglyceride concentration of the pleural fluid is 480 mg/dL. The formula is changed to one in which the fat is medium-chain triglycerides. During the next 3 days, the drainage decreases and becomes clear. Compared with the fat in the original formula, the fat in the new formula is more likely to undergo which of the following?",
    options: [
      { label: "A", text: "Absorption into portal venous blood" },
      { label: "B", text: "Excretion in the stool" },
      { label: "C", text: "Incorporation into chylomicrons" },
      { label: "D", text: "Micelle formation with bile salts" },
      { label: "E", text: "Reesterification within enterocytes" }
    ],
    answer: "A"
  },
  {
    id: "q591",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology"],
    stem: "A 3-year-old boy is brought to the office by his mother because of a 6-month history of enlargement of the penis and growth of pubic hair. He was born at term after an uncomplicated pregnancy and takes no medications. He is at the 97th percentile for height. Blood pressure is 126/84 mm Hg, which is above the 95th percentile for his age and height. Physical examination shows an enlarged penis and sparse, dark pubic hair; each testis is 2 mL in volume. Serum K⁺ concentration is 3.1 mEq/L, and plasma renin activity is decreased. A diagram of adrenal steroid synthesis is shown. This patient most likely has a deficiency of the enzyme at which labeled step?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "D",
    media: { src: "img/q591-steroid-synthesis.svg", alt: "A flow diagram of adrenal steroid synthesis in which named steroids in boxes are joined by arrows that lead from cholesterol to aldosterone, cortisol, and testosterone. The letters A through E mark five of the conversion steps; B, C, and D each mark two arrows." }
  },
  {
    id: "q592",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 29-year-old primigravid woman at 28 weeks' gestation comes to the office for a routine prenatal visit. She feels well except for mild swelling of her ankles at the end of the day. Her pregnancy has been uncomplicated, and her only medication is a prenatal vitamin. Pulse is 88/min, and blood pressure is 104/62 mm Hg; before pregnancy, her pulse was 72/min and her blood pressure was 118/74 mm Hg. A grade 2/6 systolic murmur is heard along the left sternal border. Fundal height is appropriate for gestational age. Compared with before pregnancy, which of the following sets of changes is most likely in this patient?",
    optionHeaders: ["Cardiac Output", "Plasma Volume", "Systemic Vascular Resistance"],
    options: [
      { label: "A", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "B", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "C", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "D", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "E", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q593",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 66-year-old man comes to the office because of a 1-year history of difficulty getting and keeping an erection. He has a 12-year history of type 2 diabetes mellitus and has hypertension. His medications are metformin and lisinopril; he does not take nitrates. He has not had chest pain with exertion. Blood pressure is 132/80 mm Hg. Examination of the genitalia shows no abnormalities. Pedal pulses are decreased bilaterally. A morning serum testosterone concentration is within the reference range. Sildenafil is prescribed. This drug improves erectile function by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of adenylate cyclase" },
      { label: "B", text: "Blockade of α1-adrenergic receptors" },
      { label: "C", text: "Decreased degradation of cyclic GMP" },
      { label: "D", text: "Increased release of nitric oxide" },
      { label: "E", text: "Inhibition of 5α-reductase" }
    ],
    answer: "C"
  },
  {
    id: "q594",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 17-year-old boy is brought to the office by his father because he has not started puberty. He has never been able to smell. He has no history of serious illness and takes no medications. He is at the 60th percentile for height; his arm span is 6 cm greater than his height. Physical examination shows no facial, axillary, or pubic hair. Both testes are in the scrotum; each is 2 mL in volume. Serum testosterone concentration is 30 ng/dL (N=300–1000). Serum luteinizing hormone and follicle-stimulating hormone concentrations are decreased, and serum prolactin concentration is within the reference range. MRI of the brain shows a normal pituitary gland and absent olfactory bulbs. This patient's condition is most likely caused by failure of which of the following during embryonic development?",
    options: [
      { label: "A", text: "Descent of the testes into the scrotum" },
      { label: "B", text: "Differentiation of Leydig cells" },
      { label: "C", text: "Formation of the Rathke pouch" },
      { label: "D", text: "Migration of GnRH-secreting neurons" },
      { label: "E", text: "Regression of the paramesonephric ducts" }
    ],
    answer: "D"
  },
  {
    id: "q595",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "physiology"],
    stem: "A 68-year-old woman comes to the office because of a 3-week history of nausea, constipation, fatigue, and frequent urination. She has osteoporosis, for which she has taken a calcium and vitamin D supplement for 2 years. For the past 3 months, she has chewed 10 to 12 antacid tablets containing calcium carbonate each day because of heartburn. She takes no other medications. Temperature is 37.0°C (98.6°F), pulse is 96/min, respirations are 16/min, and blood pressure is 114/68 mm Hg. Physical examination shows dry mucous membranes and no other abnormalities. Laboratory studies show:\n\nSerum calcium: 13.1 mg/dL\nSerum phosphorus: 3.8 mg/dL\nSerum HCO₃⁻: 34 mEq/L\nSerum urea nitrogen: 38 mg/dL\nSerum creatinine: 1.9 mg/dL\nSerum parathyroid hormone: 6 pg/mL (N=10–65)\nSerum 25-hydroxyvitamin D: 34 ng/mL (N=30–100)\n\nHer serum creatinine concentration 1 year ago was 0.8 mg/dL. Serum parathyroid hormone-related protein is not detectable, and a chest x-ray shows no abnormalities. Which of the following is the most likely cause of this patient's hypercalcemia?",
    options: [
      { label: "A", text: "Humoral hypercalcemia of malignancy" },
      { label: "B", text: "Milk-alkali syndrome" },
      { label: "C", text: "Primary hyperparathyroidism" },
      { label: "D", text: "Sarcoidosis" },
      { label: "E", text: "Vitamin D toxicity" }
    ],
    answer: "B"
  },
  {
    id: "q596",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition"],
    stem: "An 8-month-old boy is brought to the office by his parents because of poor head control and floppiness since early infancy. He has also had episodes of rapid breathing and lethargy that are worse during minor illnesses. He cannot sit without support. Temperature is 37.0°C (98.6°F), pulse is 124/min, respirations are 32/min, and blood pressure is 88/56 mm Hg. Physical examination shows decreased muscle tone. Serum studies show a lactate concentration of 7.6 mmol/L (N=0.5–2.2), increased pyruvate and alanine concentrations, a glucose concentration of 82 mg/dL, and an ammonia concentration within the reference range. Cultured skin fibroblasts convert pyruvate to acetyl-CoA at 15% of the normal rate. Which of the following is the most appropriate dietary management of this patient's condition?",
    options: [
      { label: "A", text: "Fructose-free diet" },
      { label: "B", text: "Gluten-free diet" },
      { label: "C", text: "High-carbohydrate, low-fat diet" },
      { label: "D", text: "Lactose-free diet" },
      { label: "E", text: "Leucine-restricted diet" },
      { label: "F", text: "Low-carbohydrate, high-fat diet" }
    ],
    answer: "F"
  },
  {
    id: "q597",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 25-year-old man participates as a healthy volunteer in a study of cardiovascular drugs. He takes no medications. While he is resting in the supine position, he receives a 5-minute intravenous infusion of drug X. Arterial blood pressure and heart rate before, during, and after the infusion are shown. Drug X most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of α- and β-adrenergic receptors" },
      { label: "B", text: "Activation of α1- and β1-adrenergic receptors" },
      { label: "C", text: "Activation of α1-adrenergic receptors" },
      { label: "D", text: "Activation of β1- and β2-adrenergic receptors" },
      { label: "E", text: "Blockade of muscarinic receptors" }
    ],
    answer: "D",
    media: { src: "img/q597-infusion-response.svg", alt: "Two graphs over 10 minutes with a bar marking an infusion of drug X from minute 3 to minute 8. The upper graph plots systolic and diastolic blood pressure in mm Hg, and the lower graph plots heart rate per minute." }
  },
  {
    id: "q598",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "microbiology"],
    stem: "A 68-year-old woman comes to the office for a follow-up examination 4 days after she began oral ciprofloxacin for pyelonephritis. A urine culture obtained before treatment grew Escherichia coli that was susceptible to ciprofloxacin. She still has fever and right flank pain. She says that she has taken every dose of the antibiotic, each one together with her iron tablet, a multivitamin with minerals, and a glass of milk \"to protect my stomach.\" Temperature is 38.6°C (101.5°F), pulse is 96/min, respirations are 16/min, and blood pressure is 128/76 mm Hg. Physical examination shows tenderness at the right costovertebral angle. A repeat urine culture grows the same organism, which is still susceptible to ciprofloxacin. Which of the following best explains the failure of treatment?",
    options: [
      { label: "A", text: "Acquisition of plasmid-mediated resistance" },
      { label: "B", text: "Chelation of the drug by polyvalent cations" },
      { label: "C", text: "Displacement of the drug from plasma proteins" },
      { label: "D", text: "Inactivation of the drug by gastric acid" },
      { label: "E", text: "Induction of hepatic drug metabolism" }
    ],
    answer: "B"
  },
  {
    id: "q599",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 10-month-old girl is brought to the office by her mother because of a rash that appeared yesterday, on the fourth day of an illness that began abruptly with fever. On the second day of the illness, she had one brief generalized seizure. She has continued to play and feed well throughout the illness. She has not had cough, runny nose, or red eyes. Immunizations are up to date for her age. Her mother's record of her temperature is shown. Today, the patient is alert and playful. Temperature is 36.9°C (98.4°F). Physical examination shows blanching, pink macules and papules on the trunk and neck and a few on the upper arms. There are no lesions in the mouth, and the conjunctivae are clear. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Erythema infectiosum" },
      { label: "B", text: "Measles" },
      { label: "C", text: "Roseola infantum" },
      { label: "D", text: "Rubella" },
      { label: "E", text: "Scarlet fever" }
    ],
    answer: "C",
    media: { src: "img/q599-temperature-chart.svg", alt: "A line graph of temperature in degrees Celsius recorded twice a day over 5 days of illness, with an arrow labeled \"Rash first seen\" pointing to one of the recorded values." }
  },
  {
    id: "q600",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A hospital laboratory evaluates a new point-of-care glucose meter. A control solution with a known glucose concentration of 100 mg/dL is measured 10 times with the meter. The results range from 76 to 124 mg/dL, and their mean is 100 mg/dL. Ten measurements of the same solution with the central laboratory analyzer range from 98 to 102 mg/dL. Four patterns of repeated measurement are shown; the center of each target represents the true value. Which of the following labeled patterns best represents the performance of this meter?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" }
    ],
    answer: "C",
    media: { src: "img/q600-targets.svg", alt: "Four targets labeled A through D, each made of concentric rings with a cross at the center and 10 dots marking repeated measurements arranged in a different pattern." }
  },
  {
    id: "q601",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A study is conducted to determine whether use of a thiazide diuretic is associated with the development of gout. A total of 1000 adults with hypertension who have never had gout are enrolled and followed for 10 years. Of the 400 participants who take a thiazide diuretic, 60 develop gout. Of the 600 participants who do not take a thiazide diuretic, 30 develop gout. Which of the following is the relative risk of gout in participants who take a thiazide diuretic compared with those who do not?",
    options: [
      { label: "A", text: "0.33" },
      { label: "B", text: "2.00" },
      { label: "C", text: "3.00" },
      { label: "D", text: "3.35" },
      { label: "E", text: "10.00" }
    ],
    answer: "C"
  },
  {
    id: "q602",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 34-year-old man was declared dead by neurologic criteria 1 hour ago in the intensive care unit, where he had been admitted after a motorcycle collision. The physician has explained to his wife that he has died. He had not registered as an organ donor. His wife says, \"He was always the first to help anybody. Is there some way he can still help someone?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Because he never registered as a donor, donation is not possible now. I am sorry, but that was a decision he had to make for himself while he was alive.\"" },
      { label: "B", text: "\"Have you thought about which of his organs you would be willing to give? If you tell me now, I can write your wishes in his record before you leave the unit.\"" },
      { label: "C", text: "\"I can't discuss that with you; it would be a conflict of interest for me. You could look for information about donation online when you feel ready.\"" },
      { label: "D", text: "\"It sounds as though helping people meant a lot to him. There are people who specialize in talking with families about donation. May I ask them to meet with you?\"" },
      { label: "E", text: "\"Yes, he was young and healthy, so his organs will certainly be accepted. I will call the transplant surgeons right now so that they can start making their plans.\"" }
    ],
    answer: "D"
  },
  {
    id: "q603",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A resident physician who is finishing a 13-hour shift signs out eight patients to the night resident at 7 PM. One of the patients is a 78-year-old woman who was admitted this afternoon because of pneumonia and has required supplemental oxygen. About this patient, the departing resident says, \"She's fine. Nothing to do tonight.\" Which of the following is the most appropriate response by the night resident?",
    options: [
      { label: "A", text: "\"Fine. I'll look at her chart later if the nurses call me. Let's go on to the next patient so that you can get out of here and get some sleep.\"" },
      { label: "B", text: "\"I know it has been a long day. Before you go, what do you think is most likely to go wrong with her tonight, and what should I do if it does?\"" },
      { label: "C", text: "\"If anything happens to her tonight, it will be on you. I am not taking responsibility for a patient I have been told nothing about.\"" },
      { label: "D", text: "\"That is not a proper sign-out, and I will have to tell the chief resident. We are expected to go through every patient in the same detail.\"" },
      { label: "E", text: "\"You look exhausted. Go home, and I'll work it out myself. I can read her admission note and the nursing record once I have seen the other patients.\"" }
    ],
    answer: "B"
  },
  {
    id: "q604",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A family physician is attending a neighborhood barbecue. A neighbor whom she has known for years, and who is not her patient, says to her, \"My back went out again moving boxes, and my own doctor can't see me until next week. Could you write me a few of those oxycodone pills to get me through?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Back pain usually gets better by itself, so you don't need anything. Just keep moving, and you will be back to normal before your appointment comes around.\"" },
      { label: "B", text: "\"I'm sorry you're hurting. I can do it this once, but please keep it between us until you see your own doctor next week.\"" },
      { label: "C", text: "\"Opioids are dangerous, and you shouldn't be asking me for them. A great many people become dependent after taking them for a problem just like yours.\"" },
      { label: "D", text: "\"That sounds miserable, and I'm sorry you're hurting. I can't prescribe for you because I'm not your doctor, but can we work out how to get you seen sooner?\"" },
      { label: "E", text: "\"You should go to the emergency department if it is that bad. They can examine you there and decide whether you need something that strong.\"" }
    ],
    answer: "D"
  },
  {
    id: "q605",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 14-year-old boy is brought to the office by his father for an examination before the soccer season. He is embarrassed by a tender swelling under each nipple that he first noticed 2 months ago. He takes no medications and does not use drugs or dietary supplements. He has grown 8 cm in the past year. Vital signs are within normal limits. Physical examination shows a firm, mobile, tender disc of tissue 2 cm in diameter beneath each areola; there is no nipple discharge. Sexual maturity rating is 3 for pubic hair development. Each testis is firm, smooth, and 12 mL in volume. Which of the following is the most likely explanation for this patient's breast findings?",
    options: [
      { label: "A", text: "Klinefelter syndrome" },
      { label: "B", text: "Leydig cell tumor" },
      { label: "C", text: "Normal pubertal development" },
      { label: "D", text: "Prolactin-secreting adenoma" }
    ],
    answer: "C"
  },
  {
    id: "q606",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "microbiology"],
    stem: "A 34-year-old man comes to the clinic for a follow-up examination 6 weeks after he began taking tenofovir alafenamide, emtricitabine, and dolutegravir for newly diagnosed HIV-1 infection. He feels well and has not missed any doses. Before treatment, his plasma HIV RNA concentration was 84,000 copies/mL; today, it is undetectable. Dolutegravir most directly prevents which of the following steps in the replication of this virus?",
    options: [
      { label: "A", text: "Binding of gp120 to the CCR5 coreceptor" },
      { label: "B", text: "Cleavage of the Gag-Pol polyprotein" },
      { label: "C", text: "Fusion of the viral envelope with the cell membrane" },
      { label: "D", text: "Integration of viral DNA into the host genome" },
      { label: "E", text: "Synthesis of DNA from viral RNA" }
    ],
    answer: "D"
  },
  {
    id: "q607",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 46-year-old man is admitted to the hospital because of a 3-day history of decreased urine output and tenderness over his transplanted kidney. He received a kidney from a deceased donor 4 months ago because of IgA nephropathy. He ran out of tacrolimus and mycophenolate 3 weeks ago and did not refill the prescriptions. Temperature is 37.8°C (100.0°F), and blood pressure is 152/94 mm Hg. Abdominal examination shows an enlarged, tender graft in the right iliac fossa. Serum creatinine concentration is 2.9 mg/dL; it was 1.3 mg/dL 1 month ago. A biopsy specimen of the graft shows a dense interstitial infiltrate of mononuclear cells, with lymphocytes within the tubular epithelium and beneath the arterial endothelium. Staining of the peritubular capillaries for C4d is negative, and no antibodies against donor antigens are found in his serum. Which of the following best describes the mechanism of this patient's graft injury?",
    options: [
      { label: "A", text: "Antibody-mediated activation of complement on graft endothelium" },
      { label: "B", text: "Deposition of circulating immune complexes in glomeruli" },
      { label: "C", text: "Donor T-lymphocyte attack on recipient tissues" },
      { label: "D", text: "Preformed antibodies against donor blood group antigens" },
      { label: "E", text: "Recipient T-lymphocyte recognition of donor MHC molecules" }
    ],
    answer: "E"
  },
  {
    id: "q608",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "genetics"],
    stem: "A 68-year-old man is brought to the emergency department 40 minutes after the onset of crushing substernal chest pain. Three weeks ago, a drug-eluting stent was placed in his left anterior descending coronary artery. He has taken aspirin and clopidogrel every day since then; his wife fills a weekly pill organizer, and no pills have been left over. Pulse is 104/min, and blood pressure is 146/88 mm Hg. ECG shows ST-segment elevation in leads V2 through V4. Coronary angiography shows a thrombus within the stent. Genetic testing later shows that he is homozygous for a loss-of-function allele of CYP2C19. Which of the following best explains the failure of this patient's antiplatelet therapy?",
    options: [
      { label: "A", text: "Decreased activation of a prodrug" },
      { label: "B", text: "Decreased affinity of the drug for its platelet receptor" },
      { label: "C", text: "Decreased hepatic clearance of the active drug" },
      { label: "D", text: "Decreased inhibition of platelet cyclooxygenase" },
      { label: "E", text: "Decreased intestinal absorption of the drug" }
    ],
    answer: "A"
  },
  {
    id: "q609",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "immunology"],
    stem: "An investigator is studying the immune response to vaccination. A biopsy specimen of an axillary lymph node is obtained from a healthy 24-year-old volunteer 10 days after he received a tetanus toxoid booster in the arm on the same side. A drawing of a section of the lymph node is shown. In which of the labeled regions are B lymphocytes most likely undergoing affinity maturation?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" },
      { label: "F", text: "F" }
    ],
    answer: "B",
    media: { src: "img/q609-lymph-node.svg", alt: "A drawing of a bean-shaped section of a lymph node cut through the indentation on one side, with vessels entering at several points around its surface. Six regions within the node are marked with the letters A through F." }
  },
  {
    id: "q610",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 67-year-old woman is admitted to the hospital because of a 1-week history of increasing fatigue, shortness of breath when she climbs stairs, and yellowing of her eyes. Chronic lymphocytic leukemia was diagnosed 2 years ago and has not required treatment. She takes no medications. She has never received a blood transfusion. There is no family history of anemia. Temperature is 37.1°C (98.8°F), pulse is 108/min, respirations are 18/min, and blood pressure is 118/70 mm Hg. Physical examination shows scleral icterus; the tip of the spleen is palpated 3 cm below the left costal margin. Results of laboratory studies are shown:\n\nHemoglobin: 7.4 g/dL\nMean corpuscular volume: 104 μm³\nReticulocyte count: 14%\nLeukocyte count: 38,000/mm³\nPlatelet count: 190,000/mm³\nSerum total bilirubin: 4.2 mg/dL\nSerum direct bilirubin: 0.4 mg/dL\nSerum lactate dehydrogenase: 640 U/L\nSerum haptoglobin: <10 mg/dL (N=30–200)\n\nA peripheral blood smear shows many small, round erythrocytes without central pallor and many large, bluish erythrocytes, as well as numerous small, mature lymphocytes. Which of the following is most likely to be found on further testing of this patient's erythrocytes?",
    options: [
      { label: "A", text: "Absence of surface CD55 and CD59" },
      { label: "B", text: "Decreased glucose-6-phosphate dehydrogenase activity" },
      { label: "C", text: "Decreased pyruvate kinase activity" },
      { label: "D", text: "IgG bound to the cell surface" },
      { label: "E", text: "Spectrin deficiency in the membrane skeleton" }
    ],
    answer: "D"
  },
  {
    id: "q611",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "physiology"],
    stem: "A 38-year-old man is brought to the emergency department by his wife because of a 4-day history of nausea, loose stools, a worsening coarse tremor of both hands, and unsteadiness. He has bipolar I disorder that has been well controlled for 5 years with lithium at an unchanged dose; his serum lithium concentration was 0.8 mEq/L 3 months ago. Three weeks ago, to \"get healthy,\" he began a strict low-sodium diet and started running long distances every day in hot weather. He takes no other medications. Temperature is 37.0°C (98.6°F), pulse is 96/min, and blood pressure is 104/64 mm Hg. Physical examination shows dry mucous membranes, a coarse tremor of the outstretched hands, brisk deep tendon reflexes, and a wide-based gait. Laboratory studies show:\n\nSerum Na⁺: 138 mEq/L\nSerum K⁺: 4.2 mEq/L\nSerum urea nitrogen: 28 mg/dL\nSerum creatinine: 1.3 mg/dL\nSerum lithium: 2.2 mEq/L (N=0.6–1.2)\n\nWhich of the following best explains the increase in this patient's serum lithium concentration?",
    options: [
      { label: "A", text: "Decreased distal tubular secretion" },
      { label: "B", text: "Decreased hepatic metabolism" },
      { label: "C", text: "Displacement from plasma protein binding sites" },
      { label: "D", text: "Increased intestinal absorption" },
      { label: "E", text: "Increased proximal tubular reabsorption" }
    ],
    answer: "E"
  },
  {
    id: "q612",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 26-year-old woman comes to the office because of a 5-day history of double vision and unsteadiness. She has had focal seizures since a head injury at the age of 19 years. Phenytoin was started at 200 mg daily and was later increased to 300 mg daily. After she had a seizure 3 weeks ago, her daily dose was increased from 300 mg to 400 mg. She takes no other medications. Physical examination shows horizontal nystagmus on lateral gaze to both sides and a wide-based gait. Her steady-state serum phenytoin concentrations at the three daily doses she has taken are shown. Which of the following best explains the relationship shown?",
    options: [
      { label: "A", text: "Enterohepatic recirculation" },
      { label: "B", text: "Induction of hepatic enzymes" },
      { label: "C", text: "Reduced glomerular filtration" },
      { label: "D", text: "Saturation of albumin binding sites" },
      { label: "E", text: "Saturation of hepatic enzymes" }
    ],
    answer: "E",
    media: { src: "img/q612-dose-concentration.svg", alt: "A graph with daily dose in milligrams on the horizontal axis and steady-state serum concentration in micrograms per milliliter on the vertical axis. Three points, at daily doses of 200, 300, and 400 mg, are joined by a curve that bends upward." }
  },
  {
    id: "q613",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 41-year-old transgender man comes to the office because of a 2-week history of low back pain that shoots down the outer side of his left leg to the top of the foot. It began when he lifted a sofa at work. His only medication is testosterone. Vital signs are within normal limits. Strength is 4/5 in left great toe extension, ankle dorsiflexion, foot inversion, and hip abduction. Pinprick sensation is decreased over the top of the left foot and the first web space. Knee and ankle reflexes are 2+ bilaterally. Raising the straightened left leg to 40 degrees reproduces the pain. Compression of which of the following nerve roots is the most likely cause of these findings?",
    options: [
      { label: "A", text: "L3" },
      { label: "B", text: "L4" },
      { label: "C", text: "L5" },
      { label: "D", text: "S1" },
      { label: "E", text: "S2" }
    ],
    answer: "C"
  },
  {
    id: "q614",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 26-year-old woman is brought to the emergency department by her roommate because she awoke this morning unable to move her right leg. Yesterday evening, she learned that she had failed the bar examination and argued with her mother by telephone. There is no history of injury or psychiatric illness. She takes no medications and does not use illicit drugs. She appears frightened and asks several times whether she will walk again. Vital signs are within normal limits. While supine, she cannot raise her right leg or press her right heel into the bed when asked. When she flexes her left hip against resistance, the physician's hand under her right heel feels strong downward pressure. Muscle bulk and tone are normal. Deep tendon reflexes are 2+ and symmetric, plantar responses are flexor, and sensation is intact. MRI of the brain and spine shows no abnormalities. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Conversion disorder" },
      { label: "B", text: "Factitious disorder" },
      { label: "C", text: "Illness anxiety disorder" },
      { label: "D", text: "Malingering" },
      { label: "E", text: "Somatic symptom disorder" }
    ],
    answer: "A"
  },
  {
    id: "q615",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 74-year-old man is brought to the Veterans Affairs clinic by his wife because of an 8-month history of increasing difficulty walking. He takes short, shuffling steps, and his feet seem \"stuck to the floor\" when he starts to walk. Over the same period, he has become forgetful, slow to answer questions, and uninterested in his woodworking. Blood pressure is 138/82 mm Hg. On neurologic examination, he stands with his feet wide apart, takes several attempts to start walking, and turns with many small steps. Arm swing is preserved, and muscle tone is normal. He scores 22 of 30 on the Mini-Mental State Examination. A CT scan of the head shows enlargement of the lateral and third ventricles out of proportion to the width of the cortical sulci. Which of the following is most likely to be found on further history?",
    options: [
      { label: "A", text: "Disinhibited social behavior" },
      { label: "B", text: "Resting tremor of one hand" },
      { label: "C", text: "Stepwise decline in function" },
      { label: "D", text: "Urinary incontinence" },
      { label: "E", text: "Visual hallucinations" }
    ],
    answer: "D"
  },
  {
    id: "q616",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "pathology"],
    stem: "A 16-year-old girl comes to the office after her right shoulder dislocated for the third time in 2 years, this time while reaching for a shelf. She bruises easily, and her cuts heal slowly. Her mother is \"double-jointed\" and has wide, thin scars. Her height and arm span are equal. Vital signs are within normal limits. The skin is velvety and not translucent; it can be lifted 4 cm from the side of the neck and springs back when released. Wide, paper-thin scars cover both knees and shins. Each thumb bends back to touch the forearm, and the fingers extend beyond 90 degrees. Cardiac and eye examinations show no abnormalities. This patient most likely has a defect in which of the following proteins?",
    options: [
      { label: "A", text: "Elastin" },
      { label: "B", text: "Fibrillin-1" },
      { label: "C", text: "Type I collagen" },
      { label: "D", text: "Type III collagen" },
      { label: "E", text: "Type V collagen" }
    ],
    answer: "E"
  },
  {
    id: "q617",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 17-year-old girl is brought to the emergency department 2 hours after she injured her right knee during a soccer match. She turned sharply to change direction without being touched, felt a \"pop,\" and the knee gave way. The knee is swollen. With the knee flexed 25 degrees, the tibia can be drawn forward on the femur much farther than on the left; there is no laxity when the knee is stressed from either side. A drawing of the flexed right knee, seen from the front with the patella removed, is shown. Which of the labeled structures is most likely injured?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "D",
    media: { src: "img/q617-knee.svg", alt: "A line drawing of a flexed knee seen from the front with the kneecap removed, showing the ends of the femur, tibia, and fibula and the structures within and beside the joint. Five structures are marked with the letters A through E." }
  },
  {
    id: "q618",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition"],
    stem: "An 11-month-old girl is brought to the office by her mother because her skin has looked yellow for 3 weeks. She feeds eagerly, is active, and is growing along the 60th percentile. Vital signs are within normal limits. The skin is yellow-orange, most marked on the palms, the soles, the tip of the nose, and the nasolabial folds. The sclerae are white. The liver and spleen are not enlarged. Serum total bilirubin concentration is 0.5 mg/dL. Which of the following is most likely to be found on further history?",
    options: [
      { label: "A", text: "Clay-colored stools" },
      { label: "B", text: "Constipation and prolonged sleeping" },
      { label: "C", text: "Daily servings of carrots" },
      { label: "D", text: "Family history of splenectomy" }
    ],
    answer: "C"
  },
  {
    id: "q619",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 71-year-old woman comes to the office for a follow-up examination 6 weeks after amlodipine was started for hypertension. Both ankles now swell by evening and are back to their usual size each morning. She has not had shortness of breath and sleeps flat on one pillow. Her only other medication is atorvastatin. Her weight is unchanged from 6 weeks ago. Pulse is 76/min, and blood pressure is 132/78 mm Hg; it was 164/92 mm Hg 6 weeks ago. Jugular venous pressure is not increased, the lungs are clear, and there is 2+ pitting edema of both ankles without calf tenderness. Serum creatinine and albumin concentrations are within the reference ranges, and urinalysis shows no protein. Which of the following best explains this patient's edema?",
    options: [
      { label: "A", text: "Decreased plasma oncotic pressure" },
      { label: "B", text: "Dilation of postcapillary venules" },
      { label: "C", text: "Dilation of precapillary arterioles" },
      { label: "D", text: "Increased central venous pressure" },
      { label: "E", text: "Renal retention of sodium and water" }
    ],
    answer: "C"
  },
  {
    id: "q620",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 58-year-old man is brought to the emergency department 1 hour after the onset of crushing substernal chest pain, nausea, and sweating while mowing his lawn. He has hypertension and has smoked one pack of cigarettes daily for 30 years. Temperature is 36.9°C (98.4°F), pulse is 46/min, respirations are 20/min, and blood pressure is 86/54 mm Hg. The jugular veins are distended, and the lungs are clear. ECG shows sinus bradycardia and ST-segment elevation in leads II, III, and aVF, greatest in lead III, and in right-sided lead V4R. A drawing of the coronary arteries, seen from the front, is shown. Occlusion at which of the labeled sites is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "A",
    media: { src: "img/q620-coronary-arteries.svg", alt: "A line drawing of the front of the heart showing the coronary arteries and their branches. Five sites along the arteries are marked with the letters A through E." }
  },
  {
    id: "q621",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 27-year-old man comes to the emergency department because of a 2-day history of sharp pain in the center of his chest that spreads to the top of his left shoulder. The pain is worse when he breathes in deeply or lies flat and eases when he sits up and leans forward. He had a cold 10 days ago. Temperature is 37.9°C (100.2°F), pulse is 98/min, respirations are 18/min, and blood pressure is 122/76 mm Hg. ECG shows upward-concave ST-segment elevation in most limb and precordial leads with depression of the PR segment. Serum troponin I concentration is within the reference range. Which of the following is most likely to be heard on auscultation of this patient's chest?",
    options: [
      { label: "A", text: "Early diastolic murmur at the left sternal border" },
      { label: "B", text: "Fourth heart sound at the apex" },
      { label: "C", text: "Holosystolic murmur at the apex" },
      { label: "D", text: "Midsystolic click with a late systolic murmur" },
      { label: "E", text: "Scratchy sound in systole and diastole" }
    ],
    answer: "E"
  },
  {
    id: "q622",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 66-year-old man comes to the office because of a 3-year history of progressive shortness of breath on exertion. He has smoked one pack of cigarettes daily for 45 years. Examination shows a barrel-shaped chest. The relationship between lung volume and transpulmonary pressure, measured with no airflow, in this patient and in a healthy person of the same size is shown. Which of the following best explains the difference between the two curves?",
    options: [
      { label: "A", text: "Decreased lung elastic recoil" },
      { label: "B", text: "Decreased surfactant production" },
      { label: "C", text: "Increased airway resistance" },
      { label: "D", text: "Thickened alveolar interstitium" }
    ],
    answer: "A",
    media: { src: "img/q622-lung-pressure-volume.svg", alt: "A graph of lung volume in liters on the vertical axis against transpulmonary pressure in centimeters of water on the horizontal axis. A solid curve labeled Patient lies above a dashed curve labeled Healthy person at every pressure and rises more steeply at low pressures." }
  },
  {
    id: "q623",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "pharmacology"],
    stem: "A 52-year-old woman comes to the office because of a 3-month history of cough and a 5-kg (11-lb) weight loss. She has been deaf since childhood and communicates with the physician through a sign language interpreter. She has never smoked. A CT scan of the chest and abdomen shows a 3-cm mass at the periphery of the right upper lobe and two lesions in the liver. A biopsy specimen of the lung mass shows malignant cells forming glands that contain mucin. Molecular testing of the tumor shows a deletion in exon 19 of the gene for the epidermal growth factor receptor, and osimertinib is started. Which of the following best describes the mechanism of action of this drug?",
    options: [
      { label: "A", text: "Antibody binding to an extracellular receptor domain" },
      { label: "B", text: "Cross-linking of DNA strands" },
      { label: "C", text: "Inhibition of a receptor tyrosine kinase" },
      { label: "D", text: "Inhibition of microtubule depolymerization" },
      { label: "E", text: "Neutralization of a circulating growth factor" }
    ],
    answer: "C"
  },
  {
    id: "q624",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology", "nutrition"],
    stem: "A 72-year-old man is brought to the emergency department because of a 2-day history of muscle weakness and palpitations. He has had difficulty rising from a chair and climbing stairs. He has heart failure with a reduced ejection fraction, treated with lisinopril, carvedilol, and furosemide; 2 months ago, a fourth drug was added to decrease his risk of death from heart failure. Since then, both breasts have become tender. He takes all of his medications as prescribed. Two weeks ago, after a dietitian advised him to eat less sodium, he replaced table salt with a \"salt substitute,\" which he uses freely at every meal. Pulse is 58/min, and blood pressure is 118/70 mm Hg. Muscle strength is 4/5 in the proximal muscles of all four limbs. Laboratory studies show:\n\nSerum Na⁺: 135 mEq/L\nSerum K⁺: 6.6 mEq/L\nSerum Cl⁻: 103 mEq/L\nSerum HCO₃⁻: 21 mEq/L\nSerum urea nitrogen: 30 mg/dL\nSerum creatinine: 1.5 mg/dL\n\nECG shows tall, peaked T waves. Which of the following actions of the drug added 2 months ago contributed most to this patient's laboratory findings?",
    options: [
      { label: "A", text: "Blockade of androgen receptors" },
      { label: "B", text: "Blockade of luminal epithelial sodium channels" },
      { label: "C", text: "Blockade of mineralocorticoid receptors" },
      { label: "D", text: "Inhibition of Na⁺–Cl⁻ cotransport" },
      { label: "E", text: "Inhibition of Na⁺–K⁺–2Cl⁻ cotransport" }
    ],
    answer: "C"
  },
  {
    id: "q625",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics", "histology-cell-biology"],
    stem: "A 13-year-old boy is brought to the office by his mother because of his third episode of red-brown urine in the past year. Each episode began 1 or 2 days after a cold. He has not had pain with urination or swelling of his face or legs. His teacher reports that he often does not hear instructions in class. He takes no medications. A maternal uncle began dialysis at the age of 26 years and wears hearing aids. Blood pressure is 104/66 mm Hg. Slit-lamp examination shows a conical protrusion of the anterior surface of each lens. Urinalysis shows 3+ blood, 1+ protein, and dysmorphic erythrocytes. Serum C3 concentration is within the reference range. Audiometry shows high-frequency sensorineural hearing loss in both ears. Electron microscopy of a kidney biopsy specimen is most likely to show which of the following?",
    options: [
      { label: "A", text: "Effacement of podocyte foot processes" },
      { label: "B", text: "Mesangial electron-dense deposits" },
      { label: "C", text: "Splitting of the lamina densa" },
      { label: "D", text: "Subendothelial electron-dense deposits" },
      { label: "E", text: "Subepithelial electron-dense humps" }
    ],
    answer: "C"
  },
  {
    id: "q626",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 31-year-old man is brought to the emergency department 15 minutes after being stabbed in the right fourth intercostal space at the anterior axillary line. He is increasingly short of breath. Pulse is 136/min, respirations are 34/min, and blood pressure is 76/48 mm Hg. Pulse oximetry on room air shows an oxygen saturation of 82%. The neck veins are distended. Breath sounds are absent over the right side of the chest, which is hyperresonant to percussion. Which of the following additional findings is most likely on examination?",
    options: [
      { label: "A", text: "Muffled heart sounds" },
      { label: "B", text: "Paradoxical chest wall movement" },
      { label: "C", text: "Trachea shifted to the left" },
      { label: "D", text: "Trachea shifted to the right" }
    ],
    answer: "C"
  },
  {
    id: "q627",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 54-year-old woman comes to the office because of a 3-month history of itching, pale bulky stools that float, and easy bruising. The itching is worse at night. She has had two nosebleeds this week. She has not had fever or abdominal pain. Primary biliary cholangitis was diagnosed 6 years ago. Her only medication is ursodiol. There is no family history of bleeding disorders. She eats a varied diet and does not drink alcohol. Physical examination shows jaundice, scratch marks on the arms and back, and several bruises on the forearms. A firm liver edge is palpated 3 cm below the right costal margin. There is no ascites or asterixis. Laboratory studies show:\n\nPlatelet count: 250,000/mm³\nProthrombin time: 22 sec (INR=2.0)\nSerum total bilirubin: 7.8 mg/dL\nSerum direct bilirubin: 6.4 mg/dL\nSerum alkaline phosphatase: 640 U/L\nSerum albumin: 4.1 g/dL\n\nThe day after intravenous administration of vitamin K, her prothrombin time is 12 seconds. Which of the following best explains this patient's prolonged prothrombin time before treatment?",
    options: [
      { label: "A", text: "Consumption of clotting factors" },
      { label: "B", text: "Impaired micelle formation" },
      { label: "C", text: "Inhibition of epoxide reductase" },
      { label: "D", text: "Loss of intestinal bacteria" },
      { label: "E", text: "Reduced hepatic protein synthesis" }
    ],
    answer: "B"
  },
  {
    id: "q628",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "An investigator places a tube in the duodenum of healthy adult volunteers and infuses a solution for 30 minutes. The plasma concentration of one peptide hormone and one measure of pancreatic secretion are recorded every 10 minutes before, during, and after the infusion. Mean results are shown. The hormone measured is most likely secreted by which of the following cells?",
    options: [
      { label: "A", text: "Antral G cells" },
      { label: "B", text: "Duodenal I cells" },
      { label: "C", text: "Duodenal K cells" },
      { label: "D", text: "Duodenal S cells" },
      { label: "E", text: "Pancreatic δ cells" }
    ],
    answer: "D",
    media: { src: "img/q628-duodenal-infusion.svg", alt: "Two stacked line graphs share a horizontal axis of time from −20 to 60 minutes; a bar above them marks the acid infusion into the duodenum from 0 to 30 minutes. The upper graph plots plasma hormone concentration in pg/mL and the lower graph plots pancreatic bicarbonate output in mEq/h, each measured every 10 minutes." }
  },
  {
    id: "q629",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 10-month-old boy is brought to the emergency department by his parents because of a 10-hour history of sudden episodes of screaming and drawing his knees to his chest. The episodes last a few minutes and recur every 15 to 20 minutes; between them, he is quiet and listless. He has vomited three times, most recently green fluid. Last week, he had a runny nose and loose stools. Temperature is 37.4°C (99.3°F), pulse is 150/min, respirations are 32/min, and blood pressure is 88/52 mm Hg. An elongated, firm mass is palpated in the right upper quadrant, and the right lower quadrant feels empty. Which of the following is most likely to be found on further evaluation?",
    options: [
      { label: "A", text: "Blood and mucus in the stool" },
      { label: "B", text: "Explosive stool after rectal examination" },
      { label: "C", text: "Olive-shaped epigastric mass" },
      { label: "D", text: "Swelling in the inguinal canal" },
      { label: "E", text: "Umbilical discharge of stool" }
    ],
    answer: "A"
  },
  {
    id: "q630",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 31-year-old woman comes to the office for a routine examination 4 months after an uncomplicated vaginal delivery. She breast-feeds her son every 2 to 3 hours during the day and night and gives him no other food or drink. She has not had a menstrual period since delivery and has vaginal dryness. She eats few dairy foods and asks whether she needs extra calcium while she is nursing. Vital signs are within normal limits. A urine pregnancy test is negative. Compared with before her pregnancy, which of the following sets of changes is most likely in this patient?",
    optionHeaders: ["Serum Prolactin", "Serum Estradiol", "Bone Mineral Density"],
    options: [
      { label: "A", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "B", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "C", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "D", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "E", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] }
    ],
    answer: "B"
  },
  {
    id: "q631",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 68-year-old woman comes to the office because of a 3-week history of palpitations, feeling hot, and a 4-kg (9-lb) weight loss. She grew up in a mountain village and has had a painless, lumpy enlargement of the thyroid gland for 20 years. Six weeks ago, she began taking four tablets of dried kelp (seaweed) daily, which she bought to \"support the thyroid.\" She takes no other supplements or medications. Pulse is 118/min and irregularly irregular, and blood pressure is 148/70 mm Hg. The thyroid gland is enlarged with several nodules and is not tender. There is no proptosis and no skin change over the shins. Serum thyroid-stimulating hormone concentration is less than 0.01 μU/mL, free thyroxine concentration is 3.6 ng/dL, and serum thyroglobulin concentration is increased. Erythrocyte sedimentation rate is 8 mm/h, and antibodies to thyroid peroxidase and to the thyrotropin receptor are not detected. Doppler ultrasonography of the thyroid gland shows several nodules with increased blood flow. Which of the following best explains this patient's condition?",
    options: [
      { label: "A", text: "Autoantibodies that activate the thyrotropin receptor" },
      { label: "B", text: "Excess substrate for autonomous thyroid tissue" },
      { label: "C", text: "Inflammatory release of stored thyroid hormone" },
      { label: "D", text: "Pituitary adenoma that secretes thyrotropin" },
      { label: "E", text: "Thyroid hormone contained in the supplement" }
    ],
    answer: "B"
  },
  {
    id: "q632",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology"],
    stem: "A 29-year-old woman at 41 weeks' gestation is admitted to the hospital for induction of labor. Her pregnancy has been uncomplicated. An intravenous infusion of oxytocin is started, and within 1 hour she has strong uterine contractions every 3 minutes. This drug increases myometrial contraction by activating which of the following signaling pathways?",
    options: [
      { label: "A", text: "Adenylyl cyclase and cyclic AMP" },
      { label: "B", text: "Guanylyl cyclase and cyclic GMP" },
      { label: "C", text: "Janus kinase and STAT transcription factors" },
      { label: "D", text: "Phospholipase C and inositol trisphosphate" },
      { label: "E", text: "Receptor tyrosine kinase and Ras protein" }
    ],
    answer: "D"
  },
  {
    id: "q633",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 15-year-old boy is brought to the emergency department 3 hours after sudden, severe pain in the left side of the scrotum woke him from sleep. He has vomited twice. He has not had fever, pain with urination, urethral discharge, or injury to the scrotum. He has never been sexually active. Temperature is 37.0°C (98.6°F), and pulse is 104/min. The left side of the scrotum is swollen and red. The left testis lies higher than the right with its long axis horizontal and is exquisitely tender. Which of the following is most likely to be found on further examination?",
    options: [
      { label: "A", text: "Absent cremasteric reflex" },
      { label: "B", text: "Blue nodule at the upper pole of the testis" },
      { label: "C", text: "Relief of pain when the scrotum is lifted" },
      { label: "D", text: "Scrotal mass that enlarges on standing" },
      { label: "E", text: "Swelling that transilluminates brightly" }
    ],
    answer: "A"
  },
  {
    id: "q634",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 2-day-old boy is examined in the newborn nursery. He was born at 38 weeks' gestation to a 26-year-old woman who works at a child care center. At 14 weeks' gestation, she had fever and fatigue that lasted 1 week. His birth weight was 2300 g (5 lb 1 oz), which is below the 3rd percentile; head circumference is also below the 3rd percentile. Physical examination shows jaundice and petechiae and purple macules over the trunk. No murmur is heard, and the red reflex is present in both eyes. The liver edge is palpated 4 cm below the right costal margin, and the spleen tip is palpated 3 cm below the left costal margin. He does not pass the newborn hearing screening test in either ear. Platelet count is 62,000/mm³, and serum direct bilirubin concentration is 4.8 mg/dL. Cranial ultrasonography shows calcifications lining the lateral ventricles. Which of the following is the most likely causal organism?",
    options: [
      { label: "A", text: "Cytomegalovirus" },
      { label: "B", text: "Herpes simplex virus" },
      { label: "C", text: "Rubella virus" },
      { label: "D", text: "Toxoplasma gondii" },
      { label: "E", text: "Treponema pallidum" }
    ],
    answer: "A"
  },
  {
    id: "q635",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 22-year-old woman comes to the office for a health maintenance examination. She asks the physician for a method of contraception. Her menstrual periods are regular. She has no history of migraine headaches or blood clots and does not smoke cigarettes. Vital signs are within normal limits. The physician prescribes a daily pill containing ethinyl estradiol and levonorgestrel. Which of the following is the primary mechanism by which this drug prevents pregnancy?",
    options: [
      { label: "A", text: "Impairment of sperm capacitation" },
      { label: "B", text: "Inhibition of fallopian tube motility" },
      { label: "C", text: "Premature regression of the corpus luteum" },
      { label: "D", text: "Prevention of blastocyst implantation" },
      { label: "E", text: "Suppression of the luteinizing hormone surge" }
    ],
    answer: "E"
  },
  {
    id: "q636",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "pathology"],
    stem: "A 9-month-old girl is brought to the office by her parents because she has lost developmental milestones during the past 3 months. She sat without support at the age of 6 months but can no longer sit or roll over. Her parents report that she startles violently at ordinary household sounds. Examination shows decreased muscle tone with head lag and brisk deep tendon reflexes. Ophthalmoscopy shows a bright red spot at the center of each macula surrounded by pale retina. Her facial features are not coarse, and the liver and spleen are not enlarged. The pathways by which several sphingolipids are broken down are shown. This patient most likely has a deficiency of the enzyme that catalyzes which of the labeled steps?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" },
      { label: "F", text: "F" }
    ],
    answer: "E",
    media: { src: "img/q636-lipid-pathway.svg", alt: "A flow diagram of sphingolipid degradation in which each compound is named in a box and arrows join the boxes. Six of the arrows are labeled with the letters A through F." }
  },
  {
    id: "q637",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "An investigator is studying a strain of Corynebacterium diphtheriae that does not produce toxin. A broth culture of a toxin-producing strain is passed through a filter that retains bacteria, and the filtrate is added to the nontoxigenic strain. Every colony that grows afterward produces toxin. Treatment of the filtrate with deoxyribonuclease before it is added does not change this result. Electron microscopy of the filtrate shows particles with polyhedral heads and tails. In the newly toxin-producing bacteria, the toxin gene lies within viral DNA that is integrated into the bacterial chromosome. Which of the following processes best accounts for the acquisition of toxin production?",
    options: [
      { label: "A", text: "Conjugation" },
      { label: "B", text: "Generalized transduction" },
      { label: "C", text: "Lysogenic conversion" },
      { label: "D", text: "Transformation" },
      { label: "E", text: "Transposition" }
    ],
    answer: "C"
  },
  {
    id: "q638",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "genetics"],
    stem: "A 7-month-old boy is admitted to the hospital because of two generalized seizures during the past 24 hours. He was born at term and was well until the age of 2 months. Since then, he has fed poorly and has lost head control. A maternal uncle died at the age of 2 years of a similar illness. Examination shows sparse, short, pale hair that is brittle and twisted. The skin is pale and lax, with sagging cheeks. There is decreased muscle tone. Results of laboratory studies are shown:\n\nHemoglobin: 11.4 g/dL\nSerum copper: 18 μg/dL (N=70–150)\nSerum ceruloplasmin: 5 mg/dL (N=20–40)\n\nMR angiography of the head shows elongated, tortuous cerebral arteries. The vascular findings in this patient are best explained by decreased activity of which of the following enzymes?",
    options: [
      { label: "A", text: "Cystathionine synthase" },
      { label: "B", text: "Lysyl hydroxylase" },
      { label: "C", text: "Lysyl oxidase" },
      { label: "D", text: "Prolyl hydroxylase" },
      { label: "E", text: "Tyrosinase" }
    ],
    answer: "C"
  },
  {
    id: "q639",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 19-year-old man who is an Army recruit is brought to the emergency department 20 minutes after he collapsed near the end of a 12-km march in full gear on a humid afternoon; the air temperature was 34°C (93°F). He arrived at the base from a cool climate 4 days ago. He takes no medications and uses no drugs. Rectal temperature is 41.4°C (106.5°F), pulse is 152/min, respirations are 30/min, and blood pressure is 88/50 mm Hg. He is confused and combative and is not oriented to time. The skin is hot, flushed, and wet with sweat. The pupils are 3 mm and reactive, the neck is supple, muscle tone is normal, and there is no clonus. Results of laboratory studies are shown:\n\nSerum Na⁺: 147 mEq/L\nSerum K⁺: 5.4 mEq/L\nSerum creatinine: 1.6 mg/dL\nSerum creatine kinase: 3800 U/L\nSerum aspartate aminotransferase: 68 U/L\nPlatelet count: 172,000/mm³\n\nWhich of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Anticholinergic poisoning" },
      { label: "B", text: "Bacterial meningitis" },
      { label: "C", text: "Heat exhaustion" },
      { label: "D", text: "Heat stroke" },
      { label: "E", text: "Malignant hyperthermia" }
    ],
    answer: "D"
  },
  {
    id: "q640",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A randomized, double-blind trial of a new vaccine against a respiratory virus is conducted. Eight thousand healthy adults are assigned at random to receive either the vaccine or a saline placebo, 4000 to each group, and all are followed through one winter. Laboratory-confirmed infection with the virus occurs in 40 adults in the vaccine group and in 200 adults in the placebo group. Which of the following is the efficacy of the vaccine?",
    options: [
      { label: "A", text: "1%" },
      { label: "B", text: "4%" },
      { label: "C", text: "5%" },
      { label: "D", text: "20%" },
      { label: "E", text: "80%" }
    ],
    answer: "E"
  },
  {
    id: "q641",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A company is developing a new oral drug for rheumatoid arthritis. Investigators plan to give one of three doses of the drug or a placebo for 12 weeks to 240 patients with the disease, to learn whether joint inflammation decreases and at which dose. The planned study is best described as which of the following?",
    options: [
      { label: "A", text: "Phase 1" },
      { label: "B", text: "Phase 2" },
      { label: "C", text: "Phase 3" },
      { label: "D", text: "Phase 4" }
    ],
    answer: "B"
  },
  {
    id: "q642",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 33-year-old woman, gravida 1, para 0, at 10 weeks' gestation comes to the office because she has had light vaginal bleeding since yesterday. Ultrasonography shows an embryo with no cardiac activity. The physician tells her that the pregnancy has ended. She begins to cry and says, \"I went running on Saturday. Did I do this?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"I am so sorry for your loss. Nothing you did caused this, including the running. What is going through your mind right now?\"" },
      { label: "B", text: "\"I am sorry. Try not to dwell on what caused it; that will only make you feel worse.\"" },
      { label: "C", text: "\"Miscarriages are very common. About one in five pregnancies ends this way, and most women who have one go on to have a healthy pregnancy.\"" },
      { label: "D", text: "\"Would you like to go over your options for completing the miscarriage?\"" },
      { label: "E", text: "\"You are young and healthy, so you can try again in a few months.\"" }
    ],
    answer: "A"
  },
  {
    id: "q643",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 58-year-old man comes to the office for a follow-up examination to discuss the results of his cholesterol testing. He feels well. He has hypertension treated with amlodipine. His father had a myocardial infarction at the age of 70 years. Using his age, blood pressure, and serum lipid concentrations, the physician calculates that his risk of myocardial infarction or stroke during the next 10 years is 12% and recommends treatment with a statin, which lowers that risk by about one quarter. The patient says, \"My neighbor told me these pills cut heart attacks by a quarter. What does that actually mean for me?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"For every 100 men like you, about 12 have a heart attack or stroke in the next 10 years. With this pill, about 3 do.\"" },
      { label: "B", text: "\"For every 100 men like you, about 12 have a heart attack or stroke in the next 10 years. With this pill, about 9 do.\"" },
      { label: "C", text: "\"It lowers your relative risk by 25%, and in the trials that reduction was statistically significant, with a P value below 0.05.\"" },
      { label: "D", text: "\"Of every 100 men like you who take this pill, about 25 avoid a heart attack or stroke.\"" },
      { label: "E", text: "\"The number needed to treat is about 33 over 10 years.\"" }
    ],
    answer: "B"
  },
  {
    id: "q644",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 66-year-old man comes to the office for a routine health maintenance examination. He feels well and has no urinary symptoms. He has no history of serious illness and takes no medications. There is no family history of prostate cancer. He says, \"My brother-in-law says every man my age should get the prostate blood test. Should I have it?\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"It is entirely your choice. Tell me what you decide, and I will order it or not.\"" },
      { label: "B", text: "\"No. The test causes more harm than good, so I do not order it.\"" },
      { label: "C", text: "\"The test can find some cancers early, but it also leads to biopsies and treatment that some men never needed. Can we go through what matters most to you?\"" },
      { label: "D", text: "\"There is no reason to test a man who has no symptoms.\"" },
      { label: "E", text: "\"Yes. It is a simple blood test, and finding a cancer early is always better than finding it late. I order it every year for all of my patients who are your age.\"" }
    ],
    answer: "C"
  },
  {
    id: "q645",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology", "biochemistry"],
    stem: "A 67-year-old man who was admitted to the hospital 2 days ago to begin chemotherapy for diffuse large B-cell lymphoma has nausea and painful muscle cramps. Imaging before treatment showed a bulky retroperitoneal mass. He had no history of serious illness before the lymphoma was diagnosed. During the past 24 hours, his urine output has decreased to 300 mL. Temperature is 37.0°C (98.6°F), pulse is 96/min, and blood pressure is 128/78 mm Hg. Tapping over the facial nerve in front of the ear produces twitching of the corner of the mouth. Cardiopulmonary examination shows no abnormalities. Before chemotherapy was begun, his serum creatinine concentration was 0.9 mg/dL. Laboratory studies show:\n\nK⁺: 6.3 mEq/L\nCalcium: 6.9 mg/dL\nPhosphorus: 8.4 mg/dL\nUrea nitrogen: 48 mg/dL\nCreatinine: 3.0 mg/dL\nUric acid: 15.2 mg/dL\nLactate dehydrogenase: 2900 U/L\n\nA drug is administered intravenously. Four hours later, his serum uric acid concentration is 0.9 mg/dL. This drug most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Alkalinization of the urine" },
      { label: "B", text: "Conversion of uric acid to allantoin" },
      { label: "C", text: "Increased renal excretion of uric acid" },
      { label: "D", text: "Inhibition of microtubule polymerization" },
      { label: "E", text: "Inhibition of xanthine oxidase" }
    ],
    answer: "B"
  },
  {
    id: "q646",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A 26-year-old woman comes to the office for an examination before she starts a new job. She has had fatigue for as long as she can remember and has repeatedly been told that she is anemic; iron tablets did not change her blood counts. Her parents emigrated from Thailand. Vital signs are within normal limits. Examination shows pale conjunctivae and a spleen tip palpable 2 cm below the left costal margin. Laboratory studies show:\n\nHemoglobin: 9.4 g/dL\nMean corpuscular volume: 62 μm³\nErythrocyte count: 5.4 million/mm³\nReticulocyte count: 6%\nFerritin: 210 ng/mL\n\nA blood smear shows small, pale erythrocytes and target cells. After incubation with brilliant cresyl blue, many erythrocytes contain numerous small, evenly spaced inclusions. Hemoglobin electrophoresis shows a fast-moving band (12% of the total) composed only of β-globin chains. This patient most likely has a deletion of how many α-globin genes?",
    options: [
      { label: "A", text: "1" },
      { label: "B", text: "2" },
      { label: "C", text: "3" },
      { label: "D", text: "4" }
    ],
    answer: "C"
  },
  {
    id: "q647",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "immunology"],
    stem: "A 58-year-old woman comes to the office because of a 5-day history of watery diarrhea eight times daily and cramping abdominal pain. For the past 3 months, melanoma metastatic to the lungs has been treated with an intravenous infusion every 3 weeks of a monoclonal antibody directed against a protein on the surface of her T lymphocytes. A CT scan 1 week ago showed that the lung nodules are half their previous size. She has not traveled or taken antibiotics. Temperature is 37.2°C (99.0°F), pulse is 92/min, and blood pressure is 118/72 mm Hg. Examination shows mild diffuse abdominal tenderness. Stool tests for Clostridioides difficile toxin and enteric pathogens are negative. Colonoscopy shows diffuse erythema and friability; a biopsy specimen shows a dense infiltrate of lymphocytes in the lamina propria and apoptosis of crypt epithelial cells. The drug most likely caused both the shrinkage of this patient's tumors and her colitis by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of the T-lymphocyte receptor for interleukin-2" },
      { label: "B", text: "Blockade of an inhibitory receptor on T lymphocytes" },
      { label: "C", text: "Blockade of the CD28 costimulatory signal" },
      { label: "D", text: "Blockade of the interleukin-2 receptor α chain" },
      { label: "E", text: "Complement-mediated lysis of T lymphocytes" },
      { label: "F", text: "Cross-linking of T lymphocytes to tumor cells" }
    ],
    answer: "B"
  },
  {
    id: "q648",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 17-year-old boy comes to the office because of a 3-week history of fatigue, bleeding from his gums when he brushes his teeth, and two nosebleeds. Two months ago, he had jaundice and dark urine that resolved after 2 weeks; tests for hepatitis A, B, and C viruses at that time were negative. He takes no medications. Temperature is 38.3°C (100.9°F), pulse is 104/min, and blood pressure is 112/70 mm Hg. Examination shows pallor and petechiae over the shins and palate. There is no lymphadenopathy; the liver and spleen are not palpable. Laboratory studies show:\n\nHemoglobin: 6.9 g/dL\nMean corpuscular volume: 96 μm³\nReticulocyte count: 0.3%\nLeukocyte count: 1600/mm³\nSegmented neutrophils: 14%\nLymphocytes: 82%\nPlatelet count: 12,000/mm³\n\nA blood smear shows no immature or abnormal cells. A bone marrow biopsy specimen is most likely to show which of the following?",
    options: [
      { label: "A", text: "Abundant megakaryocytes with normal myeloid and erythroid precursors" },
      { label: "B", text: "Extensive fibrosis with clusters of atypical megakaryocytes" },
      { label: "C", text: "Hypercellularity with megaloblastic erythroid precursors" },
      { label: "D", text: "Sheets of immature cells with scant cytoplasm" },
      { label: "E", text: "Sparse hematopoietic cells among abundant fat" }
    ],
    answer: "E"
  },
  {
    id: "q649",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 29-year-old woman comes to the office for a follow-up examination 2 months after a drug was prescribed for headaches. Since the age of 16 years, she has had throbbing one-sided headaches with nausea and sensitivity to light about twice monthly; each follows 20 minutes of seeing shimmering zigzag lines and lasts most of a day. One tablet at the onset of a headache relieves it within 2 hours but causes a few minutes of chest and neck tightness and facial tingling. She was told that people with coronary artery disease cannot take it. Vital signs are within normal limits. Neurologic examination shows no abnormalities. This drug most likely relieves the patient's headaches by which of the following mechanisms?",
    options: [
      { label: "A", text: "Antagonism of calcitonin gene-related peptide receptors" },
      { label: "B", text: "Antagonism of dopamine D2 receptors" },
      { label: "C", text: "Inhibition of cyclooxygenase" },
      { label: "D", text: "Stimulation of opioid receptors" },
      { label: "E", text: "Stimulation of serotonin 5-HT1B/1D receptors" }
    ],
    answer: "E"
  },
  {
    id: "q650",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 54-year-old man comes to the office because of an 18-month history of gradually worsening hearing in his right ear and a constant high-pitched ringing in that ear. He can no longer use the telephone on that side. For the past 3 months, he has been unsteady when he walks in the dark. On examination, a whispered voice is not heard on the right. A vibrating tuning fork placed on the middle of the forehead is heard louder in the left ear; air conduction is greater than bone conduction in both ears. The right corneal reflex is decreased. Facial movements are symmetric. On walking heel to toe, he veers to the right. MRI of the brain shows a 2.8-cm enhancing mass in the angle between the right side of the pons and the cerebellum. A drawing of the ventral surface of the brainstem is shown. The mass most likely arose from which of the labeled nerves?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" },
      { label: "F", text: "F" }
    ],
    answer: "E",
    media: { src: "img/q650-brainstem.svg", alt: "A line drawing of the ventral surface of the brainstem and cerebellum in which six nerves are marked with the letters A through F." }
  },
  {
    id: "q651",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "An investigator compares two inhaled anesthetics, drug X and drug Y. Each drug is given to healthy adult volunteers at a constant inspired concentration, and ventilation and cardiac output are the same for both drugs. The ratio of the alveolar to the inspired partial pressure of each drug during the first 30 minutes is shown. Which of the following properties of drug X, compared with drug Y, best explains the difference between the two curves?",
    options: [
      { label: "A", text: "Greater rate of hepatic metabolism" },
      { label: "B", text: "Greater solubility in blood" },
      { label: "C", text: "Greater solubility in lipid" },
      { label: "D", text: "Lower solubility in blood" },
      { label: "E", text: "Lower solubility in lipid" }
    ],
    answer: "D",
    media: { src: "img/q651-alveolar-inspired-ratio.svg", alt: "A line graph of the ratio of alveolar to inspired partial pressure against time in minutes, with one curve for drug X and one curve for drug Y." }
  },
  {
    id: "q652",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 7-year-old boy has been in the hospital for 5 days after an appendectomy for a perforated appendix. He has had no fever for 2 days and is eating. The nurses report that since admission he has wet the bed every night, asked to be fed with a spoon, spoken in single words in a high-pitched voice, and sucked his thumb. His parents say that he has been dry at night since the age of 3 years, feeds and dresses himself, and reads chapter books. Temperature is 37.0°C (98.6°F), and pulse is 88/min. The incision is healing well. Neurologic examination and urinalysis show no abnormalities. This patient's behavior is best explained by which of the following defense mechanisms?",
    options: [
      { label: "A", text: "Denial" },
      { label: "B", text: "Displacement" },
      { label: "C", text: "Identification" },
      { label: "D", text: "Projection" },
      { label: "E", text: "Regression" }
    ],
    answer: "E"
  },
  {
    id: "q653",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 3-year-old boy is brought to the office for a well-child examination. His parents are concerned that he says only about 10 single words. He does not respond to his name but runs to the window at the sound of a garbage truck. He spends long periods spinning the wheels of toy cars or lining them up in rows and screams if the route to child care changes. He walked at 12 months. He is at the 50th percentile for height and weight. Vital signs are within normal limits. He does not look at the physician's face and flaps his hands when excited. Audiometry shows no abnormalities. Which of the following is most likely to be found on further history?",
    options: [
      { label: "A", text: "Multiple motor and vocal tics" },
      { label: "B", text: "No pointing to show objects to his parents" },
      { label: "C", text: "Normal speech at home but none at child care" },
      { label: "D", text: "Recurrent middle ear infections since infancy" },
      { label: "E", text: "Seeking of comfort from unfamiliar adults" }
    ],
    answer: "B"
  },
  {
    id: "q654",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "genetics", "physiology"],
    stem: "A 3-year-old girl is brought to the office by her parents because her legs have bowed progressively since she began to walk at the age of 14 months. She waddles when she walks. Her height was at the 25th percentile at the age of 12 months and is now at the 3rd percentile. She drinks three cups of vitamin D-fortified milk daily, eats meat and eggs, plays outdoors every day, and takes a daily multivitamin that contains 400 IU of vitamin D. Her father is 157 cm (5 ft 2 in) tall, has bowed legs, and has had several dental abscesses. Her mother and 5-year-old brother are healthy and of average height. Examination shows bowing of both femurs and tibias and widening of the wrists. Laboratory studies show:\n\nCalcium: 9.5 mg/dL\nPhosphorus: 2.2 mg/dL (N=3.8–6.5)\nAlkaline phosphatase: 680 U/L (N=100–320)\nParathyroid hormone: 44 pg/mL (N=10–65)\n25-Hydroxyvitamin D: 36 ng/mL (N=20–50)\n1,25-Dihydroxyvitamin D: 24 pg/mL (N=20–70)\n\nRenal tubular reabsorption of filtered phosphate is 62% (N>85%). An x-ray of the knees shows widened, frayed metaphyses. Increased activity of which of the following best explains this patient's findings?",
    options: [
      { label: "A", text: "Calcitonin" },
      { label: "B", text: "Cortisol" },
      { label: "C", text: "Fibroblast growth factor 23" },
      { label: "D", text: "Parathyroid hormone" },
      { label: "E", text: "Parathyroid hormone-related protein" }
    ],
    answer: "C"
  },
  {
    id: "q655",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry"],
    stem: "A 46-year-old man comes to the office because of severe pain and swelling at the base of his right great toe that woke him last night. This is his third such attack in 1 year. He takes no medications, and no relatives have had similar attacks. He does not drink alcohol. He drinks about 2 L of sugar-sweetened cola and fruit-flavored drinks daily. BMI is 31 kg/m². Temperature is 37.4°C (99.3°F). The right first metatarsophalangeal joint is red, warm, swollen, and exquisitely tender. Serum uric acid concentration is 9.4 mg/dL, and creatinine concentration is 0.9 mg/dL. Joint fluid contains needle-shaped, negatively birefringent crystals. Which of the following best explains how this patient's diet contributes to his increased serum uric acid concentration?",
    options: [
      { label: "A", text: "Accelerated breakdown of hepatic adenine nucleotides" },
      { label: "B", text: "Decreased filtration of urate by the glomeruli" },
      { label: "C", text: "Decreased salvage of hypoxanthine and guanine" },
      { label: "D", text: "Increased intestinal absorption of purines" },
      { label: "E", text: "Increased turnover of nucleic acids in the bone marrow" }
    ],
    answer: "A"
  },
  {
    id: "q656",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["histology-cell-biology", "pathology", "immunology"],
    stem: "A 34-year-old woman comes to the office because of an 8-month history of enlarging white patches on the backs of both hands, around her mouth and eyes, and over both knees. The patches do not itch or hurt and were not preceded by a rash. Hypothyroidism caused by autoimmune thyroiditis was diagnosed 3 years ago and is treated with levothyroxine. Vital signs are within normal limits. Physical examination shows symmetric, well-demarcated, chalk-white patches with no scale. The hairs within the patch over the right knee are white. Sensation to light touch and pinprick is normal within the patches. A biopsy specimen from the edge of a patch is most likely to show which of the following?",
    options: [
      { label: "A", text: "Fungal hyphae and yeast in the stratum corneum" },
      { label: "B", text: "Granulomas surrounding dermal nerves" },
      { label: "C", text: "Loss of melanocytes from the basal layer" },
      { label: "D", text: "Normal number of melanocytes with absent melanin" }
    ],
    answer: "C"
  },
  {
    id: "q657",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 78-year-old man is examined at the long-term care facility where he has lived since a stroke 2 years ago because of a 3-week history of intense itching that is worst at night. Temperature is 36.8°C (98.2°F). Examination shows many excoriated, small red papules in the web spaces of the fingers, on the flexor surfaces of the wrists, and along the waistline. The face and scalp are spared. A scraping of a papule from a finger web space is placed in mineral oil. A photomicrograph of the scraping is shown. Which of the following is most likely to be found on further history?",
    options: [
      { label: "A", text: "Dry skin that worsens every winter" },
      { label: "B", text: "History of asthma and seasonal allergies" },
      { label: "C", text: "Recent change of laundry detergent" },
      { label: "D", text: "Similar itching in his roommate" },
      { label: "E", text: "Start of a new medication 1 month ago" }
    ],
    answer: "D",
    media: { src: "img/q657-photomicrograph.jpg", alt: "Photomicrograph of material scraped from the skin." }
  },
  {
    id: "q658",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An investigator measures the pressures that act across the wall of a capillary in the skeletal muscle of a healthy volunteer. The results are shown. Which of the following is the net pressure, in mm Hg, that moves fluid out of this capillary?",
    options: [
      { label: "A", text: "4" },
      { label: "B", text: "7" },
      { label: "C", text: "9" },
      { label: "D", text: "15" },
      { label: "E", text: "35" }
    ],
    answer: "D",
    media: { src: "img/q658-capillary.svg", alt: "A drawing of a capillary and the interstitial fluid around it, with two pressures labeled inside the capillary and two labeled outside it." }
  },
  {
    id: "q659",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 71-year-old man with heart failure comes to the office for a follow-up examination. During a 4-day visit with his family last week, he ate ham, canned soup, pickles, and salted snacks at most meals and drank water when thirsty. Since then, he has gained 3.5 kg (7.7 lb). He has missed no doses of lisinopril, carvedilol, or furosemide. Pulse is 88/min, and blood pressure is 134/82 mm Hg. Jugular venous pressure is 12 cm H₂O. There are crackles at both lung bases and 2+ pitting edema of both ankles. Serum sodium concentration is 139 mEq/L, unchanged from 2 weeks ago. Compared with 2 weeks ago, which of the following sets of changes is most likely in this patient?",
    optionHeaders: ["Extracellular Fluid Volume", "Intracellular Fluid Volume", "Plasma Osmolality"],
    options: [
      { label: "A", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "B", text: "Increased, Decreased, No change", cells: ["Increased", "Decreased", "No change"] },
      { label: "C", text: "Increased, Increased, No change", cells: ["Increased", "Increased", "No change"] },
      { label: "D", text: "Increased, No change, No change", cells: ["Increased", "No change", "No change"] },
      { label: "E", text: "No change, Increased, Decreased", cells: ["No change", "Increased", "Decreased"] }
    ],
    answer: "D"
  },
  {
    id: "q660",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 72-year-old man comes to the office for a routine health maintenance examination. He has hypertension. He has smoked one pack of cigarettes daily for 45 years. Blood pressure is 148/86 mm Hg. Abdominal examination shows a nontender, pulsatile mass above the umbilicus. Femoral pulses are full. Ultrasonography shows fusiform dilation of the abdominal aorta, 5.8 cm in diameter, that begins 2 cm below the renal arteries and ends at the bifurcation. During repair with a graft, the unpaired artery that arises from the front of the dilated segment is ligated. After the operation, blood flow to the descending colon will depend most on anastomoses with branches of which of the following arteries?",
    options: [
      { label: "A", text: "Ileocolic artery" },
      { label: "B", text: "Inferior pancreaticoduodenal artery" },
      { label: "C", text: "Left gastric artery" },
      { label: "D", text: "Middle colic artery" },
      { label: "E", text: "Right colic artery" }
    ],
    answer: "D"
  },
  {
    id: "q661",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 47-year-old woman comes to the office because of a 3-month history of fatigue, low-grade fevers, and a 5-kg (11-lb) weight loss. For 1 month, she has become short of breath and light-headed when bending forward to tie her shoes. Two weeks ago, she had weakness of her right hand and slurred speech for 10 minutes. Temperature is 37.9°C (100.2°F), pulse is 92/min, respirations are 16/min, and blood pressure is 112/70 mm Hg. At the apex, a low-pitched early diastolic sound changes in loudness when she sits up. Hemoglobin concentration is 10.8 g/dL, and erythrocyte sedimentation rate is 62 mm/h. Three sets of blood cultures grow no organisms. Echocardiography shows a 4-cm mobile mass in the left atrium. The mass is removed in fragments; a photograph of the specimen is shown. Microscopic examination of the mass is most likely to show which of the following?",
    options: [
      { label: "A", text: "Fibrin and platelets with colonies of bacteria" },
      { label: "B", text: "Layered fibrin, platelets, and erythrocytes" },
      { label: "C", text: "Pleomorphic spindle cells with many mitoses" },
      { label: "D", text: "Scattered stellate cells in a mucoid matrix" },
      { label: "E", text: "Striated cells with glycogen-filled vacuoles" }
    ],
    answer: "D",
    media: { src: "img/q661-specimen.jpg", alt: "Photograph of a surgical specimen." }
  },
  {
    id: "q662",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "Three days after a total hip replacement, a 63-year-old woman in the hospital has sudden shortness of breath and sharp right-sided chest pain on breathing in. Pulse is 118/min, respirations are 28/min, and blood pressure is 124/78 mm Hg. CT angiography shows a thrombus occluding the artery to the right lower lobe. Compared with before this event, which of the following sets of changes is most likely in the alveoli of the right lower lobe?",
    optionHeaders: ["Ventilation-Perfusion Ratio", "Alveolar PO₂", "Alveolar PCO₂"],
    options: [
      { label: "A", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "B", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "C", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "D", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "E", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] }
    ],
    answer: "D"
  },
  {
    id: "q663",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 44-year-old man comes to the office for a follow-up examination 1 week after passing a calcium oxalate kidney stone, his third in 6 months. Eight months ago, he began eating about 400 g of meat and eggs daily with protein shakes. He eats few fruits or vegetables. He drinks 3 L of water daily and takes no vitamins. Vital signs are within normal limits. Examination shows no abnormalities. Serum calcium and creatinine concentrations are within the reference ranges. A 24-hour urine collection shows a volume of 2.8 L, a pH of 5.1, and normal oxalate excretion. This patient's diet most likely promotes the formation of his kidney stones by which of the following mechanisms?",
    options: [
      { label: "A", text: "Decreased urinary excretion of citrate" },
      { label: "B", text: "Decreased urine volume with supersaturation of calcium salts" },
      { label: "C", text: "Increased intestinal absorption of oxalate" },
      { label: "D", text: "Increased secretion of parathyroid hormone" },
      { label: "E", text: "Increased urine pH with precipitation of calcium phosphate" }
    ],
    answer: "A"
  },
  {
    id: "q664",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "genetics", "pathology"],
    stem: "A 28-year-old man comes to the office because he and his wife have been unable to conceive for 2 years. He has had a daily cough that produces sputum all his life, has several \"sinus infections\" a year, and had tubes placed in both ears twice as a child. He has never smoked. Pulse is 76/min, and respirations are 14/min. There are crackles at both lung bases. Heart sounds are loudest to the right of the sternum, and the liver edge is felt beneath the left costal margin. Sweat chloride concentration is 22 mmol/L. Semen analysis shows a normal number of sperm, none of which are motile. CT scan of the chest shows dilated, thick-walled bronchi in both lower lobes. Drawings made from electron micrographs of cross sections of a nasal cilium from a healthy person and from this patient are shown. The structures that are missing from this patient's cilia are composed of which of the following proteins?",
    options: [
      { label: "A", text: "Actin" },
      { label: "B", text: "Dynein" },
      { label: "C", text: "Keratin" },
      { label: "D", text: "Kinesin" },
      { label: "E", text: "Tubulin" }
    ],
    answer: "B",
    media: { src: "img/q664-cilium-sections.svg", alt: "Two drawn cross sections of a cilium, one labeled as from a healthy person and one labeled as from the patient." }
  },
  {
    id: "q665",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 16-year-old girl with type 1 diabetes mellitus is admitted to the hospital because of a 2-day history of vomiting, abdominal pain, and rapid, deep breathing that began after her insulin pump failed. Pulse is 124/min, respirations are 30/min, and blood pressure is 98/60 mm Hg. Physical examination shows dry mucous membranes. Laboratory studies on admission show:\n\nNa⁺: 131 mEq/L\nK⁺: 5.6 mEq/L\nCl⁻: 96 mEq/L\nHCO₃⁻: 9 mEq/L\nGlucose: 520 mg/dL\nCreatinine: 1.3 mg/dL\n\nIntravenous 0.9% saline and a continuous infusion of insulin are begun; no potassium is given. Four hours later, serum glucose concentration is 260 mg/dL, bicarbonate concentration is 15 mEq/L, and potassium concentration is 3.2 mEq/L. Insulin decreased this patient's serum potassium concentration primarily by which of the following actions?",
    options: [
      { label: "A", text: "Activation of Na⁺-K⁺ ATPase in skeletal muscle" },
      { label: "B", text: "Closure of ATP-sensitive K⁺ channels in skeletal muscle" },
      { label: "C", text: "Increased K⁺ secretion by renal principal cells" },
      { label: "D", text: "Inhibition of Na⁺-K⁺-2Cl⁻ cotransport in the loop of Henle" },
      { label: "E", text: "Stimulation of H⁺-K⁺ ATPase in intercalated cells" }
    ],
    answer: "A"
  },
  {
    id: "q666",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A male newborn is examined in the nursery 24 hours after delivery because he has passed urine only as a weak dribble. He was born at 37 weeks' gestation. Prenatal ultrasonography at 32 weeks showed decreased amniotic fluid, dilation of both renal pelves and both ureters, a large, thick-walled bladder, and a dilated proximal urethra. Abdominal examination shows a firm midline mass that extends from the pubis to the umbilicus. Obstruction at which of the following sites is the most likely cause of these findings?",
    options: [
      { label: "A", text: "Bladder neck" },
      { label: "B", text: "Prostatic urethra" },
      { label: "C", text: "Ureteropelvic junction" },
      { label: "D", text: "Ureterovesical junction" },
      { label: "E", text: "Urethral meatus" }
    ],
    answer: "B"
  },
  {
    id: "q667",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "An 81-year-old woman is brought to the emergency department by her daughter because of a 3-day history of vomiting and watery diarrhea. She has eaten and drunk little and passed urine only once yesterday. She has hypertension and osteoarthritis. She has continued to take lisinopril and has taken ibuprofen three times daily. Serum creatinine concentration was 0.9 mg/dL 6 weeks ago. Temperature is 37.2°C (99.0°F), pulse is 112/min, respirations are 18/min, and blood pressure is 94/58 mm Hg while supine and 78/50 mm Hg on standing. The mucous membranes are dry, the neck veins are flat, and there is no edema. Results of laboratory studies are shown:\n\nSerum Na⁺: 141 mEq/L\nSerum K⁺: 4.6 mEq/L\nSerum urea nitrogen: 64 mg/dL\nSerum creatinine: 2.4 mg/dL\nUrine Na⁺: 8 mEq/L\nUrine creatinine: 150 mg/dL\nUrine osmolality: 620 mOsmol/kg H₂O\n\nUrinalysis shows no blood or protein; microscopic examination of the sediment shows a few hyaline casts and no cells. Ultrasonography shows kidneys of normal size without dilation of the collecting systems. Which of the following is the most likely cause of this patient's increased serum creatinine concentration?",
    options: [
      { label: "A", text: "Acute interstitial nephritis" },
      { label: "B", text: "Acute tubular necrosis" },
      { label: "C", text: "Decreased renal perfusion" },
      { label: "D", text: "Obstruction of the urinary tract" },
      { label: "E", text: "Rapidly progressive glomerulonephritis" }
    ],
    answer: "C"
  },
  {
    id: "q668",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 6-day-old girl is brought to the emergency department 4 hours after she began vomiting green fluid. She was well until today and has passed normal stools since birth. Pulse is 168/min. The abdomen is mildly distended and tender. An upper gastrointestinal contrast study shows that the duodenum ends in a corkscrew-shaped loop without crossing the midline. Failure of which of the following embryologic processes is the most likely cause of this patient's condition?",
    options: [
      { label: "A", text: "Migration of neural crest cells into the colon" },
      { label: "B", text: "Obliteration of the vitelline duct" },
      { label: "C", text: "Recanalization of the duodenal lumen" },
      { label: "D", text: "Rotation of the midgut loop" }
    ],
    answer: "D"
  },
  {
    id: "q669",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "histology-cell-biology", "biochemistry"],
    stem: "A 63-year-old man comes to the office because of a 4-week history of passing blood-streaked mucus from the rectum and a constant urge to defecate. Five months ago, he underwent emergency resection of the sigmoid colon for perforated diverticulitis, with creation of a colostomy and closure of the rectum as a blind pouch. The colostomy functions well. He eats a diet rich in whole grains, beans, and vegetables. Vital signs are within normal limits. Endoscopy of the rectal pouch shows red, friable mucosa with small erosions; cultures of the discharge grow no pathogens. Colonoscopy through the stoma shows normal mucosa, and a biopsy specimen of that mucosa shows no abnormalities. The findings in the rectal pouch are most likely caused by lack of which of the following substances in its lumen?",
    options: [
      { label: "A", text: "Acetoacetate" },
      { label: "B", text: "Butyrate" },
      { label: "C", text: "Glucose" },
      { label: "D", text: "Glutamine" },
      { label: "E", text: "Palmitate" }
    ],
    answer: "B"
  },
  {
    id: "q670",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 66-year-old man comes to the office because of a 3-month history of progressive difficulty swallowing, first with meat and bread and now with soft foods. During this time, he has had a 9-kg (20-lb) weight loss. BMI is 31 kg/m²; it was 34 kg/m² 1 year ago. Pulse is 84/min, and blood pressure is 132/80 mm Hg. No enlarged lymph nodes are palpated, and the abdomen is nontender. Endoscopy shows an ulcerated mass that partly obstructs the esophagus 2 cm above the gastroesophageal junction. Examination of a biopsy specimen of the mass shows malignant cells that form irregular glands containing mucin. Which of the following is most likely to be found on further history?",
    options: [
      { label: "A", text: "Alcohol use disorder for 30 years" },
      { label: "B", text: "Frequent drinking of very hot tea" },
      { label: "C", text: "Ingestion of lye as a child" },
      { label: "D", text: "Regurgitation of undigested food since young adulthood" },
      { label: "E", text: "Weekly heartburn for 20 years" }
    ],
    answer: "E"
  },
  {
    id: "q671",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 27-year-old woman, gravida 2, para 1, at 28 weeks' gestation comes to the office for a routine prenatal visit. She has felt tired and has been chewing ice for 1 month. She stopped taking her prenatal vitamins at 8 weeks' gestation because they made her nauseated. Her first child was born 14 months ago. She eats little meat. Pulse is 96/min, and blood pressure is 108/64 mm Hg. Physical examination shows pale conjunctivae. Fundal height is 28 cm. Hemoglobin concentration is 9.4 g/dL, and mean corpuscular volume is 73 μm³. Which of the following sets of findings is most likely in this patient?",
    optionHeaders: ["Serum Ferritin", "Total Iron-Binding Capacity", "Serum Hepcidin"],
    options: [
      { label: "A", text: "Decreased, Decreased, Decreased", cells: ["Decreased", "Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "C", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "D", text: "Increased, Decreased, Decreased", cells: ["Increased", "Decreased", "Decreased"] },
      { label: "E", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] }
    ],
    answer: "B"
  },
  {
    id: "q672",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 74-year-old man comes to the Veterans Affairs clinic because of a 2-month history of constant pain in the lower back that is worse at night and unrelieved by rest. For 1 year, he has had a weak urinary stream and has awakened three times nightly to urinate. Pulse is 80/min, and blood pressure is 136/82 mm Hg. Digital rectal examination shows a hard, irregular nodule in the left lobe of the prostate. Serum prostate-specific antigen concentration is 92 ng/mL. X-rays show several dense, sclerotic lesions in the bodies of L2 to L4. A CT scan shows no lesions in the lungs or liver. Which of the following best explains the spread of this patient's tumor to bone?",
    options: [
      { label: "A", text: "Arterial emboli through a patent foramen ovale" },
      { label: "B", text: "Connection of pelvic veins to the vertebral venous plexus" },
      { label: "C", text: "Drainage of pelvic lymph into the para-aortic lymph nodes" },
      { label: "D", text: "Extension along the sacral nerve roots into the spinal canal" }
    ],
    answer: "B"
  },
  {
    id: "q673",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 68-year-old man comes to the office for a follow-up examination 6 months after starting a drug for a weak urinary stream and nocturia. His stream improved gradually; his libido has decreased. Prostate volume on ultrasonography has decreased from 62 mL to 46 mL, and serum prostate-specific antigen concentration from 4.2 ng/mL to 2.0 ng/mL. Serum testosterone concentration is within the reference range. This drug most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Blockade of adrenergic α₁ receptors" },
      { label: "B", text: "Blockade of androgen receptors" },
      { label: "C", text: "Inhibition of aromatase" },
      { label: "D", text: "Inhibition of dihydrotestosterone synthesis" },
      { label: "E", text: "Inhibition of phosphodiesterase type 5" },
      { label: "F", text: "Suppression of pituitary gonadotropin secretion" }
    ],
    answer: "D"
  },
  {
    id: "q674",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 26-year-old woman comes to the emergency department because of a 6-hour history of worsening right lower abdominal pain and light vaginal bleeding. Her last menstrual period was 7 weeks ago. She has never been pregnant. She has never had pelvic pain, fever, or abnormal vaginal discharge and has never used an intrauterine device. She has had three sexual partners and uses condoms inconsistently. Pulse is 108/min, and blood pressure is 102/64 mm Hg. There is right lower quadrant and right adnexal tenderness. A urine pregnancy test is positive. Transvaginal ultrasonography shows an empty uterus and a 3-cm mass beside the right ovary. At laparoscopy, the right fallopian tube contains the pregnancy and is removed; fine adhesions bind both tubes to the ovaries. Sections of the tube away from the implantation site show blunted, fused mucosal folds with lymphocytes and plasma cells in the wall; there are no granulomas. Previous infection with which of the following organisms is the most likely cause of the changes in this patient's fallopian tubes?",
    options: [
      { label: "A", text: "Actinomyces israelii" },
      { label: "B", text: "Chlamydia trachomatis" },
      { label: "C", text: "Gardnerella vaginalis" },
      { label: "D", text: "Mycobacterium tuberculosis" },
      { label: "E", text: "Trichomonas vaginalis" }
    ],
    answer: "B"
  },
  {
    id: "q675",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 23-year-old woman comes to the office because of a painless lump in her left breast that she found 2 months ago. She takes no medications. No one in her family has had breast or ovarian cancer. Vital signs are within normal limits. Physical examination shows a 2-cm nontender mass in the upper outer quadrant of the left breast. The overlying skin is normal, there is no nipple discharge, and no axillary lymph nodes are palpable. Ultrasonography shows a solid mass. A photomicrograph of a core needle biopsy specimen is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Fibroadenoma" },
      { label: "B", text: "Fibrocystic changes" },
      { label: "C", text: "Intraductal papilloma" },
      { label: "D", text: "Invasive ductal carcinoma" },
      { label: "E", text: "Phyllodes tumor" }
    ],
    answer: "A",
    media: { src: "img/q675-photomicrograph.jpg", alt: "Photomicrograph of a biopsy specimen of breast tissue stained with hematoxylin and eosin." }
  },
  {
    id: "q676",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics", "biochemistry"],
    stem: "A 6-year-old boy is brought to the office by his parents because he is not keeping up in school. He speaks in short phrases, cannot follow classroom instructions, avoids looking at people, and flaps his hands. His mother's brother has an intellectual disability and lives in a group home. Physical examination shows no abnormalities. Results of Southern blot analysis of a segment of the X chromosome from the patient and his parents are shown. Which of the following best explains this patient's condition?",
    options: [
      { label: "A", text: "Deletion of the entire gene" },
      { label: "B", text: "Expansion of a polyglutamine tract in the encoded protein" },
      { label: "C", text: "Frameshift with a truncated protein" },
      { label: "D", text: "Methylation of the promoter with loss of transcription" },
      { label: "E", text: "Skipping of an exon during splicing" }
    ],
    answer: "D",
    media: { src: "img/q676-dna-blot.svg", alt: "A drawn Southern blot with a lane of size markers and three lanes labeled Father, Mother, and Patient, set against a scale of fragment size in kilobases." }
  },
  {
    id: "q677",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "microbiology"],
    stem: "A 41-year-old man who has been in the hospital for 24 days after an allogeneic hematopoietic stem cell transplant for acute myeloid leukemia has had painful sores in his mouth for 10 days. The sores have enlarged despite 8 days of treatment with intravenous acyclovir. He also takes tacrolimus. Temperature is 37.8°C (100.0°F). Physical examination shows grouped vesicles on the lips and shallow ulcers on the tongue and palate. The remainder of the examination shows no abnormalities. A culture of fluid from an ulcer grows herpes simplex virus type 1. Susceptibility testing shows that the isolate is resistant to acyclovir and susceptible to foscarnet and cidofovir. A mutation in the viral gene for which of the following proteins is the most likely cause of the resistance?",
    options: [
      { label: "A", text: "DNA polymerase" },
      { label: "B", text: "Envelope glycoprotein D" },
      { label: "C", text: "Protease" },
      { label: "D", text: "Reverse transcriptase" },
      { label: "E", text: "Ribonucleotide reductase" },
      { label: "F", text: "Thymidine kinase" }
    ],
    answer: "F"
  },
  {
    id: "q678",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "genetics"],
    stem: "An 8-year-old girl is brought to the office in early summer because of a red, scaly rash on her face, neck, and the backs of her hands and forearms. A similar rash has followed sun exposure each spring for 3 years; while she has it, she walks unsteadily and cries easily. Her older brother has had a similar rash; her parents are first cousins. Her varied diet includes meat and milk. Vital signs are within normal limits. Physical examination shows a red, scaly rash sharply limited to sun-exposed skin and a wide-based gait. Urine chromatography shows greatly increased amounts of alanine, serine, threonine, valine, leucine, phenylalanine, tyrosine, tryptophan, and histidine; proline, glycine, arginine, and cystine are normal. Decreased synthesis of which of the following is the most likely cause of this patient's skin findings?",
    options: [
      { label: "A", text: "Coenzyme A" },
      { label: "B", text: "Flavin adenine dinucleotide" },
      { label: "C", text: "Nicotinamide adenine dinucleotide" },
      { label: "D", text: "Pyridoxal phosphate" },
      { label: "E", text: "Thiamine pyrophosphate" }
    ],
    answer: "C"
  },
  {
    id: "q679",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 6-year-old boy is brought to the office by his mother because of a 3-day history of a rash on his legs and pain in both knees and ankles. He had a cold 2 weeks ago. Temperature is 37.3°C (99.1°F), and blood pressure is 100/64 mm Hg. There are raised, purple, 3- to 8-mm lesions over the buttocks and the backs of the legs that do not blanch with pressure; both ankles are swollen. Platelet count is 320,000/mm³. Urinalysis shows 2+ blood and erythrocyte casts. Which of the following additional findings is most likely in this patient?",
    options: [
      { label: "A", text: "Colicky abdominal pain" },
      { label: "B", text: "Cracked lips and red conjunctivae" },
      { label: "C", text: "Enlarged liver and spleen" },
      { label: "D", text: "Splinter hemorrhages under the nails" },
      { label: "E", text: "Swollen, bleeding gums" }
    ],
    answer: "A"
  },
  {
    id: "q680",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "With institutional review board approval, investigators are studying blood markers of airway inflammation in children with asthma. The study requires three clinic visits and two blood samples, carries minimal risk, and offers no treatment. A 10-year-old boy's mother signs the permission form. Told about the study in simple terms, the boy says he does not want to participate because he fears needles. Which of the following is the most appropriate action by the investigators?",
    options: [
      { label: "A", text: "Accept the boy's refusal and do not enroll him" },
      { label: "B", text: "Ask the review board to waive the need for his agreement" },
      { label: "C", text: "Enroll him, because his mother has given permission" },
      { label: "D", text: "Offer him a gift card if he agrees to take part" }
    ],
    answer: "A"
  },
  {
    id: "q681",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A 61-year-old woman who has used a wheelchair since a spinal cord injury at the age of 30 years comes to the office to ask whether she should take a drug to prevent myocardial infarction and death. She has never had a myocardial infarction. The physician finds a randomized trial of the drug in 2000 adults with a previous myocardial infarction. During 5 years, 200 of the 1000 assigned to placebo and 150 of the 1000 assigned to the drug had a myocardial infarction or died. The physician estimates this patient's 5-year risk of such an event without the drug to be 4%. If the drug decreases this patient's risk by the same proportion as in the trial, how many patients like her must be treated for 5 years to prevent one such event?",
    options: [
      { label: "A", text: "4" },
      { label: "B", text: "20" },
      { label: "C", text: "25" },
      { label: "D", text: "33" },
      { label: "E", text: "100" }
    ],
    answer: "E"
  },
  {
    id: "q682",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 34-year-old man comes to the office for a routine health maintenance examination as a new patient. He moved to the city for work and feels well. He mentions that he has been \"seeing someone for about a year.\" The physician begins to take a sexual history. Which of the following is the most appropriate question for the physician to ask first?",
    options: [
      { label: "A", text: "\"Have you been faithful to your partner this past year?\"" },
      { label: "B", text: "\"Is it safe to say that you have only one partner?\"" },
      { label: "C", text: "\"What are the genders of your sexual partners?\"" },
      { label: "D", text: "\"What do you and your girlfriend use for birth control?\"" },
      { label: "E", text: "\"You are not at risk for HIV, are you?\"" }
    ],
    answer: "C"
  },
  {
    id: "q683",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 48-year-old woman who has been deaf since birth and communicates in American Sign Language comes to the office because of a 2-week history of pain in her right shoulder. A certified sign language interpreter is in the room and stands beside the physician. Which of the following is the most appropriate way for the physician to ask about the patient's pain?",
    options: [
      { label: "A", text: "Look at the interpreter and say, \"Ask her to tell me about the pain.\"" },
      { label: "B", text: "Look at the interpreter and say, \"How long has she had the pain?\"" },
      { label: "C", text: "Look at the interpreter and say, \"Tell me about the pain in your shoulder.\"" },
      { label: "D", text: "Look at the patient and say slowly, with exaggerated lip movements, \"Where is the pain?\"" },
      { label: "E", text: "Look at the patient and say, \"Tell me about the pain in your shoulder.\"" }
    ],
    answer: "E"
  },
  {
    id: "q684",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 52-year-old transgender woman comes to the office as a new patient because her blood pressure was 168/102 mm Hg when she checked it at a pharmacy. She has not seen a physician in 9 years. She takes no medications. When the physician asks why she has not sought care, she says, \"The last time I went to a clinic, the staff laughed at me and the doctor would not examine me. I swore I would never go back.\" Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"Every patient here is treated the same, whoever they are.\"" },
      { label: "B", text: "\"I am certain that no one here would ever behave that way.\"" },
      { label: "C", text: "\"I am sorry that happened to you; it makes sense that coming back was hard. What would help you feel comfortable here today?\"" },
      { label: "D", text: "\"That must have been upsetting. Still, the important thing right now is your blood pressure, which is dangerously high and needs treatment.\"" },
      { label: "E", text: "\"Would it help if I asked the clinic manager to come and speak with you about what happened?\"" }
    ],
    answer: "C"
  },
  {
    id: "q685",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A boy is brought to the office for a well-child examination. He sees his father pick up a coat and says, “Daddy coat.” He uses other pairs of words in new combinations throughout the visit. Which of the following is the earliest well-child visit at which combining two words is an expected language milestone?",
    options: [
      { label: "A", text: "12 months" },
      { label: "B", text: "18 months" },
      { label: "C", text: "24 months" },
      { label: "D", text: "36 months" },
      { label: "E", text: "48 months" }
    ],
    answer: "C"
  },
  {
    id: "q686",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "nutrition", "biochemistry"],
    stem: "A 15-year-old girl comes to the office for a follow-up examination. She has hereditary spherocytosis and has never received a transfusion. She eats meat and vegetables daily. Her periods are regular and last 4 days. She has had no recent illnesses, and her exercise tolerance is unchanged. Examination shows faint scleral icterus and a spleen tip palpable below the left costal margin. Laboratory studies show:\n\nHemoglobin: 10.4 g/dL\nMean corpuscular volume: 87 μm³\nReticulocyte count: 11%\nSerum ferritin: 64 ng/mL\n\nThese results are similar to those obtained at her last two visits. The marrow response responsible for maintaining her hemoglobin concentration increases her daily requirement for which of the following nutrients?",
    options: [
      { label: "A", text: "Ascorbic acid" },
      { label: "B", text: "Cholecalciferol" },
      { label: "C", text: "Folate" },
      { label: "D", text: "Niacin" },
      { label: "E", text: "Thiamine" }
    ],
    answer: "C"
  },
  {
    id: "q687",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology", "pharmacology"],
    stem: "A 27-year-old man is admitted to the hospital with a second deep venous thrombosis. His father and paternal aunt have had similar episodes. A sample of the patient’s plasma is collected before anticoagulant treatment. In a laboratory assay, a fixed amount of thrombin is added to aliquots of the plasma along with increasing amounts of unfractionated heparin. The assay is repeated after a purified human protein is added. The results are shown. Which of the following proteins was most likely added?",
    options: [
      { label: "A", text: "Antithrombin" },
      { label: "B", text: "Plasminogen" },
      { label: "C", text: "Protein C" },
      { label: "D", text: "Protein S" },
      { label: "E", text: "Tissue factor pathway inhibitor" }
    ],
    answer: "A",
    media: { src: "img/q687-heparin-response.svg", alt: "Graph of residual thrombin activity versus heparin concentration in the patient’s plasma, with and without an added protein." }
  },
  {
    id: "q688",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "immunology", "histology-cell-biology"],
    stem: "A 4-year-old boy is brought to the emergency department because of fever and a painful skin abscess. He has had several similar infections. His hair is silvery and his irises are pale compared with those of his siblings. A peripheral blood smear shows unusually large granules within multiple neutrophils. A defect in which of the following processes best accounts for these findings?",
    options: [
      { label: "A", text: "Antibody class switching" },
      { label: "B", text: "Complement activation" },
      { label: "C", text: "Immunoglobulin light-chain rearrangement" },
      { label: "D", text: "Integrin-mediated adhesion" },
      { label: "E", text: "Lysosomal trafficking" }
    ],
    answer: "E"
  },
  {
    id: "q689",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology", "microbiology"],
    stem: "A 33-year-old woman comes to the office for follow-up after her third episode of pneumonia in 2 years. Since college she has also needed several courses of antibiotics each winter for sinus infections. Her mother recalls that infections were infrequent during childhood. She takes no immunosuppressive medications. She has no peripheral edema, her serum albumin concentration is normal, and urinalysis shows no protein. CT scan of the chest shows bronchiectasis. The serum concentrations of IgG, IgA, and IgM are decreased. The number of circulating B lymphocytes is within the reference range, but she produced little specific antibody after pneumococcal vaccination. HIV testing is negative. The physician asks about infections outside the respiratory tract. Which of the following additional features of the patient’s history is most consistent with her immune defect?",
    options: [
      { label: "A", text: "Delayed separation of the umbilical cord" },
      { label: "B", text: "Episodes of prolonged, greasy diarrhea" },
      { label: "C", text: "Extensive recurrent cutaneous warts since infancy" },
      { label: "D", text: "Persistent oral candidiasis beginning in infancy" },
      { label: "E", text: "Recurrent invasive meningococcal disease" }
    ],
    answer: "B"
  },
  {
    id: "q690",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences", "pharmacology", "physiology"],
    stem: "A 48-year-old woman comes to the office for follow-up after stopping smoking. She began taking an oral medication several days before her quit date. Her craving for cigarettes diminished, and when she smoked one at a party she found it much less satisfying than before. In a preparation of neuronal nicotinic receptors, saturating concentrations of this medication evoke a smaller current than saturating concentrations of nicotine. Which of the following actions best explains these findings?",
    options: [
      { label: "A", text: "Allosteric potentiation" },
      { label: "B", text: "Competitive antagonism without intrinsic activity" },
      { label: "C", text: "Irreversible receptor blockade" },
      { label: "D", text: "Partial agonism" },
      { label: "E", text: "Reversible full agonism" }
    ],
    answer: "D"
  },
  {
    id: "q691",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences", "pharmacology", "pathology"],
    stem: "On the fourth day of an admission for acute psychosis, a 26-year-old man becomes confused and profusely diaphoretic. He has received several injections of haloperidol. His temperature is 40.1°C (104.2°F), pulse is 132/min, and blood pressure varies between 104/62 and 178/96 mm Hg. There is severe uniform resistance to passive movement of all four extremities. Serum creatine kinase activity is 7600 U/L. Which of the following drug actions most directly accounts for this syndrome?",
    options: [
      { label: "A", text: "Acetylcholine receptor blockade" },
      { label: "B", text: "Dopamine receptor blockade" },
      { label: "C", text: "GABA receptor stimulation" },
      { label: "D", text: "N-methyl-D-aspartate receptor blockade" },
      { label: "E", text: "Serotonin reuptake inhibition" }
    ],
    answer: "B"
  },
  {
    id: "q692",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition", "genetics"],
    stem: "A 3-year-old girl is brought to a neurology clinic because of seizures that often occur before breakfast. Her head circumference has fallen from the 50th percentile at birth to below the 3rd percentile. A fasting serum glucose concentration is 88 mg/dL. Cerebrospinal fluid obtained at the same time contains no leukocytes and has a glucose concentration of 29 mg/dL. The seizures become less frequent on a medically supervised ketogenic diet. Impaired glucose transport by which of the following cell populations most directly accounts for the discrepancy between these glucose concentrations?",
    options: [
      { label: "A", text: "Adipocytes" },
      { label: "B", text: "Brain capillary endothelial cells" },
      { label: "C", text: "Hepatocytes" },
      { label: "D", text: "Intestinal epithelial cells" },
      { label: "E", text: "Skeletal muscle cells" }
    ],
    answer: "B"
  },
  {
    id: "q693",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 38-year-old woman comes to the office because she has difficulty sleeping. For the past 10 months she has spent hours most evenings worrying that her son might miss the school bus, a customer might complain at work, or she might have overlooked a bill. Even when one concern is settled, she moves to another. She recently took a week off work expecting to feel better, but spent most of it imagining problems she would have to handle when she returned. Her partner says she is irritable and impatient. At work she rereads the same messages because she loses her concentration. She has no episodes of sudden intense fear, does not perform rituals, and takes no stimulant medications. Physical examination and serum thyroid-stimulating hormone concentration are normal. Which of the following disorders best accounts for this pattern?",
    options: [
      { label: "A", text: "Adjustment disorder with anxiety" },
      { label: "B", text: "Generalized anxiety disorder" },
      { label: "C", text: "Illness anxiety disorder" },
      { label: "D", text: "Obsessive-compulsive disorder" },
      { label: "E", text: "Panic disorder" }
    ],
    answer: "B"
  },
  {
    id: "q694",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 77-year-old woman comes to the office because reading with her right eye has become difficult over the past week. At a routine examination last year, small drusen were noted in both eyes. Her drawings of a square grid, made with each eye tested separately, are shown. Which of the following findings is most likely on examination of the right fundus?",
    options: [
      { label: "A", text: "Attenuated retinal arterioles with diffuse bone-spicule pigment" },
      { label: "B", text: "Blurred optic disc margins with peripapillary hemorrhages" },
      { label: "C", text: "Dilated retinal veins with hemorrhages in all four quadrants" },
      { label: "D", text: "Pale inner retina surrounding a cherry-red fovea" },
      { label: "E", text: "Subretinal blood beneath the macula" }
    ],
    answer: "E",
    media: { src: "img/q694-vision-grid.svg", alt: "Two grids representing the patient’s perception when each eye is tested separately." }
  },
  {
    id: "q695",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 26-year-old woman comes to the office because of itching at the site of a cyst removed from her shoulder 9 months ago. Examination shows a firm, smooth, raised nodule that extends 1 cm beyond each end of the original incision. A biopsy specimen shows thick, disorganized bundles of collagen. Increased signaling by which of the following mediators most directly contributes to this finding?",
    options: [
      { label: "A", text: "Interferon gamma" },
      { label: "B", text: "Interleukin-2" },
      { label: "C", text: "Interleukin-5" },
      { label: "D", text: "Interleukin-8" },
      { label: "E", text: "Transforming growth factor beta" }
    ],
    answer: "E"
  },
  {
    id: "q696",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "An investigator isolates an adult skeletal muscle fiber and a ventricular myocyte. Each cell is electrically stimulated directly, first in a calcium-containing physiological solution and then immediately after extracellular calcium is removed. The intracellular stores are full before each stimulus. The cytosolic calcium responses of both cells are shown. Which of the following links membrane depolarization to calcium release in cell X?",
    options: [
      { label: "A", text: "Calcium entry through L-type channels" },
      { label: "B", text: "Calcium entry through nicotinic receptors" },
      { label: "C", text: "Inhibition of sarcoplasmic calcium uptake" },
      { label: "D", text: "Mechanical coupling to a release channel" },
      { label: "E", text: "Opening of inositol trisphosphate receptors" }
    ],
    answer: "D",
    media: { src: "img/q696-calcium.svg", alt: "Four traces show the cytosolic calcium response to direct electrical stimulation in two isolated muscle cells before and after a change of solution." }
  },
  {
    id: "q697",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 69-year-old man comes to the office for a follow-up examination after starting celecoxib for osteoarthritis of the knees. He takes no aspirin or other anti-inflammatory drug. As part of a research study, blood and urine specimens are obtained before treatment and again during treatment. Which of the following sets of changes in prostanoid production is most likely at a dose selective for cyclooxygenase-2?",
    optionHeaders: ["Vascular Prostacyclin", "Platelet Thromboxane A₂"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, No change", cells: ["Decreased", "No change"] },
      { label: "C", text: "No change, Decreased", cells: ["No change", "Decreased"] },
      { label: "D", text: "No change, No change", cells: ["No change", "No change"] }
    ],
    answer: "B"
  },
  {
    id: "q698",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 73-year-old woman comes to the emergency department because of a painful swollen knee that developed overnight. There is a warm effusion. An x-ray shows thin lines of calcification in both menisci. Fluid is aspirated. When the long axis of a crystal is parallel to the slow axis of a red compensator, which of the following combinations of crystal shape and color is most likely?",
    options: [
      { label: "A", text: "Needle-shaped and blue" },
      { label: "B", text: "Needle-shaped and yellow" },
      { label: "C", text: "Rhomboid and blue" },
      { label: "D", text: "Rhomboid and yellow" }
    ],
    answer: "C"
  },
  {
    id: "q699",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old man with intermittent atrial fibrillation participates in a study of an antiarrhythmic drug. He has normal ventricular function and no evidence of coronary disease. During sinus rhythm, ECGs are recorded at rest and during graded exercise, first before treatment and again after 2 weeks of treatment. Results are shown in the figure. Which of the following drug properties best explains the relationship shown?",
    options: [
      { label: "A", text: "Fast dissociation from ventricular sodium channels" },
      { label: "B", text: "Inhibition of inward nodal calcium current" },
      { label: "C", text: "Inhibition of outward ventricular potassium current" },
      { label: "D", text: "Slow dissociation from ventricular sodium channels" },
      { label: "E", text: "Suppression of the sinus node pacemaker current" }
    ],
    answer: "D",
    media: { src: "img/q699-rate-response.svg", alt: "Paired measurements of QRS duration are plotted against heart rate during exercise before and during treatment." }
  },
  {
    id: "q700",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 28-year-old woman comes to the office because of occasional palpitations. She has had no syncope or chest pain. Pulse is regular, and blood pressure is 116/74 mm Hg. Apical phonocardiograms recorded before and during a bedside maneuver are shown. On each tracing, the first and second heart sounds are aligned to facilitate comparison. Compared with recording X, which of the following changes in left ventricular end-diastolic volume and the fraction of systole occupied by mitral regurgitation are most likely in recording Y?",
    optionHeaders: ["Left Ventricular End-Diastolic Volume", "Fraction of Systole With Mitral Regurgitation"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "B",
    media: { src: "img/q700-heart-sounds.svg", alt: "Two sound recordings made at the cardiac apex are displayed on a common scale aligned at the first and second heart sounds." }
  },
  {
    id: "q701",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology", "biochemistry"],
    stem: "A 53-year-old woman comes to the office because of 2 months of increasing shortness of breath. She now sleeps on three pillows and has difficulty climbing one flight of stairs. Three years ago, most of her small intestine was resected following mesenteric ischemia. She has received all of her nutrition intravenously since then. Her calories, electrolytes, and vitamins have been provided as prescribed, but a change of supplier 9 months ago led to the omission of one component of her trace element supplement. She has no history of coronary artery disease or alcohol use. Examination shows elevated jugular venous pressure, an apical third heart sound, and pitting edema of the ankles. Echocardiography shows a dilated left ventricle with global hypokinesis and an ejection fraction of 25%. Hemoglobin, ferritin, and thyroid-stimulating hormone concentrations are within the reference ranges. A low blood concentration of which of the following elements would best explain this patient's cardiac findings?",
    options: [
      { label: "A", text: "Copper" },
      { label: "B", text: "Iodine" },
      { label: "C", text: "Iron" },
      { label: "D", text: "Selenium" },
      { label: "E", text: "Zinc" }
    ],
    answer: "D"
  },
  {
    id: "q702",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 17-year-old boy with asthma participates in a study of an oral controller drug. Before treatment, inhaled leukotriene D₄ causes a transient decrease in his forced expiratory volume in 1 second. After treatment, the response to the same leukotriene challenge is substantially smaller. Urinary leukotriene E₄ excretion is unchanged, and the response to inhaled methacholine is preserved. Which of the following is the most likely action of this drug?",
    options: [
      { label: "A", text: "Antagonism of cysteinyl leukotriene receptors" },
      { label: "B", text: "Antagonism of muscarinic receptors" },
      { label: "C", text: "Inhibition of 5-lipoxygenase" },
      { label: "D", text: "Inhibition of phosphodiesterase" },
      { label: "E", text: "Stabilization of mast cell membranes" }
    ],
    answer: "A"
  },
  {
    id: "q703",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "gross-anatomy-embryology", "pathology"],
    stem: "A 70-year-old man is evaluated on the eighth day of intravenous gentamicin therapy for a bloodstream infection. He has had no hypotension. Urine output is 1.8 L daily. Serum creatinine concentration has risen from 0.9 to 2.4 mg/dL. Urinalysis shows numerous granular casts and glucose despite a normal plasma glucose concentration. Injury to which of the following structures best accounts for the urinary findings?",
    options: [
      { label: "A", text: "Collecting duct" },
      { label: "B", text: "Distal convoluted tubule" },
      { label: "C", text: "Glomerular filtration barrier" },
      { label: "D", text: "Proximal convoluted tubule" },
      { label: "E", text: "Thick ascending limb" }
    ],
    answer: "D"
  },
  {
    id: "q704",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "pathology"],
    stem: "A 66-year-old woman comes to the physician because of several episodes of dry cough, chills, and shortness of breath over the past 6 months. The symptoms typically start late in the afternoon and resolve within 2 days. She felt well throughout a recent month away from home, but the symptoms recurred during her first week back. She is a retired payroll clerk and has never smoked. Temperature is 37.9°C (100.2°F), pulse is 96/min, and respirations are 21/min. There are fine crackles bilaterally. CT scan of the chest shows ill-defined centrilobular nodules and patchy areas of air trapping. Bronchoalveolar lavage fluid contains an increased proportion of lymphocytes. Which of the following activities is most likely to be identified on further history?",
    options: [
      { label: "A", text: "Burning charcoal to heat an enclosed porch" },
      { label: "B", text: "Cleaning the cages of pet pigeons" },
      { label: "C", text: "Cutting stone tiles in a home workshop" },
      { label: "D", text: "Removing asbestos pipe insulation in a basement" }
    ],
    answer: "B"
  },
  {
    id: "q705",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "genetics"],
    stem: "A 22-year-old woman comes to the office after painful cramps in both hands interrupted her shift at a restaurant. Similar episodes began in high school. She has had no vomiting or diarrhea and takes no medications. Her younger brother takes a potassium supplement for an illness diagnosed in childhood. Blood pressure is 102/64 mm Hg. Results of serum studies are shown:\n\nPotassium: 2.9 mEq/L\nChloride: 93 mEq/L\nBicarbonate: 33 mEq/L\nMagnesium: 1.2 mg/dL\n\nUrinary calcium excretion is below the reference range despite a normal serum calcium concentration. In which of the following nephron segments is sodium chloride reabsorption most likely impaired?",
    options: [
      { label: "A", text: "Collecting tubule" },
      { label: "B", text: "Early distal convoluted tubule" },
      { label: "C", text: "Proximal convoluted tubule" },
      { label: "D", text: "Thick ascending limb" },
      { label: "E", text: "Thin descending limb" }
    ],
    answer: "B"
  },
  {
    id: "q706",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 71-year-old man comes to the emergency department after passing several small blood clots in his urine this morning. His urine also turned red twice last month and cleared each time without treatment. He has had no pain on urination, fever, or pain in his back. He has never smoked cigarettes. He is retired and had the same job for 36 years. Vital signs are within normal limits. The abdomen is soft, and neither flank is tender to percussion. Urinalysis shows numerous erythrocytes and no casts. Ultrasonography shows an irregular mass projecting into the bladder lumen that does not move when he turns onto his side. Which of the following activities in his occupational history would most strongly support the suspected diagnosis?",
    options: [
      { label: "A", text: "Cutting granite countertops" },
      { label: "B", text: "Fabricating polyvinyl chloride from its monomer" },
      { label: "C", text: "Installing asbestos insulation" },
      { label: "D", text: "Manufacturing textile dyes" },
      { label: "E", text: "Mining uranium ore" }
    ],
    answer: "D"
  },
  {
    id: "q707",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "histology-cell-biology"],
    stem: "A 16-year-old boy is brought to the office for screening after his father underwent colectomy. His father had hundreds of adenomas, one of which contained invasive cancer. The boy feels well. Colonoscopy shows numerous small adenomas throughout the colon. Genetic testing of normal colonic mucosa shows one functional copy of the familial tumor suppressor gene. An adenoma has lost the remaining functional copy. Which of the following is the most likely direct consequence of this loss in the adenoma?",
    options: [
      { label: "A", text: "Activation of β-catenin signaling" },
      { label: "B", text: "Constitutive activation of KRAS" },
      { label: "C", text: "Failure to repair mismatched bases" },
      { label: "D", text: "Loss of p53-mediated cell cycle arrest" },
      { label: "E", text: "Silencing of the retinoblastoma protein" }
    ],
    answer: "A"
  },
  {
    id: "q708",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "An investigator exposes purified human gastric parietal cells to a substance normally released in the stomach. The preparation contains no other gastric cells. The graph shows the responses of the cells to the substance and to vehicle alone. Which of the following substances was most likely added?",
    options: [
      { label: "A", text: "Acetylcholine" },
      { label: "B", text: "Gastrin" },
      { label: "C", text: "Histamine" },
      { label: "D", text: "Prostaglandin E₂" },
      { label: "E", text: "Somatostatin" }
    ],
    answer: "C",
    media: { src: "img/q708-gastric-cell-response.svg", alt: "Grouped bars compare vehicle with substance X. All vehicle bars are at 1. With X, acid secretion rises to 2.4 times baseline and intracellular cyclic AMP rises to 3 times baseline. Cytosolic calcium remains at baseline." }
  },
  {
    id: "q709",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 46-year-old woman comes to the emergency department because of pain in the upper abdomen that woke her seven hours ago and has since spread to her back. She has vomited three times. During the past month she twice had pain under her right ribs after dinner, but each episode resolved within an hour. She does not drink alcohol and takes no medications. Temperature is 37.3°C (99.1°F), pulse is 106/min, respirations are 20/min, and blood pressure is 110/72 mm Hg. There is tenderness in the epigastrium without rigidity. Serum lipase activity is 1060 U/L (reference range, 10–60), and total bilirubin concentration is 2.2 mg/dL. Ultrasonography shows several small mobile stones in the gallbladder, a normal gallbladder wall, and mild dilation of the common bile duct. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute ascending cholangitis" },
      { label: "B", text: "Acute biliary pancreatitis" },
      { label: "C", text: "Acute calculous cholecystitis" },
      { label: "D", text: "Biliary colic" },
      { label: "E", text: "Gallstone ileus" }
    ],
    answer: "B"
  },
  {
    id: "q710",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["genetics", "physiology"],
    stem: "A 12-year-old girl is brought to the office after genetic testing shows the same inactivating GNAS variant that her father carries. He has had short stature and shortened fourth metacarpals since childhood. During an episode of muscle spasms at age 11 years, he had a low serum calcium concentration and an elevated parathyroid hormone concentration. The girl also has shortened fourth metacarpals. She takes no medications or supplements. Which of the following sets of serum findings is most likely in the girl?",
    optionHeaders: ["Parathyroid Hormone", "Calcium"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "C", text: "Increased, Normal", cells: ["Increased", "Normal"] },
      { label: "D", text: "Normal, Decreased", cells: ["Normal", "Decreased"] },
      { label: "E", text: "Normal, Normal", cells: ["Normal", "Normal"] }
    ],
    answer: "E"
  },
  {
    id: "q711",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 37-year-old woman, gravida 3, para 2, at 33 weeks' gestation comes to the office for a scheduled follow-up visit. She has had two cesarean deliveries. A schematic of today's ultrasonographic findings is shown. Which of the following complications is most likely to develop as a result of this finding?",
    options: [
      { label: "A", text: "Bleeding with fetal bradycardia at rupture of membranes" },
      { label: "B", text: "Fever with uterine tenderness" },
      { label: "C", text: "Painless vaginal bleeding before labor" },
      { label: "D", text: "Sudden vaginal bleeding with persistent uterine pain" }
    ],
    answer: "C",
    media: { src: "img/q711-placental-position.svg", alt: "Schematic longitudinal section of the pregnant uterus. The placenta lines the lower uterine wall, passes directly over the opening into the cervical canal, and continues onto the opposite wall." }
  },
  {
    id: "q712",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "gross-anatomy-embryology"],
    stem: "A newborn boy is examined after delivery at 38 weeks' gestation. He has a depressed nasal bridge and unusually short fingers. X-rays show numerous punctate calcifications in the developing epiphyses. His mother had a mechanical mitral valve placed several years ago. She took an oral medication to prevent thrombosis until she learned she was pregnant at 10 weeks' gestation. The drug responsible for the infant's findings most likely acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Activation of antithrombin" },
      { label: "B", text: "Direct inhibition of factor Xa" },
      { label: "C", text: "Direct inhibition of thrombin" },
      { label: "D", text: "Inhibition of platelet cyclooxygenase" },
      { label: "E", text: "Inhibition of vitamin K epoxide reductase" }
    ],
    answer: "E"
  },
  {
    id: "q713",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 53-year-old woman comes to the office for a routine health examination. Her menstrual periods became irregular four years ago and stopped 18 months ago. She sometimes wakes at night feeling hot and throws off the blankets. She has never used menopausal hormone therapy. Her mother sustained a hip fracture at 71 years of age. Compared with when this patient had regular menstrual cycles, which of the following sets of changes is most likely now?",
    optionHeaders: ["Serum Estradiol", "Serum FSH", "Osteoclast Activity"],
    options: [
      { label: "A", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "B", text: "Decreased, Increased, Decreased", cells: ["Decreased", "Increased", "Decreased"] },
      { label: "C", text: "Decreased, Increased, Increased", cells: ["Decreased", "Increased", "Increased"] },
      { label: "D", text: "Increased, Decreased, Increased", cells: ["Increased", "Decreased", "Increased"] },
      { label: "E", text: "Increased, Increased, Increased", cells: ["Increased", "Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q714",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "A 9-day-old girl is brought to the office after an abnormal newborn screening result. Serum studies confirm a markedly elevated thyroid-stimulating hormone concentration and a low free thyroxine concentration. Treatment with levothyroxine is begun, and her thyroid-stimulating hormone concentration decreases. In cultured pituitary cells, an inhibitor of type 2 deiodinase weakens the ability of thyroxine to suppress thyroid-stimulating hormone production. Adding which of the following substances would most directly restore that response despite continued inhibition?",
    options: [
      { label: "A", text: "Diiodotyrosine" },
      { label: "B", text: "Iodide" },
      { label: "C", text: "Monoiodotyrosine" },
      { label: "D", text: "Reverse triiodothyronine" },
      { label: "E", text: "Triiodothyronine" }
    ],
    answer: "E"
  },
  {
    id: "q715",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "pathology"],
    stem: "A 58-year-old woman returns to the oncology clinic four months after starting an antibody for invasive ductal carcinoma of the breast. Before treatment, the tumor showed strong, complete circumferential staining of the cell membrane on a test used to select the antibody. Estrogen and progesterone receptor tests were negative. She now becomes short of breath when she carries groceries upstairs. Echocardiography shows a left ventricular ejection fraction of 40%, compared with 62% before treatment. Which of the following is the most likely target of this antibody?",
    options: [
      { label: "A", text: "CD20" },
      { label: "B", text: "Epidermal growth factor receptor 1" },
      { label: "C", text: "Human epidermal growth factor receptor 2" },
      { label: "D", text: "Programmed cell death protein 1" },
      { label: "E", text: "Vascular endothelial growth factor" }
    ],
    answer: "C"
  },
  {
    id: "q716",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry"],
    stem: "A 41-year-old man develops a dry, scaling eruption during a prolonged admission after multiple small-bowel resections. For seven weeks he has received his nutrition intravenously. A pharmacy review shows that he received the prescribed amino acids, dextrose, vitamins, and trace minerals during this period, but his lipid infusion was omitted. Plasma analysis shows a fall in arachidonic acid compared with a sample obtained on admission. Replacing which of the following dietary fatty acids would most directly restore his ability to synthesize this compound?",
    options: [
      { label: "A", text: "Alpha-linolenic acid" },
      { label: "B", text: "Linoleic acid" },
      { label: "C", text: "Oleic acid" },
      { label: "D", text: "Palmitic acid" }
    ],
    answer: "B"
  },
  {
    id: "q717",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry", "genetics"],
    stem: "Investigators compare equal amounts of Ras protein from a pancreatic tumor and adjacent normal tissue. At the outset, each protein molecule carries one GTP molecule. Over the interval shown, bound GTP can become bound GDP, but no nucleotide can enter or leave. The graph shows the fraction of each sample that still carries GTP. Which change in the tumor protein best accounts for the curves?",
    options: [
      { label: "A", text: "Faster dissociation of GDP" },
      { label: "B", text: "Faster hydrolysis of GTP" },
      { label: "C", text: "Slower association with GTP" },
      { label: "D", text: "Slower dissociation of GDP" },
      { label: "E", text: "Slower hydrolysis of GTP" }
    ],
    answer: "E",
    media: { src: "img/q717-time-course.svg", alt: "Two time courses show the percentage of normal and tumor-derived protein carrying GTP." }
  },
  {
    id: "q718",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology", "histology-cell-biology"],
    stem: "A 63-year-old woman comes to the office after her dentist finds several new cavities at the gumline. Over the past year she has begun drinking water with every bite of bread. She also keeps lubricating drops in her purse because her eyes often feel gritty late in the day. She takes no medications and has never received radiation therapy. Examination shows scant saliva beneath the tongue and mild symmetric enlargement of the parotid glands without a discrete mass. She has no fever or tenderness. Serum testing for anti-Ro antibodies is negative. A specimen is obtained from a minor salivary gland in the lower lip. Which of the following findings would most strongly support the suspected diagnosis?",
    options: [
      { label: "A", text: "Extracellular deposits with apple-green birefringence" },
      { label: "B", text: "Focal aggregates of lymphocytes around ducts" },
      { label: "C", text: "Islands of epithelial cells in chondromyxoid stroma" },
      { label: "D", text: "Noncaseating granulomas" },
      { label: "E", text: "Suppurative inflammation within ducts" }
    ],
    answer: "B"
  },
  {
    id: "q719",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 31-year-old man is brought to the emergency department after a fall from a bicycle. He is alert but cannot move his legs or grip the examiner’s fingers. His pulse is 44/min and blood pressure is 76/42 mm Hg. The skin of the legs is warm. Breath sounds are equal bilaterally. Bedside ultrasonography shows no pericardial fluid and no free fluid in the abdomen. CT shows a fracture-dislocation at C6. Which of the following is the most likely cause of this patient’s hypotension?",
    options: [
      { label: "A", text: "Acute blood loss" },
      { label: "B", text: "Cardiac tamponade" },
      { label: "C", text: "Massive pulmonary embolism" },
      { label: "D", text: "Neurogenic shock" },
      { label: "E", text: "Tension pneumothorax" }
    ],
    answer: "D"
  },
  {
    id: "q720",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators measure walking distance in 28 adults before and after rehabilitation. Each participant completes both assessments. The distribution of the within-person changes is approximately normal, with no extreme values. The investigators wish to test whether the population mean change from baseline is zero. Which of the following is the most appropriate statistical test?",
    options: [
      { label: "A", text: "Chi-square test of independence" },
      { label: "B", text: "Fisher exact test" },
      { label: "C", text: "Independent two-sample t test" },
      { label: "D", text: "Paired t test" },
      { label: "E", text: "Wilcoxon rank-sum test" }
    ],
    answer: "D"
  },
  {
    id: "q721",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A public health analyst obtains two percentages for each of 12 counties in the same year. One comes from a transportation survey and the other from a health survey. The records of individual residents cannot be linked. The results are shown, with one point per county. Which row best describes the observed relationship between walking to work and hypertension?",
    optionHeaders: ["Across Counties", "Within Counties Among Individuals"],
    options: [
      { label: "A", text: "Negative, Negative", cells: ["Negative", "Negative"] },
      { label: "B", text: "Negative, Positive", cells: ["Negative", "Positive"] },
      { label: "C", text: "Negative, Undetermined", cells: ["Negative", "Undetermined"] },
      { label: "D", text: "Positive, Negative", cells: ["Positive", "Negative"] },
      { label: "E", text: "Positive, Positive", cells: ["Positive", "Positive"] },
      { label: "F", text: "Positive, Undetermined", cells: ["Positive", "Undetermined"] }
    ],
    answer: "C",
    media: { src: "img/q721-county-survey.svg", alt: "Scatter plot of two survey percentages across 12 counties." }
  },
  {
    id: "q722",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 65-year-old man and his spouse return to the office to discuss his recent diagnosis of Parkinson disease. The physician answers a question about medication. The patient then looks down and says, “My father had this. The part I remember is my mother fastening his shirt every morning. I keep seeing myself in that chair.” His spouse reaches for his hand. Which of the following is the most appropriate response by the physician at this point?",
    options: [
      { label: "A", text: "“Could we talk about the kinds of help your spouse might be able to provide?”" },
      { label: "B", text: "“How much of your father’s treatment history do you remember?”" },
      { label: "C", text: "“Some people are independent for years. Would it help to hear about them?”" },
      { label: "D", text: "“That memory sounds frightening. What about it weighs on you most?”" },
      { label: "E", text: "“Would you like to meet an occupational therapist to discuss getting dressed?”" }
    ],
    answer: "D"
  },
  {
    id: "q723",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 46-year-old man comes to the office for an annual examination. He writes “three drinks a week” on his health questionnaire. When the physician asks about the entry, he says, “That’s an average. I can go weeks without a drink. Then my brothers come over for a game.” The physician wants to learn whether the weekly average conceals episodes of heavy drinking. Which of the following questions best obtains the missing information?",
    options: [
      { label: "A", text: "“Do you ever wish you drank less at those gatherings?”" },
      { label: "B", text: "“Has anyone in your family been concerned about your drinking?”" },
      { label: "C", text: "“How many alcohol-free days do you have in a usual month?”" },
      { label: "D", text: "“On the day you drank the most this past year, what and how much did you drink?”" },
      { label: "E", text: "“What makes you more likely to drink when your brothers are there?”" }
    ],
    answer: "D"
  },
  {
    id: "q724",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 16-year-old girl returns for a follow-up visit. She has been discussing her use of sugar-sweetened beverages with the physician. She says, “I’ve decided I want to drink water instead. I already know why. School starts Monday and I’d like to try it then, but I always end up at the vending machine.” Which of the following responses by the physician best supports her at this stage?",
    options: [
      { label: "A", text: "“Could we review how sugary drinks affect your health before you start?”" },
      { label: "B", text: "“How would your day look if your family stopped buying sweetened drinks?”" },
      { label: "C", text: "“What are the good and bad things about continuing to drink soda?”" },
      { label: "D", text: "“What made you decide that drinking water matters to you?”" },
      { label: "E", text: "“Which drink on Monday would you like to replace, and how could you have water ready?”" }
    ],
    answer: "E"
  },
  {
    id: "q725",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "A healthy term newborn becomes cool while being dried after delivery. Sympathetic stimulation increases heat production in the adipose tissue between the scapulae. Compared with the resting state, which of the following changes in oxygen use and ATP yield is most likely in the mitochondria of this tissue?",
    optionHeaders: ["Oxygen Consumption", "ATP per Molecule of Oxygen Consumed"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q726",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology", "genetics"],
    stem: "A 9-year-old girl is referred after bleeding persisted for several hours following extraction of a primary tooth. She has had nosebleeds since early childhood. Her platelet count and morphology, prothrombin time, partial thromboplastin time, and plasma fibrinogen concentration are within the reference ranges. The responses of her platelets and control platelets to three reagents are shown. Deficient function of which of the following platelet receptors best explains the pattern?",
    options: [
      { label: "A", text: "ADP receptor P2Y12" },
      { label: "B", text: "Collagen receptor GPVI" },
      { label: "C", text: "Fibrinogen receptor GPIIb/IIIa" },
      { label: "D", text: "Protease-activated receptor 1" },
      { label: "E", text: "Thromboxane A₂ receptor" },
      { label: "F", text: "Von Willebrand factor receptor GPIb" }
    ],
    answer: "C",
    media: { src: "img/q726-platelet-traces.svg", alt: "Platelet light-transmission recordings are shown for the patient and a control after addition of three different reagents." }
  },
  {
    id: "q727",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pathology", "biochemistry"],
    stem: "A 12-day-old boy is brought to the emergency department because of recurrent bleeding from the umbilical stump. A clot forms with pressure, but bleeding resumes several hours later. He received vitamin K at birth. There are no petechiae. Laboratory studies show:\n\nPlatelet count: 264,000/mm³\nProthrombin time: 12 seconds (reference 11–14)\nPartial thromboplastin time: 32 seconds (reference 25–40)\nFibrinogen: 260 mg/dL (reference 150–400)\n\nWhich of the following steps in hemostasis is most likely impaired?",
    options: [
      { label: "A", text: "Cleavage of fibrinogen by thrombin" },
      { label: "B", text: "Cross-linking of fibrin strands" },
      { label: "C", text: "Generation of thrombin from prothrombin" },
      { label: "D", text: "Proteolytic activation of factor X" },
      { label: "E", text: "Release of platelet granule contents" }
    ],
    answer: "B"
  },
  {
    id: "q728",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "histology-cell-biology", "gross-anatomy-embryology"],
    stem: "A 22-year-old man undergoes emergency splenectomy after a bicycle crash. A schematic transverse section of an uninjured portion of the specimen is shown. Which of the labeled regions normally has the highest concentration of T lymphocytes?",
    options: [
      { label: "A", text: "A" },
      { label: "B", text: "B" },
      { label: "C", text: "C" },
      { label: "D", text: "D" },
      { label: "E", text: "E" }
    ],
    answer: "A",
    media: { src: "img/q728-splenic-section.svg", alt: "Schematic section of the spleen with five lettered regions and a central arteriole identified by a separate leader." }
  },
  {
    id: "q729",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 74-year-old woman comes to the office because her vision has become blurry in both eyes over the past month. She has also had morning headaches and three nosebleeds that took several minutes of pressure to stop. She has no bone pain. Examination shows enlarged, tortuous retinal veins and scattered retinal hemorrhages. Her hemoglobin concentration is 9.3 g/dL. Serum calcium and creatinine concentrations are within the reference ranges. Serum protein electrophoresis shows a narrow peak in the gamma region. A marrow specimen contains an infiltrate of small mature lymphocytes, cells with features of both lymphocytes and plasma cells, and scattered mature plasma cells. The physician requests immunofixation of the serum protein responsible for her symptoms. Which of the following heavy-chain classes is most likely to be identified?",
    options: [
      { label: "A", text: "IgA" },
      { label: "B", text: "IgD" },
      { label: "C", text: "IgE" },
      { label: "D", text: "IgG" },
      { label: "E", text: "IgM" }
    ],
    answer: "E"
  },
  {
    id: "q730",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 68-year-old man comes to the office because he feels full after eating half of his usual portions. For several months he has needed to loosen his belt even though he has lost weight. He has no history of cancer or chemotherapy. The spleen extends nearly to the left iliac crest. There is no lymphadenopathy. Laboratory studies show:\n\nHemoglobin: 8.8 g/dL\nLeukocyte count: 19,600/mm³\nPlatelet count: 540,000/mm³\n\nThe peripheral blood contains nucleated erythrocytes, immature granulocytes, and numerous teardrop-shaped erythrocytes. The physician obtains no marrow on two attempts at aspiration from the posterior iliac crest and takes a core biopsy instead. Which of the following findings in the core would best account for the blood film and difficulty obtaining the aspirate?",
    options: [
      { label: "A", text: "Aggregates of plasma cells with light-chain restriction" },
      { label: "B", text: "Atypical megakaryocytes with extensive reticulin deposition" },
      { label: "C", text: "Diffuse replacement by maturing small lymphocytes" },
      { label: "D", text: "Loss of hematopoietic cells with fatty replacement" },
      { label: "E", text: "Sheets of lymphoblasts with scant cytoplasm" }
    ],
    answer: "B"
  },
  {
    id: "q731",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "physiology"],
    stem: "A 30-year-old woman comes to the office because of double vision. When she looks to the left, her right eye stops at the midline and her left eye shows nystagmus. Both eyes turn inward when she focuses on a pencil approaching her nose. A lesion in which of the following structures most directly accounts for these findings?",
    options: [
      { label: "A", text: "Left abducens nerve" },
      { label: "B", text: "Left medial longitudinal fasciculus" },
      { label: "C", text: "Right abducens nerve" },
      { label: "D", text: "Right medial longitudinal fasciculus" },
      { label: "E", text: "Right oculomotor nerve" }
    ],
    answer: "D"
  },
  {
    id: "q732",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "physiology"],
    stem: "A 5-day-old girl is being evaluated in the neonatal intensive care unit because of recurrent seizures despite antiseizure medication. Serum glucose, sodium, and calcium concentrations are normal. Under continuous monitoring, the seizures stop after administration of pyridoxine. Testing confirms an inherited disorder that leaves neurons deficient in the active form of this vitamin. Which of the following conversions in the brain is directly dependent on the cofactor restored by treatment?",
    options: [
      { label: "A", text: "Choline to acetylcholine" },
      { label: "B", text: "Dopamine to norepinephrine" },
      { label: "C", text: "Glutamate to GABA" },
      { label: "D", text: "Glutamine to glutamate" },
      { label: "E", text: "Tyrosine to levodopa" }
    ],
    answer: "C"
  },
  {
    id: "q733",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 67-year-old woman comes to the office because the room seems to turn when she rolls onto her right side in bed. Six episodes have occurred in the past week. Each begins a few seconds after she turns and stops in less than a minute if she lies still. She also had one episode while tilting her head back to reach a high shelf. Between spells she can walk to the store and read without difficulty. She has no ringing in her ears, change in hearing, headaches, or double vision. Her gait, coordination, and ocular movements are normal while she is seated. The physician turns her head 45 degrees to the right and rapidly lowers her into a supine position with her neck extended. Torsion is described by the direction in which the upper poles of the eyes rotate. When the maneuver provokes her usual vertigo, which of the following fast-phase eye movements is most likely?",
    options: [
      { label: "A", text: "Downward with torsion toward the left ear" },
      { label: "B", text: "Downward with torsion toward the right ear" },
      { label: "C", text: "Horizontal toward the left ear" },
      { label: "D", text: "Upward with torsion toward the left ear" },
      { label: "E", text: "Upward with torsion toward the right ear" }
    ],
    answer: "E"
  },
  {
    id: "q734",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "gross-anatomy-embryology"],
    stem: "A 69-year-old woman comes to the office because of burning pain over the right forehead followed by a rash. Grouped vesicles extend from the scalp onto the right upper eyelid without crossing the midline. She can read the eye chart with either eye. On closer examination, the physician sees several additional vesicles on the tip of the nose and tests corneal sensation. Involvement of which of the following nerves explains why this additional skin finding increases concern for corneal disease?",
    options: [
      { label: "A", text: "Frontal" },
      { label: "B", text: "Infraorbital" },
      { label: "C", text: "Lacrimal" },
      { label: "D", text: "Nasociliary" },
      { label: "E", text: "Zygomatic" }
    ],
    answer: "D"
  },
  {
    id: "q735",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 37-year-old woman comes to the office because of increasing pain in her left knee when she stands. The area just above the knee is swollen and tender. A drawing of the distal femoral lesion on x-ray is shown. Which of the following findings is most likely on biopsy of this lesion?",
    options: [
      { label: "A", text: "Atypical cells laying down osteoid" },
      { label: "B", text: "Cartilage covering a bony outgrowth" },
      { label: "C", text: "Lobules of atypical hyaline cartilage" },
      { label: "D", text: "Multinucleated osteoclast-like cells among stromal cells" },
      { label: "E", text: "Sheets of small round blue cells" }
    ],
    answer: "D",
    media: { src: "img/q735-femoral-lesion.svg", alt: "Frontal schematic of the distal femur. The eccentric lucent, internally septated lesion nearly abuts the articular surface of one condyle. There is no periosteal elevation or external bony projection." }
  },
  {
    id: "q736",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 14-year-old boy is brought to the office after his teacher noticed him limping between classes. For the past six weeks he has had an ache in his right thigh that he feels most strongly near the knee. It is worse after a long walk and improves when he sits. He does not recall a fall or twisting injury. His mother says he has outgrown two pairs of shoes this year. He is 168 cm (5 ft 6 in) tall and weighs 87 kg (192 lb), with a BMI of 31 kg/m². He is afebrile. There is no knee effusion or focal knee tenderness. He can bear weight, but takes a shorter step on the right. Which of the following findings on examination of the hip is most characteristic of the suspected disorder?",
    options: [
      { label: "A", text: "Contralateral pelvic drop during single-leg stance" },
      { label: "B", text: "External rotation of the thigh during passive hip flexion" },
      { label: "C", text: "Groin pain on resisted hip adduction" },
      { label: "D", text: "Lateral hip pain on palpation of the greater trochanter" },
      { label: "E", text: "Pain at the ischial tuberosity on resisted knee flexion" }
    ],
    answer: "B"
  },
  {
    id: "q737",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 27-year-old man returns for follow-up after falling from his bicycle onto his outstretched right hand. Initial wrist x-rays were read as normal. MRI now shows a transverse fracture through the waist of the carpal bone at the base of the anatomic snuffbox. Which combination best describes the principal arterial supply to the proximal fragment before the injury?",
    optionHeaders: ["Artery of Origin", "Direction of Intraosseous Flow"],
    options: [
      { label: "A", text: "Radial, Distal to proximal", cells: ["Radial", "Distal to proximal"] },
      { label: "B", text: "Radial, Proximal to distal", cells: ["Radial", "Proximal to distal"] },
      { label: "C", text: "Ulnar, Distal to proximal", cells: ["Ulnar", "Distal to proximal"] },
      { label: "D", text: "Ulnar, Proximal to distal", cells: ["Ulnar", "Proximal to distal"] }
    ],
    answer: "A"
  },
  {
    id: "q738",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["genetics", "biochemistry"],
    stem: "A 5-month-old girl is brought to the ophthalmologist because her eyes oscillate from side to side and she turns away from bright light. Since birth, her skin and hair have lacked pigment. Her parents have normal pigmentation. Genetic testing identifies two inactivating variants in the gene for a copper-dependent enzyme in melanosomes. In this infant’s melanocytes, conversion of which of the following substrates to its product is most directly impaired?",
    options: [
      { label: "A", text: "Dopamine to norepinephrine" },
      { label: "B", text: "L-DOPA to dopamine" },
      { label: "C", text: "Phenylalanine to tyrosine" },
      { label: "D", text: "Tryptophan to serotonin" },
      { label: "E", text: "Tyrosine to L-DOPA" }
    ],
    answer: "E"
  },
  {
    id: "q739",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 67-year-old woman comes to the office for follow-up of peripheral artery disease. She has stopped smoking and participates in a supervised walking program. Her left calf still begins to ache after she walks two blocks and feels better within minutes of stopping. Her physician adds cilostazol. Which of the following changes in platelets and peripheral arteries is expected as a direct result of the drug’s action?",
    optionHeaders: ["Platelet Cyclic AMP", "Vascular Smooth Muscle Tone"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q740",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 61-year-old man comes to the office because his abdomen has become swollen and his shoes no longer fit. He underwent radiation therapy for a mediastinal tumor 20 years ago. His lungs are clear, and there is bilateral ankle edema. The jugular venous pulse rises when he takes a deep breath. CT scan shows a thickened, calcified pericardium. Which of the following best explains the change in the neck veins during inspiration?",
    options: [
      { label: "A", text: "Decreased systemic venous return" },
      { label: "B", text: "Impaired accommodation of venous return by the right ventricle" },
      { label: "C", text: "Increased emptying of the right atrium" },
      { label: "D", text: "Reduced resistance to right ventricular filling" },
      { label: "E", text: "Systolic reflux from the right ventricle into the right atrium" }
    ],
    answer: "B"
  },
  {
    id: "q741",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "gross-anatomy-embryology"],
    stem: "A 72-year-old woman comes to the clinic because of palpitations and lightheadedness. Blood pressure is 118/72 mm Hg. A lead II rhythm strip is shown. Which of the following mechanisms most likely sustains the atrial rhythm?",
    options: [
      { label: "A", text: "Automatic firing of an ectopic atrial focus" },
      { label: "B", text: "Conduction around multiple shifting atrial circuits" },
      { label: "C", text: "Reentry between an accessory pathway and the atrioventricular node" },
      { label: "D", text: "Reentry through the cavotricuspid isthmus" },
      { label: "E", text: "Triggered activity originating in the pulmonary veins" }
    ],
    answer: "D",
    media: { src: "img/q741-atrial-rhythm.svg", alt: "A lead II tracing with continuous regular negative sawtooth deflections at approximately five per second and narrow ventricular complexes at one third that rate. A one-second calibration bar is shown." }
  },
  {
    id: "q742",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 74-year-old man with exertional chest pressure undergoes cardiac catheterization. The central aortic pressure is 116/58 mm Hg. The left ventricular systolic pressure is 170 mm Hg, and the left ventricular end-diastolic pressure is 24 mm Hg. There is no obstructive disease in the epicardial coronary arteries. Which of the following best estimates the pressure gradient driving blood flow to the left ventricular subendocardium at the end of diastole?",
    options: [
      { label: "A", text: "24 mm Hg" },
      { label: "B", text: "34 mm Hg" },
      { label: "C", text: "54 mm Hg" },
      { label: "D", text: "58 mm Hg" },
      { label: "E", text: "92 mm Hg" },
      { label: "F", text: "116 mm Hg" }
    ],
    answer: "B"
  },
  {
    id: "q743",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 34-year-old woman comes to the office for follow-up after completing treatment for pneumonia. Her fever has resolved, but the cough that preceded it has persisted. During the past year she has been treated twice for pneumonia involving the same region of the right lung. On occasion the sputum contains streaks of blood. She has never smoked. Temperature is 36.7°C (98.1°F), and pulse is 76/min. Examination shows a localized expiratory wheeze over the right midlung. CT scan shows a well-circumscribed mass projecting into the bronchus of the right middle lobe, with partial collapse of the lobe beyond it. Histologic examination shows nests of uniform cells with finely granular chromatin. No necrosis is seen, and mitoses are rare. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Adenocarcinoma" },
      { label: "B", text: "Bronchial carcinoid tumor" },
      { label: "C", text: "Pulmonary hamartoma" },
      { label: "D", text: "Small cell carcinoma" },
      { label: "E", text: "Squamous cell carcinoma" }
    ],
    answer: "B"
  },
  {
    id: "q744",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 63-year-old man comes to the emergency department after an episode of sharp pain in the right flank accompanied by red urine. He has type 2 diabetes mellitus and has taken analgesics daily for chronic back pain for many years. He passes a soft, tan fragment in his urine and his pain subsides. Urinalysis shows:\n\nErythrocytes: more than 100/hpf\nLeukocytes: 2/hpf\nCasts: none\n\nMicroscopic examination of the fragment shows coagulative necrosis with outlines of parallel collecting ducts. Which of the following structures most likely gave rise to the fragment?",
    options: [
      { label: "A", text: "Glomerular tuft" },
      { label: "B", text: "Interlobular artery" },
      { label: "C", text: "Renal cortical column" },
      { label: "D", text: "Renal pelvic lining" },
      { label: "E", text: "Tip of a renal pyramid" }
    ],
    answer: "E"
  },
  {
    id: "q745",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "Two samples of blood from the same healthy volunteer are held at 37°C (98.6°F). One sample is equilibrated with a high oxygen tension and the other with a low oxygen tension. At several carbon dioxide tensions, an investigator measures the total carbon dioxide content of each sample. Results are shown in the figure. Compared with hemoglobin in sample S, hemoglobin in sample R most likely has which of the following properties?",
    optionHeaders: ["Affinity for Protons", "Capacity to Form Carbamino Compounds"],
    options: [
      { label: "A", text: "Increased, Increased", cells: ["Increased", "Increased"] },
      { label: "B", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "C", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "D", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] }
    ],
    answer: "A",
    media: { src: "img/q745-gas-content.svg", alt: "Two curves, R and S, plot total carbon dioxide content against carbon dioxide tension in matched blood samples." }
  },
  {
    id: "q746",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 23-year-old woman comes to the office because of 2 days of pain on urination and frequent passage of small amounts of urine. She has no fever, flank pain, or vaginal discharge. Examination shows mild suprapubic tenderness. A midstream urine specimen contains numerous leukocytes and very few squamous epithelial cells. Culture yields abundant growth of a single organism. The laboratory reports gram-positive cocci in clusters that are catalase positive, coagulase negative, and resistant to novobiocin. Which of the following organisms was most likely isolated?",
    options: [
      { label: "A", text: "Enterococcus faecalis" },
      { label: "B", text: "Staphylococcus aureus" },
      { label: "C", text: "Staphylococcus epidermidis" },
      { label: "D", text: "Staphylococcus saprophyticus" },
      { label: "E", text: "Streptococcus agalactiae" }
    ],
    answer: "D"
  },
  {
    id: "q747",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 72-year-old man comes to the physician because of 5 months of shortness of breath and a dull ache on the right side of his chest. He used to remove old pipe insulation at a naval maintenance facility. He has smoked one pack of cigarettes daily for 42 years. The right lower chest is dull to percussion. Thoracentesis yields blood-tinged fluid, which reaccumulates over the next month. CT scan shows nodular thickening that extends along the pleural fissures and surrounds the right lung. No dominant mass is seen in the lung parenchyma. Biopsy of a pleural nodule shows malignant epithelioid cells invading adjacent fat. Which of the following pairs of immunohistochemical stains would best support the most likely origin of these cells?",
    options: [
      { label: "A", text: "Arginase-1 and HepPar-1" },
      { label: "B", text: "Calretinin and WT1" },
      { label: "C", text: "CD31 and ERG" },
      { label: "D", text: "CDX2 and CK20" },
      { label: "E", text: "Chromogranin and synaptophysin" },
      { label: "F", text: "Napsin A and TTF-1" }
    ],
    answer: "B"
  },
  {
    id: "q748",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 78-year-old man comes to the office because he sometimes coughs when he resumes speaking after a meal. On two occasions he has brought up food he ate several hours earlier. A lateral contrast swallow shows a posterior pouch arising above the upper esophageal sphincter. The pouch projects through a weak area in the inferior pharyngeal constrictor. Which of the following muscles forms the upper border of this area?",
    options: [
      { label: "A", text: "Cricopharyngeus" },
      { label: "B", text: "Palatopharyngeus" },
      { label: "C", text: "Salpingopharyngeus" },
      { label: "D", text: "Stylopharyngeus" },
      { label: "E", text: "Thyropharyngeus" }
    ],
    answer: "E"
  },
  {
    id: "q749",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "nutrition"],
    stem: "A 42-year-old woman comes to the office because of 5 weeks of loose, watery stools and bloating. She recently stopped smoking and now keeps a supply of hard candies at her desk. She eats her usual meals and has had no fever, weight loss, blood in her stool, or nighttime diarrhea. A lactose-free diet did not change her symptoms. She takes no medications. Examination shows a soft abdomen without tenderness. Stool studies obtained while she is eating her usual diet show:\n\nSodium: 35 mEq/L\nPotassium: 22 mEq/L\n\nUsing an assumed stool osmolality of 290 mOsm/kg, which of the following is the most likely explanation for her symptoms?",
    options: [
      { label: "A", text: "Bile acid stimulation of colonic secretion" },
      { label: "B", text: "Carcinoid tumor secretion of serotonin" },
      { label: "C", text: "Microscopic colitis" },
      { label: "D", text: "Sorbitol malabsorption" },
      { label: "E", text: "Vasoactive intestinal peptide excess" }
    ],
    answer: "D"
  },
  {
    id: "q750",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "physiology"],
    stem: "A 10-month-old girl is evaluated for poor growth, loose stools, and edema despite an adequate dietary protein intake. Serum albumin concentration is low. Urinalysis shows no protein. Duodenal fluid contains pancreatic protease precursors but little active protease. In the laboratory, addition of a normal duodenal brush-border enzyme to the fluid restores activation of several pancreatic proteases in succession. Which of the following precursors is the direct substrate of the added enzyme?",
    options: [
      { label: "A", text: "Chymotrypsinogen" },
      { label: "B", text: "Pepsinogen" },
      { label: "C", text: "Procarboxypeptidase" },
      { label: "D", text: "Proelastase" },
      { label: "E", text: "Trypsinogen" }
    ],
    answer: "E"
  },
  {
    id: "q751",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A newborn boy is examined 75 minutes after delivery because of jitteriness. He was born at 39 weeks' gestation and weighs 4550 g (10 lb). His mother had persistently elevated glucose concentrations during the final month of pregnancy. The infant is warm and well perfused. A specimen is collected immediately before glucose is administered. The plasma glucose concentration is 29 mg/dL. Compared with the appropriate metabolic response to hypoglycemia, which of the following sets of plasma findings is most likely in this infant?",
    optionHeaders: ["C-Peptide", "β-Hydroxybutyrate"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q752",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "A 27-year-old woman with regular menstrual periods participates in a research study of endometrial changes. Two ovarian hormones are measured serially over one spontaneous cycle. The hormone curves are shown, each plotted relative to its own peak. During the interval shaded in the figure, which of the following findings is most likely in an endometrial biopsy specimen?",
    options: [
      { label: "A", text: "Atrophic stroma with sparse inactive glands" },
      { label: "B", text: "Disintegrating functional layer with hemorrhage" },
      { label: "C", text: "Straight tubular glands with frequent mitoses" },
      { label: "D", text: "Tortuous glands with luminal secretions" }
    ],
    answer: "D",
    media: { src: "img/q752-ovarian-hormones.svg", alt: "Estradiol and progesterone concentrations are plotted against time during one cycle; a shaded interval marks the biopsy window." }
  },
  {
    id: "q753",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 32-year-old woman comes to the office because of palpitations and difficulty sleeping for 3 weeks. She delivered a healthy infant 4 months ago and is no longer breastfeeding. She takes no thyroid preparations or iodine-containing supplements and has had no recent radiographic contrast exposure. Pulse is 108/min. The thyroid gland is mildly enlarged and nontender. There is a fine tremor of the hands but no proptosis. Serum thyroid-stimulating hormone concentration is suppressed, free thyroxine concentration is elevated, and serum thyroglobulin concentration is elevated. Thyroglobulin antibodies are absent. Radioactive iodine uptake at 24 hours is 1% (reference range, 10%–30%). Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Exogenous thyroxine use" },
      { label: "B", text: "Graves disease" },
      { label: "C", text: "Postpartum thyroiditis" },
      { label: "D", text: "Subacute granulomatous thyroiditis" },
      { label: "E", text: "Toxic multinodular goiter" }
    ],
    answer: "C"
  },
  {
    id: "q754",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "genetics"],
    stem: "A 3-year-old boy undergoes repair of a right inguinal hernia. A uterine fundus and a fallopian tube are found near a testis in the hernia sac. He has a normally formed penis with a terminal urethral opening. His karyotype is 46,XY. Impaired signaling by which of the following during fetal development most directly explains the operative findings?",
    options: [
      { label: "A", text: "Activin" },
      { label: "B", text: "Anti-Müllerian hormone" },
      { label: "C", text: "Dihydrotestosterone" },
      { label: "D", text: "Human chorionic gonadotropin" },
      { label: "E", text: "Testosterone" }
    ],
    answer: "B"
  },
  {
    id: "q755",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 28-year-old woman with previously normal thyroid function comes to the clinic three months after starting a combined oral contraceptive. She takes no other medication and feels well. Her pulse is 72/min, and her thyroid gland is normal in size. A research study measures her thyroid hormones at this visit and compares them with her values before she started the contraceptive. Which of the following sets of changes is most likely?",
    optionHeaders: ["Total T4", "Free T4", "TSH"],
    options: [
      { label: "A", text: "Decreased, Decreased, Increased", cells: ["Decreased", "Decreased", "Increased"] },
      { label: "B", text: "Decreased, No change, No change", cells: ["Decreased", "No change", "No change"] },
      { label: "C", text: "Increased, Increased, Decreased", cells: ["Increased", "Increased", "Decreased"] },
      { label: "D", text: "Increased, No change, No change", cells: ["Increased", "No change", "No change"] },
      { label: "E", text: "No change, Decreased, Increased", cells: ["No change", "Decreased", "Increased"] },
      { label: "F", text: "No change, No change, No change", cells: ["No change", "No change", "No change"] }
    ],
    answer: "D"
  },
  {
    id: "q756",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 24-year-old man comes to urgent care because of fever, sore throat, and a rash on his trunk. His last HIV screen was negative four months ago. A laboratory HIV-1/2 antigen–antibody screen is reactive. A supplemental assay that differentiates HIV-1 from HIV-2 antibodies is nonreactive, and a separate plasma HIV-1 RNA test is positive. Which of the following analytes best explains the initial screening result?",
    options: [
      { label: "A", text: "Antibody to HIV-1 envelope protein" },
      { label: "B", text: "Antibody to HIV-2 envelope protein" },
      { label: "C", text: "HIV-1 capsid antigen" },
      { label: "D", text: "HIV-1 genomic RNA" },
      { label: "E", text: "HIV-1 proviral DNA" }
    ],
    answer: "C"
  },
  {
    id: "q757",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "nutrition", "pathology"],
    stem: "A 5-day-old boy is brought to the emergency department because of poor feeding and rapid breathing. He was born at term and fed well for the first two days. Studies show a high anion gap metabolic acidosis, ketonuria, and elevated plasma ammonia. Urine contains excess methylcitrate, but methylmalonic acid is within the reference range. The metabolic team selects a formula that limits amino acids whose breakdown supplies the metabolite accumulating immediately before the enzymatic block. Which of the following amino acids is one of these?",
    options: [
      { label: "A", text: "Alanine" },
      { label: "B", text: "Glycine" },
      { label: "C", text: "Leucine" },
      { label: "D", text: "Lysine" },
      { label: "E", text: "Valine" }
    ],
    answer: "E"
  },
  {
    id: "q758",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "genetics", "pathology"],
    stem: "An 8-month-old girl is referred for restricted joint movement and thickened gums. Fibroblasts from the infant and from a healthy control are grown in separate dishes with equal numbers of viable cells. The activities of three unrelated lysosomal hydrolases are measured in each cell preparation and its corresponding medium. The results are shown. Other tests show that cell membranes are intact. Which of the following processes is most likely impaired in the patient’s cells?",
    options: [
      { label: "A", text: "Acidification of the lysosomal lumen" },
      { label: "B", text: "Addition of mannose 6-phosphate to hydrolases" },
      { label: "C", text: "Fusion of lysosomes with autophagosomes" },
      { label: "D", text: "Synthesis of hydrolases on bound ribosomes" },
      { label: "E", text: "Ubiquitination of cytosolic proteins" }
    ],
    answer: "B",
    media: { src: "img/q758-enzyme-distribution.svg", alt: "Activities of three hydrolases inside fibroblasts and in their culture medium." }
  },
  {
    id: "q759",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 49-year-old man comes to the clinic after a second episode of light-headedness, diffuse flushing, and abdominal cramping after drinking wine. He also reports a vertebral compression fracture after lifting a small box. A serum specimen obtained three weeks after the episode shows a tryptase concentration of 58 ng/mL (reference, less than 11.5). A bone marrow biopsy contains multiple compact groups of spindle-shaped cells that stain for tryptase and CD117. Which of the following diagnoses best accounts for these findings?",
    options: [
      { label: "A", text: "Carcinoid syndrome" },
      { label: "B", text: "Hereditary angioedema" },
      { label: "C", text: "Medullary thyroid carcinoma" },
      { label: "D", text: "Pheochromocytoma" },
      { label: "E", text: "Systemic mastocytosis" }
    ],
    answer: "E"
  },
  {
    id: "q760",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Five randomized trials compare a shorter antibiotic course with the standard course after the same operation. Each reports the difference in the percentage of patients with treatment failure, calculated as shorter course minus standard course. A difference of 4 percentage points or more in favor of the standard course was prespecified as unacceptable. The estimated differences and their two-sided 95% confidence intervals are shown. Which trial supports noninferiority of the shorter course while leaving superiority of either course unresolved?",
    options: [
      { label: "A", text: "Trial A" },
      { label: "B", text: "Trial B" },
      { label: "C", text: "Trial C" },
      { label: "D", text: "Trial D" },
      { label: "E", text: "Trial E" }
    ],
    answer: "B",
    media: { src: "img/q760-trial-estimates.svg", alt: "Five risk-difference estimates and their 95% confidence intervals." }
  },
  {
    id: "q761",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Two pathologists independently classify 100 biopsies as positive or negative. They agree on 80. Based on their individual frequencies of positive and negative ratings, they would be expected to agree on 50 by chance. Which of the following is the value of Cohen’s kappa for these ratings?",
    options: [
      { label: "A", text: "0.20" },
      { label: "B", text: "0.30" },
      { label: "C", text: "0.50" },
      { label: "D", text: "0.60" },
      { label: "E", text: "0.80" }
    ],
    answer: "D"
  },
  {
    id: "q762",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 63-year-old woman brings a folded list to her follow-up visit. Her knee still aches when she uses the stairs. As the physician opens her chart to review her previous knee films, she says, “There are a couple of other things, too. I have to catch the bus in 15 minutes.” She is comfortable and her vital signs are normal. Which of the following is the most appropriate response?",
    options: [
      { label: "A", text: "“Before we look at your knee, what else is on your list so we can decide together where to start?”" },
      { label: "B", text: "“How has your knee been limiting you? We can make another appointment to discuss the rest of the list.”" },
      { label: "C", text: "“If time is short, would you like me to choose the problem that is most important medically today?”" },
      { label: "D", text: "“Since you mentioned your knee first, shall we take care of that and see what time we have left?”" }
    ],
    answer: "A"
  },
  {
    id: "q763",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 36-year-old woman is waiting for a skin biopsy at a teaching clinic. When the attending physician introduces a medical student, the patient asks to speak to the physician alone. The student leaves. The patient says, “I agreed to the biopsy, but I’d feel better if it were just you. Will I have to reschedule?” Which of the following responses is most appropriate?",
    options: [
      { label: "A", text: "“Could we have the student watch from the doorway? I would still be the only person doing the biopsy.”" },
      { label: "B", text: "“I can offer you another appointment during a session when students are less likely to be assigned here.”" },
      { label: "C", text: "“I would like to explain our teaching policy before you make a final decision about who stays.”" },
      { label: "D", text: "“The student has signed a confidentiality agreement, so the details of your visit would remain private.”" },
      { label: "E", text: "“We can go ahead as planned. I’ll do the biopsy and let the student know you prefer privacy.”" }
    ],
    answer: "E"
  },
  {
    id: "q764",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 78-year-old man with advanced heart failure is admitted with pneumonia. He is alert and says, “If my heart stops, I still don’t want anyone pressing on my chest. But I do want antibiotics so I can get back home.” His daughter asks whether his do-not-resuscitate order must be removed before the antibiotics can be given. Which of the following is the most appropriate response?",
    options: [
      { label: "A", text: "“Antibiotics are reasonable. We can suspend the order while treating the infection and restore it when he improves.”" },
      { label: "B", text: "“He can keep the order and receive antibiotics. It tells us what he wants us to do if his heart stops.”" },
      { label: "C", text: "“I’d like the family to agree on whether to treat the pneumonia before we enter the antibiotic order.”" },
      { label: "D", text: "“We can keep the order as written and offer antibiotics only if they are needed to relieve discomfort.”" },
      { label: "E", text: "“We should find out how likely the antibiotics are to work before deciding whether his order still applies.”" }
    ],
    answer: "B"
  },
  {
    id: "q765",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "A 14-year-old girl comes to the office for a sports examination. She is healthy, has grown 8 cm in the past year, and has a normal serum calcium concentration. Her mother asks why her daughter’s recommended calcium intake is higher than that of a healthy 30-year-old woman. Which of the following processes best explains the difference?",
    options: [
      { label: "A", text: "Decreased intestinal absorption of dietary calcium" },
      { label: "B", text: "Increased deposition of mineral in newly formed bone" },
      { label: "C", text: "Increased loss of calcium in menstrual blood" },
      { label: "D", text: "Increased urinary calcium loss due to impaired reabsorption" },
      { label: "E", text: "Reduced renal synthesis of calcitriol" }
    ],
    answer: "B"
  },
  {
    id: "q766",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 28-year-old man donates one unit of whole blood during a study of recovery after donation. Blood samples are collected with the donor seated before donation, minutes afterward, and the next morning. His hematocrit is 44%, 44%, and 40%, respectively. He has eaten and drunk normally since leaving the collection center, and there has been no further bleeding. Which of the following changes during the interval after donation best explains the last value?",
    options: [
      { label: "A", text: "Accelerated destruction of circulating erythrocytes" },
      { label: "B", text: "Decreased erythropoietin release by the kidney" },
      { label: "C", text: "Expansion of plasma volume relative to erythrocyte mass" },
      { label: "D", text: "Increased erythrocyte volume relative to plasma volume" },
      { label: "E", text: "Rapid sequestration of iron by marrow macrophages" }
    ],
    answer: "C"
  },
  {
    id: "q767",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology", "histology-cell-biology"],
    stem: "An 18-year-old man comes to the office because of fever, fatigue, and pain with swallowing. There are enlarged posterior cervical lymph nodes and mild splenomegaly. Testing detects IgM antibodies against Epstein-Barr viral capsid antigen. A peripheral blood smear shows numerous large lymphocytes with abundant basophilic cytoplasm that extends around adjacent erythrocytes. Which of the following cell types accounts for most of these atypical cells?",
    options: [
      { label: "A", text: "Activated B lymphocytes" },
      { label: "B", text: "CD4-positive helper T lymphocytes" },
      { label: "C", text: "CD8-positive cytotoxic T lymphocytes" },
      { label: "D", text: "Monocytes" },
      { label: "E", text: "Natural killer cells" },
      { label: "F", text: "Plasma cells" }
    ],
    answer: "C"
  },
  {
    id: "q768",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 76-year-old man is admitted because of a painful swelling in his thigh that developed without trauma. Large bruises have appeared on both arms over the past week. He had no excessive bleeding during a prostate operation three years ago and has no family history of a bleeding disorder. He takes amlodipine and no anticoagulants. CT scan shows an intramuscular hematoma. Laboratory studies show:\n\nPlatelet count: 243,000/mm³\nProthrombin time: 12 seconds (reference 11–14)\nPartial thromboplastin time: 78 seconds (reference 25–35)\nThrombin time: 16 seconds (reference 14–19)\n\nWhen his plasma is mixed with an equal volume of normal plasma, the partial thromboplastin time falls to 34 seconds immediately, then increases to 70 seconds after two hours at 37°C (98.6°F). Which of the following abnormalities most likely explains these findings?",
    options: [
      { label: "A", text: "Autoantibody against factor VIII" },
      { label: "B", text: "Congenital factor IX deficiency" },
      { label: "C", text: "Deficiency of von Willebrand factor" },
      { label: "D", text: "Lupus anticoagulant" },
      { label: "E", text: "Unrecognized exposure to unfractionated heparin" }
    ],
    answer: "A"
  },
  {
    id: "q769",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 79-year-old woman with heart failure develops cough and shortness of breath while receiving her second unit of packed red blood cells after a gastrointestinal bleed. Blood pressure rises from 128/70 to 174/92 mm Hg. Her jugular veins are distended and there are crackles throughout both lungs. A chest x-ray shows bilateral airspace opacities. Which of the following combinations best describes the expected pulmonary capillary hydrostatic pressure and the ratio of edema fluid protein concentration to plasma protein concentration?",
    optionHeaders: ["Capillary Hydrostatic Pressure", "Edema Fluid-to-Plasma Protein Ratio"],
    options: [
      { label: "A", text: "Normal, High", cells: ["Normal", "High"] },
      { label: "B", text: "Normal, Low", cells: ["Normal", "Low"] },
      { label: "C", text: "Increased, High", cells: ["Increased", "High"] },
      { label: "D", text: "Increased, Low", cells: ["Increased", "Low"] }
    ],
    answer: "D"
  },
  {
    id: "q770",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 29-year-old woman is seen 12 days after delivering her first child. On the third day after delivery, she began crying unexpectedly over small frustrations, including a missed telephone call from her sister. Her mood varied over the day. She looked forward to her husband coming home and enjoyed holding and feeding her daughter. She slept when someone else cared for the infant. There was no sustained loss of interest, sense of worthlessness, fear of harming the baby, or unusual belief about the child. The tearfulness steadily diminished, and she now feels like herself again. She has no history of mood episodes and has taken no medication for these symptoms. Which of the following diagnoses best explains this course?",
    options: [
      { label: "A", text: "Acute stress disorder" },
      { label: "B", text: "Bipolar II disorder" },
      { label: "C", text: "Major depressive episode with peripartum onset" },
      { label: "D", text: "Postpartum psychosis" },
      { label: "E", text: "Transient postpartum blues" }
    ],
    answer: "E"
  },
  {
    id: "q771",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 48-year-old woman developed nausea after each of several chemotherapy infusions. Before her last infusion, the distinct smell of soap in the waiting room made her nauseated even before any medication was given. Her chemotherapy is now complete. At first the same smell triggers nausea during follow-up visits, but after several visits without an infusion it no longer does. Which of the following learning processes accounts for this last change?",
    options: [
      { label: "A", text: "Extinction" },
      { label: "B", text: "Negative reinforcement" },
      { label: "C", text: "Positive punishment" },
      { label: "D", text: "Stimulus discrimination" },
      { label: "E", text: "Stimulus generalization" }
    ],
    answer: "A"
  },
  {
    id: "q772",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "behavioral-sciences"],
    stem: "A 64-year-old right-handed man is evaluated after the sudden onset of difficulty speaking. He follows a three-step spoken command and gives a fluent account of what happened, although he substitutes sounds in some words and recognizes the errors. When asked to repeat a short unfamiliar sentence, he makes several unsuccessful attempts despite understanding it. Hearing and the strength of his lips and tongue are normal. Injury to which of the following structures in the dominant hemisphere is most likely?",
    options: [
      { label: "A", text: "Angular gyrus" },
      { label: "B", text: "Arcuate fasciculus" },
      { label: "C", text: "Inferior frontal gyrus" },
      { label: "D", text: "Posterior limb of the internal capsule" },
      { label: "E", text: "Posterior superior temporal cortex" }
    ],
    answer: "B"
  },
  {
    id: "q773",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 5-year-old boy is brought to the office because he has been asking family members to repeat themselves since a cold two weeks ago. He has no fever or ear pain. The external auditory canals are clear. Tympanograms and estimated canal volumes for each ear are shown. Which of the following findings best explains the tracing from the right ear?",
    options: [
      { label: "A", text: "Discontinuity of the ossicular chain" },
      { label: "B", text: "External auditory canal occlusion" },
      { label: "C", text: "Isolated negative middle-ear pressure" },
      { label: "D", text: "Middle-ear effusion" },
      { label: "E", text: "Tympanic membrane perforation" }
    ],
    answer: "D",
    media: { src: "img/q773-pressure-traces.svg", alt: "Estimated canal volume is 0.7 mL on each side. Left-ear admittance peaks near 0.9 mL at 0 daPa. Right-ear admittance stays near 0.05 mL from −200 to +200 daPa." }
  },
  {
    id: "q774",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "behavioral-sciences"],
    stem: "A 71-year-old woman is examined after a stroke. She detects finger movement in each visual quadrant when each location is tested separately. Strength in her writing hand is normal. She is asked to cross every short line on a page and says she has finished. Her completed page is shown. Damage to which of the following regions best explains her performance?",
    options: [
      { label: "A", text: "Left calcarine cortex" },
      { label: "B", text: "Left inferior parietal lobule" },
      { label: "C", text: "Left primary somatosensory cortex" },
      { label: "D", text: "Right calcarine cortex" },
      { label: "E", text: "Right inferior parietal lobule" },
      { label: "F", text: "Right primary somatosensory cortex" }
    ],
    answer: "E",
    media: { src: "img/q774-search-page.svg", alt: "The page contains five rows of short lines spread evenly from left to right. The patient crossed all the lines on the right half and just one on the left half." }
  },
  {
    id: "q775",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 44-year-old woman comes to the office because several fingers feel stiff when she wakes. She has to run warm water over her hands before she can make a fist. The stiffness usually subsides after an hour. A recurrent patch of scale behind her left ear has been treated with dandruff shampoo. The distribution of swelling on examination of the hands is shown. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Calcium pyrophosphate deposition disease" },
      { label: "B", text: "Erosive osteoarthritis" },
      { label: "C", text: "Gout" },
      { label: "D", text: "Psoriatic arthritis" },
      { label: "E", text: "Rheumatoid arthritis" }
    ],
    answer: "D",
    media: { src: "img/q775-hand-involvement.svg", alt: "Joint map of digits two through five. On the left, the ring finger is swollen along its entire length and its distal and proximal interphalangeal joints are inflamed. On the right, the index distal interphalangeal joint is inflamed." }
  },
  {
    id: "q776",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "An 11-year-old boy who takes warfarin for a mechanical mitral valve develops a scaly patch of broken hairs on his scalp. Microscopic examination of plucked hairs shows fungal elements. He begins an oral antifungal that accumulates in newly formed keratin. Three weeks later, his scalp is improving, but his previously stable international normalized ratio has fallen despite consistent warfarin dosing and no change in diet. Which cellular process in the infecting organism is most directly disrupted by the antifungal?",
    options: [
      { label: "A", text: "Assembly of cell wall β-glucan" },
      { label: "B", text: "Conversion of lanosterol to ergosterol" },
      { label: "C", text: "Conversion of squalene to squalene epoxide" },
      { label: "D", text: "Formation of the mitotic spindle" },
      { label: "E", text: "Synthesis of thymidylate from deoxyuridylate" }
    ],
    answer: "D"
  },
  {
    id: "q777",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 32-year-old woman comes to the office because lifting her infant causes pain on the thumb side of her wrist. There is tenderness just proximal to the radial styloid. With her thumb folded into her palm, gentle ulnar deviation of the wrist reproduces the pain. Which pair of tendons passes through the affected compartment?",
    options: [
      { label: "A", text: "Abductor pollicis longus and extensor pollicis brevis" },
      { label: "B", text: "Extensor carpi radialis longus and extensor carpi radialis brevis" },
      { label: "C", text: "Extensor digitorum and extensor indicis" },
      { label: "D", text: "Extensor pollicis brevis and extensor pollicis longus" },
      { label: "E", text: "Flexor carpi radialis and palmaris longus" }
    ],
    answer: "A"
  },
  {
    id: "q778",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 71-year-old man returns to a wound clinic three weeks after debridement of a pressure injury. The wound was left open. At successive visits, two tiny marks in the intact skin on opposite sides of the wound have moved closer together. The wound bed contains granulation tissue. Which of the following cell types most directly accounts for the changing distance between the marks?",
    options: [
      { label: "A", text: "Capillary endothelial cells" },
      { label: "B", text: "Dermal macrophages" },
      { label: "C", text: "Epidermal keratinocytes" },
      { label: "D", text: "Myofibroblasts" },
      { label: "E", text: "Neutrophils" }
    ],
    answer: "D"
  },
  {
    id: "q779",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 58-year-old woman with coronary artery disease comes to the office for follow-up. Despite taking the highest statin dose she can tolerate, her LDL cholesterol concentration remains elevated. A second drug is added. In an intestinal preparation exposed to this drug, micelles form normally, but less labeled cholesterol moves from the lumen into the brush border of the enterocytes. Which of the following proteins is the most likely direct target of the added drug?",
    options: [
      { label: "A", text: "ATP citrate lyase" },
      { label: "B", text: "HMG-CoA reductase" },
      { label: "C", text: "Microsomal triglyceride transfer protein" },
      { label: "D", text: "Niemann-Pick C1-like 1" },
      { label: "E", text: "Proprotein convertase subtilisin/kexin type 9" }
    ],
    answer: "D"
  },
  {
    id: "q780",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 68-year-old man undergoes cardiac catheterization because his ankles and abdomen have become swollen. Examination shows distended neck veins, a palpable liver edge, and pitting edema of both legs. Simultaneous right atrial and pulmonary capillary wedge pressure recordings are shown. Which of the following valvular abnormalities best explains the pressure change during ventricular systole?",
    options: [
      { label: "A", text: "Aortic regurgitation" },
      { label: "B", text: "Mitral regurgitation" },
      { label: "C", text: "Mitral stenosis" },
      { label: "D", text: "Pulmonary stenosis" },
      { label: "E", text: "Tricuspid regurgitation" },
      { label: "F", text: "Tricuspid stenosis" }
    ],
    answer: "E",
    media: { src: "img/q780-atrial-pressures.svg", alt: "Two pressure tracings share a time axis. The right atrial pressure rises sharply during each shaded interval of ventricular systole, peaks near 26 mm Hg, and falls as systole ends. The wedge tracing fluctuates from approximately 7 to 11 mm Hg." }
  },
  {
    id: "q781",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 74-year-old woman with severe hip osteoarthritis undergoes pharmacologic stress perfusion imaging for exertional chest pressure. Uptake of tracer is similar throughout the left ventricle at rest. After a coronary vasodilator is given, uptake in the lateral wall is lower relative to the other walls. Angiography later shows a flow-limiting stenosis of the artery supplying the lateral wall. Compared with an equally sized region supplied by a normal artery, which of the following features is most likely in the lateral wall?",
    optionHeaders: ["Resting Arteriolar Diameter", "Maximal Blood Flow During Vasodilation"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q782",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 29-year-old woman flies from sea level to a research station at 3600 m (11,800 ft). After four days there, she still breathes more rapidly at rest than she did at sea level. Compared with her sea-level values, which of the following sets of arterial findings is most likely now?",
    optionHeaders: ["Carbon Dioxide Tension", "Bicarbonate Concentration"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "A"
  },
  {
    id: "q783",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 77-year-old man is brought to the emergency department because of increasing lower abdominal discomfort. For months he has had to strain to begin urinating, and for the past day only a few drops have passed. Blood pressure is 136/78 mm Hg. The lower abdomen is distended and tender in the midline. Results of serum studies are shown:\n\nCreatinine: 2.5 mg/dL (baseline, 1.1)\nPotassium: 5.2 mEq/L\n\nUltrasonography shows a full bladder and dilation of both renal collecting systems. Which of the following changes most directly links his urinary outflow problem to the decrease in glomerular filtration rate?",
    options: [
      { label: "A", text: "Decreased glomerular capillary hydrostatic pressure" },
      { label: "B", text: "Decreased glomerular capillary oncotic pressure" },
      { label: "C", text: "Decreased hydrostatic pressure in Bowman space" },
      { label: "D", text: "Increased glomerular capillary oncotic pressure" },
      { label: "E", text: "Increased hydrostatic pressure in Bowman space" }
    ],
    answer: "E"
  },
  {
    id: "q784",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "microbiology"],
    stem: "A 55-year-old woman is evaluated in the hospital because fever and pain on the right side of her chest persist after three days of antimicrobial therapy for lobar pneumonia. She is breathing more comfortably than at admission but still has pain when she takes a deep breath. There is dullness to percussion at the right base. Ultrasonography shows pleural fluid adjacent to the area of consolidation. Thoracentesis yields cloudy yellow fluid without frank pus. Results of pleural fluid studies are shown:\n\npH: 7.08\nGlucose: 32 mg/dL\nLactate dehydrogenase: 1360 U/L\nLeukocytes: 16,800/mm³ (92% neutrophils)\nGram stain: no organisms\n\nHer serum glucose is 104 mg/dL. Which of the following is the most likely classification of the pleural fluid collection?",
    options: [
      { label: "A", text: "Chylothorax" },
      { label: "B", text: "Complicated parapneumonic effusion" },
      { label: "C", text: "Malignant pleural effusion" },
      { label: "D", text: "Transudative pleural effusion" },
      { label: "E", text: "Uncomplicated parapneumonic effusion" }
    ],
    answer: "B"
  },
  {
    id: "q785",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 31-year-old woman has fatigue and shortness of breath when she climbs stairs. Her menstrual periods last 9 days. Her hemoglobin concentration is 7.9 g/dL, mean corpuscular volume is 69 μm³, and serum ferritin is 5 ng/mL. She has no history of lung disease. A chest radiograph and spirometry are normal. The reference value for carbon monoxide diffusing capacity has not been adjusted for hemoglobin concentration. Compared with a healthy woman of the same age and height who has a normal hemoglobin concentration, which of the following findings is most likely at rest on room air?",
    optionHeaders: ["Carbon Monoxide Diffusing Capacity", "Arterial Oxygen Tension"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Normal", cells: ["Decreased", "Normal"] },
      { label: "C", text: "Normal, Decreased", cells: ["Normal", "Decreased"] },
      { label: "D", text: "Normal, Normal", cells: ["Normal", "Normal"] }
    ],
    answer: "B"
  },
  {
    id: "q786",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "nutrition"],
    stem: "Healthy volunteers receive a protein-rich meal. Their glomerular filtration rate rises while systemic blood pressure remains constant. An investigator attributes part of this response to increased reabsorption of amino acids and sodium in the proximal tubule. Which of the following responses to the resulting change in tubular fluid would contribute to the rise in filtration rate?",
    options: [
      { label: "A", text: "Afferent arteriolar constriction in response to increased NaCl delivery" },
      { label: "B", text: "Afferent arteriolar dilation in response to decreased NaCl delivery" },
      { label: "C", text: "Efferent arteriolar constriction in response to increased NaCl delivery" },
      { label: "D", text: "Efferent arteriolar dilation in response to decreased NaCl delivery" }
    ],
    answer: "B"
  },
  {
    id: "q787",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 67-year-old man is brought to the emergency department after two episodes of hematemesis. Endoscopy shows a deep ulcer on the posterior wall of the first part of the duodenum. Bleeding continues despite endoscopic treatment. An arterial map for a planned embolization is shown. Which labeled segment is most likely the source of bleeding?",
    options: [
      { label: "A", text: "Segment A" },
      { label: "B", text: "Segment B" },
      { label: "C", text: "Segment C" },
      { label: "D", text: "Segment D" },
      { label: "E", text: "Segment E" }
    ],
    answer: "D",
    media: { src: "img/q787-celiac-arteries.svg", alt: "Anterior view. From the aortic branch, A ascends toward the upper stomach and B winds toward the spleen. E runs toward the liver and divides. C turns up into the liver. D descends, disappears behind the first part of the duodenum, then reappears below it." }
  },
  {
    id: "q788",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 61-year-old man with cirrhosis develops disorientation and a flapping movement of his hands when his wrists are extended. Lactulose is given by mouth. Which of the following changes in the colonic lumen most directly reduces absorption of ammonia during treatment?",
    options: [
      { label: "A", text: "Binding of ammonia to a nonabsorbable resin" },
      { label: "B", text: "Decreased bacterial RNA synthesis" },
      { label: "C", text: "Increased conversion of ammonia to ammonium" },
      { label: "D", text: "Increased conversion of ammonia to urea" },
      { label: "E", text: "Oxidation of ammonia to nitrate" }
    ],
    answer: "C"
  },
  {
    id: "q789",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 54-year-old man has had poor appetite and early satiety for 4 months. His shoes have become tight despite a weight loss of 6 kg (13 lb). There is pitting edema of both ankles. Serum albumin is 2.0 g/dL, his INR is 1.0, and urinalysis is negative for protein. Upper endoscopy shows markedly enlarged folds in the gastric body that persist when air is introduced. A deep biopsy shows elongated, tortuous gastric pits lined by mucus-secreting cells and a reduction in the number of parietal cells. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Autoimmune metaplastic atrophic gastritis" },
      { label: "B", text: "Gastric adenocarcinoma" },
      { label: "C", text: "Gastric mucosa-associated lymphoid tissue lymphoma" },
      { label: "D", text: "Ménétrier disease" },
      { label: "E", text: "Portal hypertensive gastropathy" },
      { label: "F", text: "Zollinger-Ellison syndrome" }
    ],
    answer: "D"
  },
  {
    id: "q790",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pharmacology"],
    stem: "A 34-year-old man is evaluated for infertility. Eight months ago he began taking weekly testosterone injections. Two semen samples now contain no sperm. His serum testosterone concentration is near the upper limit of normal. Compared with the values before he started injections, which of the following changes are most likely?",
    optionHeaders: ["Serum Luteinizing Hormone", "Intratesticular Testosterone"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "A"
  },
  {
    id: "q791",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "physiology"],
    stem: "Ten minutes after vaginal delivery of twins and delivery of the placentas, a 29-year-old woman has brisk vaginal bleeding. Her uterus feels large and soft. During uterine massage, the fundus becomes firm and the bleeding slows. Which of the following changes at the placental bed most directly accounts for the immediate decrease in bleeding?",
    options: [
      { label: "A", text: "Aggregation of platelets on exposed collagen" },
      { label: "B", text: "Cross-linking of fibrin strands by factor XIII" },
      { label: "C", text: "Involution of maternal spiral arteries through intimal proliferation" },
      { label: "D", text: "Narrowing of maternal vessels by contracting myometrial fibers" }
    ],
    answer: "D"
  },
  {
    id: "q792",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["genetics", "histology-cell-biology"],
    stem: "A mature human oocyte with one polar body is used for intracytoplasmic sperm injection. During formation of a second polar body, which of the following processes occurs in the oocyte?",
    options: [
      { label: "A", text: "Assembly of tetrads of homologous chromosomes" },
      { label: "B", text: "Duplication of nuclear DNA" },
      { label: "C", text: "Exchange of DNA between homologous chromosomes" },
      { label: "D", text: "Separation of homologous chromosomes" },
      { label: "E", text: "Separation of sister chromatids" }
    ],
    answer: "E"
  },
  {
    id: "q793",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 28-year-old woman at 19 weeks of gestation comes to the obstetric unit after noticing pelvic pressure that morning. Three years ago she underwent a cone biopsy for cervical dysplasia. Her temperature is 36.9°C (98.4°F). The uterus is nontender and remains relaxed during observation. A sterile speculum examination shows a cervix dilated to 3 cm with intact membranes visible at the external os. There is no blood or pooling of fluid in the vagina. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute placental abruption" },
      { label: "B", text: "Cervical insufficiency" },
      { label: "C", text: "Placenta previa" },
      { label: "D", text: "Preterm labor" },
      { label: "E", text: "Preterm prelabor rupture of membranes" }
    ],
    answer: "B"
  },
  {
    id: "q794",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition", "physiology"],
    stem: "A 58-year-old woman with type 2 diabetes participates in a crossover study. On separate mornings she takes an oral study drug or placebo immediately before drinking either a sucrose solution or a glucose solution. Blood glucose curves from the four trials are shown. Which of the following actions best explains the effect of the study drug?",
    options: [
      { label: "A", text: "Activation of glucagon-like peptide 1 receptors" },
      { label: "B", text: "Inhibition of brush-border α-glucosidases" },
      { label: "C", text: "Inhibition of hepatic glucose production" },
      { label: "D", text: "Inhibition of renal sodium-glucose cotransport" },
      { label: "E", text: "Stimulation of pancreatic insulin secretion" }
    ],
    answer: "B",
    media: { src: "img/q794-sugar-challenges.svg", alt: "After oral sucrose, blood glucose starts at 114 mg/dL and peaks at 211 with placebo and 152 with the drug. After oral glucose the two curves nearly overlap, peaking at 213 and 212 mg/dL, respectively." }
  },
  {
    id: "q795",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "histology-cell-biology"],
    stem: "A 29-year-old woman undergoing fertility treatment consents to donate follicular cells for a study. Granulosa cells from a developing follicle release little estradiol when supplied with cholesterol and follicle-stimulating hormone alone. Estradiol production rises when androstenedione is added. In an intact follicle, which of the following cell populations supplies this additional substrate, and which pituitary hormone primarily stimulates its production?",
    optionHeaders: ["Cell Population", "Pituitary Hormone"],
    options: [
      { label: "A", text: "Granulosa cells, Follicle-stimulating hormone", cells: ["Granulosa cells", "Follicle-stimulating hormone"] },
      { label: "B", text: "Granulosa cells, Luteinizing hormone", cells: ["Granulosa cells", "Luteinizing hormone"] },
      { label: "C", text: "Theca externa cells, Follicle-stimulating hormone", cells: ["Theca externa cells", "Follicle-stimulating hormone"] },
      { label: "D", text: "Theca externa cells, Luteinizing hormone", cells: ["Theca externa cells", "Luteinizing hormone"] },
      { label: "E", text: "Theca interna cells, Follicle-stimulating hormone", cells: ["Theca interna cells", "Follicle-stimulating hormone"] },
      { label: "F", text: "Theca interna cells, Luteinizing hormone", cells: ["Theca interna cells", "Luteinizing hormone"] }
    ],
    answer: "F"
  },
  {
    id: "q796",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology", "nutrition"],
    stem: "A healthy 19-year-old runner eats oatmeal and fruit after an overnight fast. As carbohydrate is absorbed, the insulin-to-glucagon ratio in portal blood rises. In hepatocytes this favors glycolysis over synthesis of new glucose. Which of the following changes in the concentration of fructose 2,6-bisphosphate and the activity of fructose-1,6-bisphosphatase best explains this shift?",
    optionHeaders: ["Fructose 2,6-Bisphosphate Concentration", "Fructose-1,6-Bisphosphatase Activity"],
    options: [
      { label: "A", text: "Decreased, Decreased", cells: ["Decreased", "Decreased"] },
      { label: "B", text: "Decreased, Increased", cells: ["Decreased", "Increased"] },
      { label: "C", text: "Increased, Decreased", cells: ["Increased", "Decreased"] },
      { label: "D", text: "Increased, Increased", cells: ["Increased", "Increased"] }
    ],
    answer: "C"
  },
  {
    id: "q797",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A healthy adult participates in a crossover study of an oral medication. On one occasion she receives 50 mg intravenously. On another she takes 150 mg by mouth after the first dose has been fully eliminated. Plasma clearance is the same on both occasions, and the drug has linear kinetics across the doses used. The areas under the plasma concentration–time curves from dosing to infinity are 30 mg·h/L after the intravenous dose and 54 mg·h/L after the oral dose. What percentage of the oral dose reaches the systemic circulation as unchanged drug?",
    options: [
      { label: "A", text: "20%" },
      { label: "B", text: "40%" },
      { label: "C", text: "60%" },
      { label: "D", text: "90%" },
      { label: "E", text: "180%" }
    ],
    answer: "C"
  },
  {
    id: "q798",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology"],
    stem: "A family with autosomal dominant hereditary transthyretin amyloidosis seeks genetic counseling. The pedigree and available results for the familial variant are shown. Individual II-1 has a normal disease assessment at age 50. In this family, 80% of heterozygotes have detectable disease by that age, and all relatives without the variant have normal assessments. Assume accurate testing and no new mutations. Based on this information, what is the approximate probability that III-1 inherited the familial variant?",
    options: [
      { label: "A", text: "5%" },
      { label: "B", text: "8%" },
      { label: "C", text: "10%" },
      { label: "D", text: "17%" },
      { label: "E", text: "25%" },
      { label: "F", text: "50%" }
    ],
    answer: "B",
    media: { src: "img/q798-family-tests.svg", alt: "I-1, who has one copy of the variant, and I-2, who tested negative, are the parents of II-1. II-1 is untested. Her partner II-2 tested negative. Their son III-1 is untested." }
  },
  {
    id: "q799",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology", "pharmacology"],
    stem: "A 58-year-old man is brought to the emergency department because of fever and a spreading rash. He began taking allopurinol for gout five weeks ago. His temperature is 39.0°C (102.2°F). He has facial edema, enlarged cervical lymph nodes, and an erythematous maculopapular eruption across the trunk and limbs. There are no pustules, mucosal erosions, or areas of skin detachment. Laboratory studies show:\n\nEosinophil count: 2,100/mm³\nAlanine aminotransferase: 418 U/L\nSerum creatinine: 2.1 mg/dL (previously 0.9)\n\nWhich of the following diagnoses best explains these findings?",
    options: [
      { label: "A", text: "Acute generalized exanthematous pustulosis" },
      { label: "B", text: "Drug-induced hypersensitivity syndrome" },
      { label: "C", text: "IgE-mediated anaphylaxis" },
      { label: "D", text: "Serum sickness" },
      { label: "E", text: "Stevens-Johnson syndrome" }
    ],
    answer: "B"
  },
  {
    id: "q800",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "An investigator models a single screening visit in eight people whose tumors belong to group R or group S. The natural history of every tumor in the absence of screening is shown. A tumor will be found at the visit only if it is already detectable and has not yet caused symptoms. Which of the following best describes which group will be overrepresented among the tumors detected at the visit and why?",
    options: [
      { label: "A", text: "Group R, because diagnosis by screening delays the onset of symptoms" },
      { label: "B", text: "Group R, because more of its detectable intervals span the visit" },
      { label: "C", text: "Group R, because several of its tumors never cause symptoms" },
      { label: "D", text: "Group S, because a shorter interval favors detection at scheduled visits" },
      { label: "E", text: "Group S, because its tumors become detectable earlier than group R tumors" }
    ],
    answer: "B",
    media: { src: "img/q800-screening-visit.svg", alt: "The visit is at month 4. Each line runs from first detectability to symptoms. In months, the ranges for R1 to R4 are 0.3–5.0, 1.0–6.4, 3.7–7.6 and 5.1–7.9. For S1 to S4 they are 0.3–1.0, 1.0–1.6, 3.7–4.5 and 5.1–5.8." }
  },
  {
    id: "q801",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Twenty primary care clinics of equal size are randomly assigned to use either a new appointment reminder or the usual reminder. All eligible patients at each clinic receive the assigned reminder. The investigators compare the proportions who attend their next visit. Attendance outcomes of patients at the same clinic are positively correlated. A researcher computes the confidence interval as if each patient had been randomly assigned independently. Which of the following consequences is most likely?",
    options: [
      { label: "A", text: "A confidence interval that is too narrow because the effective sample size is smaller than the number of patients" },
      { label: "B", text: "A confidence interval that is too narrow because the observed difference in attendance is biased toward zero" },
      { label: "C", text: "A confidence interval that is too wide because the effective sample size exceeds the number of patients" },
      { label: "D", text: "A confidence interval that is too wide because the reminder was delivered after clinics were randomized" },
      { label: "E", text: "An appropriate confidence interval because both study groups contain the same number of clinics" }
    ],
    answer: "A"
  },
  {
    id: "q802",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 56-year-old woman with newly diagnosed breast cancer is considering a randomized trial comparing the usual regimen with the usual regimen plus an additional drug. After reading the consent form she says, “I’m glad you’ll study my results and put me in whichever group is best for me.” Which of the following is the most appropriate response?",
    options: [
      { label: "A", text: "“Because both treatments are being studied, they should give you about the same chance of benefit.”" },
      { label: "B", text: "“I’ll follow your progress closely and ask the study team to give you the extra drug if you need it.”" },
      { label: "C", text: "“If you join, chance determines your group. We can also discuss receiving the usual treatment outside the trial.”" },
      { label: "D", text: "“Once you have signed the form, the research team can explain how it chooses a treatment for you.”" },
      { label: "E", text: "“The additional drug is promising. Is there a side effect that would make you prefer the usual regimen?”" }
    ],
    answer: "C"
  },
  {
    id: "q803",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A newborn’s first blood spot screen is out of range for a metabolic condition. The state program recommends confirmatory testing today. When the pediatrician calls, the father says, “Our daughter is eating well. Is this result telling us she already has the disease?” Which of the following is the most appropriate response?",
    options: [
      { label: "A", text: "“A second abnormal screening result would prove she has it. Let’s repeat the first test at her next visit.”" },
      { label: "B", text: "“Babies with this condition usually look ill, so her good appetite is the most important result we have.”" },
      { label: "C", text: "“It is safest to describe her as having the disease now. We can revisit that once the testing is complete.”" },
      { label: "D", text: "“The screen raises the possibility. It can be abnormal in healthy babies, so let’s arrange the recommended testing today.”" },
      { label: "E", text: "“We should wait to discuss what this might mean until the specialist has had a chance to see her.”" }
    ],
    answer: "D"
  },
  {
    id: "q804",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A laboratory technologist telephones a resident on the ward with a critical potassium result. The technologist gives the patient’s full name and record number, then the value. A monitor alarm sounds just as the resident writes the number down. The technologist is still on the line. Which of the following is the most appropriate response by the resident before acting on the result?",
    options: [
      { label: "A", text: "“Can you flag this result for the day team as well? I’ll let them know you called.”" },
      { label: "B", text: "“I have the chart open. I’ll compare my note with the result when it appears in the record.”" },
      { label: "C", text: "“I’ll read you the name, record number, and potassium I wrote down. Please confirm each one.”" },
      { label: "D", text: "“I’ll repeat the potassium measurement on the next blood draw to check whether it was accurate.”" },
      { label: "E", text: "“Thank you. I’ll document that you called and have the bedside nurse assess the patient immediately.”" }
    ],
    answer: "C"
  }
];
