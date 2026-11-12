// The five questions of the public sample block (sample.html, served at
// /sample). They were written for the sample and are NOT in the bank:
// test/unit/sample.test.mjs fails if one of them shares an id or a stem with
// data/questions.js, so nobody meets a sample question again in a real block.
//
// Unlike data/questions.js this file is PUBLIC, answers included. The sample
// runs without an account and without a server, so the browser grades it.
// That is the reason nothing from the bank may ever be copied into here.
//
// Each question went through the same blind second read as the bank: a reader
// who has not seen the key answers it, and the key stands only if the reader
// lands on it. A question that is changed is read again. The readings are
// recorded in docs/STEP1-BLUEPRINT.md §10.
(function (root) {
  "use strict";

  function mc(labels) {
    return labels.map(function (text, i) {
      return { label: "ABCDEF".charAt(i), text: text };
    });
  }

  function rows(sets) {
    return sets.map(function (cells, i) {
      return { label: "ABCDEF".charAt(i), text: cells.join(", "), cells: cells };
    });
  }

  var items = [
    {
      id: "sample-1",
      stem: "An 11-month-old boy is brought to the emergency department by his mother because of a 2-day history of fever and cough. During the past 5 months, he has had three episodes of otitis media and one episode of pneumonia. He was healthy during the first 6 months of life. A maternal uncle died of pneumonia at the age of 2 years. Temperature is 38.9°C (102.0°F). Physical examination shows crackles over the right lower lung field. The tonsils are not visible, and no lymph nodes are palpable. Serum concentrations of IgG, IgA, and IgM are markedly decreased. Flow cytometry of peripheral blood shows a normal number of CD3+ cells and no CD19+ cells. A mutation in the gene encoding which of the following is the most likely cause of this patient's condition?",
      options: mc([
        "Bruton tyrosine kinase",
        "CD40 ligand",
        "Interleukin-2 receptor γ chain",
        "NADPH oxidase",
        "Wiskott-Aldrich syndrome protein"
      ]),
      answer: "A"
    },
    {
      id: "sample-2",
      stem: "A 26-year-old woman comes to the office because of a 6-week history of daily headaches that are worse when she lies down and brief episodes of blurred vision when she bends forward. She takes no medications. Her BMI is 37 kg/m². Funduscopic examination shows swelling of both optic discs. MRI of the brain shows no abnormalities. Lumbar puncture shows an opening pressure of 320 mm H₂O; analysis of cerebrospinal fluid shows no abnormalities. Treatment with acetazolamide is begun. Which of the following sets of changes is most likely in this patient after 2 days of treatment?",
      optionHeaders: ["Serum Bicarbonate", "Serum Potassium", "Urine pH"],
      options: rows([
        ["Decreased", "Decreased", "Decreased"],
        ["Decreased", "Decreased", "Increased"],
        ["Decreased", "Increased", "Increased"],
        ["Increased", "Decreased", "Decreased"],
        ["Increased", "Increased", "Decreased"],
        ["Increased", "Increased", "Increased"]
      ]),
      answer: "B"
    },
    {
      id: "sample-3",
      stem: "In a randomized controlled trial, 2000 adults with a history of ischemic stroke are assigned to receive either a new antiplatelet drug or placebo in addition to aspirin, with 1000 participants in each group. During 3 years of follow-up, a recurrent stroke occurs in 80 participants in the drug group and in 120 participants in the placebo group. Based on these results, how many patients must be treated with the new drug for 3 years to prevent one recurrent stroke?",
      options: mc(["4", "8", "12", "25", "33"]),
      answer: "D"
    },
    {
      id: "sample-4",
      stem: "A 52-year-old woman comes to the office for a follow-up examination of hypertension. Her blood pressure had been well controlled with lisinopril for 3 years. Today, her blood pressure is 158/96 mm Hg. She says, \"I stopped taking the pill 2 months ago. My sister gave me an herbal tea that lowers blood pressure naturally, and I would rather not put chemicals in my body.\" Which of the following is the most appropriate initial response by the physician?",
      options: mc([
        "\"How do you expect an herbal tea to control your blood pressure?\"",
        "\"I respect your decision, and we can check your blood pressure again in 3 months.\"",
        "\"I understand. Would you be willing to try a different blood pressure medication instead?\"",
        "\"Stopping your medication greatly increases your risk for a stroke.\"",
        "\"Tell me more about your concerns about taking medication.\""
      ]),
      answer: "E"
    },
    {
      id: "sample-5",
      stem: "A 44-year-old man comes to the office because of a 3-year history of progressive low back pain and stiffness and a 1-year history of pain in both knees. He says that his urine has always turned dark when it is left standing. Physical examination shows blue-gray discoloration of the cartilage of both ears and brown pigmentation of the sclerae. Range of motion of the lumbar spine is decreased. An x-ray of the lumbar spine shows calcification and narrowing of multiple intervertebral discs. This patient most likely has a deficiency of which of the following enzymes?",
      options: mc([
        "Cystathionine β-synthase",
        "Fumarylacetoacetate hydrolase",
        "Homogentisate oxidase",
        "Phenylalanine hydroxylase",
        "Tyrosinase"
      ]),
      answer: "C"
    }
  ];

  var sample = { items: items };
  root.STEP1_SAMPLE = sample;
  if (typeof module !== "undefined" && module.exports) module.exports = sample;
})(typeof window !== "undefined" ? window : globalThis);
