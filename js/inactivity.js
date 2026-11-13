(function (root) {
  "use strict";

  // THE INACTIVITY TIMEOUT.
  //
  // The USMLE Step 1 tutorial states the rule: after five minutes with no
  // activity the unauthorized-break screen appears, and a warning comes 30
  // seconds before it. The numbers and the look below are the driver's own
  // (25.1.0.0, docs/FINDINGS.md, 2026-11-12), READ IN ITS CODE AND EXERCISED BY
  // CALLING ITS OWN FUNCTION: no public session of the driver is timed, and it
  // exempts an untimed session from this timeout, so nobody here has watched
  // the warning arise by itself after four and a half idle minutes.
  //
  //   - its one-second clock loop warns once MORE than 270 000 ms have passed
  //     since the last activity;
  //   - the warning reads 29 for two seconds, then drops one a second;
  //   - 30 seconds after the warning the unauthorized break begins;
  //   - while the warning is up, moving the mouse or pressing a key takes it
  //     down and starts the five minutes again;
  //   - with no warning up, moving the mouse is NOT activity;
  //   - before it shows the warning it closes its other alerts: an open End
  //     Block question and an open five-minute warning come down and do not
  //     come back. Lab Values, the calculator, Notes and Help stay open under
  //     it (produced on the driver, same date).
  //
  // DECISIONS THE SOURCES DO NOT SETTLE (listed for the owner in the pull
  // request that added this file; change them here):
  //   - what counts as activity: any press, key, wheel or touch, anywhere on
  //     the page. The driver's own list has gaps that look like accidents of
  //     its frames (its toolbar buttons do not count); they are not reproduced.
  //   - where it applies: only where the unauthorized-break guard already
  //     applies, state.strictProctoring, which is Exam Mode. Study Mode and the
  //     public sample are not watched.
  //   - the wording is this build's own. The driver's sentence is not copied.
  //   - no time is charged apart from the clocks, which keep running.
  var LIMIT_MS = 270000;
  var COUNTDOWN_SECONDS = 30;
  // Screens the driver puts no warning over: the exam is already locked, or
  // the block is already over.
  var HELD_BY = ["lock", "unauthorizedbreak", "timeout"];
  // The End Block question, in its two forms: closed when the warning goes up.
  var CLOSED_FOR_IT = ["complete", "incomplete"];

  var running = false, lastActivity = 0, warnedAt = null;
  var box = null, cover = null, count = null;

  function clock(now) { return now == null ? Date.now() : now; }

  function watched() {
    var state = root.S1 && root.S1.state;
    var st = state && state.get && state.get();
    return !!(running && st && st.strictProctoring);
  }

  function held() {
    var modals = root.S1 && root.S1.modals;
    if (!modals) return false;
    if (modals.isSubmitting && modals.isSubmitting()) return true;
    return !!(modals.isOpen && modals.isOpen() && modals.activeKind &&
              HELD_BY.indexOf(modals.activeKind()) !== -1);
  }

  function isWarning() { return warnedAt != null; }

  // What the warning reads: 29 at first and for the second after, then one
  // less each second, down to 1 (measured on the driver).
  function secondsLeft(now) {
    if (warnedAt == null) return null;
    var elapsed = Math.floor((clock(now) - warnedAt) / 1000);
    return Math.max(1, Math.min(COUNTDOWN_SECONDS - 1, COUNTDOWN_SECONDS - elapsed));
  }

  function paint(now) {
    if (!box) return;
    count.textContent = String(secondsLeft(now));
    cover.hidden = false;
    box.hidden = false;
  }

  // What the driver does first when the warning comes due: its other alerts
  // are closed, and they stay closed after the warning is dismissed.
  function closeOtherAlerts() {
    var S1 = root.S1;
    if (S1.timewarning && S1.timewarning.close) S1.timewarning.close();
    var modals = S1.modals;
    if (modals && modals.hide && modals.isOpen && modals.isOpen() && modals.activeKind &&
        CLOSED_FOR_IT.indexOf(modals.activeKind()) !== -1) modals.hide();
  }

  function clear() {
    warnedAt = null;
    if (!box) return;
    box.hidden = true;
    cover.hidden = true;
  }

  function start(now) {
    running = true;
    lastActivity = clock(now);
    clear();
  }

  function stop() {
    running = false;
    clear();
  }

  // A press, a key, the wheel or a touch. Takes a warning down if one is up.
  function activity(now) {
    if (!running) return;
    lastActivity = clock(now);
    if (warnedAt != null) clear();
  }

  // Mouse movement counts only against a warning that is already up.
  function moved(now) {
    if (warnedAt != null) activity(now);
  }

  // Called once a second by the block clock (js/timer.js). Returns "warning"
  // while the warning is up, "break" on the tick that begins the unauthorized
  // break, and null otherwise.
  function tick(now) {
    now = clock(now);
    if (!watched() || held()) {
      if (warnedAt != null) clear();
      return null;
    }
    if (warnedAt == null) {
      if (now - lastActivity <= LIMIT_MS) return null;
      warnedAt = now;
      closeOtherAlerts();
      paint(now);
      return "warning";
    }
    if (now - warnedAt >= COUNTDOWN_SECONDS * 1000) {
      clear();
      root.S1.modals.show("unauthorizedbreak");
      return "break";
    }
    paint(now);
    return "warning";
  }

  function onActivity() { activity(); }
  function onMove() { moved(); }
  // The key that takes the warning down does nothing else: a letter pressed to
  // wake the screen must not choose an answer, and Escape must not close a
  // picture's viewer. The viewer listens on the document in the capture phase
  // like this one (js/media.js), so the event is stopped in its "immediate"
  // form, and that relies on this listener being added first: mount() runs at
  // start-up, before any question is drawn.
  function onKey(event) {
    var up = warnedAt != null;
    activity();
    if (up && event) {
      if (event.preventDefault) event.preventDefault();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }
  }

  // The box and the cover behind it. Not one of js/modals.js's kinds: the
  // driver puts this warning over an open tool or Help and leaves them open,
  // and #modal holds one thing at a time and closes the tools for a blocking
  // prompt.
  function mount() {
    if (box || typeof document === "undefined" || !document.body) return;
    cover = document.createElement("div");
    cover.id = "inactivityCover";
    cover.hidden = true;
    box = document.createElement("div");
    box.id = "inactivityWarning";
    box.hidden = true;
    // Announced once, when it appears; the number then changes every second,
    // and that change is kept out of the announcement.
    box.setAttribute("role", "alert");
    box.innerHTML =
      '<p>No activity for the past 4\u00bd minutes. Unless you move the mouse or ' +
      'press a key, an unauthorized break starts in ' +
      '<span id="inactivitySeconds" aria-live="off">' + (COUNTDOWN_SECONDS - 1) + '</span> seconds.</p>';
    count = box.querySelector("#inactivitySeconds");
    document.body.appendChild(cover);
    document.body.appendChild(box);
    // Capture phase: these must see the event whatever a handler below does
    // with it, and the key handler has to get there first to swallow it.
    document.addEventListener("mousedown", onActivity, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("wheel", onActivity, { capture: true, passive: true });
    document.addEventListener("touchstart", onActivity, { capture: true, passive: true });
    document.addEventListener("mousemove", onMove, true);
  }

  var api = {
    LIMIT_MS: LIMIT_MS, COUNTDOWN_SECONDS: COUNTDOWN_SECONDS,
    mount: mount, start: start, stop: stop, tick: tick,
    activity: activity, moved: moved, isWarning: isWarning, secondsLeft: secondsLeft
  };
  root.S1 = root.S1 || {};
  root.S1.inactivity = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
