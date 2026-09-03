(function (root) {
  "use strict";

  function rowClass(item, isCurrent) {
    var c = [item && item.answered ? "answered" : "unanswered"];
    if (isCurrent) c.push("selected");
    if (item && item.marked) c.push("marked");
    if (item && item.hasNote) c.push("hasNote");
    return c.join(" ");
  }

  function markup(items, currentIndex) {
    var icons = root.S1.icons;
    var html = "";
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var status = it && it.answered ? "answered" : "unanswered";
      var label = "Question " + (i + 1) + ", " + status;
      if (it && it.marked) label += ", marked";
      if (it && it.hasNote) label += ", has note";
      html +=
        '<li class="' + rowClass(it, i === currentIndex) + '" data-index="' + i + '"' +
            ' tabindex="0" role="button" aria-label="' + label + '"' +
            (i === currentIndex ? ' aria-current="true"' : '') + '>' +
          '<span class="navans">' + (it && it.answered ? "" : icons.svg("circle-fill")) + '</span>' +
          '<span class="navseq" title="' + (i + 1) + '">' + (i + 1) + '</span>' +
          '<span class="navmark">' + (it && it.marked ? icons.svg("flag-fill") : "") + '</span>' +
          '<span class="navnotes">' + (it && it.hasNote ? icons.svg("pencil-fill") : "") + '</span>' +
        '</li>';
    }
    html += '<li class="key">Key</li>';
    return html;
  }

  function onKeydown(e) {
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
    var li = e.target.closest && e.target.closest("li[data-index]");
    if (!li) return;
    e.preventDefault();
    var container = li.parentElement;
    var index = li.dataset && li.dataset.index;
    li.click();
    // The click navigates synchronously and app.js re-renders the entire
    // list. Restore focus to the replacement row so keyboard users do not
    // fall back to <body> after every move.
    if (container && index != null) {
      var rows = container.querySelectorAll("li[data-index]");
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].dataset.index === index) { rows[i].focus(); break; }
      }
    }
  }

  function render(container, items, currentIndex) {
    container.innerHTML = markup(items, currentIndex);
    // app.js already owns one delegated click listener on #leftnav. Convert
    // the driver's keyboard activation keys into that same click path so
    // pointer and keyboard navigation cannot drift apart. The marker keeps
    // refresh() / syncRail() re-renders from stacking duplicate listeners.
    if (!container._s1RailKeyboardBound) {
      container.addEventListener("keydown", onKeydown);
      container._s1RailKeyboardBound = true;
    }
  }

  var api = { markup: markup, render: render, onKeydown: onKeydown };
  root.S1 = root.S1 || {};
  root.S1.rail = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
