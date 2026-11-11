// A 184-item BANK whose content mix matches the published USMLE Step 1 test
// specifications. js/blockplan.js draws each block from it.
//
// ---------------------------------------------------------------------------
// Provenance
// ---------------------------------------------------------------------------
// The percentage ranges live in reference/step1-specifications.json, recorded
// from usmle.org on 2026-08-18 with the source URLs. The per-system and
// per-competency counts below are NOT hand-chosen: they are the largest-
// remainder (Hamilton) apportionment of 184 seats over each table's range
// midpoints, and test/unit/questions.test.mjs recomputes that apportionment
// from the JSON and checks this file against it. Every resulting cell lands
// inside its published range:
//
//   System                                                    n       %  range
//   Human Development                                         4   2.17%  1-3
//   Blood & Lymphoreticular/Immune Systems                   20  10.87%  9-13
//   Behavioral Health & Nervous Systems/Special Senses       22  11.96%  10-14
//   Musculoskeletal, Skin & Subcutaneous Tissue              18   9.78%  8-12
//   Cardiovascular System                                    16   8.70%  7-11
//   Respiratory & Renal/Urinary Systems                      24  13.04%  11-15
//   Gastrointestinal System                                  14   7.61%  6-10
//   Reproductive & Endocrine Systems                         25  13.59%  12-16
//   Multisystem Processes & Disorders                        18   9.78%  8-12
//   Biostatistics & Epidemiology/Population Health            9   4.89%  4-6
//   Social Sciences: Communication and Interpersonal Skills  14   7.61%  6-9
//
//   Competency                                                  n       %  range
//   Medical Knowledge: Applying Foundational Science Concepts 120  65.22%  60-70
//   Patient Care: Diagnosis                                    41  22.28%  20-25
//   Communication and Interpersonal Skills                     14   7.61%  6-9
//   Practice-based Learning & Improvement                       9   4.89%  4-6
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
    stem: "A 74-year-old man comes to the office because of two episodes of light-headedness while climbing stairs during the past month. He has had decreasing exercise tolerance for 1 year. He takes no medications. Blood pressure is 118/78 mm Hg and pulse is 72/min. Cardiac examination shows a grade 3/6 crescendo-decrescendo systolic murmur heard best at the right second intercostal space and radiating to both carotid arteries. The carotid upstroke is slow and low in amplitude. The second heart sound is single. Which of the following is the most likely diagnosis?",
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
    stem: "A 58-year-old man comes to the office because of progressive exertional shortness of breath and a dry cough for the past 8 months. He worked for 22 years applying pipe insulation at a shipyard and retired 15 years ago. He has smoked one pack of cigarettes daily for the past 30 years. Resting oxygen saturation is 93% on room air; the remainder of vital signs are within normal limits. Physical examination shows digital clubbing and fine, late-inspiratory crackles at both lung bases. High-resolution CT of the chest shows bilateral calcified pleural plaques and subpleural reticular opacities most prominent in the lower lobes. Which of the following is the most likely underlying pathologic process in this patient's lungs?",
    options: [
      { label: "A", text: "Clonal proliferation of malignant mesenchymal spindle cells within the pleura" },
      { label: "B", text: "Deposition of immune complexes along the alveolar-capillary basement membrane" },
      { label: "C", text: "Formation of non-caseating granulomas with multinucleated giant cells" },
      { label: "D", text: "Neutrophil-predominant infiltration of small airway walls with mucus plugging" },
      { label: "E", text: "Progressive interstitial fibrosis following chronic mineral fiber deposition" }
    ],
    answer: "E"
  },
  {
    id: "q03",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 54-year-old woman is brought to the emergency department because of abdominal pain. She speaks only Haitian Creole. Her 12-year-old son, who is bilingual, is at the bedside and offers to translate for the physician. A hospital-contracted telephone interpreter service is available at all hours. Which of the following is the most appropriate way for the physician to communicate with this patient?",
    options: [
      { label: "A", text: "Ask the son to interpret, since he is present and knows the patient's history" },
      { label: "B", text: "Ask whether any staff member on the unit happens to speak Haitian Creole" },
      { label: "C", text: "Use the hospital's professional interpreter service" },
      { label: "D", text: "Wait until an adult family member who speaks English arrives" }
    ],
    answer: "C"
  },
  {
    id: "q04",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "biochemistry"],
    stem: "A 52-year-old woman comes to the office for a follow-up visit 3 months after beginning metformin for newly diagnosed type 2 diabetes mellitus. Her hemoglobin A1c concentration has decreased from 8.4% to 7.1%. Her weight is unchanged and she has had no episodes of hypoglycemia. Which of the following best describes the principal mechanism by which this drug lowers her plasma glucose concentration?",
    options: [
      { label: "A", text: "Decreased hepatic gluconeogenesis" },
      { label: "B", text: "Increased renal excretion of glucose" },
      { label: "C", text: "Inhibition of intestinal α-glucosidases" },
      { label: "D", text: "Stimulation of pancreatic β-cell insulin secretion" },
      { label: "E", text: "Suppression of glucagon release by incretin receptor agonism" }
    ],
    answer: "A"
  },
  {
    id: "q05",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 34-year-old woman comes to the office because of fatigue for 4 months. She has had heavy menstrual bleeding since menarche. She takes no medications. Physical examination shows pallor of the conjunctivae and brittle nails. Laboratory studies show:\n\nHemoglobin: 9.2 g/dL\nMean corpuscular volume: 71 μm³\nRed cell distribution width: 18% (N=11.5–14.5)\nSerum ferritin: 6 ng/mL\nTotal iron-binding capacity: increased\n\nWhich of the following is the most likely diagnosis?",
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
    stem: "A 71-year-old man comes to the office because of a 3-year history of resting tremor of the right hand, slowness of movement, and a shuffling gait. Neurologic examination shows cogwheel rigidity and reduced facial expression. He dies 6 years later. Autopsy shows depigmentation of the substantia nigra pars compacta. Microscopic examination of surviving neurons shows round, eosinophilic intracytoplasmic inclusions. These inclusions are composed primarily of which of the following proteins?",
    options: [
      { label: "A", text: "Amyloid β" },
      { label: "B", text: "Huntingtin" },
      { label: "C", text: "Hyperphosphorylated tau" },
      { label: "D", text: "Prion protein (PrPˢᶜ)" },
      { label: "E", text: "α-Synuclein" }
    ],
    answer: "E"
  },
  {
    id: "q07",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 24-year-old woman who is beginning nursing school comes to the student health clinic for hepatitis B virus screening. She feels well and has no history of liver disease or injection drug use. Serologic studies show:\n\nHepatitis B surface antigen (HBsAg): negative\nAntibody to hepatitis B surface antigen (anti-HBs): positive\nAntibody to hepatitis B core antigen (anti-HBc), total: negative\n\nWhich of the following best explains these findings?",
    options: [
      { label: "A", text: "Acute hepatitis B virus infection" },
      { label: "B", text: "Chronic hepatitis B virus infection" },
      { label: "C", text: "Immunity resulting from resolved natural infection" },
      { label: "D", text: "Immunity resulting from vaccination" },
      { label: "E", text: "Window period of acute infection" }
    ],
    answer: "D"
  },
  {
    id: "q08",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 56-year-old man comes to the emergency department because of severe pain and swelling of his right first metatarsophalangeal joint that awakened him from sleep 8 hours ago. He has hypertension treated with hydrochlorothiazide. Temperature is 37.4°C (99.3°F). Examination shows a warm, erythematous, exquisitely tender joint. Arthrocentesis yields cloudy fluid with a leukocyte count of 32,000/mm³. Polarized light microscopy of the fluid shows needle-shaped crystals that are negatively birefringent. Which of the following is the most likely cause of this patient's joint pain?",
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
    stem: "A 19-year-old woman is brought to the emergency department 20 hours after ingesting approximately 25 g of acetaminophen. Serum aspartate aminotransferase activity is 4,200 U/L and the prothrombin time is prolonged. Liver biopsy would be expected to show centrilobular necrosis. The hepatocellular injury in this patient is best explained by which of the following?",
    options: [
      { label: "A", text: "Accumulation of a reactive metabolite after depletion of hepatic glutathione" },
      { label: "B", text: "Direct binding of the parent drug to hepatocyte nuclear DNA" },
      { label: "C", text: "Immune complex deposition within hepatic sinusoids" },
      { label: "D", text: "Saturation of hepatic glucuronosyltransferase causing unconjugated hyperbilirubinemia" },
      { label: "E", text: "Uncoupling of oxidative phosphorylation in periportal hepatocytes" }
    ],
    answer: "A"
  },
  {
    id: "q10",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 68-year-old man is admitted to the hospital because of decompensated heart failure and is treated with intravenous furosemide. Over the next 6 hours his urine output increases markedly. Urinalysis shows increased excretion of sodium, potassium, calcium, and magnesium. This drug produces its diuretic effect by inhibiting which of the following?",
    options: [
      { label: "A", text: "Angiotensin II–mediated constriction of the efferent arteriole" },
      { label: "B", text: "Carbonic anhydrase in the proximal convoluted tubule" },
      { label: "C", text: "Epithelial sodium channels in the collecting duct" },
      { label: "D", text: "Mineralocorticoid receptors in the cortical collecting duct" },
      { label: "E", text: "Na⁺–Cl⁻ cotransport in the distal convoluted tubule" },
      { label: "F", text: "Na⁺–K⁺–2Cl⁻ cotransport in the thick ascending limb" }
    ],
    answer: "F"
  },
  {
    id: "q11",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators evaluate a new serum assay for a parasitic infection against stool microscopy as the reference standard. Of 200 participants with the infection confirmed by microscopy, 180 have a positive assay result. Of 800 participants without the infection, 40 have a positive assay result. Which of the following is the sensitivity of the new assay?",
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
    stem: "A 62-year-old woman with stable angina pectoris comes to the office for a routine visit. She reports that when substernal chest pressure begins during exertion, she takes sublingual nitroglycerin and the pressure resolves within 3 minutes. Which of the following best explains the relief of her symptoms?",
    options: [
      { label: "A", text: "Decreased ventricular preload and myocardial wall stress" },
      { label: "B", text: "Direct positive inotropic effect on ventricular myocardium" },
      { label: "C", text: "Increased arteriolar resistance and coronary perfusion pressure" },
      { label: "D", text: "Increased heart rate and coronary diastolic filling time" },
      { label: "E", text: "Selective dilation of atherosclerotic epicardial coronary segments" }
    ],
    answer: "A"
  },
  {
    id: "q13",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 42-year-old woman comes to the office 8 weeks after the death of her husband. Since his death she has had depressed mood and loss of interest in nearly all activities on most days, difficulty falling asleep, poor concentration, and a 6-kg (13-lb) unintentional weight loss. She feels worthless and says she sometimes thinks her children would be better off without her. She has no history of psychiatric illness and drinks no alcohol. Physical examination and laboratory studies, including thyroid function tests, show no abnormalities. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Adjustment disorder with depressed mood" },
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
    stem: "A 32-year-old woman comes to the office because of a 4-month history of palpitations, heat intolerance, and a 7-kg (15-lb) weight loss despite an increased appetite. Pulse is 108/min. Examination shows a fine tremor of the outstretched hands, warm moist skin, lid lag, and proptosis. The thyroid gland is diffusely enlarged and a bruit is audible over it. Serum thyroid-stimulating hormone concentration is undetectable and free thyroxine concentration is increased. Which of the following is the most likely cause of this patient's hyperthyroidism?",
    options: [
      { label: "A", text: "Exogenous thyroid hormone ingestion" },
      { label: "B", text: "Graves disease" },
      { label: "C", text: "Painless (silent) thyroiditis" },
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
    stem: "A 4-year-old boy is brought to the office because he has difficulty climbing stairs and falls frequently. He walks with a waddling gait and pushes on his thighs with his hands to rise from the floor. Examination shows enlarged, firm calf muscles and proximal muscle weakness. Serum creatine kinase activity is 15,000 U/L. Which of the following best describes the molecular basis of this patient's disorder?",
    options: [
      { label: "A", text: "Antibodies directed against components of the myelin sheath" },
      { label: "B", text: "Deficiency of lysosomal acid α-glucosidase" },
      { label: "C", text: "Missense mutation in the gene encoding emerin" },
      { label: "D", text: "Missense mutation in the gene encoding fibrillin-1" },
      { label: "E", text: "Out-of-frame deletion in the gene encoding dystrophin" }
    ],
    answer: "E"
  },
  {
    id: "q16",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "microbiology", "pathology"],
    stem: "A 3-year-old boy is brought to the clinic after four episodes of cutaneous abscesses caused by Staphylococcus aureus and one episode of Serratia marcescens pneumonia during the past 2 years. Serum immunoglobulin concentrations and lymphocyte subsets are within reference ranges. A dihydrorhodamine flow cytometry assay shows absent fluorescence after stimulation of his neutrophils. A deficiency of which of the following is the most likely cause of his recurrent infections?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "Bruton tyrosine kinase" },
      { label: "C", text: "CD18 integrin β₂ subunit" },
      { label: "D", text: "Complement components C5 through C9" },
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
    stem: "A 9-month-old boy is brought to the office for a well-child examination. He was born at term and has had no medical problems. His parents report that he babbles and enjoys peekaboo. Growth and physical examination show no abnormalities. Which of the following developmental milestones is this child most likely to have achieved?",
    options: [
      { label: "A", text: "Building a tower of six cubes" },
      { label: "B", text: "Copying a circle" },
      { label: "C", text: "Pulling to a standing position" },
      { label: "D", text: "Speaking in two-word phrases" }
    ],
    answer: "C"
  },
  {
    id: "q18",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 5-year-old boy is brought to the office because of periorbital swelling for 1 week. He had an upper respiratory tract infection 3 weeks ago. Blood pressure is 96/60 mm Hg. Examination shows periorbital edema and pitting edema of both ankles. Urinalysis shows 4+ protein and no erythrocytes or casts. Serum albumin concentration is 1.9 g/dL and serum creatinine concentration is 0.4 mg/dL. Renal biopsy shows normal glomeruli on light microscopy and no immune deposits on immunofluorescence; electron microscopy shows diffuse effacement of podocyte foot processes. Which of the following is the most likely cause of this patient's edema?",
    options: [
      { label: "A", text: "Focal segmental glomerulosclerosis" },
      { label: "B", text: "IgA nephropathy" },
      { label: "C", text: "Membranoproliferative glomerulonephritis" },
      { label: "D", text: "Membranous nephropathy" },
      { label: "E", text: "Minimal change disease" },
      { label: "F", text: "Post-infectious glomerulonephritis" }
    ],
    answer: "E"
  },
  {
    id: "q19",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology", "microbiology"],
    stem: "A 70-year-old man is brought to the emergency department because of fever and confusion for 1 day. He has an indwelling urinary catheter. Temperature is 39.1°C (102.4°F), blood pressure is 78/40 mm Hg, and pulse is 122/min. His extremities are warm and capillary refill is brisk. Blood pressure remains 80/44 mm Hg after 3 L of intravenous crystalloid. Serum lactate concentration is 4.5 mmol/L. Cardiac index is increased and systemic vascular resistance is decreased. Which of the following types of shock is most likely?",
    options: [
      { label: "A", text: "Cardiogenic" },
      { label: "B", text: "Distributive" },
      { label: "C", text: "Hypovolemic" },
      { label: "D", text: "Neurogenic" },
      { label: "E", text: "Obstructive" }
    ],
    answer: "B"
  },
  {
    id: "q20",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 68-year-old man with newly diagnosed stage II colon cancer comes to the office and declines the hemicolectomy his surgeon has recommended. In conversation he accurately restates his diagnosis, the purpose of the operation, its major risks, and the likely consequences of forgoing it, and he gives a consistent reason for his decision. He has no history of psychiatric illness and his cognitive examination shows no abnormalities. His adult children ask the physician to persuade him. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Ask the children to sign consent on the patient's behalf" },
      { label: "B", text: "Explore the patient's reasons for declining the operation" },
      { label: "C", text: "Obtain a court order authorizing the operation" },
      { label: "D", text: "Request a psychiatric evaluation to document decision-making incapacity" },
      { label: "E", text: "Schedule the operation and revisit the discussion on the day of surgery" }
    ],
    answer: "B"
  },
  {
    id: "q21",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology", "nutrition"],
    stem: "A 28-year-old woman comes to the office because of intermittent diarrhea, bloating, and a 5-kg (11-lb) weight loss during the past year. She also has an intensely pruritic vesicular rash over both elbows. Laboratory studies show a hemoglobin concentration of 10.4 g/dL and a mean corpuscular volume of 74 μm³; serum ferritin concentration is low. Endoscopic biopsy of the duodenum shows blunting of villi, crypt hyperplasia, and increased intraepithelial lymphocytes. Which of the following is the most likely explanation for these findings?",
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
    stem: "Investigators studying the pathogenesis of atherosclerosis examine aortic specimens from donors of increasing age. The earliest lesions consist of intimal accumulations of lipid-laden macrophages beneath an intact endothelium. Which of the following events most likely precedes the formation of these lesions?",
    options: [
      { label: "A", text: "Calcification of the internal elastic lamina" },
      { label: "B", text: "Endothelial dysfunction with lipoprotein entry" },
      { label: "C", text: "Fibrous cap formation over a necrotic lipid core" },
      { label: "D", text: "Medial smooth muscle apoptosis with aneurysmal dilation" },
      { label: "E", text: "Platelet adhesion to exposed subendothelial collagen" }
    ],
    answer: "B"
  },
  {
    id: "q23",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 68-year-old man is brought to the emergency department 2 hours after the sudden onset of weakness. Neurologic examination shows weakness and decreased sensation of the right lower extremity that is more severe than that of the right upper extremity; the face is spared. He is also incontinent of urine and shows marked abulia. CT angiography shows an occlusion. Occlusion of which of the following arteries best accounts for these findings?",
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
    stem: "A 38-year-old woman comes to the office because of central obesity, purple abdominal striae, proximal muscle weakness, and new-onset hypertension for 1 year. Twenty-four-hour urinary free cortisol excretion is increased. Serum adrenocorticotropic hormone (ACTH) concentration is increased. After administration of low-dose dexamethasone, serum cortisol concentration is not suppressed; after high-dose dexamethasone, serum cortisol concentration decreases by 75%. Which of the following is the most likely source of this patient's hormone excess?",
    options: [
      { label: "A", text: "Adrenal cortical adenoma" },
      { label: "B", text: "Adrenal cortical carcinoma" },
      { label: "C", text: "Exogenous glucocorticoid administration" },
      { label: "D", text: "Pituitary corticotroph adenoma" },
      { label: "E", text: "Small cell carcinoma of the lung" }
    ],
    answer: "D"
  },
  {
    id: "q25",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "pathology"],
    stem: "An 8-year-old boy with sickle cell disease is admitted because of severe pain in both thighs. His disorder results from substitution of valine for glutamic acid at the sixth position of the β-globin chain. Which of the following consequences of this substitution best explains the vaso-occlusion in this patient?",
    options: [
      { label: "A", text: "Decreased rate of β-globin chain synthesis" },
      { label: "B", text: "Impaired binding of spectrin to ankyrin in the erythrocyte membrane" },
      { label: "C", text: "Increased oxygen affinity of the hemoglobin tetramer" },
      { label: "D", text: "Oxidation of heme iron from the ferrous to the ferric state" },
      { label: "E", text: "Polymerization of hemoglobin tetramers in the deoxygenated state" }
    ],
    answer: "E"
  },
  {
    id: "q26",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 66-year-old postmenopausal woman comes to the office to discuss treatment after bone densitometry shows a T-score of −2.8 at the lumbar spine. Alendronate is prescribed. Which of the following best describes the mechanism of action of this drug?",
    options: [
      { label: "A", text: "Antagonism of estrogen receptors in breast tissue and agonism in bone" },
      { label: "B", text: "Inhibition of farnesyl pyrophosphate synthase in osteoclasts" },
      { label: "C", text: "Intermittent stimulation of osteoblast parathyroid hormone receptors" },
      { label: "D", text: "Monoclonal antibody binding to receptor activator of nuclear factor κB ligand (RANKL)" },
      { label: "E", text: "Suppression of renal 1α-hydroxylase activity" }
    ],
    answer: "B"
  },
  {
    id: "q27",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "physiology"],
    stem: "A male newborn delivered at 29 weeks' gestation is admitted to the neonatal intensive care unit because of tachypnea, nasal flaring, and expiratory grunting that began 1 hour after birth. Chest x-ray shows low lung volumes and a diffuse reticulogranular (ground-glass) pattern with air bronchograms. Deficiency of a substance produced by which of the following cells best explains these findings?",
    options: [
      { label: "A", text: "Alveolar macrophages" },
      { label: "B", text: "Ciliated columnar cells" },
      { label: "C", text: "Club (Clara) cells" },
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
    stem: "In a case-control study of pesticide exposure and non-Hodgkin lymphoma, exposure is ascertained by interviewing participants about their occupational history over the preceding 20 years. Participants with lymphoma, having previously considered possible causes of their illness, report remote exposures in greater detail than control participants do. Which of the following best describes the resulting threat to the study's validity?",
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
    stem: "A 64-year-old man with multiple myeloma is admitted to the hospital because of progressive heart failure with preserved ejection fraction. Examination shows macroglossia and periorbital purpura. Endomyocardial biopsy shows amorphous extracellular eosinophilic material that stains with Congo red and shows apple-green birefringence under polarized light. Which of the following best describes the physical structure shared by the deposited proteins in this class of disease?",
    options: [
      { label: "A", text: "Cross-linked triple helix of procollagen" },
      { label: "B", text: "Glycosaminoglycan-rich ground substance" },
      { label: "C", text: "Intracellular aggregates of intermediate filaments" },
      { label: "D", text: "Lipid-laden macrophages within the interstitium" },
      { label: "E", text: "Misfolded protein in β-pleated sheets" }
    ],
    answer: "E"
  },
  {
    id: "q30",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 47-year-old woman comes to the office because of decreased hearing in her left ear for 5 days. She has no vertigo, tinnitus, or otalgia. On the Weber test, a 512-Hz tuning fork placed on the vertex is heard more loudly in the left ear. On the Rinne test, bone conduction exceeds air conduction in the left ear; air conduction exceeds bone conduction in the right ear. Which of the following is the most likely cause of her hearing loss?",
    options: [
      { label: "A", text: "Cerumen impaction of the left external auditory canal" },
      { label: "B", text: "Gentamicin-induced injury to cochlear hair cells" },
      { label: "C", text: "Noise-induced injury to the organ of Corti" },
      { label: "D", text: "Vestibular schwannoma of the left cerebellopontine angle" }
    ],
    answer: "A"
  },
  {
    id: "q31",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 3-month-old boy is brought to the office because of episodes during which he becomes deeply blue, breathes rapidly, and then becomes limp. His mother has noticed that the episodes end sooner when she holds his knees to his chest. Examination shows central cyanosis and a harsh grade 3/6 systolic ejection murmur at the left upper sternal border. Chest x-ray shows a normal-sized heart with an upturned apex and a concave main pulmonary artery segment. Which of the following is the most likely underlying cardiac defect?",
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
    stem: "A 24-year-old woman comes to the office because of irregular menses occurring every 45 to 90 days since menarche, along with progressive coarse hair growth over her upper lip and chin. Her BMI is 32 kg/m². Serum total testosterone concentration is mildly increased, serum dehydroepiandrosterone sulfate concentration is within the reference range, and the serum luteinizing hormone to follicle-stimulating hormone ratio is increased. Fasting serum insulin concentration is increased. Which of the following best explains this patient's hirsutism?",
    options: [
      { label: "A", text: "Autonomous cortisol secretion by an adrenal adenoma" },
      { label: "B", text: "Deficiency of 21-hydroxylase with accumulation of adrenal androgen precursors" },
      { label: "C", text: "Increased ovarian thecal androgen production" },
      { label: "D", text: "Increased peripheral aromatization of androgens to estrogens in adipose tissue" },
      { label: "E", text: "Prolactin-secreting pituitary adenoma suppressing gonadotropin release" }
    ],
    answer: "C"
  },
  {
    id: "q33",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "physiology", "nutrition"],
    stem: "A 16-year-old boy is brought to the office because of bloating, flatulence, and watery diarrhea within 2 hours of drinking milk for the past year. He has no weight loss, blood in the stool, or nocturnal symptoms. Stool studies show an increased osmotic gap and a stool pH of 5.0. Which of the following best explains his diarrhea?",
    options: [
      { label: "A", text: "Deficiency of a brush-border disaccharidase" },
      { label: "B", text: "Enterotoxin-mediated activation of intestinal adenylate cyclase" },
      { label: "C", text: "Immune-mediated destruction of small intestinal villi" },
      { label: "D", text: "Increased intestinal motility with decreased transit time" },
      { label: "E", text: "Mucosal inflammation with exudation of protein and blood into the lumen" }
    ],
    answer: "A"
  },
  {
    id: "q34",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pharmacology", "pathology"],
    stem: "A 61-year-old woman who is hospitalized and receiving high-dose intravenous penicillin G for infective endocarditis develops fatigue and jaundice on the eighth day of therapy. Hemoglobin concentration has decreased from 12.6 to 8.4 g/dL, reticulocyte count is increased, and serum haptoglobin concentration is decreased. The direct antiglobulin (Coombs) test is positive for IgG and negative for complement C3. Which of the following mechanisms best explains her anemia?",
    options: [
      { label: "A", text: "CD8⁺ T lymphocyte-mediated cytotoxicity against erythroid precursors" },
      { label: "B", text: "Complement-mediated lysis by cold-reactive IgM autoantibodies" },
      { label: "C", text: "Deposition of circulating immune complexes in small vessel walls" },
      { label: "D", text: "IgE-mediated mast cell degranulation with vasoactive mediator release" },
      { label: "E", text: "IgG binding to drug-modified epitopes on the erythrocyte membrane" }
    ],
    answer: "E"
  },
  {
    id: "q35",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "An 18-year-old woman with type 1 diabetes mellitus is brought to the emergency department because of vomiting and deep, rapid breathing. Arterial blood gas analysis on room air shows:\n\npH: 7.21\nPCO₂: 22 mm Hg\nHCO₃⁻: 9 mEq/L\n\nSerum sodium is 134 mEq/L and serum chloride is 96 mEq/L. Which of the following best characterizes her acid-base status?",
    options: [
      { label: "A", text: "Increased anion gap metabolic acidosis with appropriate respiratory compensation" },
      { label: "B", text: "Increased anion gap metabolic acidosis with superimposed respiratory acidosis" },
      { label: "C", text: "Normal anion gap metabolic acidosis with appropriate respiratory compensation" },
      { label: "D", text: "Primary respiratory alkalosis with appropriate metabolic compensation" },
      { label: "E", text: "Primary respiratory alkalosis with superimposed metabolic alkalosis" }
    ],
    answer: "A"
  },
  {
    id: "q36",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "A 31-year-old man comes to the office because of well-demarcated erythematous plaques with adherent silvery scale over both elbows and knees for 6 months. Removal of the scale produces pinpoint bleeding. Biopsy of a plaque shows marked epidermal hyperplasia with elongation of the rete ridges, parakeratosis, loss of the granular layer, and neutrophils within the stratum corneum. Which of the following best explains the epidermal changes in this patient?",
    options: [
      { label: "A", text: "Accumulation of edema fluid between epidermal keratinocytes" },
      { label: "B", text: "Autoantibodies directed against desmoglein 3" },
      { label: "C", text: "Increased keratinocyte proliferation with shortened transit time" },
      { label: "D", text: "Neoplastic proliferation of epidermal melanocytes" },
      { label: "E", text: "Subepidermal blister formation from antibodies against hemidesmosomes" }
    ],
    answer: "C"
  },
  {
    id: "q37",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 59-year-old woman returns to the office to discuss the results of a CT scan performed to evaluate weight loss and abdominal pain. The scan shows a pancreatic mass with multiple hepatic lesions. She is alone and appears anxious. The physician has arranged a private room and 30 uninterrupted minutes. Which of the following is the most appropriate way for the physician to begin the conversation?",
    options: [
      { label: "A", text: "Ask the patient what she understands about why the scan was performed" },
      { label: "B", text: "Ask whether she would prefer to wait until a family member can be present before hearing anything" },
      { label: "C", text: "Describe the imaging findings in full detail before discussing what they mean" },
      { label: "D", text: "Present the treatment options first so that she has reason for hope" },
      { label: "E", text: "State the diagnosis and prognosis directly in the first sentence to avoid ambiguity" }
    ],
    answer: "A"
  },
  {
    id: "q38",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology", "physiology"],
    stem: "A 29-year-old woman comes to the office because of drooping of both eyelids and double vision for 3 months. The symptoms are minimal on awakening and worst in the evening. Examination shows bilateral ptosis that worsens with sustained upgaze and fatigable weakness of the proximal limb muscles; deep tendon reflexes and sensation are normal. Repetitive nerve stimulation at low frequency shows a decremental response. Antibodies against which of the following are most likely present?",
    options: [
      { label: "A", text: "Acetylcholinesterase at the synaptic cleft" },
      { label: "B", text: "Myelin basic protein of central nervous system oligodendrocytes" },
      { label: "C", text: "Postsynaptic nicotinic acetylcholine receptors" },
      { label: "D", text: "Presynaptic voltage-gated calcium channels" },
      { label: "E", text: "Voltage-gated sodium channels of the axolemma" }
    ],
    answer: "C"
  },
  {
    id: "q39",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["immunology", "pathology"],
    stem: "A 26-year-old man is brought to the emergency department 10 minutes after being stung by a wasp. He has diffuse urticaria, lip swelling, inspiratory stridor, and wheezing. Blood pressure is 76/40 mm Hg and pulse is 130/min. He was stung once before, 2 years ago, with only local swelling. Which of the following immunologic mechanisms best explains his current presentation?",
    options: [
      { label: "A", text: "Antigen-antibody complex deposition activating the classical complement pathway" },
      { label: "B", text: "Cross-linking of antigen-specific IgE on mast cells and basophils" },
      { label: "C", text: "Cytotoxic IgG directed against antigens on host cell surfaces" },
      { label: "D", text: "Delayed T lymphocyte-mediated granuloma formation" },
      { label: "E", text: "Direct activation of the alternative complement pathway by venom polysaccharide" }
    ],
    answer: "B"
  },
  {
    id: "q40",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "A 27-year-old primigravid woman at 33 weeks' gestation comes to the office for a prenatal visit. Blood pressure is 158/104 mm Hg on two measurements 6 hours apart, and urinalysis shows 2+ protein. Investigators studying this disorder find increased maternal serum concentrations of soluble fms-like tyrosine kinase-1 (sFlt-1), which binds vascular endothelial growth factor and placental growth factor. Which of the following placental abnormalities is most likely the initiating event in this condition?",
    options: [
      { label: "A", text: "Failure of trophoblastic remodeling of spiral arteries" },
      { label: "B", text: "Implantation of the placenta over the internal cervical os" },
      { label: "C", text: "Invasion of placental villi through the myometrium" },
      { label: "D", text: "Premature separation of a normally implanted placenta" },
      { label: "E", text: "Proliferation of hydropic villi without an accompanying fetus" }
    ],
    answer: "A"
  },
  {
    id: "q41",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An 11-year-old boy is brought to the office for a health maintenance examination. He has no complaints. He is at the 55th percentile for height and the 60th percentile for weight, and his growth velocity is unchanged from previous visits. Physical examination shows no pubertal changes. His mother asks what the first sign of puberty will be. Which of the following normally occurs earliest in male puberty?",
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
    stem: "A 6-year-old boy is brought to the office because of recurrent bleeding into his knees and ankles since he began walking. His maternal uncle had a similar disorder. Laboratory studies show a normal platelet count, a normal prothrombin time, and a prolonged activated partial thromboplastin time that corrects on mixing with normal plasma. Bleeding time is within the reference range. A deficiency of which of the following coagulation factors is most likely?",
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
    stem: "A 22-year-old man of Mediterranean ancestry comes to the clinic because of fatigue and dark urine 3 days after starting primaquine for malaria prophylaxis. Hemoglobin concentration has decreased from 14.1 to 9.8 g/dL. A peripheral blood smear stained with crystal violet shows dark intraerythrocytic inclusions, and some erythrocytes appear to have had a portion removed. Deficiency of an enzyme with which of the following functions best explains these findings?",
    options: [
      { label: "A", text: "Conversion of methemoglobin to hemoglobin using NADH" },
      { label: "B", text: "Generation of ATP from glycolysis in the erythrocyte" },
      { label: "C", text: "Generation of NADPH to maintain reduced glutathione" },
      { label: "D", text: "Incorporation of iron into protoporphyrin IX" },
      { label: "E", text: "Synthesis of the α-globin chain of hemoglobin" }
    ],
    answer: "C"
  },
  {
    id: "q44",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology", "biochemistry"],
    stem: "A 68-year-old woman comes to the office because of progressive fatigue and paresthesias of both feet for 6 months. Laboratory studies show:\n\nHemoglobin: 9.4 g/dL\nMean corpuscular volume: 114 μm³\nSerum methylmalonic acid: increased\nSerum total homocysteine: increased\n\nA peripheral blood smear shows hypersegmented neutrophils. Which of the following best explains this combination of findings?",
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
    stem: "A 19-year-old woman comes to the office because of intermittent jaundice and fatigue since childhood. Her spleen is palpable 4 cm below the left costal margin. Laboratory studies show a hemoglobin concentration of 10.6 g/dL, an increased reticulocyte count, an increased mean corpuscular hemoglobin concentration, and a negative direct antiglobulin test. A peripheral blood smear shows small, round erythrocytes that lack central pallor. These cells are most likely to be removed from the circulation by which of the following mechanisms?",
    options: [
      { label: "A", text: "Complement-mediated intravascular lysis" },
      { label: "B", text: "Entrapment and phagocytosis in the splenic red pulp" },
      { label: "C", text: "Mechanical shearing across fibrin strands in small vessels" },
      { label: "D", text: "Opsonization by IgM in the peripheral circulation" },
      { label: "E", text: "Sequestration within hepatic sinusoids by Kupffer cells" }
    ],
    answer: "B"
  },
  {
    id: "q46",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["immunology", "genetics", "microbiology"],
    stem: "A 10-month-old boy is brought to the office because of recurrent infections. He has had three episodes of pneumococcal otitis media and one episode of Haemophilus influenzae pneumonia since the age of 6 months. He has two healthy sisters. Serum concentrations of IgG, IgA and IgM are all markedly decreased. Flow cytometry shows absent CD19⁺ cells with normal numbers of CD3⁺ cells. Failure of which of the following processes best explains his infections?",
    options: [
      { label: "A", text: "Class switch recombination in germinal center B lymphocytes" },
      { label: "B", text: "Maturation of pre-B lymphocytes in the bone marrow" },
      { label: "C", text: "Positive selection of thymocytes in the thymic cortex" },
      { label: "D", text: "Respiratory burst in phagocytic vacuoles" },
      { label: "E", text: "Rolling adhesion of neutrophils on activated endothelium" }
    ],
    answer: "B"
  },
  {
    id: "q47",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "immunology", "genetics"],
    stem: "A newborn is examined by a physician in the nursery because of a heart murmur. Examination also shows a cleft palate and a small mandible. Echocardiography shows an interrupted aortic arch. On the second day of life the infant has generalized tonic-clonic seizures; serum calcium concentration is 5.8 mg/dL. Chest x-ray shows an absent thymic shadow. A defect in the development of which of the following embryologic structures best explains these findings?",
    options: [
      { label: "A", text: "Dorsal pancreatic bud" },
      { label: "B", text: "First branchial cleft" },
      { label: "C", text: "Second pharyngeal pouch" },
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
    stem: "A 24-year-old man comes to the office because of painless cervical lymphadenopathy, drenching night sweats and a 6-kg (13-lb) weight loss for 3 months. Excisional lymph node biopsy shows scattered large binucleate cells with prominent eosinophilic nucleoli in a background of lymphocytes, eosinophils and plasma cells, with bands of fibrosis. Immunohistochemical staining of the large cells is positive for CD15 and CD30 and negative for CD20 and CD45. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Burkitt lymphoma" },
      { label: "B", text: "Classic Hodgkin lymphoma" },
      { label: "C", text: "Diffuse large B-cell lymphoma" },
      { label: "D", text: "Follicular lymphoma" },
      { label: "E", text: "Mantle cell lymphoma" },
      { label: "F", text: "Nodal marginal zone lymphoma" }
    ],
    answer: "B"
  },
  {
    id: "q49",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 69-year-old man is found to have an abnormal complete blood count during a health maintenance examination. He feels well. Physical examination shows nontender cervical and axillary lymphadenopathy. Leukocyte count is 78,000/mm³ with 88% mature-appearing small lymphocytes; hemoglobin concentration and platelet count are within reference ranges. A peripheral blood smear shows numerous ruptured lymphocytes. Flow cytometry shows a monoclonal population of CD5⁺ CD19⁺ CD23⁺ B lymphocytes. Which of the following is the most likely cause of this patient's lymphocytosis?",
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
    stem: "A 33-year-old woman is brought to the emergency department because of confusion and fever for 1 day. Temperature is 38.6°C (101.5°F). Examination shows scattered petechiae and pallor. Laboratory studies show:\n\nHemoglobin: 8.1 g/dL\nPlatelet count: 18,000/mm³\nSerum creatinine: 2.4 mg/dL\nProthrombin time: within the reference range\nPartial thromboplastin time (activated): within the reference range\nPlasma fibrinogen: within the reference range\n\nA peripheral blood smear shows schistocytes. Which of the following is the most likely cause of this patient's condition?",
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
    stem: "A 29-year-old woman comes to the office because of two episodes of transient visual loss in the right eye and one episode of numbness of the left leg over the past 2 years, each lasting several days. MRI of the brain shows multiple ovoid periventricular lesions on T2-weighted images. Cerebrospinal fluid analysis shows two oligoclonal IgG bands not present in serum. Which of the following best describes the underlying pathologic process?",
    options: [
      { label: "A", text: "Axonal degeneration of peripheral sensory nerves" },
      { label: "B", text: "Immune-mediated destruction of central myelin" },
      { label: "C", text: "Ischemic infarction in a watershed distribution" },
      { label: "D", text: "Spongiform change with intracellular vacuolation" },
      { label: "E", text: "Vasculitis of small leptomeningeal arteries" }
    ],
    answer: "B"
  },
  {
    id: "q52",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 36-year-old man with HIV infection is brought to the emergency department because of headache for 1 week and a generalized seizure. CD4+ T-lymphocyte count is 62/mm³. MRI of the brain shows multiple ring-enhancing lesions at the gray-white junction and in the basal ganglia. Serum IgG antibodies to the causal organism are present. Which of the following is the most likely route by which he originally acquired this organism?",
    options: [
      { label: "A", text: "Bite of an infected Anopheles mosquito" },
      { label: "B", text: "Ingestion of tissue cysts in undercooked meat" },
      { label: "C", text: "Inhalation of yeast from soil enriched with bird droppings" },
      { label: "D", text: "Penetration of intact skin by larvae in contaminated soil" },
      { label: "E", text: "Sexual contact with an infected partner" }
    ],
    answer: "B"
  },
  {
    id: "q53",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 46-year-old man comes to the office because of persistent, excessive worry about his finances and health for the past year, with muscle tension and difficulty sleeping. Generalized anxiety disorder is diagnosed, and a short course of lorazepam is prescribed. Which of the following best describes the mechanism by which this drug produces its anxiolytic effect?",
    options: [
      { label: "A", text: "Blockade of postsynaptic dopamine D2 receptors" },
      { label: "B", text: "Increased duration of chloride channel opening at the GABA-A receptor" },
      { label: "C", text: "Increased frequency of chloride channel opening at the GABA-A receptor" },
      { label: "D", text: "Inhibition of presynaptic serotonin reuptake" }
    ],
    answer: "C"
  },
  {
    id: "q54",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 72-year-old man is evaluated in the hospital 3 days after a stroke. He speaks fluently at a normal rate, but his sentences contain invented words and convey little meaning. He cannot follow a one-step spoken command and cannot repeat a phrase. He appears unaware that his speech is abnormal. There is no weakness of the face or limbs. A lesion in which of the following locations best accounts for these findings?",
    options: [
      { label: "A", text: "Arcuate fasciculus" },
      { label: "B", text: "Inferior frontal gyrus of the dominant hemisphere" },
      { label: "C", text: "Superior temporal gyrus of the dominant hemisphere" },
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
    stem: "A 27-year-old man with schizophrenia comes to the clinic 10 days after beginning haloperidol because of a shuffling gait, reduced arm swing, and a resting tremor of both hands. Blockade of dopamine receptors in which of the following pathways best accounts for these new findings?",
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
    stem: "A 58-year-old man with a 40-pack-year history of cigarette smoking comes to the office because of drooping of the right eyelid. Examination shows a smaller right pupil that still constricts to light; the right side of his face does not sweat. Chest CT shows a mass at the right lung apex. Interruption of sympathetic fibers at which of the following sites best explains the ocular findings?",
    options: [
      { label: "A", text: "Cervical sympathetic chain" },
      { label: "B", text: "Ciliary ganglion" },
      { label: "C", text: "Edinger-Westphal nucleus" },
      { label: "D", text: "Oculomotor nerve in the cavernous sinus" },
      { label: "E", text: "Optic chiasm" }
    ],
    answer: "A"
  },
  {
    id: "q57",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    disciplines: ["behavioral-sciences"],
    stem: "A 21-year-old man is brought to the office by his parents because of 9 months of increasing social withdrawal and declining academic performance. For the past 7 months he has believed that his professors are transmitting messages to him through the classroom lighting, and he hears two voices commenting on his actions. His speech is at times disorganized. He does not use alcohol or drugs; urine toxicology screening is negative. Physical examination and laboratory studies show no abnormalities. Which of the following is the most likely diagnosis?",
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
    stem: "A 44-year-old man comes to the emergency department because of progressive weakness of both legs for 4 days that has begun to involve his hands. He had a diarrheal illness 3 weeks ago. Examination shows symmetric weakness that is greater proximally than distally and absent deep tendon reflexes throughout. Sensation is largely preserved. Cerebrospinal fluid analysis shows a protein concentration of 92 mg/dL and 2 leukocytes/mm³. Which of the following is the most likely cause of this patient's weakness?",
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
    stem: "A 20-year-old college student is brought to the emergency department because of fever, headache and neck stiffness for 8 hours. Temperature is 39.2°C (102.6°F). Examination shows nuchal rigidity and photophobia. Lumbar puncture yields cloudy cerebrospinal fluid with a leukocyte count of 2,400/mm³ (92% neutrophils), a glucose concentration of 22 mg/dL (serum: 96 mg/dL), and a protein concentration of 180 mg/dL. Which of the following is the most likely cause of this patient's symptoms?",
    options: [
      { label: "A", text: "Bacterial meningitis" },
      { label: "B", text: "Cryptococcal meningitis" },
      { label: "C", text: "Herpes simplex encephalitis" },
      { label: "D", text: "Subarachnoid hemorrhage" },
      { label: "E", text: "Tuberculous meningitis" },
      { label: "F", text: "Viral (aseptic) meningitis" }
    ],
    answer: "A"
  },
  {
    id: "q60",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 23-year-old man is brought to the emergency department after a motorcycle collision. An x-ray shows a fracture of the midshaft of the right humerus. Examination shows inability to extend the right wrist and the metacarpophalangeal joints, and decreased sensation over the dorsum of the hand between the thumb and index finger. Extension of the elbow is intact. Which of the following nerves is most likely injured?",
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
    stem: "A 17-year-old boy is admitted to the hospital for appendectomy. Forty minutes after induction of anesthesia with succinylcholine and isoflurane, his temperature increases to 41.1°C (106.0°F), his masseter muscles become rigid, and end-tidal carbon dioxide rises sharply. An abnormality of which of the following best explains this reaction?",
    options: [
      { label: "A", text: "Acetylcholinesterase at the motor end plate" },
      { label: "B", text: "Dihydropyridine receptor voltage sensing in T tubules" },
      { label: "C", text: "Mitochondrial electron transport chain complex I" },
      { label: "D", text: "Nicotinic acetylcholine receptor desensitization at the end plate" },
      { label: "E", text: "Ryanodine receptor of the sarcoplasmic reticulum" }
    ],
    answer: "E"
  },
  {
    id: "q62",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology", "physiology"],
    stem: "A 14-month-old girl who is exclusively breast-fed and rarely goes outdoors is brought to the office because of bowing of both legs. Examination shows widening of the wrists and prominence of the costochondral junctions. An x-ray of the wrist shows cupping and fraying of the distal radial metaphysis. Compared with a healthy child, which of the following sets of serum findings is most likely in this patient?",
    optionHeaders: ["Calcium", "Phosphorus", "Parathyroid hormone"],
    options: [
      { label: "A", text: "↑, ↑, ↓", cells: ["↑", "↑", "↓"] },
      { label: "B", text: "↑, ↓, ↑", cells: ["↑", "↓", "↑"] },
      { label: "C", text: "Normal, Normal, Normal", cells: ["Normal", "Normal", "Normal"] },
      { label: "D", text: "↓, ↑, ↑", cells: ["↓", "↑", "↑"] },
      { label: "E", text: "↓, ↓, ↑", cells: ["↓", "↓", "↑"] },
      { label: "F", text: "↓, ↑, ↓", cells: ["↓", "↑", "↓"] }
    ],
    answer: "E"
  },
  {
    id: "q63",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology"],
    stem: "A 7-year-old girl is brought to the office because of a rash around her nose and mouth for 4 days. Examination shows clustered erosions covered by honey-colored crusts. Culture of a lesion grows gram-positive cocci in clusters that are catalase-positive and coagulate rabbit plasma. Which of the following virulence factors of this organism binds the Fc portion of IgG and thereby interferes with opsonization?",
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
    stem: "A 51-year-old man comes to the office because of a 9-mm pigmented lesion on his back that has an irregular border and variable brown-to-black coloration. Excisional biopsy shows atypical melanocytes within the epidermis and extending into the papillary dermis. Which of the following features of this lesion is most strongly associated with the risk of metastasis?",
    options: [
      { label: "A", text: "Degree of pigment variation" },
      { label: "B", text: "Depth of invasion into the dermis" },
      { label: "C", text: "Diameter of the lesion at the skin surface" },
      { label: "D", text: "Irregularity of the lesion's border" },
      { label: "E", text: "Presence of a lymphocytic infiltrate at the base" }
    ],
    answer: "B"
  },
  {
    id: "q65",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["genetics", "biochemistry", "pathology"],
    stem: "A 5-year-old boy is brought to the office because of multiple fractures after minor falls. Examination shows blue-gray sclerae and dentinogenesis imperfecta. His mother has had several fractures and early hearing loss. Serum calcium, phosphorus and alkaline phosphatase concentrations are within reference ranges. A defect in the synthesis of which of the following is the most likely cause?",
    options: [
      { label: "A", text: "Carbonic anhydrase II" },
      { label: "B", text: "Elastin" },
      { label: "C", text: "Fibrillin-1" },
      { label: "D", text: "Lysyl hydroxylase acting on type III collagen" },
      { label: "E", text: "Type I collagen" }
    ],
    answer: "E"
  },
  {
    id: "q66",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "pathology"],
    stem: "A 42-year-old man who uses injection drugs comes to the emergency department because of pain and swelling of the right knee for 2 days. Temperature is 38.9°C (102.0°F). Examination shows a warm, erythematous knee that he will not allow to be moved. Arthrocentesis yields turbid fluid with a leukocyte count of 68,000/mm³ (94% neutrophils); polarized light microscopy shows no crystals, and Gram stain shows gram-positive cocci in clusters. Which of the following is the most likely cause of this patient's knee pain?",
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
    stem: "A 26-year-old woman comes to the emergency department because of a painful rash and fever 10 days after starting lamotrigine. Temperature is 38.7°C (101.7°F). Examination shows dusky erythematous macules over the trunk that coalesce into flaccid bullae; light lateral pressure on normal-appearing skin causes the epidermis to shear away. There are erosions of the oral and conjunctival mucosa. Approximately 6% of the body surface area is involved. Which of the following is the most likely diagnosis?",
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
      { label: "A", text: "Decreased diastolic filling time at higher volumes" },
      { label: "B", text: "Increased myofilament sensitivity to calcium" },
      { label: "C", text: "Increased phosphorylation of phospholamban by protein kinase A" },
      { label: "D", text: "Reduced aortic impedance to ventricular ejection" },
      { label: "E", text: "Sympathetic stimulation of β1-adrenergic receptors" }
    ],
    answer: "B"
  },
  {
    id: "q69",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 64-year-old man with heart failure with reduced ejection fraction comes to the office for follow-up. Low-dose carvedilol is added to his existing therapy. Over the following months his ejection fraction improves. Which of the following best explains the long-term benefit of β-adrenergic blockade in this setting?",
    options: [
      { label: "A", text: "Direct positive inotropic action on ventricular myocardium" },
      { label: "B", text: "Increased renal excretion of sodium and water" },
      { label: "C", text: "Reduced catecholamine-mediated myocyte injury" },
      { label: "D", text: "Reduced systemic vascular resistance through α1 blockade alone" },
      { label: "E", text: "Suppression of ventricular ectopy by sodium channel blockade" }
    ],
    answer: "C"
  },
  {
    id: "q70",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "During an electrophysiology study, the transmembrane potential of a ventricular myocyte is recorded. After the rapid upstroke, the potential remains near 0 mV for approximately 200 milliseconds before repolarizing. Which of the following best explains this plateau?",
    options: [
      { label: "A", text: "Balanced inward calcium current and outward potassium current" },
      { label: "B", text: "Continued rapid influx of sodium through fast sodium channels" },
      { label: "C", text: "Electrogenic activity of the Na⁺-K⁺-ATPase" },
      { label: "D", text: "Inactivation of all voltage-gated potassium channels" },
      { label: "E", text: "Progressive chloride influx through background channels" }
    ],
    answer: "A"
  },
  {
    id: "q71",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["physiology", "gross-anatomy-embryology"],
    stem: "A 55-year-old man donates a unit of blood at a community clinic and, on standing shortly afterward, has a transient decrease in blood pressure followed within seconds by an increase in heart rate and peripheral vascular resistance. Decreased firing from receptors in which of the following locations initiates this reflex response?",
    options: [
      { label: "A", text: "Aortic and carotid bodies" },
      { label: "B", text: "Carotid sinus and aortic arch" },
      { label: "C", text: "Juxtaglomerular apparatus" },
      { label: "D", text: "Pulmonary stretch receptors" },
      { label: "E", text: "Ventricular mechanoreceptors only" }
    ],
    answer: "B"
  },
  {
    id: "q72",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 58-year-old man is admitted to the hospital because of fever for 1 week. He underwent a dental extraction 2 weeks ago. A new murmur is heard. Blood cultures grow a catalase-negative, optochin-resistant, α-hemolytic streptococcus. Echocardiography shows vegetations on a previously abnormal mitral valve. Which of the following properties of this organism most directly accounts for its ability to establish infection on that valve?",
    options: [
      { label: "A", text: "Elaboration of a pore-forming exotoxin" },
      { label: "B", text: "Possession of a polysaccharide capsule resisting phagocytosis" },
      { label: "C", text: "Production of dextrans that bind fibrin-platelet deposits" },
      { label: "D", text: "Production of IgA protease" },
      { label: "E", text: "Survival within macrophage phagolysosomes" }
    ],
    answer: "C"
  },
  {
    id: "q73",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 76-year-old woman with atrial fibrillation and heart failure comes to the office 2 weeks after beginning digoxin. Which of the following best describes the mechanism by which this drug increases myocardial contractility?",
    options: [
      { label: "A", text: "Activation of adenylate cyclase, raising intracellular cyclic AMP" },
      { label: "B", text: "Blockade of L-type calcium channels, prolonging the action potential" },
      { label: "C", text: "Direct opening of sarcoplasmic reticulum ryanodine receptors" },
      { label: "D", text: "Increased sarcolemmal calcium entry through T-type channels" },
      { label: "E", text: "Inhibition of sarcolemmal Na⁺-K⁺-ATPase" }
    ],
    answer: "E"
  },
  {
    id: "q74",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 41-year-old woman who emigrated from a rural region 15 years ago comes to the office because of exertional dyspnea and palpitations for 6 months. She had a prolonged febrile illness with joint pains as a child. Cardiac examination shows an opening snap after the second heart sound followed by a low-pitched diastolic rumble at the apex, best heard in the left lateral decubitus position. Which of the following valvular abnormalities is most likely?",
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
    stem: "A 62-year-old man is hospitalized because of pneumonia of the right lower lobe. Arterial oxygen tension is 54 mm Hg while he breathes room air. After 10 minutes of breathing 100% oxygen by nonrebreather mask, arterial oxygen tension increases to 385 mm Hg. Which of the following best explains his hypoxemia?",
    options: [
      { label: "A", text: "Anatomic right-to-left shunt" },
      { label: "B", text: "Diffusion impairment across a thickened alveolar membrane" },
      { label: "C", text: "Hypoventilation with a normal alveolar-arterial gradient" },
      { label: "D", text: "Low inspired oxygen tension" },
      { label: "E", text: "Ventilation-perfusion mismatch" }
    ],
    answer: "E"
  },
  {
    id: "q76",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry"],
    stem: "Investigators measure the oxyhemoglobin dissociation curve in blood samples from exercising skeletal muscle. Compared with arterial blood, the curve from the exercising muscle bed is shifted to the right. Which of the following changes in the local environment best accounts for this shift?",
    options: [
      { label: "A", text: "Decreased 2,3-bisphosphoglycerate concentration" },
      { label: "B", text: "Decreased hydrogen ion concentration" },
      { label: "C", text: "Decreased temperature" },
      { label: "D", text: "Increased carbon dioxide tension" }
    ],
    answer: "D"
  },
  {
    id: "q77",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "genetics", "biochemistry"],
    stem: "A 41-year-old woman who has never smoked comes to the office because of progressive exertional dyspnea for 2 years. Pulmonary function testing shows a decreased FEV₁/FVC ratio, increased total lung capacity, and decreased diffusing capacity. CT of the chest shows emphysematous change most marked at the lung bases. Serum aminotransferase activities are increased. Which of the following best explains the destruction of alveolar walls in this patient?",
    options: [
      { label: "A", text: "Autoantibodies against basement membrane collagen" },
      { label: "B", text: "Chronic granulomatous inflammation of the interstitium" },
      { label: "C", text: "Deficiency of an inhibitor of neutrophil elastase" },
      { label: "D", text: "Impaired mucociliary clearance from a chloride channel defect" },
      { label: "E", text: "Repeated aspiration of gastric contents" }
    ],
    answer: "C"
  },
  {
    id: "q78",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 54-year-old woman with cirrhosis comes to the office because of increasing abdominal girth and swelling of both legs for 2 months. Examination shows ascites and pitting edema to the knees. Serum sodium concentration is 128 mEq/L. Compared with a healthy person, which of the following sets of findings is most likely in this patient?",
    optionHeaders: ["Effective arterial blood volume", "Plasma renin activity", "Urine sodium"],
    options: [
      { label: "A", text: "↑, ↑, ↓", cells: ["↑", "↑", "↓"] },
      { label: "B", text: "↑, ↓, ↑", cells: ["↑", "↓", "↑"] },
      { label: "C", text: "↓, ↑, ↑", cells: ["↓", "↑", "↑"] },
      { label: "D", text: "↓, ↑, ↓", cells: ["↓", "↑", "↓"] },
      { label: "E", text: "↓, ↓, ↓", cells: ["↓", "↓", "↓"] }
    ],
    answer: "D"
  },
  {
    id: "q79",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology"],
    stem: "A 67-year-old man with small cell carcinoma of the lung is admitted to the hospital because of lethargy and nausea for 3 days. He appears euvolemic. Laboratory studies show:\n\nSerum sodium: 118 mEq/L\nSerum osmolality: 248 mOsmol/kg H₂O\nUrine osmolality: 540 mOsmol/kg H₂O\nUrine sodium: 62 mEq/L\n\nThyroid and adrenal function are normal. Which of the following best explains these findings?",
    options: [
      { label: "A", text: "Excessive free water intake exceeding renal excretory capacity" },
      { label: "B", text: "Inappropriate secretion of antidiuretic hormone" },
      { label: "C", text: "Loss of sodium through an extrarenal route" },
      { label: "D", text: "Nephrogenic resistance to antidiuretic hormone" },
      { label: "E", text: "Osmotic diuresis from hyperglycemia" }
    ],
    answer: "B"
  },
  {
    id: "q80",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A physiologist studies the mechanism by which the kidney concentrates urine. Selective inhibition of active solute transport in the thick ascending limb abolishes the corticopapillary osmotic gradient. Which of the following best describes the role of the thick ascending limb in generating that gradient?",
    options: [
      { label: "A", text: "It is freely permeable to water, allowing osmotic equilibration with the interstitium" },
      { label: "B", text: "It reabsorbs solute without water, making the interstitium hypertonic" },
      { label: "C", text: "It reabsorbs water without solute, concentrating the tubular fluid" },
      { label: "D", text: "It responds to antidiuretic hormone by inserting aquaporin-2 channels" },
      { label: "E", text: "It secretes urea into the tubular lumen along its entire length" }
    ],
    answer: "B"
  },
  {
    id: "q81",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology"],
    stem: "A 17-year-old girl is brought to the office because of 10 days of dry cough, low-grade fever, and headache. Several classmates have had a similar illness. Chest x-ray shows bilateral interstitial infiltrates that are more extensive than the examination findings suggest. Cold agglutinin titer is increased, and Gram stain of sputum shows neutrophils but no organisms. The absence of which of the following structures in the causal organism explains both the Gram stain result and its resistance to β-lactam antibiotics?",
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
    stem: "A 58-year-old woman comes to the emergency department because of sudden pleuritic chest pain and dyspnea 6 days after a total knee arthroplasty. Pulse is 116/min, respirations are 26/min, and oxygen saturation is 89% on room air. The right calf is swollen and tender. Lungs are clear to auscultation. Chest x-ray shows no abnormalities and the electrocardiogram shows sinus tachycardia. Which of the following is the most likely cause of this patient's dyspnea?",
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
    stem: "A 17-year-old girl comes to the office because of 2 days of fever, flank pain and nausea. She had urinary frequency and dysuria for 3 days before that. Temperature is 38.8°C (101.8°F). Examination shows right costovertebral angle tenderness. Urinalysis shows numerous leukocytes, leukocyte casts, and gram-negative rods. Which of the following is the most likely diagnosis?",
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
    stem: "A 23-year-old man comes to the emergency department because of hemoptysis for 2 days. He has also noted dark urine. Blood pressure is 152/94 mm Hg. Chest x-ray shows bilateral alveolar opacities. Urinalysis shows dysmorphic erythrocytes and erythrocyte casts; serum creatinine concentration is 3.1 mg/dL. Renal biopsy shows crescentic glomerulonephritis with linear deposition of IgG along the glomerular basement membrane on immunofluorescence. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Goodpasture syndrome" },
      { label: "B", text: "Granulomatosis with polyangiitis" },
      { label: "C", text: "IgA nephropathy" },
      { label: "D", text: "Lupus nephritis" },
      { label: "E", text: "Post-infectious glomerulonephritis" }
    ],
    answer: "A"
  },
  {
    id: "q85",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 48-year-old woman comes to the office because of epigastric pain for 3 months that improves after eating. Endoscopy shows a 1-cm ulcer in the duodenal bulb. Biopsy of the gastric antrum shows curved gram-negative rods within the surface mucus. Which of the following properties of this organism most directly permits it to survive in the gastric lumen?",
    options: [
      { label: "A", text: "Formation of endospores under acidic conditions" },
      { label: "B", text: "Hydrolysis of urea to generate ammonia" },
      { label: "C", text: "Production of a heat-labile enterotoxin" },
      { label: "D", text: "Secretion of an IgA protease that degrades mucosal antibody" },
      { label: "E", text: "Survival within gastric parietal cells" }
    ],
    answer: "B"
  },
  {
    id: "q86",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "pathology"],
    stem: "A 57-year-old man with alcohol-associated cirrhosis is brought to the emergency department because of hematemesis. Endoscopy shows bleeding varices at the gastroesophageal junction. These varices form as blood is diverted from the portal system into the systemic circulation. Which of the following pairs of vessels forms the anastomosis responsible?",
    options: [
      { label: "A", text: "Inferior mesenteric vein and inferior vena cava" },
      { label: "B", text: "Left gastric vein and esophageal veins" },
      { label: "C", text: "Middle rectal vein and superior rectal vein" },
      { label: "D", text: "Paraumbilical veins and superficial epigastric veins" },
      { label: "E", text: "Splenic vein and left renal vein" }
    ],
    answer: "B"
  },
  {
    id: "q87",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics"],
    stem: "A 17-year-old boy comes to the office because of influenza. Laboratory studies show a total serum bilirubin concentration of 3.1 mg/dL with a direct fraction of 0.3 mg/dL. He has had similar mild jaundice during previous illnesses and after fasting. Aminotransferase activities, alkaline phosphatase activity and hemoglobin concentration are within reference ranges. Reduced activity of which of the following best explains these findings?",
    options: [
      { label: "A", text: "Canalicular multidrug resistance protein 2 (MRP2)" },
      { label: "B", text: "Heme oxygenase in the reticuloendothelial system" },
      { label: "C", text: "Hepatic UDP-glucuronosyltransferase" },
      { label: "D", text: "Intestinal β-glucuronidase" },
      { label: "E", text: "Sinusoidal organic anion transporting polypeptide" }
    ],
    answer: "C"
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
    stem: "A 63-year-old woman comes to the office because of fatigue for 3 months. She underwent total gastrectomy 4 years ago. Laboratory studies show a macrocytic anemia despite an adequate diet. Which of the following best explains her deficiency?",
    options: [
      { label: "A", text: "Loss of gastric acid needed to reduce dietary iron" },
      { label: "B", text: "Loss of intrinsic factor for cobalamin absorption" },
      { label: "C", text: "Loss of pepsinogen required for protein digestion" },
      { label: "D", text: "Reduced duodenal surface area for folate absorption" },
      { label: "E", text: "Reduced hepatic storage capacity for fat-soluble vitamins" }
    ],
    answer: "B"
  },
  {
    id: "q90",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "gross-anatomy-embryology"],
    stem: "An 18-year-old man comes to the emergency department because of abdominal pain for 14 hours. The pain began around the umbilicus and has since settled in the right lower quadrant. He has vomited twice and has no appetite. Temperature is 38.1°C (100.6°F). Examination shows tenderness at a point two-thirds of the way from the umbilicus to the right anterior superior iliac spine, with guarding and rebound. Leukocyte count is 15,200/mm³. Which of the following is the most likely diagnosis?",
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
    stem: "A 45-year-old woman comes to the office for follow-up of Hashimoto thyroiditis. She has antibodies directed against an enzyme of the thyroid follicular cell. That enzyme normally catalyzes both the oxidation of iodide and its attachment to tyrosine residues on a large glycoprotein. Which of the following is that enzyme?",
    options: [
      { label: "A", text: "5′-Deiodinase" },
      { label: "B", text: "Sodium-iodide symporter" },
      { label: "C", text: "Thyroid peroxidase" },
      { label: "D", text: "Thyroid-stimulating hormone receptor kinase" },
      { label: "E", text: "Thyroxine-binding globulin synthase" }
    ],
    answer: "C"
  },
  {
    id: "q92",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "biochemistry", "histology-cell-biology"],
    stem: "Investigators study glucose uptake in skeletal muscle before and after insulin administration. Insulin binding to its receptor initiates a signaling cascade that increases glucose entry within minutes, without new protein synthesis. Which of the following best explains this rapid increase?",
    options: [
      { label: "A", text: "Increased transcription of the gene encoding hexokinase" },
      { label: "B", text: "Opening of ligand-gated glucose channels in the sarcolemma" },
      { label: "C", text: "Phosphorylation of glucose trapping it within the cell" },
      { label: "D", text: "Translocation of GLUT4 to the plasma membrane" },
      { label: "E", text: "Upregulation of the sodium-glucose cotransporter SGLT2" }
    ],
    answer: "D"
  },
  {
    id: "q93",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A 24-year-old woman with regular 28-day menstrual cycles comes to the clinic for evaluation before attempting conception. Serum hormone concentrations are measured on cycle day 13. Estradiol concentration is markedly increased, and both luteinizing hormone and follicle-stimulating hormone are rising sharply. Which of the following best explains the gonadotropin surge at this point in the cycle?",
    options: [
      { label: "A", text: "Increased hepatic clearance of circulating gonadotropins" },
      { label: "B", text: "Inhibin B from the corpus luteum stimulating pituitary gonadotropes" },
      { label: "C", text: "Loss of progesterone-mediated negative feedback on the hypothalamus" },
      { label: "D", text: "Sustained high estradiol exerting positive feedback on the pituitary" },
      { label: "E", text: "Withdrawal of estradiol-mediated negative feedback as the follicle involutes" }
    ],
    answer: "D"
  },
  {
    id: "q94",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "gross-anatomy-embryology", "genetics"],
    stem: "A newborn is evaluated by a physician because of ambiguous external genitalia with a blind-ending perineal opening. Karyotype is 46,XY. Testes are palpable in the inguinal canals, and müllerian structures are absent. Serum testosterone concentration is within the reference range for age and the ratio of testosterone to dihydrotestosterone is increased. He is reevaluated at 14 years of age, when the phallus has enlarged and the voice has deepened. Deficiency of which of the following enzymes best explains these findings?",
    options: [
      { label: "A", text: "17α-Hydroxylase" },
      { label: "B", text: "17β-Hydroxysteroid dehydrogenase" },
      { label: "C", text: "21-Hydroxylase" },
      { label: "D", text: "5α-Reductase" },
      { label: "E", text: "Aromatase" },
      { label: "F", text: "Placental sulfatase" }
    ],
    answer: "D"
  },
  {
    id: "q95",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A physiologist infuses parathyroid hormone into a healthy volunteer and measures the renal response. Which of the following sets of changes is most likely?",
    optionHeaders: ["Calcium reabsorption", "Phosphate reabsorption", "1,25-Dihydroxycholecalciferol synthesis"],
    options: [
      { label: "A", text: "↑, ↑, ↑", cells: ["↑", "↑", "↑"] },
      { label: "B", text: "↑, ↑, ↓", cells: ["↑", "↑", "↓"] },
      { label: "C", text: "↑, ↓, ↑", cells: ["↑", "↓", "↑"] },
      { label: "D", text: "↑, ↓, ↓", cells: ["↑", "↓", "↓"] },
      { label: "E", text: "↓, ↑, ↓", cells: ["↓", "↑", "↓"] },
      { label: "F", text: "↓, ↓, ↑", cells: ["↓", "↓", "↑"] }
    ],
    answer: "C"
  },
  {
    id: "q96",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["biochemistry", "genetics", "pathology"],
    stem: "A 6-day-old newborn who appeared to be female at birth is brought to the emergency department because of vomiting, poor feeding and lethargy. Serum sodium concentration is 122 mEq/L and serum potassium concentration is 6.9 mEq/L. Examination shows clitoromegaly and fusion of the labioscrotal folds; karyotype is 46,XX. Serum 17-hydroxyprogesterone concentration is markedly increased. Deficiency of which of the following enzymes is most likely?",
    options: [
      { label: "A", text: "11β-Hydroxylase" },
      { label: "B", text: "17α-Hydroxylase" },
      { label: "C", text: "21-Hydroxylase" },
      { label: "D", text: "3β-Hydroxysteroid dehydrogenase" },
      { label: "E", text: "5α-Reductase" },
      { label: "F", text: "Aldosterone synthase" }
    ],
    answer: "C"
  },
  {
    id: "q97",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 46-year-old woman is hospitalized after total abdominal hysterectomy for symptomatic leiomyomas. During the operation, brisk bleeding lateral to the cervix required rapid clamping of tissue near the uterine artery. On the second postoperative day she has right flank pain and fever. Ultrasonography shows right-sided hydronephrosis. Which of the following structures was most likely injured?",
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
    stem: "A 27-year-old woman comes to the office after a positive home pregnancy test 12 days after a missed menstrual period. The test detects a glycoprotein hormone secreted by the syncytiotrophoblast. Which of the following best describes the principal function of that hormone in early pregnancy?",
    options: [
      { label: "A", text: "Inducing decidualization of the endometrial stroma" },
      { label: "B", text: "Maintaining the corpus luteum and its progesterone secretion" },
      { label: "C", text: "Promoting fetal lung maturation" },
      { label: "D", text: "Stimulating maternal mammary alveolar development" },
      { label: "E", text: "Suppressing maternal thyroid hormone production" }
    ],
    answer: "B"
  },
  {
    id: "q99",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["physiology", "pathology"],
    stem: "A 44-year-old woman comes to the office because her wedding ring and shoes no longer fit and her facial features have coarsened over several years. Examination shows an enlarged tongue and prominent supraorbital ridges. Serum growth hormone concentration is not suppressed after an oral glucose load. Most of the peripheral growth-promoting effects of growth hormone are mediated not by the hormone itself but by a peptide it induces in the liver. Which of the following is that peptide?",
    options: [
      { label: "A", text: "Corticosteroid-binding globulin" },
      { label: "B", text: "Growth hormone-releasing hormone" },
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
    stem: "A 14-year-old boy is brought to the emergency department because of 3 weeks of increasing thirst, frequent urination and a 5-kg (11-lb) weight loss. He is breathing deeply. Laboratory studies show:\n\nSerum glucose: 486 mg/dL\nSerum bicarbonate: 11 mEq/L\nSerum C-peptide: decreased\nUrine ketones: 3+\nAntibodies to glutamic acid decarboxylase: present\n\nWhich of the following is the most likely explanation for these findings?",
    options: [
      { label: "A", text: "Diabetes insipidus" },
      { label: "B", text: "Maturity-onset diabetes of the young" },
      { label: "C", text: "Primary polydipsia" },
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
    stem: "A 26-year-old woman comes to the emergency department because of right lower quadrant pain and light vaginal bleeding. Her last menstrual period was 7 weeks ago. Blood pressure is 104/64 mm Hg and pulse is 104/min. Examination shows right adnexal tenderness. Serum β-human chorionic gonadotropin concentration is 3,100 mIU/mL. Transvaginal ultrasonography shows no intrauterine gestational sac and a 3-cm right adnexal mass with free pelvic fluid. Which of the following is the most likely cause of this patient's pain?",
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
    stem: "A 61-year-old woman comes to the office because of constipation and mild fatigue for 6 months. Laboratory studies show:\n\nSerum calcium: 11.6 mg/dL\nSerum phosphorus: 2.3 mg/dL\nSerum intact parathyroid hormone: 92 pg/mL\nSerum creatinine: within the reference range\nUrinary calcium excretion (24-hour): increased\n\nWhich of the following is the most likely cause of this patient's hypercalcemia?",
    options: [
      { label: "A", text: "Familial hypocalciuric hypercalcemia" },
      { label: "B", text: "Humoral hypercalcemia of malignancy" },
      { label: "C", text: "Hypervitaminosis D from supplement use" },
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
    stem: "A 52-year-old man with alcohol use disorder is brought to the emergency department because of confusion for 2 days. Examination shows horizontal nystagmus, bilateral lateral rectus palsy, and a broad-based gait. He is given an intravenous vitamin before any glucose-containing fluids. That vitamin is a required cofactor for which of the following enzymes?",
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
    stem: "A pathologist examines two areas of injured tissue. In the first, cells have shrunk, chromatin has condensed into dense masses, and the cells have fragmented into membrane-bound bodies without an inflammatory infiltrate. In the second, cells are swollen, membranes have ruptured, and neutrophils surround the area. Which of the following best distinguishes the process in the first area from that in the second?",
    options: [
      { label: "A", text: "It depletes cellular ATP before any morphologic change appears" },
      { label: "B", text: "It is always the result of an external toxic insult" },
      { label: "C", text: "It is an energy-dependent, regulated process" },
      { label: "D", text: "It releases lysosomal enzymes into the extracellular space" },
      { label: "E", text: "It requires complement fixation to proceed" }
    ],
    answer: "C"
  },
  {
    id: "q105",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "physiology", "biochemistry"],
    stem: "A 42-year-old man is brought to the emergency department after being rescued from a house fire. He is confused and has a headache. His skin is pink. Carboxyhemoglobin concentration is 32% and serum lactate concentration is increased. Compared with normal values, which of the following sets of arterial blood findings is most likely in this patient?",
    optionHeaders: ["Oxygen tension (PO₂)", "Oxyhemoglobin saturation", "Oxygen content"],
    options: [
      { label: "A", text: "Normal, Normal, ↓", cells: ["Normal", "Normal", "↓"] },
      { label: "B", text: "Normal, ↓, ↓", cells: ["Normal", "↓", "↓"] },
      { label: "C", text: "↓, Normal, Normal", cells: ["↓", "Normal", "Normal"] },
      { label: "D", text: "↓, Normal, ↓", cells: ["↓", "Normal", "↓"] },
      { label: "E", text: "↓, ↓, ↓", cells: ["↓", "↓", "↓"] }
    ],
    answer: "B"
  },
  {
    id: "q106",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pathology", "histology-cell-biology"],
    stem: "Investigators occlude a coronary artery in an animal model for 20 minutes and then restore flow. Myocyte injury is greater after reperfusion than in animals in which the occlusion is maintained for the same period. Which of the following best explains the additional injury that follows restoration of flow?",
    options: [
      { label: "A", text: "Continued anaerobic glycolysis in the reperfused territory" },
      { label: "B", text: "Depletion of intracellular glycogen stores" },
      { label: "C", text: "Generation of reactive oxygen species on reoxygenation" },
      { label: "D", text: "Loss of the coronary collateral circulation" },
      { label: "E", text: "Washout of extracellular potassium from the ischemic zone" }
    ],
    answer: "C"
  },
  {
    id: "q107",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "histology-cell-biology"],
    stem: "A 2-year-old girl is brought to the clinic because of a white pupillary reflex in both eyes. Evaluation shows bilateral retinoblastoma. Her father was treated for a unilateral retinoblastoma in childhood. Molecular analysis of tumor tissue shows loss of function of both alleles of the RB1 gene, while her peripheral leukocytes carry one inactivated allele. Which of the following best explains the earlier onset and bilateral involvement in this child compared with sporadic cases?",
    options: [
      { label: "A", text: "A germline gain-of-function mutation in a proto-oncogene" },
      { label: "B", text: "An inherited first hit, requiring only one somatic event" },
      { label: "C", text: "Genomic imprinting silencing the maternal allele" },
      { label: "D", text: "Mitochondrial inheritance with heteroplasmy" },
      { label: "E", text: "Trinucleotide repeat expansion with anticipation" }
    ],
    answer: "B"
  },
  {
    id: "q108",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "genetics", "pathology"],
    stem: "A 31-year-old man comes to the emergency department because of swelling of the lips and tongue for 5 hours. He has had three similar episodes and two episodes of severe abdominal pain over the past 2 years. There is no urticaria and no pruritus. He takes no medications. His mother has had similar episodes. Serum C4 concentration is low. Which of the following is the most likely cause of this patient's recurrent swelling?",
    options: [
      { label: "A", text: "Anaphylaxis to an unidentified allergen" },
      { label: "B", text: "Angiotensin-converting enzyme inhibitor–induced angioedema" },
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
    stem: "A 3-year-old boy who lives in a house built in 1920 is brought to the office because of irritability, abdominal pain and constipation for 2 months. Hemoglobin concentration is 9.1 g/dL and mean corpuscular volume is 68 μm³. A peripheral blood smear shows basophilic stippling of erythrocytes. Serum ferritin concentration is within the reference range. Which of the following is the most likely cause of this patient's anemia?",
    options: [
      { label: "A", text: "Anemia of chronic disease" },
      { label: "B", text: "Iron deficiency anemia" },
      { label: "C", text: "Lead poisoning" },
      { label: "D", text: "Sideroblastic anemia due to pyridoxine deficiency" },
      { label: "E", text: "β-Thalassemia minor" }
    ],
    answer: "C"
  },
  {
    id: "q110",
    system: "multisystem",
    competency: "patient-care-diagnosis",
    disciplines: ["immunology", "pathology"],
    stem: "A 29-year-old woman comes to the office because of fatigue, joint pain of the hands and knees, and a facial rash that worsens with sun exposure for 5 months. Examination shows an erythematous rash across the cheeks and bridge of the nose sparing the nasolabial folds, and painless oral ulcers. Laboratory studies show:\n\nLeukocyte count: 3,100/mm³\nPlatelet count: 96,000/mm³\nUrine protein: 2+\nAntinuclear antibody titer: 1:1280\nAnti-double-stranded DNA antibodies: present\n\nWhich of the following is the most likely diagnosis?",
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
    stem: "A cohort study reports that the relative risk of myocardial infarction among users of a medication, compared with nonusers, is 1.4 with a 95% confidence interval of 0.9 to 2.2. Which of the following is the most appropriate interpretation of this result?",
    options: [
      { label: "A", text: "The association is not statistically significant" },
      { label: "B", text: "The medication protects against myocardial infarction" },
      { label: "C", text: "The study proves the medication has no effect on myocardial infarction" },
      { label: "D", text: "There is a 95% probability that the true relative risk is 1.4" },
      { label: "E", text: "Users of the medication have a 40% absolute increase in risk" }
    ],
    answer: "A"
  },
  {
    id: "q113",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators report that coffee drinking is associated with lung cancer. When the analysis is stratified by cigarette smoking, the association disappears within both the smoking and nonsmoking strata. Which of the following best describes the role of smoking in the original analysis?",
    options: [
      { label: "A", text: "Confounder" },
      { label: "B", text: "Effect modifier" },
      { label: "C", text: "Intermediate variable on the causal pathway" },
      { label: "D", text: "Random error" }
    ],
    answer: "A"
  },
  {
    id: "q114",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "A new treatment for a chronic disease prolongs survival without curing it and has no effect on the development of new cases. Five years after the treatment is introduced, which of the following sets of changes in the frequency of the disease is most likely?",
    optionHeaders: ["Incidence", "Prevalence"],
    options: [
      { label: "A", text: "↑, ↑", cells: ["↑", "↑"] },
      { label: "B", text: "↑, No change", cells: ["↑", "No change"] },
      { label: "C", text: "No change, ↓", cells: ["No change", "↓"] },
      { label: "D", text: "No change, ↑", cells: ["No change", "↑"] },
      { label: "E", text: "↓, ↑", cells: ["↓", "↑"] },
      { label: "F", text: "↓, ↓", cells: ["↓", "↓"] }
    ],
    answer: "D"
  },
  {
    id: "q115",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "An 82-year-old man who is hospitalized for pneumonia and hypoxemia becomes acutely disoriented and refuses further intravenous antibiotics, saying that the staff are trying to poison him. He cannot state where he is or why he was admitted, and his account of his situation changes from minute to minute. He has no advance directive. His daughter, with whom he lives, is at the bedside. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Accept the refusal as an exercise of the patient's autonomy" },
      { label: "B", text: "Ask the hospital attorney to seek emergency guardianship before any further treatment" },
      { label: "C", text: "Assess the patient's capacity to make this decision" },
      { label: "D", text: "Discharge him against medical advice once he signs the form" },
      { label: "E", text: "Give the antibiotics covertly in his food to avoid confrontation" }
    ],
    answer: "C"
  },
  {
    id: "q116",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A physician realizes that a patient received twice the intended dose of an anticoagulant because of a transcription error. The patient has had no bleeding and remains well, and laboratory studies are within reference ranges. The patient is unaware that anything has happened. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Disclose the error to the patient and apologize" },
      { label: "B", text: "Document the error in the chart but say nothing, since no harm occurred" },
      { label: "C", text: "Inform the patient only if bleeding subsequently develops" },
      { label: "D", text: "Refer the matter to the risk management office and let it decide about disclosure" },
      { label: "E", text: "Tell the family but not the patient, to avoid causing alarm" }
    ],
    answer: "A"
  },
  {
    id: "q117",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 48-year-old man with a 30-pack-year history of cigarette smoking comes to the office for follow-up of hypertension. When the physician raises smoking, he says, \"I know I should quit, but honestly I enjoy it, and it's the only thing that gets me through the workday.\" Which of the following responses by the physician is most likely to advance the conversation?",
    options: [
      { label: "A", text: "\"Do you understand that smoking is the leading preventable cause of death?\"" },
      { label: "B", text: "\"I'd like you to set a quit date before you leave today.\"" },
      { label: "C", text: "\"Let me show you what your lungs will look like in ten years.\"" },
      { label: "D", text: "\"Smoking helps you cope with work. What might be better if you stopped?\"" },
      { label: "E", text: "\"We can talk about it once your blood pressure is under control.\"" }
    ],
    answer: "D"
  },
  {
    id: "q118",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 16-year-old girl comes to the office alone and asks to be tested for sexually transmitted infections. She is sexually active and asks that her parents not be informed. She is well and understands what testing involves. State law permits minors to consent to the diagnosis and treatment of sexually transmitted infections. Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "Explain that a parent must consent before any testing can be done" },
      { label: "B", text: "Perform the testing and inform her parents of the results afterward" },
      { label: "C", text: "Provide the testing she requests and discuss its confidentiality with her" },
      { label: "D", text: "Test only if she agrees to tell her parents herself within a week" }
    ],
    answer: "C"
  },
  {
    id: "q119",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 39-year-old woman comes to the office because of low back pain for 3 days. Neurologic examination is normal. She asks for an MRI because a relative was found to have a spinal tumor. She has no fever, weight loss, or history of cancer. Which of the following responses by the physician is most appropriate?",
    options: [
      { label: "A", text: "Ask what specifically worries her about her back pain" },
      { label: "B", text: "Explain that imaging is not indicated and end the discussion there" },
      { label: "C", text: "Order a plain radiograph as a compromise" },
      { label: "D", text: "Order the MRI, since accommodating the request preserves the relationship" },
      { label: "E", text: "Tell her that her insurance is unlikely to cover the study" }
    ],
    answer: "A"
  },
  {
    id: "q120",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 71-year-old woman with advanced dementia is admitted with aspiration pneumonia and respiratory failure. She has no written advance directive. Her husband states that she had told him repeatedly that she would never want to be kept alive on a breathing machine. Her son disagrees and wants everything done. Which of the following standards should most directly guide the decision?",
    options: [
      { label: "A", text: "The best-interest standard, as judged by the treating team" },
      { label: "B", text: "The consensus of the hospital ethics committee" },
      { label: "C", text: "The legal next-of-kin hierarchy, regardless of what she had said" },
      { label: "D", text: "The patient's previously expressed wishes" },
      { label: "E", text: "The preference of the family member most involved in daily care" }
    ],
    answer: "D"
  },
  {
    id: "q121",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "An 82-year-old man comes to the office for a health maintenance examination. He feels well, walks 2 miles daily, and has never smoked. Physical examination shows no abnormalities. Compared with his values at age 30 years, which of the following sets of pulmonary function findings is most likely in this patient?",
    optionHeaders: ["FEV₁", "Residual volume", "Total lung capacity"],
    options: [
      { label: "A", text: "↓, ↑, ↑", cells: ["↓", "↑", "↑"] },
      { label: "B", text: "↓, ↑, No change", cells: ["↓", "↑", "No change"] },
      { label: "C", text: "↓, ↓, ↓", cells: ["↓", "↓", "↓"] },
      { label: "D", text: "No change, No change, No change", cells: ["No change", "No change", "No change"] },
      { label: "E", text: "↑, ↓, ↓", cells: ["↑", "↓", "↓"] }
    ],
    answer: "B"
  },
  {
    id: "q122",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology"],
    stem: "A 5-day-old boy is brought to the emergency department because of bleeding from the umbilical stump and blood in the stool for 1 day. He was born at home at term, has been exclusively breast-fed, and received no medications after delivery. Prothrombin time and activated partial thromboplastin time are prolonged; platelet count is within the reference range. The nutrient this newborn lacks is required for which of the following reactions?",
    options: [
      { label: "A", text: "γ-Carboxylation of glutamate residues on clotting factors" },
      { label: "B", text: "Hydroxylation of proline residues on procollagen" },
      { label: "C", text: "Reduction of ferric iron in the intestinal lumen" },
      { label: "D", text: "Transamination of amino acids in the liver" },
      { label: "E", text: "Transfer of one-carbon units for thymidylate synthesis" }
    ],
    answer: "A"
  },
  {
    id: "q123",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 47-year-old man with alcohol use disorder comes to the clinic because of fatigue and a sore, smooth tongue for 2 months. He eats mostly canned soup and bread. Neurologic examination shows no abnormalities. Laboratory studies show:\n\nHemoglobin: 8.9 g/dL\nMean corpuscular volume: 112 μm³\nSerum methylmalonic acid: within the reference range\nSerum total homocysteine: increased\n\nWhich of the following is the most likely cause of this patient's anemia?",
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
    stem: "A 9-year-old girl with sickle cell disease is brought to the emergency department because of 3 days of worsening fatigue and pallor. Her younger brother had a febrile illness with bright red cheeks 2 weeks ago. Hemoglobin concentration is 4.8 g/dL (her baseline is 8.5 g/dL), and the reticulocyte count is 0.2%. The spleen is not palpable. Which of the following best describes the organism most likely responsible for this patient's condition?",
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
    stem: "A 34-year-old woman comes to the office because of numbness and tingling in both feet and unsteadiness when walking in the dark for 4 months. She has followed a strict vegan diet for 9 years and takes no supplements. Examination shows decreased vibration and position sense in the toes, a positive Romberg sign, brisk knee reflexes, and extensor plantar responses. Degeneration of which of the following pairs of spinal cord structures best explains these findings?",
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
    stem: "A 20-year-old woman is brought to the emergency department after fainting at her dance studio. She says that several times a week she eats very large amounts of food, feels unable to stop, and is \"disgusted\" with herself afterward. BMI is 22 kg/m². Examination shows bilateral, nontender swelling at the angles of the jaw, erosion of the enamel on the lingual surfaces of the upper teeth, and calluses over the knuckles of the right hand. Serum potassium concentration is 2.9 mEq/L and serum bicarbonate concentration is 34 mEq/L. Which of the following is the most likely diagnosis?",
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
    stem: "A 41-year-old man comes to the clinic because of burning pain and numbness in both feet for 3 weeks. Four months ago he began multidrug treatment for pulmonary tuberculosis; he stopped taking the vitamin supplement that was prescribed with it. Examination shows decreased pinprick sensation in a stocking distribution and absent ankle reflexes. The drug most likely responsible produces this adverse effect by causing a functional deficiency of the cofactor for which of the following types of reaction?",
    options: [
      { label: "A", text: "Carboxylation of pyruvate and acetyl-CoA" },
      { label: "B", text: "Hydroxylation of dopamine" },
      { label: "C", text: "Oxidative decarboxylation of α-keto acids" },
      { label: "D", text: "Transamination of amino acids" },
      { label: "E", text: "Transfer of methyl groups to homocysteine" }
    ],
    answer: "D"
  },
  {
    id: "q128",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "biochemistry", "pathology"],
    stem: "A 68-year-old man who lives alone is brought to the office by his daughter because of bleeding gums and easy bruising for 2 months. He eats almost nothing but crackers and black coffee. Examination shows swollen, friable gingivae, perifollicular hemorrhages with corkscrew hairs on both legs, and a poorly healed laceration on the shin. Platelet count and coagulation studies are within the reference ranges. Impairment of which of the following steps in collagen synthesis best explains these findings?",
    options: [
      { label: "A", text: "Cleavage of procollagen terminal propeptides" },
      { label: "B", text: "Cross-linking of tropocollagen by lysyl oxidase" },
      { label: "C", text: "Glycosylation of hydroxylysine residues" },
      { label: "D", text: "Hydroxylation of proline and lysine residues" },
      { label: "E", text: "Translation of α-chains with glycine at every third position" }
    ],
    answer: "D"
  },
  {
    id: "q129",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 52-year-old woman who recently arrived from a refugee camp, where she ate almost nothing but maize porridge, comes to the clinic because of a rash, watery diarrhea, and forgetfulness for 2 months. Examination shows a sharply demarcated, hyperpigmented, scaling rash over the dorsal forearms and in a band around the neck. She is oriented to person only. Which of the following is the most likely cause of this patient's condition?",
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
    stem: "A 44-year-old man who emigrated from rural Bolivia 12 years ago comes to the office because of progressive exertional dyspnea and leg swelling for 6 months. As a child he lived in a house with mud walls and a thatched roof. Examination shows jugular venous distention, a third heart sound, and a laterally displaced apical impulse. Echocardiography shows a dilated left ventricle with an apical aneurysm. The organism most likely responsible for this patient's condition is transmitted by which of the following?",
    options: [
      { label: "A", text: "Bite of a female Anopheles mosquito" },
      { label: "B", text: "Bite of a tsetse fly" },
      { label: "C", text: "Bite of an Ixodes tick" },
      { label: "D", text: "Feces of a reduviid bug" },
      { label: "E", text: "Ingestion of undercooked pork" }
    ],
    answer: "D"
  },
  {
    id: "q131",
    system: "cardiovascular",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 39-year-old man is brought to the emergency department because of shortness of breath and swelling of both legs for 2 weeks. He has eaten little besides polished white rice for the past year and drinks no alcohol. Pulse is 112/min and blood pressure is 118/52 mm Hg. Examination shows warm extremities, bounding pulses, jugular venous distention, and pitting edema to the knees. Compared with normal, which of the following sets of hemodynamic findings is most likely in this patient?",
    optionHeaders: ["Cardiac output", "Systemic vascular resistance", "Mixed venous oxygen saturation"],
    options: [
      { label: "A", text: "↑, ↑, ↓", cells: ["↑", "↑", "↓"] },
      { label: "B", text: "↑, ↓, ↑", cells: ["↑", "↓", "↑"] },
      { label: "C", text: "↓, ↑, ↑", cells: ["↓", "↑", "↑"] },
      { label: "D", text: "↓, ↑, ↓", cells: ["↓", "↑", "↓"] },
      { label: "E", text: "↓, ↓, ↑", cells: ["↓", "↓", "↑"] }
    ],
    answer: "B"
  },
  {
    id: "q132",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 36-year-old woman comes to the office after passing her third kidney stone in 2 years. She has Crohn disease and underwent resection of 90 cm of terminal ileum 4 years ago; she has had bulky, greasy stools since then. Analysis of the stone shows calcium oxalate. Serum calcium concentration is within the reference range. Which of the following best explains the formation of this patient's stones?",
    options: [
      { label: "A", text: "Binding of intestinal calcium by unabsorbed fatty acids" },
      { label: "B", text: "Decreased urinary citrate from chronic metabolic alkalosis" },
      { label: "C", text: "Increased bone resorption from excess parathyroid hormone" },
      { label: "D", text: "Increased intestinal absorption of calcium from excess calcitriol" },
      { label: "E", text: "Infection of the urinary tract with a urease-producing organism" }
    ],
    answer: "A"
  },
  {
    id: "q133",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology"],
    stem: "A 63-year-old man who smokes cigarettes is admitted to the hospital because of fever, dry cough, confusion, and watery diarrhea for 3 days. He returned 1 week ago from a conference held at a hotel with a large decorative fountain. Temperature is 39.8°C (103.6°F) and pulse is 84/min. Serum sodium concentration is 126 mEq/L. Chest x-ray shows a patchy infiltrate in the left lower lobe. Gram stain of sputum shows many neutrophils and no organisms. Which of the following is required to grow the causal organism in culture?",
    options: [
      { label: "A", text: "Charcoal yeast extract agar with cysteine and iron" },
      { label: "B", text: "Chocolate agar with factors V (NAD⁺) and X (hematin)" },
      { label: "C", text: "Eaton agar containing cholesterol" },
      { label: "D", text: "Löwenstein-Jensen medium incubated for several weeks" },
      { label: "E", text: "Thayer-Martin agar containing vancomycin and colistin" }
    ],
    answer: "A"
  },
  {
    id: "q134",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "nutrition"],
    stem: "A 4-year-old boy is brought to the office because of difficulty seeing in dim light for 2 months. He has had three episodes of pneumonia and has bulky, foul-smelling stools that float. He is at the 5th percentile for weight. Examination shows digital clubbing, nasal polyps, and dry conjunctivae with foamy gray patches. Which of the following is the most likely underlying diagnosis?",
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
    stem: "A 29-year-old woman comes to the office for follow-up of iron deficiency anemia due to heavy menstrual bleeding. She takes ferrous sulfate each morning with her coffee, and her hemoglobin concentration has not improved after 3 months. The physician advises her to take the tablet with a glass of orange juice instead. Which of the following best explains how this change increases iron absorption?",
    options: [
      { label: "A", text: "Increased expression of ferroportin on the basolateral membrane" },
      { label: "B", text: "Inhibition of hepatic hepcidin synthesis" },
      { label: "C", text: "Maintenance of iron in the ferrous (Fe²⁺) state" },
      { label: "D", text: "Stimulation of gastric intrinsic factor secretion" },
      { label: "E", text: "Upregulation of transferrin receptors on enterocytes" }
    ],
    answer: "C"
  },
  {
    id: "q136",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pathology"],
    stem: "A 71-year-old woman who is hospitalized for osteomyelitis develops fever, cramping abdominal pain, and profuse watery diarrhea on the ninth day of treatment with clindamycin. Leukocyte count is 24,000/mm³. Sigmoidoscopy shows raised yellow-white plaques adherent to an erythematous colonic mucosa. Which of the following is the most likely mechanism by which the causal organism damages the colonic epithelium?",
    options: [
      { label: "A", text: "ADP-ribosylation of elongation factor 2, halting protein synthesis" },
      { label: "B", text: "Cleavage of 28S ribosomal RNA in the 60S subunit" },
      { label: "C", text: "Inactivation of Rho GTPases, disrupting the actin cytoskeleton" },
      { label: "D", text: "Invasion of M cells with spread between adjacent enterocytes" },
      { label: "E", text: "Permanent activation of Gs, increasing cyclic AMP" }
    ],
    answer: "C"
  },
  {
    id: "q137",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "gross-anatomy-embryology"],
    stem: "A 28-year-old woman with epilepsy comes to the office because she wishes to become pregnant within the next year. Her seizures are well controlled with valproate. The physician discusses changing her medication and recommends a daily high-dose vitamin supplement beginning now. This supplement is intended primarily to reduce the risk of failure of which of the following embryologic processes?",
    options: [
      { label: "A", text: "Closure of the neuropores during the fourth week" },
      { label: "B", text: "Fusion of the maxillary and medial nasal prominences" },
      { label: "C", text: "Migration of neural crest cells into the distal colon" },
      { label: "D", text: "Rotation of the midgut around the superior mesenteric artery" },
      { label: "E", text: "Septation of the truncus arteriosus" }
    ],
    answer: "A"
  },
  {
    id: "q138",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "physiology", "pathology"],
    stem: "A 31-year-old woman who lives in a remote mountain village comes to a visiting clinic because of a slowly enlarging neck mass for 5 years. Her diet consists of locally grown grains and vegetables, and salt in the region is not fortified. Many of her neighbors have similar swellings. The thyroid gland is diffusely enlarged, soft, and nontender. Serum thyroxine concentration is at the lower limit of the reference range. Which of the following is the most direct cause of this patient's thyroid enlargement?",
    options: [
      { label: "A", text: "Autoantibodies that stimulate the thyrotropin receptor" },
      { label: "B", text: "Granulomatous inflammation following a viral infection" },
      { label: "C", text: "Increased secretion of thyrotropin by the pituitary" },
      { label: "D", text: "Lymphocytic infiltration with germinal center formation" },
      { label: "E", text: "Monoclonal proliferation of follicular cells" }
    ],
    answer: "C"
  },
  {
    id: "q139",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["physiology", "pathology"],
    stem: "A 33-year-old man comes to the office because of intense thirst and urination every hour, day and night, for 3 weeks. He sustained a basilar skull fracture in a motor vehicle collision 1 month ago. Serum sodium concentration is 146 mEq/L and serum glucose concentration is 92 mg/dL. Urine osmolality is 110 mOsmol/kg H₂O. After 6 hours of water deprivation, urine osmolality is 125 mOsmol/kg H₂O; 1 hour after administration of desmopressin, it is 610 mOsmol/kg H₂O. Which of the following is the most likely diagnosis?",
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
    stem: "A 3-year-old boy is brought to a rural clinic because of swelling of his feet and abdomen for 1 month. He was weaned 8 months ago when his sister was born and has since been fed mainly a thin cassava gruel. Examination shows pitting edema of the legs, a protuberant abdomen with a smooth liver edge palpable 5 cm below the costal margin, sparse depigmented hair, and patches of peeling skin. Which of the following best explains the enlargement of this patient's liver?",
    options: [
      { label: "A", text: "Accumulation of glycogen from glucose-6-phosphatase deficiency" },
      { label: "B", text: "Decreased hepatic synthesis of apolipoproteins" },
      { label: "C", text: "Extramedullary hematopoiesis in the hepatic sinusoids" },
      { label: "D", text: "Infiltration of the portal tracts by lymphocytes" },
      { label: "E", text: "Passive congestion from right-sided heart failure" }
    ],
    answer: "B"
  },
  {
    id: "q141",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["nutrition", "pathology"],
    stem: "A 46-year-old woman who has received total parenteral nutrition for 4 months after extensive small-bowel resection is evaluated in the hospital because of a rash and a surgical wound that has failed to heal. She reports that the food she is allowed to taste has lost its flavor. Examination shows erythematous, scaling, crusted plaques around the mouth, nostrils, and anus, and diffuse thinning of scalp hair. A pharmacy review finds that the trace element additive was omitted from her infusions. Deficiency of which of the following is the most likely cause of these findings?",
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
    stem: "Investigators conduct a randomized, placebo-controlled trial of a daily vitamin supplement for the prevention of hip fracture in 4000 older adults. During the 3-year study, 22% of participants assigned to the supplement stop taking it, and 9% of participants assigned to placebo begin taking the supplement on their own. The investigators analyze all participants in the groups to which they were originally assigned. Which of the following is the principal reason for analyzing the data in this way?",
    options: [
      { label: "A", text: "To eliminate the need for blinding of outcome assessors" },
      { label: "B", text: "To increase the size of the measured treatment effect" },
      { label: "C", text: "To measure the effect of the supplement among those who took it as directed" },
      { label: "D", text: "To preserve the balance of confounders achieved by randomization" },
      { label: "E", text: "To reduce the number of participants required" }
    ],
    answer: "D"
  },
  {
    id: "q143",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 30-year-old woman brings her 2-month-old daughter to the office for a well-child examination. When the physician mentions the scheduled immunizations, the mother says, \"I'm not sure. I've been reading things online that scared me.\" The infant is healthy. Which of the following is the most appropriate initial response by the physician?",
    options: [
      { label: "A", text: "\"Can you tell me what you have read that worries you?\"" },
      { label: "B", text: "\"I can't continue to see your daughter in this practice if she isn't immunized.\"" },
      { label: "C", text: "\"Most of what is written online about vaccines is simply wrong.\"" },
      { label: "D", text: "\"That's your decision; we can skip them today and talk again at the next visit.\"" },
      { label: "E", text: "\"Vaccines are required for school, so she will need them sooner or later.\"" }
    ],
    answer: "A"
  },
  {
    id: "q144",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences", "nutrition"],
    stem: "A 45-year-old man comes to the office for follow-up of hypertension. His BMI has increased from 31 kg/m² to 34 kg/m² over 2 years. He has not mentioned his weight during this or previous visits. The physician believes that weight loss and dietary change would improve his blood pressure. Which of the following is the most appropriate way for the physician to raise the subject?",
    options: [
      { label: "A", text: "\"Have you thought about how your eating habits are affecting your family?\"" },
      { label: "B", text: "\"I'm going to refer you to a dietitian, who will tell you what to eat.\"" },
      { label: "C", text: "\"Most people your size simply eat too much and move too little.\"" },
      { label: "D", text: "\"Would it be all right if we talked about your weight today?\"" },
      { label: "E", text: "\"You need to lose at least 30 pounds, or your blood pressure will not improve.\"" }
    ],
    answer: "D"
  },
  {
    id: "q145",
    system: "human-development",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 5-year-old girl is brought to the office by her father 2 weeks after the death of her grandmother, who lived with the family. The girl has asked several times when her grandmother will wake up and come home. She is eating, sleeping, and playing normally. Which of the following best explains her questions?",
    options: [
      { label: "A", text: "Adjustment disorder with depressed mood" },
      { label: "B", text: "Age-appropriate belief that death is reversible" },
      { label: "C", text: "Denial used as an immature defense mechanism" },
      { label: "D", text: "Persistent complex bereavement disorder" },
      { label: "E", text: "Regression in response to the loss" }
    ],
    answer: "B"
  },
  {
    id: "q146",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "nutrition"],
    stem: "A 66-year-old man with atrial fibrillation comes to the office for routine monitoring of warfarin therapy. His INR has been between 2.3 and 2.8 for the past year; today it is 1.4. He has taken every dose and has started no new medications. One month ago he began eating a large spinach and kale salad every day. Which of the following best explains the change in his INR?",
    options: [
      { label: "A", text: "Decreased intestinal absorption of warfarin" },
      { label: "B", text: "Displacement of warfarin from plasma albumin" },
      { label: "C", text: "Increased availability of reduced vitamin K" },
      { label: "D", text: "Increased hepatic clearance of warfarin by cytochrome P-450 induction" },
      { label: "E", text: "Increased hepatic synthesis of antithrombin" }
    ],
    answer: "C"
  },
  {
    id: "q147",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "immunology", "microbiology"],
    stem: "A 24-year-old man is brought to the emergency department because of fever, confusion, and a spreading purpuric rash that began 6 hours ago. Blood pressure is 74/40 mm Hg. He underwent splenectomy after a motorcycle collision 3 years ago and received no immunizations afterward. Blood cultures grow lancet-shaped gram-positive diplococci. Loss of which of the following splenic functions most directly accounts for this patient's susceptibility to this infection?",
    options: [
      { label: "A", text: "Antigen presentation to T lymphocytes in the periarteriolar sheath" },
      { label: "B", text: "Clearance of opsonized bacteria by splenic macrophages" },
      { label: "C", text: "Production of complement components C5 through C9" },
      { label: "D", text: "Removal of senescent erythrocytes in the cords of the red pulp" },
      { label: "E", text: "Storage of approximately one-third of circulating platelets" }
    ],
    answer: "B"
  },
  {
    id: "q148",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology"],
    stem: "A 71-year-old woman comes to the office because of low back pain and fatigue for 3 months. Laboratory studies show:\n\nHemoglobin: 9.6 g/dL\nSerum calcium: 11.9 mg/dL\nSerum creatinine: 2.1 mg/dL\nSerum total protein: 9.8 g/dL\nSerum albumin: 3.1 g/dL\n\nX-rays of the spine show multiple punched-out lytic lesions. A peripheral blood smear shows erythrocytes stacked in linear arrays. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Metastatic breast carcinoma" },
      { label: "B", text: "Multiple myeloma" },
      { label: "C", text: "Osteoporosis with compression fractures" },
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
    stem: "A 26-year-old man is brought to the emergency department after being stabbed in the back. Examination shows weakness and loss of vibration and position sense in the right leg, and loss of pain and temperature sensation in the left leg beginning two segments below the level of the wound. Which of the following best describes the lesion?",
    options: [
      { label: "A", text: "Central cord lesion at the cervical enlargement" },
      { label: "B", text: "Complete transection of the thoracic cord" },
      { label: "C", text: "Left-sided hemisection of the thoracic cord" },
      { label: "D", text: "Occlusion of the anterior spinal artery" },
      { label: "E", text: "Right-sided hemisection of the thoracic cord" }
    ],
    answer: "E"
  },
  {
    id: "q150",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["pharmacology"],
    stem: "A 67-year-old man with Parkinson disease comes to the office because of nausea and light-headedness on standing since he began taking levodopa alone, which a relative sent from abroad. His tremor has improved only slightly. The physician replaces it with a tablet that combines levodopa with carbidopa. Which of the following best describes how carbidopa improves this patient's treatment?",
    options: [
      { label: "A", text: "Activation of dopamine D2 receptors in the striatum" },
      { label: "B", text: "Blockade of muscarinic receptors in the striatum" },
      { label: "C", text: "Inhibition of catechol-O-methyltransferase in the periphery" },
      { label: "D", text: "Inhibition of monoamine oxidase B in the brain" },
      { label: "E", text: "Inhibition of peripheral dopa decarboxylase" }
    ],
    answer: "E"
  },
  {
    id: "q151",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["behavioral-sciences"],
    stem: "A 29-year-old surgical resident comes to the employee health clinic because of difficulty sleeping. She says that after an attending physician criticized her harshly in front of the team yesterday, she said nothing, but that evening she shouted at her roommate for leaving a dish in the sink. Which of the following defense mechanisms best describes her behavior toward her roommate?",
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
    stem: "A 19-year-old man comes to the student health clinic because of overwhelming daytime sleepiness for 8 months despite sleeping 8 hours each night. Twice, while laughing hard, his knees buckled and he slid to the floor fully awake. He sometimes sees vivid figures in his room as he falls asleep and has awakened unable to move for about a minute. Polysomnography followed by a daytime nap study shows a mean sleep latency of 4 minutes, with rapid eye movement sleep within 10 minutes of sleep onset in three of five naps. Which of the following is the most likely diagnosis?",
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
    stem: "A newborn is examined by a physician in the nursery 12 hours after a vaginal delivery complicated by shoulder dystocia. Birth weight was 4600 g. The right arm hangs at the side, adducted and internally rotated, with the elbow extended and the forearm pronated. The grasp reflex is intact in both hands, and the Moro reflex is absent on the right. Injury to which of the following is the most likely cause?",
    options: [
      { label: "A", text: "Axillary nerve" },
      { label: "B", text: "Long thoracic nerve" },
      { label: "C", text: "Lower trunk of the brachial plexus (C8–T1)" },
      { label: "D", text: "Posterior cord of the brachial plexus" },
      { label: "E", text: "Upper trunk of the brachial plexus (C5–C6)" }
    ],
    answer: "E"
  },
  {
    id: "q154",
    system: "msk-skin",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology"],
    stem: "A 22-year-old man comes to the emergency department after being kicked on the outside of his left leg just below the knee during a soccer match. X-ray shows a fracture of the neck of the fibula. Examination shows inability to dorsiflex or evert the left foot and decreased sensation over the dorsum of the foot. Plantar flexion and inversion are intact, and sensation on the sole is normal. Which of the following nerves is most likely injured?",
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
    stem: "Investigators use electron microscopy to compare relaxed skeletal muscle fibers with fibers fixed during maximal contraction. Compared with the relaxed fibers, which of the following sets of changes in the sarcomere is most likely in the contracted fibers?",
    optionHeaders: ["A band", "I band", "H zone"],
    options: [
      { label: "A", text: "↓, ↓, ↓", cells: ["↓", "↓", "↓"] },
      { label: "B", text: "↓, No change, ↓", cells: ["↓", "No change", "↓"] },
      { label: "C", text: "No change, ↓, No change", cells: ["No change", "↓", "No change"] },
      { label: "D", text: "No change, ↓, ↓", cells: ["No change", "↓", "↓"] },
      { label: "E", text: "No change, No change, ↓", cells: ["No change", "No change", "↓"] }
    ],
    answer: "D"
  },
  {
    id: "q156",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
    disciplines: ["nutrition", "pathology"],
    stem: "A 58-year-old woman comes to the office because of diffuse bone pain and difficulty rising from a chair for 6 months. She underwent Roux-en-Y gastric bypass 8 years ago and takes no supplements. She wears clothing that covers her arms and legs year-round. Laboratory studies show:\n\nSerum calcium: 8.2 mg/dL\nSerum phosphorus: 2.1 mg/dL\nSerum alkaline phosphatase: 290 U/L\nSerum parathyroid hormone: increased\nSerum 25-hydroxyvitamin D: decreased\n\nX-rays show symmetric, thin radiolucent lines perpendicular to the cortex of both femoral necks. Which of the following is the most likely diagnosis?",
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
    stem: "A 57-year-old woman comes to the office because of a dry, nonproductive cough for 5 weeks. Lisinopril was started 2 months ago for hypertension. She has had no fever or shortness of breath, and the lungs are clear to auscultation. Accumulation of which of the following substances is the most likely cause of her cough?",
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
    stem: "A 61-year-old man dies in the hospital 2 days after the onset of crushing substernal chest pain. At autopsy, the anterior wall of the left ventricle is pale with a hyperemic border. Which of the following microscopic findings is most likely in this area of myocardium?",
    options: [
      { label: "A", text: "Coagulative necrosis with a dense neutrophilic infiltrate" },
      { label: "B", text: "Dense collagenous scar with sparse cellularity" },
      { label: "C", text: "Granulation tissue with new capillaries and fibroblasts" },
      { label: "D", text: "Macrophage-predominant infiltrate removing necrotic debris" },
      { label: "E", text: "No visible change by light microscopy" }
    ],
    answer: "A"
  },
  {
    id: "q159",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 3-year-old boy is brought to the emergency department because of fever for 6 days. Temperature is 39.6°C (103.3°F). Examination shows bilateral nonexudative conjunctival injection, cracked red lips, a strawberry tongue, a 2-cm right cervical lymph node, an erythematous maculopapular rash on the trunk, and swelling of the hands and feet. Platelet count is 620,000/mm³. Which of the following is the most likely diagnosis?",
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
    stem: "A 2-year-old boy is brought to the emergency department 30 minutes after he began coughing and wheezing while eating peanuts. He was sitting upright at the time. Breath sounds are decreased over the right lung, and a chest x-ray obtained during expiration shows hyperinflation of the right lung. Which of the following features of the right main bronchus best explains why aspirated objects most often lodge on this side?",
    options: [
      { label: "A", text: "It arises more posteriorly from the trachea" },
      { label: "B", text: "It has fewer cartilaginous rings in its wall" },
      { label: "C", text: "It is longer and narrower than the left main bronchus" },
      { label: "D", text: "It is wider and more nearly in line with the trachea" },
      { label: "E", text: "It passes beneath the arch of the aorta" }
    ],
    answer: "D"
  },
  {
    id: "q161",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 14-year-old girl is brought to the emergency department because of wheezing and chest tightness for 2 hours after running outdoors in cold air. Inhaled albuterol relieves her symptoms within minutes. Which of the following intracellular events in bronchial smooth muscle most directly mediates this response?",
    options: [
      { label: "A", text: "Activation of phospholipase C with increased inositol trisphosphate" },
      { label: "B", text: "Decreased cyclic GMP from inhibition of guanylate cyclase" },
      { label: "C", text: "Increased cyclic AMP from activation of adenylate cyclase" },
      { label: "D", text: "Inhibition of phosphodiesterase type 5" },
      { label: "E", text: "Opening of ligand-gated sodium channels" }
    ],
    answer: "C"
  },
  {
    id: "q162",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "pharmacology", "pathology"],
    stem: "A 38-year-old man comes to the emergency department because of progressive shortness of breath on exertion and a dry cough for 3 weeks. He has not seen a physician in many years. Oxygen saturation is 86% on room air and decreases to 78% when he walks. Examination shows white plaques on the buccal mucosa that scrape off easily. Chest x-ray shows diffuse bilateral interstitial infiltrates. Silver stain of bronchoalveolar lavage fluid shows cup-shaped cysts. The first-line drug for this infection acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "Binding to ergosterol with formation of pores in the cell membrane" },
      { label: "B", text: "Inhibition of DNA gyrase and topoisomerase IV" },
      { label: "C", text: "Inhibition of mycolic acid synthesis" },
      { label: "D", text: "Inhibition of sequential steps in folate synthesis" },
      { label: "E", text: "Inhibition of the 50S ribosomal subunit" }
    ],
    answer: "D"
  },
  {
    id: "q163",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    disciplines: ["physiology"],
    stem: "A healthy 25-year-old woman volunteers for a study of renal function. During a constant intravenous infusion of inulin, the plasma inulin concentration is 0.5 mg/mL, the urine inulin concentration is 30 mg/mL, and the urine flow rate is 2 mL/min. Which of the following is this participant's glomerular filtration rate?",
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
    stem: "A 7-year-old boy is brought to the office because of cola-colored urine and puffy eyelids for 2 days. Three weeks ago he had a skin infection on both shins that healed without treatment. Blood pressure is 138/88 mm Hg. Urinalysis shows erythrocyte casts and 1+ protein. Serum C3 concentration is decreased. Which of the following is the most likely diagnosis?",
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
    stem: "A 3-month-old boy is brought to the office because of a bulge in the right groin that appears when he cries. Examination shows a soft, reducible mass that extends into the scrotum. At operation, the hernia sac is found to pass through the deep inguinal ring. Which of the following is the most likely underlying cause?",
    options: [
      { label: "A", text: "Defect in the linea alba above the umbilicus" },
      { label: "B", text: "Failure of the processus vaginalis to close" },
      { label: "C", text: "Incomplete closure of the umbilical ring" },
      { label: "D", text: "Protrusion through the femoral ring below the inguinal ligament" },
      { label: "E", text: "Weakness of the transversalis fascia medial to the inferior epigastric vessels" }
    ],
    answer: "B"
  },
  {
    id: "q166",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    disciplines: ["histology-cell-biology", "pathology"],
    stem: "A 54-year-old man comes to the office because of heartburn after meals and when lying down for 12 years. Endoscopy shows salmon-colored tongues of mucosa extending 4 cm above the gastroesophageal junction. Biopsy of this mucosa is most likely to show which of the following?",
    options: [
      { label: "A", text: "Columnar epithelium with goblet cells" },
      { label: "B", text: "Eosinophils infiltrating the squamous epithelium" },
      { label: "C", text: "Keratinizing squamous epithelium with atypia" },
      { label: "D", text: "Multinucleated squamous cells with nuclear molding" },
      { label: "E", text: "Pseudohyphae invading the superficial epithelium" }
    ],
    answer: "A"
  },
  {
    id: "q167",
    system: "gastrointestinal",
    competency: "patient-care-diagnosis",
    disciplines: ["microbiology", "nutrition", "pathology"],
    stem: "A 49-year-old man comes to the clinic because of fatigue and tingling in both feet for 4 months. He works as a fishing guide on a northern lake and often eats raw freshwater fish. Hemoglobin concentration is 9.8 g/dL and mean corpuscular volume is 116 μm³. Serum cobalamin concentration is decreased. Stool microscopy shows oval, operculated eggs, and he recently passed flat white segments in his stool. Infection with which of the following organisms is the most likely cause of these findings?",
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
    stem: "A 6-year-old girl is brought to the office because of a painless lump in the front of her neck that was noticed 1 month ago. Examination shows a 2-cm, smooth, midline mass just below the hyoid bone that rises when she sticks out her tongue. This mass is most likely a remnant of a structure that originated at which of the following sites?",
    options: [
      { label: "A", text: "Foramen cecum of the tongue" },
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
    stem: "A 59-year-old man with type 2 diabetes mellitus that is inadequately controlled with metformin comes to the office, and glipizide is added. Two weeks later he has an episode of sweating and tremor before lunch that resolves after he drinks fruit juice. The added drug stimulates insulin release by which of the following actions on the pancreatic β cell?",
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
    stem: "Investigators studying spermatogenesis selectively ablate one cell type in the testes of adult rats. Afterward, serum follicle-stimulating hormone concentration rises markedly, serum luteinizing hormone and testosterone concentrations are unchanged, and the blood-testis barrier is lost. Which of the following cell types was most likely ablated?",
    options: [
      { label: "A", text: "Leydig cells" },
      { label: "B", text: "Myoid (peritubular) cells" },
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
    stem: "A 62-year-old man with stage 4 chronic kidney disease due to diabetic nephropathy comes to the office for follow-up. Laboratory studies show:\n\nSerum calcium: 8.0 mg/dL\nSerum phosphorus: 6.1 mg/dL\nSerum parathyroid hormone: 310 pg/mL\nSerum 25-hydroxyvitamin D: within the reference range\n\nDecreased activity of which of the following enzymes contributes most directly to these findings?",
    options: [
      { label: "A", text: "1α-Hydroxylase in the proximal tubule" },
      { label: "B", text: "24-Hydroxylase in the proximal tubule" },
      { label: "C", text: "25-Hydroxylase in the liver" },
      { label: "D", text: "Alkaline phosphatase in osteoblasts" },
      { label: "E", text: "Carbonic anhydrase in the proximal tubule" }
    ],
    answer: "A"
  },
  {
    id: "q172",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "physiology"],
    stem: "A 29-year-old woman comes to the office because she has had no menstrual periods for 7 months and has noticed a milky discharge from both nipples. She is not pregnant and takes no medications. She has had frequent headaches. Visual field testing shows loss of the temporal fields in both eyes. Serum prolactin concentration is 280 ng/mL, and serum thyroid-stimulating hormone concentration is within the reference range. Which of the following is the most likely diagnosis?",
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
    stem: "A 45-year-old farm worker is brought to the emergency department 1 hour after being sprayed with an insecticide. He has profuse salivation, tearing, vomiting, wheezing, and muscle fasciculations. Pulse is 44/min and the pupils are pinpoint. Atropine is given, followed by a second drug that is effective only if it is given early. Which of the following best describes the action of the second drug?",
    options: [
      { label: "A", text: "Competitive antagonism at muscarinic receptors" },
      { label: "B", text: "Competitive antagonism at nicotinic receptors" },
      { label: "C", text: "Direct activation of β2-adrenergic receptors" },
      { label: "D", text: "Inhibition of acetylcholine release from nerve terminals" },
      { label: "E", text: "Reactivation of inhibited acetylcholinesterase" }
    ],
    answer: "E"
  },
  {
    id: "q174",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["pharmacology", "physiology"],
    stem: "A 58-year-old woman with end-stage renal disease is admitted to the hospital because of sepsis. An antibiotic that is eliminated entirely by the kidneys is selected. Its volume of distribution is unchanged in renal failure. Compared with the regimen for a patient with normal renal function, which of the following sets of adjustments is most appropriate?",
    optionHeaders: ["Loading dose", "Maintenance dose"],
    options: [
      { label: "A", text: "↓, ↓", cells: ["↓", "↓"] },
      { label: "B", text: "↓, No change", cells: ["↓", "No change"] },
      { label: "C", text: "No change, ↓", cells: ["No change", "↓"] },
      { label: "D", text: "No change, No change", cells: ["No change", "No change"] },
      { label: "E", text: "↑, ↓", cells: ["↑", "↓"] }
    ],
    answer: "C"
  },
  {
    id: "q175",
    system: "multisystem",
    competency: "medical-knowledge",
    disciplines: ["microbiology", "immunology", "pathology"],
    stem: "A 19-year-old woman is brought to the emergency department because of fever, vomiting, and light-headedness for 1 day. Nasal packing was placed 3 days ago for a nosebleed. Temperature is 39.9°C (103.8°F) and blood pressure is 78/44 mm Hg. Examination shows a diffuse, blanching, sunburn-like rash. One week later the skin of her palms and soles peels. The toxin responsible for this illness acts by which of the following mechanisms?",
    options: [
      { label: "A", text: "ADP-ribosylation of a GTP-binding protein in the host cell" },
      { label: "B", text: "Antigen-independent linking of MHC class II to T-cell receptors" },
      { label: "C", text: "Binding of lipid A to CD14 and Toll-like receptor 4 on macrophages" },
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
    stem: "A 24-year-old woman with anorexia nervosa and a BMI of 13.8 kg/m² is admitted to the hospital, and nasogastric feeding is begun. On the third day she has weakness, confusion, and new swelling of both legs. Laboratory studies show:\n\nSerum phosphorus: 0.9 mg/dL\nSerum potassium: 2.8 mEq/L\nSerum magnesium: 1.1 mg/dL\nSerum glucose: 148 mg/dL\n\nWhich of the following is the most likely diagnosis?",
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
    stem: "A health department screens adults for diabetes mellitus with a fasting plasma glucose concentration, using 126 mg/dL as the threshold for a positive result. To miss fewer cases, the department lowers the threshold to 110 mg/dL. The reference standard for diagnosis is unchanged. Compared with the original threshold, which of the following sets of changes in the performance of the screening test is most likely?",
    optionHeaders: ["Sensitivity", "Specificity"],
    options: [
      { label: "A", text: "↓, ↓", cells: ["↓", "↓"] },
      { label: "B", text: "↓, ↑", cells: ["↓", "↑"] },
      { label: "C", text: "No change, No change", cells: ["No change", "No change"] },
      { label: "D", text: "↑, ↓", cells: ["↑", "↓"] },
      { label: "E", text: "↑, ↑", cells: ["↑", "↑"] }
    ],
    answer: "D"
  },
  {
    id: "q178",
    system: "biostat-epi",
    competency: "practice-based-learning",
    disciplines: [],
    stem: "Investigators plan a randomized trial comparing two antihypertensive drugs. A preliminary calculation shows that the planned study has a 60% probability of detecting a true difference of 5 mm Hg in systolic blood pressure at a significance level of 0.05. Which of the following changes would most increase the study's power?",
    options: [
      { label: "A", text: "Decreasing the significance level to 0.01" },
      { label: "B", text: "Increasing the number of participants" },
      { label: "C", text: "Measuring blood pressure with a less precise device" },
      { label: "D", text: "Shortening the period of follow-up" },
      { label: "E", text: "Using a two-tailed rather than a one-tailed test" }
    ],
    answer: "B"
  },
  {
    id: "q179",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A physician notices that a colleague in her group practice has smelled of alcohol on three mornings in the past month, and yesterday the colleague made a prescribing error that a pharmacist caught. No patient has been harmed. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Confront the colleague in front of the office staff" },
      { label: "B", text: "Report the concern to the physician health program" },
      { label: "C", text: "Say nothing, because the evidence is circumstantial" },
      { label: "D", text: "Tell the colleague's patients to seek care elsewhere" },
      { label: "E", text: "Wait to see whether a patient is harmed before acting" }
    ],
    answer: "B"
  },
  {
    id: "q180",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 63-year-old woman with newly diagnosed heart failure is about to be discharged from the hospital with four new medications. She nods throughout the physician's explanation and says she has no questions. She left school after the sixth grade. Which of the following is the most appropriate way for the physician to confirm that she understands her regimen?",
    options: [
      { label: "A", text: "Ask her to describe how she will take each medicine" },
      { label: "B", text: "Ask, \"Do you understand how to take these medicines?\"" },
      { label: "C", text: "Give her the printed package inserts to read at home" },
      { label: "D", text: "Have the pharmacist telephone her next week" },
      { label: "E", text: "Repeat the instructions more slowly and loudly" }
    ],
    answer: "A"
  },
  {
    id: "q181",
    system: "social-sciences",
    competency: "communication",
    disciplines: ["behavioral-sciences"],
    stem: "A 16-year-old girl comes to the office alone and asks for a prescription for oral contraceptives. She is sexually active with one partner of the same age and says the relationship is consensual. She asks the physician not to tell her mother, who is in the waiting room. Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "\"I can prescribe this only if your partner comes in to be examined.\"" },
      { label: "B", text: "\"I can prescribe this, and what we discuss today stays between us.\"" },
      { label: "C", text: "\"I need to let your mother know before I can prescribe anything.\"" },
      { label: "D", text: "\"I will prescribe this, but I am required to report your relationship.\"" },
      { label: "E", text: "\"I would rather you wait until you are 18 to make this decision.\"" }
    ],
    answer: "B"
  },
  {
    id: "q182",
    system: "blood-immune",
    competency: "medical-knowledge",
    disciplines: ["genetics", "pathology", "physiology"],
    stem: "A 48-year-old man comes to the office because of fatigue, joint pain in both hands, and darkening of his skin for 1 year. His brother has cirrhosis and does not drink alcohol. Serum ferritin concentration is 2100 ng/mL and transferrin saturation is 82%. Genetic testing shows homozygosity for the C282Y mutation in the HFE gene. Which of the following is the most likely mechanism of iron accumulation in this patient?",
    options: [
      { label: "A", text: "Decreased hepatic production of hepcidin" },
      { label: "B", text: "Decreased synthesis of transferrin" },
      { label: "C", text: "Increased destruction of erythrocytes in the spleen" },
      { label: "D", text: "Increased expression of ferritin in enterocytes" },
      { label: "E", text: "Ineffective erythropoiesis in the bone marrow" }
    ],
    answer: "A"
  },
  {
    id: "q183",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    disciplines: ["gross-anatomy-embryology", "physiology"],
    stem: "A 31-year-old woman comes to the office because of pain with eye movement and blurred vision for 3 days. When a light is shone into her left eye, both pupils constrict briskly. When the light is swung to the right eye, both pupils dilate. Extraocular movements are full. A lesion at which of the following sites best explains these findings?",
    options: [
      { label: "A", text: "Edinger-Westphal nucleus on the right" },
      { label: "B", text: "Left optic tract" },
      { label: "C", text: "Optic chiasm" },
      { label: "D", text: "Right oculomotor nerve" },
      { label: "E", text: "Right optic nerve" },
      { label: "F", text: "Superior cervical ganglion on the right" }
    ],
    answer: "E"
  },
  {
    id: "q184",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    disciplines: ["pathology", "immunology"],
    stem: "A 34-year-old woman comes to the office because of a dry cough and shortness of breath on exertion for 3 months. She has tender red nodules on both shins. She has never smoked. Serum calcium concentration is 11.4 mg/dL. Chest x-ray shows bilateral hilar lymphadenopathy. Transbronchial biopsy shows noncaseating granulomas; stains for acid-fast organisms and fungi are negative. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Hodgkin lymphoma" },
      { label: "B", text: "Hypersensitivity pneumonitis" },
      { label: "C", text: "Miliary tuberculosis" },
      { label: "D", text: "Sarcoidosis" },
      { label: "E", text: "Silicosis" }
    ],
    answer: "D"
  }
];
