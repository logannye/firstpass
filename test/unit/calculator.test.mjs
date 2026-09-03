import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const calc = require('../../js/calculator.js');

function freshCalculator() {
  delete require.cache[require.resolve('../../js/calculator.js')];
  return require('../../js/calculator.js');
}

function run(keys) {
  const e = calc.engine();
  for (const k of keys) e.press(k);
  return e.display();
}

test('digits accumulate', () => assert.equal(run(['1','2','3']), '123'));
test('addition', () => assert.equal(run(['2','+','3','=']), '5'));
test('subtraction', () => assert.equal(run(['9','-','4','=']), '5'));
test('multiplication', () => assert.equal(run(['6','x','7','=']), '42'));
test('division', () => assert.equal(run(['8','/','2','=']), '4'));
test('decimal point', () => assert.equal(run(['1','.','5','+','1','=']), '2.5'));
test('a second point is ignored', () => assert.equal(run(['1','.','5','.','2']), '1.52'));
test('sign flip', () => assert.equal(run(['5','±']), '-5'));
test('square root', () => assert.equal(run(['9','√']), '3'));
test('reciprocal', () => assert.equal(run(['4','1/x']), '0.25'));
test('C clears everything', () => assert.equal(run(['1','2','+','5','C']), '0'));
test('divide by zero shows an error rather than Infinity', () => {
  assert.equal(run(['5','/','0','=']), 'Error');
});
test('memory add, recall and clear', () => {
  const e = calc.engine();
  ['7','M+'].forEach(k => e.press(k));
  assert.equal(e.memoryActive(), true, 'M indicator turns on when memory holds a value');
  e.press('C');
  e.press('MR');
  assert.equal(e.display(), '7');
  e.press('MC'); e.press('C'); e.press('MR');
  assert.equal(e.display(), '0');
  assert.equal(e.memoryActive(), false, 'M indicator turns off after memory clear');
});
test('division key uses the driver glyph while sending the arithmetic slash internally', () => {
  const division = calc.KEYS.flat().find((key) => key[0] === '÷');
  assert.deepEqual(division, ['÷', 'operator', '/']);
});
test('chained operators evaluate left to right', () => {
  assert.equal(run(['2','+','3','x','4','=']), '20');
});

// I8: the build's one Critical bug, made permanent as a regression test.
// The reported repro: dragging the calculator by its handle stretched the
// dialog instead of moving it, because makeDraggable() set `top`/`left`
// on mousemove but never cleared `bottom` -- with top explicit and the
// dialog's own CSS `bottom: 70px` still in force, CSS 2.1 section 10.6.4
// case 5 computes height to satisfy both offsets rather than relocating
// the box. The fix (js/calculator.js's makeDraggable) clears both `right`
// AND `bottom` to "auto" on every mousemove. This is the hand-check that
// caught it (task-13 fix round), reproduced here with the project's usual
// hand-stubbed DOM (no jsdom anywhere in this project -- see notes.test.
// mjs/app.test.mjs's own notes on that) so it can never silently regress.
function makeCalcEnv() {
  const style = {};
  const handle = { addEventListener(type, fn) { if (type === 'mousedown') handle._mousedown = fn; } };
  const closeBtn = {
    addEventListener(type, fn) { if (type === 'click') closeBtn._click = fn; },
    click() { if (closeBtn._click) closeBtn._click(); },
  };
  const keysEl = { addEventListener() {} };
  const firstKey = { focused: false, focus() { firstKey.focused = true; } };
  const attributes = {};
  const box = {
    hidden: true, innerHTML: '', style,
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] ?? null; },
    addEventListener() {},
    getBoundingClientRect() { return { left: 100, top: 100, width: 320, height: 400 }; },
    querySelector(sel) {
      if (sel === '.closeButton') return closeBtn;
      if (sel === '#calcKeys') return keysEl;
      if (sel === '.handle') return handle;
      if (sel === '.calcKey') return firstKey;
      return null;
    },
  };
  const docListeners = {};
  const trigger = {
    classList: { add() {}, remove() {} }, focused: false,
    focus() { trigger.focused = true; },
  };
  global.document = {
    createElement() { return box; },
    body: { appendChild() {} },
    getElementById() { return trigger; },
    addEventListener(type, fn) { docListeners[type] = fn; },
  };
  global.S1 = { icons: { svg: () => '<svg></svg>' } };
  return { box, handle, closeBtn, firstKey, trigger, style, docListeners };
}

test('dragging the calculator relocates it (left/top move) without ever touching width/height, and clears both right and bottom so it cannot stretch', () => {
  const env = makeCalcEnv();
  const mountedCalc = freshCalculator();
  mountedCalc.mount();

  // mousedown on the handle at (150,120) -- 50px right, 20px down from the
  // box's own top-left (100,100) per getBoundingClientRect() above.
  env.handle._mousedown({ clientX: 150, clientY: 120, preventDefault() {} });
  // mousemove to (260,300): the box should now track the pointer minus
  // that same 50/20 offset, i.e. move to left:210px, top:280px.
  env.docListeners.mousemove({ clientX: 260, clientY: 300 });

  assert.equal(env.style.width, undefined, 'a drag must never set width directly -- size comes only from CSS');
  assert.equal(env.style.height, undefined, 'a drag must never set height directly -- size comes only from CSS');
  assert.equal(env.style.left, '210px');
  assert.equal(env.style.top, '280px');
  // The exact fix: right was already being cleared before this bug was
  // found; bottom was not. Both must be "auto" or the dialog's own CSS
  // (right:24px/bottom:70px) keeps one offset pinned and the box stretches
  // instead of relocating.
  assert.equal(env.style.right, 'auto', 'right must be cleared');
  assert.equal(env.style.bottom, 'auto', 'bottom must be cleared -- this was the actual Critical bug');
});

test('the outer Calculator dialog owns its close button and closing restores its trigger focus', () => {
  const env = makeCalcEnv();
  const mountedCalc = freshCalculator();
  mountedCalc.mount();

  assert.equal(env.box.getAttribute('role'), 'dialog');
  assert.equal(env.box.getAttribute('aria-labelledby'), 'calculatorTitle');
  assert.match(env.box.innerHTML, /<h2 id="calculatorTitle">Calculator<\/h2>/);
  assert.doesNotMatch(env.box.innerHTML, /class="modal-dialog"[^>]*role="dialog"/,
    'the role must wrap the handle and its close button instead of sitting below them');

  mountedCalc.open();
  assert.equal(env.firstKey.focused, true);
  env.closeBtn.click();
  assert.equal(env.box.hidden, true);
  assert.equal(env.trigger.focused, true, 'closing Calculator restores focus to its toolbar trigger');
});
