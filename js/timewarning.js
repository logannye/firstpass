(function (root) {
  "use strict";

  // THE FIVE-MINUTE WARNINGS.
  //
  // The USMLE Step 1 tutorial states the rule and pictures the dialog: a
  // warning when under five minutes of block time remain, and the same warning
  // five minutes before the day's time runs out. The behaviour below is the
  // driver's own (25.1.0.0, docs/FINDINGS.md, 2026-11-12), READ IN ITS CODE AND
  // EXERCISED BY CALLING ITS OWN CLOCK FUNCTION with chosen remaining times: no
  // public session of the driver is timed, so nobody here has watched a block
  // run down to five minutes by itself.
  //
  //   - when the block clock reads 5:00 a dialog appears, once a block;
  //   - when the day clock reads 5:00 the same dialog appears with the day's
  //     heading; if both come due in the same second the Day one is left on
  //     screen and the block's is spent;
  //   - one button, Return to Exam, and a close button that does the same.
  //     Escape, other keys and moving the mouse do not close it;
  //   - an alert that is already open (the End Block question) is closed to
  //     make room; Lab Values, the calculator and Help stay open under it;
  //   - an inactivity warning that is already counting stays up under this
  //     dialog, and its countdown goes on. The other order does not happen: an
  //     inactivity warning that comes due while this is up closes it
  //     (js/inactivity.js);
  //   - while the unauthorized break is up a block warning waits for Return to
  //     Exam, and a day warning is not given at all;
  //   - the unauthorized break and Time Expired take an open warning down
  //     (js/app.js closeTransientTools calls close()).
  //
  // WHERE THIS BUILD DECIDES FOR ITSELF (listed for the owner in the pull
  // request that added this file; change them here):
  //   - the driver asks "does the clock read exactly 5:00?". A throttled or
  //     sleeping tab can skip that second, so this asks "did the clock cross
  //     five minutes since the last tick?": the same for a clock that counts
  //     every second, and still a warning when one is skipped. A block that
  //     starts under five minutes gets none, as on the driver. One that starts
  //     at exactly five minutes gets none here either; by the driver's test it
  //     would warn at once (read, not tried: no block is that short).
  //   - Study Mode and the public sample have one clock: their "day" is set to
  //     the block's time and counts down with it. By the driver's rule every
  //     block's warning there would be the Day one, so only the block warning
  //     is given outside Exam Mode.
  //   - this build's Lock dialog stands where the driver's unauthorized break
  //     does, so it holds a warning back the same way.
  //   - the sentence is this build's own wording. The headings and the button
  //     are control labels and are the driver's.
  var LIMIT_SECONDS = 300;
  // The exam is locked under these: a block warning waits, a day warning is
  // not given.
  var LOCKED_BY = ["lock", "unauthorizedbreak"];
  // The End Block question, in its two forms: closed to make room.
  var CLOSED_FOR_IT = ["complete", "incomplete"];
  var COPY = {
    block: {
      title: "Block Time Warning",
      body: "Less than 5 minutes remain in this block.",
      button: "Return to Exam"
    },
    day: {
      title: "Day Time Warning",
      body: "Less than 5 minutes remain in the exam day.",
      button: "Return to Exam"
    }
  };

  var running = false, lastBlock = null, lastDay = null;
  var blockGiven = false, blockWaiting = false, open = null;
  var box = null, cover = null, heading = null, sentence = null;
  var closeButton = null, returnButton = null, returnFocus = null;

  function modalKind() {
    var modals = root.S1 && root.S1.modals;
    return modals && modals.isOpen && modals.isOpen() && modals.activeKind ? modals.activeKind() : null;
  }

  function submitting() {
    var modals = root.S1 && root.S1.modals;
    return !!(modals && modals.isSubmitting && modals.isSubmitting());
  }

  // More than five minutes a tick ago, five or less now, and not yet zero.
  function crossed(before, now) {
    return before != null && before > LIMIT_SECONDS && now <= LIMIT_SECONDS && now > 0;
  }

  function showing() { return open; }

  function show(kind) {
    open = kind;
    if (!box) return;
    heading.textContent = COPY[kind].title;
    sentence.textContent = COPY[kind].body;
    // Taken when the dialog opens, not when one warning replaces another.
    if (box.hidden) returnFocus = document.activeElement;
    cover.hidden = false;
    box.hidden = false;
    // Where the driver puts the keyboard focus.
    closeButton.focus();
  }

  // Return to Exam, the close button, or a screen that takes the exam over.
  function close() {
    open = null;
    if (!box || box.hidden) return;
    var inside = box.contains(document.activeElement) ? document.activeElement : null;
    box.hidden = true;
    cover.hidden = true;
    var target = returnFocus;
    returnFocus = null;
    if (target && target.focus && document.contains(target)) target.focus();
    // The focus must not stay on a button nobody can see: the next key would
    // go to it and not to the exam. (Where the focus came from may be the
    // page itself, which cannot take it back.)
    if (inside && document.activeElement === inside) inside.blur();
  }

  // Called by js/timer.js when a block's clock starts: the clocks are read
  // here, so a block resumed under five minutes has nothing to cross.
  function start() {
    var st = root.S1.state.get();
    running = true;
    lastBlock = st.blockSecondsRemaining;
    lastDay = st.daySecondsRemaining;
    blockGiven = false;
    blockWaiting = false;
    close();
  }

  function stop() {
    running = false;
    lastBlock = null;
    lastDay = null;
    blockWaiting = false;
    close();
  }

  // Called once a second by the block clock, after it has moved the clocks.
  // Returns "block" or "day" on the tick that puts that warning up, and null
  // otherwise.
  function tick() {
    if (!running) return null;
    var st = root.S1.state.get();
    var block = st.blockSecondsRemaining, day = st.daySecondsRemaining;
    var blockDue = !blockGiven && crossed(lastBlock, block);
    var dayDue = st.mode === "exam" && crossed(lastDay, day);
    lastBlock = block;
    lastDay = day;
    if (blockDue) blockGiven = true;

    var kind = modalKind();
    // The block is over: nothing is shown and nothing waits.
    if (block <= 0 || kind === "timeout") {
      blockWaiting = false;
      close();
      return null;
    }
    // Locked, or an End Block request is with the server: the block warning
    // waits for the screen to be free. A day warning is not kept.
    if (LOCKED_BY.indexOf(kind) !== -1 || submitting()) {
      if (blockDue) blockWaiting = true;
      return null;
    }
    var which = dayDue ? "day" : (blockDue || blockWaiting) ? "block" : null;
    if (!which) return null;
    blockWaiting = false;
    if (CLOSED_FOR_IT.indexOf(kind) !== -1) root.S1.modals.hide();
    show(which);
    return which;
  }

  // Nothing under the dialog hears a key while it is up, wherever the focus
  // is: a letter would choose an answer (js/app.js listens on the page for
  // them) and Escape would close a picture's viewer (js/media.js does the
  // same). The viewer's listener sits on the document in the capture phase
  // like this one, so stopping the event there takes the "immediate" form,
  // and relies on this one being added first: mount() runs at start-up and the
  // viewer binds its own when a question with a picture is first drawn. The
  // inactivity module's listener is added before this one and still counts the
  // key as activity. Enter and Space still press the focused button (that is
  // the button's own default, not a listener), and Tab moves between the
  // dialog's two buttons and nowhere else. Defaults are otherwise left alone,
  // so the browser's own shortcuts keep working.
  function onKey(event) {
    if (!open || !box || box.hidden) return;
    event.stopImmediatePropagation();
    if (event.key !== "Tab") return;
    event.preventDefault();
    (document.activeElement === closeButton ? returnButton : closeButton).focus();
  }

  // The dialog and the cover behind it. Not one of js/modals.js's kinds: that
  // host holds one thing at a time and closes the tools for a blocking prompt,
  // and the driver puts this warning over an open tool or Help and leaves them
  // open. MOUNTED AFTER js/inactivity.js's box (js/app.js): the two boxes share
  // a z-index, so being later in the page is what puts this dialog over an
  // inactivity warning that is already up.
  function mount() {
    if (box || typeof document === "undefined" || !document.body) return;
    var icons = root.S1 && root.S1.icons;
    cover = document.createElement("div");
    cover.id = "timeWarningCover";
    cover.hidden = true;
    box = document.createElement("div");
    box.id = "timeWarning";
    box.hidden = true;
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "timeWarningTitle");
    box.setAttribute("aria-describedby", "timeWarningText");
    box.innerHTML =
      '<button type="button" class="closeButton" title="Close" aria-label="Close">' +
        (icons ? icons.svg("x-square-fill") : "\u00d7") +
      '</button>' +
      '<h1 id="timeWarningTitle"></h1>' +
      '<p id="timeWarningText"></p>' +
      '<div class="timeWarningButtons">' +
        '<button type="button" class="returnToExam">' + COPY.block.button + '</button>' +
      '</div>';
    heading = box.querySelector("#timeWarningTitle");
    sentence = box.querySelector("#timeWarningText");
    closeButton = box.querySelector(".closeButton");
    returnButton = box.querySelector(".returnToExam");
    document.body.appendChild(cover);
    document.body.appendChild(box);
    closeButton.addEventListener("click", close);
    returnButton.addEventListener("click", close);
    // Capture phase: this has to hear the key before anything under the dialog.
    document.addEventListener("keydown", onKey, true);
  }

  var api = {
    LIMIT_SECONDS: LIMIT_SECONDS, COPY: COPY,
    mount: mount, start: start, stop: stop, tick: tick, close: close, showing: showing
  };
  root.S1 = root.S1 || {};
  root.S1.timewarning = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
