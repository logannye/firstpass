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
  state.create([{ id: 'q1', stem: 's', options: [] }, { id: 'q2', stem: 's', options: [] }]);
  modals = require('../../js/modals.js');
});

test('an unanswered block ends as incomplete', () => {
  assert.equal(modals.endBlockKind(), 'incomplete');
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

// mount()/show()/hide()/endBlock() all touch a real DOM (document.body,
// getElementById) that this project has no jsdom stand-in for anywhere
// else (see app.test.mjs's/notes.test.mjs's own notes on that). They are
// exercised instead by test/pixel.test.mjs (which runs in a real browser)
// and by hand — see task-15-report.md's Live verification section.

test('S1.modals is exposed on the shared namespace once required', () => {
  assert.equal(globalThis.S1.modals, modals);
});
