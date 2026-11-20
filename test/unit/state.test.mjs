import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const QS = [
  { id: 'q1', stem: 'Stem one', options: [{ label: 'A', text: 'aa' }, { label: 'B', text: 'bb' }] },
  { id: 'q2', stem: 'Stem two', options: [{ label: 'A', text: 'cc' }, { label: 'B', text: 'dd' }] },
];

let state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  delete require.cache[require.resolve('../../js/state.js')];
  state = require('../../js/state.js');
  state.create(QS);
});

test('starts on the first item with nothing answered', () => {
  assert.equal(state.get().currentIndex, 0);
  assert.deepEqual(state.railItems().map(r => r.answered), [false, false]);
});

test('answering flips the rail row to answered', () => {
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
  assert.deepEqual(state.railItems().map(r => r.answered), [true, false]);
});

test('answering again replaces rather than appends', () => {
  state.setAnswer('q1', 'A');
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
});

test('mark toggles both ways', () => {
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, true);
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, false);
});

test('a note sets hasNote, and clearing it unsets', () => {
  state.setNote('q1', 'hello');
  assert.equal(state.railItems()[0].hasNote, true);
  state.setNote('q1', '');
  assert.equal(state.railItems()[0].hasNote, false);
});

test('strikeout is per item and per letter, and toggles', () => {
  state.toggleStrikeout('q1', 'B');
  state.toggleStrikeout('q2', 'A');
  assert.deepEqual(state.get().strikeouts.q1, ['B']);
  assert.deepEqual(state.get().strikeouts.q2, ['A']);
  state.toggleStrikeout('q1', 'B');
  assert.deepEqual(state.get().strikeouts.q1, []);
});

// The USMLE Step 1 tutorial states the first half of this rule (choosing a
// struck-out option removes its strikeout). Both halves were then measured on
// the driver itself on 2026-11-12 (docs/FINDINGS.md): the chosen answer is
// never left struck out, whichever of the two the examinee does second.
test('choosing a struck-out option removes its strikeout and leaves the others', () => {
  state.toggleStrikeout('q1', 'A');
  state.toggleStrikeout('q1', 'B');
  state.toggleStrikeout('q2', 'A');
  state.setAnswer('q1', 'A');
  assert.equal(state.get().answers.q1, 'A');
  assert.equal(state.isStruck('q1', 'A'), false, 'the chosen option is no longer struck out');
  assert.equal(state.isStruck('q1', 'B'), true, 'another struck option of the same question stays struck');
  assert.equal(state.isStruck('q2', 'A'), true, 'the same letter of another question is untouched');
});

test('the chosen answer cannot be struck out, and other options still can', () => {
  state.setAnswer('q1', 'B');
  state.toggleStrikeout('q1', 'B');
  assert.equal(state.isStruck('q1', 'B'), false);
  assert.equal(state.get().answers.q1, 'B', 'and it stays chosen');
  state.toggleStrikeout('q1', 'A');
  assert.equal(state.isStruck('q1', 'A'), true);
  state.toggleStrikeout('q1', 'A');
  assert.equal(state.isStruck('q1', 'A'), false, 'an option that is not the answer still toggles both ways');
});

// A block that was already under way when this rule arrived can be stored
// with its answer struck out. The control must still be able to clear that.
test('a strikeout an older session left on the chosen answer can still be removed', () => {
  state.toggleStrikeout('q1', 'A');
  state.get().answers.q1 = 'A';
  assert.equal(state.isStruck('q1', 'A'), true, 'setup: chosen and struck out, as an older session could store it');
  state.toggleStrikeout('q1', 'A');
  assert.equal(state.isStruck('q1', 'A'), false);
  state.toggleStrikeout('q1', 'A');
  assert.equal(state.isStruck('q1', 'A'), false, 'and it cannot be put back while A is the answer');
});

test('changing the answer does not bring a removed strikeout back', () => {
  state.toggleStrikeout('q1', 'A');
  state.setAnswer('q1', 'A');
  state.setAnswer('q1', 'B');
  assert.equal(state.isStruck('q1', 'A'), false);
  assert.deepEqual(state.get().strikeouts.q1, []);
});

test('annotations persist per item and malformed or excessive records are bounded', () => {
  const records = Array.from({ length: 220 }, (_, i) => ({
    root: `option-${i}`,
    start: i,
    end: i + 1,
    injected: '<script>',
  }));
  records.unshift({ root: 'bad', start: -1, end: 4 });
  const saved = state.setAnnotations('q1', records);
  assert.equal(saved.length, 200);
  assert.deepEqual(saved[0], { root: 'option-0', start: 0, end: 1 });
  assert.deepEqual(state.get().annotations.q1, saved);

  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const fresh = require('../../js/state.js');
  fresh.create(QS);
  assert.equal(fresh.load(), true);
  assert.deepEqual(fresh.get().annotations.q1, saved);
});

test('annotations are accepted only for a question in the current block', () => {
  assert.deepEqual(state.setAnnotations('__proto__', [{ root: 'scope', start: 0, end: 1 }]), []);
  assert.equal(Object.prototype.polluted, undefined);
  state.setAnnotations('q1', [{ root: 'scope', start: 0, end: 1 }]);
  state.setAnnotations('q1', []);
  assert.equal(state.get().annotations.q1, undefined);
});

test('goto clamps to the valid range', () => {
  state.goto(99); assert.equal(state.get().currentIndex, 1);
  state.goto(-5); assert.equal(state.get().currentIndex, 0);
});

test('state survives a save/load round trip', () => {
  state.setAnswer('q1', 'A');
  state.toggleMark('q2');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const fresh = require('../../js/state.js');
  fresh.create(QS);
  fresh.load();
  assert.equal(fresh.get().answers.q1, 'A');
  assert.equal(fresh.railItems()[1].marked, true);
});

test('load ignores a payload whose question ids do not match', () => {
  state.setAnswer('q1', 'A');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const other = require('../../js/state.js');
  other.create([{ id: 'zzz', stem: 's', options: [] }]);
  other.load();
  assert.deepEqual(other.get().answers, {}, 'stale session must not bleed across question sets');
});

test('load rejects a same-length payload whose ids are reordered', () => {
  // Guards the order comparison specifically: the length check alone cannot
  // catch this, so removing the per-index loop must fail here.
  state.setAnswer('q1', 'A');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const swapped = require('../../js/state.js');
  swapped.create([QS[1], QS[0]]);          // same two ids, opposite order
  swapped.load();
  assert.deepEqual(swapped.get().answers, {},
    'a reordered question set must not inherit the saved session');
});

test('study resume keeps answers, marks, time and position only for the matching active server block', () => {
  state.beginBlock(QS, 900, 'active-study');
  state.setAnswer('q1', 'B');
  state.toggleMark('q2');
  state.goto(1);
  state.get().blockSecondsRemaining = 750;
  state.save();
  state.beginBlock(QS, 900, 'active-study');
  assert.deepEqual(state.get().answers, { q1: 'B' });
  assert.deepEqual(state.get().marked, { q2: true });
  assert.equal(state.get().currentIndex, 1);
  assert.equal(state.get().blockSecondsRemaining, 750);
  state.beginBlock(QS, 900, 'next-study');
  assert.deepEqual(state.get().answers, {});
  assert.deepEqual(state.get().marked, {});
  assert.equal(state.get().currentIndex, 0);
  assert.equal(state.get().blockSecondsRemaining, 900);
});

test('a matching saved block from before Study records named their mode can still resume', () => {
  state.beginBlock(QS, 900, 'older-study');
  state.setAnswer('q1', 'A');
  delete state.get().mode;
  state.save();
  state.beginBlock(QS, 900, 'older-study');
  assert.equal(state.get().mode, 'study');
  assert.equal(state.get().answers.q1, 'A');
});

test('Study Mode remains the default and beginBlock keeps its existing clock semantics', () => {
  state.beginBlock(QS, 900);
  assert.equal(state.get().mode, 'study');
  assert.equal(state.get().strictProctoring, false);
  assert.equal(state.get().examSession, null);
  assert.equal(state.get().blockSecondsRemaining, 900);
  assert.equal(state.get().daySecondsRemaining, 900);
});

test('Exam Mode installs and advances authoritative server clock values', () => {
  const receivedAt = Date.parse('2026-09-02T16:00:00Z');
  const session = {
    sessionId: 'session-1', mode: 'exam', phase: 'block', version: 2,
    block: { index: 3, total: 14, size: 20, durationSeconds: 1800,
      secondsRemaining: 1234, completed: 2 },
    timing: { serverNow: '2026-09-02T16:00:00Z', startedAt: '2026-09-02T14:00:00Z',
      dayDeadlineAt: '2026-09-02T22:00:00Z', phaseStartedAt: '2026-09-02T15:50:00Z',
      phaseDeadlineAt: '2026-09-02T16:20:34Z', daySecondsRemaining: 21600,
      phaseSecondsRemaining: 1234, tutorialSecondsRemaining: 0, breakSecondsRemaining: 3300 },
  };
  state.beginExamBlock(QS, { mode: 'exam', blockId: 'block-3', session }, receivedAt);

  assert.equal(state.get().mode, 'exam');
  assert.equal(state.get().strictProctoring, true);
  assert.equal(state.get().blockId, 'block-3');
  assert.equal(state.get().blockSecondsRemaining, 1234);
  assert.equal(state.get().daySecondsRemaining, 21600);

  state.refreshExamClock(receivedAt + 34_900);
  assert.equal(state.get().blockSecondsRemaining, 1200);
  assert.equal(state.get().daySecondsRemaining, 21566);
});

test('Exam Mode anchors phase, block, and day deadlines to the request midpoint', () => {
  const serverNow = 1_000_000;
  const requestStartedAt = 1_004_000;
  const responseReceivedAt = 1_006_000;
  const session = {
    sessionId: 'session-midpoint', mode: 'exam', phase: 'block', version: 1,
    block: { index: 1, total: 14, size: 20, durationSeconds: 1800,
      secondsRemaining: 10, completed: 0 },
    timing: {
      serverNow: new Date(serverNow).toISOString(),
      startedAt: new Date(serverNow - 1000).toISOString(),
      dayDeadlineAt: new Date(serverNow + 100_000).toISOString(),
      phaseStartedAt: new Date(serverNow).toISOString(),
      phaseDeadlineAt: new Date(serverNow + 10_000).toISOString(),
      daySecondsRemaining: 100, phaseSecondsRemaining: 10,
      tutorialSecondsRemaining: 0, breakSecondsRemaining: 3300,
    },
  };
  Object.defineProperty(session, '__s1RequestTiming', {
    value: { requestStartedAt, responseReceivedAt }, enumerable: false,
  });

  state.beginExamBlock(QS, { mode: 'exam', blockId: 'block-midpoint', session }, responseReceivedAt);

  assert.equal(state.get().examClockAnchor.source, 'midpoint');
  assert.equal(state.get().examClockAnchor.serverOffsetMs, 5000);
  assert.equal(state.get().blockSecondsRemaining, 9,
    'the full two-second round trip must not be awarded after receipt');
  assert.equal(state.get().daySecondsRemaining, 99);
  assert.equal(session.timing.phaseSecondsRemaining, 9);
  assert.equal(session.block.secondsRemaining, 9);

  state.refreshExamClock(responseReceivedAt + 8_001);
  assert.equal(state.get().blockSecondsRemaining, 1, 'fractional final seconds round up like the server');
  assert.equal(state.get().daySecondsRemaining, 91);
  state.refreshExamClock(responseReceivedAt - 10_000);
  assert.equal(state.get().blockSecondsRemaining, 1, 'moving the client clock backward cannot mint time');
  assert.equal(state.get().daySecondsRemaining, 91);
  state.refreshExamClock(responseReceivedAt + 9_001);
  assert.equal(state.get().blockSecondsRemaining, 0);
});

test('the derived server clock anchor survives serialization without transport metadata', () => {
  const serverNow = 2_000_000;
  const responseReceivedAt = 2_006_000;
  const session = {
    sessionId: 'session-persisted', mode: 'exam', phase: 'block', version: 1,
    block: { index: 1, total: 14, size: 20, secondsRemaining: 10, completed: 0 },
    timing: {
      serverNow: new Date(serverNow).toISOString(),
      phaseDeadlineAt: new Date(serverNow + 10_000).toISOString(),
      dayDeadlineAt: new Date(serverNow + 100_000).toISOString(),
      phaseSecondsRemaining: 10, daySecondsRemaining: 100,
    },
  };
  Object.defineProperty(session, '__s1RequestTiming', {
    value: { requestStartedAt: 2_004_000, responseReceivedAt }, enumerable: false,
  });
  state.beginExamBlock(QS, { mode: 'exam', blockId: 'block-persisted', session }, responseReceivedAt);

  const serialized = localStorage.getItem('step1:session');
  assert.equal(serialized.includes('__s1RequestTiming'), false);
  assert.match(serialized, /"examClockAnchor"/);

  delete require.cache[require.resolve('../../js/state.js')];
  const fresh = require('../../js/state.js');
  fresh.create(QS);
  assert.equal(fresh.load(), true);
  fresh.refreshExamClock(responseReceivedAt + 5_000);
  assert.equal(fresh.get().blockSecondsRemaining, 4);
  assert.equal(fresh.get().daySecondsRemaining, 94);
});

test('beginExamBlock refuses a payload without a server session snapshot', () => {
  assert.throws(
    () => state.beginExamBlock(QS, { mode: 'exam', blockId: 'bad' }),
    /requires an Exam Mode block payload/
  );
});

test('Study reasoning retains private legacy work locally and resends only edited fields for the exact revision', () => {
  const items = [{ id: 'q1' }], revision = 'a'.repeat(64);
  state.beginBlock(items, 900, 'block');
  state.setNote('q1', 'legacy local note');
  const legacy = { root: 'stem', start: 0, end: 4 };
  state.setAnnotations('q1', [legacy]);
  state.installReasoning({ reasoningRevisions: { q1: revision }, reasoningByItem: {} });
  assert.deepEqual(state.get().reasoningEdits, {});
  assert.equal(state.get().notes.q1, 'legacy local note');
  const fresh = { root: 'stem:0', start: 9, end: 13, quote: 'iron' };
  state.setAnnotations('q1', [legacy, fresh]);
  state.editReasoning('q1', 'highlights');
  let patch = state.get().reasoningEdits.q1;
  assert.deepEqual(patch, { revision, highlights: [fresh] });
  state.setNote('q1', 'New note'); state.editReasoning('q1', 'note');
  state.acknowledgeReasoning('block', 'q1', patch);
  assert.deepEqual(state.get().reasoningEdits.q1, { revision, note: 'New note' });
  state.installReasoning({ reasoningRevisions: { q1: revision }, reasoningByItem: { q1: { note: 'Earlier', highlights: [fresh] } } });
  assert.equal(state.get().notes.q1, 'New note');
  state.setNote('q1', ''); state.editReasoning('q1', 'note');
  assert.equal(state.get().reasoningEdits.q1.note, '');
  state.installReasoning({ reasoningRevisions: { q1: 'b'.repeat(64) }, reasoningByItem: {} });
  assert.deepEqual(state.get().reasoningEdits, {});
  assert.deepEqual(state.get().annotations, {});
  assert.deepEqual(state.get().notes, {});
});
