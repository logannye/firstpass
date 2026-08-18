(function (root) {
  "use strict";

  var els = {};

  function refresh() {
    var st = S1.state.get(), q = S1.state.current();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    S1.header.setCounter(st.currentIndex, S1.state.count(), 1, 1);
    S1.item.render(els.item, q, {
      answer: st.answers[q.id],
      marked: !!st.marked[q.id],
      struck: st.strikeouts[q.id] || [],
      strikeoutVisible: st.strikeoutVisible
    });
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

  function go(index) { S1.state.goto(index); refresh(); }

  function start() {
    els.rail = document.getElementById("leftnav");
    els.item = document.getElementById("itemBody");

    S1.state.create(root.STEP1_QUESTIONS || []);
    S1.state.load();

    S1.header.render(document.getElementById("InfoPanelFrameID"));
    S1.footer.render(document.getElementById("ControlPanelFrameID"));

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
    // S1.modals does not exist yet — it arrives in Task 15. alert() is a
    // temporary stand-in for the end-of-block dialog; Task 15 Step 5 swaps
    // this callback for S1.modals.show("timeout").
    S1.timer.start(function () { alert("Time expired"); });

    refresh();
  }

  var api = { start: start, refresh: refresh, syncRail: syncRail, go: go };
  root.S1 = root.S1 || {};
  root.S1.app = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
