// js/activity.js: the record of how a block is taken, as the browser keeps it
// and as it hands it over to be sent. Run in Node against the real
// js/state.js and js/blockplan.js, with a clock the tests move by hand.
//
// What it holds: when time counts and when it does not, what a question's
// record carries (counts and timings, never what the student wrote or marked
// up), and that no function here can throw into the exam screen.
// Design: docs/superpowers/specs/2026-11-15-student-analytics-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const NAMES = ['start', 'begin', 'tick', 'moved', 'answered', 'marked', 'opened', 'ended', 'hidden'];

// Fresh modules and a fresh world for each test.
function world({ storage = true } = {}) {
  const kept = new Map();
  if (storage) {
    globalThis.localStorage = {
      getItem: (key) => (kept.has(key) ? kept.get(key) : null),
      setItem: (key, value) => { kept.set(key, String(value)); },
      removeItem: (key) => { kept.delete(key); },
    };
  } else {
    delete globalThis.localStorage;
  }
  const page = { visibilityState: 'visible', addEventListener() {}, getElementById: () => null };
  globalThis.document = page;
  globalThis.S1 = {};
  for (const name of ['state', 'blockplan', 'activity']) {
    delete require.cache[require.resolve(`../../js/${name}.js`)];
  }
  const state = require('../../js/state.js');
  const blockplan = require('../../js/blockplan.js');
  const activity = require('../../js/activity.js');
  const sent = [];
  const w = {
    state, activity, sent, page, kind: null,
    get st() { return state.get(); },
    get rec() { return state.get().activity; },
    // An n-question study block of q1…qn, with its full time on the clock.
    study(n, id = 'b1') {
      const qs = Array.from({ length: n }, (_, i) => ({ id: `q${i + 1}` }));
      state.beginBlock(qs, blockplan.blockSeconds(n));
      if (id) state.setBlockId(id);
      return w;
    },
    // The same block as an Exam Mode block of `seconds`.
    exam(seconds) {
      const st = state.get();
      st.mode = 'exam';
      st.examSession = { block: { durationSeconds: seconds } };
      st.blockSecondsRemaining = seconds;
      return w;
    },
    // `s` seconds, a tick for each.
    run(s) {
      for (let i = 0; i < s; i += 1) { state.get().blockSecondsRemaining -= 1; activity.tick(); }
      return w;
    },
    go(i) { state.goto(i); activity.moved(); return w; },
  };
  globalThis.S1.modals = { activeKind: () => w.kind };
  globalThis.S1.api = { syncActivity: (blockId, body, immediate) => { sent.push({ blockId, body, immediate }); } };
  return w;
}
const record = (itemId, over = {}) => ({
  itemId, rev: 1, visits: [], answers: [], marks: [], struck: 0, highlights: 0, note: false, labs: 0, calc: 0, ...over,
});

test('beginning a block makes its record and opens the first question', () => {
  const w = world().study(10);
  w.activity.begin();
  assert.equal(w.rec.blockId, 'b1');
  assert.equal(w.rec.total, 900);
  assert.deepEqual(w.rec.items.q1.v, [[0, 0]]);
  assert.equal(w.rec.items.q1.rev, 1);
  assert.deepEqual(Object.keys(w.rec.items), ['q1']);
  assert.equal(w.sent.length, 0);
});

test('the clock moving while a question is open is time on that question', () => {
  const w = world().study(10);
  w.activity.begin();
  w.run(30);
  assert.deepEqual(w.rec.items.q1.v, [[0, 30]]);
  assert.equal(w.rec.items.q1.rev, 1, 'time alone is not a change');
});

test('leaving a question opens the next and hands over the one just left', () => {
  const w = world().study(10);
  w.activity.begin();
  w.run(30).go(1);
  assert.deepEqual(w.rec.items.q2.v, [[30, 0]]);
  assert.deepEqual(w.sent, [{
    blockId: 'b1', immediate: false,
    body: { items: [record('q1', { visits: [[0, 30]] })] },
  }]);
  // Going to the question already open is not a visit.
  w.go(1);
  assert.deepEqual(w.rec.items.q2.v, [[30, 0]]);
  assert.equal(w.sent.length, 1);
  // What was handed over is a copy: time added later does not reach it.
  w.go(0).run(5);
  assert.deepEqual(w.sent[0].body.items[0].visits, [[0, 30]]);
  assert.deepEqual(w.rec.items.q1.v, [[0, 30], [30, 5]]);
});

test('time while the page is hidden is not counted, nor the second it comes back', () => {
  const w = world().study(10);
  w.activity.begin();
  w.run(30);
  w.page.visibilityState = 'hidden';
  w.activity.hidden();
  w.run(10);
  w.page.visibilityState = 'visible';
  w.run(1).run(5);
  assert.deepEqual(w.rec.items.q1.v, [[0, 35]]);
});

test('time while the screen is locked is not counted, and another dialog does not stop the count', () => {
  const w = world().study(10);
  w.activity.begin();
  w.kind = 'lock';
  w.run(7);
  w.kind = 'unauthorizedbreak';
  w.run(7);
  w.kind = null;
  w.run(1).run(3);
  w.kind = 'help';
  w.run(4);
  assert.deepEqual(w.rec.items.q1.v, [[0, 7]]);
});

test('an exam block is timed by its own clock and sent at once', () => {
  const w = world().study(20).exam(1800);
  w.activity.begin();
  assert.equal(w.rec.total, 1800);
  // The exam clock follows the wall clock: one late tick can carry many seconds.
  w.st.blockSecondsRemaining -= 40;
  w.activity.tick();
  assert.deepEqual(w.rec.items.q1.v, [[0, 40]]);
  w.go(1).go(0);
  assert.ok(w.sent.length >= 2);
  assert.ok(w.sent.every((send) => send.immediate === true));
  // A tab that slept: no tick at all while it was away.
  w.page.visibilityState = 'hidden';
  w.activity.hidden();
  w.st.blockSecondsRemaining -= 300;
  w.page.visibilityState = 'visible';
  w.activity.tick();
  w.run(5);
  assert.deepEqual(w.rec.items.q1.v, [[0, 40], [40, 5]]);
  assert.equal(w.rec.items.q1.v.reduce((sum, [, s]) => sum + s, 0), 45);
});

test('each change of answer and of the mark is kept with when it happened', () => {
  const w = world().study(10);
  w.activity.begin();
  w.run(12); w.activity.answered('q1', 'B');
  w.run(8); w.activity.answered('q1', 'D');
  w.run(1); w.activity.marked('q1', true);
  w.run(4); w.activity.marked('q1', false);
  assert.deepEqual(w.rec.items.q1.a, [[12, 'B'], [20, 'D']]);
  assert.deepEqual(w.rec.items.q1.m, [[21, true], [25, false]]);
  assert.equal(w.rec.items.q1.rev, 5);
});

test('the lists stop at forty, and what comes after is not lost', () => {
  const w = world().study(10);
  w.activity.begin();
  w.run(1);
  for (let i = 1; i < 41; i += 1) { w.go(1).go(0).run(1); }
  assert.equal(w.rec.items.q1.v.length, 40);
  assert.equal(w.rec.items.q1.v.reduce((sum, [, s]) => sum + s, 0), 41);
  const letters = 'ABCDE';
  for (let i = 0; i < 41; i += 1) w.activity.answered('q1', letters[i % 5]);
  assert.equal(w.rec.items.q1.a.length, 40);
  assert.equal(w.rec.items.q1.a[39][1], letters[40 % 5]);
  for (let i = 0; i < 41; i += 1) w.activity.marked('q1', i % 2 === 0);
  assert.equal(w.rec.items.q1.m.length, 40);
  assert.equal(w.rec.items.q1.m[39][1], true);
  for (let i = 0; i < 1005; i += 1) w.activity.opened('labs');
  assert.equal(w.rec.items.q1.labs, 999);
});

test('what the student wrote or marked up is counted and never carried', () => {
  const w = world().study(10);
  w.activity.begin();
  w.st.notes.q1 = 'SECRET-NOTE';
  w.st.annotations.q1 = [{ root: 'scope', start: 1, end: 5 }, { root: 'scope', start: 7, end: 9 }, { root: 'scope', start: 11, end: 12 }];
  w.st.strikeouts.q1 = ['A', 'C'];
  w.run(3).go(1);
  const [q1] = w.sent[0].body.items;
  assert.equal(q1.struck, 2);
  assert.equal(q1.highlights, 3);
  assert.equal(q1.note, true);
  assert.deepEqual(Object.keys(q1).sort(),
    ['answers', 'calc', 'highlights', 'itemId', 'labs', 'marks', 'note', 'rev', 'struck', 'visits']);
  const all = JSON.stringify(w.sent) + JSON.stringify(w.rec);
  for (const forbidden of ['SECRET-NOTE', '"start"', '"end":5', '"root"', '["A","C"]']) {
    assert.ok(!all.includes(forbidden), `${forbidden} reached the record`);
  }
});

test('opening a tool is counted on the question that is open', () => {
  const w = world().study(10);
  w.activity.begin();
  w.activity.opened('labs'); w.activity.opened('labs'); w.activity.opened('calc');
  const before = JSON.stringify(w.rec);
  w.activity.opened('other');
  assert.equal(JSON.stringify(w.rec), before);
  assert.equal(w.rec.items.q1.labs, 2);
  assert.equal(w.rec.items.q1.calc, 1);
  assert.equal(w.rec.items.q1.rev, 4);
});

test('ending the block sends how it ended with everything not yet sent', () => {
  {
    const w = world().study(10);
    w.activity.begin();
    w.run(100).go(1).run(400).go(2).run(12);
    assert.equal(w.sent.length, 2);
    w.activity.ended();
    const last = w.sent.at(-1);
    assert.equal(last.immediate, true);
    assert.deepEqual(last.body.block, { endedBy: 'student', secondsUsed: 512 });
    assert.deepEqual(last.body.items.map((item) => item.itemId), ['q3'], 'q1 and q2 were sent when they were left');
    assert.deepEqual(w.rec.end, { endedBy: 'student', secondsUsed: 512 });
  }
  {
    const w = world().study(10);
    w.activity.begin();
    w.run(900);
    w.activity.ended();
    assert.deepEqual(w.sent.at(-1).body.block, { endedBy: 'clock', secondsUsed: 900 });
  }
  {
    // Hiding the page sends what is unsent too, without an ending.
    const w = world().study(10);
    w.activity.begin();
    w.run(5);
    w.activity.hidden();
    assert.equal(w.sent.length, 1);
    assert.equal(w.sent[0].immediate, true);
    assert.equal('block' in w.sent[0].body, false);
    assert.deepEqual(w.sent[0].body.items.map((item) => item.itemId), ['q1']);
    w.activity.hidden();
    assert.equal(w.sent.length, 1, 'nothing changed, so nothing more to send');
  }
});

test('a block that was open before recording began, and a record a reload left', () => {
  {
    const w = world().study(10);
    w.st.answers = { q1: 'C' };
    w.st.blockSecondsRemaining = 600;
    assert.equal(w.rec, undefined);
    assert.doesNotThrow(() => w.activity.begin());
    assert.deepEqual(w.rec.items.q1.a, []);
    assert.equal(w.rec.total, 900);
    assert.deepEqual(w.rec.items.q1.v, [[300, 0]]);
  }
  {
    // A reload: the state is saved, the modules are new, the state is loaded.
    const w = world().study(10);
    w.activity.begin();
    w.run(30).go(1).run(20);
    w.activity.answered('q2', 'B');
    w.state.save();
    const saved = globalThis.localStorage.getItem('step1:session');
    const again = world();
    globalThis.localStorage.setItem('step1:session', saved);
    again.state.create(Array.from({ length: 10 }, (_, i) => ({ id: `q${i + 1}` })));
    assert.equal(again.state.load(), true);
    // The clock moved while the page was away (an exam block's would).
    again.st.blockSecondsRemaining -= 200;
    again.activity.begin();
    assert.deepEqual(again.rec.items.q1.v, [[0, 30]]);
    assert.deepEqual(again.rec.items.q2.v, [[30, 20]], 'a reload is not a new visit');
    assert.deepEqual(again.sent.map((send) => send.body.items.map((item) => item.itemId)), [['q1', 'q2']]);
    again.run(4);
    assert.deepEqual(again.rec.items.q2.v, [[30, 24]], 'the time away was counted');
    // Beginning again on the same page sends nothing a second time.
    again.activity.begin();
    assert.equal(again.sent.length, 1);
  }
  {
    // A record left by another block is not this block's.
    const w = world().study(10);
    w.st.activity = { blockId: 'other', total: 900, last: 900, open: 'q1', skip: false, end: null, unsent: {}, items: { q1: { rev: 9, v: [[0, 99]], a: [], m: [], labs: 0, calc: 0 } } };
    w.activity.begin();
    assert.equal(w.rec.blockId, 'b1');
    assert.deepEqual(w.rec.items.q1.v, [[0, 0]]);
    assert.equal(w.sent.length, 0);
  }
  {
    // And the record goes when the block does.
    const w = world().study(10);
    w.activity.begin();
    w.state.abandonBlock();
    assert.equal(w.st.activity, undefined);
  }
});

test('nothing here can throw into the exam screen', () => {
  const all = (w) => {
    for (const name of NAMES) {
      const args = { answered: ['q1', 'B'], marked: ['q1', true], opened: ['labs'] }[name] ?? [];
      assert.doesNotThrow(() => w.activity[name](...args), name);
    }
  };
  {
    const w = world().study(10);
    w.st.activity = 7;
    all(w);
  }
  {
    const w = world().study(10);
    globalThis.S1.api = { syncActivity() { throw new Error('the request layer threw'); } };
    all(w);
  }
  {
    const w = world().study(10);
    globalThis.S1.api = {};
    all(w);
  }
  {
    const w = world({ storage: false }).study(10);
    all(w);
    assert.ok(w.sent.length > 0);
  }
  {
    // A state that is not what it should be.
    const w = world().study(10);
    w.st.strikeouts = null; w.st.annotations = 7; w.st.notes = undefined; w.st.blockSecondsRemaining = 'x';
    all(w);
  }
  {
    const w = world().study(10);
    delete globalThis.S1.modals;
    delete globalThis.document;
    all(w);
  }
  {
    // No block at all: nothing is recorded and nothing is sent.
    const w = world().study(10, null);
    all(w);
    assert.equal(w.sent.length, 0);
    assert.equal(w.st.activity, undefined);
    const idle = world();
    idle.state.create([]);
    all(idle);
    assert.equal(idle.sent.length, 0);
  }
});

test('a record that could not be handed over is handed over the next time', () => {
  const w = world().study(10);
  w.activity.begin();
  const working = globalThis.S1.api;
  globalThis.S1.api = { syncActivity() { throw new Error('the request layer threw'); } };
  w.run(10).go(1);
  globalThis.S1.api = {};
  w.run(10).go(2);
  globalThis.S1.api = working;
  w.run(1);
  w.activity.ended();
  assert.equal(w.sent.length, 1);
  assert.deepEqual(w.sent[0].body.items.map((item) => item.itemId).sort(), ['q1', 'q2', 'q3']);
});

test('a tool is counted when its button is clicked open, not when it is clicked shut', () => {
  const w = world().study(10);
  const buttons = {};
  const button = (id) => (buttons[id] ??= {
    open: false, listeners: [],
    classList: { contains: (name) => name === 'open' && buttons[id].open },
    addEventListener(name, listener) { if (name === 'click') this.listeners.push(listener); },
    // The app's own listener, added first, opens or shuts the tool.
    click() { this.open = !this.open; this.listeners.forEach((listener) => listener()); },
  });
  w.page.getElementById = (id) => (id === 'LabValues' || id === 'Calculator' ? button(id) : null);
  w.activity.start();
  w.activity.begin();
  button('LabValues').click();
  button('LabValues').click();
  button('LabValues').click();
  button('Calculator').click();
  assert.equal(w.rec.items.q1.labs, 2);
  assert.equal(w.rec.items.q1.calc, 1);
});

// The public sample (sample.html) records nothing: it does not load this
// file at all, and every call into it from the shared exam code is behind a
// check that it is there.
test('the exam page loads the recorder between what it reads and the app; the sample does not load it', () => {
  const read = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');
  const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.filter((src) => src === 'js/activity.js').length, 1);
  const at = scripts.indexOf('js/activity.js');
  for (const before of ['js/api.js', 'js/state.js', 'js/blockplan.js', 'js/modals.js']) {
    assert.ok(scripts.indexOf(before) >= 0 && scripts.indexOf(before) < at, `${before} must come first`);
  }
  assert.ok(at < scripts.indexOf('js/app.js'), 'js/app.js must come after');
  // (js/inactivity.js is another file, and the sample does load that.)
  assert.doesNotMatch(read('sample.html'), /\/activity\.js/);
  // Every call from the shared code is guarded, and there is one of each.
  const calls = (file) => [...read(file).matchAll(/^.*S1\.activity\.(\w+)\(.*$/gm)];
  const wired = ['js/app.js', 'js/timer.js', 'js/modals.js'].flatMap(calls);
  assert.deepEqual(wired.map((m) => m[1]).sort(),
    ['answered', 'begin', 'ended', 'hidden', 'marked', 'moved', 'start', 'tick']);
  for (const [line] of wired) assert.match(line, /if \((root\.)?S1\.activity\) /, line.trim());
});
