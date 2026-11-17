// The arrow keys of a block's review (app/dashboard/blocks/[id]/ReviewKeys.tsx):
// left is Previous and right is Next, and every other key press is somebody
// else's. The component is run as it is written, with React's effect, Next's
// router and the browser's window stood in for.
//
//   node --test test/unit/review-keys.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from '../load-typescript.mjs';

class HTMLElement {
  constructor(tagName, isContentEditable = false) { this.tagName = tagName; this.isContentEditable = isContentEditable; }
}

// The component, mounted with `props`. `press` sends a key and says where the
// page went (null: nowhere) and whether the key was taken from the browser.
function mounted(props) {
  const went = [];
  const listeners = new Map();
  let cleanup = null;
  const saved = { window: globalThis.window, HTMLElement: globalThis.HTMLElement };
  globalThis.HTMLElement = HTMLElement;
  globalThis.window = {
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  const { ReviewKeys } = loadTypeScript(new URL('../../app/dashboard/blocks/[id]/ReviewKeys.tsx', import.meta.url), {
    react: { useEffect: (effect) => { cleanup = effect(); } },
    'next/navigation': { useRouter: () => ({ push: (href) => went.push(href) }) },
  });
  const drawn = ReviewKeys(props);
  return {
    drawn,
    press(key, over = {}) {
      const event = {
        key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false,
        target: new HTMLElement('BODY'), prevented: false, preventDefault() { this.prevented = true; }, ...over,
      };
      const before = went.length;
      listeners.get('keydown')?.(event);
      return { to: went.length > before ? went.at(-1) : null, taken: event.prevented };
    },
    listening: () => listeners.has('keydown'),
    unmount() { cleanup?.(); Object.assign(globalThis, saved); },
  };
}

const PREVIOUS = '/dashboard/blocks/b?q=2#question';
const NEXT = '/dashboard/blocks/b?q=4#question';

test('the left arrow is Previous and the right arrow is Next, and the page draws nothing for them', () => {
  const keys = mounted({ previous: PREVIOUS, next: NEXT });
  try {
    assert.equal(keys.drawn, null);
    assert.deepEqual(keys.press('ArrowLeft'), { to: PREVIOUS, taken: true });
    assert.deepEqual(keys.press('ArrowRight'), { to: NEXT, taken: true });
  } finally { keys.unmount(); }
});

test('at the first question the left arrow does nothing, and at the last the right arrow does nothing', () => {
  const first = mounted({ previous: null, next: NEXT });
  try {
    assert.deepEqual(first.press('ArrowLeft'), { to: null, taken: false });
    assert.deepEqual(first.press('ArrowRight'), { to: NEXT, taken: true });
  } finally { first.unmount(); }
  const last = mounted({ previous: PREVIOUS, next: null });
  try {
    assert.deepEqual(last.press('ArrowRight'), { to: null, taken: false });
    assert.deepEqual(last.press('ArrowLeft'), { to: PREVIOUS, taken: true });
  } finally { last.unmount(); }
});

// Alt with an arrow is the browser's Back and Forward; Command with an arrow
// is Back and Forward on a Mac; Shift with an arrow selects text.
test('an arrow pressed with Shift, Control, Alt or Command is left to the browser', () => {
  const keys = mounted({ previous: PREVIOUS, next: NEXT });
  try {
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      for (const key of ['ArrowLeft', 'ArrowRight']) {
        assert.deepEqual(keys.press(key, { [modifier]: true }), { to: null, taken: false }, `${modifier} ${key}`);
      }
    }
  } finally { keys.unmount(); }
});

test('an arrow pressed in a field, or already taken by something else, moves nothing', () => {
  const keys = mounted({ previous: PREVIOUS, next: NEXT });
  try {
    for (const target of [
      new HTMLElement('INPUT'), new HTMLElement('TEXTAREA'), new HTMLElement('SELECT'), new HTMLElement('DIV', true),
    ]) {
      assert.deepEqual(keys.press('ArrowRight', { target }), { to: null, taken: false }, target.tagName);
    }
    assert.equal(keys.press('ArrowRight', { defaultPrevented: true }).to, null);
    // A link or a button with the keyboard is not a field.
    assert.equal(keys.press('ArrowRight', { target: new HTMLElement('A') }).to, NEXT);
    // A key event from the window itself has no element.
    assert.equal(keys.press('ArrowRight', { target: {} }).to, NEXT);
  } finally { keys.unmount(); }
});

test('no other key moves the page, and the page stops listening when it is left', () => {
  const keys = mounted({ previous: PREVIOUS, next: NEXT });
  for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Home', 'End', 'PageDown', 'a', 'n', 'p', 'Escape', 'Tab']) {
    assert.deepEqual(keys.press(key), { to: null, taken: false }, key);
  }
  assert.equal(keys.listening(), true);
  keys.unmount();
  assert.equal(keys.listening(), false);
});
