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
        '<button id="Clock" class="clock" type="button" title="Click for more">' +
          '<div id="block"><span class="text">Block Time Remaining: </span>' +
            '<span id="timerText" class="timeA">--:--</span></div>' +
          '<div id="Day"><span class="text">Day Time Remaining: </span>' +
            '<span id="dayTimerText" class="timeB">--:--</span></div>' +
        '</button>' +
      '</div>' +
      '<div id="cpMiddle">' +
        '<button id="Lock" class="cpButton" type="button" title="Lock">' +
          '<div class="cpButtonIcon">' + icons.svg("lock-fill") + '</div>' +
          '<div class="cpButtonText">Lock</div>' +
        '</button>' +
      '</div>' +
      '<div id="cpRight">' +
        '<button id="EndBlock" class="cpButton" type="button" title="End Block">' +
          '<div class="cpButtonIcon">' + icons.svg("x-octagon-fill") + '</div>' +
          '<div class="cpButtonText">End Block</div>' +
        '</button>' +
      '</div>';
  }

  // Threshold is an unverified guess (< 300s), carried over unchanged from
  // the original brief — do not treat it as measured. Task 9 owns finding
  // or explicitly assuming the driver's real value.
  var WARNING_THRESHOLD = 300;

  // Pure predicate, exported so it's directly unit-testable without a DOM.
  function isWarning(seconds) { return seconds < WARNING_THRESHOLD; }

  function setTimes(blockSeconds, daySeconds) {
    var clock = document.getElementById("Clock");
    var b = document.getElementById("timerText"), d = document.getElementById("dayTimerText");
    b.textContent = fmt(blockSeconds);
    d.textContent = fmt(daySeconds);
    // The reference driver (reference/itd-inline.css) puts the warning
    // state on #Clock itself as bwarning/dwarning, not on the inner spans:
    // `#Clock.bwarning .timeA{color:red;animation:flash ...}`.
    clock.classList.toggle("bwarning", isWarning(blockSeconds));
    clock.classList.toggle("dwarning", isWarning(daySeconds));
  }

  var api = { render: render, setTimes: setTimes, fmt: fmt, isWarning: isWarning };
  root.S1 = root.S1 || {};
  root.S1.footer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
