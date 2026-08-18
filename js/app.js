(function (root) {
  "use strict";

  var els = {};

  function refresh() {
    var st = S1.state.get(), q = S1.state.current();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    S1.header.setCounter(st.currentIndex, S1.state.count(), 1, 1);
    // README's "Load your own questions" section invites hand-editing
    // data/questions.js, and a plausible edit (or an accidental `[]`) is an
    // empty array. S1.state.current() then returns undefined, and q.id
    // below would throw -- crashing refresh() into a blank page instead of
    // telling the reader what happened.
    if (!q) {
      els.item.innerHTML = '<p class="emptyState">No questions loaded. Add at least one item to <code>data/questions.js</code>.</p>';
    } else {
      S1.item.render(els.item, q, {
        answer: st.answers[q.id],
        marked: !!st.marked[q.id],
        struck: st.strikeouts[q.id] || [],
        strikeoutVisible: st.strikeoutVisible
      });
    }
    S1.state.save();
  }

  // Re-render the rail and persist, WITHOUT rebuilding the item DOM.
  // A full refresh() here would discard any highlighting the user has applied
  // to the stem, and it is unnecessary: the browser has already updated the
  // radio or checkbox that fired the event.
  function syncRail() {
    var st = S1.state.get();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    S1.state.save();
  }

  function go(index) {
    // Notes (js/notes.js) is position:fixed with no backdrop, so nothing
    // stops the rail/Previous/Next from navigating while it's still open.
    // Flush any pending text to the item it was opened for and close it
    // BEFORE the current item changes, or an edit typed on the old item
    // can silently end up attributed to the new one.
    S1.notes.flush();
    S1.state.goto(index);
    refresh();
  }

  function start() {
    els.rail = document.getElementById("leftnav");
    els.item = document.getElementById("itemBody");

    S1.state.create(root.STEP1_QUESTIONS || []);
    S1.state.load();

    S1.header.render(document.getElementById("InfoPanelFrameID"));
    S1.footer.render(document.getElementById("ControlPanelFrameID"));

    // The Settings gear (js/header.js) already owns aria-haspopup/
    // aria-expanded/aria-controls="tools-menu1"; this anchor is where the
    // menu itself, built by js/tools.js, actually lives in the DOM.
    var toolsAnchor = document.createElement("div");
    toolsAnchor.id = "toolsAnchor";
    toolsAnchor.style.position = "absolute";
    toolsAnchor.style.right = "8px";
    toolsAnchor.style.top = "59px";
    document.getElementById("InfoPanelFrameID").appendChild(toolsAnchor);
    S1.tools.render(toolsAnchor);
    S1.tools.apply(S1.state.get());

    var toolsBtn = document.getElementById("Tools");

    function closeToolsMenu() {
      var menu = document.getElementById("tools-menu1");
      if (menu) {
        menu.hidden = true;
        menu.querySelectorAll(".tools-menu__overlay").forEach(function (m) { m.hidden = true; });
      }
      toolsBtn.setAttribute("aria-expanded", "false");
      toolsBtn.classList.toggle("open", false);
    }

    toolsBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var menu = document.getElementById("tools-menu1");
      var opening = menu.hidden;
      closeToolsMenu();
      if (opening) {
        menu.hidden = false;
        toolsBtn.setAttribute("aria-expanded", "true");
        toolsBtn.classList.toggle("open", true);
      }
    });
    document.addEventListener("click", closeToolsMenu);

    // Delegated on toolsAnchor (which persists) rather than on #tools-menu1
    // itself, which S1.tools.render() replaces wholesale on every zoom/
    // theme change — a listener bound to the old menu node would go dead
    // the moment that render() call swaps it out from under it.
    toolsAnchor.addEventListener("click", function (e) {
      e.stopPropagation();
      var li = e.target.closest(".tools-menu__item");
      if (!li) return;
      if (li.dataset.submenu) {
        var s = li.querySelector(".tools-menu__overlay");
        if (s) s.hidden = !s.hidden;
        return;
      }
      if (li.dataset.action === "help") {
        closeToolsMenu();
        S1.modals.show("help");
        return;
      }
      if (li.dataset.action === "zoom") S1.tools.setZoom(li.dataset.value);
      if (li.dataset.action === "theme") S1.tools.setTheme(li.dataset.value);
      if (li.dataset.action === "strikeout") S1.tools.toggleStrikeout();
      S1.tools.render(toolsAnchor);
      closeToolsMenu();
      refresh();
    });

    document.getElementById("Previous").addEventListener("click", function () {
      go(S1.state.get().currentIndex - 1);
    });
    document.getElementById("Next").addEventListener("click", function () {
      go(S1.state.get().currentIndex + 1);
    });

    els.rail.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-index]");
      if (li) go(Number(li.dataset.index));
    });

    document.addEventListener("s1:answer", function (e) {
      S1.state.setAnswer(e.detail.id, e.detail.letter); syncRail();
    });
    document.addEventListener("s1:mark", function (e) {
      S1.state.toggleMark(e.detail.id); syncRail();
    });
    document.addEventListener("s1:strike", function (e) {
      S1.state.toggleStrikeout(e.detail.id, e.detail.letter);
      var row = Array.prototype.find.call(
        els.item.querySelectorAll('.its-item-tr'),
        function (el) { return el.dataset.letter === e.detail.letter; });
      if (row) {
        var on = S1.state.isStruck(e.detail.id, e.detail.letter);
        row.classList.toggle("struck", on);
        var btn = row.querySelector(".strikeout-btn");
        if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
      }
      syncRail();
    });
    document.addEventListener("s1:next", function () {
      go(S1.state.get().currentIndex + 1);
    });

    var st0 = S1.state.get();
    S1.footer.setTimes(st0.blockSecondsRemaining, st0.daySecondsRemaining);
    // Task 9's alert("Time expired") placeholder is gone: S1.modals exists
    // now, so the block-expiry callback shows the real Time Expired dialog.
    S1.timer.start(function () { S1.modals.show("timeout"); });

    refresh();

    S1.annotate.enable(els.item);

    S1.notes.mount();
    document.getElementById("Note").addEventListener("click", S1.notes.toggle);

    S1.calculator.mount();
    document.getElementById("Calculator").addEventListener("click", S1.calculator.toggle);

    S1.labs.mount();
    document.getElementById("LabValues").addEventListener("click", S1.labs.toggle);

    S1.modals.mount();
    document.getElementById("EndBlock").addEventListener("click", function () {
      S1.modals.show(S1.modals.endBlockKind());
    });
    document.getElementById("Lock").addEventListener("click", function () {
      S1.modals.show("lock");
    });
    // Off by default (S1.state.blank()'s strictProctoring: false — js/
    // state.js): an always-on blur trap would make the app hostile to
    // develop against and to study with on a second monitor. There is no
    // UI in this replica to turn it on; it exists so the behaviour itself
    // (and its gating) is real and testable, matching the driver's own
    // documented Lock/unauthorized-break semantics (reference/itd-dom.
    // html:245 — leaving the exam without using Lock is what this guards
    // against). `root`, not the bare `window` global, both because that is
    // this file's own established convention (every other root.* access in
    // this IIFE goes through the closure parameter) and because it is what
    // test/unit/app.test.mjs can stub without a real browser `window`.
    root.addEventListener("blur", function () {
      if (S1.state.get().strictProctoring) S1.modals.show("unauthorizedbreak");
    });
  }

  var api = { start: start, refresh: refresh, syncRail: syncRail, go: go };
  root.S1 = root.S1 || {};
  root.S1.app = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
