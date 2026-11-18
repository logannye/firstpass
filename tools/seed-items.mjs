// One-way sync: data/questions.js -> Postgres. Idempotent; safe to re-run.
// The file is the source of truth. Never edit items in the database directly:
// test/unit/questions.test.mjs asserts the two agree and will fail loudly.
//
// A stored answer is a letter, compared with today's key, and this tool is
// what changes today's key. So it sends nothing while the bank disagrees with
// the record of right answers (data/right-answers.json; the rule is in
// README.md, "Editing a question that is live"). A question that has left the
// bank keeps its row: after the bank is written, the ids the record retires
// are marked `retired`, and a live row that nothing explains is an error.
//
// Run:  node --env-file-if-exists=.env.local tools/seed-items.mjs
//       --bank <file> and --record <file> name another bank and another record
//       (test/unit/seed-items.test.mjs runs it on its own, against its own server).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { checkRightAnswers, planRetirement, loadBank, loadRecord } from './right-answers.mjs';
import { loadExplanations, validateManifest, MANIFEST } from './approved-explanations.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL_ || !KEY) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)');
  process.exit(1);
}

function stop(...lines) {
  for (const line of lines) console.error(line);
  process.exit(1);
}

// An argument this does not know is an error, not something to skip: a
// mistyped --bank would otherwise send the real bank.
const files = { bank: join(root, 'data/questions.js'), record: join(root, 'data/right-answers.json'), explanations: fileURLToPath(MANIFEST) };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const name = args[i].startsWith('--') ? args[i].slice(2) : '';
  if (!Object.hasOwn(files, name) || args[i + 1] === undefined) {
    stop('Usage: node tools/seed-items.mjs [--bank <file>] [--record <file>] [--explanations <file>]');
  }
  files[name] = resolve(args[i + 1]);
}

// A live row needs its approved, revision-bound explanation. Validate the whole
// release and its answer record before sending the first request.
let bank;
let record;
let explanations;
try {
  bank = loadBank(files.bank);
  record = loadRecord(files.record);
  explanations = validateManifest(bank, loadExplanations(files.explanations), true);
} catch (e) {
  stop(e.message, 'Nothing was sent to the database.');
}
const problems = checkRightAnswers({ bank, record });
if (problems.length) {
  stop(...problems, `Nothing was sent to the database: the bank and the record of right answers disagree (${problems.length}).`);
}

// data/*.js assign to `window` and have no module.exports, so they cannot be
// require()d — this is the same shim test/unit/questions.test.mjs uses.
function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}

async function upsert(table, rows) {
  const res = await fetch(`${URL_}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    console.error(`${table} seed failed:`, res.status, await res.text());
    process.exit(1);
  }
  console.log(`seeded ${rows.length} ${table}`);
}

// Every id that is live in the database. PostgREST answers with at most its
// max-rows rows and does not say when it has stopped short, so this reads in
// the order of the ids and asks for the ones after the last it was given,
// until none come back.
async function liveIds() {
  const ids = new Set();
  let after = '';
  for (;;) {
    const res = await fetch(`${URL_}/rest/v1/items?select=id&status=eq.live&order=id${after}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
    });
    if (!res.ok) stop(`reading the live items failed: ${res.status} ${await res.text()}`);
    const page = await res.json();
    if (!Array.isArray(page)) stop('reading the live items failed: the answer is not a list of rows');
    if (page.length === 0) return [...ids];
    for (const row of page) {
      if (ids.has(row.id)) stop(`reading the live items failed: ${row.id} came back twice, so the pages cannot be trusted`);
      ids.add(row.id);
    }
    after = `&id=gt.${encodeURIComponent(page.at(-1).id)}`;
  }
}

const spec = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');
const lookup = (o) => Object.entries(o)
  .filter(([k]) => !k.startsWith('_'))
  .map(([key, v]) => ({ key, label: v.label ?? key }));

// Lookup tables first: items carry foreign keys onto them.
await upsert('systems', lookup(spec.systems));
await upsert('competencies', lookup(spec.competencies));

await upsert('items', bank.map((q) => ({
  id: q.id,
  system: q.system,
  competency: q.competency,
  stem: q.stem,
  stem_blocks: q.stemBlocks ?? null,
  option_headers: q.optionHeaders ?? null,
  disciplines: q.disciplines ?? [],
  options: q.options,
  answer: q.answer,
  explanation: explanations.get(q.id),
  media: q.media ?? null,
  status: 'live',
})));

// The upsert only adds and overwrites, so a question taken out of the bank is
// still live in the database. The ones the record retires are marked retired:
// the row stays, and the planner deals only live questions.
const { retire, unexplained } = planRetirement({
  bankIds: bank.map((q) => q.id),
  retiredIds: record.retired.map((entry) => entry.id),
  liveDbIds: await liveIds(),
});

if (retire.length) {
  // The ids go into the address as they are, and an update whose filter is
  // read wrongly changes other rows. An id with anything in it but letters,
  // digits, - and _ is not sent.
  const odd = retire.filter((id) => !/^[A-Za-z0-9_-]+$/.test(id));
  if (odd.length) {
    stop(`These ids cannot be put in an update's filter, so nothing was retired: ${odd.map((id) => JSON.stringify(id)).join(', ')}`);
  }
  const res = await fetch(`${URL_}/rest/v1/items?id=in.(${retire.join(',')})`, {
    method: 'PATCH',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'retired' }),
  });
  if (!res.ok) stop(`retiring ${retire.join(', ')} failed: ${res.status} ${await res.text()}`);
  console.log(`retired ${retire.length} items: ${retire.join(', ')}`);
}

if (unexplained.length) {
  stop(`The database holds live questions that are not in the bank and that the record does not retire: ${unexplained.join(', ')}.`,
    'They were left as they are.');
}
