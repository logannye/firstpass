// Gates data/questions.js's content mix against the published USMLE Step 1
// test specifications in reference/step1-specifications.json.
//
// The first 3,004 items use Hamilton apportionment over published midpoints.
// The subsequent 1,000 assignments follow a prospectively approved plan for
// underrepresented topics and reasoning tasks. Every released assignment is
// checked by ID as well as against the published whole-bank ranges.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadRecord } from '../../tools/right-answers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SPEC = JSON.parse(readFileSync(join(root, 'reference/step1-specifications.json'), 'utf8'));

// data/questions.js is a browser file (`window.STEP1_QUESTIONS = ...`), not a
// module. Evaluate it against a stand-in `window` so this gate reads the
// SHIPPED file rather than a copy of it.
function loadQuestions() {
  const src = readFileSync(join(root, 'data/questions.js'), 'utf8');
  const win = {};
  new Function('window', src)(win);
  return win.STEP1_QUESTIONS;
}

const QUESTIONS = loadQuestions();

const keysOf = (table) => Object.keys(table).filter((k) => !k.startsWith('_'));

// Largest-remainder (Hamilton) apportionment of `n` seats over the midpoints
// of each range. Ties in the fractional remainder are broken by key name so
// the result is deterministic.
function apportion(table, n) {
  const keys = keysOf(table);
  const mid = Object.fromEntries(keys.map((k) => [k, (table[k].min + table[k].max) / 2]));
  const total = keys.reduce((s, k) => s + mid[k], 0);
  const quota = Object.fromEntries(keys.map((k) => [k, (mid[k] * n) / total]));
  const seats = Object.fromEntries(keys.map((k) => [k, Math.floor(quota[k])]));
  let left = n - keys.reduce((s, k) => s + seats[k], 0);
  const order = [...keys].sort((a, b) =>
    (quota[b] - seats[b]) - (quota[a] - seats[a]) || a.localeCompare(b));
  for (const k of order.slice(0, left)) seats[k] += 1;
  return seats;
}

// Every Social Sciences item is a Communication item, and every Biostatistics
// item is a Practice-based Learning item (studyblock.test.mjs checks both
// pairings item by item). Independent rounding can give a pair different
// counts. In that case only the split between the two clinical tasks is free.
function bankApportionment(n) {
  const system = apportion(SPEC.systems, n);
  const competency = apportion(SPEC.competencies, n);
  const communication = system['social-sciences'];
  const practiceBasedLearning = system['biostat-epi'];
  if (competency.communication === communication &&
      competency['practice-based-learning'] === practiceBasedLearning) {
    return { system, competency };
  }

  const clinical = {
    'medical-knowledge': SPEC.competencies['medical-knowledge'],
    'patient-care-diagnosis': SPEC.competencies['patient-care-diagnosis'],
  };
  return {
    system,
    competency: {
      ...apportion(clinical, n - communication - practiceBasedLearning),
      communication,
      'practice-based-learning': practiceBasedLearning,
    },
  };
}

const countBy = (field, items = QUESTIONS) => items.reduce((acc, q) => {
  acc[q[field]] = (acc[q[field]] || 0) + 1;
  return acc;
}, {});

// The bank, not a block. js/blockplan.js draws blocks of 10/20/30/40 from it;
// what is asserted here is that the BANK itself is proportioned, so that every
// draw starts from a conformant population.
test('the bank is 8000 items', () => {
  assert.equal(QUESTIONS.length, 8000);
});

// Every system must hold enough items to fill its seats in the largest block,
// or blockplan.plan() cannot build one at all.
test('every system holds enough items for the largest block', () => {
  const counts = countBy('system');
  const seats = apportion(SPEC.systems, 40);
  for (const k of keysOf(SPEC.systems)) {
    assert.ok((counts[k] || 0) >= seats[k],
      `${k}: bank has ${counts[k] || 0}, a 40-item block needs ${seats[k]}`);
  }
});

test('every item is well formed and uniquely identified', () => {
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(q.id, 'every item needs an id');
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(q.stem && q.stem.length > 80, `${q.id}: stem is too short to be a vignette`);
    // The published format is "four or more response options"
    // (reference/step1-specifications.json `itemFormat`); nothing publishes a
    // ceiling, and ten is this bank's own.
    assert.ok(q.options.length >= SPEC.itemFormat.minOptions && q.options.length <= 10,
      `${q.id}: ${q.options.length} options; the published minimum is ${SPEC.itemFormat.minOptions}`);
    assert.deepEqual(q.options.map((o) => o.label), [...'ABCDEFGHIJ'].slice(0, q.options.length), `${q.id}: option labels`);
    assert.ok(q.options.some((o) => o.label === q.answer), `${q.id}: answer ${q.answer} is not an option`);
    for (const o of q.options) {
      assert.ok(o.text && o.text.trim().length > 0, `${q.id}: option ${o.label} is empty`);
    }
  }
});

// Every item was five options until 2026-11; a bank that drifts back to one
// count teaches that the count carries no information, which on the real exam
// it does not either, but for the opposite reason.
test('the number of options is not uniform', () => {
  const by = QUESTIONS.reduce((a, q) => { a[q.options.length] = (a[q.options.length] || 0) + 1; return a; }, {});
  const four = by[4] || 0;
  const six = Object.entries(by).filter(([n]) => Number(n) >= 6).reduce((s, [, c]) => s + c, 0);
  assert.ok(four >= QUESTIONS.length * 0.05, `only ${four} four-option items`);
  assert.ok(six >= QUESTIONS.length * 0.10, `only ${six} items with six or more options`);
  assert.ok((by[5] || 0) >= QUESTIONS.length * 0.5, 'five options should remain the commonest count');
});

// Options that are combinations of changes carry their column headings on the
// item and one cell per heading on every option.
test('arrow-table items are internally consistent', () => {
  const tables = QUESTIONS.filter((q) => q.optionHeaders);
  assert.ok(tables.length >= 3, `only ${tables.length} arrow-table items`);
  for (const q of tables) {
    assert.ok(q.optionHeaders.length >= 2, `${q.id}: a table needs at least two columns`);
    const seen = new Set();
    for (const o of q.options) {
      assert.ok(Array.isArray(o.cells) && o.cells.length === q.optionHeaders.length,
        `${q.id} ${o.label}: needs one cell per heading`);
      assert.equal(o.text, o.cells.join(', '), `${q.id} ${o.label}: text must restate the cells`);
      assert.ok(!seen.has(o.text), `${q.id}: two options are the same combination`);
      seen.add(o.text);
    }
  }
  for (const q of QUESTIONS.filter((x) => !x.optionHeaders)) {
    assert.ok(q.options.every((o) => !o.cells), `${q.id}: cells without optionHeaders`);
  }
});

// The published discipline table is not a partition (items are classified to
// several rows and the rows sum past 100%), so there is no apportionment to
// recompute. What can be checked: every tag is a published row, every item
// outside biostatistics has at least one, and each row's share of the bank is
// inside its published range, EXCEPT the rows listed in KNOWN_SHORT, which are
// recorded as open gaps in docs/BANK-AUDIT.md rather than hidden by loosening
// the range. A row leaving that list is a pass; a new row entering it fails.
const KNOWN_SHORT = [];

test('every item is tagged with published disciplines', () => {
  const rows = new Set(keysOf(SPEC.disciplines));
  for (const q of QUESTIONS) {
    assert.ok(Array.isArray(q.disciplines), `${q.id}: no disciplines array`);
    assert.equal(new Set(q.disciplines).size, q.disciplines.length, `${q.id}: repeated discipline`);
    for (const d of q.disciplines) assert.ok(rows.has(d), `${q.id}: unknown discipline "${d}"`);
    if (q.system !== 'biostat-epi') assert.ok(q.disciplines.length >= 1, `${q.id}: no discipline`);
    assert.ok(q.disciplines.length <= 3, `${q.id}: more than three disciplines is tagging, not classifying`);
  }
});

test("every discipline's share falls inside its published range, except the recorded gaps", () => {
  const out = [];
  for (const k of keysOf(SPEC.disciplines)) {
    const n = QUESTIONS.filter((q) => q.disciplines.includes(k)).length;
    const pct = (100 * n) / QUESTIONS.length;
    if (pct < SPEC.disciplines[k].min || pct > SPEC.disciplines[k].max) out.push(k);
  }
  assert.deepEqual(out, KNOWN_SHORT,
    `disciplines outside their published range: ${out.join(', ') || 'none'}; recorded gaps: ${KNOWN_SHORT.join(', ')}`);
});

test('every item carries a system and competency key the specification defines', () => {
  const systems = new Set(keysOf(SPEC.systems));
  const competencies = new Set(keysOf(SPEC.competencies));
  for (const q of QUESTIONS) {
    assert.ok(systems.has(q.system), `${q.id}: unknown system "${q.system}"`);
    assert.ok(competencies.has(q.competency), `${q.id}: unknown competency "${q.competency}"`);
  }
});

const expansion = JSON.parse(readFileSync(join(root, 'reference/step1-expansion-4004.json'), 'utf8'));
const baselineQuestions = QUESTIONS.slice(0, expansion.baseline);
const baselineTargets = bankApportionment(expansion.baseline);

test('every released expansion item follows its commissioned system and competency', () => {
  assert.equal(expansion.baseline, 3004);
  assert.equal(expansion.assignments.length, 1000);
  assert.equal(expansion.packetSize, 40);
  for (const [i, slot] of expansion.assignments.entries()) {
    assert.equal(slot.id, 'q' + (expansion.baseline + i + 1));
    assert.ok(SPEC.systems[slot.system] && SPEC.competencies[slot.competency] && slot.topicFamily);
  }
  const released = QUESTIONS.slice(expansion.baseline, expansion.baseline + expansion.assignments.length);
  assert.equal(released.length % expansion.packetSize, 0);
  assert.ok(released.length <= expansion.assignments.length);
  for (const [i, q] of released.entries()) {
    const slot = expansion.assignments[i];
    assert.deepEqual([q.id, q.system, q.competency], [expansion.supersessions[slot.id] ?? slot.id, slot.system, slot.competency], q.id);
  }
});
for (const [dimension, table, field] of [
  ['system', SPEC.systems, 'system'],
  ['competency', SPEC.competencies, 'competency'],
]) {
  test(`every ${dimension}'s share falls inside its published range`, () => {
    const counts = countBy(field);
    const n = QUESTIONS.length;
    const failures = [];
    for (const k of keysOf(table)) {
      const c = counts[k] || 0;
      const pct = (100 * c) / n;
      if (pct < table[k].min || pct > table[k].max) {
        failures.push(`${k}: ${c}/${n} = ${pct.toFixed(1)}%, published range ${table[k].min}-${table[k].max}%`);
      }
    }
    assert.deepEqual(failures, [], `out of range:\n  ${failures.join('\n  ')}`);
  });

  test(`the baseline ${dimension} counts equal the apportionment of ${expansion.baseline} over the published midpoints`, () => {
    const counts = countBy(field, baselineQuestions);
    const want = baselineTargets[dimension];
    for (const k of keysOf(table)) {
      assert.equal(counts[k] || 0, want[k],
        `${k}: file has ${counts[k] || 0}, apportionment of the published range says ${want[k]}`);
    }
  });

  // Without this, a specification table that lost a row (or a question file
  // that never used one) would still satisfy both checks above for the rows
  // that remain.
  test(`every ${dimension} in the specification is actually represented`, () => {
    const counts = countBy(field);
    for (const k of keysOf(table)) {
      assert.ok((counts[k] || 0) > 0, `no item is tagged ${k}`);
    }
  });
}

// The apportionment check is only meaningful if apportion() is not simply
// returning whatever it is compared against. Pin it to a case computed by
// hand: three equal-midpoint categories over 10 seats must give 4/3/3, with
// the extra seat going to the alphabetically first on a remainder tie.
test('apportion() is a real largest-remainder calculation', () => {
  const flat = { bb: { min: 10, max: 30 }, aa: { min: 10, max: 30 }, cc: { min: 10, max: 30 } };
  assert.deepEqual(apportion(flat, 10), { aa: 4, bb: 3, cc: 3 });
  assert.deepEqual(apportion(flat, 9), { aa: 3, bb: 3, cc: 3 });
  const skewed = { big: { min: 70, max: 90 }, small: { min: 10, max: 30 } };
  assert.deepEqual(apportion(skewed, 10), { big: 8, small: 2 });
});

test('bank targets preserve independent counts at 804 and reconcile paired rows at 844', () => {
  assert.deepEqual(bankApportionment(804).competency, {
    'medical-knowledge': 523, 'patient-care-diagnosis': 181, communication: 60, 'practice-based-learning': 40,
  });
  const { system, competency } = bankApportionment(844);
  assert.equal(apportion(SPEC.competencies, 844).communication, 63);
  assert.equal(system['social-sciences'], 62);
  assert.equal(system['biostat-epi'], 42);
  assert.deepEqual(competency, {
    'medical-knowledge': 550, 'patient-care-diagnosis': 190, communication: 62, 'practice-based-learning': 42,
  });
});

// README.md and data/questions.js's own header both print the mix as a table.
// A hand-typed table is a claim about computed data, and it goes stale in
// silence: someone re-tags an item, the gates above still pass because the
// apportionment still holds, and the documentation now says something the
// file no longer does. So the prose gets checked against the count too.
const DOCS = [
  ['README.md', readFileSync(join(root, 'README.md'), 'utf8')],
  ['data/questions.js', readFileSync(join(root, 'data/questions.js'), 'utf8')],
];

for (const [dimension, table, field] of [
  ['system', SPEC.systems, 'system'],
  ['competency', SPEC.competencies, 'competency'],
]) {
  for (const [docName, doc] of DOCS) {
    test(`${docName} states the right count for every ${dimension}`, () => {
      const counts = countBy(field);
      const wrong = [];
      for (const k of keysOf(table)) {
        const label = table[k].label;
        // Anchored at a table-cell boundary, not a bare substring match.
        // "Communication and Interpersonal Skills" is a SUFFIX of the system
        // label "Social Sciences: Communication and Interpersonal Skills",
        // and both happen to have the same count — a substring match found
        // the systems row and passed for the wrong reason.
        const cell = new RegExp('(^\\|\\s*|^//\\s+)' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s)');
        const line = doc.split('\n').find((l) => cell.test(l));
        if (!line) { wrong.push(`${label}: no table row names it`); continue; }
        // First integer after the label is the count in both formats.
        const m = line.slice(line.indexOf(label) + label.length).match(/\d+/);
        if (!m) { wrong.push(`${label}: no count on its line`); continue; }
        if (Number(m[0]) !== counts[k]) {
          wrong.push(`${label}: doc says ${m[0]}, file has ${counts[k]}`);
        }
      }
      assert.deepEqual(wrong, [], `stale documentation:\n  ${wrong.join('\n  ')}`);
    });
  }
}

// --- no two items testing the same thing ------------------------------------
//
// At 120 items written over a short span, the likeliest defect is not a wrong
// answer — it is two items testing one fact in different words. That is
// invisible in review (nobody reads 120 stems side by side) and obvious to a
// reader who draws both into one block.

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

test('no two items in the same system share a keyed answer', () => {
  const seen = new Map();
  const clashes = [];
  for (const q of QUESTIONS) {
    const answer = q.options.find((o) => o.label === q.answer);
    // An arrow-table key is only arrows, which norm() erases, and the same
    // arrows under different column headings are different facts. Such an
    // item is identified by its headings plus its raw cells instead.
    const identity = q.optionHeaders
      ? `${q.optionHeaders.map(norm).join('/')}=${answer.text}`
      : norm(answer.text);
    const key = `${q.system}|${identity}`;
    if (seen.has(key)) clashes.push(`${seen.get(key)} and ${q.id}: "${answer.text}" (${q.system})`);
    seen.set(key, q.id);
  }
  assert.deepEqual(clashes, [], `duplicate keyed answers:\n  ${clashes.join('\n  ')}`);
});

// Shared BOILERPLATE is correct here and must not be flagged: "which of the
// following is the most likely diagnosis" and "comes to the emergency
// department because of" are the exam's own scaffolding, and every item is
// supposed to use it. A word-run check flags exactly that and nothing else —
// the first version of this test reported five such runs and zero real
// duplicates.
//
// What actually distinguishes two items is their RARE words. Rarity is
// computed from this bank, not from a hand-written stoplist: a word carried by
// at most three stems is doing content work, and two items sharing a pile of
// them are testing the same thing.
test('no two items overlap heavily in their content-bearing words', () => {
  const docFreq = new Map();
  const wordsOf = (q) => new Set(norm(q.stem).split(' ').filter((x) => x.length > 3));
  const sets = QUESTIONS.map((q) => ({ id: q.id, words: wordsOf(q) }));
  for (const { words } of sets) for (const w of words) docFreq.set(w, (docFreq.get(w) || 0) + 1);

  const rare = sets.map(({ id, words }) => ({
    id, rare: new Set([...words].filter((w) => docFreq.get(w) <= 3)),
  }));

  const pairs = [];
  for (let i = 0; i < rare.length; i++) {
    for (let j = i + 1; j < rare.length; j++) {
      const shared = [...rare[i].rare].filter((w) => rare[j].rare.has(w));
      if (shared.length >= 8) {
        pairs.push(`${rare[i].id} and ${rare[j].id} share ${shared.length}: ${shared.slice(0, 8).join(', ')}`);
      }
    }
  }
  assert.deepEqual(pairs, [], `items appear to test the same material:\n  ${pairs.join('\n  ')}`);
});

// The threshold above is only meaningful if it is well clear of what
// independently written items actually share. Report the real maximum so a
// later reader can see the headroom rather than trust the number 8.
test('the rare-word overlap threshold has real headroom', () => {
  const docFreq = new Map();
  const sets = QUESTIONS.map((q) => new Set(norm(q.stem).split(' ').filter((x) => x.length > 3)));
  for (const words of sets) for (const w of words) docFreq.set(w, (docFreq.get(w) || 0) + 1);
  const rare = sets.map((words) => new Set([...words].filter((w) => docFreq.get(w) <= 3)));
  let max = 0;
  for (let i = 0; i < rare.length; i++) {
    for (let j = i + 1; j < rare.length; j++) {
      max = Math.max(max, [...rare[i]].filter((w) => rare[j].has(w)).length);
    }
  }
  assert.ok(max < 8, `the closest pair already shares ${max} rare words — the gate has no headroom left`);
  console.log(`    rare-word overlap: worst pair shares ${max}, gate fires at 8`);
});

// The real exam orders options alphabetically (or numerically, where they are
// numbers), which is what makes the position of the correct answer arbitrary
// rather than a choice the item writer makes.
test('options are ordered alphabetically, or numerically where numeric', () => {
  const wrong = [];
  for (const q of QUESTIONS) {
    if (q.optionHeaders) continue;                             // arrow tables keep a logical order
    const texts = q.options.map((o) => o.text);
    if (texts.every((t) => /^[-−]?\d/.test(t))) continue;      // numeric options keep numeric order
    // The official sample items order options by their first letter: a leading
    // numeral or Greek letter is skipped ("5α-Reductase" files under R), and
    // numbers inside an option compare as numbers ("Interleukin-4" before
    // "Interleukin-12"). Ties fall back to the whole text.
    const strip = (t) => t.replace(/^[^A-Za-z]+/, '');
    const nat = (a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), 'en', { numeric: true });
    const sorted = [...texts].sort((a, b) => nat(strip(a), strip(b)) || nat(a, b));
    if (texts.join('|') !== sorted.join('|')) wrong.push(q.id);
  }
  assert.deepEqual(wrong, [], `options not in alphabetical order: ${wrong.join(', ')}`);
});

test('no item repeats an option within itself', () => {
  const bad = [];
  for (const q of QUESTIONS) {
    // norm() drops everything but letters and digits, which would make every
    // row of an arrow table identical, and would make −0.9 and 0.9 the same
    // number; arrow tables and all-numeric options are compared as written.
    const numeric = q.options.every((o) => /^[-−]?\d/.test(o.text));
    const texts = q.options.map((o) => (q.optionHeaders || numeric ? o.text : norm(o.text)));
    if (new Set(texts).size !== texts.length) bad.push(q.id);
  }
  assert.deepEqual(bad, [], `items with a duplicated option: ${bad.join(', ')}`);
});

// A bank whose keyed answers clustered on one letter would let a reader score
// above chance without reading anything.
test('keyed answers are spread across the option letters', () => {
  const counts = countBy('answer');
  // Letters past E exist only on the longer items, so they are held to what
  // those items would give by chance rather than to a fifth of the bank.
  const expectedF = QUESTIONS.reduce((s, q) => s + Math.max(0, q.options.length - 5) / q.options.length, 0);
  const past = Object.entries(counts).filter(([l]) => l > 'E').reduce((s, [, c]) => s + c, 0);
  assert.ok(past >= 1 && past <= Math.ceil(expectedF * 2.5),
    `${past} keys fall past E; chance over the longer items would give about ${expectedF.toFixed(1)}`);
  for (const letter of ['A', 'B', 'C', 'D', 'E']) {
    const n = counts[letter] || 0;
    assert.ok(n >= QUESTIONS.length * 0.12 && n <= QUESTIONS.length * 0.30,
      `answer ${letter} is keyed ${n} times in ${QUESTIONS.length} items ` +
      `(${(100 * n / QUESTIONS.length).toFixed(1)}%) — under alphabetical ordering the ` +
      `correct answer's position is arbitrary, so each letter should carry roughly a fifth. ` +
      `A bank that under-uses a letter teaches a heuristic the real exam does not reward.`);
  }
});

// "Pick the longest option" must not be a strategy. With mostly five options
// the key would be the longest about one time in five by chance; in the bank
// as first written it was the longest in 48 of 120 items (40%).
test('the keyed answer is not cued by being the longest option', () => {
  const plain = QUESTIONS.filter((q) => !q.optionHeaders);
  const len = (q) => q.options.find((o) => o.label === q.answer).text.length;
  const longest = plain.filter((q) => q.options.every((o) => o.label === q.answer || o.text.length < len(q)));
  const chance = plain.reduce((s, q) => s + 1 / q.options.length, 0);
  assert.ok(longest.length <= chance * 1.25,
    `key is the longest option in ${longest.length} of ${plain.length} items; chance is about ${chance.toFixed(0)}`);
  assert.ok(longest.length >= chance * 0.3,
    `key is the longest option in only ${longest.length} items; never-the-longest is a cue too`);
});

// An item whose stem already contains its keyed answer tests reading, not
// medicine. Three of the first 120 did — q41 named the finding it then asked
// for, q99 reported the very analyte it asked the reader to name — and none of
// the structural checks above could see it.
test('no stem gives away its own keyed answer', () => {
  const cued = [];
  for (const q of QUESTIONS) {
    const answer = q.options.find((o) => o.label === q.answer).text;
    const core = norm(answer).replace(/^(the|a|an) /, '');
    // Short answers ("Gout", "Type III") legitimately recur in a stem's
    // differential or units; only a substantial phrase is a real giveaway.
    if (core.length > 14 && norm(q.stem).includes(core)) cued.push(`${q.id}: "${answer}"`);
  }
  assert.deepEqual(cued, [], `stems containing their own answer:\n  ${cued.join('\n  ')}`);
});

// ---------------------------------------------------------------------------
// Database drift
// ---------------------------------------------------------------------------
// data/questions.js stays the CANONICAL bank; Postgres is derived from it via
// tools/seed-items.mjs. That is what keeps every apportionment gate above
// meaningful — they gate the seed. The tests below gate that the database
// still matches the seed, so the gates above cannot quietly stop describing
// what the application actually serves.

const DB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const DB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dbSkip = !(DB_URL && DB_KEY) && 'Supabase env not set';

const dbRead = async (path) => {
  const res = await fetch(`${DB_URL}/rest/v1/${path}`, {
    headers: { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}` },
  });
  assert.equal(res.status, 200, `${path} query failed: ${res.status}`);
  return res.json();
};

// Production may cap a response below the bank size. Walk the same stable
// primary-key order for live and retired items, including a final empty page.
const dbIdsAfter = async (columns, status) => {
  const rows = [];
  let after = '';
  for (;;) {
    const filter = after ? '&id=gt.' + encodeURIComponent(after) : '';
    const page = await dbRead('items?select=' + columns + '&status=eq.' + status + '&order=id&limit=500' + filter);
    if (!page.length) return rows;
    for (const row of page) {
      assert.ok(row.id > after, 'item pagination must advance in key order');
      after = row.id;
      rows.push(row);
    }
  }
};

test('the database bank matches data/questions.js exactly', { skip: dbSkip }, async () => {
  const rows = await dbIdsAfter('id,system,competency,answer', 'live');
  assert.equal(rows.length, QUESTIONS.length,
    `db has ${rows.length} live items, file has ${QUESTIONS.length}`);

  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  for (const q of QUESTIONS) {
    const r = byId[q.id];
    assert.ok(r, `item ${q.id} is in the file but not the database`);
    assert.equal(r.system, q.system, `${q.id} system drifted`);
    assert.equal(r.competency, q.competency, `${q.id} competency drifted`);
    assert.equal(r.answer, q.answer, `${q.id} ANSWER KEY drifted`);
  }
});

// A question taken out of the bank keeps its row, marked retired, and no row
// is retired any other way (README.md, "Editing a question that is live").
// data/right-answers.json lists the retired ids and tools/seed-items.mjs marks
// them; this holds the database to that list.
test("the database's retired items are exactly the ids the record retires", { skip: dbSkip }, async () => {
  const inDatabase = (await dbIdsAfter('id', 'retired')).map((r) => r.id).sort();
  const inRecord = loadRecord().retired.map((r) => r.id).sort();
  assert.deepEqual(inDatabase, inRecord,
    `retired in the database: ${inDatabase.join(', ') || 'none'}; ` +
    `listed as retired in data/right-answers.json: ${inRecord.join(', ') || 'none'}`);
});

test('the systems and competencies tables equal the specification exactly', { skip: dbSkip }, async () => {
  for (const dim of ['systems', 'competencies']) {
    const dbKeys = (await dbRead(`${dim}?select=key&order=key`)).map((r) => r.key).sort();
    const specKeys = keysOf(SPEC[dim]).sort();
    assert.deepEqual(dbKeys, specKeys,
      `${dim} has drifted from the specification\n  db:   ${dbKeys}\n  spec: ${specKeys}`);
  }
});

test('the commissioned supersessions preserve original recordings and use distinct live numbers', () => {
  const prescribed = {"q3007":"q4005","q3028":"q4006","q3031":"q4007","q3037":"q4008","q3066":"q4009","q3522":"q4010","q3044":"q4011","q3071":"q4012","q3144":"q4013","q3188":"q4014","q3355":"q4015","q3391":"q4016","q3441":"q4017","q3464":"q4018","q3431":"q4019","q3311":"q4020","q3510":"q4021","q3426":"q4022","q3392":"q4023","q3350":"q4024","q3047":"q4025","q3061":"q4026"};
  assert.deepEqual(expansion.supersessions, prescribed);
  const record = loadRecord();
  const active = new Set(QUESTIONS.map(q => q.id));
  const retired = new Set(record.retired.map(r => r.id));
  for (const [oldId, newId] of Object.entries(prescribed)) {
    assert.ok(retired.has(oldId) && !active.has(oldId));
    assert.ok(!retired.has(newId) && active.has(newId));
    assert.ok(Object.hasOwn(record.first, oldId) && Object.hasOwn(record.first, newId));
  }
});

const furtherExpansion = JSON.parse(readFileSync(join(root, 'reference/step1-expansion-5000.json'), 'utf8'));

test('the next 996 commissioned questions preserve historical IDs and match the published plan', () => {
  const plan = furtherExpansion;
  assert.equal(plan.baseline, 4004);
  assert.equal(plan.baselineHighestRecordedId, 4026);
  assert.equal(plan.assignments.length, 996);
  assert.equal(plan.finalActive, 5000);
  assert.equal(plan.packetSize, 40);
  assert.equal(plan.lastPacketSize, 36);
  for (const [i, slot] of plan.assignments.entries()) {
    assert.equal(slot.id, 'q' + (plan.baselineHighestRecordedId + i + 1));
    assert.ok(SPEC.systems[slot.system] && SPEC.competencies[slot.competency] && slot.topicFamily);
  }
  const released = QUESTIONS.slice(plan.baseline, plan.finalActive);
  assert.ok(released.length > 0 && released.length <= plan.assignments.length);
  assert.ok(released.length % plan.packetSize === 0 || released.length === plan.assignments.length);
  for (const [i, q] of released.entries()) {
    const slot = plan.assignments[i];
    assert.deepEqual([q.id, q.system, q.competency], [plan.supersessions[slot.id] ?? slot.id, slot.system, slot.competency], q.id);
  }
});

test('the second expansion successors retain their predecessors in historical records', () => {
  const prescribed = {"q4126":"q5023"};
  assert.deepEqual(furtherExpansion.supersessions, prescribed);
  const record = loadRecord();
  const active = new Set(QUESTIONS.map(q => q.id));
  const retired = new Set(record.retired.map(r => r.id));
  for (const [oldId, newId] of Object.entries(prescribed)) {
    assert.ok(retired.has(oldId) && !active.has(oldId));
    assert.ok(!retired.has(newId) && active.has(newId));
    assert.ok(Object.hasOwn(record.first, oldId) && Object.hasOwn(record.first, newId));
  }
});

const sixThousandPlan = JSON.parse(readFileSync(join(root, 'reference/step1-expansion-6000.json'), 'utf8'));

test('the 5,000 to 6,000 expansion releases original slots in complete batches', () => {
  const plan = sixThousandPlan;
  assert.equal(plan.baseline, 5000);
  assert.equal(plan.baselineHighestRecordedId, 5023);
  assert.equal(plan.finalActive, 6000);
  assert.equal(plan.packetSize, 40);
  assert.equal(plan.assignments.length, plan.finalActive - plan.baseline);
  for (const [i, slot] of plan.assignments.entries()) {
    assert.equal(slot.id, 'q' + (plan.baselineHighestRecordedId + i + 1));
    assert.ok(SPEC.systems[slot.system] && SPEC.competencies[slot.competency] && slot.topicFamily);
  }
  const released = QUESTIONS.slice(plan.baseline, plan.finalActive);
  assert.ok(released.length > 0 && released.length <= plan.assignments.length);
  assert.equal(released.length % plan.packetSize, 0);
  for (const [i, q] of released.entries()) {
    const slot = plan.assignments[i];
    assert.deepEqual([q.id, q.system, q.competency], [slot.id, slot.system, slot.competency], q.id);
  }
});

const sevenThousandPlan = JSON.parse(readFileSync(join(root, 'reference/step1-expansion-7000.json'), 'utf8'));

test('the 6,000 to 7,000 expansion follows the commissioned system and physician task in each 40-item release', () => {
  const plan = sevenThousandPlan;
  assert.equal(plan.baseline, 6000);
  assert.equal(plan.baselineHighestRecordedId, 6023);
  assert.equal(plan.finalActive, 7000);
  assert.equal(plan.packetSize, 40);
  assert.equal(plan.assignments.length, plan.finalActive - plan.baseline);
  for (const [i, slot] of plan.assignments.entries()) {
    assert.equal(slot.id, 'q' + (plan.baselineHighestRecordedId + i + 1));
    assert.ok(SPEC.systems[slot.system] && SPEC.competencies[slot.competency]);
    assert.ok(slot.topicFamily && slot.targetDecision);
  }
  const released = QUESTIONS.slice(plan.baseline, plan.finalActive);
  assert.ok(released.length > 0 && released.length <= plan.assignments.length);
  assert.equal(released.length % plan.packetSize, 0);
  for (const [i, q] of released.entries()) {
    const slot = plan.assignments[i];
    assert.deepEqual([q.id, q.system, q.competency], [slot.id, slot.system, slot.competency], q.id);
  }
});

test('the 7,000 to 8,000 expansion follows its reviewed system and physician-task assignments', () => {
  const plan = JSON.parse(readFileSync(join(root, 'reference/step1-expansion-8000.json'), 'utf8'));
  assert.equal(plan.baseline, 7000);
  assert.equal(plan.baselineHighestRecordedId, 7023);
  assert.equal(plan.finalActive, 8000);
  assert.equal(plan.packetSize, 40);
  assert.match(plan.verifiedMilestoneSHA256, /^[a-f0-9]{64}$/);
  assert.match(plan.manualMilestoneReviewSHA256, /^[a-f0-9]{64}$/);
  assert.equal(plan.assignments.length, plan.finalActive - plan.baseline);
  for (const [i, slot] of plan.assignments.entries()) {
    assert.equal(slot.id, 'q' + (plan.baselineHighestRecordedId + i + 1));
    assert.ok(SPEC.systems[slot.system] && SPEC.competencies[slot.competency]);
    assert.ok(slot.topicFamily && slot.targetDecision && slot.firstAidPagesToCheck.length);
  }
  const released = QUESTIONS.slice(plan.baseline, plan.finalActive);
  assert.ok(released.length > 0 && released.length <= plan.assignments.length);
  assert.equal(released.length % plan.packetSize, 0);
  for (const [i, q] of released.entries()) {
    const slot = plan.assignments[i];
    assert.deepEqual([q.id, q.system, q.competency], [slot.id, slot.system, slot.competency], q.id);
  }
});
