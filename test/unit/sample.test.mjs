// The public sample block: sample.html, data/sample-items.js, js/sample-api.js
// and js/sample.js. What must stay true is that the sample is the exam shell
// and nothing else, that it never touches the network, and that none of its
// questions is a bank question.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');

const SAMPLE = require('../../data/sample-items.js');

function loadBank() {
  const win = {};
  new Function('window', read('data/questions.js'))(win);
  return win.STEP1_QUESTIONS;
}

const scripts = (html) => [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const styles = (html) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
const shell = (html) => html.slice(html.indexOf('<body>'), html.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '').trim();

// ---------------------------------------------------------------- the page

test('sample.html is index.html with the server swapped out and the recorder left out, and nothing else', () => {
  const index = read('index.html');
  const sample = read('sample.html');

  const expected = scripts(index).flatMap((src) => {
    if (src === 'js/api.js') return ['data/sample-items.js', 'js/sample-api.js'];
    if (src === 'js/app.js') return ['js/sample.js', 'js/app.js'];
    // How a block is taken is recorded for a signed-in student's own blocks.
    // The sample has no account and no server, and records nothing.
    if (src === 'js/activity.js') return [];
    return [src];
  });
  assert.deepEqual(scripts(sample), expected);
  assert.deepEqual(styles(sample), [...styles(index), 'css/sample.css']);
  assert.equal(shell(sample), shell(index), 'the exam markup of the two pages has drifted apart');
  assert.match(sample, /<script>S1\.app\.start\(\);<\/script>/);
});

test('the sample page never loads the bank, the network module or the recorder', () => {
  const loaded = scripts(read('sample.html'));
  assert.ok(loaded.length > 20, 'the script list was not read');
  assert.deepEqual(loaded.filter((src) => /questions|js\/api\.js|js\/activity\.js/.test(src)), []);
});

test('nothing the sample adds can reach the network', () => {
  for (const file of ['js/sample-api.js', 'js/sample.js', 'data/sample-items.js']) {
    const code = read(file).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bimport\s*\(/,
      `${file} has a network call`);
  }
});

// ----------------------------------------------------------- the questions

test('the sample is five questions, each with five or six options and a key among them', () => {
  assert.equal(SAMPLE.items.length, 5);
  assert.equal(new Set(SAMPLE.items.map((q) => q.id)).size, 5);
  for (const q of SAMPLE.items) {
    assert.match(q.id, /^sample-\d$/);
    assert.ok(q.options.length === 5 || q.options.length === 6, `${q.id} has ${q.options.length} options`);
    assert.equal(q.options.map((o) => o.label).join(''), 'ABCDEF'.slice(0, q.options.length), q.id);
    assert.ok(q.options.some((o) => o.label === q.answer), `${q.id} has no option ${q.answer}`);
    assert.equal(new Set(q.options.map((o) => o.text)).size, q.options.length, `${q.id} repeats an option`);
    assert.match(q.stem, /\?$/, `${q.id} does not end on its question`);
    if (q.optionHeaders) {
      for (const o of q.options) assert.equal(o.cells.length, q.optionHeaders.length, `${q.id} ${o.label}`);
    }
  }
});

// In no column of an option table may the keyed value be the commoner one:
// a student who knows nothing and picks the majority in a column must gain
// nothing from it. The second blind read of sample-2 caught the majorities
// spelling out the whole key; the first version of this test then let through
// six rows where two columns still pointed at it (4 to 2) and the third tied,
// which the third read caught. The rows of that version are the control here.
function columnsFavouringKey(q) {
  const key = q.options.find((o) => o.label === q.answer).cells;
  return q.optionHeaders.filter((_, col) => {
    const same = q.options.filter((o) => o.cells[col] === key[col]).length;
    return same * 2 > q.options.length;
  });
}

test('no column of an option table favours the key', () => {
  const tables = SAMPLE.items.filter((item) => item.optionHeaders);
  assert.ok(tables.length >= 1, 'the sample has no option table to check');
  for (const q of tables) {
    assert.deepEqual(columnsFavouringKey(q), [], `${q.id}: these columns point at the key`);
  }

  const D = 'Decreased', I = 'Increased';
  const leaky = {
    optionHeaders: ['Serum Bicarbonate', 'Serum Potassium', 'Urine pH'],
    options: [[D, D, D], [D, D, I], [D, I, D], [D, I, I], [I, D, D], [I, D, I]]
      .map((cells, i) => ({ label: 'ABCDEF'[i], cells })),
    answer: 'B',
  };
  assert.deepEqual(columnsFavouringKey(leaky), ['Serum Bicarbonate', 'Serum Potassium']);
});

test('no key letter is used twice, so a guessed pattern earns nothing', () => {
  assert.equal(new Set(SAMPLE.items.map((q) => q.answer)).size, 5);
});

// The same rule the bank is held to (test/unit/questions.test.mjs).
test('sample options are in alphabetical order, or ascending where numeric', () => {
  const key = (t) => t.replace(/^["“”']+/, '').toLowerCase();
  const nat = (a, b) => key(a).localeCompare(key(b), 'en', { numeric: true });
  for (const q of SAMPLE.items) {
    const texts = q.options.map((o) => o.text);
    assert.deepEqual(texts, [...texts].sort(nat), `${q.id} options are out of order`);
  }
});

test('no sample question is a bank question', () => {
  const bank = loadBank();
  const squash = (s) => s.toLowerCase().replace(/\s+/g, ' ');
  const bankIds = new Set(bank.map((q) => q.id));
  const bankStems = new Set(bank.map((q) => squash(q.stem)));
  const bankOpenings = new Set(bank.map((q) => squash(q.stem).slice(0, 90)));
  for (const q of SAMPLE.items) {
    assert.ok(!bankIds.has(q.id), `${q.id} is also a bank id`);
    assert.ok(!bankStems.has(squash(q.stem)), `${q.id} is a bank stem`);
    assert.ok(!bankOpenings.has(squash(q.stem).slice(0, 90)), `${q.id} opens like a bank stem`);
  }
});

// ------------------------------------------------- the stand-in for the API

function loadApi() {
  const store = {};
  const win = {
    STEP1_SAMPLE: SAMPLE,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    fetch() { throw new Error('the sample called fetch'); },
  };
  new Function('window', read('js/sample-api.js'))(win);
  return { api: win.S1.api, win, store };
}

test('the sample block is the five questions at exam pace, served without their answers', async () => {
  const { api } = loadApi();
  assert.deepEqual(await api.activeBlock(), { blockId: null });
  const block = await api.createBlock(5);
  assert.equal(block.seconds, 450);
  assert.deepEqual(block.items.map((q) => q.id), SAMPLE.items.map((q) => q.id));
  for (const item of block.items) assert.ok(!('answer' in item), `${item.id} carries its answer`);
});

test('a reload resumes the same sample block, and ending it clears it', async () => {
  const { api } = loadApi();
  const first = await api.createBlock(5);
  assert.equal((await api.activeBlock()).blockId, first.blockId);
  assert.equal((await api.createBlock(5)).blockId, first.blockId);
  await api.endBlock(first.blockId, []);
  assert.deepEqual(await api.activeBlock(), { blockId: null });
});

test('the sample grades in the browser and returns the key with its wording', async () => {
  const { api } = loadApi();
  const block = await api.createBlock(5);
  const right = SAMPLE.items.map((q) => ({ itemId: q.id, chosen: q.answer, marked: false }));
  const perfect = await api.endBlock(block.blockId, right);
  assert.deepEqual(perfect.score, { right: 5, total: 5 });
  for (const r of perfect.results) {
    assert.equal(r.correct, true);
    assert.ok(r.answerText && r.chosenText === r.answerText, `${r.itemId} lost its wording`);
  }

  const wrong = SAMPLE.items.map((q, i) => (i === 0
    ? { itemId: q.id, chosen: null }
    : { itemId: q.id, chosen: q.answer === 'A' ? 'B' : 'A' }));
  const none = await api.endBlock(block.blockId, wrong);
  assert.deepEqual(none.score, { right: 0, total: 5 });
  assert.equal(none.results[0].chosen, null);
  assert.equal(none.results[0].chosenText, null);
  assert.equal(none.results[0].answer, SAMPLE.items[0].answer);
});

test('the sample has no Exam Mode', async () => {
  const { api } = loadApi();
  assert.deepEqual(await api.activeExamSession(), { session: null });
  await assert.rejects(api.startExamSession());
});

// ------------------------------------------------------- its own storage

test('the sample saves under its own key and leaves a real block alone', () => {
  const store = { 'step1:session': 'a real block' };
  const win = {
    STEP1_SAMPLE: SAMPLE,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
  };
  new Function('window', read('js/sample-api.js'))(win);
  assert.equal(win.S1_STORAGE_KEY, 'step1:sample');

  // js/state.js reads the bare `localStorage`, as the browser provides it.
  const state = new Function('window', 'localStorage', read('js/state.js') + '\nreturn window.S1.state;')(win, win.localStorage);
  state.create([{ id: 'sample-1', stem: 's', options: [] }]);
  state.beginBlock([{ id: 'sample-1', stem: 's', options: [] }], 450);
  state.save();
  assert.ok('step1:sample' in store, 'the sample did not save under its own key');
  assert.equal(store['step1:session'], 'a real block');
  state.abandonBlock();
  assert.equal(store['step1:session'], 'a real block');
});

test('without the sample, the exam still saves under step1:session', () => {
  const store = {};
  const ls = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const win = {};
  const state = new Function('window', 'localStorage', read('js/state.js') + '\nreturn window.S1.state;')(win, ls);
  state.create([{ id: 'q1', stem: 's', options: [] }]);
  state.save();
  assert.deepEqual(Object.keys(store), ['step1:session']);
});

// ------------------------------------------------------------ its screens

let sample;
beforeEach(() => {
  delete require.cache[require.resolve('../../js/sample.js')];
  globalThis.S1 = {};
  sample = require('../../js/sample.js');
});

test('the sample start screen says what the block is and offers no other mode', () => {
  const html = sample.startMarkup(5, 450);
  assert.match(html, /Sample Block/);
  assert.match(html, /5 questions/);
  assert.match(html, /7 minutes 30 seconds/);
  assert.match(html, /90 seconds per question/);
  assert.match(html, /id="beginBlock"/);
  assert.doesNotMatch(html, /beginExam|name="blockSize"/);
  // A visitor to the sample has no account, so no dashboard to go back to.
  assert.doesNotMatch(html, /dashboard|launchHome/);
  assert.match(html, /href="\/signup"/);
  assert.match(html, /Not affiliated with, endorsed by, or produced by the FSMB or the NBME/);
});

test('the clock is spelled out to the second', () => {
  assert.equal(sample.clockLabel(450), '7 minutes 30 seconds');
  assert.equal(sample.clockLabel(60), '1 minute');
  assert.equal(sample.clockLabel(61), '1 minute 1 second');
});

test('a finished sample block points to account creation', () => {
  for (const screen of [sample.startMarkup(5, 450), sample.nextMarkup()]) {
    assert.match(screen, /free account/);
    assert.doesNotMatch(screen, /account opens.*full exam day/);
  }
  assert.match(sample.nextMarkup(), /<a class="sampleSignup" href="\/signup">Create account<\/a>/);
});
