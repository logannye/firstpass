import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let modals, state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }
  };
  for (const m of ['../../js/state.js', '../../js/modals.js']) delete require.cache[require.resolve(m)];
  state = require('../../js/state.js');
  globalThis.S1 = globalThis.S1 || {}; globalThis.S1.state = state;
  globalThis.S1.icons = { svg: () => '<svg></svg>' };
  state.create([{ id: 'q1', stem: 's', options: [] }, { id: 'q2', stem: 's', options: [] }]);
  modals = require('../../js/modals.js');
});

// A minimal hand-stubbed DOM, in this project's usual style (see
// notes.test.mjs's makeDialogEnv): mount() creates exactly one div and
// show() only ever sets its className/innerHTML/hidden and reads back
// `querySelector("button")` to focus the first one, so that's the entire
// surface this needs to fake.
function makeModalEnv() {
  const el = {
    hidden: true,
    className: '',
    innerHTML: '',
    attrs: {}, listeners: {},
    setAttribute(key, value) { el.attrs[key] = value; },
    removeAttribute(key) { delete el.attrs[key]; },
    addEventListener(kind, callback) { el.listeners[kind] = callback; },
    querySelector(sel) {
      if (sel === 'button' && /<button/.test(el.innerHTML)) {
        return { focus() { el.focused = /<button[^>]*data-action="([^"]+)"/.exec(el.innerHTML)[1]; } };
      }
      return null;
    },
  };
  global.document = {
    createElement() { return el; },
    body: { appendChild() {} },
  };
  return el;
}

test('an unanswered block ends as incomplete', () => {
  assert.equal(modals.endBlockKind(), 'incomplete');
});

test('approved explanation text is escaped rather than executed in the completed Study panel', () => {
  const html = modals.answerKeyMarkup([{ answer: 'B', chosen: 'A', correct: false,
    explanation: '<img src=x onerror=alert(1)>\n\nFixture paragraph' }]);
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('Fixture paragraph'));
  assert.doesNotMatch(html, /<img|<script/);
});

test('a fully answered block ends as complete', () => {
  state.setAnswer('q1', 'A');
  state.setAnswer('q2', 'B');
  assert.equal(modals.endBlockKind(), 'complete');
});

test('a partially answered block is still incomplete', () => {
  state.setAnswer('q1', 'A');
  assert.equal(modals.endBlockKind(), 'incomplete');
});

test('every modal kind has copy defined', () => {
  for (const k of ['complete', 'incomplete', 'lock', 'timeout', 'unauthorizedbreak', 'help']) {
    assert.ok(modals.COPY[k], `${k} missing copy`);
    assert.ok(modals.COPY[k].body, `${k} missing body text`);
  }
});

test('complete and incomplete carry different handle colours and body copy', () => {
  const c = modals.COPY.complete, i = modals.COPY.incomplete;
  assert.notEqual(c.headClass, i.headClass, 'the two End Block confirms must visually differ');
  assert.notEqual(c.body, i.body, 'the two End Block confirms must read differently');
});

test('both End Block confirmations are blocking until their submission resolves', () => {
  assert.equal(modals.COPY.complete.blocking, true);
  assert.equal(modals.COPY.incomplete.blocking, true);
});

test('every modal kind carries at least one button, and every button has a label and an action', () => {
  for (const k of Object.keys(modals.COPY)) {
    const c = modals.COPY[k];
    assert.ok(Array.isArray(c.buttons) && c.buttons.length > 0, `${k} has no buttons`);
    for (const b of c.buttons) {
      assert.ok(b.label, `${k} has a button with no label`);
      assert.ok(b.action === 'close' || b.action === 'end', `${k} button has an unknown action ${b.action}`);
    }
  }
});

test('unauthorizedbreak is the one fullscreen kind, matching reference/step1-new-break.png', () => {
  assert.equal(modals.COPY.unauthorizedbreak.fullscreen, true);
  for (const k of ['complete', 'incomplete', 'lock', 'timeout', 'help']) {
    assert.ok(!modals.COPY[k].fullscreen, `${k} must not be fullscreen`);
  }
});

// Fix round 1, item 1: an earlier draft used U+2217 MATHEMATICAL ASTERISK
// OPERATOR ("∗") instead of plain ASCII "*" (U+002A) — close enough to read
// correctly by eye against reference/step1-new-break.png, which is exactly
// how it shipped unnoticed. Pinning the literal string so it cannot drift
// back to a look-alike character silently.
test('the unauthorized-break title is plain ASCII asterisks, not a look-alike character', () => {
  assert.equal(modals.COPY.unauthorizedbreak.title, '* * * Unauthorized Break * * *');
  for (const ch of modals.COPY.unauthorizedbreak.title) {
    assert.ok(ch.charCodeAt(0) < 128, `non-ASCII character ${JSON.stringify(ch)} (U+${ch.charCodeAt(0).toString(16)}) in the unauthorized-break title`);
  }
});

// Fix round 2, I6: this comment previously claimed show()/mount()/hide()/
// endBlock() were "exercised instead by test/pixel.test.mjs" — false.
// test/pixel.test.mjs never calls S1.modals.show() (or mount()/hide()) at
// all; it only drives S1.state.create(), S1.app.refresh(), S1.timer.stop()
// and S1.footer.setTimes() to screenshot the chrome. show()'s actual
// markup was previously verified only by hand (task-15-report.md's Live
// verification section) and by test/unit/app.test.mjs's wiring-only spies
// (which fake S1.modals.show() as a no-op recorder, so they prove WHICH
// kind was requested, never what show() renders for it). The tests below
// close that gap directly, using this project's usual hand-stubbed DOM
// (see notes.test.mjs's makeDialogEnv) rather than a real browser.
test('show("complete") renders the answered End Block confirmation, matching its own COPY', () => {
  const env = makeModalEnv();
  modals.mount();
  modals.show('complete');
  assert.equal(env.hidden, false);
  assert.match(env.className, /\bhead-complete\b/);
  assert.doesNotMatch(env.className, /\bfullscreen\b/);
  assert.match(env.innerHTML, /<h2>End Block<\/h2>/);
  assert.match(env.innerHTML, /You have answered all the questions in this block\./);
  assert.match(env.innerHTML, /data-action="end">Yes, End Block<\/button>/);
  assert.match(env.innerHTML, /data-action="close">No, Return to Block<\/button>/);
});

test('show("incomplete") renders a visually and textually distinct End Block confirmation', () => {
  const env = makeModalEnv();
  modals.mount();
  modals.show('incomplete');
  assert.equal(env.hidden, false);
  assert.match(env.className, /\bhead-incomplete\b/);
  assert.match(env.innerHTML, /You have NOT answered all the questions in this block\./);
  assert.match(env.innerHTML, /data-action="end">Yes, End Block<\/button>/);
  // Pin the actual difference from "complete" -- not just that the two
  // headClass tokens differ (already covered above), but that show()
  // really emits a different class and a different body string for each.
  assert.notEqual(env.className, (() => {
    const other = makeModalEnv();
    modals.mount();
    modals.show('complete');
    return other.className;
  })());
});

const liveStudy = () => state.beginBlock([{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }], 270, 'live-study');

test('incomplete Study confirmation counts blanks and marks and initially focuses the first unanswered question', (t) => {
  liveStudy();
  state.setAnswer('q1', 'B');
  state.toggleMark('q1');
  state.toggleMark('q3');
  state.goto(2);
  const env = makeModalEnv();
  modals.mount();
  modals.show(modals.endBlockKind());
  assert.equal(env.className, 'dialog studyEndConfirm');
  assert.equal(env.attrs['aria-labelledby'], 'studyConfirmTitle');
  assert.equal(env.attrs['aria-describedby'], 'studyConfirmDescription');
  assert.equal(env.attrs['aria-modal'], 'true');
  assert.match(env.innerHTML, /id="studyConfirmTitle">2 unanswered questions/);
  assert.match(env.innerHTML, /Unanswered questions count as incorrect\. 2 marked for review\./);
  assert.match(env.innerHTML, /data-action="question" data-index="1">Go to question 2/);
  assert.match(env.innerHTML, /data-action="end">Submit anyway/);
  assert.match(env.innerHTML, /data-action="close">Keep studying/);
  assert.equal(env.focused, 'question');
  const previousApp = globalThis.S1.app;
  let jump;
  globalThis.S1.app = { go(index, focusStem) { state.goto(index); jump = { index, focusStem }; } };
  t.after(() => { globalThis.S1.app = previousApp; });
  env.listeners.click({ target: { closest: () => ({ dataset: { action: 'question', index: '1' } }) } });
  assert.equal(env.hidden, true);
  assert.deepEqual(jump, { index: 1, focusStem: true });
  assert.deepEqual(state.get().answers, { q1: 'B' });
  assert.deepEqual(state.get().marked, { q1: true, q3: true });
});

test('a single blank has singular copy and a complete Study block can submit or revisit its first mark', () => {
  liveStudy();
  state.setAnswer('q1', 'A');
  state.setAnswer('q3', 'B');
  const env = makeModalEnv();
  modals.mount();
  modals.show(modals.endBlockKind());
  assert.match(env.innerHTML, /id="studyConfirmTitle">1 unanswered question</);
  assert.match(env.innerHTML, /0 marked for review\./);
  state.setAnswer('q2', 'A');
  modals.show(modals.endBlockKind());
  assert.equal(env.focused, 'end');
  assert.match(env.innerHTML, /You answered all 3 questions\. 0 marked for review\./);
  assert.match(env.innerHTML, /data-action="end">Submit block/);
  assert.doesNotMatch(env.innerHTML, /data-action="question"/);
  state.toggleMark('q3');
  modals.show(modals.endBlockKind());
  assert.match(env.innerHTML, /1 marked for review\./);
  assert.match(env.innerHTML, /data-action="question" data-index="2">Review marked question</);
  state.toggleMark('q1');
  modals.show(modals.endBlockKind());
  assert.match(env.innerHTML, /data-action="question" data-index="0">Review marked questions</);
  modals.show('timeout');
  assert.equal(env.focused, 'end');
  assert.equal(env.attrs['aria-label'], 'Time Expired');
  assert.equal(env.attrs['aria-describedby'], undefined);
  assert.equal(env.attrs['aria-labelledby'], undefined);
});

test('only authenticated Study changes the submission prompt and explains how questions can be reviewed afterward', (t) => {
  liveStudy();
  const help = modals.helpMarkup();
  assert.match(help, /Submitting locks your answers\. You can review your questions and explanations afterward\./);
  assert.match(help, /When time runs out, your study block submits automatically/);
  assert.doesNotMatch(help, /cannot return|cannot be revisited/);
  const previousSample = globalThis.S1.sample;
  t.after(() => { globalThis.S1.sample = previousSample; });
  const env = makeModalEnv();
  modals.mount();
  for (const [mode, sample] of [['study', true], ['exam', false]]) {
    state.get().mode = mode;
    globalThis.S1.sample = sample;
    modals.show('incomplete');
    assert.match(env.className, /head-incomplete/);
    assert.equal(env.focused, 'end');
    assert.match(env.innerHTML, /Yes, End Block/);
    assert.match(modals.helpMarkup(), /You cannot return to it/);
    assert.match(modals.helpMarkup(), /cannot be revisited/);
  }
});

test('show("unauthorizedbreak") renders the full-screen red alarm screen, distinct from the calm dialogs', () => {
  const env = makeModalEnv();
  modals.mount();
  modals.show('unauthorizedbreak');
  assert.equal(env.hidden, false);
  assert.match(env.className, /\bfullscreen\b/, 'the alarming screen must carry the fullscreen class the calm dialogs never get');
  // Fullscreen kinds skip the shared `.handle` chrome entirely (see show()).
  assert.doesNotMatch(env.innerHTML, /<div class="handle">/);
  assert.match(env.innerHTML, /<h1 class="breakTitle">\* \* \* Unauthorized Break \* \* \*<\/h1>/);
  assert.match(env.innerHTML, /<p class="breakWarn">WARNING<\/p>/);
  assert.match(env.innerHTML, /The clock for this block continues to run\./);
  assert.match(env.innerHTML, /data-action="close">Return to Exam<\/button>/);
});

test('S1.modals is exposed on the shared namespace once required', () => {
  assert.equal(globalThis.S1.modals, modals);
});

test('Help contains the full interaction manual rather than a placeholder paragraph', () => {
  const html = modals.helpMarkup();
  for (const section of ['Exam Navigation', 'Managing Time', 'Answering Questions',
    'Keyboard Controls', 'Exiting a Block', 'Settings']) {
    assert.match(html, new RegExp(section));
  }
  assert.match(html, /Right-click an option/);
  assert.match(html, /Individual Letter Keys/);
});

// The answer key under the score of a finished Study Mode block. The site
// says a block ends with "your score and the answer key"; until 2026-11-12
// the key came back from /end and was never shown.
test('the answer key has one row a question, in block order', () => {
  const html = modals.answerKeyMarkup([
    { itemId: 'q1', chosen: 'B', answer: 'B', correct: true },
    { itemId: 'q2', chosen: 'A', answer: 'D', correct: false },
    { itemId: 'q3', chosen: null, answer: 'C', correct: false },
  ]);
  const rows = html.match(/<tr class="key(Right|Wrong)">.*?<\/tr>/g);
  assert.equal(rows.length, 3);
  assert.match(rows[0], /<th scope="row">1<\/th><td>B<\/td><td>B<\/td><td>Correct<\/td>/);
  assert.match(rows[1], /<th scope="row">2<\/th><td>A<\/td><td>D<\/td><td>Incorrect<\/td>/);
  assert.match(rows[2], /<td class="keyNone">Not answered<\/td><td>C<\/td><td>Incorrect<\/td>/);
});

test('the answer key prints an option\'s wording when the result carries it, escaped', () => {
  const html = modals.answerKeyMarkup([
    { itemId: 's1', chosen: 'A', chosenText: '"I <b>cannot</b>"', answer: 'E', answerText: 'Tell me & more', correct: false },
  ]);
  assert.match(html, /<td>A\. &quot;I &lt;b&gt;cannot&lt;\/b&gt;&quot;<\/td>/);
  assert.match(html, /<td>E\. Tell me &amp; more<\/td>/);
});

test('no results, no answer key', () => {
  assert.equal(modals.answerKeyMarkup(null), '');
  assert.equal(modals.answerKeyMarkup([]), '');
});


// The way from a finished Study Mode block to its review
// (app/dashboard/blocks/[id]). The address comes from the server's answer to
// /end; this module links to it and builds none of its own.
const REVIEW = '/dashboard/blocks/00000000-0000-4000-8000-0000000000b1';

test('a sealed Study block opens its misses first, including blanks; marked and all remain available', () => {
  const result = { review: REVIEW, results: [
    { itemId: 'q1', chosen: 'A', correct: true, marked: true },
    { itemId: 'q2', chosen: 'B', correct: false, marked: false },
    { itemId: 'q3', chosen: null, correct: false, marked: false },
  ] };
  assert.equal(modals.reviewAddress(result), REVIEW);
  const html = modals.studyResultMarkup({ right: 1, total: 3 }, result, REVIEW, { marked: { q2: true, q3: true } });
  assert.ok(html.includes(`id="reviewBlock" class="reviewBlock" href="${REVIEW}?show=wrong#question">Review 2 missed questions</a>`));
  assert.ok(html.includes(`href="${REVIEW}?show=marked#question">Review 1 marked question</a>`));
  assert.ok(html.includes(`href="${REVIEW}">Review all 3 questions</a>`));
  assert.ok(html.includes('2 of 3 questions answered'));
});

test('a perfect Study block opens marked questions first, falling back to all questions', () => {
  const score = { right: 1, total: 1 };
  const result = { results: [{ itemId: 'q1', chosen: 'A', correct: true }] };
  const marked = modals.studyResultMarkup(score, result, REVIEW, { marked: { q1: true } });
  assert.ok(marked.includes(`id="reviewBlock" class="reviewBlock" href="${REVIEW}?show=marked#question">Review 1 marked question</a>`));
  assert.ok(!marked.includes('show=wrong'));
  const all = modals.studyResultMarkup(score, result, REVIEW, { marked: {} });
  assert.ok(all.includes(`id="reviewBlock" class="reviewBlock" href="${REVIEW}">Review the question</a>`));
  assert.ok(!all.includes('show='));
});

test('anything that is not the address of a block review is no address, and no link', () => {
  for (const result of [
    null, undefined, {}, { review: null }, { review: 7 }, { review: '' },
    { review: '/dashboard' }, { review: '/dashboard/blocks/' }, { review: '/dashboard/blocks/not-an-id' },
    { review: `https://example.com${REVIEW}` }, { review: `//example.com${REVIEW}` },
    { review: `${REVIEW}?q=1` }, { review: `${REVIEW}"><script>` }, { review: `javascript:alert(1)` },
  ]) {
    assert.equal(modals.reviewAddress(result), null, JSON.stringify(result));
  }
});

test('only the receipt for the graded block may replace its exam screen', () => {
  const id = REVIEW.split('/').at(-1);
  const summary = `${REVIEW}?view=summary`;
  assert.equal(modals.summaryAddress({ review: REVIEW, summary }, id), summary);
  for (const invalid of [null, {}, { summary }, { review: REVIEW }, { review: REVIEW, summary: REVIEW },
    { review: REVIEW, summary: `//example.com${summary}` }, { review: REVIEW, summary: summary + '#question' }]) {
    assert.equal(modals.summaryAddress(invalid, id), null);
  }
  assert.equal(modals.summaryAddress({ review: REVIEW, summary }, 'another-block'), null);
});

test('with a review to go to, each question number of the answer key is a link to that question', () => {
  const html = modals.answerKeyMarkup([
    { itemId: 'q1', chosen: 'B', answer: 'B', correct: true },
    { itemId: 'q2', chosen: null, answer: 'C', correct: false },
  ], REVIEW);
  const rows = html.match(/<tr class="key(Right|Wrong)">.*?<\/tr>/g);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].startsWith(
    `<tr class="keyRight"><th scope="row"><a href="${REVIEW}?q=1" aria-label="Review question 1">1</a></th><td>B</td>`), rows[0]);
  assert.ok(rows[1].startsWith(
    `<tr class="keyWrong"><th scope="row"><a href="${REVIEW}?q=2" aria-label="Review question 2">2</a></th>`), rows[1]);
  // Without one, the numbers are numbers: the sample's key, and a block whose review is unknown.
  assert.doesNotMatch(modals.answerKeyMarkup([{ itemId: 'q1', chosen: 'B', answer: 'B', correct: true }]), /<a /);
  assert.doesNotMatch(modals.answerKeyMarkup([{ itemId: 'q1', chosen: 'B', answer: 'B', correct: true }], null), /<a /);
});
