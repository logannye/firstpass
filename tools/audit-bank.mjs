// Audits data/questions.js against what is published about USMLE Step 1
// (reference/step1-specifications.json) and describes everything else about
// the bank that an item writer would want to steer.
//
// Two kinds of finding, kept apart on purpose:
//
//   PUBLISHED — the USMLE states a number or a rule (system, competency and
//   discipline ranges; one best answer; four or more options; a portion of
//   items carry graphics). The bank either meets it or does not.
//
//   DESCRIPTIVE — nothing is published (option-count mix, vignette length,
//   which closing questions are common, patient mix). The audit reports what
//   the bank does so that a lopsided bank is visible; it does not invent a
//   target. docs/STEP1-BLUEPRINT.md records the working targets this project
//   chooses and says that they are ours.
//
// The classifiers below (what a closing question asks for, who the patient
// is) are regular expressions over original item text. They are heuristics:
// every one reports what it could not classify, and a large "other" bucket is
// a prompt to extend the classifier, not a property of the bank.
//
// Run:  node tools/audit-bank.mjs            (prints the report)
//       node tools/audit-bank.mjs --write    (also writes docs/BANK-AUDIT.md)
//       node tools/audit-bank.mjs --json     (machine-readable)

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function loadBank(file = path.join(root, "data/questions.js")) {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, "utf8"), sandbox);
  return JSON.parse(JSON.stringify(sandbox.window.STEP1_QUESTIONS));
}
export function loadSpec(file = path.join(root, "reference/step1-specifications.json")) {
  return JSON.parse(readFileSync(file, "utf8"));
}

// --- classifiers ------------------------------------------------------------

// The closing question: the last sentence ending in "?".
export function leadIn(stem) {
  const m = /([^.?!\n]*\?)["”]?\s*$/.exec(stem.trim());
  return m ? m[1].trim() : null;
}

// What the closing question asks the examinee to produce. First match wins,
// so the order is from most to least specific.
const TASKS = [
  ["communication / professional response", /\b(response|respond|say|statement|begin the conversation|communicate|action by the physician|next step by the physician|guide the decision|advance the conversation)\b/i],
  ["calculation / study interpretation",    /\b(sensitivity|specificity|predictive value|number of patients|number needed|relative risk|odds ratio|interpretation of this result|threat to the study|validity|bias|confound|role of \w+ in the original analysis|study design|p[- ]value|confidence interval|incidence|prevalence|closest to|probability that|calculated)\b/i],
  ["drug mechanism / pharmacology",         /\b(mechanism of action|this drug|drug produces|adverse effect|pharmacokinetic)\b/i],
  ["diagnosis",                             /\bmost likely diagnosis\b|\btypes? of \w+ is most likely\b/i],
  ["anatomic location / structure",         /\b(arter(y|ies)|nerve|vessels?|location|locations|site|sites|structure|structures|pathway|pathways|embryologic|anastomosis)\b/i],
  ["cause / etiology",                      /\b(most likely cause|cause of|source of|causal organism|pathogen|organism)\b/i],
  ["mechanism / pathophysiology",           /\b(best explains?|best accounts?|best describes?|best characterizes|mechanisms?|pathologic process|molecular basis|composed primarily|deficiency of|defect in|abnormality of|failure of|inhibiting|precedes|initiat|most directly|is that (enzyme|peptide|hormone)|predominates|best distinguishes|function|occurs earliest|achieved|most likely present|is most likely\b)/i],
  ["next step in management",               /\b(next step|most appropriate (treatment|pharmacotherapy|management))\b/i],
];
export function task(lead) {
  if (!lead) return "no closing question";
  for (const [name, re] of TASKS) if (re.test(lead)) return name;
  return "other";
}

export function patient(stem) {
  const s = stem.slice(0, 160);
  const out = { kind: "no patient (experiment, study or concept)", sex: null, ageYears: null };
  const age = /\b(\d+)-(year|month|week|day)-old\b/.exec(s);
  if (age) {
    const n = Number(age[1]);
    out.ageYears = age[2] === "year" ? n : age[2] === "month" ? n / 12 : age[2] === "week" ? n / 52 : n / 365;
  } else if (/\bnewborn\b/i.test(s)) out.ageYears = 0;
  if (/\b(woman|girl|female|primigravid|she|her)\b/i.test(s)) out.sex = "female";
  else if (/\b(man|boy|male|he|his)\b/i.test(s)) out.sex = "male";
  if (out.ageYears !== null || out.sex) out.kind = "patient vignette";
  return out;
}
export function ageBand(years) {
  if (years === null) return "not stated";
  if (years < 1) return "infant (<1 y)";
  if (years < 13) return "child (1–12 y)";
  if (years < 18) return "adolescent (13–17 y)";
  if (years < 40) return "young adult (18–39 y)";
  if (years < 65) return "middle-aged adult (40–64 y)";
  return "older adult (65+ y)";
}
export function setting(stem) {
  const s = stem.slice(0, 260);
  if (/emergency department/i.test(s)) return "emergency department";
  if (/\b(hospitalized|is admitted|admitted to the hospital|in the hospital|intensive care|postoperative|inpatient)\b/i.test(s)) return "inpatient";
  if (/\b(office|clinic|physician|health maintenance|well-child|prenatal visit)\b/i.test(s)) return "office / clinic";
  return "not stated / other";
}
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;

// --- the audit ----------------------------------------------------------------

function tally(items, keyOf) {
  const m = new Map();
  for (const it of items) for (const k of [].concat(keyOf(it))) m.set(k, (m.get(k) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([key, n]) => ({ key, n, pct: (100 * n) / items.length }));
}
function againstRanges(items, table, keyOf, multi) {
  return Object.entries(table).filter(([k]) => !k.startsWith("_")).map(([key, row]) => {
    const n = items.filter((it) => (multi ? (keyOf(it) || []).includes(key) : keyOf(it) === key)).length;
    const pct = (100 * n) / items.length;
    return { key, label: row.label || key, n, pct, min: row.min, max: row.max,
             verdict: pct < row.min ? "below" : pct > row.max ? "above" : "in range" };
  });
}
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

export function audit(bank, spec) {
  const N = bank.length;
  const r = { size: N, generatedFrom: "data/questions.js" };

  // PUBLISHED: content tables.
  r.systems = againstRanges(bank, spec.systems, (q) => q.system);
  r.competencies = againstRanges(bank, spec.competencies, (q) => q.competency);
  // An item is TAGGED when it carries the field at all. An empty array is a
  // classification too ("belongs to no published row", as the biostatistics
  // items do), and it stays in the denominator: each published range is a
  // share of all items, not of the items that happen to have a discipline.
  const tagged = bank.filter((q) => Array.isArray(q.disciplines));
  r.disciplines = { tagged: tagged.length, unclassified: tagged.filter((q) => !q.disciplines.length).map((q) => q.id),
                    perItem: tagged.length ? tagged.reduce((n, q) => n + q.disciplines.length, 0) / tagged.length : 0,
                    rows: tagged.length ? againstRanges(tagged, spec.disciplines, (q) => q.disciplines, true) : [] };
  const unknownKeys = (field, table) => bank.filter((q) => !(q[field] in table)).map((q) => q.id);
  r.untagged = { system: unknownKeys("system", spec.systems), competency: unknownKeys("competency", spec.competencies) };

  // PUBLISHED: format rules.
  const fmt = spec.itemFormat;
  r.format = {
    optionCounts: tally(bank, (q) => String(q.options.length)).sort((a, b) => Number(a.key) - Number(b.key)),
    belowMinOptions: bank.filter((q) => q.options.length < fmt.minOptions).map((q) => q.id),
    notSingleKey: bank.filter((q) => q.options.filter((o) => o.label === q.answer).length !== 1).map((q) => q.id),
    withMedia: bank.filter((q) => q.media).length,
    // A drawing is an SVG written by tools/gen-figures.mjs. Anything else is a
    // picture somebody else made, with its source in docs/image-sources.json.
    withDrawing: bank.filter((q) => q.media && /\.svg$/i.test(q.media.src)).length,
    withPicture: bank.filter((q) => q.media && !/\.svg$/i.test(q.media.src)).length,
    withGraph: bank.filter((q) => Array.isArray(q.stemBlocks) && q.stemBlocks.some((b) => b && b.type === "chart")).length,
    arrowTables: bank.filter((q) => Array.isArray(q.optionHeaders) && q.optionHeaders.length).length,
    tabularVignette: bank.filter((q) => /\n/.test(q.stem) || /<table/i.test(q.stem)).length,
    arrowOptions: bank.filter((q) => !q.optionHeaders && q.options.every((o) => /[↑↓]|\b(increased|decreased|no change)\b.*\b(increased|decreased|no change)\b/i.test(o.text))).length,
    numericOptions: bank.filter((q) => q.options.every((o) => /^[<>≤≥~]?\s*[\d.,]+\s*(%|[a-zA-Zµ/]+)?$/.test(o.text.trim()))).length,
  };

  // NBME construction rules that can be checked mechanically.
  const leads = bank.map((q) => ({ q, lead: leadIn(q.stem) }));
  const optLen = (o) => o.text.length;
  const keyIsLongest = bank.filter((q) => { const k = q.options.find((o) => o.label === q.answer); return k && q.options.every((o) => o === k || optLen(o) < optLen(k)); });
  const keyIsShortest = bank.filter((q) => { const k = q.options.find((o) => o.label === q.answer); return k && q.options.every((o) => o === k || optLen(o) > optLen(k)); });
  const keyRatio = bank.map((q) => {
    const k = q.options.find((o) => o.label === q.answer);
    const rest = q.options.filter((o) => o !== k);
    return k && rest.length ? optLen(k) / (rest.reduce((a, o) => a + optLen(o), 0) / rest.length) : 1;
  });
  r.construction = {
    keyLengthRatio: keyRatio.reduce((a, b) => a + b, 0) / N,
    noClosingQuestion: leads.filter((x) => !x.lead).map((x) => x.q.id),
    closingQuestionNotLast: leads.filter((x) => x.lead && !/\?["”]?\s*$/.test(x.q.stem.trim())).map((x) => x.q.id),
    negativeLeadIn: leads.filter((x) => x.lead && /\b(EXCEPT|NOT|LEAST)\b/.test(x.lead)).map((x) => x.q.id),
    whichOfTheFollowing: leads.filter((x) => x.lead && /which of the following/i.test(x.lead)).length,
    keyIsLongest: { n: keyIsLongest.length, pct: (100 * keyIsLongest.length) / N },
    keyIsShortest: { n: keyIsShortest.length, pct: (100 * keyIsShortest.length) / N },
    keyLetters: tally(bank, (q) => q.answer).sort((a, b) => a.key.localeCompare(b.key)),
  };

  // DESCRIPTIVE.
  r.tasks = tally(bank, (q) => task(leadIn(q.stem)));
  r.tasksByCompetency = Object.keys(spec.competencies).filter((k) => !k.startsWith("_")).map((c) => ({
    competency: c, tasks: tally(bank.filter((q) => q.competency === c), (q) => task(leadIn(q.stem))) }));
  r.unclassifiedLeadIns = leads.filter((x) => task(x.lead) === "other").map((x) => x.lead);
  const exactLeads = tally(bank, (q) => leadIn(q.stem) || "(none)");
  r.repeatedLeadIns = exactLeads.filter((e) => e.n > 1);
  const wc = bank.map((q) => words(q.stem)).sort((a, b) => a - b);
  r.stemWords = { min: wc[0], q1: quantile(wc, 0.25), median: quantile(wc, 0.5), q3: quantile(wc, 0.75), max: wc[N - 1],
                  mean: Math.round(wc.reduce((a, b) => a + b, 0) / N) };
  const ow = bank.flatMap((q) => q.options.map((o) => words(o.text))).sort((a, b) => a - b);
  r.optionWords = { median: quantile(ow, 0.5), q3: quantile(ow, 0.75), max: ow[ow.length - 1] };
  const pts = bank.map((q) => patient(q.stem));
  r.vignetteKind = tally(pts, (p) => p.kind);
  const withPatient = pts.filter((p) => p.kind === "patient vignette");
  r.sex = tally(withPatient, (p) => p.sex || "not stated");
  r.age = tally(withPatient, (p) => ageBand(p.ageYears));
  r.setting = tally(bank.filter((q, i) => pts[i].kind === "patient vignette"), (q) => setting(q.stem));
  r.systemByCompetency = r.systems.map((s) => ({ system: s.label,
    cells: Object.keys(spec.competencies).filter((k) => !k.startsWith("_")).map((c) => bank.filter((q) => q.system === s.key && q.competency === c).length) }));

  // Size against a form.
  const form = spec._form.on_or_after_2026_05_14;
  r.formSize = { blocks: form.blocks, perBlock: form.maxItemsPerBlock, perDay: form.blocks * form.maxItemsPerBlock,
                 daysWithoutRepeat: Math.floor(N / (form.blocks * form.maxItemsPerBlock)) };
  return r;
}

// --- rendering ----------------------------------------------------------------

const pct = (x) => x.toFixed(1) + "%";
const table = (head, rows) => ["| " + head.join(" | ") + " |", "|" + head.map(() => "---").join("|") + "|",
  ...rows.map((r) => "| " + r.join(" | ") + " |")].join("\n");
const list = (ids) => (ids.length ? ids.join(", ") : "none");
const dist = (rows) => table(["", "Items", "Share"], rows.map((x) => [x.key, x.n, pct(x.pct)]));

export function render(r, spec, date) {
  const out = [];
  const range = (rows) => table(["", "Items", "Share", "Published range", ""],
    rows.map((x) => [x.label, x.n, pct(x.pct), `${x.min}–${x.max}%`, x.verdict === "in range" ? "in range" : `**${x.verdict}**`]));
  out.push(`# Question bank audit`, "",
    `Generated by \`node tools/audit-bank.mjs --write\` on ${date} from \`data/questions.js\` (${r.size} items). Do not edit by hand; re-run the tool.`, "",
    "Each section says whether it is measured against something the USMLE **publishes** or is **descriptive** (nothing is published, so there is no target to pass or fail). See `docs/STEP1-BLUEPRINT.md` for the published facts and this project's working targets.", "");

  out.push("## 1. Content mix — published", "", "### Organ system", "", range(r.systems), "",
    "### Competency (physician task)", "", range(r.competencies), "", "### Discipline", "");
  if (!r.disciplines.tagged) out.push(`**Not measurable: 0 of ${r.size} items carry a \`disciplines\` tag.** The published discipline table (Pathology ${spec.disciplines.pathology.min}–${spec.disciplines.pathology.max}%, Physiology ${spec.disciplines.physiology.min}–${spec.disciplines.physiology.max}%, …) cannot be checked until items are tagged. Items may carry several.`, "");
  else out.push(`${r.disciplines.tagged} of ${r.size} items are tagged, with ${r.disciplines.perItem.toFixed(2)} disciplines per item on average. An item counts toward every discipline it carries, so the rows sum past 100% as the published table does. ${r.disciplines.unclassified.length} items are classified to no published row (${list(r.disciplines.unclassified)}): the table has no row for biostatistics.`, "", range(r.disciplines.rows), "",
    "The tags are this project's own reading of each item; the USMLE publishes the ranges, not a rule for assigning an item to a row.", "");
  out.push(`Items with a system or competency key the specification does not define: system ${list(r.untagged.system)}; competency ${list(r.untagged.competency)}.`, "");

  out.push("### System × competency", "", table(["System", ...Object.keys(spec.competencies).filter((k) => !k.startsWith("_")).map((k) => spec.competencies[k].label.split(":")[0])],
    r.systemByCompetency.map((x) => [x.system, ...x.cells])), "");

  const f = r.format;
  out.push("## 2. Item format — published", "",
    table(["Published statement", "Bank"], [
      ["One best answer per item", f.notSingleKey.length ? `**${f.notSingleKey.length} items without exactly one keyed option:** ${list(f.notSingleKey)}` : `all ${r.size} items have exactly one keyed option`],
      [`"${spec.itemFormat.minOptions} or more response options"`, f.belowMinOptions.length ? `**below minimum:** ${list(f.belowMinOptions)}` : "no item below the minimum"],
      ["Option counts vary (official samples show 5 and 6)", f.optionCounts.map((x) => `${x.key} options: ${x.n} (${pct(x.pct)})`).join("; ")],
      ['"A portion of the questions involves interpretation of graphic or pictorial materials"', `${f.withMedia} of ${r.size} items (${pct((100 * f.withMedia) / r.size)}) show a figure in the exhibit viewer: ${f.withDrawing} drawings from tools/gen-figures.mjs (tracings, graphs, pedigrees, diagrams) and ${f.withPicture} photographs, radiographs, scans and micrographs from the sources in docs/image-sources.json. ${f.withGraph} more carry an inline graph`],
      ["Options that are combinations of directional changes (the page's own example is a table of arrows)", `${f.arrowTables} option-table items; ${f.arrowOptions} more state such combinations in prose`],
    ]), "",
    `Also counted: ${f.tabularVignette} items whose vignette contains a tabular block (laboratory values set out in lines), and ${f.numericOptions} whose options are all numeric.`, "");

  const c = r.construction;
  out.push("## 3. Construction rules — NBME item-writing guidance", "",
    table(["Rule", "Bank"], [
      ["Ends with a closing question", c.noClosingQuestion.length ? `**missing:** ${list(c.noClosingQuestion)}` : "every item"],
      ["The closing question is the last sentence", c.closingQuestionNotLast.length ? `**not last:** ${list(c.closingQuestionNotLast)}` : "every item"],
      ["No negative closing question (EXCEPT / NOT / LEAST)", c.negativeLeadIn.length ? `**negative:** ${list(c.negativeLeadIn)}` : "none"],
      ['Closed "which of the following" form', `${c.whichOfTheFollowing} of ${r.size}`],
      ["The key is not cued by length", `key is the longest option in ${c.keyIsLongest.n} items (${pct(c.keyIsLongest.pct)}) and the shortest in ${c.keyIsShortest.n} (${pct(c.keyIsShortest.pct)}); chance is about 20% each for five options. On average the key is ${c.keyLengthRatio.toFixed(2)}× the length of its item's other options (1.00 would be no cue)`],
      ["Keyed letters are spread", c.keyLetters.map((x) => `${x.key} ${x.n}`).join(", ")],
    ]), "",
    "Not checkable by machine: cover-the-options and option homogeneity. Those need a reader.", "");

  out.push("## 4. What the closing question asks for — descriptive", "",
    "Classified by pattern from the closing question's wording. Nothing is published about this mix.", "", dist(r.tasks), "");
  for (const row of r.tasksByCompetency) out.push(`- **${spec.competencies[row.competency].label}:** ` + row.tasks.map((t) => `${t.key} ${t.n}`).join("; "));
  out.push("");
  if (r.unclassifiedLeadIns.length) out.push("Unclassified closing questions:", "", ...r.unclassifiedLeadIns.map((l) => `- ${l}`), "");
  out.push("Closing questions used verbatim more than once:", "", ...(r.repeatedLeadIns.length ? r.repeatedLeadIns.map((l) => `- ${l.n}× ${l.key}`) : ["- none"]), "");

  out.push("## 5. Vignettes — descriptive", "",
    `Stem length in words: minimum ${r.stemWords.min}, lower quartile ${r.stemWords.q1}, median ${r.stemWords.median}, upper quartile ${r.stemWords.q3}, maximum ${r.stemWords.max} (mean ${r.stemWords.mean}). Option length in words: median ${r.optionWords.median}, upper quartile ${r.optionWords.q3}, maximum ${r.optionWords.max}.`, "",
    "### Kind", "", dist(r.vignetteKind), "", "### Patient sex (patient vignettes)", "", dist(r.sex), "",
    "### Patient age (patient vignettes)", "", dist(r.age), "", "### Care setting (patient vignettes)", "", dist(r.setting), "");

  const z = r.formSize;
  out.push("## 6. Size", "",
    `A simulated exam day is ${z.blocks} blocks of up to ${z.perBlock} items: ${z.perDay} items. The bank holds ${r.size}, enough for ${z.daysWithoutRepeat} complete day${z.daysWithoutRepeat === 1 ? "" : "s"} without repeating an item.`, "");
  return out.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const spec = loadSpec();
  const report = audit(loadBank(), spec);
  if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
  else {
    const md = render(report, spec, new Date().toISOString().slice(0, 10));
    if (process.argv.includes("--write")) { writeFileSync(path.join(root, "docs/BANK-AUDIT.md"), md + "\n"); console.error("wrote docs/BANK-AUDIT.md"); }
    console.log(md);
  }
}
