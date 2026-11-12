// End-to-end gate for the pre-test screen: which screen is up, what Begin
// actually builds, and the three ways back.
//
// The unit tests either side of this one cover the pieces — js/blockplan.js's
// apportionment, js/launcher.js's markup, js/app.js's wiring against a stubbed
// DOM. What none of them can see is whether the pieces are connected: a
// perfect apportionment that the launcher never calls, or a Begin button
// wired to a handler that renders the wrong screen, passes every one of them.
// This drives the real page.

import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = [10, 20, 30, 40];

let browser, context, page;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// Every test gets a browser context of its own, so "what does a first-time
// load do" is actually being asked each time: no stored session, no stub
// block in sessionStorage, no timer still running from the test before.
//
// This used to be one shared page that cleared its storage and reloaded.
// That passed locally every time and then, on the Linux runner, once left a
// test waiting 30 seconds for a start screen that never came, straight after
// a test that ends with a block still running. What re-created the block
// between the clear and the reload was never identified. A new context has
// nothing to clear, and if the start screen is ever missing again the error
// now says what the page was showing instead.
beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 1280, height: 1024 } });
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await installApiStub(page);
  await page.goto('file://' + join(root, 'index.html'));
  try {
    await page.waitForSelector('#beginBlock');
  } catch (cause) {
    const seen = await page.evaluate(() => ({
      launcherHidden: document.getElementById('launcher')?.hidden,
      examHidden: document.getElementById('mainUI')?.hidden,
      sessionScreenHidden: document.getElementById('sessionScreen')?.hidden ?? 'absent',
      serverDown: !!document.getElementById('serverDown'),
      localStorage: Object.keys(localStorage),
      sessionStorage: Object.keys(sessionStorage),
    })).catch((e) => ({ unreadable: String(e) }));
    throw new Error(`the start screen did not appear: ${JSON.stringify({ seen, errors })}`, { cause });
  }
});
afterEach(async () => { await context.close(); });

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
  assert.equal(await page.isVisible('#beginExam'), true, 'the full Exam Mode entry point is missing');
  const radios = await page.evaluate(() =>
    [...document.querySelectorAll('input[name="blockSize"]')].map((r) => ({ v: r.value, on: r.checked })));
  assert.deepEqual(radios.map((r) => r.v), ['10', '20', '30', '40']);
  assert.deepEqual(radios.filter((r) => r.on).map((r) => r.v), ['40'], '40 is preselected');
});

test('Exam Mode runs tutorial → timed block → authorized break → next block without revealing a score', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  assert.equal(await page.isVisible('#mainUI'), false);
  assert.match(await page.textContent('.sessionTutorial'), /14|Tutorial/);

  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');
  const first = await page.evaluate(() => ({
    mode: S1.state.get().mode,
    count: S1.state.count(),
    block: document.querySelector('.BlockQuestionNumber').textContent.trim(),
    seconds: S1.state.get().blockSecondsRemaining,
  }));
  assert.equal(first.mode, 'exam');
  assert.equal(first.count, 20);
  assert.equal(first.block, 'Block: 1 of 14');
  assert.ok(first.seconds > 0 && first.seconds <= 1800);

  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('.sessionBreak');
  assert.equal(await page.$('#blockEnded'), null, 'Exam Mode must not show Study Mode results');
  assert.doesNotMatch(await page.textContent('.sessionBreak'), /correct|score/i);

  await page.click('[data-session-action="end-break"]');
  await page.waitForSelector('.ITSStemText');
  assert.equal(await page.textContent('.BlockQuestionNumber'), 'Block: 2 of 14');
});

test('leaving an Exam block for break closes every floating tool and the active media viewer', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');

  await page.evaluate(() => {
    const q = Object.assign({}, S1.state.current(), {
      media: {
        src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
        alt: 'transition cleanup fixture',
      },
    });
    S1.item.render(document.getElementById('itemBody'), q, {
      struck: [], strikeoutVisible: true,
    });
  });
  await page.click('#Note');
  await page.click('#Calculator');
  await page.click('#LabValues');
  await page.click('#TestInfoDiv');

  const before = await page.evaluate(() => ({
    notes: !document.getElementById('notes').hidden,
    calculator: !document.getElementById('calculator').hidden,
    labs: !document.getElementById('labsPane').hidden,
    overview: !document.getElementById('sessionStatusContainer').hidden,
    media: !document.querySelector('.s1-media-viewer').hidden,
  }));
  assert.deepEqual(before, {
    notes: true, calculator: true, labs: true, overview: true, media: true,
  }, 'setup must have every transient surface open');

  await page.click('#EndBlock');
  const duringConfirmation = await page.evaluate(() => ({
    modal: !document.getElementById('modal').hidden,
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    notes: document.getElementById('notes').hidden,
    calculator: document.getElementById('calculator').hidden,
    labs: document.getElementById('labsPane').hidden,
    overview: document.getElementById('sessionStatusContainer').hidden,
    media: document.querySelector('.s1-media-viewer').hidden,
  }));
  assert.deepEqual(duringConfirmation, {
    modal: true, inert: true, notes: true, calculator: true,
    labs: true, overview: true, media: true,
  }, 'a blocking confirmation must close body-level tools as soon as it opens');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('.sessionBreak');

  const afterState = await page.evaluate(() => ({
    notes: document.getElementById('notes').hidden,
    calculator: document.getElementById('calculator').hidden,
    labs: document.getElementById('labsPane').hidden,
    examOverview: document.getElementById('sessionStatusContainer').hidden,
    timeOverview: document.getElementById('timeStatusContainer').hidden,
    media: document.querySelector('.s1-media-viewer').hidden,
  }));
  assert.deepEqual(afterState, {
    notes: true, calculator: true, labs: true,
    examOverview: true, timeOverview: true, media: true,
  });
});

test('reloading during the tutorial resumes the authoritative session phase', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.reload();
  await page.waitForSelector('.sessionTutorial');
  assert.equal(await page.isVisible('#launcher'), false);
  assert.equal(await page.isVisible('#mainUI'), false);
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

// RETARGETED. This used to read window.STEP1_QUESTIONS and recompute the
// apportionment in the page. Neither exists client-side any more: the bank
// lives in Postgres and the sampler runs on the server. The distribution claim
// is gated by test/unit/blockplan.test.mjs, against the SAME js/blockplan.js
// the server require()s — so it now covers production code rather than a copy.
// What is still this tier's business is that the launcher asks for the size
// the reader actually selected.
test('Begin asks the server for the size the reader selected', async () => {
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  const calls = await page.evaluate(() => window.__stubCalls);
  assert.deepEqual(calls.filter((c) => c.call === 'createBlock').map((c) => c.size), [20],
    'the launcher must request exactly the selected size, once');
  assert.equal(await page.evaluate(() => S1.state.count()), 20);
});

test('one shared launcher lock prevents Exam and Study starts from racing', async () => {
  await page.evaluate(() => {
    window.__releaseExamStart = null;
    const realStart = S1.api.startExamSession;
    S1.api.startExamSession = function () {
      window.__stubCalls.push({ call: 'heldStartExamSession' });
      return new Promise((resolve) => {
        window.__releaseExamStart = async function () { resolve(await realStart()); };
      });
    };

    document.getElementById('beginExam').click();
    // A disabled button cannot be clicked by a person, but dispatch the event
    // directly as a second-tab/near-simultaneous delivery to gate the shared
    // handler lock as well as the visual disabled state.
    document.getElementById('launcher').dispatchEvent(new CustomEvent('s1:begin', {
      detail: { size: 20 }, bubbles: true,
    }));
  });

  assert.deepEqual(await page.evaluate(() => ({
    examDisabled: document.getElementById('beginExam').disabled,
    studyDisabled: document.getElementById('beginBlock').disabled,
    heldExamCalls: window.__stubCalls.filter((c) => c.call === 'heldStartExamSession').length,
    studyCalls: window.__stubCalls.filter((c) => c.call === 'createBlock').length,
  })), {
    examDisabled: true, studyDisabled: true, heldExamCalls: 1, studyCalls: 0,
  });

  await page.evaluate(() => window.__releaseExamStart());
  await page.waitForSelector('.sessionTutorial');
  assert.equal(await page.evaluate(() => window.__stubCalls.filter((c) => c.call === 'createBlock').length), 0,
    'the ignored Study start must not run after the Exam promise settles');
});

// The daily question limit (lib/exam/limits.ts) refuses with 429. That is not
// a lost connection, and the start screen must not say it is.
const limitError = () => {
  const error = new Error('POST /api/block -> 429');
  error.status = 429;
  error.body = { code: 'daily_limit', limit: 600, retryAt: '2030-01-04T15:45:00.000Z' };
  return error;
};

test('a study block refused by the daily limit says so on the start screen, not "cannot reach the server"', async () => {
  await page.evaluate((src) => {
    S1.api.createBlock = () => Promise.reject((new Function(`return (${src})()`))());
  }, limitError.toString());
  await page.click('#beginBlock');
  await page.waitForSelector('#launcher .launchError');
  const text = await page.innerText('#launcher .launchError');
  assert.match(text, /reached the limit of 600 questions in 24 hours/);
  assert.match(text, /You can start again after \S+/);
  assert.equal(await page.$('#serverDown'), null, 'the limit was reported as an unreachable server');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  // The buttons come back: the reader is not left on a dead screen.
  assert.equal(await page.isDisabled('#beginBlock'), false);
  assert.equal(await page.isDisabled('#beginExam'), false);
});

test('an exam day refused by the daily limit says so on the start screen', async () => {
  await page.evaluate((src) => {
    S1.api.startExamSession = () => Promise.reject((new Function(`return (${src})()`))());
  }, limitError.toString());
  await page.click('#beginExam');
  await page.waitForSelector('#launcher .launchError');
  assert.match(await page.innerText('#launcher .launchError'), /reached the limit of 600 questions in 24 hours/);
  assert.doesNotMatch(await page.innerText('#launcher .launchError'), /Check the connection/);
});

test('a study block that fails for any other reason is still reported as an unreachable server', async () => {
  await page.evaluate(() => {
    S1.api.createBlock = () => { const e = new Error('POST /api/block -> 500'); e.status = 500; e.body = null; return Promise.reject(e); };
  });
  await page.click('#beginBlock');
  await page.waitForSelector('#serverDown');
  assert.equal(await page.$('#launcher .launchError'), null);
});

test('letter shortcuts answer from non-item focus through the exam-level handler', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const focusedBefore = await page.evaluate(() => {
    const header = document.getElementById('InfoPanelFrameID');
    header.tabIndex = -1;
    header.focus();
    return {
      activeId: document.activeElement.id,
      insideItem: document.getElementById('itemBody').contains(document.activeElement),
    };
  });
  assert.deepEqual(focusedBefore, { activeId: 'InfoPanelFrameID', insideItem: false });

  await page.keyboard.press('b');
  const answered = await page.evaluate(() => ({
    answer: S1.state.get().answers[S1.state.current().id],
    checked: document.querySelector('.ITSMCOptionMarker[value="B"]').checked,
    focused: document.activeElement.value,
  }));
  assert.deepEqual(answered, { answer: 'B', checked: true, focused: 'B' });
});

test('navigating away from a media item pauses the viewer before its host is detached', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  const result = await page.evaluate(() => {
    const q = Object.assign({}, S1.state.current(), {
      media: { kind: 'audio', src: 'data:audio/wav;base64,UklGRgQAAABXQVZF', alt: 'pause fixture' },
    });
    S1.item.render(document.getElementById('itemBody'), q, {
      struck: [], strikeoutVisible: true,
    });
    const audio = document.querySelector('audio');
    const oldHost = document.querySelector('[data-media-host]');
    let pauses = 0;
    audio.pause = () => { pauses++; };
    document.getElementById('Next').focus();
    S1.app.go(1);
    return { pauses, oldConnected: oldHost.isConnected, focused: document.activeElement.id };
  });

  assert.deepEqual(result, { pauses: 1, oldConnected: false, focused: 'Next' });
});

test('End Block stays blocking while pending, remains retryable on failure, and unlocks on success', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.evaluate(() => {
    window.__endAttempts = 0;
    window.__rejectFirstEnd = null;
    S1.api.endBlock = function () {
      window.__endAttempts++;
      if (window.__endAttempts === 1) {
        return new Promise((_resolve, reject) => { window.__rejectFirstEnd = reject; });
      }
      return Promise.resolve({ results: [], score: { right: 0, total: S1.state.count() } });
    };
  });

  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  const pending = await page.evaluate(() => ({
    modalVisible: !document.getElementById('modal').hidden,
    busy: document.getElementById('modal').getAttribute('aria-busy'),
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    disabled: [...document.querySelectorAll('#modal button')].every((button) => button.disabled),
    submitting: S1.modals.isSubmitting(),
  }));
  assert.deepEqual(pending, {
    modalVisible: true, busy: 'true', inert: true, disabled: true, submitting: true,
  });

  await page.evaluate(() => window.__rejectFirstEnd(new Error('fixture network failure')));
  await page.waitForSelector('#modal .modalSubmitError');
  const failed = await page.evaluate(() => ({
    modalVisible: !document.getElementById('modal').hidden,
    busy: document.getElementById('modal').getAttribute('aria-busy'),
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    enabled: [...document.querySelectorAll('#modal button')].every((button) => !button.disabled),
    submitting: S1.modals.isSubmitting(),
    attempts: window.__endAttempts,
  }));
  assert.deepEqual(failed, {
    modalVisible: true, busy: null, inert: true, enabled: true, submitting: false, attempts: 1,
  });

  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('#blockEnded');
  const succeeded = await page.evaluate(() => ({
    modalHidden: document.getElementById('modal').hidden,
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    ariaHidden: document.getElementById('mainUI').getAttribute('aria-hidden'),
    submitting: S1.modals.isSubmitting(),
    attempts: window.__endAttempts,
  }));
  assert.deepEqual(succeeded, {
    modalHidden: true, inert: false, ariaHidden: 'false', submitting: false, attempts: 2,
  });
});

test('a failed manual submission that crosses zero becomes a non-dismissible Timeout retry', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.evaluate(() => {
    S1.state.get().blockSecondsRemaining = 1;
    S1.state.get().daySecondsRemaining = 100;
    window.__zeroEndAttempts = 0;
    window.__rejectZeroEnd = null;
    S1.api.endBlock = function () {
      window.__zeroEndAttempts++;
      if (window.__zeroEndAttempts === 1) {
        return new Promise((_resolve, reject) => { window.__rejectZeroEnd = reject; });
      }
      return Promise.resolve({ results: [], score: { right: 0, total: S1.state.count() } });
    };
  });

  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForFunction(() => S1.state.get().blockSecondsRemaining === 0);
  await page.evaluate(() => window.__rejectZeroEnd(new Error('fixture network failure')));
  await page.waitForSelector('#modal .modalSubmitError');

  const failed = await page.evaluate(() => ({
    kind: S1.modals.activeKind(),
    closeActions: document.querySelectorAll('#modal [data-action="close"]').length,
    endActions: document.querySelectorAll('#modal [data-action="end"]').length,
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    seconds: S1.state.get().blockSecondsRemaining,
  }));
  assert.deepEqual(failed, {
    kind: 'timeout', closeActions: 0, endActions: 1, inert: true, seconds: 0,
  });

  await page.click('#modal [data-action="end"]');
  await page.waitForSelector('#blockEnded');
  assert.equal(await page.evaluate(() => window.__zeroEndAttempts), 2);
});

test('dragged Help coordinates never leak into alert or fullscreen modal geometry', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="help"]');
  await page.evaluate(() => {
    document.getElementById('modal').style.inset = '200px auto auto 340px';
  });
  await page.click('#modal .closeButton');

  const geometry = await page.evaluate(() => {
    const rect = () => {
      const r = document.getElementById('modal').getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    S1.modals.show('timeout');
    const timeout = rect();
    S1.modals.hide();
    S1.modals.show('unauthorizedbreak');
    const unauthorized = rect();
    const inlineStyle = document.getElementById('modal').getAttribute('style');
    S1.modals.hide();
    return { timeout, unauthorized, inlineStyle };
  });
  assert.deepEqual(geometry.timeout, { x: 106, y: 61, width: 1174, height: 905 });
  assert.deepEqual(geometry.unauthorized, { x: 0, y: 0, width: 1280, height: 1024 });
  assert.equal(geometry.inlineStyle, null);
});

// RETARGETED. A stubbed API returns fixed items, so "two blocks differ" would
// be asserting the stub. Randomness of the draw is gated in
// test/unit/blockplan.test.mjs, which asserts >90% distinct blocks across 200
// seeds AND that 200 blocks collectively touch every item in the bank. What
// this tier can still prove is that the client asks the server for a NEW block
// each time rather than replaying the one it already has.
test('starting another block asks the server again rather than reusing the last', async () => {
  const runOnce = async () => {
    await page.check('#size20');
    await page.click('#beginBlock');
    await page.waitForSelector('.ITSStemText');
    const id = await page.evaluate(() => S1.state.get().blockId);
    await page.click('#Tools');
    await page.click('.tools-menu__item[data-action="restart"]');
    await page.waitForSelector('#beginBlock');
    return id;
  };
  const first = await runOnce();
  const second = await runOnce();

  assert.notEqual(first, second, 'the second block reused the first block id');
  const calls = await page.evaluate(() => window.__stubCalls.filter((c) => c.call === 'createBlock'));
  assert.equal(calls.length, 2, `expected 2 createBlock calls, got ${calls.length}`);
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

test('Return to Start waits for server abandonment before exposing a new launcher', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.evaluate(() => {
    const abandon = S1.api.abandonBlock;
    window.__releaseAbandon = null;
    S1.api.abandonBlock = function (id) {
      return new Promise((resolve) => {
        window.__releaseAbandon = async function () { resolve(await abandon(id)); };
      });
    };
  });
  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForFunction(() => typeof window.__releaseAbandon === 'function');

  assert.deepEqual(await page.evaluate(() => ({
    launcher: !document.getElementById('launcher').hidden,
    exam: !document.getElementById('mainUI').hidden,
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    blockId: S1.state.get().blockId,
  })), {
    launcher: false, exam: true, inert: true, blockId: 'stub-block-1',
  });

  await page.evaluate(() => window.__releaseAbandon());
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'beginExam');
});

test('a failed Return to Start keeps the current block and reports the server failure', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const blockId = await page.evaluate(() => S1.state.get().blockId);
  await page.evaluate(() => {
    S1.api.abandonBlock = async function () { throw new Error('fixture offline'); };
  });

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#serverDown');

  assert.deepEqual(await page.evaluate(() => ({
    launcher: !document.getElementById('launcher').hidden,
    exam: !document.getElementById('mainUI').hidden,
    inert: document.getElementById('mainUI').hasAttribute('inert'),
    blockId: S1.state.get().blockId,
  })), { launcher: false, exam: true, inert: false, blockId });
});

test('Help restores Settings focus and cannot remain over a launcher transition', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="help"]');
  await page.click('#modal .closeButton');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'Tools');

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="help"]');
  await page.evaluate(() => {
    document.getElementById('Tools').click();
    document.querySelector('.tools-menu__item[data-action="restart"]').click();
  });
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await page.evaluate(() => ({
    modalHidden: document.getElementById('modal').hidden,
    launcher: !document.getElementById('launcher').hidden,
    focused: document.activeElement.id,
  })), { modalHidden: true, launcher: true, focused: 'beginExam' });
});

test('End Block finishes the block, and its Return to Start Screen goes back', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');

  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.waitForSelector('#blockEnded');

  assert.deepEqual(await page.evaluate(() => ({
    railInert: document.getElementById('railNav').hasAttribute('inert'),
    headerInert: document.getElementById('InfoPanelFrameID').hasAttribute('inert'),
    footerInert: document.getElementById('ControlPanelFrameID').hasAttribute('inert'),
    focused: document.activeElement.id,
  })), { railInert: true, headerInert: true, footerInert: true, focused: 'backToStart' });

  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'beginExam');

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
