(function (root) {
  "use strict";

  function ownerDocument(scope) {
    return scope && scope.ownerDocument || (typeof document !== "undefined" ? document : null);
  }

  function selectionFor(scope) {
    var doc = ownerDocument(scope);
    var view = doc && doc.defaultView;
    if (view && typeof view.getSelection === "function") return view.getSelection();
    return typeof window !== "undefined" && window.getSelection ? window.getSelection() : null;
  }

  function annotationRoot(scope, node) {
    var current = node && node.nodeType === 3 ? node.parentNode : node;
    while (current && current !== scope) {
      if (current.dataset && current.dataset.annotationRoot) return current;
      current = current.parentNode;
    }
    return scope;
  }

  function rootKey(scope, node) {
    var rootNode = annotationRoot(scope, node);
    return rootNode && rootNode.dataset && rootNode.dataset.annotationRoot || "scope";
  }

  function textOffset(rootNode, node, offset) {
    var doc = ownerDocument(rootNode);
    if (!doc || typeof doc.createRange !== "function") return null;
    try {
      var probe = doc.createRange();
      probe.selectNodeContents(rootNode);
      probe.setEnd(node, offset);
      return probe.toString().length;
    } catch (e) { return null; }
  }

  function recordForRange(scope, range) {
    var startRoot = annotationRoot(scope, range.startContainer || range.commonAncestorContainer);
    var endRoot = annotationRoot(scope, range.endContainer || range.commonAncestorContainer);
    if (startRoot !== endRoot) return null;
    var start = textOffset(startRoot, range.startContainer, range.startOffset);
    var end = textOffset(startRoot, range.endContainer, range.endOffset);
    if (start == null || end == null) return null;
    return { root: rootKey(scope, startRoot), start: start, end: end };
  }

  // Wrap the live selection, provided it lies inside `scope`.
  function highlightSelection(scope) {
    var sel = selectionFor(scope);
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
    var range = sel.getRangeAt(0);
    if (!scope.contains(range.commonAncestorContainer)) return false;
    var startRoot = annotationRoot(scope, range.startContainer || range.commonAncestorContainer);
    var endRoot = annotationRoot(scope, range.endContainer || range.commonAncestorContainer);
    // A single yellow span cannot safely cross from the stem into a radio
    // label (or from one answer to another). The driver treats those as
    // separate selectable regions as well.
    if (startRoot !== endRoot) return false;
    var record = recordForRange(scope, range);
    var doc = ownerDocument(scope);
    var span = doc.createElement("span");
    span.className = "itdhilite";
    if (record && span.dataset) {
      span.dataset.annotationRoot = record.root;
      span.dataset.annotationStart = String(record.start);
      span.dataset.annotationEnd = String(record.end);
    }
    try { range.surroundContents(span); }
    catch (e) { span.appendChild(range.extractContents()); range.insertNode(span); }
    sel.removeAllRanges();
    return true;
  }

  function unhighlight(node) {
    var span = node.closest ? node.closest(".itdhilite") : null;
    if (!span) return false;
    var parent = span.parentNode;
    while (span.firstChild) parent.insertBefore(span.firstChild, span);
    parent.removeChild(span);
    parent.normalize();
    return true;
  }

  function serialize(container) {
    if (!container || typeof container.querySelectorAll !== "function") return [];
    return Array.prototype.map.call(container.querySelectorAll(".itdhilite"), function (span) {
      var parentRoot = annotationRoot(container, span.parentNode || span);
      var start = Number(span.dataset && span.dataset.annotationStart);
      var end = Number(span.dataset && span.dataset.annotationEnd);
      if (!isFinite(start) || !isFinite(end)) {
        start = textOffset(parentRoot, span, 0);
        end = textOffset(parentRoot, span, span.childNodes ? span.childNodes.length : 0);
      }
      return { root: rootKey(container, parentRoot), start: start, end: end };
    }).filter(function (record) {
      return isFinite(record.start) && isFinite(record.end) && record.start < record.end;
    });
  }

  function textPosition(rootNode, offset) {
    offset = Math.max(0, Number(offset) || 0);
    var found = null;
    var seen = 0;
    function walk(node) {
      if (found) return;
      if (node.nodeType === 3) {
        var length = String(node.nodeValue || node.textContent || "").length;
        if (seen + length >= offset) found = { node: node, offset: Math.min(length, offset - seen) };
        seen += length;
        return;
      }
      Array.prototype.forEach.call(node.childNodes || [], walk);
    }
    walk(rootNode);
    if (!found) {
      var last = rootNode;
      while (last && last.lastChild) last = last.lastChild;
      if (last && last.nodeType === 3) {
        var length = String(last.nodeValue || last.textContent || "").length;
        found = { node: last, offset: length };
      }
    }
    return found;
  }

  function restore(container, records) {
    if (!container || !Array.isArray(records) || !records.length) return 0;
    var doc = ownerDocument(container);
    if (!doc || typeof doc.createRange !== "function") return 0;
    var clean = records.slice(0, 200).map(function (record) {
      return {
        root: String(record && record.root || "scope"),
        start: Number(record && record.start),
        end: Number(record && record.end)
      };
    }).filter(function (record) {
      return isFinite(record.start) && isFinite(record.end) && record.start >= 0 && record.end > record.start;
    }).sort(function (a, b) { return b.start - a.start; });

    var restored = 0;
    clean.forEach(function (record) {
      var rootNode = record.root === "scope" ? container :
        Array.prototype.find.call(container.querySelectorAll("[data-annotation-root]"), function (candidate) {
          return candidate.dataset.annotationRoot === record.root;
        });
      if (!rootNode) return;
      var start = textPosition(rootNode, record.start);
      var end = textPosition(rootNode, record.end);
      if (!start || !end) return;
      try {
        var range = doc.createRange();
        range.setStart(start.node, start.offset);
        range.setEnd(end.node, end.offset);
        if (range.collapsed) return;
        var span = doc.createElement("span");
        span.className = "itdhilite";
        span.dataset.annotationRoot = record.root;
        span.dataset.annotationStart = String(record.start);
        span.dataset.annotationEnd = String(record.end);
        try { range.surroundContents(span); }
        catch (e) { span.appendChild(range.extractContents()); range.insertNode(span); }
        restored++;
      } catch (e) { /* stale offsets are ignored rather than breaking the item */ }
    });
    return restored;
  }

  function emitChange(container) {
    if (!container || typeof container.dispatchEvent !== "function") return;
    var doc = ownerDocument(container);
    var ViewEvent = doc && doc.defaultView && doc.defaultView.CustomEvent ||
      (typeof CustomEvent !== "undefined" ? CustomEvent : null);
    if (!ViewEvent) return;
    container.dispatchEvent(new ViewEvent("s1:annotations", {
      detail: { id: container.dataset && container.dataset.questionId, highlights: serialize(container) },
      bubbles: true
    }));
  }

  // Idempotent: a second enable(container) call on the same container must
  // not double-bind the mouseup listener (which would fire highlightSelection/
  // unhighlight twice per click/drag).
  function enable(container) {
    if (container.__s1AnnotateEnabled) return;
    container.__s1AnnotateEnabled = true;
    container.addEventListener("mouseup", function (e) {
      if (unhighlight(e.target)) { emitChange(container); return; }
      if (highlightSelection(container)) emitChange(container);
    });
  }

  function clear(container, silent) {
    container.querySelectorAll(".itdhilite").forEach(function (span) {
      var parent = span.parentNode;
      while (span.firstChild) parent.insertBefore(span.firstChild, span);
      parent.removeChild(span);
    });
    container.normalize();
    if (!silent) emitChange(container);
  }

  var api = {
    enable: enable, clear: clear, highlightSelection: highlightSelection,
    unhighlight: unhighlight, serialize: serialize, restore: restore
  };
  root.S1 = root.S1 || {};
  root.S1.annotate = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
