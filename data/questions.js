// A 40-item block whose content mix matches the published USMLE Step 1 test
// specifications.
//
// ---------------------------------------------------------------------------
// Provenance
// ---------------------------------------------------------------------------
// The percentage ranges live in reference/step1-specifications.json, recorded
// from usmle.org on 2026-08-18 with the source URLs. The per-system and
// per-competency counts below are NOT hand-chosen: they are the largest-
// remainder (Hamilton) apportionment of 40 seats over each table's range
// midpoints, and test/unit/questions.test.mjs recomputes that apportionment
// from the JSON and checks this file against it. Every resulting cell lands
// inside its published range:
//
//   System                                                 n     %    range
//   Human Development                                      1   2.5%   1-3
//   Blood & Lymphoreticular/Immune Systems                 4  10.0%   9-13
//   Behavioral Health & Nervous Systems/Special Senses     5  12.5%  10-14
//   Musculoskeletal, Skin & Subcutaneous Tissue            4  10.0%   8-12
//   Cardiovascular System                                  4  10.0%   7-11
//   Respiratory & Renal/Urinary Systems                    5  12.5%  11-15
//   Gastrointestinal System                                3   7.5%   6-10
//   Reproductive & Endocrine Systems                       5  12.5%  12-16
//   Multisystem Processes & Disorders                      4  10.0%   8-12
//   Biostatistics & Epidemiology/Population Health         2   5.0%   4-6
//   Social Sciences: Communication and Interpersonal Skills 3  7.5%   6-9
//
//   Competency                                             n     %    range
//   Medical Knowledge: Applying Foundational Science Concepts  26  65.0%  60-70
//   Patient Care: Diagnosis                                      9  22.5%  20-25
//   Communication and Interpersonal Skills                       3   7.5%   6-9
//   Practice-based Learning & Improvement                        2   5.0%   4-6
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
      { label: "B", text: "β-Thalassemia trait" },
      { label: "C", text: "Iron deficiency anemia" },
      { label: "D", text: "Lead poisoning" },
      { label: "E", text: "Sideroblastic anemia" }
    ],
    answer: "C"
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
      { label: "C", text: "Immunity resulting from vaccination" },
      { label: "D", text: "Immunity resulting from resolved natural infection" },
      { label: "E", text: "Window period of acute infection" }
    ],
    answer: "C"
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
      { label: "A", text: "Carbonic anhydrase in the proximal convoluted tubule" },
      { label: "B", text: "Epithelial sodium channels in the collecting duct" },
      { label: "C", text: "Na⁺–Cl⁻ cotransport in the distal convoluted tubule" },
      { label: "D", text: "Na⁺–K⁺–2Cl⁻ cotransport in the thick ascending limb" },
      { label: "E", text: "Vasopressin V2 receptors in the collecting duct" }
    ],
    answer: "D"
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
      { label: "C", text: "Missense mutation in the gene encoding fibrillin-1" },
      { label: "D", text: "Out-of-frame deletion in the gene encoding dystrophin" },
      { label: "E", text: "Trinucleotide repeat expansion in the DMPK gene" }
    ],
    answer: "D"
  },
  {
    id: "q16",
    system: "blood-immune",
    competency: "medical-knowledge",
    stem: "A 3-year-old boy has had four episodes of cutaneous abscesses caused by Staphylococcus aureus and one episode of Serratia marcescens pneumonia during the past 2 years. Serum immunoglobulin concentrations and lymphocyte subsets are within reference ranges. A dihydrorhodamine flow cytometry assay shows absent fluorescence after stimulation of his neutrophils. A deficiency of which of the following is the most likely cause of his recurrent infections?",
    options: [
      { label: "A", text: "Adenosine deaminase" },
      { label: "B", text: "CD18 integrin β₂ subunit" },
      { label: "C", text: "Myeloperoxidase" },
      { label: "D", text: "NADPH oxidase" },
      { label: "E", text: "Terminal complement components C5–C9" }
    ],
    answer: "D"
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
      { label: "D", text: "Misfolded protein in a β-pleated sheet conformation" },
      { label: "E", text: "Polymerized fibrin within capillary lumens" }
    ],
    answer: "D"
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
      { label: "B", text: "Deposition of circulating immune complexes in small vessel walls" },
      { label: "C", text: "IgE-mediated mast cell degranulation with vasoactive mediator release" },
      { label: "D", text: "IgG binding to drug-modified epitopes on the erythrocyte membrane" },
      { label: "E", text: "Oxidative denaturation of hemoglobin with Heinz body formation" }
    ],
    answer: "D"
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
  }
];
