// tools/seed-items.mjs writes the bank over the database's rows. Two things are
// held here: it sends nothing while the bank breaks the rule that a live
// question keeps its right answer (README.md, "Editing a question that is
// live"), and it marks the ids the record retires `retired` and leaves no live
// row unexplained.
//
// The tool is run here only against a server this file starts on 127.0.0.1,
// on a bank and a record written to a temporary folder, in an environment that
// holds that server's address and a made-up key and nothing else. The real
// bank, the real record and the real database are never read or written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { questionHash, textOf } from '../../lib/exam/explanations.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const TOOL = join(root, 'tools/seed-items.mjs');
const KEY = 'not-a-real-key';

// As much of PostgREST as the tool uses. An upsert answers 201, a read answers
// 200 with at most one page of rows, an update answers 204, and a request
// without the key answers 401. The `items` table is kept as id -> status, so
// that what the tool leaves behind can be read as well as what it sent.
// `refuse` names one kind of request, as 'PATCH items', to answer with a 403.
// `repeats` makes every read start from the first row, as a server that did
// not apply the filter on the id would. `notRows` makes a read answer 200 with
// one object where the list of rows should be.
async function fakeDatabase({ items = {}, pageSize = 1000, refuse, repeats = false, notRows = false } = {}) {
  const requests = [];
  const status = new Map(Object.entries(items));
  let reads = 0;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      requests.push({ method: req.method, url: req.url, body });
      if (req.headers.apikey !== KEY || req.headers.authorization !== `Bearer ${KEY}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' }).end('{"message":"No API key found in request"}');
        return;
      }
      const url = new URL(req.url, 'http://127.0.0.1');
      const table = url.pathname.replace(/^\/rest\/v1\//, '');
      if (refuse === `${req.method} ${table}`) {
        res.writeHead(403, { 'Content-Type': 'application/json' }).end('{"message":"permission denied for table items"}');
        return;
      }
      if (req.method === 'POST') {
        if (table === 'items') for (const row of JSON.parse(body)) status.set(row.id, row.status);
        res.writeHead(201).end();
      } else if (req.method === 'GET' && table === 'items') {
        const want = (url.searchParams.get('status') || '').replace(/^eq\./, '');
        // The one filter on the id that a read may carry here is `gt.`.
        const filter = url.searchParams.get('id');
        const after = filter === null ? null : /^gt\.(.+)$/s.exec(filter);
        if (filter !== null && !after) {
          res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"message":"this server reads ids only with gt."}');
          return;
        }
        const rows = [...status]
          .filter(([id, s]) => (!want || s === want) && (!after || repeats || id > after[1]))
          .map(([id]) => ({ id }))
          .sort((a, b) => (a.id < b.id ? -1 : 1));
        // Rows that are not asked for in an order come in any order, and not
        // the same one twice: here, backwards on every second read.
        if (url.searchParams.get('order') !== 'id' && (reads += 1) % 2 === 0) rows.reverse();
        const page = rows.slice(0, pageSize);
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(notRows ? { rows: page } : page));
      } else if (req.method === 'PATCH' && table === 'items') {
        // An update with no filter changes every row, as PostgREST's does.
        const list = /^in\.\((.*)\)$/.exec(url.searchParams.get('id') || '');
        const ids = list ? list[1].split(',') : [...status.keys()];
        for (const id of ids) if (status.has(id)) status.set(id, JSON.parse(body).status);
        res.writeHead(204).end();
      } else {
        res.writeHead(404).end();
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    requests,
    statusOf: (id) => status.get(id),
    sent: (method, path) => requests.filter((r) => r.method === method && (!path || r.url.startsWith(path))),
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}

const question = (id, answer, texts) => ({
  id,
  system: 'cardiovascular',
  competency: 'medical-knowledge',
  disciplines: ['pathology'],
  stem: `The vignette of ${id}. Which of the following is the most likely cause?`,
  options: texts.map((text, i) => ({ label: 'ABCDE'[i], text })),
  answer,
});
const TEXTS = ['Alpha', 'Beta', 'Gamma'];
const s1 = () => question('s1', 'B', TEXTS);
const s2 = () => question('s2', 'A', TEXTS);
const s3 = () => question('s3', 'C', TEXTS);
const recordOf = (over = {}) => ({
  first: {
    s1: { answer: 'B', text: 'Beta' },
    s2: { answer: 'A', text: 'Alpha' },
    s3: { answer: 'C', text: 'Gamma' },
  },
  changes: [],
  retired: [],
  ...over,
});
const retiredS3 = { id: 's3', date: '2026-12-01', reason: 'Replaced by a new question: the right answer changed.' };

// Runs the tool once on a bank and a record of this file's own. `args`
// replaces the arguments after the tool's name; `files` are there to build them.
const fixtureApproval = (q) => ({
  id: q.id, status: 'approved', questionHash: questionHash(q), text: 'Fixture explanation',
  reviewedBy: 'Fixture reviewer', reviewedAt: '2026-11-14T00:00:00Z', source: 'test-only',
});

async function seed({ database, bank, record, args, explanations = bank.map(fixtureApproval) }) {
  const db = await fakeDatabase(database);
  const dir = mkdtempSync(join(tmpdir(), 'seed-items-'));
  try {
    const files = { bank: join(dir, 'questions.js'), record: join(dir, 'right-answers.json'), explanations: join(dir, 'approved-explanations.json') };
    writeFileSync(files.bank, `window.STEP1_QUESTIONS = ${JSON.stringify(bank, null, 2)};\n`);
    if (record !== undefined) writeFileSync(files.record, JSON.stringify(record, null, 2));
    writeFileSync(files.explanations, JSON.stringify({ version: 1, explanations }));
    assert.match(db.url, /^http:\/\/127\.0\.0\.1:\d+$/, 'the tool is only ever pointed at the server this file started');
    // Written out in full, and never ...process.env: the unit tier is started
    // with .env.local, which holds the real database's address and its key.
    const env = { PATH: process.env.PATH, NEXT_PUBLIC_SUPABASE_URL: db.url, SUPABASE_SERVICE_ROLE_KEY: KEY };
    const argv = args ? args(files) : ['--bank', files.bank, '--record', files.record, '--explanations', files.explanations];
    const run = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [TOOL, ...argv], { env, cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => { stdout += d; });
      child.stderr.on('data', (d) => { stderr += d; });
      const timer = setTimeout(() => child.kill(), 30000);
      child.on('error', reject);
      child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
    });
    return { ...run, db };
  } finally {
    await db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const allLive = { s1: 'live', s2: 'live', s3: 'live' };

test('only approved revision-bound explanation content is seeded; mismatches send no requests', async () => {
  const bank = [s1(), s2(), s3()];
  const approved = fixtureApproval(bank[0]);
  const incomplete = await seed({ bank, record: recordOf(), explanations: [approved] });
  assert.notEqual(incomplete.code, 0);
  assert.match(incomplete.stderr, /approved explanations missing for 2 questions/);
  assert.deepEqual(incomplete.db.requests, []);
  // In parts: the parts are stored beside the text written from them.
  const wrong = Object.fromEntries(bank[1].options.filter((o) => o.label !== bank[1].answer).map((o) => [o.label, `Not ${o.label}.`]));
  const parts = { point: 'The point.', right: 'Why the key.', wrong };
  const inParts = { ...approved, id: 's2', questionHash: questionHash(bank[1]), text: textOf(parts, bank[1]), parts };
  const both = await seed({ bank, record: recordOf(), explanations: [approved, inParts, fixtureApproval(bank[2])] });
  assert.equal(both.code, 0, both.stderr);
  const rows = JSON.parse(both.db.sent('POST', '/rest/v1/items')[0].body);
  assert.equal(rows[0].explanation.text, approved.text);
  assert.equal('parts' in rows[0].explanation, false);
  const stored = rows[1].explanation;
  assert.deepEqual(stored.parts, parts); assert.equal(stored.text, inParts.text);
  const unfit = await seed({ bank, record: recordOf(), explanations: [{ ...inParts, parts: { ...parts, wrong: {} } }] });
  assert.notEqual(unfit.code, 0); assert.deepEqual(unfit.db.requests, []);
  const bad = await seed({ bank, record: recordOf(), explanations: [{ ...approved, questionHash: '0'.repeat(64) }] });
  assert.notEqual(bad.code, 0); assert.deepEqual(bad.db.requests, []);
});

test('a bank that moves a right answer is refused, and nothing is sent', async () => {
  const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
  const { code, stderr, db } = await seed({ database: { items: allLive }, bank: [moved, s2(), s3()], record: recordOf() });
  assert.equal(code, 1);
  assert.match(stderr, /s1.*moved from B to A/);
  assert.deepEqual(db.requests, [], 'the tool reached the database before it had checked the bank');
});

test('the bank as recorded is written, and with nothing to retire no update is sent', async () => {
  // The control for the test above: the same three questions, unmoved, go through.
  const { code, stderr, db } = await seed({ database: { items: {} }, bank: [s1(), s2(), s3()], record: recordOf() });
  assert.equal(code, 0, stderr);
  assert.deepEqual(db.requests.slice(0, 3).map((r) => `${r.method} ${r.url}`),
    ['POST /rest/v1/systems', 'POST /rest/v1/competencies', 'POST /rest/v1/items']);
  assert.deepEqual(JSON.parse(db.requests[2].body).map((row) => [row.id, row.answer, row.status]),
    [['s1', 'B', 'live'], ['s2', 'A', 'live'], ['s3', 'C', 'live']]);
  assert.deepEqual(db.sent('PATCH'), []);
  assert.deepEqual(['s1', 's2', 's3'].map(db.statusOf), ['live', 'live', 'live']);
});

test('an id the record retires is marked retired, after the bank is written', async () => {
  const { code, stderr, db } = await seed({
    database: { items: allLive }, bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });
  assert.equal(code, 0, stderr);

  const upsertAt = db.requests.findIndex((r) => r.method === 'POST' && r.url === '/rest/v1/items');
  assert.ok(upsertAt >= 0, 'the bank was not written');
  const rows = JSON.parse(db.requests[upsertAt].body);
  assert.deepEqual(rows.map((row) => row.id), ['s1', 's2'], 'the retired id is not written as part of the bank');
  assert.ok(rows.every((row) => row.status === 'live'), 'every row of the bank is written live');

  const updates = db.sent('PATCH');
  assert.equal(updates.length, 1, `expected one update, saw ${updates.length}`);
  assert.equal(updates[0].url, '/rest/v1/items?id=in.(s3)');
  assert.equal(updates[0].body, '{"status":"retired"}');
  assert.ok(db.requests.indexOf(updates[0]) > upsertAt, 'the update was sent before the bank was written');

  // The row is still there, and it is no longer live.
  assert.deepEqual(['s1', 's2', 's3'].map(db.statusOf), ['live', 'live', 'retired']);
});

test('a live row that the bank lacks and the record does not retire stops the tool, by name', async () => {
  const { code, stderr, db } = await seed({
    database: { items: { ...allLive, s9: 'live' } }, bank: [s1(), s2(), s3()], record: recordOf(),
  });
  assert.equal(code, 1);
  assert.match(stderr, /\bs9\b/);
  assert.doesNotMatch(stderr, /\bs[123]\b/, 'a question that is in the bank was named as unexplained');
  assert.deepEqual(db.sent('PATCH'), [], 'a row nothing explains is not changed');
  assert.equal(db.statusOf('s9'), 'live');
});

test('the list of live rows is read to its end, past the size of one page', async () => {
  // PostgREST answers with at most max-rows rows (`max_rows = 1000` in
  // supabase/config.toml), and says nothing when it stops short. Here a page
  // is two rows: s3 and s9 are on the second.
  const { code, stderr, db } = await seed({
    database: { items: { ...allLive, s9: 'live' }, pageSize: 2 },
    bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });
  // Each read asks for the ids after the last one of the read before it, and
  // the reading ends on the read that brings nothing.
  const read = '/rest/v1/items?select=id&status=eq.live&order=id';
  assert.deepEqual(db.sent('GET').map((r) => r.url), [read, `${read}&id=gt.s2`, `${read}&id=gt.s9`]);
  assert.deepEqual(db.sent('PATCH').map((r) => r.url), ['/rest/v1/items?id=in.(s3)']);
  assert.equal(db.statusOf('s3'), 'retired');
  assert.equal(code, 1);
  assert.match(stderr, /\bs9\b/);
});

test('a database that answers every read from the first row stops the tool: it does not read forever', async () => {
  const { code, stderr, db } = await seed({
    database: { items: allLive, repeats: true }, bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });
  assert.equal(code, 1);
  assert.match(stderr, /reading the live items failed: s1 came back twice/);
  assert.deepEqual(db.sent('PATCH'), [], 'nothing is retired from a list that cannot be trusted');
  assert.equal(db.statusOf('s3'), 'live');
});

test('a read that is answered with something other than a list of rows is an error', async () => {
  const { code, stderr, db } = await seed({
    database: { items: allLive, notRows: true }, bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });
  assert.equal(code, 1);
  assert.match(stderr, /reading the live items failed: the answer is not a list of rows/);
  assert.deepEqual(db.sent('PATCH'), []);
  assert.equal(db.statusOf('s3'), 'live');
});

test('an id with a character that means something in an address is asked for whole', async () => {
  // A + in an address is read as a space. The read after `s2+b` asks for the
  // ids after `s2+b`, not after `s2 b`, which would bring `s2+b` back.
  const odd = 's2+b';
  const { code, stderr, db } = await seed({
    database: { items: { ...allLive, [odd]: 'live' }, pageSize: 3 }, bank: [s1(), s2(), s3()], record: recordOf(),
  });
  const read = '/rest/v1/items?select=id&status=eq.live&order=id';
  assert.deepEqual(db.sent('GET').map((r) => r.url), [read, `${read}&id=gt.s2%2Bb`, `${read}&id=gt.s3`]);
  assert.equal(code, 1);
  assert.match(stderr, /not in the bank.*: s2\+b\./);
  assert.equal(db.statusOf(odd), 'live');
});

test('rows that are not live are left alone: a second run sends no update', async () => {
  const { code, stderr, db } = await seed({
    database: { items: { s1: 'live', s2: 'live', s3: 'retired', d1: 'draft' } },
    bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });
  assert.equal(code, 0, stderr);
  assert.deepEqual(db.sent('PATCH'), []);
  assert.deepEqual(['s3', 'd1'].map(db.statusOf), ['retired', 'draft']);
});

test('a write, a read or an update that the database refuses is an error, and nothing follows it', async () => {
  const run = (refuse) => seed({
    database: { items: allLive, refuse }, bank: [s1(), s2()], record: recordOf({ retired: [retiredS3] }),
  });

  const noWrite = await run('POST items');
  assert.equal(noWrite.code, 1);
  assert.match(noWrite.stderr, /items seed failed: 403/);
  assert.deepEqual([noWrite.db.sent('GET'), noWrite.db.sent('PATCH')], [[], []]);

  const noRead = await run('GET items');
  assert.equal(noRead.code, 1);
  assert.match(noRead.stderr, /reading the live items failed: 403/);
  assert.deepEqual(noRead.db.sent('PATCH'), []);

  const noUpdate = await run('PATCH items');
  assert.equal(noUpdate.code, 1);
  assert.match(noUpdate.stderr, /retiring s3 failed: 403/);
  assert.equal(noUpdate.db.statusOf('s3'), 'live');
});

test('an id that would be read as two in the update stops the tool before the update', async () => {
  // `id=in.(s3,s1)` is the two ids s3 and s1 to PostgREST, and s1 is live and in the bank.
  const odd = 's3,s1';
  const record = recordOf({ retired: [{ ...retiredS3, id: odd }] });
  delete record.first.s3;
  record.first[odd] = { answer: 'C', text: 'Gamma' };
  const { code, stderr, db } = await seed({
    database: { items: { s1: 'live', s2: 'live', [odd]: 'live' } }, bank: [s1(), s2()], record,
  });
  assert.equal(code, 1);
  assert.match(stderr, /s3,s1/);
  assert.deepEqual(db.sent('PATCH'), []);
  assert.deepEqual(['s1', 's2', odd].map(db.statusOf), ['live', 'live', 'live']);
});

test('an argument the tool does not know, or a record that is missing, stops it before anything is sent', async () => {
  const bank = [s1(), s2(), s3()];
  const database = { items: allLive };
  const usual = (files) => ['--bank', files.bank, '--record', files.record];

  for (const extra of [['--force'], ['--bnak', 'x.js'], ['--bank']]) {
    const { code, stderr, db } = await seed({ database, bank, record: recordOf(), args: (files) => [...usual(files), ...extra] });
    assert.equal(code, 1, `${extra.join(' ')} was accepted`);
    assert.match(stderr, /Usage/);
    assert.deepEqual(db.requests, [], `${extra.join(' ')}: something was sent`);
  }

  const missing = await seed({ database, bank, record: undefined });
  assert.equal(missing.code, 1);
  assert.match(missing.stderr, /right-answers\.json/);
  assert.deepEqual(missing.db.requests, []);
});
