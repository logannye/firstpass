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
import { loadBank } from '../tools/audit-bank.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = [10, 20, 30, 40];

let browser, context, page;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// Every test gets a browser context of its own, so "what does a first-time
// load do" is actually being asked each time: no stored session, nothing held
// by the stub (test/api-stub.mjs keeps one store for each page), no timer
// still running from the test before.
//
// This used to be one shared page that cleared its storage and reloaded.
// That passed locally every time and then, on the Linux runner, once left a
// test waiting 30 seconds for a start screen that never came, straight after
// a test that ends with a block still running. What re-created the block
// between the clear and the reload was not identified at the time.
//
// The likely answer, found later, is that nothing re-created it. The stub
// then kept its block in the page's sessionStorage, and on a busy machine
// Chromium does not always carry a change made to sessionStorage just before
// a reload over to the reloaded page. On 2026-11-13 the shared-page setup
// was replayed step for step against the stub as it then was, on macOS,
// eight copies at once: in 10 of 12,800 runs the reloaded page had the
// block's entry back, although the page it replaced had emptied its
// sessionStorage and still had it empty when it was hidden, and the exam
// screen came up where the start screen was expected. That is the failure as
// it was described. Whether it is what happened on the runner that day
// cannot be checked, because what that page was showing was not captured.
//
// The stub now keeps its state in the test process and nothing in the page's
// storage. A new context still has nothing to clear, and if the start screen
// is ever missing again the error says what the page was showing instead.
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

const checkedSize = () => page.evaluate(() =>
  [...document.querySelectorAll('input[name="blockSize"]')].filter((r) => r.checked).map((r) => r.value));

test('Study answer checks lock only the committed choice and keep the figure beside the paused rationale', async () => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 720 });
  assert.equal(await page.locator('#studyFeedback').inputValue(), 'block');
  await page.selectOption('#studyFeedback', 'item');
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.click('#Tools');
  await page.click('#tools-zoom');
  await page.click('[data-value="zoom125"]');
  assert.ok(await page.locator('html.zoom125').count());
  assert.ok(await page.locator('#checkAnswer').isDisabled());
  const figure = await page.locator('.s1-media-image').getAttribute('src');
  await page.check('#opt-stub-001-A');
  await page.check('#opt-stub-001-B');
  assert.equal(await page.locator('#studyFeedbackHeading').count(), 0);
  assert.ok(await page.locator('#opt-stub-001-B').isChecked());
  await page.click('#checkAnswer');
  await page.waitForSelector('#studyFeedbackHeading');
  assert.equal(await page.locator('#studyFeedbackHeading').innerText(), 'Incorrect');
  const rationale = page.locator('.studyFeedbackCopy');
  assert.match(await rationale.innerText(), /Your answer\s+B\./);
  assert.match(await rationale.innerText(), /Correct answer\s+A\./);
  const image = page.locator('.studyFeedbackExhibit .s1-media-image');
  assert.equal(await image.getAttribute('src'), figure);
  await image.evaluate(image => image.decode());
  const [pic, text] = await Promise.all([image.boundingBox(), rationale.locator('p').first().boundingBox()]);
  assert.ok(pic && text && pic.width > 100 && pic.height > 80);
  assert.ok(pic.y >= 0 && pic.y + pic.height <= 720 && text.y >= 0 && text.y + text.height <= 720);
  assert.ok(pic.x + pic.width <= text.x || text.x + text.width <= pic.x, 'exhibit and rationale overlap');
  const seconds = await page.locator('#block').innerText();
  await page.reload();
  await page.waitForSelector('.studyFeedbackClock');
  assert.equal(await page.locator('#block').innerText(), seconds);
  await page.clock.runFor(3500);
  assert.equal(await page.locator('#block').innerText(), seconds);
  await page.click('#ProceedBtn');
  await page.waitForSelector('#opt-stub-002-A');
  await page.clock.runFor(2500);
  await page.waitForFunction(before => document.querySelector('#block').innerText !== before, seconds);
  assert.ok(await page.locator('#opt-stub-002-A').isEnabled());
});

test('a link that asks for a size opens the launcher with that size chosen', async () => {
  await page.goto('file://' + join(root, 'index.html') + '?size=10');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await checkedSize(), ['10']);
  assert.deepEqual(await screens(), { launcher: true, exam: false }, 'the link chooses a size and starts nothing');
});

async function openDashboardQuickStart() {
  await page.evaluate(() => sessionStorage.setItem('firstpass.quick-study', '10'));
  await page.goto('file://' + join(root, 'index.html') + '?size=10&start=study');
}

async function openReportPractice(field, key, marker) {
  const query = '?size=10&start=study&' + field + '=' + key;
  await page.evaluate(intent => sessionStorage.setItem('firstpass.quick-study', intent),
    marker ?? '/exam/index.html' + query);
  await page.goto('file://' + join(root, 'index.html') + query);
}

for (const [field, key] of [['system', 'cardiovascular'], ['discipline', 'physiology']]) {
  test(`a report activation starts ten unseen questions for its ${field} in one request`, async () => {
    await openReportPractice(field, key);
    await page.waitForSelector('.ITSStemText');
    assert.deepEqual(await page.evaluate(() => window.__stubCalls.filter(x => x.call === 'createBlock')),
      [{ call: 'createBlock', size: 10, focus: { [field]: key } }]);
    assert.deepEqual(await page.evaluate(() => [window.__availabilityReads || 0, window.__resumeReads || 0]), [0, 0]);
    assert.equal((await examState()).items, 10);
    await page.reload();
    await page.waitForSelector('.ITSStemText');
    assert.equal(await page.evaluate(() => window.__stubCalls.filter(x => x.call === 'createBlock').length), 0);
  });
}

test('a report link with a mismatched intent opens its own topic in setup', async () => {
  await openReportPractice('system', 'cardiovascular', '10');
  await page.waitForSelector('#beginBlock:enabled');
  assert.equal(await page.inputValue('#studySystem'), 'cardiovascular');
  assert.equal(await page.inputValue('#studySubject'), '');
  assert.deepEqual(await checkedSize(), ['10']);
  assert.equal(await page.evaluate(() => window.__stubCalls.filter(x => x.call === 'createBlock').length), 0);
});

test('a report link with an unknown topic offers a way back without starting a mixed block', async () => {
  await openReportPractice('discipline', 'unrecognized');
  await page.getByRole('alert').filter({ hasText: 'unknown topic' }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Back to your dashboard' }).getAttribute('href'), '/dashboard');
  assert.equal(await page.evaluate(() => window.__stubCalls.filter(x => x.call === 'createBlock').length), 0);
});

test('a report start with fewer than ten unseen keeps the exact topic and reports the shortage', async () => {
  await openReportPractice('discipline', 'pharmacology');
  await page.locator('#studyAvailability').filter({ hasText: '6 unseen' }).waitFor();
  assert.equal(await page.inputValue('#studySubject'), 'pharmacology');
  assert.equal(await page.isDisabled('#beginBlock'), true);
  assert.deepEqual(await page.evaluate(() => window.__stubCalls.filter(x => x.call === 'createBlock')),
    [{ call: 'createBlock', size: 10, focus: { discipline: 'pharmacology' } }]);
});

test('a report start with a concurrent active block offers Resume without presenting it as new practice', async () => {
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const original = await page.evaluate(() => S1.state.get().blockId);
  await openReportPractice('system', 'cardiovascular');
  await page.getByRole('link', { name: 'Resume session' }).waitFor();
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.evaluate(async () => (await S1.api.activeBlock()).blockId), original);
});

test('dashboard quick start opens ten questions once and a revisited URL only restores active work', async () => {
  await openDashboardQuickStart();
  await page.waitForSelector('.ITSStemText');
  const id = await page.evaluate(() => S1.state.get().blockId);
  assert.equal((await examState()).items, 10);
  assert.equal(await page.evaluate(() => window.__resumeReads || 0), 0, 'start does not make a preliminary resume request');
  assert.equal(await page.evaluate(() => window.__availabilityReads || 0), 0, 'one-click mixed does not wait for topic selection');
  assert.deepEqual(await page.evaluate(() => window.__stubCalls.filter((x) => x.call === 'createBlock')),
    [{ call: 'createBlock', size: 10 }]);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('firstpass.quick-study')), null);
  await page.click('.ITSMCOptionMarker[value="B"]');
  await page.click('#Next');
  await page.reload();
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await page.evaluate(() => ({
    id: S1.state.get().blockId, index: S1.state.get().currentIndex, answers: Object.values(S1.state.get().answers),
    starts: window.__stubCalls.filter((x) => x.call === 'createBlock').length,
  })), { id, index: 1, answers: ['B'], starts: 0 });

  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#beginBlock');
  await page.goBack();
  await page.goForward();
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.deepEqual(await checkedSize(), ['10']);
  assert.equal(await page.evaluate(() => window.__stubCalls.filter((x) => x.call === 'createBlock').length), 0);
});

test('quick start resumes a different-sized study block and preserves its answers', async () => {
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const id = await page.evaluate(() => S1.state.get().blockId);
  await page.click('.ITSMCOptionMarker[value="B"]');
  await openDashboardQuickStart();
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await page.evaluate(() => ({
    id: S1.state.get().blockId, size: S1.state.count(), answers: Object.values(S1.state.get().answers),
    startOrResumeRequests: window.__stubCalls.filter((x) => x.call === 'createBlock').length,
  })), { id, size: 20, answers: ['B'], startOrResumeRequests: 1 });
});

test('quick start resumes an exam tutorial without starting a separate study block', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('[data-session-action="finish-tutorial"]');
  await openDashboardQuickStart();
  await page.waitForSelector('[data-session-action="finish-tutorial"]');
  assert.equal(await page.evaluate(() => window.__resumeReads), 1, 'recover the tutorial after the Study POST is refused');
  assert.equal(await page.evaluate(() => window.__stubCalls.filter((x) => x.call === 'createBlock').length), 1);
  assert.equal(await page.evaluate(async () => (await S1.api.activeBlock()).blockId), null);
  assert.equal(await page.isVisible('#launcher'), false);
});

test('a quick activation restores the active exam block and, after submission, its break', async () => {
  await page.click('#beginExam');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.click('.ITSMCOptionMarker[value="B"]');
  const blockId = await page.evaluate(() => S1.state.get().blockId);
  await openDashboardQuickStart();
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await page.evaluate(() => ({
    id: S1.state.get().blockId, mode: S1.state.get().mode, answers: Object.values(S1.state.get().answers),
    requests: window.__stubCalls, reads: window.__resumeReads || 0,
  })), { id: blockId, mode: 'exam', answers: ['B'], requests: [{ call: 'createBlock', size: 10 }], reads: 0 });

  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('.sessionBreak');
  await openDashboardQuickStart();
  await page.waitForSelector('.sessionBreak');
  assert.deepEqual(await page.evaluate(async () => ({
    id: (await S1.api.activeBlock()).blockId, requests: window.__stubCalls, reads: window.__resumeReads,
  })), { id: null, requests: [{ call: 'createBlock', size: 10 }], reads: 1 });
});

for (const asked of ['15', '0', '400', 'ten', '10.5', '']) {
  test(`a link that asks for the size "${asked}" is not followed: 40 stays chosen`, async () => {
    await page.goto('file://' + join(root, 'index.html') + '?size=' + asked);
    await page.waitForSelector('#beginBlock');
    assert.deepEqual(await checkedSize(), ['40']);
  });
}

// The start screen as a confirm step. A reader who pressed "Start a question
// block" on a new account's dashboard arrives with that block first on the
// screen, chosen, named on its button, and under the keyboard: Enter begins
// it. Before, the keyboard sat on Begin Exam, the eight-hour day.
const startScreen = () => page.evaluate(() => {
  return {
    focus: document.activeElement.id,
    first: document.querySelector('.launchSheet > section').classList.contains('launchStudy') ? 'study' : 'exam',
    card: document.querySelector('.launchCard').getAttribute('aria-labelledby'),
    cards: document.querySelectorAll('.launchCard').length,
    lead: document.querySelector('h1.launchTitle').textContent,
    button: document.getElementById('beginBlock').textContent,
  };
});
const open = async (query) => {
  await page.goto('file://' + join(root, 'index.html') + query);
  await page.waitForSelector('#beginBlock');
};

test('with nothing asked for, Exam Mode leads and holds the keyboard', async () => {
  assert.deepEqual(await startScreen(), {
    focus: 'beginExam', first: 'exam', card: 'examModeHeading', cards: 1,
    lead: 'Choose a full exam-day simulation or a shorter study block.',
    button: 'Begin 40-question block',
  });
});

// The line at the top is the screen's title. It was a paragraph in the body
// face at the body size, and read as one more line of text.
test('the line at the top is drawn as the title: the one h1, in the headings\' colour, larger than they are', async () => {
  for (const query of ['', '?size=10']) {
    await open(query);
    const seen = await page.evaluate(() => {
      const style = (el) => { const c = getComputedStyle(el); return { size: parseFloat(c.fontSize), weight: c.fontWeight, color: c.color }; };
      const section = style(document.querySelector('h2.launchHeading'));
      const body = style(document.querySelector('.launchStudyLead'));
      const title = style(document.querySelector('h1.launchTitle'));
      return { h1s: [...document.querySelectorAll('h1')].filter((h) => h.getClientRects().length).length, title, section, body, top: document.querySelector('.launchSheet').firstElementChild.className };
    });
    assert.equal(seen.h1s, 1, query);
    assert.equal(seen.top, 'launchTitle', query);
    assert.equal(seen.title.weight, '700', query);
    assert.equal(seen.title.color, seen.section.color, query);
    assert.ok(seen.title.size > seen.section.size && seen.section.size >= seen.body.size, `${query}: ${JSON.stringify(seen)}`);
  }
});

// The way off the start screen for a reader who decides against a block: one
// link to the dashboard, in the space the sheet already left above its title.
// Before it, the only way back was the browser's own Back button. The title
// was at 56px before the link was added (measured 2026-11-17 at each of these
// windows) and has to be there after.
const homeLink = () => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
  const link = document.getElementById('toDashboard');
  const launcher = document.getElementById('launcher');
  return {
    tag: link.tagName, text: link.textContent, href: link.getAttribute('href'),
    links: launcher.querySelectorAll('a').length,
    link: box(link), title: box(document.querySelector('h1.launchTitle')),
    color: getComputedStyle(link).color, titleColor: getComputedStyle(document.querySelector('h1.launchTitle')).color,
    sideways: launcher.scrollWidth - launcher.clientWidth,
    focus: document.activeElement.id,
  };
});

test('the start screen has a link back to the dashboard, above the title, and the title has not moved', async () => {
  for (const [query, focus] of [['', 'beginExam'], ['?size=10', 'beginBlock'], ['?start=study', 'beginBlock']]) {
    await open(query);
    const seen = await homeLink();
    assert.deepEqual({ tag: seen.tag, text: seen.text, href: seen.href, links: seen.links },
      { tag: 'A', text: 'Back to your dashboard', href: '/dashboard', links: 1 }, query);
    assert.equal(await page.isVisible('#toDashboard'), true, query);
    assert.equal(seen.title.top, 56, `${query}: the title moved: ${JSON.stringify(seen)}`);
    assert.ok(seen.link.top >= 0 && seen.link.bottom <= seen.title.top, `${query}: ${JSON.stringify(seen)}`);
    assert.equal(seen.link.left, seen.title.left, `${query}: the link does not share the title's left edge`);
    assert.equal(seen.color, seen.titleColor, query);
    assert.equal(seen.color, 'rgb(40, 50, 148)', query);
    // The keyboard still starts on the button of the half that leads.
    assert.equal(seen.focus, focus, query);
  }
});

// The link is an ordinary one: nothing on the page takes the click from the
// browser. The listener here is the last to hear the click; it notes whether
// anything cancelled it and then cancels it itself, so this page stays open.
test('the link back to the dashboard is left to the browser, and the keyboard reaches it', async () => {
  const cancelled = await page.evaluate(() => {
    let seen = null;
    window.addEventListener('click', (e) => { seen = e.defaultPrevented; e.preventDefault(); });
    document.getElementById('toDashboard').click();
    return seen;
  });
  assert.equal(cancelled, false);
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  // It comes before every control of the sheet, so one Shift+Tab from the
  // first button reaches it, and it shows where the keyboard is.
  await page.keyboard.press('Shift+Tab');
  const focused = await page.evaluate(() => {
    const el = document.activeElement, cs = getComputedStyle(el);
    return { id: el.id, outline: cs.outlineStyle, width: cs.outlineWidth };
  });
  assert.deepEqual(focused, { id: 'toDashboard', outline: 'solid', width: '2px' });
});

test('in a narrow window the link back to the dashboard stays inside it, and nothing scrolls sideways', async () => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open('');
  const seen = await homeLink();
  assert.ok(seen.link.left >= 0 && seen.link.right <= 375, JSON.stringify(seen));
  assert.equal(seen.link.left, seen.title.left);
  assert.equal(seen.title.top, 56, JSON.stringify(seen));
  assert.ok(seen.link.bottom <= seen.title.top, JSON.stringify(seen));
  assert.equal(seen.sideways, 0);
});

test('in the white-on-black scheme the link back to the dashboard takes the title\'s colour', async () => {
  await page.evaluate(() => { S1.tools.setTheme('white-on-black'); });
  const seen = await homeLink();
  assert.equal(seen.color, 'rgb(148, 234, 255)');
  assert.equal(seen.color, seen.titleColor);
});

// A refusal is written at the top of the sheet, which pushes the sheet's own
// lines down. The link is not on the sheet, so it stays where it was, above.
test('a refusal on the start screen is written under the link back to the dashboard, not over it', async () => {
  await page.evaluate(() => {
    S1.api.startExamSession = () => Promise.reject(Object.assign(new Error('plan required'), {
      status: 402, body: { code: 'plan', pricing: '/pricing' },
    }));
  });
  await page.click('#beginExam');
  await page.waitForSelector('#launcher .launchError');
  const seen = await page.evaluate(() => {
    const top = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top);
    const bottom = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().bottom);
    return { linkBottom: bottom('#toDashboard'), errorTop: top('#launcher .launchError'), errorBottom: bottom('#launcher .launchError'), titleTop: top('h1.launchTitle') };
  });
  assert.equal(await page.isVisible('#toDashboard'), true);
  assert.ok(seen.linkBottom <= seen.errorTop && seen.errorBottom <= seen.titleTop, JSON.stringify(seen));
});

test('a link to a ten-question block opens on that block: first, chosen, named and under the keyboard', async () => {
  await open('?size=10');
  assert.deepEqual(await startScreen(), {
    focus: 'beginBlock', first: 'study', card: 'studyModeHeading', cards: 1,
    lead: 'Choose a study block or a full exam-day simulation.',
    button: 'Begin 10-question block',
  });
  assert.deepEqual(await screens(), { launcher: true, exam: false }, 'the link starts nothing');
  // Enter is the confirmation.
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ITSStemText');
  assert.equal((await examState()).items, 10);
});

test('a link to a study block with no size opens on Study Mode at the usual size', async () => {
  await open('?start=study');
  const seen = await startScreen();
  assert.deepEqual([seen.focus, seen.first, seen.card, seen.button], ['beginBlock', 'study', 'studyModeHeading', 'Begin 40-question block']);
  assert.deepEqual(await checkedSize(), ['40']);
});

test('Customize shows the intersection count and starts ten new cardiovascular physiology questions', async () => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 20 } });
  await open('?start=study');
  const system = page.getByLabel('Organ system', { exact: true });
  const subject = page.getByLabel('Subject', { exact: true });
  assert.equal(await page.evaluate(() => window.__availabilityReads || 0), 0);
  await system.selectOption('cardiovascular');
  await page.waitForFunction(() => document.querySelector('#studyAvailability')?.textContent.includes('28 unseen'));
  await subject.selectOption('physiology');
  await page.waitForFunction(() => document.querySelector('#studyAvailability')?.textContent.includes('12 unseen'));
  assert.deepEqual(await checkedSize(), ['10']);
  assert.equal(await page.textContent('#beginBlock'), 'Begin 10 new questions');
  for (const el of [system, subject]) assert.equal(await el.evaluate((el) => getComputedStyle(el).fontSize), '20px');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await page.evaluate(() => window.__stubCalls.filter((x) => x.call === 'createBlock')),
    [{ call: 'createBlock', size: 10, focus: { system: 'cardiovascular', discipline: 'physiology' } }]);
  assert.equal((await examState()).items, 10);
});

test('a changed unseen count keeps the selected topic and does not silently start mixed practice', async () => {
  await open('?start=study');
  await page.selectOption('#studySystem', 'cardiovascular');
  await page.selectOption('#studySubject', 'physiology');
  await page.evaluate(() => {
    S1.api.studyAvailability = async () => ({ unseen: 8 });
    S1.api.createBlock = async () => {
      throw Object.assign(new Error('insufficient unseen'), { status: 409, body: { code: 'insufficient_unseen', available: 8 } });
    };
  });
  await page.click('#beginBlock');
  await page.waitForFunction(() => document.querySelector('#studyAvailability')?.textContent.includes('8 unseen'));
  assert.equal(await page.inputValue('#studySystem'), 'cardiovascular');
  assert.equal(await page.inputValue('#studySubject'), 'physiology');
  assert.equal(await page.isDisabled('#beginBlock'), true);
  assert.deepEqual(await screens(), { launcher: true, exam: false });
});

test('changing topics while counts load keeps the picker usable and displays only the current count', async () => {
  await open('?start=study');
  await page.evaluate(() => {
    S1.api.studyAvailability = (focus) => new Promise((resolve) => {
      window.__topicReads ??= {};
      window.__topicReads[[focus.system, focus.discipline].filter(Boolean).join('/')] = resolve;
    });
  });
  const subject = page.locator('#studySubject');
  await page.selectOption('#studySystem', 'cardiovascular');
  assert.equal(await subject.isEnabled(), true);
  assert.equal(await page.isDisabled('#beginBlock'), true);
  await subject.selectOption('physiology');
  await page.evaluate(() => window.__topicReads['cardiovascular/physiology']({ unseen: 12 }));
  await page.waitForFunction(() => document.querySelector('#studyAvailability')?.textContent.includes('12 unseen'));
  await page.evaluate(() => window.__topicReads.cardiovascular({ unseen: 3 }));
  assert.match(await page.textContent('#studyAvailability'), /12 unseen/);
  assert.equal(await page.isEnabled('#beginBlock'), true);
});

test('a subject with too few unseen questions requires an explicit smaller size or a new topic', async () => {
  await open('?size=20&start=study');
  const focus = page.locator('#studySubject');
  await focus.selectOption('physiology');
  assert.match(await page.textContent('#studyAvailability'), /\b17\b.*unseen/i);
  assert.deepEqual(await checkedSize(), ['20'], 'an explicitly requested size is preserved');
  assert.equal(await page.isDisabled('#beginBlock'), true);
  await page.check('#size10');
  assert.equal(await page.isEnabled('#beginBlock'), true);
  await focus.selectOption('pharmacology');
  assert.match(await page.textContent('#studyAvailability'), /\b6\b.*unseen/i);
  assert.equal(await page.isDisabled('#beginBlock'), true);
  await focus.selectOption('');
  assert.equal(await page.isEnabled('#beginBlock'), true);
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  assert.deepEqual(await page.evaluate(() => window.__stubCalls.filter((x) => x.call === 'createBlock')), [{ call: 'createBlock', size: 10 }]);
});

for (const query of ['?start=exam', '?start=', '?start=studyhall', '?restart=study', '?size=15']) {
  test(`the address "${query}" asks for nothing: Exam Mode leads`, async () => {
    await open(query);
    const seen = await startScreen();
    assert.deepEqual([seen.focus, seen.first, seen.card], ['beginExam', 'exam', 'examModeHeading']);
  });
}

test('the study button follows the size chosen', async () => {
  for (const n of SIZES) {
    await page.check('#size' + n);
    assert.equal(await page.textContent('#beginBlock'), `Begin ${n}-question block`);
  }
  // By keyboard too: the arrow keys move the choice, and the button with it.
  await page.focus('#size40');
  await page.keyboard.press('ArrowUp');
  assert.deepEqual(await checkedSize(), ['30']);
  assert.equal(await page.textContent('#beginBlock'), 'Begin 30-question block');
});

test('back on the start screen after a block, a reader who came for a study block still has Study Mode first', async () => {
  await open('?size=10');
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.click('#Tools');
  await page.click('.tools-menu__item[data-action="restart"]');
  await page.waitForSelector('#beginBlock');
  const seen = await startScreen();
  assert.deepEqual([seen.focus, seen.first, seen.card], ['beginBlock', 'study', 'studyModeHeading']);
  // The link's size is followed once; after that it is the size last used.
  assert.deepEqual(await checkedSize(), ['20']);
  assert.equal(seen.button, 'Begin 20-question block');
});

test('both single-column modes and their start buttons fit the laptop without scrolling', async () => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const cdp = await context.newCDPSession(page);
  const sentence = 'Runs the post-May 14, 2026 Step 1 format: 14 timed blocks of 20 items, ' +
    'a five-minute optional tutorial, and a shared 55-minute break bank within an eight-hour testing day.';

  async function verifyInitialFit(size, query, topic) {
    const geometry = await page.locator('#launcher').evaluate(launcher => {
      const sections = [...launcher.querySelectorAll('.launchSheet > section')];
      const controls = [...launcher.querySelectorAll('#studySystem, #studySubject, #studyAvailability, #studyFeedback, input[name="blockSize"], #beginBlock, #beginExam')];
      const inside = rect => rect.width > 0 && rect.height > 0 && rect.top >= 0 &&
        rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
      return {
        scroll: [window.scrollY, launcher.scrollTop],
        sectionsOutsideViewport: sections.filter(el => !inside(el.getBoundingClientRect())).map(el => el.className),
        controls: controls.length,
        unreachable: controls.filter(el => {
          const r = el.getBoundingClientRect();
          return !inside(r) || !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }).map(el => el.id),
        disabledActions: controls.filter(el => el.tagName === 'BUTTON' && el.disabled).map(el => el.id),
      };
    });
    assert.deepEqual(geometry, { scroll: [0, 0], sectionsOutsideViewport: [], controls: 10,
      unreachable: [], disabledActions: [] }, JSON.stringify({ size, query, topic, geometry }));
  }

  for (const size of [16, 20]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
    for (const query of ['?start=study', '']) {
      await open(query);
      await verifyInitialFit(size, query, 'mixed');
      const format = page.locator('.launchExam > p').first();
      const seen = await format.evaluate(paragraph => {
        const launcher = document.getElementById('launcher');
        const [first, second] = launcher.querySelectorAll('.launchSheet > section');
        const rules = getComputedStyle(first);
        const radios = [...launcher.querySelectorAll('input[type="radio"][name="blockSize"]')].map(el => el.getBoundingClientRect());
        const facts = [...launcher.querySelectorAll('.launchFacts span')];
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        const lines = [...range.getClientRects()];
        const box = paragraph.getBoundingClientRect();
        return {
          lead: first.querySelector('h2').textContent, leadFramed: first.classList.contains('launchCard') &&
            parseFloat(rules.borderTopWidth) > 0 && rules.backgroundColor === 'rgb(255, 255, 255)',
          secondaryPlain: !second.classList.contains('launchCard') && getComputedStyle(second).borderTopWidth === '0px',
          divided: first.nextElementSibling.tagName === 'HR' && first.nextElementSibling.nextElementSibling === second,
          stacked: first.getBoundingClientRect().bottom < second.getBoundingClientRect().top,
          centered: [first, second].every(el => getComputedStyle(el.querySelector('h2')).textAlign === 'center' &&
            getComputedStyle(el.querySelector('.launchGo')).textAlign === 'center'),
          radioColumn: radios.length === 4 && radios.every((rect, i) =>
            rect.left === radios[0].left && (!i || radios[i - 1].bottom < rect.top)),
          inlineFacts: facts.length === 4 && facts.every(el => el.getBoundingClientRect().top === facts[0].getBoundingClientRect().top),
          text: paragraph.textContent, size: getComputedStyle(paragraph).fontSize, lineCount: lines.length,
          unclipped: lines.every(r => r.top >= 0 && r.bottom <= innerHeight &&
            r.left >= box.left && r.right <= box.right && r.left >= 0 && r.right <= innerWidth),
          overflow: launcher.scrollWidth - launcher.clientWidth,
        };
      });
      assert.deepEqual(seen, { lead: query ? 'Study Mode' : 'Exam Mode', leadFramed: true, secondaryPlain: true,
        divided: true, stacked: true, centered: true, radioColumn: true, inlineFacts: true, text: sentence,
        size: size + 'px', lineCount: 2, unclipped: true, overflow: 0 }, JSON.stringify({ size, query, seen }));

      await page.selectOption('#studySystem', 'cardiovascular');
      await page.waitForFunction(() => /unseen questions? available/.test(document.getElementById('studyAvailability').textContent));
      await verifyInitialFit(size, query, 'cardiovascular');
      assert.equal(await page.locator('.sizeNote:visible').count(), 0);
      await page.selectOption('#studySubject', 'physiology');
      await page.waitForFunction(() => /12 unseen/.test(document.getElementById('studyAvailability').textContent));
      await verifyInitialFit(size, query, 'cardiovascular physiology');
    }
  }

  await page.evaluate(() => S1.tools.setTheme('white-on-black'));
  const dark = await page.locator('.launchCard').evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundColor, style.color, style.borderTopColor];
  });
  assert.deepEqual(dark, ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)']);
  await page.locator('#beginExam').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineColor),
    await page.locator('#examModeHeading').evaluate(el => getComputedStyle(el).color));
});

// Keep keyboard focus on screen when the restored vertical layout extends past the viewport.
test('a stacked chooser opens at the top with focus fully visible, including after reopening it', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await context.newCDPSession(page);
  for (const size of [16, 20]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
    for (const query of ['?start=study', '']) {
      await open(query);
      const preferredButton = query ? 'beginBlock' : 'beginExam';
      for (const reopening of [false, true]) {
        if (reopening) await page.evaluate(() => {
          const launcher = document.getElementById('launcher');
          launcher.scrollTop = launcher.scrollHeight;
          S1.app.enterLauncher();
        });
        const seen = await page.evaluate(id => {
          const launcher = document.getElementById('launcher');
          const title = launcher.querySelector('.launchTitle');
          const button = document.getElementById(id);
          const focus = document.activeElement;
          const format = launcher.querySelector('.launchExam > p');
          const range = document.createRange();
          range.selectNodeContents(format);
          const lines = [...range.getClientRects()];
          const width = format.getBoundingClientRect();
          const visible = el => {
            const r = el.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth &&
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          };
          return { scroll: launcher.scrollTop, sideways: launcher.scrollWidth - launcher.clientWidth,
            formatWraps: lines.length > 2 && lines.every(line => line.left >= width.left && line.right <= width.right),
            size: getComputedStyle(format).fontSize, titleVisible: visible(title), focusVisible: visible(focus),
            focusMatches: focus === (visible(button) ? button : title) };
        }, preferredButton);
        assert.deepEqual(seen, { scroll: 0, sideways: 0, formatWraps: true, size: size + 'px', titleVisible: true,
          focusVisible: true, focusMatches: true }, JSON.stringify({ size, query, reopening, seen }));
      }
    }
  }
});

for (const width of [375, 600, 641, 650, 660, 700, 768]) {
  test(`with Study Mode first, nothing runs past the sheet in a window ${width}px wide`, async () => {
    await page.setViewportSize({ width, height: 900 });
    await open('?size=10');
    assert.deepEqual(await page.evaluate(() => {
      const l = document.getElementById('launcher');
      const right = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().right);
      const study = l.querySelector('.launchStudy').getBoundingClientRect();
      const exam = l.querySelector('.launchExam').getBoundingClientRect();
      return { sideways: l.scrollWidth - l.clientWidth, listInsideCard: right('.launchSizes') <= study.right,
        stacked: study.bottom < exam.top && study.left === exam.left };
    }), { sideways: 0, listInsideCard: true, stacked: true });
  });
}

// A refusal is written at the top of the sheet. The button that was pressed
// can be a screen below it: Begin Exam is the last control when Study Mode
// leads. A message the reader cannot see is a button that did nothing.
test('a refusal is brought into view when the button pressed was below it', async () => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await open('?size=10');
  await page.evaluate(() => {
    S1.api.startExamSession = () => Promise.reject(Object.assign(new Error('plan required'), {
      status: 402, body: { code: 'plan', pricing: '/pricing' },
    }));
  });
  await page.click('#beginExam');
  await page.waitForSelector('#launcher .launchError a');
  const seen = await page.evaluate(() => {
    const r = document.querySelector('#launcher .launchError').getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: window.innerHeight };
  });
  assert.ok(seen.top >= 0 && seen.bottom <= seen.height, `the message is out of view: ${JSON.stringify(seen)}`);
});

// The last question of a block has no next item. Its button ends the block,
// by the same confirmation the footer's End Block opens, instead of reading
// "Proceed to Next Item" and going nowhere.
test('the button under the last question reads "End Block" and opens the end-of-block confirmation', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const label = () => page.textContent('#ProceedBtn');
  const at = () => page.evaluate(() => S1.state.get().currentIndex);

  for (let i = 0; i < 9; i++) {
    assert.equal(await label(), 'Proceed to Next Item', `question ${i + 1}`);
    await page.click('#ProceedBtn');
  }
  assert.equal(await at(), 9);
  assert.equal(await label(), 'End Block');

  // Back one question and it is an ordinary "next" again.
  await page.click('#leftnav li[data-index="8"]');
  assert.equal(await label(), 'Proceed to Next Item');
  await page.click('#leftnav li[data-index="9"]');
  assert.equal(await label(), 'End Block');

  // It asks first, as the footer's button does, and ends nothing by itself.
  await page.click('#ProceedBtn');
  await page.waitForSelector('#modal button[data-action="end"]');
  assert.deepEqual([await at(), await screens()], [9, { launcher: false, exam: true }]);
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('#blockEnded');
});

test('in Exam Mode the last question\'s button ends the block the same way', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');
  assert.equal(await page.locator('.ITSMCOptionMarker').first().evaluate((radio) => radio === document.activeElement), true);
  await page.click('#Next');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'Next');
  await page.click('#LabValues');
  await page.click('#labsClose');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'LabValues');
  await page.click('#leftnav li[data-index="19"]');
  assert.equal(await page.textContent('#ProceedBtn'), 'End Block');
  await page.click('#ProceedBtn');
  await page.waitForSelector('#modal button[data-action="end"]');
  assert.equal(await page.locator('#modal.studyEndConfirm').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Yes, End Block' }).isVisible(), true);
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('.sessionBreak');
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

// --- striking out and answering ----------------------------------------------
//
// The USMLE Step 1 tutorial states that choosing a struck-out option removes
// its strikeout. Measured on the driver itself on 2026-11-12 (docs/FINDINGS.md):
// that holds for every way of choosing (the radio, the option's letter key, a
// click on its text), the other struck options stay struck, and the strikeout
// button and the right-click do nothing on the answer that is chosen. The unit
// tests hold the rule in js/state.js; this drives the page, where a rule kept
// in state and never painted would leave the row crossed out.
test('a struck-out option that is chosen loses its strikeout, and the chosen answer cannot be struck out', async () => {
  await page.evaluate(() => S1.app.begin(10));
  await page.waitForSelector('.ITSStemText');
  const row = (letter) => `#itemBody .its-item-tr[data-letter="${letter}"]`;
  const read = () => page.evaluate(() => {
    const q = S1.state.current(), s = S1.state.get();
    const out = { answer: s.answers[q.id] || null, kept: (s.strikeouts[q.id] || []).slice().sort().join(''), struck: '', pressed: '', crossed: '', chosen: '' };
    document.querySelectorAll('#itemBody .its-item-tr').forEach((r) => {
      const letter = r.dataset.letter;
      if (r.classList.contains('struck')) out.struck += letter;
      if (r.querySelector('.strikeout-btn').getAttribute('aria-pressed') === 'true') out.pressed += letter;
      if (getComputedStyle(r.querySelector('.ITSMCOptionText')).textDecorationLine === 'line-through') out.crossed += letter;
      if (r.querySelector('.ITSMCOptionMarker').checked) out.chosen += letter;
    });
    return out;
  });
  const all = (letters, answer) => ({ answer, kept: letters, struck: letters, pressed: letters, crossed: letters, chosen: answer || '' });
  await page.evaluate(() => { window.__stemBefore = document.querySelector('.ITSStemText'); });

  for (const letter of ['A', 'B', 'C']) await page.click(row(letter) + ' .strikeout-btn');
  assert.deepEqual(await read(), all('ABC', null), 'setup: three options struck out, none chosen');

  await page.click(row('A') + ' .ITSMCOptionMarker');
  assert.deepEqual(await read(), all('BC', 'A'), 'chosen by its radio: A is no longer struck out, B and C still are');

  await page.keyboard.press('b');
  assert.deepEqual(await read(), all('C', 'B'), 'chosen by its letter key: B is no longer struck out');

  await page.click(row('C') + ' .ITSMCOptionText');
  assert.deepEqual(await read(), all('', 'C'), 'chosen by a click on its text: C is no longer struck out');

  await page.click(row('C') + ' .strikeout-btn');
  assert.deepEqual(await read(), all('', 'C'), 'the strikeout button does nothing on the chosen answer');
  await page.click(row('C') + ' .ITSMCOptionText', { button: 'right' });
  assert.deepEqual(await read(), all('', 'C'), 'nor does a right-click on it');

  await page.click(row('A') + ' .strikeout-btn');
  await page.click(row('D') + ' .ITSMCOptionText', { button: 'right' });
  assert.deepEqual(await read(), all('AD', 'C'), 'options that are not the answer are struck out as before');
  await page.click(row('D') + ' .strikeout-btn');
  assert.deepEqual(await read(), all('A', 'C'), 'and un-struck as before');

  assert.equal(await page.evaluate(() => document.querySelector('.ITSStemText') === window.__stemBefore), true,
    'none of this may rebuild the item: that would drop highlights and scroll position');
});

// --- the inactivity timeout ---------------------------------------------------
//
// The USMLE Step 1 tutorial states the rule (five minutes with no activity
// puts up the unauthorized-break screen; a warning comes 30 seconds before).
// The numbers and the look are the driver's own, read and exercised on
// 2026-11-12 (docs/FINDINGS.md). test/unit/inactivity.test.mjs holds the
// arithmetic; these drive the page, with the page's own one-second clock doing
// the asking, because a perfect state machine that nothing calls passes every
// unit test. Time is Playwright's: the page's Date and timers are advanced by
// hand, so 4½ minutes take a moment and land on the same tick every run.

async function examBlockOnAHeldClock(stubOptions) {
  await page.clock.install();
  // The stub is an init script, and a later one wins: this is how a test gets
  // an exam day short enough to run down inside one block.
  if (stubOptions) await installApiStub(page, stubOptions);
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  // One press on the question text: the five minutes start from this instant.
  await page.click('.ITSStemText');
}

const idleScreen = () => page.evaluate(() => {
  const box = document.getElementById('inactivityWarning');
  const up = !!box && !box.hidden && getComputedStyle(box).display !== 'none';
  return {
    warning: up,
    seconds: up ? Number(document.getElementById('inactivitySeconds').textContent) : null,
    modal: S1.modals.isOpen() ? S1.modals.activeKind() : null,
  };
});

test('Exam Mode: 4½ idle minutes bring a 30-second warning, and the unauthorized break follows it', async () => {
  await examBlockOnAHeldClock();
  const started = await page.evaluate(() => S1.state.get().blockSecondsRemaining);

  await page.clock.runFor(270_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null }, 'nothing yet at 4 minutes 30 seconds');
  await page.clock.runFor(1000);
  assert.deepEqual(await idleScreen(), { warning: true, seconds: 29, modal: null }, 'the warning is up one second later');
  const counted = [];
  for (let i = 0; i < 3; i++) { await page.clock.runFor(1000); counted.push((await idleScreen()).seconds); }
  assert.deepEqual(counted, [29, 28, 27], 'it reads 29 for two seconds, then counts down');

  // Moving the mouse takes it down, and no break follows a dismissed warning.
  await page.mouse.move(640, 620);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null });
  await page.clock.runFor(60_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null });

  // A key takes it down too, and that key does nothing else.
  await page.clock.runFor(211_000);
  assert.equal((await idleScreen()).warning, true, 'setup: the warning is back 4 minutes 31 seconds after the move');
  await page.keyboard.press('b');
  assert.equal((await idleScreen()).warning, false);
  assert.deepEqual(await page.evaluate(() => S1.state.get().answers), {}, 'the key that woke the screen must not choose an answer');
  await page.keyboard.press('b');
  assert.deepEqual(await page.evaluate(() => Object.values(S1.state.get().answers)), ['B'], 'the next press is an ordinary one');

  // Left alone, the countdown runs out and the break screen goes up.
  await page.clock.runFor(300_000);
  assert.deepEqual(await idleScreen(), { warning: true, seconds: 1, modal: null }, 'one second short of five minutes');
  await page.clock.runFor(1000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'unauthorizedbreak' });
  const red = await page.evaluate(() => {
    const r = document.getElementById('modal').getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, cover: !document.getElementById('inactivityCover').hidden };
  });
  assert.deepEqual(red, { x: 0, y: 0, width: 1280, height: 1024, cover: false });

  // The block clock ran the whole time, and keeps running on the break screen.
  const atBreak = await page.evaluate(() => S1.state.get().blockSecondsRemaining);
  assert.ok(started - atBreak >= 843 && started - atBreak <= 846, `the clock ran ${started - atBreak}s of the 844 idle seconds`);
  await page.clock.runFor(60_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'unauthorizedbreak' }, 'no warning over the break screen');
  assert.equal(await page.evaluate(() => S1.state.get().blockSecondsRemaining), atBreak - 60);

  // Return to Exam is activity: the five minutes start again from it.
  await page.click('#modal button[data-action="close"]');
  await page.clock.runFor(270_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null });
  await page.clock.runFor(1000);
  assert.equal((await idleScreen()).warning, true);
});

// "The key that wakes the screen does nothing else" has to hold for Escape as
// well as for a letter. A picture's viewer listens for Escape on the whole
// page, in the same phase as the inactivity listener and after it.
test('Escape pressed to wake the screen does not also close a picture\'s viewer under the warning', async () => {
  await examBlockOnAHeldClock();
  await page.evaluate(() => {
    const q = Object.assign({}, S1.state.current(), {
      media: { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', alt: 'key fixture' },
    });
    S1.item.render(document.getElementById('itemBody'), q, { struck: [], strikeoutVisible: true });
  });
  const under = () => page.evaluate(() => ({
    warning: !document.getElementById('inactivityWarning').hidden,
    viewer: !document.querySelector('.s1-media-viewer').hidden,
  }));
  await page.clock.runFor(271_000);
  assert.deepEqual(await under(), { warning: true, viewer: true }, 'setup: the warning is up over an open viewer');
  await page.keyboard.press('Escape');
  assert.deepEqual(await under(), { warning: false, viewer: true }, 'Escape woke the screen and closed nothing');
  await page.keyboard.press('Escape');
  assert.deepEqual(await under(), { warning: false, viewer: false }, 'the next Escape is an ordinary one, and closes the viewer');
});

// What counts as activity is this build's own decision (js/inactivity.js): any
// press, key, wheel or touch, anywhere on the page. Presses and keys are in the
// test above; these are the other two.
for (const [what, act] of [
  // Playwright returns before the page has the wheel event; the clock must not
  // move until it has arrived.
  ['the wheel', async () => {
    const heard = page.evaluate(() => new Promise((resolve) => {
      document.addEventListener('wheel', () => resolve(true), { once: true });
    }));
    await page.mouse.wheel(0, 120);
    await heard;
  }],
  ['a touch', () => page.evaluate(() => {
    document.querySelector('.ITSStemText').dispatchEvent(new Event('touchstart', { bubbles: true }));
  })],
]) {
  test(`${what} counts as activity: the five idle minutes start again from it`, async () => {
    await examBlockOnAHeldClock();
    await page.clock.runFor(200_000);
    await act();
    await page.clock.runFor(71_000);
    assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null }, '4:31 into the block, 1:11 after it');
    await page.clock.runFor(199_000);
    assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null }, '4:30 after it');
    await page.clock.runFor(1000);
    assert.equal((await idleScreen()).warning, true, 'the warning comes 4:31 after it');
  });
}

test('the inactivity warning is drawn as the driver draws it, over whatever is open', async () => {
  await examBlockOnAHeldClock();
  await page.click('#LabValues');
  await page.click('#Calculator');
  await page.clock.runFor(271_000);
  const seen = await page.evaluate(() => {
    const box = document.getElementById('inactivityWarning'), cover = document.getElementById('inactivityCover');
    const b = box.getBoundingClientRect(), c = cover.getBoundingClientRect();
    const bs = getComputedStyle(box), cs = getComputedStyle(cover);
    const text = box.querySelector('p');
    const top = document.elementFromPoint(300, 500);
    return {
      box: { x: b.x, y: Math.round(b.y), width: b.width, height: b.height },
      look: {
        background: bs.backgroundColor, colour: bs.color, border: bs.borderTopWidth + ' ' + bs.borderTopStyle + ' ' + bs.borderTopColor,
        radius: bs.borderTopLeftRadius + ' ' + bs.borderTopRightRadius + ' ' + bs.borderBottomRightRadius + ' ' + bs.borderBottomLeftRadius,
        padding: bs.paddingTop + ' ' + bs.paddingRight + ' ' + bs.paddingBottom + ' ' + bs.paddingLeft,
        size: bs.fontSize, align: bs.textAlign,
      },
      buttons: box.querySelectorAll('button, a, input').length,
      cover: { x: c.x, y: c.y, width: c.width, height: c.height, background: cs.backgroundColor, opacity: cs.opacity },
      coverIsOnTop: top === cover,
      boxAboveCover: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === text || document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === box || box.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
      labs: !document.getElementById('labsPane').hidden,
      calculator: !document.getElementById('calculator').hidden,
      text: text.textContent,
    };
  });
  // Measured on the driver in a 1280x1024 window: the box is 466x102 at x=430
  // and y=205 (20% of the height). Its height is fixed, as the driver's is, so
  // it is the same whatever typeface the machine has; how many lines the
  // sentence takes is a typeface matter and is measured where Arial and Verdana
  // exist (test/panel-geometry.test.mjs).
  assert.deepEqual(seen.box, { x: 430, y: 205, width: 466, height: 102 });
  assert.deepEqual(seen.look, {
    background: 'rgb(214, 220, 236)', colour: 'rgb(0, 0, 0)', border: '3px solid rgb(128, 128, 128)',
    radius: '5px 5px 0px 0px', padding: '20px 20px 20px 20px', size: '16px', align: 'center',
  });
  assert.equal(seen.buttons, 0, 'the driver\'s warning has no button: movement is what dismisses it');
  assert.deepEqual(seen.cover, { x: 0, y: 0, width: 1280, height: 1024, background: 'rgb(0, 0, 0)', opacity: '0.4' });
  assert.equal(seen.coverIsOnTop, true, 'the cover is over the exam: nothing under it can be pressed');
  assert.equal(seen.boxAboveCover, true);
  assert.equal(seen.labs, true, 'Lab Values stays open behind the warning');
  assert.equal(seen.calculator, true, 'and so does the calculator');
  assert.match(seen.text, /29 seconds/);

  // In a phone-width window the box gives up its fixed size and stays inside.
  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await page.evaluate(() => {
    const r = document.getElementById('inactivityWarning').getBoundingClientRect();
    const t = document.querySelector('#inactivityWarning p').getBoundingClientRect();
    return { left: r.left, right: r.right, textInside: t.bottom <= r.bottom, window: innerWidth };
  });
  assert.ok(narrow.left >= 0 && narrow.right <= narrow.window, `the warning runs outside a ${narrow.window}px window: ${JSON.stringify(narrow)}`);
  assert.equal(narrow.textInside, true, 'and its sentence is inside it');
  await page.setViewportSize({ width: 1280, height: 1024 });

  await page.mouse.move(500, 700);
  const after = await page.evaluate(() => ({
    warning: !document.getElementById('inactivityWarning').hidden,
    cover: !document.getElementById('inactivityCover').hidden,
    labs: !document.getElementById('labsPane').hidden,
    calculator: !document.getElementById('calculator').hidden,
  }));
  assert.deepEqual(after, { warning: false, cover: false, labs: true, calculator: true });
});

test('Exam Mode: locking the exam, or losing the window, puts no inactivity warning over the screen that is up', async () => {
  await examBlockOnAHeldClock();
  await page.click('#Lock');
  await page.clock.runFor(400_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'lock' });
  await page.click('#modal button[data-action="close"]');

  // A warning that is up comes down the moment the window loses focus and the
  // break screen takes its place.
  await page.clock.runFor(271_000);
  assert.equal((await idleScreen()).warning, true, 'setup: the warning is up');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'unauthorizedbreak' });
});

test('Study Mode is not watched: ten idle minutes bring no warning and no break screen', async () => {
  await page.clock.install();
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.evaluate(() => S1.app.begin(40));
  await page.waitForSelector('.ITSStemText');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.click('.ITSStemText');
  const started = await page.evaluate(() => S1.state.get().blockSecondsRemaining);
  await page.clock.runFor(600_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: null });
  assert.equal(await page.evaluate(() => S1.state.get().blockSecondsRemaining), started - 600, 'setup: the ten minutes did pass');
});

// ---- The five-minute warnings (js/timewarning.js) ---------------------------
//
// The tutorial states them and pictures the dialog; the driver's own clock
// function, handed chosen remaining times on 2026-11-12, gave the rest
// (docs/FINDINGS.md): a dialog when the block clock reads 5:00, once a block,
// another when the day clock reads 5:00, the Day one if both come due together,
// and digits that turn red only under one minute. test/unit/timewarning.test.mjs
// holds the arithmetic. These drive the page, because a state machine that the
// block clock never asks passes every unit test.
//
// What depends on how wide a letter is (the button's width) is measured in
// test/panel-geometry.test.mjs, which runs where Arial exists. Everything
// asserted here is set by the stylesheet in pixels.

// Runs the page's clock on for `ms`, pressing the mouse on an empty stretch of
// the footer at least every four minutes. An Exam Mode block left idle locks
// itself (the tests above); these are about the clocks, not about idleness.
async function runAwake(ms) {
  while (ms > 0) {
    const step = Math.min(ms, 240_000);
    await page.clock.runFor(step);
    ms -= step;
    if (ms > 0) await page.mouse.click(950, 995);
  }
}

// Runs the clock until the block clock (or the day clock) reads `seconds`.
async function runTo(seconds, which = 'blockSecondsRemaining') {
  const now = await page.evaluate((key) => S1.state.get()[key], which);
  assert.ok(now > seconds, `setup: ${which} is ${now}s, already at or past ${seconds}s`);
  await runAwake((now - seconds) * 1000);
  assert.equal(await page.evaluate((key) => S1.state.get()[key], which), seconds, `setup: ${which} is where the test needs it`);
}

const timeScreen = () => page.evaluate(() => {
  const box = document.getElementById('timeWarning');
  const up = !!box && !box.hidden && getComputedStyle(box).display !== 'none';
  const clock = document.getElementById('Clock');
  const red = [clock.classList.contains('bwarning') ? 'block' : null, clock.classList.contains('dwarning') ? 'day' : null].filter(Boolean);
  return {
    warning: up ? document.getElementById('timeWarningTitle').textContent : null,
    modal: S1.modals.isOpen() ? S1.modals.activeKind() : null,
    red: red.length ? red.join('+') : null,
    triangle: getComputedStyle(document.querySelector('.timeOverviewWarning')).display !== 'none',
  };
});
const nothingUp = { warning: null, modal: null, red: null, triangle: false };

test('Exam Mode: at 5:00 of block time the Block Time Warning goes up, once, and only its buttons close it', async () => {
  await examBlockOnAHeldClock();
  await runTo(301);
  assert.deepEqual(await timeScreen(), nothingUp, 'nothing at 05:01');
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, warning: 'Block Time Warning' }, 'at 05:00; the clock is not red and there is no caution triangle');

  // It does not go away by itself, with the mouse, with Escape or with a
  // letter, and the letter does not reach the question under it.
  await page.clock.runFor(5000);
  await page.mouse.move(640, 700);
  await page.keyboard.press('Escape');
  await page.keyboard.press('b');
  assert.equal((await timeScreen()).warning, 'Block Time Warning');
  assert.deepEqual(await page.evaluate(() => S1.state.get().answers), {}, 'a key pressed over the warning must not choose an answer');
  assert.equal(await page.evaluate(() => document.activeElement.closest('#timeWarning') !== null), true, 'the keyboard focus is still inside the dialog');

  // Tab stays inside it: two buttons, and nothing behind the cover.
  const stops = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    stops.push(await page.evaluate(() => document.activeElement.className));
  }
  assert.deepEqual(stops, ['returnToExam', 'closeButton', 'returnToExam', 'closeButton']);

  // Return to Exam closes it and the exam is live again.
  await page.click('#timeWarning .returnToExam');
  assert.deepEqual(await timeScreen(), nothingUp);
  await page.keyboard.press('b');
  assert.deepEqual(await page.evaluate(() => Object.values(S1.state.get().answers)), ['B'], 'the same key now reaches the question');

  // No second warning in this block, and the digits turn red in the last
  // minute, not at five.
  await runTo(60);
  assert.deepEqual(await timeScreen(), nothingUp, '01:00 is still white, and no second warning came on the way down');
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, red: 'block' }, '00:59 is red');
  assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.getElementById('timerText')).color, getComputedStyle(document.getElementById('dayTimerText')).color]),
    ['rgb(255, 0, 0)', 'rgb(255, 255, 255)'], 'the block time is red; the day time, hours from its end, is not');
});

test('the Block Time Warning is drawn as the driver draws it, over whatever is open', async () => {
  await examBlockOnAHeldClock();
  await page.click('#LabValues');
  await page.click('#Calculator');
  await runTo(301);
  await page.focus('#labSearch');                    // where the keyboard is when the warning arrives
  await page.clock.runFor(1000);
  const seen = await page.evaluate(() => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: Math.round(r.y), width: r.width, height: r.height }; };
    const box = document.getElementById('timeWarning'), cover = document.getElementById('timeWarningCover');
    const heading = box.querySelector('h1'), sentence = box.querySelector('p');
    const button = box.querySelector('.returnToExam'), close = box.querySelector('.closeButton');
    const bs = getComputedStyle(box), hs = getComputedStyle(heading), us = getComputedStyle(button), cs = getComputedStyle(cover), xs = getComputedStyle(close);
    const b = button.getBoundingClientRect();
    const lines = new Set([...(() => { const r = document.createRange(); r.selectNodeContents(sentence); return r.getClientRects(); })()].map((r) => Math.round(r.top)));
    return {
      box: rect(box),
      look: { background: bs.backgroundColor, colour: bs.color, border: bs.borderTopWidth + ' ' + bs.borderTopStyle + ' ' + bs.borderTopColor, radius: bs.borderTopLeftRadius, size: bs.fontSize, align: bs.textAlign },
      heading: { ...rect(heading), text: heading.textContent, background: hs.backgroundColor, colour: hs.color, size: hs.fontSize, weight: hs.fontWeight },
      sentence: { y: Math.round(sentence.getBoundingClientRect().y), height: sentence.getBoundingClientRect().height, lines: lines.size, text: sentence.textContent },
      button: {
        text: button.textContent, y: Math.round(b.y), height: Math.round(b.height), centre: Math.round((b.left + b.right) / 2),
        background: us.backgroundColor, colour: us.color, border: us.borderTopWidth + ' ' + us.borderTopStyle + ' ' + us.borderTopColor,
        padding: us.paddingTop + ' ' + us.paddingRight, size: us.fontSize, family: us.fontFamily,
      },
      close: { ...rect(close), background: xs.backgroundColor, label: close.getAttribute('aria-label') },
      focus: document.activeElement === close,
      role: [box.getAttribute('role'), box.getAttribute('aria-modal'), document.getElementById(box.getAttribute('aria-labelledby')) === heading, document.getElementById(box.getAttribute('aria-describedby')) === sentence],
      cover: { x: cover.getBoundingClientRect().x, y: cover.getBoundingClientRect().y, width: cover.getBoundingClientRect().width, height: cover.getBoundingClientRect().height, background: cs.backgroundColor, opacity: cs.opacity },
      coverIsOnTop: document.elementFromPoint(300, 600) === cover,
      boxAboveCover: box.contains(document.elementFromPoint(640, 290)),
      labs: !document.getElementById('labsPane').hidden,
      calculator: !document.getElementById('calculator').hidden,
    };
  });
  // Measured on the driver in a 1280x1024 window: the dialog 532x177 at
  // (375,205), its red heading 530x52, the sentence at y=281 on a 19px line,
  // the button row at y=320 with a 41px button in the middle, the close button
  // 25x25 at (866,212) with the keyboard focus on it.
  assert.deepEqual(seen.box, { x: 375, y: 205, width: 532, height: 177 });
  assert.deepEqual(seen.look, { background: 'rgb(255, 255, 255)', colour: 'rgb(0, 0, 0)', border: '1px solid rgb(0, 0, 0)', radius: '0px', size: '16px', align: 'center' });
  assert.deepEqual(seen.heading, { x: 376, y: 206, width: 530, height: 52, text: 'Block Time Warning', background: 'rgb(206, 69, 63)', colour: 'rgb(255, 255, 255)', size: '22px', weight: '700' });
  assert.deepEqual({ ...seen.sentence, text: undefined }, { y: 281, height: 19, lines: 1, text: undefined });
  assert.match(seen.sentence.text, /5 minutes/);
  assert.deepEqual(seen.button, {
    text: 'Return to Exam', y: 320, height: 41, centre: 641,
    background: 'rgb(255, 255, 255)', colour: 'rgb(0, 0, 0)', border: '2px outset rgb(0, 0, 0)', padding: '9.6px 32px', size: '16px', family: 'Arial',
  });
  assert.deepEqual(seen.close, { x: 866, y: 212, width: 25, height: 25, background: 'rgb(0, 73, 118)', label: 'Close' });
  assert.equal(seen.focus, true, 'the keyboard focus goes to the close button, as on the driver');
  assert.deepEqual(seen.role, ['alertdialog', 'true', true, true]);
  assert.deepEqual(seen.cover, { x: 0, y: 0, width: 1280, height: 1024, background: 'rgb(0, 0, 0)', opacity: '0.4' });
  assert.equal(seen.coverIsOnTop, true, 'the cover is over the exam: nothing under it can be pressed');
  assert.equal(seen.boxAboveCover, true);
  assert.equal(seen.labs, true, 'Lab Values stays open behind the warning');
  assert.equal(seen.calculator, true, 'and so does the calculator');

  // The close button does what Return to Exam does, the tools are as they
  // were, and the keyboard is back where it was.
  await page.click('#timeWarning .closeButton');
  const after = await page.evaluate(() => ({
    warning: !document.getElementById('timeWarning').hidden,
    cover: !document.getElementById('timeWarningCover').hidden,
    labs: !document.getElementById('labsPane').hidden,
    calculator: !document.getElementById('calculator').hidden,
    focus: document.activeElement.id,
  }));
  assert.deepEqual(after, { warning: false, cover: false, labs: true, calculator: true, focus: 'labSearch' });
});

test('in the white-on-black scheme both warnings take the scheme\'s colours', async () => {
  await examBlockOnAHeldClock();
  await page.evaluate(() => { S1.tools.setTheme('white-on-black'); S1.app.refresh(); });
  const look = (selector) => page.evaluate((sel) => {
    const el = document.querySelector(sel), cs = getComputedStyle(el);
    return `${cs.color} on ${cs.backgroundColor}, ${cs.borderBottomWidth} ${cs.borderBottomStyle} ${cs.borderBottomColor}`;
  }, selector);
  // The driver's stylesheet for its alerts in this scheme: black, with white
  // text inside a 2px white border; the heading black with a white rule under
  // it; the button black with a 1px white border. Read in the stylesheet
  // (docs/FINDINGS.md), not measured on a running driver.
  const WHITE_ON_BLACK = 'rgb(255, 255, 255) on rgb(0, 0, 0)';

  await page.clock.runFor(271_000);
  assert.equal(await look('#inactivityWarning'), `${WHITE_ON_BLACK}, 2px solid rgb(255, 255, 255)`);
  await page.mouse.move(640, 700);

  await runTo(300);
  assert.equal(await look('#timeWarning'), `${WHITE_ON_BLACK}, 2px solid rgb(255, 255, 255)`);
  assert.equal(await look('#timeWarning h1'), `${WHITE_ON_BLACK}, 1px solid rgb(255, 255, 255)`);
  assert.equal(await look('#timeWarning .returnToExam'), `${WHITE_ON_BLACK}, 1px solid rgb(255, 255, 255)`);
  assert.equal(await look('#timeWarning .closeButton'), `${WHITE_ON_BLACK}, 1px solid rgb(255, 255, 255)`);
});

test('nothing under the Block Time Warning hears a key, wherever the keyboard focus has gone', async () => {
  await examBlockOnAHeldClock();
  // A question with a picture: its viewer is the one thing on the exam screen
  // that listens for Escape on the whole page.
  await page.evaluate(() => {
    const q = Object.assign({}, S1.state.current(), {
      media: { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', alt: 'key fixture' },
    });
    S1.item.render(document.getElementById('itemBody'), q, { struck: [], strikeoutVisible: true });
  });
  const under = () => page.evaluate(() => ({
    warning: !document.getElementById('timeWarning').hidden,
    viewer: !document.querySelector('.s1-media-viewer').hidden,
    answers: Object.values(S1.state.get().answers).join(''),
    focusInDialog: document.activeElement.closest('#timeWarning') !== null,
  }));
  await runTo(300);
  assert.deepEqual(await under(), { warning: true, viewer: true, answers: '', focusInDialog: true }, 'setup: the warning is up over an open viewer');

  // A press on the dialog's own sentence takes the focus off its buttons. The
  // keys that follow still belong to the dialog, which ignores them.
  await page.click('#timeWarningText');
  assert.equal((await under()).focusInDialog, false, 'setup: the focus has left the dialog\'s buttons');
  await page.keyboard.press('b');
  await page.keyboard.press('Escape');
  assert.deepEqual(await under(), { warning: true, viewer: true, answers: '', focusInDialog: false },
    'the letter chose no answer and Escape closed neither the warning nor the viewer under it');

  // Tab brings the focus back to the dialog, and from there the exam is one press away.
  await page.keyboard.press('Tab');
  assert.equal((await under()).focusInDialog, true);
  await page.keyboard.press('Enter');
  assert.deepEqual(await under(), { warning: false, viewer: true, answers: '', focusInDialog: false });
});

test('Exam Mode: the Day Time Warning comes at 5:00 of day time, whatever the block clock reads', async () => {
  // A day that ends five minutes before the block would: 25:00 against 30:00.
  await examBlockOnAHeldClock({ examDaySeconds: 1500 });
  await runTo(301, 'daySecondsRemaining');
  assert.deepEqual(await timeScreen(), nothingUp);
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, warning: 'Day Time Warning' });
  assert.equal(await page.evaluate(() => S1.state.get().blockSecondsRemaining), 600, 'setup: the block clock is at 10:00, nowhere near its own warning');
  assert.match(await page.textContent('#timeWarningText'), /5 minutes .* day/);
  await page.click('#timeWarning .closeButton');
  assert.deepEqual(await timeScreen(), nothingUp);

  // The day's digits turn red in the day's own last minute.
  await runTo(60, 'daySecondsRemaining');
  assert.deepEqual(await timeScreen(), nothingUp);
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, red: 'day' });
});

test('Exam Mode: when both clocks reach 5:00 in the same second the Day warning is the one shown', async () => {
  await examBlockOnAHeldClock({ examDaySeconds: 1800 });
  await runTo(301);
  assert.equal(await page.evaluate(() => S1.state.get().daySecondsRemaining), 301, 'setup: the two clocks agree');
  await page.clock.runFor(1000);
  assert.equal((await timeScreen()).warning, 'Day Time Warning');
  await page.click('#timeWarning .returnToExam');
  await page.clock.runFor(10_000);
  assert.deepEqual(await timeScreen(), nothingUp, 'the block warning does not follow it');
});

test('Study Mode: the block warning comes at 5:00, and no Day warning although both clocks read the same', async () => {
  await page.clock.install();
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.evaluate(() => S1.app.begin(10));
  await page.waitForSelector('.ITSStemText');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await runTo(301);
  assert.deepEqual(await timeScreen(), nothingUp);
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, warning: 'Block Time Warning' });
  assert.equal(await page.evaluate(() => S1.state.get().daySecondsRemaining), 300, 'setup: Study Mode\'s day clock is the block clock');
  await page.click('#timeWarning .returnToExam');
  await page.clock.runFor(10_000);
  assert.deepEqual(await timeScreen(), nothingUp);
});

test('a Block Time Warning that comes due while the exam is locked waits for Return to Exam; one that is up is taken down by the break', async () => {
  await examBlockOnAHeldClock();
  await runTo(303);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal((await timeScreen()).modal, 'unauthorizedbreak', 'setup: the break screen is up');
  await page.clock.runFor(10_000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, modal: 'unauthorizedbreak' }, '5:00 has passed under the break screen and nothing was put over it');
  await page.click('#modal button[data-action="close"]');
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, warning: 'Block Time Warning' }, 'it is given once the exam is back');

  // The window is lost with the warning still up: the break screen replaces
  // it at once, and it is not given a second time afterwards.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await timeScreen(), { ...nothingUp, modal: 'unauthorizedbreak' });
  assert.equal(await page.evaluate(() => document.getElementById('timeWarningCover').hidden), true);
  await page.click('#modal button[data-action="close"]');
  await page.clock.runFor(5000);
  assert.deepEqual(await timeScreen(), nothingUp);
});

test('the End Block question is closed for a Block Time Warning', async () => {
  await examBlockOnAHeldClock();
  await runTo(301);
  await page.click('#EndBlock');
  assert.equal((await timeScreen()).modal, 'incomplete', 'setup: the question is up');
  await page.clock.runFor(1000);
  assert.deepEqual(await timeScreen(), { ...nothingUp, warning: 'Block Time Warning' });
  assert.equal(await page.evaluate(() => document.getElementById('mainUI').hasAttribute('inert')), false, 'the closed question leaves nothing inert behind');
});

// The two warnings meet in one order only. Produced on the driver 2026-11-12:
// a five-minute warning that comes due while the inactivity countdown is
// showing goes over it, on one dimming layer, and the countdown goes on; an
// inactivity warning that comes due while a five-minute warning (or the End
// Block question) is up closes it first, and it does not come back.
const stack = () => page.evaluate(() => {
  const shown = (id) => { const el = document.getElementById(id); return !el.hidden && getComputedStyle(el).display !== 'none'; };
  const top = document.elementFromPoint(663, 256);   // inside both boxes
  return {
    time: shown('timeWarning'), idle: shown('inactivityWarning'),
    onTop: top.closest('#timeWarning') ? 'time' : top.closest('#inactivityWarning') ? 'idle' : top.closest('#modal') ? 'modal' : top.id || top.tagName,
    dimmingLayers: ['timeWarningCover', 'inactivityCover'].filter(shown).length,
    seconds: shown('inactivityWarning') ? Number(document.getElementById('inactivitySeconds').textContent) : null,
    modal: S1.modals.isOpen() ? S1.modals.activeKind() : null,
  };
});

test('a Block Time Warning that comes due while the inactivity warning is counting goes over it, and the countdown goes on', async () => {
  await examBlockOnAHeldClock();
  // An earlier inactivity warning in the same block, come and gone: having
  // been shown once must not change which of the two boxes is on top.
  await page.clock.runFor(271_000);
  assert.equal((await stack()).idle, true, 'setup: a first inactivity warning, early in the block');
  await page.mouse.move(640, 700);
  assert.equal((await stack()).idle, false, 'setup: and it is gone');
  await runTo(580);
  await page.mouse.click(950, 995);                  // the last activity: 9:40 on the block clock
  await page.clock.runFor(271_000);
  assert.deepEqual(await stack(), { time: false, idle: true, onTop: 'idle', dimmingLayers: 1, seconds: 29, modal: null }, 'setup: the inactivity warning is up at 5:09');
  await page.clock.runFor(9000);
  assert.deepEqual(await stack(), { time: true, idle: true, onTop: 'time', dimmingLayers: 1, seconds: 21, modal: null });

  // Moving the mouse still dismisses the inactivity warning, and only that.
  await page.mouse.move(640, 700);
  assert.deepEqual(await stack(), { time: true, idle: false, onTop: 'time', dimmingLayers: 1, seconds: null, modal: null });
});

test('a key pressed at the Block Time Warning counts as activity: the five idle minutes start again from it', async () => {
  await examBlockOnAHeldClock();
  await runTo(500);
  await page.mouse.click(950, 995);                  // the last press: 8:20 on the block clock
  await page.clock.runFor(200_000);
  assert.equal((await stack()).time, true, 'setup: the warning is up at 5:00, 3:20 after the press');
  await page.keyboard.press('Tab');                  // a key the dialog keeps to itself
  await page.clock.runFor(71_000);
  assert.deepEqual(await stack(), { time: true, idle: false, onTop: 'time', dimmingLayers: 1, seconds: null, modal: null },
    '4:31 after the press and 1:11 after the key: no inactivity warning, so the key was counted');
  await page.clock.runFor(200_000);
  assert.equal((await stack()).idle, true, 'and it comes 4:31 after the key');
});

test('an inactivity warning that comes due while the Block Time Warning is up takes it down, and it does not come back', async () => {
  await examBlockOnAHeldClock();
  await runTo(500);
  await page.mouse.click(950, 995);                  // the last activity: 8:20 on the block clock
  await page.clock.runFor(200_000);
  assert.deepEqual(await stack(), { time: true, idle: false, onTop: 'time', dimmingLayers: 1, seconds: null, modal: null }, 'setup: the time warning is up at 5:00, 3:20 into the idle stretch');
  await page.clock.runFor(71_000);
  assert.deepEqual(await stack(), { time: false, idle: true, onTop: 'idle', dimmingLayers: 1, seconds: 29, modal: null }, 'the countdown is on the screen alone');

  // Waking the screen leaves the exam, not the warning that was closed.
  await page.mouse.move(640, 700);
  await page.clock.runFor(10_000);
  const { onTop, ...after } = await stack();
  assert.deepEqual(after, { time: false, idle: false, dimmingLayers: 0, seconds: null, modal: null });
  await page.keyboard.press('b');
  assert.deepEqual(await page.evaluate(() => Object.values(S1.state.get().answers)), ['B'], 'and the exam is live: a letter answers the question');
});

// The driver's one-second loop asks its clock first and its inactivity check
// second (read in its code), and the second closes what the first put up.
test('both warnings due in the same second: the inactivity warning is the one shown, and the block\'s five-minute warning is spent', async () => {
  await examBlockOnAHeldClock();
  await runTo(571);
  await page.mouse.click(950, 995);                  // the last activity: 9:31 on the block clock
  await page.clock.runFor(270_000);
  assert.equal(await page.evaluate(() => S1.state.get().blockSecondsRemaining), 301, 'setup: one second short of both');
  const { onTop: before, ...quiet } = await stack();
  assert.deepEqual(quiet, { time: false, idle: false, dimmingLayers: 0, seconds: null, modal: null });
  await page.clock.runFor(1000);
  assert.equal(await page.evaluate(() => S1.state.get().blockSecondsRemaining), 300);
  assert.deepEqual(await stack(), { time: false, idle: true, onTop: 'idle', dimmingLayers: 1, seconds: 29, modal: null });

  await page.mouse.move(640, 700);
  await page.clock.runFor(20_000);
  const { onTop: after, ...later } = await stack();
  assert.deepEqual(later, { time: false, idle: false, dimmingLayers: 0, seconds: null, modal: null }, 'no five-minute warning follows: this block has had its one');
  await page.keyboard.press('b');
  assert.deepEqual(await page.evaluate(() => Object.values(S1.state.get().answers)), ['B'], 'and the keyboard is back with the exam');
});

test('an inactivity warning that comes due while the End Block question is up closes it, and the break follows', async () => {
  await examBlockOnAHeldClock();
  await page.click('#EndBlock');
  assert.equal((await idleScreen()).modal, 'incomplete', 'setup: the question is up, and pressing End Block was the last activity');
  await page.clock.runFor(270_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'incomplete' }, 'still up at 4 minutes 30 seconds');
  await page.clock.runFor(1000);
  assert.deepEqual(await idleScreen(), { warning: true, seconds: 29, modal: null }, 'the warning took its place');
  assert.equal(await page.evaluate(() => document.getElementById('mainUI').hasAttribute('inert')), false, 'the closed question leaves nothing inert behind');
  await page.clock.runFor(30_000);
  assert.deepEqual(await idleScreen(), { warning: false, seconds: null, modal: 'unauthorizedbreak' });
});

test('Time Expired takes a Block Time Warning down in the same second', async () => {
  await page.clock.install();
  await page.reload();
  await page.waitForSelector('#beginBlock');
  await page.evaluate(() => S1.app.begin(10));
  await page.waitForSelector('.ITSStemText');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await runTo(300);
  assert.equal((await timeScreen()).warning, 'Block Time Warning', 'setup: the warning is up and nobody closes it');
  await page.clock.runFor(299_000);
  assert.equal((await timeScreen()).warning, 'Block Time Warning', 'still up with one second left');
  await page.clock.runFor(1000);
  const end = await page.evaluate(() => ({
    clock: document.getElementById('timerText').textContent,
    blockEnded: !!document.getElementById('blockEnded'),
    warning: !document.getElementById('timeWarning').hidden,
    cover: !document.getElementById('timeWarningCover').hidden,
  }));
  assert.deepEqual(end, { clock: '00:00', blockEnded: true, warning: false, cover: false },
    'at 00:00 the block is over, and the warning and its cover went with it');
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

// The session and the block are the server's to know, so a browser that has
// kept nothing of its own still comes back to them. Here the server is the
// stub (test/api-stub.mjs), and these two tests are also what holds the
// stub's state out of the page's storage. It once kept everything in
// sessionStorage, and lost it; see the top of that file.
//
// They run on a page of their own, on which every load starts with
// localStorage and sessionStorage emptied before the stub's script runs, and
// so before any of the page's. A stub that kept anything in either has
// nothing to answer from after a reload, whether it would read it when its
// script starts or when it is asked.
//
// "Before the stub's script" rests on init scripts running in the order they
// were added. They do (measured 2026-11-13), but Playwright's documentation
// calls the order undefined. So the emptying script notes what it found and
// what it left, and each test checks the note.
async function startScreenOnAPageThatKeepsNothing() {
  // A new page, because beforeEach's already has the stub's script on it and
  // this one has to be added first.
  await page.close();
  page = await context.newPage();
  await page.addInitScript(() => {
    const stubAlreadyThere = window.S1 !== undefined;
    localStorage.clear();
    sessionStorage.clear();
    window.__emptiedBeforeTheStub = !stubAlreadyThere
      && localStorage.length === 0 && sessionStorage.length === 0;
  });
  await installApiStub(page);
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#beginBlock');
}
const emptiedBeforeTheStub = () => page.evaluate(() => window.__emptiedBeforeTheStub);
const NOT_EMPTIED = 'the page\'s storages were not emptied before the stub\'s script ran, '
  + 'so this run shows nothing about where the stub keeps its state';

test('a reload resumes the tutorial when the page has kept nothing of its own', async () => {
  await startScreenOnAPageThatKeepsNothing();
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.reload();
  // Whichever of the two comes up, so a lost session is reported at once and
  // by name and not as a 30-second wait.
  await page.waitForSelector('.sessionTutorial, #beginBlock');
  assert.equal(await emptiedBeforeTheStub(), true, NOT_EMPTIED);
  assert.equal(await page.isVisible('#beginBlock'), false,
    'the start screen came back: the stub lost its exam session along with the page\'s storage');
  assert.equal(await page.isVisible('.sessionTutorial'), true);
  assert.equal(await page.isVisible('#mainUI'), false);
});

test('a reload resumes the block in progress when the page has kept nothing of its own', async () => {
  await startScreenOnAPageThatKeepsNothing();
  await page.check('#size20');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.reload();
  await page.waitForSelector('.ITSStemText, #beginBlock');
  assert.equal(await emptiedBeforeTheStub(), true, NOT_EMPTIED);
  assert.deepEqual(await screens(), { launcher: false, exam: true },
    'the start screen came back: the stub lost its block along with the page\'s storage');
  assert.deepEqual(await page.evaluate(() => ({ blockId: S1.state.get().blockId, items: S1.state.count() })),
    { blockId: 'stub-block-1', items: 20 }, 'the block that comes back is the one the stub was holding');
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
    studyDisabled: document.getElementById('beginBlock').matches(':disabled'),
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

test('a free account sees the full-day explanation and the way to buy full access before an exam starts', async () => {
  await page.evaluate(() => {
    S1.api.startExamSession = () => Promise.reject(Object.assign(new Error('plan required'), {
      status: 402, body: { code: 'plan', pricing: '/pricing', pricingUrl: 'https://untrusted.example/' },
    }));
  });
  await page.click('#beginExam');
  await page.waitForSelector('#launcher .launchError a');
  assert.match(await page.innerText('#launcher .launchError'), /all fourteen blocks and its report/);
  // One press from the refusal to the purchase itself. The address is the
  // launcher's own, whatever the reply carries.
  assert.equal(await page.getAttribute('#launcher .launchError a', 'href'), '/full-access');
  assert.equal(await page.innerText('#launcher .launchError a'), 'Get full access');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.isDisabled('#beginBlock'), false);
  assert.equal(await page.$('#serverDown'), null);
});

test('a purchase pause keeps the exam access gate without a paid link to an unavailable pricing page', async () => {
  await page.evaluate(() => {
    S1.api.startExamSession = () => Promise.reject(Object.assign(new Error('plan required'), {
      status: 402, body: { code: 'plan', pricingUrl: 'https://untrusted.example/' },
    }));
  });
  await page.click('#beginExam');
  await page.waitForSelector('#launcher .launchError');
  assert.match(await page.innerText('#launcher .launchError'), /New purchases are paused/);
  assert.equal(await page.$('#launcher .launchError a'), null);
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.isDisabled('#beginBlock'), false);
});

test('a spent weekly allowance gives a restart time and leaves the study controls available', async () => {
  await page.evaluate(() => {
    S1.api.createBlock = () => Promise.reject(Object.assign(new Error('weekly allowance'), {
      status: 429, body: { code: 'weekly_allowance', retryAt: '2030-01-04T15:45:00.000Z' },
    }));
  });
  await page.click('#beginBlock');
  await page.waitForSelector('#launcher .launchError');
  assert.match(await page.innerText('#launcher .launchError'), /used this week's study allowance/);
  assert.match(await page.innerText('#launcher .launchError'), /start again after/);
  assert.doesNotMatch(await page.innerText('#launcher .launchError'), /24 hours|connection/);
  assert.equal(await page.$('#launcher .launchError a'), null, 'no offer unless the server says full access is on sale');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.isDisabled('#beginBlock'), false);
});

// The moment a free account most wants more questions used to end in a wait.
test('a spent weekly allowance offers full access when it is on sale, at the launcher’s own address', async () => {
  await page.evaluate(() => {
    S1.api.createBlock = () => Promise.reject(Object.assign(new Error('weekly allowance'), {
      status: 429, body: { code: 'weekly_allowance', retryAt: '2030-01-04T15:45:00.000Z', pricing: '/pricing', pricingUrl: 'https://untrusted.example/' },
    }));
  });
  await page.click('#beginBlock');
  await page.waitForSelector('#launcher .launchError a');
  assert.match(await page.innerText('#launcher .launchError'), /used this week's study allowance/);
  assert.equal(await page.getAttribute('#launcher .launchError a', 'href'), '/full-access');
  assert.equal(await page.innerText('#launcher .launchError a'), 'Get full access');
  assert.equal(await page.isDisabled('#beginBlock'), false);
});

test('the daily limit, which applies to every plan, is never an offer', async () => {
  await page.evaluate(() => {
    S1.api.createBlock = () => Promise.reject(Object.assign(new Error('daily limit'), {
      status: 429, body: { code: 'daily_limit', limit: 400, retryAt: '2030-01-04T15:45:00.000Z', pricing: '/pricing' },
    }));
  });
  await page.click('#beginBlock');
  await page.waitForSelector('#launcher .launchError');
  assert.match(await page.innerText('#launcher .launchError'), /24 hours/);
  assert.equal(await page.$('#launcher .launchError a'), null);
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

test('laptop Study starts and resumes at the vignette, and answer keys follow the question on screen', async () => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.check('#size10');
  await page.click('#beginBlock');
  const firstThreeAnswers = () => page.evaluate(() => S1.state.railItems().slice(0, 3)
    .map((item) => S1.state.get().answers[item.id] ?? null));
  const checkVignette = async (number) => {
    const stem = page.getByRole('region', { name: 'Question ' + number + ' of 10', exact: true });
    await stem.waitFor();
    assert.deepEqual(await stem.evaluate((el) => ({
      active: document.activeElement === el,
      stem: el.classList.contains('ITSStemText'), tabIndex: el.tabIndex,
      position: S1.state.get().currentIndex + 1, scroll: document.getElementById('itemPane').scrollTop,
    })), { active: true, stem: true, tabIndex: -1, position: number, scroll: 0 });
  };
  await checkVignette(1);
  assert.equal(await page.locator('#itemBody input:checked').count(), 0);
  await page.keyboard.press('a');
  await page.click('#Next');
  await checkVignette(2);
  assert.deepEqual(await firstThreeAnswers(), ['A', null, null]);
  await page.keyboard.press('b');
  await page.locator('#ProceedBtn').press('Enter');
  await checkVignette(3);
  await page.keyboard.press('c');
  await page.locator('#Previous').press('Enter');
  await checkVignette(2);
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="B"]'), true);
  await page.keyboard.press('d');
  assert.deepEqual(await firstThreeAnswers(), ['A', 'D', 'C']);
  const id = await page.evaluate(() => S1.state.get().blockId);
  await page.reload();
  await checkVignette(2);
  assert.equal(await page.evaluate(() => S1.state.get().blockId), id);
  assert.deepEqual(await firstThreeAnswers(), ['A', 'D', 'C']);
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="D"]'), true);
  await page.keyboard.press('b');
  assert.deepEqual(await firstThreeAnswers(), ['A', 'B', 'C']);
});

test('desktop Study preserves rail keyboard traversal while a pointer jump focuses the vignette', async () => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.locator('.ITSStemText').waitFor();
  const row = (n) => page.locator('#leftnav [data-index="' + (n - 1) + '"]');
  await row(4).press('Enter');
  assert.equal(await row(4).evaluate((el) => el === document.activeElement && el.getAttribute('aria-current') === 'true'), true);
  await page.keyboard.press('Tab');
  assert.equal(await row(5).evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Space');
  assert.equal(await row(5).evaluate((el) => el === document.activeElement && el.getAttribute('aria-current') === 'true'), true);
  await row(6).click();
  const stem = page.getByRole('region', { name: 'Question 6 of 10', exact: true });
  assert.equal(await stem.evaluate((el) => el === document.activeElement), true);
  assert.equal(await page.evaluate(() => Object.keys(S1.state.get().answers).length), 0);
});

async function openLaptopBankQuestion(id) {
  const question = loadBank().find((item) => item.id === id);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate((item) => {
    const original = S1.api.createBlock;
    S1.api.createBlock = async (size) => {
      const block = await original(size);
      block.items[2] = item;
      return block;
    };
  }, { id: question.id, stem: question.stem, options: question.options,
    optionHeaders: question.optionHeaders, media: question.media });
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.getByRole('button', { name: 'Question 3, unanswered', exact: true }).click();
  await page.locator('.s1-media-image').evaluate((img) => img.decode());
  assert.equal(await page.locator('.ITSStemText').innerText(), question.stem);
  return question;
}

async function openPressureGradientQuestion() {
  const question = await openLaptopBankQuestion('q2779');
  assert.equal(question.media.src, 'img/q2779-pressure-traces.svg');
}

async function openLaptopMatrix() {
  const question = await openLaptopBankQuestion('q5352');
  await page.click('#Tools');
  await page.click('#tools-zoom');
  await page.getByRole('menuitem', { name: '125%', exact: true }).click();
  assert.equal(await page.locator('#itemBody').evaluate((el) => Number(getComputedStyle(el).zoom)), 1.25);
  return question;
}

test('the 125% laptop Study matrix aligns the first line of each answer and accepts a far-column click', async () => {
  const question = await openLaptopMatrix();
  const matrix = page.locator('.s1-option-grid');
  assert.deepEqual(await matrix.locator('.s1-option-heading').allTextContents(), question.optionHeaders);
  const rows = await matrix.locator('[data-letter].its-item-tr').evaluateAll((elements) =>
    elements.map((row) => ({
      letter: row.dataset.letter,
      cells: [...row.querySelectorAll('.s1-option-cell')].map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const lines = range.getClientRects();
        return { firstLineTop: lines[0].top, lines: lines.length };
      }),
    }))
  );
  assert.equal(rows.length, question.options.length);
  assert.ok(rows.some(({ cells: [left, right] }) => left.lines !== right.lines),
    'the fixture must have a row with unequal numbers of visible text lines');
  for (const { letter, cells: [left, right] } of rows) {
    assert.ok(Math.abs(left.firstLineTop - right.firstLineTop) <= 1,
      'option ' + letter + ' starts its columns on different lines: ' +
      JSON.stringify([left.firstLineTop, right.firstLineTop]));
  }

  const interpretation = matrix.locator('.its-item-tr[data-letter="D"] .s1-option-cell').nth(1);
  assert.equal(await interpretation.innerText(), question.options.find((option) => option.label === 'D').cells[1]);
  await interpretation.click();
  assert.equal(await page.isChecked('#opt-q5352-D'), true);
  assert.deepEqual(await page.evaluate(() => S1.state.get().answers), { q5352: 'D' });
});

test('the laptop Study matrix keeps its column headings over the lower answers across a Labs lookup', async () => {
  await openLaptopMatrix();
  const item = page.locator('#itemPane');
  const matrix = item.locator('.s1-option-grid');
  const header = matrix.locator('.s1-option-head');
  const offset = () => item.evaluate((pane) => pane.scrollTop);
  const top = (element) => element.evaluate((el) => el.getBoundingClientRect().top);
  const matrixTop = await top(matrix);
  assert.ok(matrixTop > await top(item), 'the vignette and figure must come before the matrix');
  assert.ok(await top(header) >= matrixTop - 1, 'the headings must start with the matrix');

  await item.evaluate((pane) => { pane.scrollTop = pane.scrollHeight - pane.clientHeight - 25; });
  const savedScroll = await offset();
  assert.ok(savedScroll > 0);
  assert.ok(await top(matrix) < await top(item), 'the original header position must be scrolled away');
  const lowerRow = matrix.locator('.its-item-tr[data-letter="D"]');
  const compare = async () => {
    const pane = await item.boundingBox();
    const band = await header.boundingBox();
    assert.ok(band.y >= pane.y - 1 && band.y + band.height <= pane.y + pane.height + 1,
      'column headings must be fully visible while comparing the lower rows');
    const columns = (row) => row.locator('.s1-option-cell').evaluateAll((cells) =>
      cells.map((cell) => { const rect = cell.getBoundingClientRect(); return rect.left + rect.width / 2; })
    );
    const [headings, values] = await Promise.all([columns(header), columns(lowerRow)]);
    assert.equal(headings.length, 2);
    assert.ok(headings.every((center, i) => Math.abs(center - values[i]) <= 3),
      'each visible heading must stay over its own answer column');
    assert.ok(await top(lowerRow) >= band.y + band.height, 'the sticky band must leave row D clickable');
  };
  await compare();
  await lowerRow.locator('.s1-option-cell').nth(1).click();
  assert.equal(await page.isChecked('#opt-q5352-D'), true);
  assert.equal(await offset(), savedScroll, 'clicking the visible row must not move the viewport');
  const assertReturn = async () => {
    assert.equal(await page.isVisible('#labsPane'), false);
    assert.equal(await page.isChecked('#opt-q5352-D'), true);
    assert.equal(await page.evaluate(() => S1.state.current().id), 'q5352');
    assert.equal(await offset(), savedScroll);
    await compare();
  };
  await page.click('#LabValues');
  await page.fill('#labSearch', 'sodium');
  await page.locator('#labBody mark').first().waitFor();
  await page.keyboard.press('Escape');
  await assertReturn();

  await page.click('#LabValues');
  await page.click('#labsClose');
  await assertReturn();

  // Chromium can move radio focus upward into the sticky band without
  // scrolling: the target is technically in the viewport yet obscured.
  await lowerRow.locator('.s1-option-cell').nth(1).click();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  const assertExposedFocus = async (control) => {
    const hit = await control.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const band = el.closest('.s1-option-grid').querySelector('.s1-option-head').getBoundingClientRect();
      const center = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return el === document.activeElement && rect.top >= band.bottom - 1 && el.contains(center);
    });
    assert.ok(hit, 'the focused matrix control must remain visible and reachable underneath its heading');
  };
  await assertExposedFocus(page.locator('#opt-q5352-B'));
  await page.keyboard.press('Tab');
  await assertExposedFocus(matrix.locator('.strikeout-btn[data-letter="B"]'));

  await item.evaluate((pane) => { pane.scrollTop = 0; });
  assert.ok(Math.abs(await top(matrix) - matrixTop) <= 1);
  assert.ok(await top(header) >= matrixTop - 1, 'the headings must release the reading area above the matrix');
});

test('closing laptop Study Labs by mouse restores the exact bottom of a matrix and respects a new reading position', async () => {
  await openLaptopMatrix();
  const item = page.locator('#itemPane');
  const labs = page.locator('#LabValues');
  const answer = page.locator('#opt-q5352-D');
  const offset = () => item.evaluate((pane) => pane.scrollTop);
  await item.evaluate((pane) => { pane.scrollTop = pane.scrollHeight; });
  await page.locator('.its-item-tr[data-letter="D"] .s1-option-cell').last().click();
  const bottom = await offset();
  assert.ok(bottom > 0);
  assert.equal(bottom, await item.evaluate((pane) => pane.scrollHeight - pane.clientHeight));
  for (const close of [page.locator('#labsClose'), labs]) {
    await labs.click();
    await page.fill('#labSearch', 'sodium');
    await close.click();
    assert.equal(await page.isVisible('#labsPane'), false);
    assert.equal(await offset(), bottom);
    assert.equal(await answer.isChecked(), true);
    assert.equal(await labs.evaluate((button) => document.activeElement === button), true);
  }

  await labs.click();
  const newPosition = await item.evaluate((pane) => { pane.scrollTop -= 125; return pane.scrollTop; });
  assert.ok(newPosition > 0 && newPosition < bottom);
  await page.click('#labsClose');
  assert.equal(await offset(), newPosition, 'scrolling the question while Labs is open chooses a new place to resume');
  assert.equal(await answer.isChecked(), true);
  assert.equal(await page.evaluate(() => S1.state.current().id), 'q5352');
});

test('the laptop Study pressure-gradient exhibit leaves every vignette line readable', async () => {
  await openPressureGradientQuestion();
  const viewer = page.locator('.s1-media-viewer');
  const checkLayout = async (name) => {
    const result = await viewer.evaluate((card) => {
      // The historical defect lived in the viewer's negative margin. Its
      // column could pass a geometric check while the card covered eight
      // actual lines. Range rectangles capture what the student reads.
      const pane = document.getElementById('itemPane');
      const bounds = pane.getBoundingClientRect();
      const rect = card.getBoundingClientRect();
      const fig = card.querySelector('img').getBoundingClientRect();
      const walker = document.createTreeWalker(document.querySelector('.ITSStemText'), NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const lines = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        lines.push(...range.getClientRects());
      }
      const overlap = lines.filter((line) => line.left < rect.right && rect.left < line.right &&
        line.top < rect.bottom && rect.top < line.bottom);
      return {
        lines: lines.length, covered: overlap.length,
        paneContainsCard: rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1,
        cardContainsImage: fig.left >= rect.left - 1 && fig.right <= rect.right + 1,
        imageWidth: fig.width,
        overflow: pane.scrollWidth - pane.clientWidth,
      };
    });
    assert.ok(result.lines > 1, name);
    assert.equal(result.covered, 0, name + ': ' + JSON.stringify(result));
    assert.ok(result.paneContainsCard && result.cardContainsImage && result.imageWidth > 0 && result.overflow <= 1,
      name + ': ' + JSON.stringify(result));
  };
  await checkLayout('initial Question 3');
  await page.click('#LabValues');
  await page.fill('#labSearch', 'sodium');
  await page.locator('#labBody mark').first().waitFor();
  await checkLayout('with Labs open');
  await page.click('#labsClose');
  await checkLayout('after closing Labs');
  await page.click('[data-media-action="zoom"]');
  await page.locator('.s1-media-viewer--fullscreen').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.s1-media-open').click();
  await checkLayout('reopened figure');
  await page.evaluate(() => S1.tools.setZoom('zoom125'));
  await checkLayout('125% study text');
  await page.locator('.ITSMCOptionMarker[value="B"]').check();
  await page.click('#ProceedBtn');
  assert.equal(await page.evaluate(() => S1.state.get().answers.q2779), 'B');
  assert.equal(await page.getByRole('region', { name: 'Question 4 of 10' }).isVisible(), true);
});

test('Escape from a populated laptop Study Labs search returns to the same scrolled question and exhibit', async () => {
  await openPressureGradientQuestion();
  await page.evaluate(() => S1.tools.setZoom('zoom125'));
  await page.locator('.ITSMCOptionMarker[value="B"]').check();
  await page.check('#markBtn');
  const item = page.locator('#itemPane');
  const originalScroll = await item.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  });
  assert.ok(originalScroll > 0, 'the exhibit and question must actually extend below this laptop viewport');
  const stem = page.locator('.ITSStemText');
  const image = page.locator('.s1-media-viewer .s1-media-image');
  const originalImage = await image.getAttribute('src');
  await page.click('#LabValues');
  const search = page.locator('#labSearch');
  await search.fill('sodium');
  assert.equal(await search.evaluate((input) => input === document.activeElement), true);
  assert.match(await page.locator('#labBody mark').first().innerText(), /sodium/i);
  const whileReadingLabs = await item.evaluate((el) => el.scrollTop);
  const labScroll = await page.locator('#labBody').evaluate((body) => {
    const start = body.scrollTop;
    body.scrollTop = start > 0 ? 0 : body.scrollHeight;
    return [start, body.scrollTop];
  });
  assert.notEqual(...labScroll);
  assert.equal(await item.evaluate((el) => el.scrollTop), whileReadingLabs, 'scrolling lab values moved the question');
  await search.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  assert.equal(await page.isVisible('#labsPane'), true, 'a composition Escape belongs to the editor');
  assert.equal(await image.isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#labsPane'), false);
  assert.equal(await page.getAttribute('#LabValues', 'aria-expanded'), 'false');
  assert.equal(await image.isVisible(), true);
  assert.equal(await image.getAttribute('src'), originalImage);
  assert.equal(await item.evaluate((el) => el.scrollTop), originalScroll);
  assert.equal(await page.isChecked('#markBtn'), true);
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="B"]'), true);
  assert.equal(await page.evaluate(() => S1.state.current().id), 'q2779');
  assert.equal(await stem.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('c');
  assert.deepEqual(await page.evaluate(() => S1.state.get().answers), { q2779: 'C' });
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="C"]'), true);

  // A reader can also move the *question* pane while Labs is beside it.
  // Its new reading position then takes precedence over the point of entry.
  await page.click('#LabValues');
  await search.focus();
  await item.evaluate((el) => { el.scrollTop = 20; });
  await page.waitForFunction(() => document.getElementById('itemPane').scrollTop === 20);
  await page.keyboard.press('Escape');
  assert.equal(await item.evaluate((el) => el.scrollTop), 20);
  assert.equal(await stem.evaluate((el) => el === document.activeElement), true);
});

test('desktop Study reveals a current-category lab match without moving the student out of the question', async () => {
  await openPressureGradientQuestion();
  await page.evaluate(() => S1.tools.setZoom('zoom125'));
  await page.click('#LabValues');
  const item = page.locator('#itemPane');
  const questionOffset = await item.evaluate((el) => { el.scrollTop = 100; return el.scrollTop; });
  assert.ok(questionOffset > 0);
  const search = page.locator('#labSearch');
  const body = page.locator('#labBody');
  const scroll = () => body.evaluate((el) => el.scrollTop);
  const serum = page.getByRole('tab', { name: 'Serum', exact: true });
  const blood = page.getByRole('tab', { name: 'Blood', exact: true });
  const sodiumInView = () => body.locator('tr').filter({ hasText: 'Sodium' }).first().evaluate((row) => {
    const rect = row.getBoundingClientRect(), pane = row.closest('#labBody');
    const top = pane.getBoundingClientRect().top + pane.clientTop;
    return rect.top >= top - 1 && rect.bottom <= top + pane.clientHeight + 1;
  });
  assert.equal(await sodiumInView(), false, 'the Serum sodium row starts below the laptop viewport');
  await search.fill('sodium');
  assert.equal(await sodiumInView(), true);
  assert.ok(await scroll() > 0);
  assert.equal(await search.evaluate((el) => el === document.activeElement), true);
  assert.equal(await item.evaluate((el) => el.scrollTop), questionOffset);
  assert.equal(await page.locator('.s1-media-viewer .s1-media-image').isVisible(), true);
  assert.equal(await page.evaluate(() => S1.state.current().id), 'q2779');

  await blood.click();
  await search.fill('sodiu');
  assert.equal(await blood.getAttribute('aria-selected'), 'true', 'a search never changes the chosen category');
  assert.match(await serum.getAttribute('class'), /\bsearched\b/);
  assert.equal(await body.locator('mark').count(), 0);
  const prior = await scroll();
  await search.fill('fmol/cell'); // This unit is in the hidden SI column in Blood.
  assert.ok(await body.locator('mark').count() > 0);
  assert.equal(await body.locator('mark:visible').count(), 0);
  assert.match(await blood.getAttribute('class'), /\bsearched\b/);
  assert.equal(await scroll(), prior);
  await search.fill('no-such-lab');
  assert.equal(await scroll(), prior);
  await search.fill('');
  assert.equal(await scroll(), prior);
  await search.fill('sodium');
  await body.evaluate((el) => { el.scrollTop = 0; });
  await serum.click();
  assert.equal(await sodiumInView(), true, 'opening the matching tab reveals the first visible match');
  assert.equal(await serum.evaluate((el) => el === document.activeElement), true);
  assert.equal(await item.evaluate((el) => el.scrollTop), questionOffset);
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
    return { pauses, oldConnected: oldHost.isConnected, stemFocused: document.activeElement === document.querySelector('.ITSStemText') };
  });

  assert.deepEqual(result, { pauses: 1, oldConnected: false, stemFocused: true });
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
  // The stub's answer to /end names no review, so none is offered.
  assert.equal(await page.$('#reviewBlock'), null);

  await page.click('#backToStart');
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'beginExam');
  // The start screen a block returns to has the way back to the dashboard too.
  assert.equal(await page.isVisible('#toDashboard'), true);

  // reference/itd-dom.html:452 — "you will not be able to revisit the
  // questions". A reload that restored the finished block would make that
  // false on the very next page load.
  await page.reload();
  await page.waitForSelector('#beginBlock');
  assert.deepEqual(await screens(), { launcher: true, exam: false });
});

// The way from a finished Study Mode block to its review page
// (app/dashboard/blocks/[id]). The address is the server's, in its answer to
// /end. The stub's answer carries none, so this test gives one.
test('a graded Study block focuses its missed-question review and keeps all question links', async () => {
  await page.check('#size10');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  const review = '/dashboard/blocks/00000000-0000-4000-8000-0000000000b1';
  await page.evaluate((address) => {
    const items = S1.state.railItems();
    S1.api.endBlock = async () => ({
      results: items.map((item, i) => ({
        itemId: item.id, chosen: i < 8 ? 'A' : i === 8 ? 'B' : null,
        answer: 'A', answerText: 'First', correct: i < 8, marked: i === 0,
      })),
      score: { right: 8, total: items.length },
      review: address,
    });
  }, review);
  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.locator('#blockEnded.studyBlockResult').waitFor();

  assert.equal(await page.locator('#studyScore').innerText(), '8 of 10 correct');
  assert.equal(await page.locator('.studyResultAnswered').innerText(), '9 of 10 questions answered');
  assert.equal(await page.locator('#reviewBlock').getAttribute('href'), review + '?show=wrong#question');
  assert.equal(await page.locator('#reviewBlock').innerText(), 'Review 2 missed questions');
  assert.equal(await page.getByRole('link', { name: 'Review 1 marked question' }).getAttribute('href'), review + '?show=marked#question');
  assert.equal(await page.getByRole('link', { name: 'Review all 10 questions' }).getAttribute('href'), review);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'reviewBlock');
  for (const selector of ['#InfoPanelFrameID', '#ControlPanelFrameID', '#railNav']) {
    assert.equal(await page.isVisible(selector), false, selector);
  }
  assert.equal(await page.isVisible('.answerKey'), false);
  await page.click('.studyResultKey summary');
  for (const i of [1, 10]) {
    assert.equal(await page.getByRole('link', { name: 'Review question ' + i, exact: true }).getAttribute('href'), review + '?q=' + i);
  }
});

test('a forty-item Study result stays readable at phone width with its answer key expanded', async () => {
  await page.check('#size40');
  await page.click('#beginBlock');
  await page.waitForSelector('.ITSStemText');
  await page.evaluate(() => {
    const items = S1.state.railItems();
    S1.api.endBlock = async () => ({
      results: items.map((item) => ({ itemId: item.id, chosen: null, answer: 'A', answerText: 'First', correct: false })),
      score: { right: 0, total: items.length },
      review: '/dashboard/blocks/00000000-0000-4000-8000-0000000000b2',
    });
  });
  await page.click('#EndBlock');
  await page.click('.dialog button[data-action="end"]');
  await page.locator('#blockEnded.studyBlockResult').waitFor();
  try {
    for (const width of [320, 390, 1366]) {
      await page.setViewportSize({ width, height: 768 });
      const visible = await page.evaluate(() => {
        const score = document.getElementById('studyScore').getBoundingClientRect();
        const cta = document.getElementById('reviewBlock').getBoundingClientRect();
        return score.top >= 0 && score.bottom < cta.top && cta.bottom <= window.innerHeight;
      });
      assert.equal(visible, true, 'score and primary action at ' + width);
      await page.click('.studyResultKey summary');
      assert.equal(await page.locator('.answerKey tbody tr').count(), 40);
      assert.equal(await page.evaluate(() => {
        const main = document.getElementById('MainContainerID');
        return main.scrollWidth <= main.clientWidth + 1;
      }), true, 'result fits ' + width);
      await page.click('.studyResultKey summary');
    }
  } finally {
    await page.setViewportSize({ width: 1280, height: 1024 });
  }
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

// --- the last screen of an exam day ---------------------------------------------
//
// An exam day ends as the real one does: the last screen says the examination
// is complete and shows no score. What it has beside that is the way to the
// day's report, which is on the dashboard and never on this screen
// (docs/superpowers/specs/2026-11-13-exam-day-report-design.md).
//
// The stand-in server is made to answer that block 1 was the day's last, so
// ending it ends the day. The screen that follows is the app's own.
test('the last screen of an exam day shows no score, and its first control leads to the report', async () => {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');
  await page.evaluate(() => {
    const endBlock = S1.api.endBlock;
    S1.api.endBlock = async (...args) => {
      const out = await endBlock(...args);
      out.session.phase = 'completed';
      out.session.block.completed = out.session.block.total;
      out.session.timing.phaseSecondsRemaining = 0;
      return out;
    };
  });
  await page.click('#EndBlock');
  await page.click('#modal button[data-action="end"]');
  await page.waitForSelector('.sessionComplete');

  const text = (await page.textContent('.sessionComplete')).replace(/\s+/g, ' ');
  assert.match(text, /Examination Complete/);
  assert.match(text, /All examination blocks have ended\. As on test day, no score is shown here\./);
  assert.match(text, /Your report is on your dashboard\./);
  assert.doesNotMatch(text, /\d/, 'no number that could be read as a score');
  assert.equal(await page.$('#blockEnded'), null, 'Exam Mode must not show Study Mode results');

  const link = '.sessionComplete a[href="/dashboard"]';
  assert.equal((await page.textContent(link)).trim(), 'View your report');
  assert.equal(await page.isVisible(link), true);
  assert.equal(await page.evaluate((sel) => document.activeElement === document.querySelector(sel), link), true,
    'the way to the report is where the keyboard starts');
  // A link the exam shell does not handle: the browser leaves the exam for the dashboard.
  assert.equal(await page.getAttribute(link, 'data-session-action'), null);

  await page.click('.sessionComplete [data-session-action="return"]');
  await page.waitForSelector('#beginBlock');
});

// The snapshot of a day that is over, as the server sends it.
const overDay = (phase, sessionId = '00000000-0000-4000-8000-000000000001') => ({
  sessionId, mode: 'exam', phase, version: 30,
  block: { index: 14, total: 14, size: 20, durationSeconds: 1800, secondsRemaining: 0, completed: 14 },
  timing: {
    serverNow: new Date().toISOString(), daySecondsRemaining: 0, phaseSecondsRemaining: 0,
    tutorialSecondsRemaining: 0, breakSecondsRemaining: 0,
  },
});

async function openBlockOne() {
  await page.click('#beginExam');
  await page.waitForSelector('.sessionTutorial');
  await page.click('[data-session-action="finish-tutorial"]');
  await page.waitForSelector('.ITSStemText');
}

async function lastScreen() {
  await page.waitForSelector('.sessionComplete');
  const link = '.sessionComplete a[href="/dashboard"]';
  return {
    text: (await page.textContent('.sessionComplete')).replace(/\s+/g, ' '),
    link: (await page.textContent(link)).trim(),
    focused: await page.evaluate((sel) => document.activeElement === document.querySelector(sel), link),
  };
}

// A day's clock can run out while the exam is closed, and a day in which no
// block was opened has no report. This page is not told which kind of day it
// has found, so it names the dashboard, where the day is listed either way.
test('a day found over when the exam is opened is sent to the dashboard, with no promise of a report', async () => {
  await page.evaluate((snapshot) => S1.app.routeExamSession(snapshot, Date.now()), overDay('completed'));
  const screen = await lastScreen();

  assert.match(screen.text, /Examination Complete/);
  assert.match(screen.text, /All examination blocks have ended\. As on test day, no score is shown here\./);
  assert.match(screen.text, /This exam day is on your dashboard\./);
  assert.doesNotMatch(screen.text, /report/i, 'nothing here has shown that this day has a report');
  assert.doesNotMatch(screen.text, /\d/, 'no number that could be read as a score');
  assert.equal(screen.link, 'Go to your dashboard');
  assert.equal(screen.focused, true, 'the way to the dashboard is where the keyboard starts');
  assert.equal(await page.isVisible('.sessionComplete [data-session-action="return"]'), true);
});

// The promise is for the day whose block this page loaded, and for no other.
test('a block opened in one exam day promises no report for another', async () => {
  await openBlockOne();
  await page.evaluate((snapshot) => S1.app.routeExamSession(snapshot, Date.now()),
    overDay('completed', '00000000-0000-4000-8000-000000000002'));
  const screen = await lastScreen();

  assert.match(screen.text, /This exam day is on your dashboard\./);
  assert.doesNotMatch(screen.text, /report/i);
  assert.equal(screen.link, 'Go to your dashboard');
});

// No screen ends a day early today, but the server can, and the exam shell has
// a screen for it. The block that was open when a day was ended is not counted,
// so a day ended in its first block has no report, and this screen promises
// none even to the page that opened that block.
test('a day that was ended early is sent to the dashboard, with no promise of a report', async () => {
  await openBlockOne();
  await page.evaluate((snapshot) => S1.app.routeExamSession(snapshot, Date.now()), overDay('abandoned'));
  const screen = await lastScreen();

  assert.match(screen.text, /Exam Session Ended/);
  assert.doesNotMatch(screen.text, /report/i);
  assert.doesNotMatch(screen.text, /\d/, 'no number that could be read as a score');
  assert.equal(screen.link, 'Go to your dashboard');
  assert.equal(screen.focused, true, 'the way to the dashboard is where the keyboard starts');
  assert.equal(await page.isVisible('.sessionComplete [data-session-action="return"]'), true);
});
