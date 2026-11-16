// End-to-end gate for the record of how a block is taken, on the real exam
// page (index.html).
//
// The unit tests cover the pieces: js/activity.js against a clock moved by
// hand (test/unit/activity.test.mjs), the queue in js/api.js against a fake
// fetch (test/unit/api-seam.test.mjs). What they cannot see is whether the
// exam screen calls them, and the one thing this design may never do:
//
//   ⚠️ AN ANSWER IS NEVER LOST, DELAYED OR REFUSED BECAUSE OF RECORDING.
//
// The last two tests are that rule on the real page. They run WITHOUT
// test/api-stub.mjs, which replaces S1.api whole and so would replace the
// queue under test. Instead the page's fetch is replaced by a small server
// kept in the page, whose recording address fails every time, or never
// answers at all. Design: docs/superpowers/specs/
// 2026-11-15-student-analytics-design.md.

import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = 'file://' + join(root, 'index.html');

let browser, context, page, errors;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });
afterEach(async () => { await context.close(); });

async function open(prepare) {
  context = await browser.newContext({ viewport: { width: 1280, height: 1024 } });
  page = await context.newPage();
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await prepare(page);
  await page.goto(INDEX);
  await page.waitForSelector('#beginBlock');
}

// A ten-question study block on the stub, with the page's clock held and
// moved by the test. Returns how many seconds of the block had already gone
// when the clock was taken hold of (a tick can fall before that).
async function studyBlockOnAHeldClock() {
  await open((page) => installApiStub(page));
  await page.clock.install();
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.evaluate(() => S1.app.begin(10));
  await page.waitForSelector('.ITSStemText');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const gone = await page.evaluate(() => 900 - S1.state.get().blockSecondsRemaining);
  assert.ok(gone >= 0 && gone <= 2, `setup: ${gone} seconds had gone before the clock was held`);
  return gone;
}
const recordings = () => page.evaluate(() => window.__stubActivity);

test("what a question's record holds when it is left", async () => {
  const gone = await studyBlockOnAHeldClock();
  await page.clock.runFor(12_000);
  await page.click('.ITSMCOptionMarker[value="B"]');
  await page.clock.runFor(8_000);
  await page.click('.ITSMCOptionMarker[value="D"]');
  await page.click('#markBtn');
  await page.click('#LabValues');
  await page.click('#LabValues');
  await page.clock.runFor(10_000);
  assert.deepEqual(await recordings(), [], 'nothing is handed over while the question is still open');
  await page.click('#ProceedBtn');

  const sent = await recordings();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].blockId, await page.evaluate(() => S1.state.get().blockId));
  assert.deepEqual(sent[0].body, {
    items: [{
      itemId: 'stub-001', rev: 5, visits: [[0, gone + 30]],
      answers: [[gone + 12, 'B'], [gone + 20, 'D']], marks: [[gone + 20, true]],
      struck: 0, highlights: 0, note: false, labs: 1, calc: 0,
    }],
  });
  assert.deepEqual(errors, []);
});

test('ending the block sends how it ended', async () => {
  const gone = await studyBlockOnAHeldClock();
  await page.clock.runFor(45_000);
  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('#blockEnded');

  const sent = await recordings();
  assert.deepEqual(sent.at(-1).body.block, { endedBy: 'student', secondsUsed: gone + 45 });
  assert.deepEqual(sent.at(-1).body.items.map((item) => [item.itemId, item.visits]), [['stub-001', [[0, gone + 45]]]]);
  assert.deepEqual(errors, []);
});

test('hiding the page hands over what is unsent and stops the count', async () => {
  const gone = await studyBlockOnAHeldClock();
  await page.clock.runFor(5_000);
  // The page cannot really be hidden from here; what the app listens for can
  // be made to happen.
  const hide = (state) => page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
  await hide('hidden');
  assert.deepEqual((await recordings()).map((r) => r.body.items.map((item) => item.visits)), [[[[0, gone + 5]]]]);
  await page.clock.runFor(60_000);
  await hide('visible');
  await page.clock.runFor(4_000);
  const visits = await page.evaluate(() => S1.state.get().activity.items['stub-001'].v);
  assert.deepEqual(visits, [[0, gone + 5 + 3]], 'the minute away, and the first second back, are not time on the question');
  assert.deepEqual(errors, []);
});

// ---- Answering, with recording broken ---------------------------------------

// Replaces fetch before any script of the page runs. `recording` is what the
// recording address does: 'fails' (a network error every time) or 'hangs'
// (never answers).
function serverInThePage(recording) {
  return (page) => page.addInitScript((recording) => {
    const seen = { responses: [], ends: [], activity: 0, other: [] };
    window.__seen = seen;
    const items = Array.from({ length: 10 }, (_, i) => ({
      id: 'stub-' + String(i + 1).padStart(3, '0'),
      stem: 'A question written for this test, about nothing. Which of the following is the answer?',
      options: ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, text: 'Option ' + label })),
    }));
    const json = (value) => Promise.resolve({ ok: true, status: 200, json: async () => value });
    window.fetch = (url, opts = {}) => {
      const method = opts.method || 'GET';
      const body = opts.body ? JSON.parse(opts.body) : null;
      if (url === '/api/exam-session' && method === 'GET') return json({ session: null });
      if (url === '/api/block' && method === 'GET') return json({ blockId: null });
      if (url === '/api/block' && method === 'POST') return json({ blockId: 'block-1', seconds: 900, items });
      if (url === '/api/block/block-1/response' && method === 'PATCH') { seen.responses.push(body); return json({ ok: true }); }
      if (url === '/api/block/block-1/end' && method === 'POST') {
        seen.ends.push(body);
        return json({ results: [], score: { right: 0, total: 10 } });
      }
      if (url === '/api/block/block-1/activity' && method === 'PATCH') {
        seen.activity += 1;
        return recording === 'hangs' ? new Promise(() => {}) : Promise.reject(new TypeError('Failed to fetch'));
      }
      seen.other.push(method + ' ' + url);
      return Promise.reject(new TypeError('no such address in this test: ' + method + ' ' + url));
    };
  }, recording);
}

async function answerTwoAndEnd() {
  await page.check('input[name="blockSize"][value="10"]');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('.ITSMCOptionMarker[value="B"]');
  await page.click('#ProceedBtn');
  await page.waitForFunction(() => S1.state.get().currentIndex === 1);
  await page.click('.ITSMCOptionMarker[value="C"]');
  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('#blockEnded', { timeout: 5000 });
  return page.evaluate(() => ({
    seen: window.__seen,
    ended: document.getElementById('blockEnded').textContent,
    dialog: S1.modals.activeKind(),
  }));
}

function answeredAndEnded(out) {
  assert.deepEqual(out.seen.responses, [{ itemId: 'stub-001', chosen: 'B' }, { itemId: 'stub-002', chosen: 'C' }]);
  assert.equal(out.seen.ends.length, 1, 'the block was ended once');
  assert.deepEqual(out.seen.ends[0].responses.slice(0, 2), [
    { itemId: 'stub-001', chosen: 'B', marked: false }, { itemId: 'stub-002', chosen: 'C', marked: false },
  ]);
  assert.match(out.ended, /This block has ended\./);
  assert.equal(out.dialog, null, 'a dialog was left open');
  assert.deepEqual(out.seen.other, []);
  assert.ok(out.seen.activity >= 1, 'setup: the recording address was never asked, so this proved nothing');
  assert.deepEqual(errors, []);
}

test('answers save and the block ends when every recording request fails', async () => {
  await open(serverInThePage('fails'));
  answeredAndEnded(await answerTwoAndEnd());
});

test('answers save and the block ends when a recording request never answers', async () => {
  await open(serverInThePage('hangs'));
  answeredAndEnded(await answerTwoAndEnd());
});
