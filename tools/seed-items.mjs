// One-way sync: data/questions.js -> Postgres. Idempotent; safe to re-run.
// The file is the source of truth. Never edit items in the database directly:
// test/unit/questions.test.mjs asserts the two agree and will fail loudly.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL_ || !KEY) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)');
  process.exit(1);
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

const spec = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');
const lookup = (o) => Object.entries(o)
  .filter(([k]) => !k.startsWith('_'))
  .map(([key, v]) => ({ key, label: v.label ?? key }));

// Lookup tables first: items carry foreign keys onto them.
await upsert('systems', lookup(spec.systems));
await upsert('competencies', lookup(spec.competencies));

const bank = loadWindowFile('data/questions.js', 'STEP1_QUESTIONS');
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
  media: q.media ?? null,
  status: 'live',
})));
