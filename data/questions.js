// A 120-item BANK whose content mix matches the published USMLE Step 1 test
// specifications. js/blockplan.js draws each block from it.
//
// ---------------------------------------------------------------------------
// Provenance
// ---------------------------------------------------------------------------
// The percentage ranges live in reference/step1-specifications.json, recorded
// from usmle.org on 2026-08-18 with the source URLs. The per-system and
// per-competency counts below are NOT hand-chosen: they are the largest-
// remainder (Hamilton) apportionment of 120 seats over each table's range
// midpoints, and test/unit/questions.test.mjs recomputes that apportionment
// from the JSON and checks this file against it. Every resulting cell lands
// inside its published range:
//
//   System                                                    n       %  range
//   Human Development                                         2   1.67%  1-3
//   Blood & Lymphoreticular/Immune Systems                   13  10.83%  9-13
//   Behavioral Health & Nervous Systems/Special Senses       14  11.67%  10-14
//   Musculoskeletal, Skin & Subcutaneous Tissue              12  10.00%  8-12
//   Cardiovascular System                                    11   9.17%  7-11
//   Respiratory & Renal/Urinary Systems                      15  12.50%  11-15
//   Gastrointestinal System                                   9   7.50%  6-10
//   Reproductive & Endocrine Systems                         17  14.17%  12-16
//   Multisystem Processes & Disorders                        12  10.00%  8-12
//   Biostatistics & Epidemiology/Population Health            6   5.00%  4-6
//   Social Sciences: Communication and Interpersonal Skills   9   7.50%  6-9
//
//   Competency                                                  n       %  range
//   Medical Knowledge: Applying Foundational Science Concepts  78  65.00%  60-70
//   Patient Care: Diagnosis                                    27  22.50%  20-25
//   Communication and Interpersonal Skills                      9   7.50%  6-9
//   Practice-based Learning & Improvement                       6   5.00%  4-6
//
// The specifications' third table (Discipline) is recorded in that JSON but
// deliberately not gated: the USMLE states items are written to be
// integrative and many are classified to more than one discipline, so those
// ranges sum to well over 100% and are not a partition to balance against.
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
// (single best answer, one clinical vignette, options in alphabetical or
// logical order) because that format is described publicly, not because any
// real item was copied.
//
// Shape: { id, system, competency, stem, options: [{label, text}], answer,
//          media? }.
// `system` and `competency` are keys of reference/step1-specifications.json.

window.STEP1_QUESTIONS = [
  {
    id: "q01",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    stem: "A 74-year-old man comes to the office because of two episodes of light-headedness while climbing stairs during the past month. He has had decreasing exercise tolerance for 1 year. He takes no medications. Blood pressure is 118/78 mm Hg and pulse is 72/min. Cardiac examination shows a grade 3/6 crescendo-decrescendo systolic murmur heard best at the right second intercostal space and radiating to both carotid arteries. The carotid upstroke is slow and low in amplitude. The second heart sound is single. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Aortic stenosis" },
      { label: "B", text: "Hypertrophic cardiomyopathy" },
      { label: "C", text: "Mitral regurgitation" },
      { label: "D", text: "Pulmonic stenosis" },
      { label: "E", text: "Ventricular septal defect" }
    ],
    answer: "A"
  },
  {
    id: "q02",
    system: "respiratory-renal",
    competency: "medical-knowledge",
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
    stem: "A 54-year-old woman is brought to the emergency department because of abdominal pain. She speaks only Haitian Creole. Her 12-year-old son, who is bilingual, is at the bedside and offers to translate for the physician. A hospital-contracted telephone interpreter service is available at all hours. Which of the following is the most appropriate way for the physician to communicate with this patient?",
    options: [
      { label: "A", text: "Ask the son to interpret, since he is present and knows the patient's history" },
      { label: "B", text: "Ask whether any staff member on the unit happens to speak Haitian Creole" },
      { label: "C", text: "Proceed in English and rely on gestures and written words" },
      { label: "D", text: "Use the hospital's professional interpreter service" },
      { label: "E", text: "Wait until an adult family member who speaks English arrives" }
    ],
    answer: "D"
  },
  {
    id: "q04",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 52-year-old woman with newly diagnosed type 2 diabetes mellitus begins treatment with metformin. Three months later, her hemoglobin A1c concentration has decreased from 8.4% to 7.1%. Her weight is unchanged and she has had no episodes of hypoglycemia. Which of the following best describes the principal mechanism by which this drug lowers her plasma glucose concentration?",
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
    stem: "A 34-year-old woman comes to the office because of fatigue for 4 months. She has had heavy menstrual bleeding since menarche. She takes no medications. Physical examination shows pallor of the conjunctivae and brittle nails. Laboratory studies show a hemoglobin concentration of 9.2 g/dL, mean corpuscular volume of 71 μm³, and red cell distribution width of 18% (N=11.5–14.5). Serum ferritin concentration is 6 ng/mL and total iron-binding capacity is increased. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Anemia of chronic disease" },
      { label: "B", text: "Iron deficiency anemia" },
      { label: "C", text: "Lead poisoning" },
      { label: "D", text: "Sideroblastic anemia" },
      { label: "E", text: "β-Thalassemia trait" }
    ],
    answer: "B"
  },
  {
    id: "q06",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    stem: "A 71-year-old man has had a resting tremor of the right hand, slowness of movement, and a shuffling gait for the past 3 years. Neurologic examination shows cogwheel rigidity and reduced facial expression. He dies 6 years later. Autopsy shows depigmentation of the substantia nigra pars compacta. Microscopic examination of surviving neurons shows round, eosinophilic intracytoplasmic inclusions. These inclusions are composed primarily of which of the following proteins?",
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
    stem: "A 24-year-old woman who is beginning nursing school undergoes screening for hepatitis B virus infection. She feels well and has no history of liver disease or injection drug use. Serologic studies show:\n\nHepatitis B surface antigen (HBsAg): negative\nAntibody to hepatitis B surface antigen (anti-HBs): positive\nAntibody to hepatitis B core antigen (anti-HBc), total: negative\n\nWhich of the following best explains these findings?",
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
    stem: "A 56-year-old man comes to the emergency department because of severe pain and swelling of his right first metatarsophalangeal joint that awakened him from sleep 8 hours ago. He has hypertension treated with hydrochlorothiazide. Temperature is 37.4°C (99.3°F). Examination shows a warm, erythematous, exquisitely tender joint. Arthrocentesis yields cloudy fluid with a leukocyte count of 32,000/mm³. Polarized light microscopy of the fluid shows needle-shaped crystals that are negatively birefringent. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Calcium pyrophosphate deposition disease" },
      { label: "B", text: "Gout" },
      { label: "C", text: "Reactive arthritis" },
      { label: "D", text: "Rheumatoid arthritis" },
      { label: "E", text: "Septic arthritis" }
    ],
    answer: "B"
  },
  {
    id: "q09",
    system: "multisystem",
    competency: "medical-knowledge",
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
    stem: "A 68-year-old man with decompensated heart failure is treated with intravenous furosemide. Over the next 6 hours his urine output increases markedly. Urinalysis shows increased excretion of sodium, potassium, calcium, and magnesium. This drug produces its diuretic effect by inhibiting which of the following?",
    options: [
      { label: "A", text: "Angiotensin II–mediated constriction of the efferent arteriole" },
      { label: "B", text: "Carbonic anhydrase in the proximal convoluted tubule" },
      { label: "C", text: "Epithelial sodium channels in the collecting duct" },
      { label: "D", text: "Na⁺–Cl⁻ cotransport in the distal convoluted tubule" },
      { label: "E", text: "Na⁺–K⁺–2Cl⁻ cotransport in the thick ascending limb" }
    ],
    answer: "E"
  },
  {
    id: "q11",
    system: "biostat-epi",
    competency: "practice-based-learning",
    stem: "Investigators evaluate a new serum assay for a parasitic infection against stool microscopy as the reference standard. Of 200 participants with the infection confirmed by microscopy, 180 have a positive assay result. Of 800 participants without the infection, 40 have a positive assay result. Which of the following is the sensitivity of the new assay?",
    options: [
      { label: "A", text: "5%" },
      { label: "B", text: "82%" },
      { label: "C", text: "90%" },
      { label: "D", text: "95%" },
      { label: "E", text: "97%" }
    ],
    answer: "C"
  },
  {
    id: "q12",
    system: "cardiovascular",
    competency: "medical-knowledge",
    stem: "A 62-year-old man with stable angina pectoris takes sublingual nitroglycerin at the onset of substernal chest pressure during exertion. His pain resolves within 3 minutes. Which of the following best explains the relief of his symptoms?",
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
    stem: "A 42-year-old woman comes to the office 8 weeks after the death of her husband. Since his death she has had depressed mood and loss of interest in nearly all activities on most days, difficulty falling asleep, poor concentration, and a 6-kg (13-lb) unintentional weight loss. She feels worthless and says she sometimes thinks her children would be better off without her. She has no history of psychiatric illness and drinks no alcohol. Physical examination and laboratory studies, including thyroid function tests, show no abnormalities. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Adjustment disorder with depressed mood" },
      { label: "B", text: "Major depressive disorder" },
      { label: "C", text: "Normal grief" },
      { label: "D", text: "Persistent depressive disorder" },
      { label: "E", text: "Post-traumatic stress disorder" }
    ],
    answer: "B"
  },
  {
    id: "q14",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    stem: "A 32-year-old woman comes to the office because of a 4-month history of palpitations, heat intolerance, and a 7-kg (15-lb) weight loss despite an increased appetite. Pulse is 108/min. Examination shows a fine tremor of the outstretched hands, warm moist skin, lid lag, and proptosis. The thyroid gland is diffusely enlarged and a bruit is audible over it. Serum thyroid-stimulating hormone concentration is undetectable and free thyroxine concentration is increased. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Graves disease" },
      { label: "B", text: "Painless (silent) thyroiditis" },
      { label: "C", text: "Subacute granulomatous thyroiditis" },
      { label: "D", text: "Toxic adenoma" },
      { label: "E", text: "Toxic multinodular goiter" }
    ],
    answer: "A"
  },
  {
    id: "q15",
    system: "msk-skin",
    competency: "medical-knowledge",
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
    stem: "A 3-year-old boy has had four episodes of cutaneous abscesses caused by Staphylococcus aureus and one episode of Serratia marcescens pneumonia during the past 2 years. Serum immunoglobulin concentrations and lymphocyte subsets are within reference ranges. A dihydrorhodamine flow cytometry assay shows absent fluorescence after stimulation of his neutrophils. A deficiency of which of the following is the most likely cause of his recurrent infections?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "CD18 integrin β₂ subunit" },
      { label: "C", text: "Complement components C5 through C9" },
      { label: "D", text: "Myeloperoxidase" },
      { label: "E", text: "NADPH oxidase" }
    ],
    answer: "E"
  },
  {
    id: "q17",
    system: "human-development",
    competency: "medical-knowledge",
    stem: "A 9-month-old boy is brought to the office for a well-child examination. He was born at term and has had no medical problems. His parents report that he babbles and enjoys peekaboo. Growth and physical examination show no abnormalities. Which of the following developmental milestones is this child most likely to have achieved?",
    options: [
      { label: "A", text: "Building a tower of six cubes" },
      { label: "B", text: "Copying a circle" },
      { label: "C", text: "Pulling to a standing position" },
      { label: "D", text: "Speaking in two-word phrases" },
      { label: "E", text: "Walking up stairs one foot per step" }
    ],
    answer: "C"
  },
  {
    id: "q18",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    stem: "A 5-year-old boy is brought to the office because of periorbital swelling for 1 week. He had an upper respiratory tract infection 3 weeks ago. Blood pressure is 96/60 mm Hg. Examination shows periorbital edema and pitting edema of both ankles. Urinalysis shows 4+ protein and no erythrocytes or casts. Serum albumin concentration is 1.9 g/dL and serum creatinine concentration is 0.4 mg/dL. Renal biopsy shows normal glomeruli on light microscopy and no immune deposits on immunofluorescence; electron microscopy shows diffuse effacement of podocyte foot processes. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Focal segmental glomerulosclerosis" },
      { label: "B", text: "IgA nephropathy" },
      { label: "C", text: "Membranous nephropathy" },
      { label: "D", text: "Minimal change disease" },
      { label: "E", text: "Post-infectious glomerulonephritis" }
    ],
    answer: "D"
  },
  {
    id: "q19",
    system: "multisystem",
    competency: "patient-care-diagnosis",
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
    stem: "A 68-year-old man with newly diagnosed stage II colon cancer declines the hemicolectomy his surgeon has recommended. In conversation he accurately restates his diagnosis, the purpose of the operation, its major risks, and the likely consequences of forgoing it, and he gives a consistent reason for his decision. He has no history of psychiatric illness and his cognitive examination shows no abnormalities. His adult children ask the physician to persuade him. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Ask the children to sign consent on the patient's behalf" },
      { label: "B", text: "Explore the patient's reasons for declining and discuss the options available to him" },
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
    stem: "A 28-year-old woman comes to the office because of intermittent diarrhea, bloating, and a 5-kg (11-lb) weight loss during the past year. She also has an intensely pruritic vesicular rash over both elbows. Laboratory studies show a hemoglobin concentration of 10.4 g/dL and a mean corpuscular volume of 74 μm³; serum ferritin concentration is low. Endoscopic biopsy of the duodenum shows blunting of villi, crypt hyperplasia, and increased intraepithelial lymphocytes. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Celiac disease" },
      { label: "B", text: "Crohn disease" },
      { label: "C", text: "Irritable bowel syndrome" },
      { label: "D", text: "Tropical sprue" },
      { label: "E", text: "Whipple disease" }
    ],
    answer: "A"
  },
  {
    id: "q22",
    system: "cardiovascular",
    competency: "medical-knowledge",
    stem: "Investigators studying the pathogenesis of atherosclerosis examine aortic specimens from donors of increasing age. The earliest lesions consist of intimal accumulations of lipid-laden macrophages beneath an intact endothelium. Which of the following events most likely precedes the formation of these lesions?",
    options: [
      { label: "A", text: "Calcification of the internal elastic lamina" },
      { label: "B", text: "Endothelial dysfunction with increased permeability to low-density lipoprotein" },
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
    stem: "A 68-year-old man is brought to the emergency department 2 hours after the sudden onset of weakness. Neurologic examination shows weakness and decreased sensation of the right lower extremity that is more severe than that of the right upper extremity; the face is spared. He is also incontinent of urine and shows marked abulia. CT angiography shows an occlusion. Occlusion of which of the following arteries best accounts for these findings?",
    options: [
      { label: "A", text: "Anterior cerebral" },
      { label: "B", text: "Basilar" },
      { label: "C", text: "Middle cerebral" },
      { label: "D", text: "Posterior cerebral" },
      { label: "E", text: "Posterior inferior cerebellar" }
    ],
    answer: "A"
  },
  {
    id: "q24",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 38-year-old woman has had central obesity, purple abdominal striae, proximal muscle weakness, and new-onset hypertension for 1 year. Twenty-four-hour urinary free cortisol excretion is increased. Serum adrenocorticotropic hormone (ACTH) concentration is increased. After administration of low-dose dexamethasone, serum cortisol concentration is not suppressed; after high-dose dexamethasone, serum cortisol concentration decreases by 75%. Which of the following is the most likely source of this patient's hormone excess?",
    options: [
      { label: "A", text: "Adrenal cortical adenoma" },
      { label: "B", text: "Adrenal cortical carcinoma" },
      { label: "C", text: "Corticotroph adenoma of the anterior pituitary" },
      { label: "D", text: "Exogenous glucocorticoid administration" },
      { label: "E", text: "Small cell carcinoma of the lung" }
    ],
    answer: "C"
  },
  {
    id: "q25",
    system: "blood-immune",
    competency: "medical-knowledge",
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
    stem: "A 66-year-old postmenopausal woman with a bone mineral density T-score of −2.8 at the lumbar spine begins treatment with alendronate. Which of the following best describes the mechanism of action of this drug?",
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
    stem: "A male newborn delivered at 29 weeks' gestation develops tachypnea, nasal flaring, and expiratory grunting 1 hour after birth. Chest x-ray shows low lung volumes and a diffuse reticulogranular (ground-glass) pattern with air bronchograms. Deficiency of a substance produced by which of the following cells best explains these findings?",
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
    stem: "In a case-control study of pesticide exposure and non-Hodgkin lymphoma, exposure is ascertained by interviewing participants about their occupational history over the preceding 20 years. Participants with lymphoma, having previously considered possible causes of their illness, report remote exposures in greater detail than control participants do. Which of the following best describes the resulting threat to the study's validity?",
    options: [
      { label: "A", text: "Confounding" },
      { label: "B", text: "Lead-time bias" },
      { label: "C", text: "Loss to follow-up" },
      { label: "D", text: "Recall bias" },
      { label: "E", text: "Selection bias" }
    ],
    answer: "D"
  },
  {
    id: "q29",
    system: "multisystem",
    competency: "medical-knowledge",
    stem: "A 64-year-old man with multiple myeloma has progressive heart failure with preserved ejection fraction, macroglossia, and periorbital purpura. Endomyocardial biopsy shows amorphous extracellular eosinophilic material that stains with Congo red and shows apple-green birefringence under polarized light. Which of the following best describes the physical structure shared by the deposited proteins in this class of disease?",
    options: [
      { label: "A", text: "Cross-linked triple helix of procollagen" },
      { label: "B", text: "Glycosaminoglycan-rich ground substance" },
      { label: "C", text: "Intracellular aggregates of intermediate filaments" },
      { label: "D", text: "Lipid-laden macrophages within the interstitium" },
      { label: "E", text: "Misfolded protein in a β-pleated sheet conformation" }
    ],
    answer: "E"
  },
  {
    id: "q30",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    stem: "A 47-year-old man comes to the office because of decreased hearing in his left ear for 5 days. He has no vertigo, tinnitus, or otalgia. On the Weber test, a 512-Hz tuning fork placed on the vertex is heard more loudly in the left ear. On the Rinne test, bone conduction exceeds air conduction in the left ear; air conduction exceeds bone conduction in the right ear. Which of the following is the most likely cause of his hearing loss?",
    options: [
      { label: "A", text: "Cerumen impaction of the left external auditory canal" },
      { label: "B", text: "Gentamicin-induced injury to cochlear hair cells" },
      { label: "C", text: "Noise-induced injury to the organ of Corti" },
      { label: "D", text: "Presbycusis" },
      { label: "E", text: "Vestibular schwannoma of the left cerebellopontine angle" }
    ],
    answer: "A"
  },
  {
    id: "q31",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    stem: "A 3-month-old boy is brought to the office because of episodes during which he becomes deeply blue, breathes rapidly, and then becomes limp. His mother has noticed that the episodes end sooner when she holds his knees to his chest. Examination shows central cyanosis and a harsh grade 3/6 systolic ejection murmur at the left upper sternal border. Chest x-ray shows a normal-sized heart with an upturned apex and a concave main pulmonary artery segment. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Atrial septal defect" },
      { label: "B", text: "Coarctation of the aorta" },
      { label: "C", text: "Patent ductus arteriosus" },
      { label: "D", text: "Tetralogy of Fallot" },
      { label: "E", text: "Total anomalous pulmonary venous return" }
    ],
    answer: "D"
  },
  {
    id: "q32",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 24-year-old woman has had irregular menses occurring every 45 to 90 days since menarche, along with progressive coarse hair growth over her upper lip and chin. Her BMI is 32 kg/m². Serum total testosterone concentration is mildly increased, serum dehydroepiandrosterone sulfate concentration is within the reference range, and the serum luteinizing hormone to follicle-stimulating hormone ratio is increased. Fasting serum insulin concentration is increased. Which of the following best explains this patient's hirsutism?",
    options: [
      { label: "A", text: "Autonomous cortisol secretion by an adrenal adenoma" },
      { label: "B", text: "Deficiency of 21-hydroxylase with accumulation of adrenal androgen precursors" },
      { label: "C", text: "Increased ovarian thecal androgen production driven by luteinizing hormone and insulin" },
      { label: "D", text: "Increased peripheral aromatization of androgens to estrogens in adipose tissue" },
      { label: "E", text: "Prolactin-secreting pituitary adenoma suppressing gonadotropin release" }
    ],
    answer: "C"
  },
  {
    id: "q33",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    stem: "A 22-year-old man has had bloating, flatulence, and watery diarrhea within 2 hours of drinking milk for the past year. He has no weight loss, blood in the stool, or nocturnal symptoms. Stool studies show an increased osmotic gap and a stool pH of 5.0. Which of the following best explains his diarrhea?",
    options: [
      { label: "A", text: "Enterotoxin-mediated activation of intestinal adenylate cyclase" },
      { label: "B", text: "Immune-mediated destruction of small intestinal villi" },
      { label: "C", text: "Increased intestinal motility with decreased transit time" },
      { label: "D", text: "Loss of the intestinal brush-border enzyme that hydrolyzes a dietary disaccharide" },
      { label: "E", text: "Mucosal inflammation with exudation of protein and blood into the lumen" }
    ],
    answer: "D"
  },
  {
    id: "q34",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 61-year-old woman being treated with high-dose intravenous penicillin G for infective endocarditis develops fatigue and jaundice on the eighth day of therapy. Hemoglobin concentration has decreased from 12.6 to 8.4 g/dL, reticulocyte count is increased, and serum haptoglobin concentration is decreased. The direct antiglobulin (Coombs) test is positive for IgG and negative for complement C3. Which of the following mechanisms best explains her anemia?",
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
    stem: "A 31-year-old man has had well-demarcated erythematous plaques with adherent silvery scale over both elbows and knees for 6 months. Removal of the scale produces pinpoint bleeding. Biopsy of a plaque shows marked epidermal hyperplasia with elongation of the rete ridges, parakeratosis, loss of the granular layer, and neutrophils within the stratum corneum. Which of the following best explains the epidermal changes in this patient?",
    options: [
      { label: "A", text: "Accumulation of edema fluid between epidermal keratinocytes" },
      { label: "B", text: "Autoantibodies directed against desmoglein 3" },
      { label: "C", text: "Increased keratinocyte proliferation with markedly shortened epidermal transit time" },
      { label: "D", text: "Neoplastic proliferation of epidermal melanocytes" },
      { label: "E", text: "Subepidermal blister formation from antibodies against hemidesmosomes" }
    ],
    answer: "C"
  },
  {
    id: "q37",
    system: "social-sciences",
    competency: "communication",
    stem: "A 59-year-old woman returns to the office to discuss the results of a CT scan performed to evaluate weight loss and abdominal pain. The scan shows a pancreatic mass with multiple hepatic lesions. She is alone and appears anxious. The physician has arranged a private room and 30 uninterrupted minutes. Which of the following is the most appropriate way for the physician to begin the conversation?",
    options: [
      { label: "A", text: "Ask the patient what she understands about why the scan was performed and what she has been thinking it might show" },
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
    stem: "A 29-year-old woman has had drooping of both eyelids and double vision for 3 months. The symptoms are minimal on awakening and worst in the evening. Examination shows bilateral ptosis that worsens with sustained upgaze and fatigable weakness of the proximal limb muscles; deep tendon reflexes and sensation are normal. Repetitive nerve stimulation at low frequency shows a decremental response. Antibodies against which of the following are most likely present?",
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
    stem: "A 27-year-old primigravid woman at 33 weeks' gestation has a blood pressure of 158/104 mm Hg on two occasions 6 hours apart and 2+ proteinuria. Investigators studying this disorder find increased maternal serum concentrations of soluble fms-like tyrosine kinase-1 (sFlt-1), which binds vascular endothelial growth factor and placental growth factor. Which of the following placental abnormalities is most likely the initiating event in this condition?",
    options: [
      { label: "A", text: "Failure of trophoblastic remodeling of the maternal spiral arteries" },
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
    stem: "An 11-year-old boy is brought to the office for a health maintenance examination. He has no complaints. He is at the 55th percentile for height and the 60th percentile for weight, and his growth velocity is unchanged from previous visits. Physical examination shows no pubertal changes. His mother asks what the first sign of puberty will be. Which of the following normally occurs earliest in male puberty?",
    options: [
      { label: "A", text: "Appearance of axillary hair" },
      { label: "B", text: "Deepening of the voice" },
      { label: "C", text: "Enlargement of the testes" },
      { label: "D", text: "Peak height velocity" },
      { label: "E", text: "Spermarche" }
    ],
    answer: "C"
  },
  {
    id: "q42",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 6-year-old boy has had recurrent bleeding into his knees and ankles since he began walking. His maternal uncle had a similar disorder. Laboratory studies show a normal platelet count, a normal prothrombin time, and a prolonged activated partial thromboplastin time that corrects on mixing with normal plasma. Bleeding time is within the reference range. A deficiency of which of the following coagulation factors is most likely?",
    options: [
      { label: "A", text: "Factor V" },
      { label: "B", text: "Factor VII" },
      { label: "C", text: "Factor VIII" },
      { label: "D", text: "Factor XIII" },
      { label: "E", text: "Fibrinogen" }
    ],
    answer: "C"
  },
  {
    id: "q43",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 22-year-old man of Mediterranean ancestry develops fatigue and dark urine 3 days after starting primaquine for malaria prophylaxis. Hemoglobin concentration has decreased from 14.1 to 9.8 g/dL. A peripheral blood smear stained with crystal violet shows dark intraerythrocytic inclusions, and some erythrocytes appear to have had a portion removed. Deficiency of an enzyme with which of the following functions best explains these findings?",
    options: [
      { label: "A", text: "Conversion of methemoglobin to hemoglobin using NADH" },
      { label: "B", text: "Generation of ATP from glycolysis in the erythrocyte" },
      { label: "C", text: "Generation of NADPH for the regeneration of reduced glutathione" },
      { label: "D", text: "Incorporation of iron into protoporphyrin IX" },
      { label: "E", text: "Synthesis of the α-globin chain of hemoglobin" }
    ],
    answer: "C"
  },
  {
    id: "q44",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 68-year-old woman has had progressive fatigue and paresthesias of both feet for 6 months. Laboratory studies show a hemoglobin concentration of 9.4 g/dL and a mean corpuscular volume of 114 μm³. A peripheral blood smear shows hypersegmented neutrophils. Serum methylmalonic acid and total homocysteine concentrations are both increased. Which of the following best explains this combination of findings?",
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
    stem: "A 19-year-old woman has had intermittent jaundice and fatigue since childhood. Her spleen is palpable 4 cm below the left costal margin. Laboratory studies show a hemoglobin concentration of 10.6 g/dL, an increased reticulocyte count, an increased mean corpuscular hemoglobin concentration, and a negative direct antiglobulin test. A peripheral blood smear shows small, round erythrocytes that lack central pallor. These cells are most likely to be removed from the circulation by which of the following mechanisms?",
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
    stem: "A 10-month-old boy has had three episodes of pneumococcal otitis media and one episode of Haemophilus influenzae pneumonia since the age of 6 months. He has two healthy sisters. Serum concentrations of IgG, IgA and IgM are all markedly decreased. Flow cytometry shows absent CD19⁺ cells with normal numbers of CD3⁺ cells. Failure of which of the following processes best explains his infections?",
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
    stem: "A newborn has a cleft palate, a small mandible, and a heart murmur. Echocardiography shows an interrupted aortic arch. On the second day of life the infant has generalized tonic-clonic seizures; serum calcium concentration is 5.8 mg/dL. Chest x-ray shows an absent thymic shadow. A defect in the development of which of the following embryologic structures best explains these findings?",
    options: [
      { label: "A", text: "Dorsal pancreatic bud" },
      { label: "B", text: "First branchial cleft" },
      { label: "C", text: "Neural crest–derived truncal septum only" },
      { label: "D", text: "Second pharyngeal pouch" },
      { label: "E", text: "Third and fourth pharyngeal pouches" }
    ],
    answer: "E"
  },
  {
    id: "q48",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 24-year-old man has had painless cervical lymphadenopathy, drenching night sweats and a 6-kg (13-lb) weight loss for 3 months. Excisional lymph node biopsy shows scattered large binucleate cells with prominent eosinophilic nucleoli in a background of lymphocytes, eosinophils and plasma cells, with bands of fibrosis. Immunohistochemical staining of the large cells is positive for CD15 and CD30 and negative for CD20 and CD45. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Burkitt lymphoma" },
      { label: "B", text: "Classic Hodgkin lymphoma" },
      { label: "C", text: "Diffuse large B-cell lymphoma" },
      { label: "D", text: "Follicular lymphoma" },
      { label: "E", text: "Nodal marginal zone lymphoma" }
    ],
    answer: "B"
  },
  {
    id: "q49",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    stem: "A 69-year-old man is found to have an abnormal complete blood count during a routine examination. He feels well. Physical examination shows nontender cervical and axillary lymphadenopathy. Leukocyte count is 78,000/mm³ with 88% mature-appearing small lymphocytes; hemoglobin concentration and platelet count are within reference ranges. A peripheral blood smear shows numerous ruptured lymphocytes. Flow cytometry shows a monoclonal population of CD5⁺ CD19⁺ CD23⁺ B lymphocytes. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute lymphoblastic leukemia" },
      { label: "B", text: "Chronic lymphocytic leukemia" },
      { label: "C", text: "Chronic myeloid leukemia" },
      { label: "D", text: "Hairy cell leukemia" },
      { label: "E", text: "Infectious mononucleosis" }
    ],
    answer: "B"
  },
  {
    id: "q50",
    system: "blood-immune",
    competency: "patient-care-diagnosis",
    stem: "A 33-year-old woman is brought to the emergency department because of confusion and fever for 1 day. Temperature is 38.6°C (101.5°F). Examination shows scattered petechiae and pallor. Laboratory studies show a hemoglobin concentration of 8.1 g/dL, a platelet count of 18,000/mm³, and a serum creatinine concentration of 2.4 mg/dL. A peripheral blood smear shows schistocytes. Prothrombin time, activated partial thromboplastin time and fibrinogen concentration are all within reference ranges. Which of the following is the most likely diagnosis?",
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
    stem: "A 29-year-old woman has had two episodes of transient visual loss in the right eye and one episode of numbness of the left leg over the past 2 years, each lasting several days. MRI of the brain shows multiple ovoid periventricular lesions on T2-weighted images. Cerebrospinal fluid analysis shows two oligoclonal IgG bands not present in serum. Which of the following best describes the underlying pathologic process?",
    options: [
      { label: "A", text: "Axonal degeneration of peripheral sensory nerves" },
      { label: "B", text: "Immune-mediated destruction of central nervous system myelin" },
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
    stem: "An 81-year-old woman with an 8-year history of progressive memory loss dies of pneumonia. Autopsy of the brain shows diffuse cortical atrophy with widened sulci and enlarged lateral ventricles. Microscopic examination shows extracellular plaques with an amyloid core and intraneuronal neurofibrillary tangles. The tangles in this disorder are composed primarily of which of the following?",
    options: [
      { label: "A", text: "Aggregated α-synuclein" },
      { label: "B", text: "Hyperphosphorylated tau protein" },
      { label: "C", text: "Neurofilament light chain" },
      { label: "D", text: "Polyglutamine-expanded huntingtin" },
      { label: "E", text: "Ubiquitinated TDP-43" }
    ],
    answer: "B"
  },
  {
    id: "q53",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    stem: "A 46-year-old man with generalized anxiety disorder is treated with lorazepam. Which of the following best describes the mechanism by which this drug produces its anxiolytic effect?",
    options: [
      { label: "A", text: "Blockade of postsynaptic dopamine D2 receptors" },
      { label: "B", text: "Increased duration of chloride channel opening at the GABA-A receptor" },
      { label: "C", text: "Increased frequency of chloride channel opening at the GABA-A receptor" },
      { label: "D", text: "Inhibition of presynaptic serotonin reuptake" },
      { label: "E", text: "Inhibition of voltage-gated sodium channels" }
    ],
    answer: "C"
  },
  {
    id: "q54",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    stem: "A 72-year-old man is evaluated 3 days after a stroke. He speaks fluently at a normal rate, but his sentences contain invented words and convey little meaning. He cannot follow a one-step spoken command and cannot repeat a phrase. He appears unaware that his speech is abnormal. There is no weakness of the face or limbs. A lesion in which of the following locations best accounts for these findings?",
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
    stem: "A 27-year-old man with schizophrenia begins treatment with haloperidol. Ten days later he develops a shuffling gait, reduced arm swing, and a resting tremor of both hands. Blockade of dopamine receptors in which of the following pathways best accounts for these new findings?",
    options: [
      { label: "A", text: "Mesocortical" },
      { label: "B", text: "Mesolimbic" },
      { label: "C", text: "Nigrostriatal" },
      { label: "D", text: "Tuberoinfundibular" },
      { label: "E", text: "Ventral tegmental to amygdala" }
    ],
    answer: "C"
  },
  {
    id: "q56",
    system: "behavioral-nervous",
    competency: "medical-knowledge",
    stem: "A 58-year-old man with a 40-pack-year history of cigarette smoking has drooping of the right eyelid and a smaller right pupil that still constricts to light. The right side of his face does not sweat. Chest CT shows a mass at the right lung apex. Interruption of sympathetic fibers at which of the following sites best explains the ocular findings?",
    options: [
      { label: "A", text: "Ciliary ganglion" },
      { label: "B", text: "Edinger-Westphal nucleus" },
      { label: "C", text: "Oculomotor nerve in the cavernous sinus" },
      { label: "D", text: "Optic chiasm" },
      { label: "E", text: "Sympathetic chain at the superior cervical ganglion and its preganglionic input" }
    ],
    answer: "E"
  },
  {
    id: "q57",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    stem: "A 21-year-old man is brought to the office by his parents because of 9 months of increasing social withdrawal and declining academic performance. For the past 7 months he has believed that his professors are transmitting messages to him through the classroom lighting, and he hears two voices commenting on his actions. His speech is at times disorganized. He does not use alcohol or drugs; urine toxicology screening is negative. Physical examination and laboratory studies show no abnormalities. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Brief psychotic disorder" },
      { label: "B", text: "Delusional disorder" },
      { label: "C", text: "Schizoaffective disorder" },
      { label: "D", text: "Schizophrenia" },
      { label: "E", text: "Schizophreniform disorder" }
    ],
    answer: "D"
  },
  {
    id: "q58",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    stem: "A 44-year-old man comes to the emergency department because of progressive weakness of both legs for 4 days that has begun to involve his hands. He had a diarrheal illness 3 weeks ago. Examination shows symmetric weakness that is greater proximally than distally and absent deep tendon reflexes throughout. Sensation is largely preserved. Cerebrospinal fluid analysis shows a protein concentration of 92 mg/dL and 2 leukocytes/mm³. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute inflammatory demyelinating polyradiculoneuropathy" },
      { label: "B", text: "Amyotrophic lateral sclerosis" },
      { label: "C", text: "Botulism" },
      { label: "D", text: "Myasthenia gravis" },
      { label: "E", text: "Transverse myelitis" }
    ],
    answer: "A"
  },
  {
    id: "q59",
    system: "behavioral-nervous",
    competency: "patient-care-diagnosis",
    stem: "A 20-year-old college student is brought to the emergency department because of fever, headache and neck stiffness for 8 hours. Temperature is 39.2°C (102.6°F). Examination shows nuchal rigidity and photophobia. Lumbar puncture yields cloudy cerebrospinal fluid with a leukocyte count of 2,400/mm³ (92% neutrophils), a glucose concentration of 22 mg/dL (serum: 96 mg/dL), and a protein concentration of 180 mg/dL. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Bacterial meningitis" },
      { label: "B", text: "Cryptococcal meningitis" },
      { label: "C", text: "Subarachnoid hemorrhage" },
      { label: "D", text: "Tuberculous meningitis" },
      { label: "E", text: "Viral (aseptic) meningitis" }
    ],
    answer: "A"
  },
  {
    id: "q60",
    system: "msk-skin",
    competency: "medical-knowledge",
    stem: "A 63-year-old woman has had pain in both knees for 4 years that worsens with activity and is relieved by rest. Morning stiffness lasts about 10 minutes. Examination shows bony enlargement of the distal interphalangeal joints and crepitus of both knees; there is no warmth or synovial thickening. Which of the following best describes the primary abnormality in the affected joints?",
    options: [
      { label: "A", text: "Deposition of monosodium urate within the synovium" },
      { label: "B", text: "Pannus formation from proliferating inflamed synovium" },
      { label: "C", text: "Progressive degradation of articular cartilage with subchondral bone change" },
      { label: "D", text: "Suppurative infection of the joint space" },
      { label: "E", text: "Vasculitis of the synovial microvasculature" }
    ],
    answer: "C"
  },
  {
    id: "q61",
    system: "msk-skin",
    competency: "medical-knowledge",
    stem: "A 17-year-old boy undergoes appendectomy. Forty minutes after induction of anesthesia with succinylcholine and isoflurane, his temperature increases to 41.1°C (106.0°F), his masseter muscles become rigid, and end-tidal carbon dioxide rises sharply. An abnormality of which of the following best explains this reaction?",
    options: [
      { label: "A", text: "Acetylcholinesterase at the motor end plate" },
      { label: "B", text: "Dihydropyridine receptor voltage sensing in T tubules" },
      { label: "C", text: "Mitochondrial electron transport chain complex I" },
      { label: "D", text: "Nicotinic acetylcholine receptor desensitization at the end plate" },
      { label: "E", text: "Ryanodine receptor calcium release from the sarcoplasmic reticulum" }
    ],
    answer: "E"
  },
  {
    id: "q62",
    system: "msk-skin",
    competency: "medical-knowledge",
    stem: "A 14-month-old girl who is exclusively breast-fed and rarely goes outdoors is brought to the office because of bowing of both legs. Examination shows widening of the wrists and prominence of the costochondral junctions. Serum calcium concentration is at the lower limit of the reference range, serum phosphorus concentration is decreased, alkaline phosphatase activity is increased, and parathyroid hormone concentration is increased. Which of the following best explains the skeletal findings?",
    options: [
      { label: "A", text: "Defective mineralization of the osteoid matrix" },
      { label: "B", text: "Failure of osteoclastic bone resorption" },
      { label: "C", text: "Impaired synthesis of type I collagen" },
      { label: "D", text: "Increased osteoblastic bone formation at the periosteum" },
      { label: "E", text: "Replacement of marrow by fibrous tissue" }
    ],
    answer: "A"
  },
  {
    id: "q63",
    system: "msk-skin",
    competency: "medical-knowledge",
    stem: "A 34-year-old man undergoes repair of a laceration of the forearm. Two days later the wound edges are held together by a matrix rich in fibrin and fibronectin infiltrated by neutrophils and macrophages. Which of the following collagen types predominates in the granulation tissue that forms over the following week, before being replaced during scar maturation?",
    options: [
      { label: "A", text: "Type I" },
      { label: "B", text: "Type II" },
      { label: "C", text: "Type III" },
      { label: "D", text: "Type IV" },
      { label: "E", text: "Type VII" }
    ],
    answer: "C"
  },
  {
    id: "q64",
    system: "msk-skin",
    competency: "medical-knowledge",
    stem: "A 51-year-old man has a 9-mm pigmented lesion on his back with an irregular border and variable brown-to-black coloration. Excisional biopsy shows atypical melanocytes within the epidermis and extending into the papillary dermis. Which of the following features of this lesion is most strongly associated with the risk of metastasis?",
    options: [
      { label: "A", text: "Degree of pigment variation" },
      { label: "B", text: "Depth of invasion measured from the granular layer" },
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
    stem: "A 5-year-old boy has had multiple fractures after minor falls. Examination shows blue-gray sclerae and dentinogenesis imperfecta. His mother has had several fractures and early hearing loss. Serum calcium, phosphorus and alkaline phosphatase concentrations are within reference ranges. A defect in the synthesis of which of the following is the most likely cause?",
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
    stem: "A 42-year-old man who uses injection drugs comes to the emergency department because of pain and swelling of the right knee for 2 days. Temperature is 38.9°C (102.0°F). Examination shows a warm, erythematous knee that he will not allow to be moved. Arthrocentesis yields turbid fluid with a leukocyte count of 68,000/mm³ (94% neutrophils); polarized light microscopy shows no crystals, and Gram stain shows gram-positive cocci in clusters. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Calcium pyrophosphate deposition disease" },
      { label: "B", text: "Gout" },
      { label: "C", text: "Lyme arthritis" },
      { label: "D", text: "Reactive arthritis" },
      { label: "E", text: "Septic arthritis" }
    ],
    answer: "E"
  },
  {
    id: "q67",
    system: "msk-skin",
    competency: "patient-care-diagnosis",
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
    stem: "Investigators studying ventricular performance measure stroke volume across a range of end-diastolic volumes in an isolated heart preparation at constant afterload and contractility. Stroke volume increases progressively as end-diastolic volume increases. Which of the following best explains this relationship at the level of the sarcomere?",
    options: [
      { label: "A", text: "Decreased diastolic filling time at higher volumes" },
      { label: "B", text: "Increased calcium sensitivity and actin-myosin overlap as sarcomere length increases" },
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
    stem: "A 64-year-old man with heart failure with reduced ejection fraction is started on low-dose carvedilol in addition to his existing therapy. Over the following months his ejection fraction improves. Which of the following best explains the long-term benefit of β-adrenergic blockade in this setting?",
    options: [
      { label: "A", text: "Direct positive inotropic action on ventricular myocardium" },
      { label: "B", text: "Increased renal excretion of sodium and water" },
      { label: "C", text: "Reduced chronic catecholamine-mediated myocyte injury and remodeling" },
      { label: "D", text: "Reduced systemic vascular resistance through α1 blockade alone" },
      { label: "E", text: "Suppression of ventricular ectopy by sodium channel blockade" }
    ],
    answer: "C"
  },
  {
    id: "q70",
    system: "cardiovascular",
    competency: "medical-knowledge",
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
    stem: "A 55-year-old man donates a unit of blood and, on standing shortly afterward, has a transient decrease in blood pressure followed within seconds by an increase in heart rate and peripheral vascular resistance. Decreased firing from receptors in which of the following locations initiates this reflex response?",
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
    stem: "A 58-year-old man develops fever and a new murmur 2 weeks after a dental extraction. Blood cultures grow a catalase-negative, optochin-resistant, α-hemolytic streptococcus. Echocardiography shows vegetations on a previously abnormal mitral valve. Which of the following properties of this organism most directly accounts for its ability to establish infection on that valve?",
    options: [
      { label: "A", text: "Elaboration of a pore-forming exotoxin" },
      { label: "B", text: "Possession of a polysaccharide capsule resisting phagocytosis" },
      { label: "C", text: "Production of dextrans that mediate adherence to fibrin-platelet deposits" },
      { label: "D", text: "Production of IgA protease" },
      { label: "E", text: "Survival within macrophage phagolysosomes" }
    ],
    answer: "C"
  },
  {
    id: "q73",
    system: "cardiovascular",
    competency: "medical-knowledge",
    stem: "A 76-year-old woman with atrial fibrillation and heart failure is treated with digoxin. Which of the following best describes the sequence by which this drug increases myocardial contractility?",
    options: [
      { label: "A", text: "Activation of adenylate cyclase, raising intracellular cyclic AMP" },
      { label: "B", text: "Blockade of L-type calcium channels, prolonging the action potential" },
      { label: "C", text: "Direct opening of sarcoplasmic reticulum ryanodine receptors" },
      { label: "D", text: "Increased sarcolemmal calcium entry through T-type channels" },
      { label: "E", text: "Inhibition of Na⁺-K⁺-ATPase, reducing Na⁺/Ca²⁺ exchange and raising intracellular calcium" }
    ],
    answer: "E"
  },
  {
    id: "q74",
    system: "cardiovascular",
    competency: "patient-care-diagnosis",
    stem: "A 41-year-old woman who emigrated from a rural region 15 years ago comes to the office because of exertional dyspnea and palpitations for 6 months. She had a prolonged febrile illness with joint pains as a child. Cardiac examination shows an opening snap after the second heart sound followed by a low-pitched diastolic rumble at the apex, best heard in the left lateral decubitus position. Which of the following is the most likely diagnosis?",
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
    stem: "A 62-year-old man with pneumonia of the right lower lobe has an arterial oxygen tension of 54 mm Hg while breathing room air. After 10 minutes of breathing 100% oxygen by nonrebreather mask, arterial oxygen tension increases to 385 mm Hg. Which of the following best explains his hypoxemia?",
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
    stem: "Investigators measure the oxyhemoglobin dissociation curve in blood samples from exercising skeletal muscle. Compared with arterial blood, the curve from the exercising muscle bed is shifted to the right. Which of the following changes in the local environment best accounts for this shift?",
    options: [
      { label: "A", text: "Decreased 2,3-bisphosphoglycerate concentration" },
      { label: "B", text: "Decreased hydrogen ion concentration" },
      { label: "C", text: "Decreased temperature" },
      { label: "D", text: "Increased carbon dioxide tension" },
      { label: "E", text: "Increased carbon monoxide binding" }
    ],
    answer: "D"
  },
  {
    id: "q77",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    stem: "A 41-year-old man who has never smoked has had progressive exertional dyspnea for 2 years. Pulmonary function testing shows a decreased FEV₁/FVC ratio, increased total lung capacity, and decreased diffusing capacity. CT of the chest shows emphysematous change most marked at the lung bases. Serum aminotransferase activities are increased. Which of the following best explains the destruction of alveolar walls in this patient?",
    options: [
      { label: "A", text: "Autoantibodies against basement membrane collagen" },
      { label: "B", text: "Chronic granulomatous inflammation of the interstitium" },
      { label: "C", text: "Deficiency of a protease inhibitor, leaving neutrophil elastase unopposed" },
      { label: "D", text: "Impaired mucociliary clearance from a chloride channel defect" },
      { label: "E", text: "Repeated aspiration of gastric contents" }
    ],
    answer: "C"
  },
  {
    id: "q78",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    stem: "A 54-year-old woman with cirrhosis has ascites and peripheral edema. Serum sodium concentration is 128 mEq/L, urine sodium concentration is 8 mEq/L, and plasma renin activity is markedly increased. Which of the following best explains the avid renal sodium retention in this patient?",
    options: [
      { label: "A", text: "Decreased effective arterial blood volume sensed by the juxtaglomerular apparatus" },
      { label: "B", text: "Direct hepatic stimulation of the collecting duct" },
      { label: "C", text: "Increased atrial natriuretic peptide secretion" },
      { label: "D", text: "Primary excess of adrenal aldosterone secretion" },
      { label: "E", text: "Reduced glomerular filtration from intrinsic tubular injury" }
    ],
    answer: "A"
  },
  {
    id: "q79",
    system: "respiratory-renal",
    competency: "medical-knowledge",
    stem: "A 67-year-old man with small cell carcinoma of the lung has a serum sodium concentration of 118 mEq/L. He is clinically euvolemic. Serum osmolality is 248 mOsm/kg H₂O, urine osmolality is 540 mOsm/kg H₂O, and urine sodium concentration is 62 mEq/L. Thyroid and adrenal function are normal. Which of the following best explains these findings?",
    options: [
      { label: "A", text: "Excessive free water intake exceeding renal excretory capacity" },
      { label: "B", text: "Inappropriate secretion of antidiuretic hormone acting on collecting duct V2 receptors" },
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
    stem: "A physiologist studies the mechanism by which the kidney concentrates urine. Selective inhibition of active solute transport in the thick ascending limb abolishes the corticopapillary osmotic gradient. Which of the following best describes the role of the thick ascending limb in generating that gradient?",
    options: [
      { label: "A", text: "It is freely permeable to water, allowing osmotic equilibration with the interstitium" },
      { label: "B", text: "It reabsorbs solute without water, making the interstitium hypertonic and the tubular fluid dilute" },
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
    stem: "A 24-year-old woman with type 1 diabetes mellitus has a serum glucose concentration of 320 mg/dL and 3+ glucose on urinalysis. Her glomerular filtration rate is within the reference range. Which of the following best explains the appearance of glucose in her urine?",
    options: [
      { label: "A", text: "Decreased tubular reabsorption from osmotic injury to the proximal tubule" },
      { label: "B", text: "Filtered load exceeding the transport maximum of the proximal tubular carriers" },
      { label: "C", text: "Glomerular basement membrane damage permitting glucose filtration" },
      { label: "D", text: "Increased tubular secretion of glucose in the distal nephron" },
      { label: "E", text: "Reduced insulin-dependent glucose uptake by tubular epithelium" }
    ],
    answer: "B"
  },
  {
    id: "q82",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    stem: "A 58-year-old woman comes to the emergency department because of sudden pleuritic chest pain and dyspnea 6 days after a total knee arthroplasty. Pulse is 116/min, respirations are 26/min, and oxygen saturation is 89% on room air. The right calf is swollen and tender. Lungs are clear to auscultation. Chest x-ray shows no abnormalities and the electrocardiogram shows sinus tachycardia. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute myocardial infarction" },
      { label: "B", text: "Community-acquired pneumonia" },
      { label: "C", text: "Costochondritis" },
      { label: "D", text: "Pericarditis" },
      { label: "E", text: "Pulmonary embolism" }
    ],
    answer: "E"
  },
  {
    id: "q83",
    system: "respiratory-renal",
    competency: "patient-care-diagnosis",
    stem: "A 27-year-old woman comes to the office because of 2 days of fever, flank pain and nausea. She had urinary frequency and dysuria for 3 days before that. Temperature is 38.8°C (101.8°F). Examination shows right costovertebral angle tenderness. Urinalysis shows numerous leukocytes, leukocyte casts, and gram-negative rods. Which of the following is the most likely diagnosis?",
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
    stem: "A 23-year-old man comes to the emergency department because of hemoptysis for 2 days. He has also noted dark urine. Blood pressure is 152/94 mm Hg. Chest x-ray shows bilateral alveolar opacities. Urinalysis shows dysmorphic erythrocytes and erythrocyte casts; serum creatinine concentration is 3.1 mg/dL. Renal biopsy shows crescentic glomerulonephritis with linear deposition of IgG along the glomerular basement membrane on immunofluorescence. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Anti-glomerular basement membrane disease" },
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
    stem: "A 48-year-old man has had epigastric pain for 3 months that improves after eating. Endoscopy shows a 1-cm ulcer in the duodenal bulb. Biopsy of the gastric antrum shows curved gram-negative rods within the surface mucus. Which of the following properties of this organism most directly permits it to survive in the gastric lumen?",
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
    stem: "A 57-year-old man with alcohol-associated cirrhosis has hematemesis. Endoscopy shows bleeding varices at the gastroesophageal junction. These varices form as blood is diverted from the portal system into the systemic circulation. Which of the following pairs of vessels forms the anastomosis responsible?",
    options: [
      { label: "A", text: "Inferior mesenteric vein and inferior vena cava" },
      { label: "B", text: "Left gastric vein and esophageal veins draining to the azygos system" },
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
    stem: "A 19-year-old man is found to have a total serum bilirubin concentration of 3.1 mg/dL with a direct fraction of 0.3 mg/dL during an episode of influenza. He has had similar mild jaundice during previous illnesses and after fasting. Aminotransferase activities, alkaline phosphatase activity and hemoglobin concentration are within reference ranges. Reduced activity of which of the following best explains these findings?",
    options: [
      { label: "A", text: "Canalicular multidrug resistance protein 2 (MRP2)" },
      { label: "B", text: "Heme oxygenase in the reticuloendothelial system" },
      { label: "C", text: "Hepatic uridine diphosphate glucuronosyltransferase" },
      { label: "D", text: "Intestinal β-glucuronidase" },
      { label: "E", text: "Sinusoidal organic anion transporting polypeptide" }
    ],
    answer: "C"
  },
  {
    id: "q88",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    stem: "A physiologist infuses a lipid-rich solution into the duodenum of a healthy volunteer and measures a rise in a circulating peptide, followed by gallbladder contraction and increased pancreatic enzyme secretion. Release of which of the following hormones best explains this sequence?",
    options: [
      { label: "A", text: "Cholecystokinin" },
      { label: "B", text: "Gastrin" },
      { label: "C", text: "Motilin" },
      { label: "D", text: "Secretin" },
      { label: "E", text: "Somatostatin" }
    ],
    answer: "A"
  },
  {
    id: "q89",
    system: "gastrointestinal",
    competency: "medical-knowledge",
    stem: "A 63-year-old woman who underwent total gastrectomy 4 years ago now has a macrocytic anemia despite an adequate diet. Which of the following best explains her deficiency?",
    options: [
      { label: "A", text: "Loss of gastric acid needed to reduce dietary iron" },
      { label: "B", text: "Loss of intrinsic factor required for ileal absorption of cobalamin" },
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
    stem: "An 18-year-old man comes to the emergency department because of abdominal pain for 14 hours. The pain began around the umbilicus and has since settled in the right lower quadrant. He has vomited twice and has no appetite. Temperature is 38.1°C (100.6°F). Examination shows tenderness at a point two-thirds of the way from the umbilicus to the right anterior superior iliac spine, with guarding and rebound. Leukocyte count is 15,200/mm³. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Acute appendicitis" },
      { label: "B", text: "Acute diverticulitis" },
      { label: "C", text: "Meckel diverticulitis" },
      { label: "D", text: "Mesenteric adenitis" },
      { label: "E", text: "Ureteral colic" }
    ],
    answer: "A"
  },
  {
    id: "q91",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 45-year-old woman with Hashimoto thyroiditis has antibodies directed against an enzyme of the thyroid follicular cell. That enzyme normally catalyzes both the oxidation of iodide and its attachment to tyrosine residues on a large glycoprotein. Which of the following is that enzyme?",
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
    stem: "Investigators study glucose uptake in skeletal muscle before and after insulin administration. Insulin binding to its receptor initiates a signaling cascade that increases glucose entry within minutes, without new protein synthesis. Which of the following best explains this rapid increase?",
    options: [
      { label: "A", text: "Increased transcription of the gene encoding hexokinase" },
      { label: "B", text: "Opening of ligand-gated glucose channels in the sarcolemma" },
      { label: "C", text: "Phosphorylation of glucose trapping it within the cell" },
      { label: "D", text: "Translocation of GLUT4 transporters from intracellular vesicles to the plasma membrane" },
      { label: "E", text: "Upregulation of the sodium-glucose cotransporter SGLT2" }
    ],
    answer: "D"
  },
  {
    id: "q93",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 24-year-old woman with regular 28-day menstrual cycles has serum hormone concentrations measured on cycle day 13. Estradiol concentration is markedly increased, and both luteinizing hormone and follicle-stimulating hormone are rising sharply. Which of the following best explains the gonadotropin surge at this point in the cycle?",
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
    stem: "A 46,XY newborn has ambiguous external genitalia with a blind-ending perineal opening. Testes are palpable in the inguinal canals, and müllerian structures are absent. Serum testosterone concentration is within the reference range for age and the ratio of testosterone to dihydrotestosterone is increased. He is reevaluated at 14 years of age, when the phallus has enlarged and the voice has deepened. Deficiency of which of the following enzymes best explains these findings?",
    options: [
      { label: "A", text: "17α-Hydroxylase" },
      { label: "B", text: "21-Hydroxylase" },
      { label: "C", text: "5α-Reductase" },
      { label: "D", text: "Aromatase" },
      { label: "E", text: "Placental sulfatase" }
    ],
    answer: "C"
  },
  {
    id: "q95",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A physiologist infuses parathyroid hormone into a healthy volunteer and measures the renal response. Which of the following combinations of changes in tubular handling is most likely?",
    options: [
      { label: "A", text: "Decreased calcium reabsorption and decreased phosphate reabsorption" },
      { label: "B", text: "Decreased calcium reabsorption and increased phosphate reabsorption" },
      { label: "C", text: "Increased calcium reabsorption and decreased phosphate reabsorption" },
      { label: "D", text: "Increased calcium reabsorption and increased phosphate reabsorption" },
      { label: "E", text: "No change in calcium reabsorption and decreased phosphate reabsorption" }
    ],
    answer: "C"
  },
  {
    id: "q96",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 6-day-old newborn who appeared to be female at birth has vomiting, poor feeding and lethargy. Serum sodium concentration is 122 mEq/L and serum potassium concentration is 6.9 mEq/L. Examination shows clitoromegaly and fusion of the labioscrotal folds; karyotype is 46,XX. Serum 17-hydroxyprogesterone concentration is markedly increased. Deficiency of which of the following enzymes is most likely?",
    options: [
      { label: "A", text: "11β-Hydroxylase" },
      { label: "B", text: "17α-Hydroxylase" },
      { label: "C", text: "21-Hydroxylase" },
      { label: "D", text: "3β-Hydroxysteroid dehydrogenase" },
      { label: "E", text: "Aldosterone synthase" }
    ],
    answer: "C"
  },
  {
    id: "q97",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 28-year-old woman is breast-feeding her newborn. During suckling, milk is expressed from the nipple within seconds. Which of the following best describes the mechanism of this response?",
    options: [
      { label: "A", text: "Estrogen-mediated proliferation of ductal epithelium" },
      { label: "B", text: "Oxytocin released from the posterior pituitary contracting myoepithelial cells" },
      { label: "C", text: "Oxytocin synthesized in the anterior pituitary stimulating alveolar secretion" },
      { label: "D", text: "Prolactin released from the anterior pituitary contracting myoepithelial cells" },
      { label: "E", text: "Sympathetic stimulation of ductal smooth muscle" }
    ],
    answer: "B"
  },
  {
    id: "q98",
    system: "reproductive-endocrine",
    competency: "medical-knowledge",
    stem: "A 27-year-old woman has a positive home pregnancy test 12 days after a missed menstrual period. The test detects a glycoprotein hormone secreted by the syncytiotrophoblast. Which of the following best describes the principal function of that hormone in early pregnancy?",
    options: [
      { label: "A", text: "Inducing decidualization of the endometrial stroma" },
      { label: "B", text: "Maintaining the corpus luteum so that it continues to secrete progesterone" },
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
    stem: "A 44-year-old man has noticed that his wedding ring and shoes no longer fit and that his facial features have coarsened over several years. Examination shows an enlarged tongue and prominent supraorbital ridges. Serum growth hormone concentration is not suppressed after an oral glucose load. Most of the peripheral growth-promoting effects of growth hormone are mediated not by the hormone itself but by a peptide it induces in the liver. Which of the following is that peptide?",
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
    stem: "A 14-year-old boy is brought to the emergency department because of 3 weeks of increasing thirst, frequent urination and a 5-kg (11-lb) weight loss. He is breathing deeply. Serum glucose concentration is 486 mg/dL, serum bicarbonate concentration is 11 mEq/L, and urinalysis shows 3+ ketones. Serum C-peptide concentration is low and antibodies to glutamic acid decarboxylase are present. Which of the following is the most likely diagnosis?",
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
    stem: "A 26-year-old woman comes to the emergency department because of right lower quadrant pain and light vaginal bleeding. Her last menstrual period was 7 weeks ago. Blood pressure is 104/64 mm Hg and pulse is 104/min. Examination shows right adnexal tenderness. Serum β-human chorionic gonadotropin concentration is 3,100 mIU/mL. Transvaginal ultrasonography shows no intrauterine gestational sac and a 3-cm right adnexal mass with free pelvic fluid. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Complete hydatidiform mole" },
      { label: "B", text: "Ectopic pregnancy" },
      { label: "C", text: "Ovarian torsion" },
      { label: "D", text: "Ruptured corpus luteum cyst" },
      { label: "E", text: "Threatened abortion" }
    ],
    answer: "B"
  },
  {
    id: "q102",
    system: "reproductive-endocrine",
    competency: "patient-care-diagnosis",
    stem: "A 61-year-old woman is found to have a serum calcium concentration of 11.6 mg/dL on routine testing. She has had constipation and mild fatigue. Serum phosphorus concentration is 2.3 mg/dL, serum intact parathyroid hormone concentration is 92 pg/mL, and 24-hour urinary calcium excretion is increased. Serum creatinine concentration is within the reference range. Which of the following is the most likely diagnosis?",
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
    stem: "A 34-year-old man develops a fever of 39.0°C (102.2°F) during a gram-negative bacteremia. Bacterial lipopolysaccharide stimulates macrophages to release cytokines that act on the hypothalamus. Which of the following mediators most directly raises the hypothalamic thermoregulatory set point?",
    options: [
      { label: "A", text: "Bradykinin" },
      { label: "B", text: "Histamine" },
      { label: "C", text: "Leukotriene B₄" },
      { label: "D", text: "Prostaglandin E₂" },
      { label: "E", text: "Thromboxane A₂" }
    ],
    answer: "D"
  },
  {
    id: "q104",
    system: "multisystem",
    competency: "medical-knowledge",
    stem: "A pathologist examines two areas of injured tissue. In the first, cells have shrunk, chromatin has condensed into dense masses, and the cells have fragmented into membrane-bound bodies without an inflammatory infiltrate. In the second, cells are swollen, membranes have ruptured, and neutrophils surround the area. Which of the following best distinguishes the process in the first area from that in the second?",
    options: [
      { label: "A", text: "It depletes cellular ATP before any morphologic change appears" },
      { label: "B", text: "It is always the result of an external toxic insult" },
      { label: "C", text: "It is an energy-dependent, regulated process that preserves membrane integrity" },
      { label: "D", text: "It releases lysosomal enzymes into the extracellular space" },
      { label: "E", text: "It requires complement fixation to proceed" }
    ],
    answer: "C"
  },
  {
    id: "q105",
    system: "multisystem",
    competency: "medical-knowledge",
    stem: "A 42-year-old man is rescued from a house fire and is confused and headachy. His skin is pink and oxygen saturation by pulse oximetry is 99% while breathing room air, but arterial blood is bright red and lactate concentration is increased. Which of the following best explains his tissue hypoxia?",
    options: [
      { label: "A", text: "Binding of a gas to hemoglobin with high affinity, reducing oxygen carriage and impairing unloading" },
      { label: "B", text: "Direct thermal injury to alveolar capillaries" },
      { label: "C", text: "Methemoglobin formation from oxidation of heme iron" },
      { label: "D", text: "Reduced cardiac output from myocardial depression" },
      { label: "E", text: "Right-to-left intrapulmonary shunting" }
    ],
    answer: "A"
  },
  {
    id: "q106",
    system: "multisystem",
    competency: "medical-knowledge",
    stem: "Investigators occlude a coronary artery in an animal model for 20 minutes and then restore flow. Myocyte injury is greater after reperfusion than in animals in which the occlusion is maintained for the same period. Which of the following best explains the additional injury that follows restoration of flow?",
    options: [
      { label: "A", text: "Continued anaerobic glycolysis in the reperfused territory" },
      { label: "B", text: "Depletion of intracellular glycogen stores" },
      { label: "C", text: "Generation of reactive oxygen species and calcium overload on reoxygenation" },
      { label: "D", text: "Loss of the coronary collateral circulation" },
      { label: "E", text: "Washout of extracellular potassium from the ischemic zone" }
    ],
    answer: "C"
  },
  {
    id: "q107",
    system: "multisystem",
    competency: "medical-knowledge",
    stem: "A 2-year-old girl is found to have bilateral retinoblastoma. Her father was treated for a unilateral retinoblastoma in childhood. Molecular analysis of tumor tissue shows loss of function of both alleles of the RB1 gene, while her peripheral leukocytes carry one inactivated allele. Which of the following best explains the earlier onset and bilateral involvement in this child compared with sporadic cases?",
    options: [
      { label: "A", text: "A germline gain-of-function mutation in a proto-oncogene" },
      { label: "B", text: "An inherited first hit, so that a single somatic event suffices for tumor formation" },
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
    stem: "A 31-year-old man comes to the emergency department because of swelling of the lips and tongue for 5 hours. He has had three similar episodes and two episodes of severe abdominal pain over the past 2 years. There is no urticaria and no pruritus. He takes no medications. His mother has had similar episodes. Serum C4 concentration is low. Which of the following is the most likely diagnosis?",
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
    stem: "A 3-year-old boy who lives in a house built in 1920 is brought to the office because of irritability, abdominal pain and constipation for 2 months. Hemoglobin concentration is 9.1 g/dL and mean corpuscular volume is 68 μm³. A peripheral blood smear shows basophilic stippling of erythrocytes. Serum ferritin concentration is within the reference range. Which of the following is the most likely diagnosis?",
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
    stem: "A 29-year-old woman has had fatigue, joint pain of the hands and knees, and a facial rash that worsens with sun exposure for 5 months. Examination shows an erythematous rash across the cheeks and bridge of the nose sparing the nasolabial folds, and painless oral ulcers. Laboratory studies show a leukocyte count of 3,100/mm³, a platelet count of 96,000/mm³, and 2+ proteinuria. Antinuclear antibody titer is 1:1280, and anti-double-stranded DNA antibodies are present. Which of the following is the most likely diagnosis?",
    options: [
      { label: "A", text: "Dermatomyositis" },
      { label: "B", text: "Mixed connective tissue disease" },
      { label: "C", text: "Rosacea" },
      { label: "D", text: "Systemic lupus erythematosus" },
      { label: "E", text: "Systemic sclerosis" }
    ],
    answer: "D"
  },
  {
    id: "q111",
    system: "biostat-epi",
    competency: "practice-based-learning",
    stem: "In a randomized trial of a new anticoagulant for stroke prevention, 12% of participants receiving placebo and 8% of participants receiving the drug had a stroke during 2 years of follow-up. Which of the following is the number of patients who must be treated for 2 years to prevent one stroke?",
    options: [
      { label: "A", text: "4" },
      { label: "B", text: "8" },
      { label: "C", text: "12" },
      { label: "D", text: "25" },
      { label: "E", text: "33" }
    ],
    answer: "D"
  },
  {
    id: "q112",
    system: "biostat-epi",
    competency: "practice-based-learning",
    stem: "A cohort study reports that the relative risk of myocardial infarction among users of a medication, compared with nonusers, is 1.4 with a 95% confidence interval of 0.9 to 2.2. Which of the following is the most appropriate interpretation of this result?",
    options: [
      { label: "A", text: "The medication protects against myocardial infarction" },
      { label: "B", text: "The observed association is not statistically significant at the 0.05 level" },
      { label: "C", text: "The study proves the medication has no effect on myocardial infarction" },
      { label: "D", text: "There is a 95% probability that the true relative risk is 1.4" },
      { label: "E", text: "Users of the medication have a 40% absolute increase in risk" }
    ],
    answer: "B"
  },
  {
    id: "q113",
    system: "biostat-epi",
    competency: "practice-based-learning",
    stem: "Investigators report that coffee drinking is associated with lung cancer. When the analysis is stratified by cigarette smoking, the association disappears within both the smoking and nonsmoking strata. Which of the following best describes the role of smoking in the original analysis?",
    options: [
      { label: "A", text: "Confounder" },
      { label: "B", text: "Effect modifier" },
      { label: "C", text: "Intermediate variable on the causal pathway" },
      { label: "D", text: "Random error" },
      { label: "E", text: "Source of measurement bias" }
    ],
    answer: "A"
  },
  {
    id: "q114",
    system: "biostat-epi",
    competency: "practice-based-learning",
    stem: "A new treatment for a chronic disease prolongs survival without curing it. Five years after the treatment is introduced, investigators note that the number of newly diagnosed cases each year is unchanged, but the proportion of the population living with the disease has increased. Which of the following best explains this pattern?",
    options: [
      { label: "A", text: "Both incidence and prevalence have increased" },
      { label: "B", text: "Incidence has decreased and prevalence has increased" },
      { label: "C", text: "Incidence has increased while prevalence is unchanged" },
      { label: "D", text: "Incidence is unchanged and prevalence has increased because of longer disease duration" },
      { label: "E", text: "The case-fatality rate has increased" }
    ],
    answer: "D"
  },
  {
    id: "q115",
    system: "social-sciences",
    competency: "communication",
    stem: "An 82-year-old man with pneumonia and hypoxemia becomes acutely disoriented and refuses further intravenous antibiotics, saying that the staff are trying to poison him. He cannot state where he is or why he was admitted, and his account of his situation changes from minute to minute. He has no advance directive. His daughter, with whom he lives, is at the bedside. Which of the following is the most appropriate next step by the physician?",
    options: [
      { label: "A", text: "Accept the refusal as an exercise of the patient's autonomy" },
      { label: "B", text: "Ask the hospital attorney to seek emergency guardianship before any further treatment" },
      { label: "C", text: "Assess the patient's decision-making capacity and, if it is lacking, involve his daughter as surrogate" },
      { label: "D", text: "Discharge him against medical advice once he signs the form" },
      { label: "E", text: "Give the antibiotics covertly in his food to avoid confrontation" }
    ],
    answer: "C"
  },
  {
    id: "q116",
    system: "social-sciences",
    competency: "communication",
    stem: "A physician realizes that a patient received twice the intended dose of an anticoagulant because of a transcription error. The patient has had no bleeding and remains well, and laboratory studies are within reference ranges. The patient is unaware that anything has happened. Which of the following is the most appropriate action by the physician?",
    options: [
      { label: "A", text: "Disclose the error to the patient, explain what was done in response, and apologize" },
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
    stem: "A 48-year-old man with a 30-pack-year history of cigarette smoking comes to the office for follow-up of hypertension. When the physician raises smoking, he says, \"I know I should quit, but honestly I enjoy it, and it's the only thing that gets me through the workday.\" Which of the following responses by the physician is most likely to advance the conversation?",
    options: [
      { label: "A", text: "\"Do you understand that smoking is the leading preventable cause of death?\"" },
      { label: "B", text: "\"I'd like you to set a quit date before you leave today.\"" },
      { label: "C", text: "\"It sounds like smoking helps you cope with work. What would be different for you if you stopped?\"" },
      { label: "D", text: "\"Let me show you what your lungs will look like in ten years.\"" },
      { label: "E", text: "\"We can talk about it once your blood pressure is under control.\"" }
    ],
    answer: "C"
  },
  {
    id: "q118",
    system: "social-sciences",
    competency: "communication",
    stem: "A 16-year-old girl comes to the office alone and asks to be tested for sexually transmitted infections. She is sexually active and asks that her parents not be informed. She is well and understands what testing involves. State law permits minors to consent to the diagnosis and treatment of sexually transmitted infections. Which of the following is the most appropriate response by the physician?",
    options: [
      { label: "A", text: "Explain that a parent must consent before any testing can be done" },
      { label: "B", text: "Perform the testing and inform her parents of the results afterward" },
      { label: "C", text: "Provide the testing she requests and discuss its confidentiality with her" },
      { label: "D", text: "Refer her to a public clinic so that the visit does not appear in her record" },
      { label: "E", text: "Test only if she agrees to tell her parents herself within a week" }
    ],
    answer: "C"
  },
  {
    id: "q119",
    system: "social-sciences",
    competency: "communication",
    stem: "A 39-year-old woman with 3 days of uncomplicated low back pain and a normal neurologic examination asks for an MRI because a relative was found to have a spinal tumor. She has no fever, weight loss, or history of cancer. Which of the following responses by the physician is most appropriate?",
    options: [
      { label: "A", text: "Ask what specifically worries her, explain why imaging is unlikely to help now, and agree on what would prompt it" },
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
    stem: "A 71-year-old woman with advanced dementia is admitted with aspiration pneumonia and respiratory failure. She has no written advance directive. Her husband states that she had told him repeatedly that she would never want to be kept alive on a breathing machine. Her son disagrees and wants everything done. Which of the following standards should most directly guide the decision?",
    options: [
      { label: "A", text: "The best-interest standard, as judged by the treating team" },
      { label: "B", text: "The consensus of the hospital ethics committee" },
      { label: "C", text: "The legal next-of-kin hierarchy, regardless of what she had said" },
      { label: "D", text: "The patient's previously expressed wishes, applied through substituted judgment" },
      { label: "E", text: "The preference of the family member most involved in daily care" }
    ],
    answer: "D"
  }
];
