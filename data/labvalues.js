// Reference-range study data for the Lab Values panel (js/labs.js).
// The "Serum" tab was transcribed from reference/step1-new-labs.png; the
// other three tabs are plausible study data, not captured from the driver's
// own table, and may be extended later. Four tabs, keyed exactly as the
// driver labels them.
window.STEP1_LABS = {
  "Serum": [
    { name: "Alanine aminotransferase (ALT)", conv: "10–40 U/L", si: "10–40 U/L" },
    { name: "Aspartate aminotransferase (AST)", conv: "12–38 U/L", si: "12–38 U/L" },
    { name: "Alkaline phosphatase", conv: "25–100 U/L", si: "25–100 U/L" },
    { name: "Amylase", conv: "25–125 U/L", si: "25–125 U/L" },
    { name: "Bilirubin, Total // Direct", conv: "0.1–1.0 mg/dL // 0.0–0.3 mg/dL", si: "2–17 µmol/L // 0–5 µmol/L" },
    { name: "Calcium", conv: "8.4–10.2 mg/dL", si: "2.1–2.6 mmol/L" },
    { section: "Cholesterol" },
    { name: "Total", conv: "Normal: <200 mg/dL // High: >240 mg/dL", si: "<5.2 mmol/L // >6.2 mmol/L", indent: 1 },
    { name: "HDL", conv: "40–60 mg/dL", si: "1.0–1.6 mmol/L", indent: 1 },
    { name: "LDL", conv: "<160 mg/dL", si: "<4.2 mmol/L", indent: 1 },
    { name: "Triglycerides", conv: "Normal: <150 mg/dL // Borderline: 151–199 mg/dL", si: "<1.70 mmol/L // 1.71–2.25 mmol/L" },
    { name: "Cortisol", conv: "0800 h: 5–23 µg/dL // 1600 h: 3–15 µg/dL", si: "138–635 nmol/L // 82–413 nmol/L" },
    { name: "Creatine kinase", conv: "Male: 25–90 U/L // Female: 10–70 U/L", si: "25–90 U/L // 10–70 U/L" },
    { name: "Creatinine", conv: "0.6–1.2 mg/dL", si: "53–106 µmol/L" },
    { name: "Urea nitrogen", conv: "7–18 mg/dL", si: "1.2–3.0 mmol/L" },
    { name: "Creatinine clearance", conv: "Male: 97–137 mL/min // Female: 88–128 mL/min", si: "same" },
    { section: "Electrolytes, serum" },
    { name: "Sodium (Na+)", conv: "136–146 mEq/L", si: "136–146 mmol/L", indent: 1 },
    { name: "Potassium (K+)", conv: "3.5–5.0 mEq/L", si: "3.5–5.0 mmol/L", indent: 1 },
    { name: "Chloride (Cl−)", conv: "95–105 mEq/L", si: "95–105 mmol/L", indent: 1 },
    { name: "Bicarbonate (HCO3−)", conv: "22–28 mEq/L", si: "22–28 mmol/L", indent: 1 },
    { name: "Magnesium (Mg2+)", conv: "1.5–2.0 mEq/L", si: "0.75–1.0 mmol/L", indent: 1 },
    { name: "Ferritin", conv: "Male: 20–250 ng/mL // Female: 10–120 ng/mL", si: "20–250 µg/L // 10–120 µg/L" },
    { name: "Follicle-stimulating hormone", conv: "Male: 4–25 mIU/mL // Female: premenopause 4–30 mIU/mL", si: "4–25 U/L // 4–30 U/L" },
    { name: "Glucose", conv: "Fasting: 70–100 mg/dL // Random, non-fasting: <140 mg/dL", si: "3.8–5.6 mmol/L // <7.77 mmol/L" },
    { name: "Iron", conv: "Male: 65–175 µg/dL // Female: 50–170 µg/dL", si: "11.6–31.3 µmol/L // 9.0–30.4 µmol/L" },
    { name: "Total iron-binding capacity", conv: "250–400 µg/dL", si: "44.8–71.6 µmol/L" },
    { name: "Lactate dehydrogenase", conv: "45–200 U/L", si: "45–200 U/L" },
    { name: "Lipase", conv: "13–60 U/L", si: "13–60 U/L" },
    { name: "Osmolality", conv: "275–295 mOsmol/kg H2O", si: "275–295 mOsmol/kg H2O" },
    { name: "Proteins, total", conv: "6.0–7.8 g/dL", si: "60–78 g/L" },
    { name: "Albumin", conv: "3.5–5.5 g/dL", si: "35–55 g/L", indent: 1 },
    { name: "Thyroid-stimulating hormone", conv: "0.4–4.0 µU/mL", si: "0.4–4.0 mU/L" },
    { name: "Uric acid", conv: "3.0–8.2 mg/dL", si: "0.18–0.48 mmol/L" }
  ],
  "Cerebrospinal": [
    { name: "Cell count", conv: "0–5/mm3", si: "0–5 ×106/L" },
    { name: "Chloride", conv: "118–132 mEq/L", si: "118–132 mmol/L" },
    { name: "Glucose", conv: "40–70 mg/dL", si: "2.2–3.9 mmol/L" },
    { name: "Pressure", conv: "70–180 mm H2O", si: "70–180 mm H2O" },
    { name: "Proteins, total", conv: "<40 mg/dL", si: "<0.40 g/L" }
  ],
  "Blood": [
    { name: "Erythrocyte count", conv: "Male: 4.3–5.9 million/mm3 // Female: 3.5–5.5 million/mm3", si: "4.3–5.9 ×1012/L // 3.5–5.5 ×1012/L" },
    { name: "Erythrocyte sedimentation rate", conv: "Male: 0–15 mm/h // Female: 0–20 mm/h", si: "0–15 mm/h // 0–20 mm/h" },
    { name: "Hematocrit", conv: "Male: 41–53% // Female: 36–46%", si: "0.41–0.53 // 0.36–0.46" },
    { name: "Hemoglobin, blood", conv: "Male: 13.5–17.5 g/dL // Female: 12.0–16.0 g/dL", si: "135–175 g/L // 120–160 g/L" },
    { name: "Leukocyte count", conv: "4500–11,000/mm3", si: "4.5–11.0 ×109/L" },
    { name: "Mean corpuscular volume", conv: "80–100 µm3", si: "80–100 fL" },
    { name: "Platelet count", conv: "150,000–400,000/mm3", si: "150–400 ×109/L" },
    { name: "Partial thromboplastin time", conv: "25–40 seconds", si: "25–40 seconds" },
    { name: "Prothrombin time", conv: "11–15 seconds", si: "11–15 seconds" }
  ],
  "Urine and BMI": [
    { name: "Creatinine clearance", conv: "Male: 97–137 mL/min // Female: 88–128 mL/min", si: "same" },
    { name: "Osmolality", conv: "50–1400 mOsmol/kg H2O", si: "50–1400 mOsmol/kg H2O" },
    { name: "Proteins, total", conv: "<150 mg/24 h", si: "<0.15 g/24 h" },
    { name: "17-Hydroxycorticosteroids", conv: "Male: 3.0–10.0 mg/24 h // Female: 2.0–8.0 mg/24 h", si: "8.2–27.6 µmol/24 h // 5.5–22.0 µmol/24 h" },
    { section: "Body mass index" },
    { name: "BMI", conv: "Adult: 19–25 kg/m2", si: "19–25 kg/m2", indent: 1 }
  ]
};
