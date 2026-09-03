(function (root) {
  "use strict";

  var examEl = null, timeEl = null, returnFocus = null;

  function num(value, fallback) {
    value = Number(value);
    return isFinite(value) ? value : fallback;
  }

  function meta(st) {
    st = st || {};
    var session = st.examSession || st.session || {};
    var activeBlock = session.block || {};
    var timing = session.timing || {};
    var blocks = Array.isArray(session.blocks) ? session.blocks : [];
    var blockNumber = num(st.blockNumber,
      num(activeBlock.index, num(session.currentBlock, 1)));
    var totalBlocks = num(st.totalBlocks,
      num(activeBlock.total, num(session.totalBlocks, blocks.length || 1)));
    return {
      mode: st.mode || session.mode || "study",
      blockNumber: Math.max(1, blockNumber),
      totalBlocks: Math.max(1, totalBlocks),
      blocks: blocks,
      blockSeconds: num(st.blockSecondsRemaining, 0),
      daySeconds: num(st.daySecondsRemaining,
        num(timing.daySecondsRemaining, num(session.daySecondsRemaining, 0))),
      breakSeconds: num(st.breakSecondsRemaining,
        num(timing.breakSecondsRemaining, num(session.breakSecondsRemaining, 0))),
      phase: session.phase || (st.blockStarted ? "block" : "study"),
      completedBlocks: num(activeBlock.completed, 0),
      answered: Object.keys(st.answers || {}).length,
      totalItems: Array.isArray(st.questionIds) ? st.questionIds.length :
        num(st.blockSize, num(activeBlock.size, 0))
    };
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function examMarkup(st) {
    var m = meta(st), rows = [];
    for (var i = 1; i <= m.totalBlocks; i++) {
      var b = m.blocks[i - 1] || {};
      var status = b.status || (i <= m.completedBlocks ? "Complete" :
        (m.phase === "block" && i === m.blockNumber ? "In Progress" : "Not Started"));
      var itemCount = num(b.itemCount, i === m.blockNumber ? m.totalItems : 20);
      rows.push('<tr class="' + (i === m.blockNumber ? "current" : "") + '">' +
        '<th scope="row">Block ' + i + '</th><td>' + esc(status) + '</td><td>' + itemCount + ' items</td></tr>');
    }
    return '<h3>Exam Overview</h3>' +
      '<table class="overviewTable"><thead><tr><th>Section</th><th>Status</th><th>Items</th></tr></thead>' +
      '<tbody>' + rows.join("") + '</tbody></table>' +
      '<p class="overviewSummary">Current block: ' + m.answered + ' of ' + m.totalItems + ' items answered.</p>';
  }

  function timeMarkup(st) {
    var m = meta(st), fmt = root.S1 && root.S1.footer ? root.S1.footer.fmt : function (n) { return String(n); };
    return '<h3>Timing Overview</h3><dl class="timingList">' +
      '<div><dt>Block Time Remaining</dt><dd>' + esc(fmt(m.blockSeconds)) + '</dd></div>' +
      '<div><dt>Day Time Remaining</dt><dd>' + esc(fmt(m.daySeconds)) + '</dd></div>' +
      (m.mode === "exam" ? '<div><dt>Break Time Remaining</dt><dd>' + esc(fmt(m.breakSeconds)) + '</dd></div>' : '') +
      '</dl><p>The block timer continues to run while this window is open.</p>';
  }

  function dialog(id, label) {
    var el = document.createElement("div");
    el.id = id;
    el.className = "overviewContainer";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", label);
    el.innerHTML = '<div class="dialog overviewDialog"><div class="handle">' +
      '<h2>' + label + '</h2><button class="closeButton" type="button" title="Close" aria-label="Close">' +
      root.S1.icons.svg("x-square-fill") + '</button></div><div class="modal-dialog overviewContent"></div></div>';
    document.body.appendChild(el);
    el.querySelector(".closeButton").addEventListener("click", closeAll);
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeAll(); }
    });
    if (root.S1.calculator && root.S1.calculator.makeDraggable) {
      root.S1.calculator.makeDraggable(el.querySelector(".overviewDialog"), el.querySelector(".handle"));
    }
    return el;
  }

  function mount() {
    if (examEl) return;
    examEl = dialog("sessionStatusContainer", "Exam Overview");
    timeEl = dialog("timeStatusContainer", "Timing Overview");
  }

  function refresh() {
    if (!examEl) return;
    var st = root.S1.state.get();
    examEl.querySelector(".overviewContent").innerHTML = examMarkup(st);
    timeEl.querySelector(".overviewContent").innerHTML = timeMarkup(st);
  }

  function open(el, source) {
    if (!el) return;
    refresh();
    if (el === examEl) timeEl.hidden = true; else examEl.hidden = true;
    var info = document.getElementById("TestInfoDiv");
    var clock = document.getElementById("Clock");
    if (info) info.setAttribute("aria-expanded", el === examEl ? "true" : "false");
    if (clock) clock.setAttribute("aria-expanded", el === timeEl ? "true" : "false");
    returnFocus = source || document.activeElement;
    el.hidden = false;
    el.querySelector(".closeButton").focus();
  }

  function closeAll() {
    if (examEl) examEl.hidden = true;
    if (timeEl) timeEl.hidden = true;
    var info = document.getElementById("TestInfoDiv");
    var clock = document.getElementById("Clock");
    if (info) info.setAttribute("aria-expanded", "false");
    if (clock) clock.setAttribute("aria-expanded", "false");
    if (returnFocus && returnFocus.focus) returnFocus.focus();
    returnFocus = null;
  }

  function toggleExam(source) {
    if (!examEl) return;
    if (!examEl.hidden) closeAll(); else open(examEl, source);
  }

  function toggleTime(source) {
    if (!timeEl) return;
    if (!timeEl.hidden) closeAll(); else open(timeEl, source);
  }

  function isOpen() {
    return !!((examEl && !examEl.hidden) || (timeEl && !timeEl.hidden));
  }

  var api = {
    mount: mount, refresh: refresh, closeAll: closeAll,
    toggleExam: toggleExam, toggleTime: toggleTime, isOpen: isOpen,
    examMarkup: examMarkup, timeMarkup: timeMarkup, meta: meta
  };
  root.S1 = root.S1 || {};
  root.S1.overviews = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
