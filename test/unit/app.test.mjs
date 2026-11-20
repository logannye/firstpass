import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// app.js is pure DOM/module wiring: no layout, no markup of its own. The
// property that matters here is which downstream render function each
// event handler calls, not what those renders produce — that's already
// covered by rail/item/header's own unit tests. Following footer.test.mjs's
// precedent (there's no jsdom in this project), stub only the minimal
// document/element surface app.js actually touches, and spy on the S1.*
// functions it calls by counting invocations rather than re-implementing
// real rendering.

function makeClassList(initial) {
  const classes = new Set(initial || []);
  return {
    toggle(name, force) {
      const on = force === undefined ? !classes.has(name) : !!force;
      if (on) classes.add(name); else classes.delete(name);
      return on;
    },
    contains(name) { return classes.has(name); },
  };
}

// A stand-in for one option row's DOM node, exercising exactly the surface
// the s1:strike handler touches: dataset.letter (read), classList.toggle
// (write), and querySelector('.strikeout-btn') -> setAttribute.
function makeRow(letter) {
  const btn = { pressedAttr: null, setAttribute(name, val) { if (name === 'aria-pressed') this.pressedAttr = val; } };
  return {
    dataset: { letter },
    classList: makeClassList(),
    querySelector(sel) { return sel === '.strikeout-btn' ? btn : null; },
    _btn: btn,
  };
}

// A generic inert element stub: enough surface for anything app.js's start()
// might call on it (event wiring, the tools-menu anchor/button, appendChild
// for toolsAnchor's parent) without any of it doing real work. Individual
// callers override/add fields (e.g. `hidden`) as needed.
function noopEl(extra) {
  return Object.assign({
    addEventListener() {},
    setAttribute() {},
    appendChild() {},
    querySelectorAll() { return []; },
    classList: makeClassList(),
    style: {},
  }, extra || {});
}

// Wires a fake `document` with just the ids app.js's start() looks up, plus
// document-level addEventListener capturing s1:* handlers by type so tests
// can dispatch them directly (no real CustomEvent/DOM needed). Also covers
// the settings-menu surface added in Task 10 (createElement for the tools
// anchor, the Tools button, and #tools-menu1) — start() touches all of it
// even though none of these tests exercise the menu itself (that's manual/
// tools.test.mjs's job); it just must not throw.
function stubDom(rows) {
  const docListeners = {};
  // The Notes button (js/app.js wires its click to S1.notes.toggle in
  // start()) needs a capturing addEventListener, unlike the generic no-op
  // buttons above, so a test can prove the click handler is really wired.
  const noteEl = noopEl();
  noteEl.addEventListener = function (type, fn) { if (type === 'click') noteEl._clickHandler = fn; };
  // Same capturing shape for the Calculator button (Task 13), mirroring Note.
  const calcEl = noopEl();
  calcEl.addEventListener = function (type, fn) { if (type === 'click') calcEl._clickHandler = fn; };
  // Same capturing shape for the LabValues button (Task 14), mirroring Note/Calculator.
  const labsEl = noopEl();
  labsEl.addEventListener = function (type, fn) { if (type === 'click') labsEl._clickHandler = fn; };
  // Same capturing shape for EndBlock/Lock (Task 15), mirroring Note/Calculator/LabValues.
  const endBlockEl = noopEl();
  endBlockEl.addEventListener = function (type, fn) { if (type === 'click') endBlockEl._clickHandler = fn; };
  const lockEl = noopEl();
  lockEl.addEventListener = function (type, fn) { if (type === 'click') lockEl._clickHandler = fn; };
  const els = {
    leftnav: noopEl(),
    itemBody: { querySelectorAll(sel) { return sel === '.its-item-tr' ? (rows || []) : []; } },
    InfoPanelFrameID: noopEl(),
    ControlPanelFrameID: {},
    Previous: noopEl(),
    Next: noopEl(),
    Tools: noopEl(),
    Note: noteEl,
    Calculator: calcEl,
    LabValues: labsEl,
    EndBlock: endBlockEl,
    Lock: lockEl,
    'tools-menu1': noopEl({ hidden: true }),
    // The two screens app.js now chooses between (js/launcher.js). Their
    // `hidden` flags are real so a test can assert which screen is up.
    launcher: noopEl({ hidden: true }),
    mainUI: noopEl({ hidden: true }),
    toolsAnchor: noopEl(),
  };
  global.document = {
    createElement() { return noopEl(); },
    getElementById: (id) => els[id],
    addEventListener(type, fn) { docListeners[type] = fn; },
  };
  // start() wires window.addEventListener('blur', ...) through app.js's
  // own `root` (== globalThis here, since global.window is undefined —
  // see beforeEach). Captured the same way docListeners captures document
  // events, so a test can fire blur directly without a real browser.
  const windowListeners = {};
  global.addEventListener = function (type, fn) { windowListeners[type] = fn; };
  return { docListeners, els, windowListeners };
}

// A minimal but real state-shaped fake: enough for app.js's refresh()/
// syncRail()/go() to read/write against, without pulling in js/state.js
// (which would need its own localStorage stub and obscure which calls
// app.js itself is responsible for).
function makeFakeState() {
  const questions = [
    { id: 'q1', options: [{ label: 'A', text: 'a' }, { label: 'B', text: 'b' }] },
    { id: 'q2', options: [{ label: 'A', text: 'a' }] },
  ];
  const st = { mode: 'study', examSession: null, currentIndex: 0, answers: {}, marked: {}, annotations: {}, strikeouts: {}, strikeoutVisible: true,
               strictProctoring: false, blockStarted: false, blockSize: null, blockId: null,
               blockSecondsRemaining: 3600, daySecondsRemaining: 3600 };
  return {
    setBlockId(id) { st.blockId = id; },
    create() {}, load() {}, save() {}, reset() {},
    // No stored session, so app.js's resume() reports false and start() opens
    // the launcher. Tests that need the exam call S1.app.enterExam().
    savedIds() { return null; },
    beginBlock(qs, seconds, blockId) {
      st.blockId = blockId;
      st.blockStarted = true; st.blockSize = qs.length;
      st.blockSecondsRemaining = seconds; st.daySecondsRemaining = seconds;
      return st;
    },
    get() { return st; },
    current() { return questions[st.currentIndex]; },
    count() { return questions.length; },
    railItems() { return questions.map((q) => ({ id: q.id })); },
    // As js/state.js has it (test/unit/state.test.mjs holds the rule itself):
    // the chosen answer is never struck out.
    setAnswer(id, letter) {
      st.answers[id] = letter;
      const list = st.strikeouts[id] || [];
      if (list.indexOf(letter) !== -1) list.splice(list.indexOf(letter), 1);
    },
    setAnnotations(id, records) { st.annotations[id] = records; },
    toggleMark(id) { st.marked[id] = !st.marked[id]; },
    toggleStrikeout(id, letter) {
      if (st.answers[id] === letter) return;
      const list = st.strikeouts[id] || (st.strikeouts[id] = []);
      const i = list.indexOf(letter);
      if (i === -1) list.push(letter); else list.splice(i, 1);
    },
    isStruck(id, letter) { return (st.strikeouts[id] || []).indexOf(letter) !== -1; },
    goto(i) { st.currentIndex = Math.max(0, Math.min(questions.length - 1, i)); return st.currentIndex; },
  };
}

let railRenderCalls, itemRenderCalls, headerSetCounterCalls, annotateEnableCalls;
let notesMountCalls, notesToggleCalls, notesFlushCalls;
let calculatorMountCalls, calculatorToggleCalls;
let labsMountCalls, labsToggleCalls;
let modalsMountCalls, modalsShowCalls, timerStartCallback, launcherRenderCalls;

beforeEach(() => {
  global.window = undefined;
  delete require.cache[require.resolve('../../js/app.js')];
  railRenderCalls = 0; itemRenderCalls = 0; headerSetCounterCalls = 0; annotateEnableCalls = [];
  notesMountCalls = 0; notesToggleCalls = 0; notesFlushCalls = 0;
  calculatorMountCalls = 0; calculatorToggleCalls = 0;
  labsMountCalls = 0; labsToggleCalls = 0;
  modalsMountCalls = 0; modalsShowCalls = []; timerStartCallback = null; launcherRenderCalls = [];
  global.S1 = {
    // js/app.js's start() and begin() are now server-driven: resume() asks
    // S1.api.activeBlock() before anything renders. Without this stub every
    // start() test throws "Cannot read properties of undefined (reading
    // 'activeBlock')" before it reaches what it means to assert.
    api: {
      activeExamSession: async () => ({ session: null }),
      activeBlock: async () => ({ blockId: null }),
      createBlock: async (size) => ({
        blockId: 'unit-block',
        seconds: size * 90,
        items: Array.from({ length: size }, (_, i) => ({
          id: 'u' + (i + 1), stem: 'stem', options: [{ label: 'A', text: 'a' }],
        })),
      }),
      syncResponse() {},
      flush: async () => {},
      endBlock: async () => ({ results: [], score: { right: 0, total: 0 } }),
      abandonBlock: async () => ({ ok: true }),
    },
    state: makeFakeState(),
    rail: { render() { railRenderCalls++; } },
    header: { render() {}, setCounter() { headerSetCounterCalls++; } },
    item: { render() { itemRenderCalls++; } },
    footer: { render() {}, setTimes() {} },
    // start() now also starts the countdown (Task 9); the tests here
    // exercise app.js's own render-dispatch wiring, not the timer itself
    // (that's test/unit/timer.test.mjs's job), so start()/stop() are
    // no-ops that just need to exist so app.js's start() doesn't throw.
    timer: { start(cb) { timerStartCallback = cb; }, stop() {} },
    // The settings menu (Task 10): tools.js's own classList()/apply() are
    // unit-tested directly in test/unit/tools.test.mjs (fix round 2 added
    // apply()'s DOM-touching surface there, previously untested); the menu
    // wiring itself -- opening Tools, toggling a submenu -- is exercised by
    // hand, not here. start() just needs these to exist so wiring the menu
    // up doesn't throw.
    tools: { render() {}, apply() {}, setZoom() {}, setTheme() {}, toggleStrikeout() {} },
    // The launcher screen (js/launcher.js) has its own unit tests; start()
    // only needs render() to exist and a default size to hand it.
    launcher: { render(...a) { launcherRenderCalls.push(a); }, DEFAULT_SIZE: 40, SIZES: [10, 20, 30, 40] },
    // js/blockplan.js is gated by test/unit/blockplan.test.mjs. Here it only
    // has to return SOMETHING of the requested length so begin() can run.
    blockplan: {
      plan(bank, n) { return Array.from({ length: n }, (_, i) => ({ id: 'p' + i })); },
      blockSeconds(n) { return n * 90; },
    },
    // Stem highlighting (Task 11) is exercised by test/unit/annotate.test.mjs,
    // not here; start() calls S1.annotate.enable(els.item) as its last step,
    // so this just needs to exist so that call doesn't throw. Recorded so a
    // test can confirm it was wired to the item container specifically.
    annotate: { enable(container) { annotateEnableCalls.push(container); } },
    // The Notes dialog (Task 12) is exercised by test/unit/notes.test.mjs,
    // not here; start() just needs mount() to exist and toggle() to be the
    // exact function wired to the Notes button's click. flush() is spied on
    // separately (Fix round 1): go() must call it before every navigation
    // so an open dialog can never silently drift onto the wrong item.
    notes: { mount() { notesMountCalls++; }, toggle() { notesToggleCalls++; }, flush() { notesFlushCalls++; } },
    // The Calculator dialog (Task 13) is exercised by test/unit/calculator.
    // test.mjs, not here; start() just needs mount() to exist and toggle()
    // to be the exact function wired to the Calculator button's click.
    calculator: { mount() { calculatorMountCalls++; }, toggle() { calculatorToggleCalls++; } },
    // The Lab Values panel (Task 14) is exercised by test/unit/labs.test.mjs,
    // not here; start() just needs mount() to exist and toggle() to be the
    // exact function wired to the LabValues button's click.
    labs: { mount() { labsMountCalls++; }, toggle() { labsToggleCalls++; } },
    // The modals module (Task 15) is exercised by test/unit/modals.test.mjs
    // for its own COPY/endBlockKind logic, not here; start() just needs
    // mount() to exist, EndBlock wired to show(endBlockKind()) — the
    // specific complete/incomplete comparison is modals.test.mjs's job, so
    // this fake returns a fixed sentinel the wiring test can check for
    // verbatim — and Lock/the timer's expiry callback wired to show()
    // with their own fixed kinds.
    modals: {
      mount() { modalsMountCalls++; },
      show(kind) { modalsShowCalls.push(kind); },
      endBlockKind() { return 'sentinel-kind'; },
      // js/app.js calls this when resume() or begin() cannot reach the server.
      // Without it the failure path throws a DIFFERENT error than the one under
      // test, which is how "S1.modals.serverUnreachable is not a function"
      // masked a missing state.setBlockId.
      serverUnreachable() { modalsShowCalls.push('serverUnreachable'); },
      endBlock() {},
    },
  };
});

const quickUrl = '?size=10&start=study';
function quickStudyEnv(t, { search = quickUrl, marker = '10' } = {}) {
  const dom = stubDom([]);
  const stored = new Map([['firstpass.quick-study', marker]]);
  const properties = {
    location: { search },
    sessionStorage: { getItem: (key) => stored.get(key), removeItem: (key) => stored.delete(key) },
  };
  for (const [key, value] of Object.entries(properties)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  return { ...dom, stored, app: require('../../js/app.js') };
}

test('a quick activation opens ten with a single start-or-resume POST and never renders the chooser', async (t) => {
  const { els, stored, app } = quickStudyEnv(t);
  const calls = [];
  const create = S1.api.createBlock;
  S1.api.resumeWork = async () => { calls.push('resume'); return { blockId: null }; };
  S1.api.createBlock = async (size) => {
    calls.push(size);
    assert.equal(stored.has('firstpass.quick-study'), false);
    assert.match(els.launcher.innerHTML, /role="status">Opening your study block…/);
    return create(size);
  };
  await app.start();
  assert.deepEqual(calls, [10]);
  assert.deepEqual(launcherRenderCalls, []);
  assert.equal(els.mainUI.hidden, false);
});

test('a prerender keeps the intent untouched until activation', async (t) => {
  const { docListeners, stored, app } = quickStudyEnv(t);
  document.prerendering = true;
  const post = t.mock.method(S1.api, 'createBlock');
  app.start();
  assert.equal(post.mock.callCount(), 0);
  assert.equal(stored.get('firstpass.quick-study'), '10');
  document.prerendering = false;
  await docListeners.prerenderingchange();
  assert.equal(post.mock.callCount(), 1);
  assert.equal(stored.size, 0);
});

for (const [search, marker] of [[quickUrl, null], ['?size=20&start=study', '10'], ['?size=10', '10'], ['?start=study', '10']]) {
  test(`the URL ${search} with marker ${marker} leaves the launcher in charge`, async (t) => {
    const { els, app } = quickStudyEnv(t, { search, marker });
    const start = t.mock.method(S1.api, 'createBlock');
    await app.start();
    assert.equal(start.mock.callCount(), 0);
    assert.equal(els.launcher.hidden, false);
    assert.equal(launcherRenderCalls.length, 1);
  });
}

test('a quick activation offline consumes the intent and never automatically retries the POST', async (t) => {
  const { els, stored, app } = quickStudyEnv(t);
  const calls = [];
  S1.api.createBlock = async () => { calls.push('POST'); throw Error('offline'); };
  S1.api.resumeWork = async () => { calls.push('GET'); throw Error('offline'); };
  await app.start();
  assert.deepEqual(calls, ['POST', 'GET']);
  assert.equal(stored.size, 0);
  assert.equal(launcherRenderCalls[0][2], 10);
  assert.equal(els.launcher.hidden, false);
});

test('a lost committed start response recovers on the first read without a second POST', async (t) => {
  const { els, app } = quickStudyEnv(t);
  let created = null;
  const create = S1.api.createBlock;
  const posts = t.mock.method(S1.api, 'createBlock', async (size) => {
    created = await create(size);
    throw Error('final response interrupted');
  });
  S1.api.resumeWork = async () => {
    assert.ok(created, 'the recovery read follows the POST');
    return created;
  };
  await app.start();
  assert.equal(posts.mock.callCount(), 1);
  assert.equal(S1.state.get().blockId, created.blockId);
  assert.equal(els.mainUI.hidden, false);
  assert.deepEqual(launcherRenderCalls, []);
});

test('a quick-start refusal returns to the configured chooser for an explicit retry', async (t) => {
  const { docListeners, els, stored, app } = quickStudyEnv(t);
  const create = S1.api.createBlock;
  let attempts = 0;
  S1.api.createBlock = async (size) => {
    attempts++;
    if (attempts === 1) throw Object.assign(Error('allowance'), { status: 429, body: { code: 'weekly_allowance' } });
    return create(size);
  };
  await app.start();
  assert.equal(attempts, 1);
  assert.equal(stored.size, 0);
  assert.equal(els.mainUI.hidden, true);
  assert.equal(launcherRenderCalls[0][2], 10);
  await docListeners['s1:begin']({ detail: { size: 10 } });
  assert.equal(attempts, 2);
  assert.equal(els.mainUI.hidden, false);
});

test('answering re-renders the rail but never the item', async () => {
  const { docListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0; railRenderCalls = 0; headerSetCounterCalls = 0;

  docListeners['s1:answer']({ detail: { id: 'q1', letter: 'B' } });

  assert.equal(itemRenderCalls, 0, 'rebuilding the item would destroy stem highlights');
  assert.equal(railRenderCalls, 1);
  assert.equal(headerSetCounterCalls, 0, 'syncRail must not touch the header either');
});

test('marking re-renders the rail but never the item', async () => {
  const { docListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0; railRenderCalls = 0;

  docListeners['s1:mark']({ detail: { id: 'q1' } });

  assert.equal(itemRenderCalls, 0, 'rebuilding the item would destroy stem highlights');
  assert.equal(railRenderCalls, 1);
});

test('serialized highlights are persisted without rebuilding the item', async () => {
  const { docListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0;
  const records = [{ root: 'stem', start: 2, end: 8 }];
  docListeners['s1:annotations']({ detail: { id: 'q1', highlights: records } });
  assert.deepEqual(global.S1.state.get().annotations.q1, records);
  assert.equal(itemRenderCalls, 0, 'saving a highlight must not replace its live DOM');
});

test('striking out updates the row in place and never re-renders the item', async () => {
  const row = makeRow('B');
  const { docListeners } = stubDom([row]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0; railRenderCalls = 0;

  docListeners['s1:strike']({ detail: { id: 'q1', letter: 'B' } });

  assert.equal(itemRenderCalls, 0, 'rebuilding the item would destroy stem highlights');
  assert.equal(railRenderCalls, 1);
  assert.equal(row.classList.contains('struck'), true, 'the row must flip to struck in place');
  assert.equal(row._btn.pressedAttr, 'true', 'aria-pressed must flip in place');
});

test('choosing a struck-out option clears its strikeout in place and never re-renders the item', async () => {
  const rowA = makeRow('A'), rowB = makeRow('B');
  const { docListeners } = stubDom([rowA, rowB]);
  const app = require('../../js/app.js');
  await app.start();
  docListeners['s1:strike']({ detail: { id: 'q1', letter: 'A' } });
  docListeners['s1:strike']({ detail: { id: 'q1', letter: 'B' } });
  assert.equal(rowA.classList.contains('struck'), true, 'setup: A is struck out');
  itemRenderCalls = 0; railRenderCalls = 0;

  docListeners['s1:answer']({ detail: { id: 'q1', letter: 'A' } });

  assert.equal(global.S1.state.get().answers.q1, 'A');
  assert.equal(rowA.classList.contains('struck'), false, 'the chosen row must lose its strikeout in place');
  assert.equal(rowA._btn.pressedAttr, 'false', 'and its button must read as not pressed');
  assert.equal(rowB.classList.contains('struck'), true, 'another struck option stays struck');
  assert.equal(rowB._btn.pressedAttr, 'true');
  assert.equal(itemRenderCalls, 0, 'rebuilding the item would destroy stem highlights');
  assert.equal(railRenderCalls, 1);
});

test('start() wires stem highlighting to the item container exactly once', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(annotateEnableCalls.length, 1,
    'S1.annotate.enable must be called exactly once, not per-refresh (that would double-bind the mouseup listener)');
  assert.equal(annotateEnableCalls[0], els.itemBody,
    'must be wired to the item container, not the rail or document');
});

test('start() mounts the notes dialog once and wires the Notes button to S1.notes.toggle', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(notesMountCalls, 1, 'S1.notes.mount must be called exactly once');
  assert.equal(typeof els.Note._clickHandler, 'function', 'the Notes button must get a click handler');

  els.Note._clickHandler();

  assert.equal(notesToggleCalls, 1, 'the Notes button\'s click handler must be S1.notes.toggle');
});

test('start() mounts the calculator dialog once and wires the Calculator button to S1.calculator.toggle', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(calculatorMountCalls, 1, 'S1.calculator.mount must be called exactly once');
  assert.equal(typeof els.Calculator._clickHandler, 'function', 'the Calculator button must get a click handler');

  els.Calculator._clickHandler();

  assert.equal(calculatorToggleCalls, 1, 'the Calculator button\'s click handler must be S1.calculator.toggle');
});

test('navigating DOES re-render the item', async () => {
  stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0; railRenderCalls = 0; headerSetCounterCalls = 0;

  app.go(1);

  assert.equal(itemRenderCalls, 1,
    'the spy must be able to observe a render, or the 0-render assertions above prove nothing');
  assert.equal(railRenderCalls, 1);
  assert.equal(headerSetCounterCalls, 1);
});

// Minor fix: README's "Load your own questions" section invites editing
// data/questions.js by hand, and `window.STEP1_QUESTIONS = []` is a
// plausible edit (or accidental leftover). Before this fix, refresh()
// unconditionally read q.id off S1.state.current(), which is undefined
// with no questions -- throwing out of refresh() and leaving a blank page
// with no indication why.
test('refresh() renders a plain message instead of throwing when there are no questions', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  itemRenderCalls = 0;

  // Simulate an empty data/questions.js: current() returns undefined.
  global.S1.state.current = () => undefined;
  global.S1.state.count = () => 0;
  global.S1.state.railItems = () => [];

  assert.doesNotThrow(() => app.refresh());
  assert.equal(itemRenderCalls, 0, 'S1.item.render must never be called with an undefined question');
  assert.match(els.itemBody.innerHTML, /No questions were returned/);
});

// Fix round 1: Notes (position:fixed, no backdrop) could be left open while
// the rail/Previous/Next navigated underneath it, so a pending edit could
// silently land on the wrong item once notes.js's own click handlers
// re-read state.current(). go() is the single choke point all of
// Previous/Next/rail navigation funnel through, so flushing there closes
// the gap for all three at once without duplicating the call three times.
test('go() flushes the Notes dialog BEFORE changing the current item, so an open dialog can never drift onto the wrong item', async () => {
  stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  notesFlushCalls = 0;

  app.go(1);

  assert.equal(notesFlushCalls, 1, 'S1.notes.flush() must be called on every navigation');
});

test('start() mounts modals once and wires EndBlock to show(endBlockKind())', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(modalsMountCalls, 1, 'S1.modals.mount must be called exactly once');
  assert.equal(typeof els.EndBlock._clickHandler, 'function', 'the EndBlock button must get a click handler');

  els.EndBlock._clickHandler();

  assert.deepEqual(modalsShowCalls, ['sentinel-kind'],
    'EndBlock must show whatever S1.modals.endBlockKind() currently returns, not a hardcoded kind');
});

test('start() wires Lock to show("lock")', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(typeof els.Lock._clickHandler, 'function', 'the Lock button must get a click handler');

  els.Lock._clickHandler();

  assert.deepEqual(modalsShowCalls, ['lock']);
});

test('the clock does not run while the launcher is up, and starts when the block does', async () => {
  const { docListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  // A countdown ticking behind the pre-test screen would spend a reader's
  // block before they had chosen how long it should be.
  assert.equal(timerStartCallback, null, 'S1.timer.start must not run while the launcher is up');
  assert.ok(launcherRenderCalls.length > 0, 'start() renders the launcher when there is nothing to resume');

  await docListeners['s1:begin']({ detail: { size: 20 } });
  assert.equal(typeof timerStartCallback, 'function', 'beginning a block starts the countdown');
});

test("the expiry callback shows the Time Expired dialog, replacing Task 9's alert() placeholder", async () => {
  const { docListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  await docListeners['s1:begin']({ detail: { size: 20 } });

  assert.equal(typeof timerStartCallback, 'function', 'S1.timer.start must be called with an expiry callback');
  timerStartCallback();
  assert.deepEqual(modalsShowCalls, ['timeout']);
});

test('Begin sizes both the block and the clock from the chosen count', async () => {
  const { docListeners, els } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  assert.equal(els.launcher.hidden, false, 'the launcher is up before Begin');
  assert.equal(els.mainUI.hidden, true, 'and the exam is not');

  await docListeners['s1:begin']({ detail: { size: 30 } });

  const st = S1.state.get();
  assert.equal(st.blockSize, 30, 'the block records the chosen size');
  assert.equal(st.blockSecondsRemaining, 30 * 90, '90 seconds an item');
  assert.equal(st.daySecondsRemaining, 30 * 90);
  assert.equal(els.launcher.hidden, true, 'Begin hides the launcher');
  assert.equal(els.mainUI.hidden, false, 'Begin shows the exam');
});

test('a resumable session opens on the exam and never renders the launcher', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  // RETARGETED: resume is SERVER-driven now. The client no longer resolves
  // stored ids against a client-side bank, so what makes a session resumable
  // is the server reporting an active block.
  S1.api.activeBlock = async () => ({
    blockId: 'resumed',
    seconds: 1800,
    items: [
      { id: 'a', stem: 'stem a', options: [{ label: 'A', text: 'a' }] },
      { id: 'b', stem: 'stem b', options: [{ label: 'A', text: 'a' }] },
    ],
  });
  S1.state.load = () => { S1.state.get().blockStarted = true; return true; };

  await app.start();

  assert.equal(els.mainUI.hidden, false, 'a resumable block opens the exam');
  assert.equal(els.launcher.hidden, true, 'the launcher must not flash over a resumed block');
  assert.deepEqual(launcherRenderCalls, [], 'the launcher must not even render');
  assert.equal(typeof timerStartCallback, 'function', 'resuming restarts the countdown');
});

test('a stored session naming an item the bank no longer has falls back to the launcher', async () => {
  const { els } = stubDom([]);
  const app = require('../../js/app.js');
  global.STEP1_QUESTIONS = [{ id: 'a' }];
  S1.state.savedIds = () => ['a', 'gone'];
  S1.state.load = () => { throw new Error('load() must not run on an unresolvable session'); };

  await app.start();

  assert.equal(els.launcher.hidden, false, 'an unresolvable session must not half-restore');
  assert.equal(timerStartCallback, null, 'and must not start a clock');
  delete global.STEP1_QUESTIONS;
});

test('a window blur does nothing when strictProctoring is off (the default)', async () => {
  const { windowListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();

  assert.equal(typeof windowListeners.blur, 'function', 'start() must wire a blur listener');
  assert.equal(global.S1.state.get().strictProctoring, false, 'off by default — js/state.js\'s blank()');

  windowListeners.blur();

  assert.deepEqual(modalsShowCalls, [],
    'an always-on blur trap would make the app hostile to develop against and to study with on a second monitor');
});

test('a window blur shows the unauthorized-break screen when strictProctoring is on', async () => {
  const { windowListeners } = stubDom([]);
  const app = require('../../js/app.js');
  await app.start();
  global.S1.state.get().strictProctoring = true;

  windowListeners.blur();

  assert.deepEqual(modalsShowCalls, ['unauthorizedbreak']);
});
