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
      html +=
        '<li class="' + rowClass(it, i === currentIndex) + '" data-index="' + i + '">' +
          '<span class="navans">' + (it && it.answered ? "" : icons.svg("circle-fill")) + '</span>' +
          '<span class="navmark">' + (it && it.marked ? icons.svg("flag-fill") : "") + '</span>' +
          '<span class="navseq">' + (i + 1) + '</span>' +
          '<span class="navnotes">' + (it && it.hasNote ? icons.svg("pencil-fill") : "") + '</span>' +
        '</li>';
    }
    html += '<li class="key">Key</li>';
    return html;
  }

  function render(container, items, currentIndex) {
    container.innerHTML = markup(items, currentIndex);
  }

  var api = { markup: markup, render: render };
  root.S1 = root.S1 || {};
  root.S1.rail = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
