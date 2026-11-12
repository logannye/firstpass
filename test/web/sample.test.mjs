// The public sample block as the server serves it. The page's own behaviour is
// gated at file:// by test/sample-flow.test.mjs; what only the server can show
// is that a signed-out visitor is given the sample and nothing behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { BASE } from './server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// What "carries the bank" means. Not the name STEP1_QUESTIONS: js/app.js reads
// that variable and is served here on purpose. It means the line that assigns
// the bank, or the opening of any question in it.
const BANK_ASSIGNMENT = /STEP1_QUESTIONS\s*=/;
const bankOpenings = (() => {
  const win = {};
  new Function('window', readFileSync(join(root, 'data/questions.js'), 'utf8'))(win);
  return win.STEP1_QUESTIONS.map((q) => q.stem.slice(0, 80));
})();
function assertNoBank(text, where) {
  assert.doesNotMatch(text, BANK_ASSIGNMENT, `${where} assigns the bank`);
  const found = bankOpenings.find((opening) => text.includes(opening));
  assert.equal(found, undefined, `${where} carries a bank question: ${found}`);
}

test('the bank check fails on the bank, on one question of it, and passes the shell', () => {
  const bank = readFileSync(join(root, 'data/questions.js'), 'utf8');
  assert.throws(() => assertNoBank(bank, 'the bank'), /assigns the bank/);
  assert.throws(() => assertNoBank(`var x = ${JSON.stringify(bankOpenings[200])};`, 'one stem'), /carries a bank question/);
  assertNoBank(readFileSync(join(root, 'js/app.js'), 'utf8'), 'js/app.js');
});

test('/sample takes a signed-out visitor to the sample page, not to sign-in', async () => {
  const res = await fetch(BASE + '/sample', { redirect: 'manual' });
  assert.equal(res.status, 307);
  assert.equal(res.headers.get('location'), '/sample/index.html');

  const page = await fetch(BASE + '/sample/index.html', { redirect: 'manual' });
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type') ?? '', /text\/html/);
  const html = await page.text();
  assert.match(html, /<title>Sample Block \| firstpass<\/title>/);
  assert.match(html, /src="js\/sample-api\.js"/);
  assert.doesNotMatch(html, /src="js\/api\.js"/, 'the sample page loads the network module');
  assert.doesNotMatch(html, /questions\.js/);
});

test('every file the sample page loads is served signed out', async () => {
  const html = await (await fetch(BASE + '/sample/index.html')).text();
  const files = [
    ...[...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]),
  ];
  assert.ok(files.length > 25, `only ${files.length} files found on the page`);
  for (const file of files) {
    const res = await fetch(`${BASE}/sample/${file}`, { redirect: 'manual' });
    assert.equal(res.status, 200, `/sample/${file} returned ${res.status}`);
    assert.match(res.headers.get('content-type') ?? '', file.endsWith('.css') ? /text\/css/ : /javascript/);
    assertNoBank(await res.text(), `/sample/${file}`);
  }
});

test('the sample route serves no bank question and no exhibit', async () => {
  const exhibit = readdirSync(join(root, 'img')).find((name) => /\.(png|jpe?g|svg|webp)$/.test(name));
  assert.ok(exhibit, 'no exhibit found to probe with');
  for (const path of [
    '/sample/data/questions.js',
    '/sample/data/QUESTIONS.js',
    `/sample/img/${exhibit}`,
    '/sample/sample.html',
    '/sample/package.json',
    '/sample/docs/image-sources.json',
  ]) {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 404, `${path} returned ${res.status}`);
    assertNoBank(await res.text(), path);
  }
});

test('the landing page offers the sample block', async () => {
  const html = await (await fetch(BASE)).text();
  assert.match(html, /href="\/sample"[^>]*>Try a sample block</);
});
