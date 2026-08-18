// Reference-range study data for the Lab Values panel (js/labs.js).
//
// Extracted programmatically (not hand-transcribed) from the real driver's
// own captured DOM: reference/itd-panels.txt, FRAME ExhibitFrame (line
// 3307), DOM section lines 6418-7095, the four `<table class="...">...
// </table>` blocks for Serum/Cerebrospinal/Blood/Urine (line ranges 6480-
// 6841 / 6842-6878 / 6879-7035 / 7036-7087). All 116 non-header <tr> rows
// across the four tabs were parsed; continuation rows (a blank name cell
// under a "Male: ... " row, e.g. Cortisol/Creatine kinase/Follicle-
// stimulating hormone) are merged into the entry above them with " // ",
// exactly matching how they render in the driver (one row, name shown
// once, values stacked — reference/step1-new-labs.png) and matching this
// schema's own "//" -> <br> convention (js/labs.js's tableMarkup()).
//
// Two disclosed, non-value transformations:
// - The driver marks up chemistry sub/superscripts with inline
//   `<span style="...top:Npt...">` (negative top = superscript, positive
//   top = subscript — e.g. "HCO<sub>3</sub><sup>-</sup>", "mm<sup>3</sup>",
//   "10<sup>9</sup>/L"). Converted to plain Unicode sub/superscript
//   characters (e.g. "HCO₃⁻", "mm³", "10⁹/L") so the schema can stay plain
//   strings — no VALUE was changed, only how an exponent/ionic charge is
//   spelled without HTML.
// - "Body Mass Index (BMI)" (Urine and BMI tab) is marked up in the driver
//   as a bold section-header CELL that ALSO carries a real value ("Adult:
//   19-25 kg/m2") in the same row — a shape this two-shape schema (either
//   a bare `{section}` divider or a plain data row) has no slot for. Kept
//   as a plain data row so the value is not silently dropped; the bold
//   section styling is the one thing not reproduced.
//
// This wholesale-replaces an earlier version whose Serum tab (32 rows) was
// transcribed by hand from reference/step1-new-labs.png and whose other
// three tabs (19 rows total) were plausible-but-invented placeholder study
// data, disclosed as such in this same comment but never surfaced in
// README.md — a reader had no way to know 19 of 51 rows were not
// driver-sourced. All four tabs are now driver-sourced; see README.md's
// "Lab Values data" section for the same disclosure in one place a reader
// will actually see. Row counts: Serum 57 (52 named + 5 section headers),
// Cerebrospinal 6, Blood 24 (23 + 1 section header), Urine and BMI 7 — 94
// total, up from 54 (34+5+9+6, including section headers) before this
// extraction. Four tabs, keyed exactly as the driver labels them.
window.STEP1_LABS = {
  "Serum": [
    { name: "Alanine aminotransferase (ALT)", conv: "10–40 U/L", si: "10–40 U/L" },
    { name: "Aspartate aminotransferase (AST)", conv: "12–38 U/L", si: "12–38 U/L" },
    { name: "Alkaline phosphatase", conv: "25–100 U/L", si: "25–100 U/L" },
    { name: "Amylase", conv: "25–125 U/L", si: "25–125 U/L" },
    { name: "Bilirubin, Total // Direct", conv: "0.1–1.0 mg/dL // 0.0–0.3 mg/dL", si: "2–17 µmol/L // 0–5 µmol/L" },
    { name: "Calcium", conv: "8.4–10.2 mg/dL", si: "2.1–2.6 mmol/L" },
    { section: "Cholesterol" },
    { name: "Total", conv: "Normal: <200 mg/dL // High:>240 mg/dL", si: "<5.2 mmol/L // >6.2 mmol/L", indent: 1 },
    { name: "HDL", conv: "40–60 mg/dL", si: "1.0–1.6 mmol/L", indent: 1 },
    { name: "LDL", conv: "<160 mg/dL", si: "<4.2 mmol/L", indent: 1 },
    { name: "Triglycerides", conv: "Normal: <150 mg/dL // Borderline: 151–199 mg/dL", si: "<1.70 mmol/L // 1.71–2.25 mmol/L" },
    { name: "Cortisol", conv: "0800 h: 5–23 µg/dL // 1600 h: 3–15 µg/dL // 2000 h: <50% of 0800 h", si: "138–635 nmol/L // 82–413 nmol/L // Fraction of 0800 h: <0.50" },
    { name: "Creatine kinase", conv: "Male: 25–90 U/L // Female: 10–70 U/L", si: "25–90 U/L // 10–70 U/L" },
    { name: "Creatinine", conv: "0.6–1.2 mg/dL", si: "53–106 µmol/L" },
    { name: "Urea nitrogen", conv: "7–18 mg/dL", si: "2.5–6.4 mmol/L" },
    { name: "Creatinine clearance", conv: "Male: 97–137 mL/min // Female: 88–128 mL/min", si: "97–137 mL/min // 88–128 mL/min" },
    { section: "Electrolytes, serum" },
    { name: "Sodium (Na⁺)", conv: "136–146 mEq/L", si: "136–146 mmol/L", indent: 1 },
    { name: "Potassium (K⁺)", conv: "3.5–5.0 mEq/L", si: "3.5–5.0 mmol/L", indent: 1 },
    { name: "Chloride (Cl⁻)", conv: "95–105 mEq/L", si: "95–105 mmol/L", indent: 1 },
    { name: "Bicarbonate (HCO₃⁻)", conv: "22–28 mEq/L", si: "22–28 mmol/L", indent: 1 },
    { name: "Magnesium (Mg²⁺)", conv: "1.5–2.0 mg/dL", si: "0.75–1.0 mmol/L", indent: 1 },
    { name: "Ferritin", conv: "Male: 20–250 ng/mL // Female: 10–120 ng/mL", si: "20–250 µg/L // 10–120 µg/L" },
    { name: "Follicle-stimulating hormone", conv: "Male: 4–25 mIU/mL // Female: premenopause 4–30 mIU/mL // midcycle peak 10–90 mIU/mL // postmenopause 40–250 mIU/mL", si: "4–25 U/L // 4–30 U/L // 10–90 U/L // 40–250 U/L" },
    { name: "Glucose", conv: "Fasting: 70–100 mg/dL // Random, non-fasting: <140 mg/dL", si: "3.8–5.6 mmol/L // <7.77 mmol/L" },
    { name: "Growth hormone - arginine stimulation", conv: "Fasting: <5 ng/mL // Provocative stimuli: >7 ng/mL", si: "<5 µg/L // >7 µg/L" },
    { name: "Iron", conv: "Male: 65–175 µg/dL // Female: 50–170 µg/dL", si: "11.6–31.3 µmol/L // 9.0–30.4 µmol/L" },
    { name: "Total iron-binding capacity", conv: "250–400 µg/dL", si: "44.8–71.6 µmol/L" },
    { name: "Transferrin", conv: "200–360 mg/dL", si: "2.0–3.6 g/L" },
    { name: "Lactate dehydrogenase", conv: "45–200 U/L", si: "45–200 U/L" },
    { name: "Lipase", conv: "13–60 U/L", si: "13–60 U/L" },
    { name: "Luteinizing hormone", conv: "Male: 6–23 mIU/mL // Female: follicular phase 5–30 mIU/mL // midcycle 75–150 mIU/mL // postmenopause 30–200 mIU/mL", si: "6–23 U/L // 5–30 IU/L // 75–150 IU/L // 30–200 IU/L" },
    { name: "Osmolality", conv: "275–295 mOsmol/kg H₂O", si: "275–295 mOsmol/kg H₂O" },
    { name: "Intact parathyroid hormone (PTH)", conv: "10–60 pg/mL", si: "10–60 ng/L" },
    { name: "Phosphorus (inorganic)", conv: "3.0–4.5 mg/dL", si: "1.0–1.5 mmol/L" },
    { name: "Prolactin (hPRL)", conv: "Male: <17 ng/mL // Female: <25 ng/mL", si: "<17 µg/L // <25 µg/L" },
    { section: "Proteins" },
    { name: "Total", conv: "6.0–7.8 g/dL", si: "60–78 g/L", indent: 1 },
    { name: "Albumin", conv: "3.5–5.5 g/dL", si: "35–55 g/L", indent: 1 },
    { name: "Globulin", conv: "2.3–3.5 g/dL", si: "23–35 g/L", indent: 1 },
    { name: "Troponin I", conv: "≤0.04 ng/mL", si: "≤0.04 µg/L" },
    { name: "TSH", conv: "0.4–4.0 µU/mL", si: "0.4–4.0 mIU/L" },
    { name: "Thyroidal iodine (¹²³I) uptake", conv: "8%–30% of administered dose/24 h", si: "0.08–0.30/24 h" },
    { name: "Thyroxine (T₄)", conv: "5–12 µg/dL", si: "64–155 nmol/L" },
    { name: "Free T₄", conv: "0.9–1.7 ng/dL", si: "12.0–21.9 pmol/L" },
    { name: "Triiodothyronine (T₃) (RIA)", conv: "100–200 ng/dL", si: "1.5–3.1 nmol/L" },
    { name: "Triiodothyronine (T₃) resin uptake", conv: "25%–35%", si: "0.25–0.35" },
    { name: "Uric acid", conv: "3.0–8.2 mg/dL", si: "0.18–0.48 mmol/L" },
    { section: "Immunoglobulins" },
    { name: "IgA", conv: "76–390 mg/dL", si: "0.76–3.90 g/L" },
    { name: "IgE", conv: "0–380 IU/mL", si: "0–380 kIU/L" },
    { name: "IgG", conv: "650–1500 mg/dL", si: "6.5–15.0 g/L" },
    { name: "IgM", conv: "50–300 mg/dL", si: "0.5–3.0 g/L" },
    { section: "Gases, arterial blood (room air)" },
    { name: "pH", conv: "7.35–7.45", si: "[H+] 36–44 nmol/L" },
    { name: "Pco₂", conv: "33–45 mm Hg", si: "4.4–5.9 kPa" },
    { name: "Po₂", conv: "75–105 mm Hg", si: "10.0–14.0 kPa" }
  ],
  "Cerebrospinal": [
    { name: "Cell count", conv: "0–5/mm³", si: "0–5 x 10⁶/L" },
    { name: "Chloride", conv: "118–132 mEq/L", si: "118–132 mmol/L" },
    { name: "Gamma globulin", conv: "3%–12% total proteins", si: "0.03–0.12" },
    { name: "Glucose", conv: "40–70 mg/dL", si: "2.2–3.9 mmol/L" },
    { name: "Pressure", conv: "70–180 mm H₂O", si: "70–180 mm H₂O" },
    { name: "Proteins, total", conv: "<40 mg/dL", si: "<0.40 g/L" }
  ],
  "Blood": [
    { name: "Erythrocyte count (RBC)", conv: "Male: 4.3–5.9 million/mm³ // Female: 3.5–5.5 million/mm³", si: "4.3–5.9 x 10¹²/L // 3.5–5.5 x 10¹²/L" },
    { name: "Erythrocyte sedimentation rate (Westergren)", conv: "Male: 0–15 mm/h // Female: 0–20 mm/h", si: "0–15 mm/h // 0–20 mm/h" },
    { name: "Hematocrit", conv: "Male: 41%–53% // Female: 36%–46%", si: "0.41–0.53 // 0.36–0.46" },
    { name: "Hemoglobin, blood", conv: "Male: 13.5–17.5 g/dL // Female: 12.0–16.0 g/dL", si: "135–175 g/L // 120–160 g/L" },
    { name: "Hemoglobin A1c", conv: "≤6%", si: "≤42 mmol/mol" },
    { name: "Leukocyte count (WBC)", conv: "4500–11,000/mm³", si: "4.5–11.0 x 10⁹/L" },
    { name: "Neutrophils, segmented", conv: "54%–62%", si: "0.54–0.62" },
    { name: "Neutrophils, bands", conv: "3%–5%", si: "0.03–0.05" },
    { name: "Eosinophils", conv: "1%–3%", si: "0.01–0.03" },
    { name: "Basophils", conv: "0%–0.75%", si: "0.00–0.0075" },
    { name: "Lymphocytes", conv: "25%–33%", si: "0.25–0.33" },
    { name: "Monocytes", conv: "3%–7%", si: "0.03–0.07" },
    { name: "CD4+ T-lymphocyte count", conv: "≥500/mm³", si: "≥0.5 x 10⁹/L" },
    { name: "Platelet count", conv: "150,000–400,000/mm³", si: "150–400 x 10⁹/L" },
    { name: "Reticulocyte count", conv: "0.5%–1.5%", si: "0.005–0.015" },
    { name: "D-Dimer", conv: "≤250 ng/mL", si: "≤1.4 nmol/L" },
    { name: "Partial thromboplastin time (aPTT) (activated)", conv: "25–40 seconds", si: "25–40 seconds" },
    { name: "Prothrombin time (PT)", conv: "11–15 seconds", si: "11–15 seconds" },
    { name: "Mean corpuscular hemoglobin (MCH)", conv: "25–35 pg/cell", si: "0.39–0.54 fmol/cell" },
    { name: "Mean corpuscular hemoglobin concentration (MCHC)", conv: "31%–36% Hb/cell", si: "4.8–5.6 mmol Hb/L" },
    { name: "Mean corpuscular volume (MCV)", conv: "80–100 µm³", si: "80–100 fL" },
    { section: "Volume" },
    { name: "Plasma", conv: "Male: 25–43 mL/kg // Female: 28–45 mL/kg", si: "0.025–0.043 L/kg // 0.028–0.045 L/kg" },
    { name: "Red cell", conv: "Male: 20–36 mL/kg // Female: 19–31 mL/kg", si: "0.020–0.036 L/kg // 0.019–0.031 L/kg" }
  ],
  "Urine and BMI": [
    { name: "Calcium", conv: "100–300 mg/24 h", si: "2.5–7.5 mmol/24 h" },
    { name: "Osmolality", conv: "50–1200 mOsmol/kg H₂O", si: "50–1200 mOsmol/kg H₂O" },
    { name: "Oxalate", conv: "8–40 µg/mL", si: "90–445 µmol/L" },
    { name: "Proteins, total", conv: "<150 mg/24 h", si: "<0.15 g/24 h" },
    { name: "17-Hydroxycorticosteroids", conv: "Male: 3.0–10.0 mg/24 h // Female: 2.0–8.0 mg/24 h", si: "8.2–27.6 µmol/24 h // 5.5–22.0 µmol/24 h" },
    { name: "17-Ketosteroids, total", conv: "Male: 8–20 mg/24 h // Female: 6–15 mg/24 h", si: "28–70 µmol/24 h // 21–52 µmol/24 h" },
    { name: "Body Mass Index (BMI)", conv: "Adult: 19–25 kg/m²", si: "" }
  ]
};
