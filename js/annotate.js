(function (root) {
  "use strict";

  // Wrap the live selection, provided it lies inside `scope`.
  function highlightSelection(scope) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
    var range = sel.getRangeAt(0);
    if (!scope.contains(range.commonAncestorContainer)) return false;
    var span = document.createElement("span");
    span.className = "itdhilite";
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

  // Idempotent: a second enable(container) call on the same container must
  // not double-bind the mouseup listener (which would fire highlightSelection/
  // unhighlight twice per click/drag).
  function enable(container) {
    if (container.__s1AnnotateEnabled) return;
    container.__s1AnnotateEnabled = true;
    container.addEventListener("mouseup", function (e) {
      if (unhighlight(e.target)) return;
      highlightSelection(container);
    });
  }

  function clear(container) {
    container.querySelectorAll(".itdhilite").forEach(function (span) {
      var parent = span.parentNode;
      while (span.firstChild) parent.insertBefore(span.firstChild, span);
      parent.removeChild(span);
    });
    container.normalize();
  }

  var api = { enable: enable, clear: clear, highlightSelection: highlightSelection };
  root.S1 = root.S1 || {};
  root.S1.annotate = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
