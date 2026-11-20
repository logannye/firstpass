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
        // reference/itd-dom.html:541 — hidden caution triangle inside
        // #TimerDiv, revealed by `#TimerDiv.warning .timeOverviewWarning`
        // (reference/itd-inline.css:2801-2809). The driver sets that class for
        // a block with REDUCED TIME, which this build does not have, so the
        // triangle stays hidden (see setTimes below).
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

  // WHEN A CLOCK TURNS RED: under one minute. MEASURED ON THE DRIVER 2026-11-12
  // (25.1.0.0, docs/FINDINGS.md) by handing its own clock function chosen
  // remaining times, because no public session of it is timed: #Clock carries
  // `bwarning` while the block clock reads 0 hours and 0 minutes (00:59 and
  // below, not 01:00), `dwarning` likewise for the day, and loses the class if
  // the time is higher again. Five minutes is a different event: at 5:00 the
  // driver puts up a dialog, which is js/timewarning.js.
  //
  // This replaces WARNING_THRESHOLD = 300, which was recorded here as an
  // unverified guess. Single definition: anything else that needs the value
  // reads S1.footer.FINAL_MINUTE / S1.footer.isFinalMinute.
  var FINAL_MINUTE = 60;

  // Pure predicate, exported so it's directly unit-testable without a DOM.
  function isFinalMinute(seconds) { return seconds < FINAL_MINUTE; }

  function setTimes(blockSeconds, daySeconds) {
    var clock = document.getElementById("Clock");
    var b = document.getElementById("timerText"), d = document.getElementById("dayTimerText");
    b.textContent = fmt(blockSeconds);
    d.textContent = fmt(daySeconds);
    if (root.S1.studyLayout) root.S1.studyLayout.setTime(b.textContent, isFinalMinute(blockSeconds));
    // The reference driver (reference/itd-inline.css:145-146) puts the state
    // on #Clock itself as bwarning/dwarning, not on the inner spans:
    // `#Clock.bwarning .timeA{color:red;animation:flash ...}`.
    clock.classList.toggle("bwarning", isFinalMinute(blockSeconds));
    clock.classList.toggle("dwarning", isFinalMinute(daySeconds));
    // #TimerDiv.warning, which reveals the caution triangle, is deliberately
    // NOT set here. On the driver it means the block has reduced time (break
    // time overdrawn), and #TimerDiv carried no such class at 5:00 or at 0:59
    // for either clock. This function used to switch it on with the red clock.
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
    render: render, setTimes: setTimes, setComplete: setComplete, fmt: fmt,
    isFinalMinute: isFinalMinute, FINAL_MINUTE: FINAL_MINUTE
  };
  root.S1 = root.S1 || {};
  root.S1.footer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
