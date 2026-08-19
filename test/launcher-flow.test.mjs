// End-to-end gate for the pre-test screen: which screen is up, what Begin
// actually builds, and the three ways back.
//
// The unit tests either side of this one cover the pieces — js/blockplan.js's
// apportionment, js/launcher.js's markup, js/app.js's wiring against a stubbed
// DOM. What none of them can see is whether the pieces are connected: a
// perfect apportionment that the launcher never calls, or a Begin button
// wired to a handler that renders the wrong screen, passes every one of them.
// This drives the real page.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = [10, 20, 30, 40];

let browser, page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
});
after(async () => { await browser.close(); });

// Every test starts from a browser with no stored session, so "what does a
// first-time load do" is actually being asked each time rather than inherited
// from whatever the previous test left in localStorage.
beforeEach(async () => {
  await page.goto('file://' + join(root, 'index.html'));
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await page.reload();
  await page.waitForSelector('#beginBlock');
});

const screens = () => page.evaluate(() => ({
  launcher: !document.getElementById('launcher').hidden,
  exam: !document.getElementById('mainUI').hidden,
}));

const examState = () => page.evaluate(() => ({
  items: S1.state.count(),
  rail: document.querySelectorAll('#leftnav li[data-index]').length,
  counter: document.querySelector('.ItemQuestionNumber').textContent.trim(),
  clock: document.querySelector('#block').textContent.trim(),
  seconds: S1.state.get().blockSecondsRemaining,
  daySeconds: S1.state.get().daySecondsRemaining,
  size: S1.state.get().blockSize,
  started: S1.state.get().blockStarted,
}));

test('a first load opens on the launcher, with the exam hidden', async () => {
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  const radios = await page.evaluate(() =>
    [...document.querySelectorAll('input[name="blockSize"]')].map((r) => ({ v: r.value, on: r.checked })));
  assert.deepEqual(radios.map((r) => r.v), ['10', '20', '30', '40']);
  assert.deepEqual(radios.filter((r) => r.on).map((r) => r.v), ['40'], '40 is preselected');
});

// A countdown running behind the pre-test screen would spend the block before
// the reader had chosen how long it should be.
test('the block clock does not run while the launcher is up', async () => {
  const before1 = await page.evaluate(() => S1.state.get().blockSecondsRemaining);
  await page.waitForTimeout(2200);
  const after1 = await page.evaluate(() => S1.state.get().blockSecondsRemaining);
  assert.equal(after1, before1, 'the clock moved while nobody had started a block');
});

for (const n of SIZES) {
  test(`Begin with ${n} selected builds a ${n}-item block on a ${n * 90 / 60}-minute clock`, async () => {
    await page.check(`#size${n}`);
    await page.click('#beginBlock');
    await page.waitForSelector('.ITSStemText');

    assert.deepEqual(await screens(), { launcher: false, exam: true });
    const st = await examState();
    assert.equal(st.items, n, 'the block holds the chosen number of items');
    assert.equal(st.rail, n, 'the rail shows one row per item');
    assert.equal(st.counter, `Item: 1 of ${n}`);
    assert.equal(st.seconds, n * 90, '90 seconds an item');
    assert.equal(st.daySeconds, n * 90);
    assert.equal(st.size, n);
    assert.equal(st.started, true);
  });
}

test('Begin builds a block whose system mix is the apportionment, not the head of the bank', async () => {
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  const got = await page.evaluate(() => {
    const ids = S1.state.railItems().map((r) => r.id);
    const byId = Object.fromEntries(window.STEP1_QUESTIONS.map((q) => [q.id, q]));
    const counts = {};
    for (const id of ids) counts[byId[id].system] = (counts[byId[id].system] || 0) + 1;
    return { ids, counts };
  });
  const want = await page.evaluate(() => S1.blockplan.apportion(window.STEP1_SPEC.systems, 20));
  assert.deepEqual(got.counts, Object.fromEntries(Object.entries(want).filter(([, v]) => v > 0)),
    'the block\'s system mix must be the apportionment of 20');

  const firstN = await page.evaluate(() => window.STEP1_QUESTIONS.slice(0, 20).map((q) => q.id));
  assert.notDeepEqual(got.ids, firstN, 'the block must not simply be the head of the bank');
});

// The point of this change: two blocks of the same size are different blocks.
test('two blocks of the same size draw different items', async () => {
  const idsOf = async () => {
    await page.check('#size20');
    await page.click('#beginBlock');
    await page.waitForSelector('.ITSStemText');
    const ids = await page.evaluate(() => S1.state.railItems().map((r) => r.id));
    await page.click('#Tools');
    await page.click('.tools-menu__item[data-action="restart"]');
    await page.waitForSelector('#beginBlock');
    return ids;
  };
  const runs = [await idsOf(), await idsOf(), await idsOf()];
  const distinct = new Set(runs.map((r) => r.join(',')));
  assert.ok(distinct.size > 1,
    `three consecutive 20-item blocks were identical — the draw is not random in the real app`);
});

test('a reload resumes the block in progress rather than returning to the launcher', async () => {
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const id = await page.evaluate(() => S1.state.current().id);
  await page.click(`#opt-${id}-B`);
  await page.evaluate(() => { S1.state.get().blockSecondsRemaining = 1234; S1.state.save(); });

  await page.reload();
  await page.waitForSelector('.ITSStemText');

  assert.deepEqual(await screens(), { launcher: false, exam: true });
  const st = await examState();
  assert.equal(st.items, 20, 'the resumed block is the same size');
  assert.equal(st.seconds, 1234, 'the clock resumes where it was, not at full');
  assert.equal(await page.evaluate(() => Object.keys(S1.state.get().answers).length), 1,
    'the answer survives the reload');
});

test('Settings → Return to Start Screen abandons the block and clears it', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });

  // Abandoned means abandoned: a reload must not resurrect it.
  await page.reload();
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
});

test('End Block finishes the block, and its Return to Start Screen goes back', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');

  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });

  // reference/itd-dom.html:452 — "you will not be able to revisit the
  // questions". A reload that restored the finished block would make that
  // false on the very next page load.
  await page.reload();
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
});

// The End Block test above returned to the launcher and checked the SCREEN,
// then stopped — so it passed while ending a block left the exam permanently
// broken. endBlock() used to overwrite #MainContainerID, destroying #itemBody,
// which js/app.js caches from start(); the next block rendered into a detached
// node with nothing thrown and nothing logged. The screen said "This block has
// ended" while state reported 20 live items. Ending a block is only really
// tested by starting another one.
test('a block started AFTER ending one actually renders', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');
  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');

  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText', { timeout: 5000 });

  const live = await page.evaluate(() => {
    const stem = document.querySelector('#mainUI .ITSStemText');
    return {
      inDocument: !!stem && document.body.contains(stem),
      visible: !!stem && stem.getBoundingClientRect().width > 0,
      endedPanel: !!document.getElementById('blockEnded'),
      items: S1.state.count(),
      rail: document.querySelectorAll('#leftnav li[data-index]').length,
    };
  });
  assert.equal(live.inDocument, true, 'the new block must render into the live document');
  assert.ok(live.visible, 'the new block\'s stem must have layout, not be in a detached tree');
  assert.equal(live.endedPanel, false, 'the previous block\'s ended panel must be gone');
  assert.equal(live.items, 20);
  assert.equal(live.rail, 20, 'the rail must show the new block');
});

// Lab Values lives inside #MainContainerID too, so the same overwrite took it
// out. A block that ends and restarts must leave the tools working.
test('the tool panels still work after a block has ended and another begun', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');
  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.click('#LabValues');
  await page.waitForTimeout(200);
  const labs = await page.evaluate(() => {
    const el = document.getElementById('labsPane');
    return { present: !!el, visible: !!el && !el.hidden && el.getBoundingClientRect().width > 0,
             rows: document.querySelectorAll('#labsPane tr').length };
  });
  assert.equal(labs.present, true, '#labsPane must survive a block ending');
  assert.ok(labs.visible, 'Lab Values must still open');
  assert.ok(labs.rows > 20, `Lab Values must still have its table, got ${labs.rows} rows`);
  await page.click('#LabValues');
});

// Ending a block finalizes it: "you will not be able to revisit the questions".
test('the rail stops offering questions once the block has ended', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#leftnav li[data-index]').length), 10);

  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');

  assert.equal(await page.evaluate(() => document.querySelectorAll('#leftnav li[data-index]').length), 0,
    'rail rows must not stay live over a block that no longer exists');
  assert.ok(await page.evaluate(() => !!document.getElementById('blockEnded')),
    'the ended panel must still be up');
});

test('choosing a different size after a block starts a genuinely new one', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const first = await page.evaluate(() => S1.state.current().id);
  await page.click(`#opt-${first}-A`);

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#beginBlock');
  await page.check('#size30');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  const st = await examState();
  assert.equal(st.items, 30);
  assert.equal(st.seconds, 30 * 90);
  assert.equal(await page.evaluate(() => Object.keys(S1.state.get().answers).length), 0,
    'the new block must not inherit the old block\'s answers');
});

// Theme and zoom are Settings choices, not block state. Beginning another
// block installs a blank state, which is exactly where a preference silently
// gets reset.
test('a display preference survives starting another block', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.evaluate(() => { S1.tools.setTheme('white-on-black'); S1.app.refresh(); });
  assert.ok(await page.evaluate(() => document.documentElement.classList.contains('white-on-black')));

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#beginBlock');
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  assert.equal(await page.evaluate(() => S1.state.get().theme), 'white-on-black',
    'the theme chosen in the previous block must carry over');
  assert.ok(await page.evaluate(() => document.documentElement.classList.contains('white-on-black')),
    'and must still be applied to the document');
});
