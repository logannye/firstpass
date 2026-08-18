(function (root) {
  "use strict";

  function wrapText(text, start, end) {
    start = Math.max(0, Math.min(text.length, start));
    end = Math.max(0, Math.min(text.length, end));
    if (end <= start) return text;
    return text.slice(0, start) +
           '<span class="itdhilite">' + text.slice(start, end) + '</span>' +
           text.slice(end);
  }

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

  function enable(container) {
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

  var api = { wrapText: wrapText, enable: enable, clear: clear, highlightSelection: highlightSelection };
  root.S1 = root.S1 || {};
  root.S1.annotate = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
