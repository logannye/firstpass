(function (root) {
  "use strict";
  var handle = null, expired = false;

  function tick() {
    var s = root.S1.state.get();
    var wasPositive = s.blockSecondsRemaining > 0;
    s.blockSecondsRemaining = Math.max(0, s.blockSecondsRemaining - 1);
    s.daySecondsRemaining = Math.max(0, s.daySecondsRemaining - 1);
    var justExpired = wasPositive && s.blockSecondsRemaining === 0 && !expired;
    if (justExpired) expired = true;
    return justExpired;
  }

  function start(onExpire) {
    stop();
    handle = setInterval(function () {
      var justExpired = tick();
      var s = root.S1.state.get();
      root.S1.footer.setTimes(s.blockSecondsRemaining, s.daySecondsRemaining);
      // Without this, only whichever refresh()/syncRail() last ran (e.g. on
      // the last answer/nav) persists the clocks — a reload while just
      // sitting on a question would jump back to that stale snapshot
      // instead of resuming from the second the countdown actually reached.
      root.S1.state.save();
      if (justExpired && onExpire) onExpire();
    }, 1000);
  }

  // Restoring the one-shot latch here (not just in tick()) matters because
  // start()/stop() and S1.state.reset() are both public with no guarantee
  // of single use; without this, a second start() after a stop() would
  // silently never report expiry again even though the clock is above zero.
  function stop() { expired = false; if (handle) { clearInterval(handle); handle = null; } }

  var api = { start: start, stop: stop, tick: tick };
  root.S1 = root.S1 || {};
  root.S1.timer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
