(function (root) {
  "use strict";

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function fmt(totalSeconds) {
    var s = Math.max(0, Math.floor(totalSeconds));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? h + ":" + pad(m) + ":" + pad(sec) : pad(m) + ":" + pad(sec);
  }

  function render(container) {
    var icons = root.S1.icons;
    container.innerHTML =
      '<div id="TimerDiv">' +
        '<button id="Clock" class="clock" type="button" aria-controls="timeStatusContainer" ' +
          'aria-label="Time Remaining" aria-expanded="false" title="Click for more information">' +
          '<div id="block"><span class="text">Block Time Remaining: </span>' +
            '<span id="timerText" class="timeA">--:--</span></div>' +
          '<div id="Day"><span class="text">Day Time Remaining: </span>' +
            '<span id="dayTimerText" class="timeB">--:--</span></div>' +
        '</button>' +
        // reference/itd-dom.html:541 — hidden warning triangle inside
        // #TimerDiv, revealed by `#TimerDiv.warning .timeOverviewWarning`
        // (reference/itd-inline.css:2801-2809) once either clock warns.
        '<div class="timeOverviewWarning">' + icons.svg("exclamation-triangle-fill") + '</div>' +
      '</div>' +
      '<div id="cpMiddle">' +
        '<button id="Lock" class="cpButton" type="button" title="Lock">' +
          '<div class="cpButtonIcon">' + icons.svg("lock-fill") + '</div>' +
          '<div class="cpButtonText">Lock</div>' +
        '</button>' +
      '</div>' +
      '<div id="cpRight">' +
        '<button id="EndBlock" class="cpButton EndBlockIncomplete" type="button" title="End Block" ' +
          'data-complete="false">' +
          '<div class="cpButtonIcon">' + icons.svg("x-octagon-fill") + '</div>' +
          '<div class="cpButtonText">End Block</div>' +
        '</button>' +
      '</div>';
  }

  // WARNING_THRESHOLD is an UNVERIFIED ASSUMPTION, not a measured value.
  // The only hard datapoint found anywhere in either driver's own source is
  // that classic FRED v2 warned at `blockTimeRemaining < 60` (60 seconds)
  // in its template. The 2026 driver's own threshold could not be
  // determined without running a live block down to the wire and observing
  // the exact second at which `#TimerDiv.warning`/`#Clock.bwarning` first
  // appear in captured DOM/CSS — that observation is what would settle it.
  // 300s (5 minutes) is kept here as a placeholder guess; it is NOT more
  // verified than 60s would be, and must not be read as if it were.
  // This is the single source of truth for the value: any other module
  // that needs it (e.g. js/timer.js, if it ever has to reason about the
  // warning window directly) must read S1.footer.WARNING_THRESHOLD /
  // S1.footer.isWarning rather than hardcode a second copy that could
  // silently drift from this one.
  var WARNING_THRESHOLD = 300;

  // Pure predicate, exported so it's directly unit-testable without a DOM.
  function isWarning(seconds) { return seconds < WARNING_THRESHOLD; }

  function setTimes(blockSeconds, daySeconds) {
    var timerDiv = document.getElementById("TimerDiv");
    var clock = document.getElementById("Clock");
    var b = document.getElementById("timerText"), d = document.getElementById("dayTimerText");
    b.textContent = fmt(blockSeconds);
    d.textContent = fmt(daySeconds);
    var blockWarning = isWarning(blockSeconds), dayWarning = isWarning(daySeconds);
    // The reference driver (reference/itd-inline.css) puts the warning
    // state on #Clock itself as bwarning/dwarning, not on the inner spans:
    // `#Clock.bwarning .timeA{color:red;animation:flash ...}`.
    clock.classList.toggle("bwarning", blockWarning);
    clock.classList.toggle("dwarning", dayWarning);
    // Reveal the yellow exclamation triangle the same way the driver does:
    // `warning` on #TimerDiv itself, whenever either clock is warning.
    timerDiv.classList.toggle("warning", blockWarning || dayWarning);
  }

  function setComplete(complete) {
    var button = document.getElementById("EndBlock");
    if (!button) return;
    complete = !!complete;
    button.dataset.complete = complete ? "true" : "false";
    button.classList.toggle("EndBlockIncomplete", !complete);
    button.classList.toggle("EndBlockComplete", complete);
    var icon = button.querySelector(".cpButtonIcon");
    if (icon) icon.innerHTML = root.S1.icons.svg(complete ? "caret-right-square" : "x-octagon-fill");
  }

  var api = {
    render: render, setTimes: setTimes, setComplete: setComplete, fmt: fmt, isWarning: isWarning,
    WARNING_THRESHOLD: WARNING_THRESHOLD
  };
  root.S1 = root.S1 || {};
  root.S1.footer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
