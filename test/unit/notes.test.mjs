import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// There's no jsdom in this project (see footer.test.mjs, annotate.test.mjs,
// app.test.mjs). notes.js sets el.innerHTML once in mount() and then only
// ever queries the 4 selectors it just wrote (.closeButton, .saveandclose,
// .deletenote, #noteBox) — so rather than a real HTML parser, the fake
// element's querySelector is hardcoded to hand back stub nodes for exactly
// those 4 selectors. That's enough surface to exercise the real click
// handlers, not a re-implementation of them.

function makeClassList() {
  const classes = new Set();
  return {
    add(name) { classes.add(name); },
    remove(name) { classes.delete(name); },
    contains(name) { return classes.has(name); },
  };
}

function makeButtonStub() {
  const listeners = {};
  return {
    addEventListener(type, fn) { listeners[type] = fn; },
    click() { if (listeners.click) listeners.click(); },
  };
}

function makeDialogEnv() {
  const closeBtn = makeButtonStub();
  const saveBtn = makeButtonStub();
  const deleteBtn = makeButtonStub();
  const noteBox = { value: '', focused: false, focus() { noteBox.focused = true; } };
  let appendCalls = 0;
  const attributes = {};
  const dialogEl = {
    hidden: true,
    innerHTML: '',
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] ?? null; },
    querySelector(sel) {
      if (sel === '.closeButton') return closeBtn;
      if (sel === '.saveandclose') return saveBtn;
      if (sel === '.deletenote') return deleteBtn;
      if (sel === '#noteBox') return noteBox;
      return null;
    },
  };
  const noteButtonEl = {
    classList: makeClassList(), focused: false,
    focus() { noteButtonEl.focused = true; },
  };
  global.document = {
    createElement() { return dialogEl; }, // notes.js creates exactly one div
    body: { appendChild() { appendCalls++; } },
    getElementById(id) { return id === 'Note' ? noteButtonEl : null; },
  };
  return {
    closeBtn, saveBtn, deleteBtn, noteBox, dialogEl, noteButtonEl,
    getAppendCalls: () => appendCalls,
  };
}

// A minimal, real-shaped state fake: a mutable notes map plus a movable
// "current item", exactly the two things notes.js reads/writes.
function makeFakeState(initialNotes, initialCurrentId) {
  const notes = Object.assign({}, initialNotes);
  const setNoteCalls = [];
  let currentId = initialCurrentId;
  return {
    get() { return { notes: notes }; },
    current() { return { id: currentId }; },
    setNote(id, text) {
      setNoteCalls.push([id, text]);
      if (text && text.length) notes[id] = text; else delete notes[id];
    },
    setCurrent(id) { currentId = id; },
    _notes: notes,
    _setNoteCalls: setNoteCalls,
  };
}

let syncRailCalls, refreshCalls;

beforeEach(() => {
  global.window = undefined;
  delete require.cache[require.resolve('../../js/notes.js')];
  syncRailCalls = 0; refreshCalls = 0;
});

function installGlobals(state) {
  global.S1 = {
    icons: { svg: () => '<svg></svg>' },
    state: state,
    app: { syncRail() { syncRailCalls++; }, refresh() { refreshCalls++; } },
  };
}

test('mount() builds the dialog once, hidden, and appends it exactly once even if called twice', () => {
  const env = makeDialogEnv();
  installGlobals(makeFakeState({}, 'q1'));
  const notes = require('../../js/notes.js');

  notes.mount();
  notes.mount();

  assert.equal(env.getAppendCalls(), 1, 'a second mount() must not re-append the dialog');
  assert.equal(env.dialogEl.hidden, true, 'the dialog starts hidden');
  assert.equal(env.dialogEl.getAttribute('role'), 'dialog');
  assert.equal(env.dialogEl.getAttribute('aria-labelledby'), 'notesTitle');
  assert.match(env.dialogEl.innerHTML, /<h2 id="notesTitle">Notepad<\/h2>/);
  assert.doesNotMatch(env.dialogEl.innerHTML, /class="modal-dialog"[^>]*role="dialog"/,
    'the dialog role belongs on the outer element that also contains the close button');
});

test('opening the dialog loads the current item\'s note into the textarea', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({ q1: 'existing note text' }, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();

  notes.open();

  assert.equal(env.noteBox.value, 'existing note text');
  assert.equal(env.dialogEl.hidden, false);
  assert.equal(env.noteButtonEl.classList.contains('open'), true, 'the Notes button reflects open state');
  assert.equal(env.noteBox.focused, true);
});

test('opening the dialog on an item with no note leaves the textarea empty', () => {
  const env = makeDialogEnv();
  installGlobals(makeFakeState({}, 'q1'));
  const notes = require('../../js/notes.js');
  notes.mount();

  notes.open();

  assert.equal(env.noteBox.value, '');
});

test('a note on one item never leaks into another item\'s textarea', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({ q1: 'note for item 1' }, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();

  notes.open();
  assert.equal(env.noteBox.value, 'note for item 1');
  notes.close();

  state.setCurrent('q2'); // navigate to a different item with no note
  notes.open();
  assert.equal(env.noteBox.value, '', 'item 2 has no note of its own and must not show item 1\'s text');
});

// Fix-round-1 regression: the exact reported repro. Notes is `position:
// fixed` with no backdrop, so nothing stops the rail/Previous/Next from
// navigating while it's still open — the dialog stays open, still showing
// item 1's typed text, with S1.state.current() now pointing at item 2.
// Before this fix, saveandclose/deletenote re-read state.current().id at
// CLICK time, so the edit silently landed on item 2 and item 1's edit was
// lost. state.setCurrent('q2') here simulates exactly that: a real
// navigation without going through js/notes.js's flush() at all (that's
// the second half of the fix, covered separately in app.test.mjs) — this
// test proves the binding itself (part 1) holds even if flush never ran.
test('Save and Close writes to the item Notes was OPENED for, not whatever is current at click time (navigate-while-open)', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({}, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open(); // opens for q1
  env.noteBox.value = 'typed on item 1';

  state.setCurrent('q2'); // user navigates away; dialog stays open (no flush)
  env.saveBtn.click();

  assert.equal(state._notes.q1, 'typed on item 1',
    'the edit must land on item 1 -- the item Notes was opened for -- not item 2');
  assert.equal(Object.prototype.hasOwnProperty.call(state._notes, 'q2'), false,
    'item 2 must not receive an edit that was typed for item 1');
});

test('Delete Note deletes the item Notes was OPENED for, not whatever is current at click time (navigate-while-open)', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({ q1: 'item 1 has a note' }, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open(); // opens for q1

  state.setCurrent('q2'); // user navigates away; dialog stays open (no flush)
  env.deleteBtn.click();

  assert.equal(Object.prototype.hasOwnProperty.call(state._notes, 'q1'), false,
    'item 1\'s note -- the one Notes was opened for -- must be the one deleted');
  assert.equal(state._setNoteCalls[0][0], 'q1', 'setNote must be called with q1, never q2');
});

test('flush() saves pending text to the item Notes was opened for and closes the dialog, even after the user has navigated away without closing it', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({}, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open(); // opens for q1
  env.noteBox.value = 'typed on item 1, never explicitly saved';

  state.setCurrent('q2'); // this is what js/app.js's go() does BEFORE calling flush()

  notes.flush();

  assert.equal(state._notes.q1, 'typed on item 1, never explicitly saved',
    'flush must persist against item 1, the item Notes was opened for');
  assert.equal(Object.prototype.hasOwnProperty.call(state._notes, 'q2'), false);
  assert.equal(env.dialogEl.hidden, true, 'flush must close the dialog so it can never be left open across a navigation');
  assert.equal(syncRailCalls, 1);
});

test('flush() is a no-op when the dialog is not open', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({}, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount(); // never opened -- el.hidden stays true

  notes.flush();

  assert.equal(state._setNoteCalls.length, 0, 'flush must not touch state when Notes was never opened');
  assert.equal(syncRailCalls, 0);
});

test('Save and Close persists the typed text against the CURRENT item, closes, and syncs the rail (not a full refresh)', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({}, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open();
  env.noteBox.value = 'a new note';

  env.saveBtn.click();

  assert.deepEqual(state._setNoteCalls, [['q1', 'a new note']]);
  assert.equal(state._notes.q1, 'a new note');
  assert.equal(env.dialogEl.hidden, true, 'Save and Close must close the dialog');
  assert.equal(env.noteButtonEl.classList.contains('open'), false);
  assert.equal(syncRailCalls, 1, 'the rail must re-render so the pencil icon updates');
  assert.equal(refreshCalls, 0,
    'a full refresh() would rebuild the item DOM and discard any stem highlights — must not be called');
});

test('Delete Note clears both the textarea and the stored note, and removes the pencil via syncRail', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({ q1: 'a note to delete' }, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open();
  assert.equal(env.noteBox.value, 'a note to delete');

  env.deleteBtn.click();

  assert.equal(env.noteBox.value, '', 'the textarea must be cleared');
  assert.equal(Object.prototype.hasOwnProperty.call(state._notes, 'q1'), false,
    'the stored note must be gone so railItems() reports hasNote:false');
  assert.equal(env.dialogEl.hidden, true);
  assert.equal(syncRailCalls, 1);
  assert.equal(refreshCalls, 0);
});

test('the close (X) button discards unsaved text without touching stored state', () => {
  const env = makeDialogEnv();
  const state = makeFakeState({ q1: 'original' }, 'q1');
  installGlobals(state);
  const notes = require('../../js/notes.js');
  notes.mount();
  notes.open();
  env.noteBox.value = 'typed but never saved';

  env.closeBtn.click();

  assert.equal(env.dialogEl.hidden, true);
  assert.equal(state._notes.q1, 'original', 'closing via X must not call setNote');
  assert.equal(state._setNoteCalls.length, 0);
  assert.equal(syncRailCalls, 0, 'closing without saving does not need to touch the rail');
  assert.equal(env.noteButtonEl.focused, true, 'closing Notes restores focus to its toolbar trigger');
});

test('toggle() opens when hidden and closes when open', () => {
  const env = makeDialogEnv();
  installGlobals(makeFakeState({ q1: 'x' }, 'q1'));
  const notes = require('../../js/notes.js');
  notes.mount();

  notes.toggle();
  assert.equal(env.dialogEl.hidden, false);

  notes.toggle();
  assert.equal(env.dialogEl.hidden, true);
});
