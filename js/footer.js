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

  function setTimes(blockSeconds, daySeconds) {
    var b = document.getElementById("timerText"), d = document.getElementById("dayTimerText");
    b.textContent = fmt(blockSeconds);
    d.textContent = fmt(daySeconds);
    b.classList.toggle("warning", blockSeconds < 300);
    d.classList.toggle("warning", daySeconds < 300);
  }

  var api = { render: render, setTimes: setTimes, fmt: fmt };
  root.S1 = root.S1 || {};
  root.S1.footer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
