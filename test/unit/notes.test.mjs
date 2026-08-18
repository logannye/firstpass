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
  const dialogEl = {
    hidden: true,
    querySelector(sel) {
      if (sel === '.closeButton') return closeBtn;
      if (sel === '.saveandclose') return saveBtn;
      if (sel === '.deletenote') return deleteBtn;
      if (sel === '#noteBox') return noteBox;
      return null;
    },
  };
  const noteButtonEl = { classList: makeClassList() };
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
