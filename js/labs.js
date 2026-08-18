(function (root) {
  "use strict";
  var el = null, activeTab = "Serum", si = false, query = "";

  // Same escaping js/item.js's own `esc()` does, at every point below that
  // interpolates user-editable data/labvalues.js content into markup --
  // including into a `data-tab="` attribute, where an unescaped `"` in a
  // tab name would break out of the attribute entirely. Kept as a local
  // copy rather than reaching for root.S1.item.esc: labs.js has no other
  // dependency on item.js, and test/unit/labs.test.mjs requires this
  // module directly without loading item.js first.
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // The driver does NOT filter on search — verified live: typing "sodium" left the
  // visible row count unchanged at 72. Matches are marked with class `searched`
  // (a 4px yellow underline) and every row stays put. `matches` returns the set of
  // row indices to mark, never a filtered list.
  function matches(rows, q) {
    q = (q || "").trim().toLowerCase();
    if (!q) return [];
    var hits = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var hay = (r.section || (r.name + " " + (r.conv || "") + " " + (r.si || ""))).toLowerCase();
      if (hay.indexOf(q) !== -1) hits.push(i);
    }
    return hits;
  }

  function tabsMarkup(data) {
    return Object.keys(data).map(function (name) {
      return '<button class="labTab' + (name === activeTab ? " active" : "") +
             '" type="button" data-tab="' + esc(name) + '">' + esc(name) + '</button>';
    }).join("");
  }

  // Three columns. The third holds SI units and is display:none until the
  // #intervals checkbox adds `isVisible` — SI appears ALONGSIDE conventional
  // units, it does not replace them. Verified live: 117 third-column cells,
  // all hidden with the checkbox clear.
  // The optional third argument lets callers (tests) force the SI-visible
  // state without going through mount()'s checkbox; paint() below omits it
  // and falls back to the module-level `si` set by the real checkbox.
  function tableMarkup(rows, hits, siOn) {
    var on = arguments.length > 2 ? !!siOn : si;
    var vis = on ? " isVisible" : "";
    return '<table id="labTable"><thead><tr>' +
             '<th class="table-cell-header">' + activeTab + '</th>' +
             '<th class="table-cell-header2">Reference Range</th>' +
             '<th class="table-cell-header3' + vis + '">SI Reference Intervals</th>' +
           '</tr></thead><tbody>' +
      rows.map(function (r, i) {
        var mark = hits.indexOf(i) !== -1 ? " searched" : "";
        if (r.section) {
          return '<tr class="labSection"><td colspan="3" class="table-cell-header' + mark + '">' +
                 esc(r.section) + '</td></tr>';
        }
        var ind = r.indent ? "-indent1" : "";
        // r.conv/r.si are deliberately NOT escaped, unlike r.name/r.section
        // above: they carry a literal " // " -> "<br>" substitution (the
        // two-line reference-range formatting js/item.js has no equivalent
        // of), and escaping them would turn that <br> into inert text. This
        // is a real, intentional asymmetry with item.js's escape-everything
        // rule, not an oversight -- see data/labvalues.js's own header
        // comment for why the driver's markup is reproduced this way.
        return '<tr>' +
          '<td class="table-cell-1' + ind + mark + '">' + esc(r.name) + '</td>' +
          '<td class="table-cell-2' + ind + '">' + String(r.conv || "").replace(/ \/\/ /g, "<br>") + '</td>' +
          '<td class="table-cell-3' + vis + '">' + String(r.si || "").replace(/ \/\/ /g, "<br>") + '</td>' +
        '</tr>';
      }).join("") + '</tbody></table>';
  }

  function paint() {
    var data = root.STEP1_LABS || {};
    var rows = data[activeTab] || [];
    el.querySelector("#labTabs").innerHTML = tabsMarkup(data);
    el.querySelector("#labBody").innerHTML = tableMarkup(rows, matches(rows, query));
  }

  function mount() {
    var icons = root.S1.icons;
    el = document.createElement("aside");
    el.id = "labsPane";
    el.hidden = true;
    el.innerHTML =
      '<div class="labsHead">' +
        '<button class="closeButton" id="labsClose" type="button" title="Close">' + icons.svg("x") + '</button>' +
        '<input type="search" id="labSearch" placeholder="Search" aria-label="Search lab values">' +
        '<label id="labSI"><input type="checkbox" id="labSIBox"> SI Reference Intervals</label>' +
        '<div id="labTabs"></div>' +
      '</div>' +
      '<div id="labBody"></div>';
    document.getElementById("MainContainerID").appendChild(el);

    el.querySelector("#labsClose").addEventListener("click", close);
    el.querySelector("#labSearch").addEventListener("input", function (e) {
      query = e.target.value; paint();
    });
    el.querySelector("#labSIBox").addEventListener("change", function (e) {
      si = e.target.checked; paint();
    });
    el.querySelector("#labTabs").addEventListener("click", function (e) {
      var b = e.target.closest(".labTab");
      if (!b) return;
      activeTab = b.dataset.tab; paint();
    });
    paint();
  }

  function open() {
    el.hidden = false;
    document.getElementById("MainContainerID").classList.add("labsOpen");
    document.getElementById("LabValues").classList.add("open");
  }
  function close() {
    el.hidden = true;
    document.getElementById("MainContainerID").classList.remove("labsOpen");
    document.getElementById("LabValues").classList.remove("open");
  }
  function toggle() { el.hidden ? open() : close(); }

  var api = { mount: mount, open: open, close: close, toggle: toggle,
              matches: matches, tableMarkup: tableMarkup, tabsMarkup: tabsMarkup };
  root.S1 = root.S1 || {};
  root.S1.labs = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
