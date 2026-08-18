import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// wrapText was removed (dead code — no caller anywhere in js/ or index.html;
// it never ran in the browser, so its passing tests proved nothing about
// the shipped feature). What actually runs on a real drag/click is
// highlightSelection, unhighlight and enable, exercised below.
//
// There's no jsdom in this project (see footer.test.mjs, app.test.mjs).
// Following the same precedent, hand-stub the minimal window/document/
// Selection/Range surface these functions actually touch, rather than
// skipping coverage of the code that runs on a real drag/click.

beforeEach(() => {
  global.window = undefined;
  global.document = undefined;
  delete require.cache[require.resolve('../../js/annotate.js')];
});

// A real (if minimal) parent-chain graph, so scope.contains(node) is an
// actual containment walk rather than a canned boolean — a bug that passed
// the wrong node to contains() would be caught here, since containment is
// judged by whether `node`'s ancestry actually reaches `scope`.
function makeContainmentScope(commonAncestorInScope) {
  var scope = { name: 'scope' };
  var outsideRoot = { name: 'outside-root' };
  var commonAncestorContainer = {
    name: 'text-node',
    parentNode: commonAncestorInScope ? scope : outsideRoot,
  };
  scope.contains = function (node) {
    for (var n = node; n; n = n.parentNode) if (n === scope) return true;
    return false;
  };
  return { scope: scope, commonAncestorContainer: commonAncestorContainer };
}

// A fake Selection + Range pair. `surroundThrows` simulates the real
// DOM's behavior when the range partially overlaps an existing node (e.g.
// spanning into an already-highlighted span, or into an option label) —
// that's exactly the case the brief calls out as load-bearing, not
// defensive padding, so it gets its own test below.
function stubSelectionEnv(opts) {
  opts = opts || {};
  const span = { className: '', _children: [], appendChild(c) { span._children.push(c); return c; } };
  global.document = {
    createElement(tag) { return tag === 'span' ? span : { className: '' }; },
  };
  const { scope, commonAncestorContainer } = makeContainmentScope(opts.containsResult !== false);
  const range = {
    commonAncestorContainer: commonAncestorContainer,
    surroundContents(s) {
      if (opts.surroundThrows) throw new Error('partially overlaps a node');
      range._surrounded = s;
    },
    extractContents() { range._extracted = true; return { id: 'fragment' }; },
    insertNode(s) { range._inserted = s; },
  };
  let removeAllRangesCalls = 0;
  const sel = {
    isCollapsed: !!opts.collapsed,
    rangeCount: opts.rangeCount === undefined ? 1 : opts.rangeCount,
    getRangeAt() { return range; },
    removeAllRanges() { removeAllRangesCalls++; },
  };
  global.window = { getSelection: () => (opts.noSelection ? null : sel) };
  return { span, range, scope, getRemoveAllRangesCalls: () => removeAllRangesCalls };
}

test('highlightSelection wraps the live selection in an itdhilite span and clears it', () => {
  const { span, range, scope, getRemoveAllRangesCalls } = stubSelectionEnv({ containsResult: true });
  const annotate = require('../../js/annotate.js');

  const result = annotate.highlightSelection(scope);

  assert.equal(result, true);
  assert.equal(span.className, 'itdhilite');
  assert.equal(range._surrounded, span, 'surroundContents must receive the itdhilite span');
  assert.equal(getRemoveAllRangesCalls(), 1, 'the native selection must be cleared after wrapping');
});

test('highlightSelection falls back to extractContents/insertNode when surroundContents throws', () => {
  // This is the partial-overlap case: dragging across the boundary of an
  // existing highlight or an option label. The brief is explicit that this
  // fallback is load-bearing, so it must actually run and actually work.
  const { span, range, scope } = stubSelectionEnv({ containsResult: true, surroundThrows: true });
  const annotate = require('../../js/annotate.js');

  const result = annotate.highlightSelection(scope);

  assert.equal(result, true);
  assert.equal(range._extracted, true, 'must fall back to extractContents on the partial-overlap error');
  assert.equal(span._children.length, 1, 'the extracted fragment must be appended inside the new span');
  assert.equal(range._inserted, span, 'the extracted fragment\'s span must be reinserted via insertNode');
});

test('highlightSelection is a no-op on a collapsed selection (a plain click, not a drag)', () => {
  const { scope } = stubSelectionEnv({ collapsed: true, containsResult: true });
  const annotate = require('../../js/annotate.js');
  assert.equal(annotate.highlightSelection(scope), false);
});

test('highlightSelection is a no-op when there is no range at all', () => {
  const { scope } = stubSelectionEnv({ rangeCount: 0, containsResult: true });
  const annotate = require('../../js/annotate.js');
  assert.equal(annotate.highlightSelection(scope), false);
});

test('highlightSelection is a no-op when the range lies outside the given scope', () => {
  const { scope, range } = stubSelectionEnv({ containsResult: false });
  const annotate = require('../../js/annotate.js');
  assert.equal(annotate.highlightSelection(scope), false);
  assert.equal(range._surrounded, undefined, 'must never touch the range once out of scope');
});

// unhighlight: the click-to-remove half of the feature. It is NOT part of
// the exported api (`{ enable, clear, highlightSelection }`, now that
// wrapText has been removed), so it can only be exercised indirectly, through
// the mouseup handler enable() installs. A small generic node stub behaves
// like real DOM nodes for exactly the operations unhighlight uses (closest/
// parentNode/firstChild/insertBefore/removeChild/normalize), including the
// real DOM's auto-detach-on-insert semantics — insertBefore on a node that
// already has a parent removes it from that parent first. That auto-detach
// is what makes `while (span.firstChild)` eventually terminate.
function makeNode(props) {
  const node = Object.assign({
    parentNode: null,
    _children: [],
    get firstChild() { return node._children[0] || null; },
    appendChild(child) { return node.insertBefore(child, null); },
    insertBefore(child, ref) {
      if (child.parentNode) child.parentNode._detach(child);
      const i = ref ? node._children.indexOf(ref) : -1;
      if (i === -1) node._children.push(child); else node._children.splice(i, 0, child);
      child.parentNode = node;
      return child;
    },
    removeChild(child) { node._detach(child); child.parentNode = null; return child; },
    _detach(child) { const i = node._children.indexOf(child); if (i !== -1) node._children.splice(i, 1); },
    normalize() { node._normalized = true; },
    closest(sel) {
      if (sel === '.itdhilite' && node.className === 'itdhilite') return node;
      return node.parentNode ? node.parentNode.closest(sel) : null;
    },
  }, props);
  return node;
}

test('enable wires mouseup to remove an existing highlight in place, splicing its text back and never falling through to highlightSelection', () => {
  let handler;
  const container = { addEventListener(type, fn) { if (type === 'mouseup') handler = fn; } };
  const annotate = require('../../js/annotate.js');
  annotate.enable(container);

  const parent = makeNode({ className: 'ITSStemText' });
  const span = makeNode({ className: 'itdhilite' });
  const text = makeNode({ className: '', nodeType: 3, textContent: 'quick' });
  parent.appendChild(span);
  span.appendChild(text);

  let highlightSelectionCalled = false;
  // window.getSelection must never be consulted: unhighlight has to
  // short-circuit before highlightSelection gets that far.
  global.window = { getSelection() { highlightSelectionCalled = true; throw new Error('should not be reached'); } };

  handler({ target: span }); // e.target when clicking the highlight itself

  assert.equal(highlightSelectionCalled, false,
    'clicking inside an existing highlight must remove it, not fall through to starting a new selection');
  assert.equal(parent._children.indexOf(span), -1, 'the itdhilite span itself must be gone');
  assert.equal(parent._children.indexOf(text), 0, 'its text content must survive, moved up to the parent');
  assert.equal(text.parentNode, parent, 'the text node must now belong directly to the parent');
  assert.equal(parent._normalized, true, 'adjacent text nodes must be normalized back together');
});

test('enable wires mouseup to attempt a new highlight when the click is not on an existing one', () => {
  let handler;
  const container = { addEventListener(type, fn) { if (type === 'mouseup') handler = fn; }, contains: () => true };
  const annotate = require('../../js/annotate.js');
  annotate.enable(container);

  const plainTarget = makeNode({ className: 'ITSStemText' }); // .closest('.itdhilite') finds nothing
  let getSelectionCalled = false;
  global.window = { getSelection() { getSelectionCalled = true; return null; } };

  handler({ target: plainTarget });

  assert.equal(getSelectionCalled, true,
    'a click/drag outside any existing highlight must attempt highlightSelection');
});

test('enable is idempotent: calling it twice on the same container does not double-bind the mouseup listener', () => {
  let bindCount = 0;
  const container = { addEventListener(type) { if (type === 'mouseup') bindCount++; } };
  const annotate = require('../../js/annotate.js');

  annotate.enable(container);
  annotate.enable(container);
  annotate.enable(container);

  assert.equal(bindCount, 1,
    'addEventListener("mouseup", ...) must fire exactly once no matter how many times enable() is called');
});
