(function (root) {
  "use strict";

  // ---- copy + chrome per modal kind ----
  //
  // End/timeout confirmations use the driver's separate white alert family;
  // floating Help keeps the blue-grey tool-dialog family.  `blocking` is not
  // cosmetic: it makes the exam shell inert so Lock and expiry cannot leave
  // answer/navigation controls active beneath the dialog.
  //
  // unauthorizedbreak is the one exception: it is not shrunk into `.dialog`
  // at all, because reference/step1-new-break.png is a real screenshot of
  // it full-screen and red, and reference/itd-inline.css:1871-1904 measures
  // that exact layout — there is no reason to simplify away ground truth
  // that solid.
  var COPY = {
    // reference/itd-inline.css:1891,1894 — `#endblock .handle
    // {background-color:#0A8CBD}` / `#endblock h1{background-color:#0A8CBD;
    // color:white}` -> --dialog-head (css/tokens.css). reference/itd-inline.
    // css:1806 — `#endblock #alerttext p{text-align:center}`. Button
    // gradients: :1792 (Yes, blue) / :1797 (Yes:hover, reversed) / :1800
    // (No/"remain in block", brown-orange) / :1802 (No:hover, reversed).
    // The confirmation COPY itself is not captured verbatim anywhere in
    // reference/ (the page was captured on Question 1 with no dialog open)
    // — the wording below is the standard USMLE End Block prompt, not a
    // driver quote.
    complete: {
      title: "End Block",
      headClass: "head-complete",
      alert: true,
      blocking: true,
      center: true,
      body: "You have answered all the questions in this block. " +
            "Click Yes to end the block, or No to return to the block.",
      buttons: [
        { label: "Yes, End Block", action: "end", cls: "yesBtn" },
        { label: "No, Return to Block", action: "close", cls: "noBtn" }
      ]
    },
    // reference/itd-inline.css:1890 — `#endblockincomplete .handle
    // {background-color:red}` -> --alert. Same button gradients as
    // `complete`; same disclosed-not-verbatim caveat on the wording.
    incomplete: {
      title: "End Block",
      headClass: "head-incomplete",
      alert: true,
      blocking: true,
      center: true,
      body: "You have NOT answered all the questions in this block. " +
            "Click Yes to end the block anyway, or No to return to the " +
            "block and finish answering.",
      buttons: [
        { label: "Yes, End Block", action: "end", cls: "yesBtn" },
        { label: "No, Return to Block", action: "close", cls: "noBtn" }
      ]
    },
    // GAP: no Lock SCREEN exists anywhere in reference/ — only the Lock
    // BUTTON (reference/itd-dom.html:574-577) and its orientation tooltip.
    // Body text below is that tooltip, quoted verbatim:
    // reference/itd-dom.html:245 — "Locks your exam if you must take an
    // unauthorized break during an exam section. This does not pause the
    // exam timer." No handle colour citation exists for Lock, so it gets
    // no `headClass` and renders with the plain, uncoloured handle
    // Notes/Calculator already use.
    lock: {
      title: "Lock",
      blocking: true,
      body: "Locks your exam if you must take an unauthorized break " +
            "during an exam section. This does not pause the exam timer.",
      buttons: [{ label: "Unlock", action: "close", cls: "yesBtn" }]
    },
    // reference/itd-inline.css:1929-1948 establishes #timeout as a real,
    // separately-styled dialog id (its own geometry, a hidden heading, a
    // hidden close button) but — like endblock — its live COPY was never
    // captured. Rendered here as the same small confirm box as the others
    // (see the file-level note above on why a second visual system was not
    // built for it); "OK" ends the block the same way a manual End Block
    // does, matching the driver's documented behaviour (reference/itd-dom.
    // html:467 — an expired block auto-advances once the current answer,
    // if any, is recorded).
    timeout: {
      title: "Time Expired",
      alert: true,
      timeout: true,
      blocking: true,
      center: true,
      body: "The time allotted for this block has expired.",
      buttons: [{ label: "OK", action: "end", cls: "yesBtn" }]
    },
    // Fully measured, structurally AND visually:
    // reference/itd-inline.css:1871-1880 — `#unauthorizedbreak{width:100%;
    // height:100%;top:0;left:0;margin:0}`, `#unauthorizedbreak h1{font-
    // size:18pt;font-weight:bold}`, header/handle hidden entirely.
    // reference/itd-inline.css:1880-1886 — `div[data-hasbtns]{background-
    // color:red;height:100%;width:100%;color:white}`.
    // reference/itd-inline.css:1902-1904 — `#alerttext{text-align:center;
    // margin-top:25vh}`.
    // reference/step1-new-break.png — the real screenshot this is checked
    // against by eye: full red field, centred white text, white "Return to
    // Exam" button with a dark border. Title/warning/body copy below is
    // read directly off that image.
    unauthorizedbreak: {
      fullscreen: true,
      blocking: true,
      title: "* * * Unauthorized Break * * *",
      warn: "WARNING",
      body: "The clock for this block continues to run.",
      buttons: [{ label: "Return to Exam", action: "close" }]
    },
    // reference/itd-dom.html:218-219 — real id="helpContainer", real
    // closeButton markup (onclick="itd.closeHelp()"), reused here via the
    // shared `.dialog .closeButton`. reference/itd-inline.css:2133-2134 —
    // `#helpContainer .handle{background-color:#004976;color:white}` ->
    // var(--chrome), the same token as the shared .dialog border, so this
    // gets its own `headClass` rather than reusing `complete`'s blue.
    // reference/itd-inline.css:2151 — `#helpContainer{background:#d6dcec;
    // color:black}`, already the shared `.dialog` background.
    // The real panel (reference/itd-dom.html:210-236 onward) is a
    // multi-section orientation manual — Question Status Panel, Mark
    // Question, strikeout, Lab Values, Calculator, timers, and more, each
    // with its own illustration. Reproducing it verbatim is out of scope;
    // the paragraph below is a condensed, NOT verbatim, summary of what
    // this build actually implements.
    help: {
      title: "Exam Interface and Features",
      headClass: "head-help",
      closable: true,
      help: true,
      body: "Detailed help for exam navigation, item tools, timing, keyboard controls, and ending a block.",
      buttons: [{ label: "Close", action: "close", cls: "yesBtn" }]
    }
  };

  function currentStudyBlock() {
    var state = root.S1.state && root.S1.state.get();
    return state && state.mode === "study" && state.blockId && state.blockStarted && !root.S1.sample ? state : null;
  }

  function helpMarkup() {
    var study = currentStudyBlock();
    return '<div class="helpcontent" tabindex="0">' +
      '<section><h3>Exam Navigation</h3><table><tbody>' +
      '<tr><th scope="row">Question Status Panel</th><td>Select any numbered row to visit that item. The status symbols identify unanswered, marked, and noted items.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Previous/Next</th><td>Moves one item backward or forward within the current block.</td></tr>' +
      '<tr><th scope="row">Lock</th><td>Locks the exam during an unauthorized break. The block timer continues to run.</td></tr>' +
      '<tr class="blueCell"><th scope="row">End Block</th><td>' + (study
        ? 'Submitting locks your answers. You can review your questions and explanations afterward.'
        : 'Finalizes the current block. You cannot return to it after it has ended.') + '</td></tr>' +
      '</tbody></table></section>' +
      '<section><h3>Managing Time</h3><table><thead><tr><th>Time</th><th>Explanation</th></tr></thead><tbody>' +
      '<tr><th scope="row">Block Time Remaining</th><td>Time available for the current block.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Day Time Remaining</th><td>Total scheduled examination time remaining.</td></tr>' +
      '<tr><th scope="row">Item Info Panel</th><td>Opens the Exam Overview with block and item status.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Timer Info Panel</th><td>Opens detailed block, day, and break timing.</td></tr>' +
      '</tbody></table></section>' +
      '<section><h3>Answering Questions</h3><table><tbody>' +
      '<tr><th scope="row">Highlight</th><td>Drag across text to highlight it. Select a highlight to remove it.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Strikeout</th><td>Right-click an option to cross it out; right-click again to restore it. The optional strikeout button performs the same action.</td></tr>' +
      '<tr><th scope="row">Mark</th><td>Flags the current question for later review within this block.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Lab Values</th><td>Opens searchable reference intervals without stopping the timer.</td></tr>' +
      '<tr><th scope="row">Notes</th><td>Attaches a private note to the current question.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Calculator</th><td>Opens the four-function calculator.</td></tr>' +
      '<tr><th scope="row">Image Tools</th><td>Media items provide Invert, Contrast, Zoom, and full-screen controls.</td></tr>' +
      '</tbody></table></section>' +
      '<section><h3>Keyboard Controls</h3><table class="keyboard"><thead><tr><th>Keystroke</th><th>Function</th></tr></thead><tbody>' +
      '<tr><th scope="row">Tab / Shift + Tab</th><td>Move forward or backward through interactive controls.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Enter or Spacebar</th><td>Activate the focused button, option, or menu item.</td></tr>' +
      '<tr><th scope="row">Arrow Keys</th><td>Move through radio choices and menu items.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Control +/- or Command +/-</th><td>Adjust browser magnification.</td></tr>' +
      '<tr><th scope="row">Escape</th><td>Close the active overlay, dropdown, viewer, or dialog.</td></tr>' +
      '<tr class="blueCell"><th scope="row">Individual Letter Keys</th><td>Select the response carrying that letter.</td></tr>' +
      '</tbody></table></section>' +
      '<section><h3>Exiting a Block</h3><p>' + (study
        ? 'When time runs out, your study block submits automatically. Before submitting early, you can return to your unanswered or marked questions.'
        : 'When time runs out, the current response is recorded and the software advances. Ending a block early is final; questions from an ended block cannot be revisited.') + '</p></section>' +
      '<section><h3>Settings</h3><p>Resize Text, Color Theme, Show/Hide Strikeout, and Help are available from the Settings menu.</p></section>' +
      '</div>';
  }

  var el = null, activeKind = null, returnFocus = null, submitting = false;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // The answer key of a finished Study Mode block: one row a question, in the
  // order the block was sat. /end is the only place the key reaches this
  // screen, and this is the only place this screen shows it. An option's
  // wording is printed beside its letter when the result carries it
  // (answerText and chosenText), because this screen cannot reopen the
  // questions themselves: the block's review page, of the site, does that.
  function answerCell(letter, text) {
    if (letter == null || letter === "") return '<td class="keyNone">Not answered</td>';
    return '<td>' + esc(letter) + (text ? '. ' + esc(text) : '') + '</td>';
  }

  // Where a finished Study Mode block is read again, one question at a time:
  // the review page of the site (app/dashboard/blocks/[id]). The address is
  // the server's, from its answer to /end. Nothing here builds one, so the
  // sample, which has no block on the server, has no review to link to. An
  // address of any other shape is no address.
  var REVIEW_ADDRESS = /^\/dashboard\/blocks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function reviewAddress(result) {
    var at = result && result.review;
    return typeof at === "string" && REVIEW_ADDRESS.test(at) ? at : null;
  }

  // Navigate only to the server's receipt for the block just submitted.
  // Older responses without a receipt keep their local end screen.
  function summaryAddress(result, blockId) {
    var review = reviewAddress(result);
    return review && review === "/dashboard/blocks/" + blockId && result.summary === review + "?view=summary"
      ? result.summary : null;
  }

  // Wrong includes blanks, as it does on the persistent review page. A
  // completed snapshot takes precedence over the marks in this tab on a retry.
  function studyResultMarkup(score, result, review, state) {
    var rows = Array.isArray(result.results) ? result.results : [];
    var missed = score.total - score.right;
    var marked = rows.filter(function (row) {
      return typeof row.marked === "boolean" ? row.marked : !!(state.marked && state.marked[row.itemId]);
    }).length;
    var answered = rows.length === score.total
      ? rows.filter(function (row) { return row.chosen != null; }).length
      : Object.keys(state.answers || {}).length;
    var actions = [];
    function addReview(filter, label) {
      var href = esc(review + (filter ? "?show=" + filter + "#question" : ""));
      var attrs = actions.length ? 'class="studySecondaryReview"' : 'id="reviewBlock" class="reviewBlock"';
      actions.push('<a ' + attrs + ' href="' + href + '">' + esc(label) + '</a>');
    }
    function questionCount(n, kind) {
      return n + " " + kind + (n === 1 ? " question" : " questions");
    }
    if (missed) addReview("wrong", "Review " + questionCount(missed, "missed"));
    if (marked) addReview("marked", "Review " + questionCount(marked, "marked"));
    addReview("", score.total === 1 ? "Review the question" : "Review all " + score.total + " questions");
    var key = answerKeyMarkup(rows, review);
    return '<header class="studyResultNav"><a href="/dashboard" aria-label="firstpass home" class="studyResultWordmark">' +
      '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<circle cx="10" cy="10" r="3.5" fill="currentColor"/></svg>firstpass</a>' +
      '<a href="/dashboard">Back to dashboard</a></header>' +
      '<main class="studyResultBody" aria-labelledby="studyScore">' +
      '<p class="studyResultStatus">Study block complete</p>' +
      '<h1 id="studyScore">' + esc(score.right) + ' of ' + esc(score.total) + ' correct</h1>' +
      '<p class="studyResultAnswered">' + esc(answered) + ' of ' + esc(score.total) + ' questions answered</p>' +
      '<nav class="studyResultActions" aria-label="Review this block">' + actions.join("") + '</nav>' +
      (key ? '<details class="studyResultKey"><summary>Answer key</summary>' + key + '</details>' : '') +
      '<button id="backToStart" type="button">Start another block</button></main>';
  }

  // `review` is reviewAddress()'s: with one, each question number links to
  // that question on the review page.
  function answerKeyMarkup(results, review) {
    if (!Array.isArray(results) || !results.length) return "";
    var number = function (n) {
      return review
        ? '<a href="' + esc(review) + '?q=' + n + '" aria-label="Review question ' + n + '">' + n + '</a>'
        : String(n);
    };
    return '<table class="answerKey"><caption>Answer key</caption>' +
      '<thead><tr><th scope="col">Question</th><th scope="col">Your answer</th>' +
      '<th scope="col">Correct answer</th><th scope="col">Result</th></tr></thead><tbody>' +
      results.map(function (r, i) {
        return '<tr class="' + (r.correct ? "keyRight" : "keyWrong") + '">' +
          '<th scope="row">' + number(i + 1) + '</th>' +
          answerCell(r.chosen, r.chosenText) +
          answerCell(r.answer, r.answerText) +
          '<td>' + (r.correct ? "Correct" : "Incorrect") + '</td></tr>' +
          (typeof r.explanation === "string" && r.explanation.trim()
            ? '<tr><td colspan="4" class="keyExplanation"><strong>Explanation</strong>' + r.explanation.split(/\n\s*\n/).map(function (text) { return '<p>' + esc(text) + '</p>'; }).join("") + '</td></tr>'
            : '');
      }).join("") +
      '</tbody></table>';
  }

  // "complete" once every item has an answer recorded, "incomplete"
  // otherwise — compared against the question count, not against any
  // particular id, so it works unchanged whether the block has 3 items or
  // the reference's 20.
  function endBlockKind() {
    var st = root.S1.state.get(), n = root.S1.state.count();
    return Object.keys(st.answers).length >= n ? "complete" : "incomplete";
  }

  // The Study confirmation reflects the live responses in block order.
  // The full exam and public sample retain the exam driver's prompts.
  function studyConfirmMarkup(kind) {
    if (kind !== "complete" && kind !== "incomplete") return null;
    var state = currentStudyBlock();
    if (!state) return null;
    var rows = root.S1.state.railItems();
    if (!rows.length) return null;
    var unanswered = [], marked = [];
    rows.forEach(function (row, index) {
      if (state.answers[row.id] == null) unanswered.push(index);
      if (row.marked) marked.push(index);
    });
    var title = unanswered.length
      ? unanswered.length + " unanswered question" + (unanswered.length === 1 ? "" : "s")
      : "Submit your study block?";
    var description = unanswered.length
      ? "Unanswered questions count as incorrect."
      : (rows.length === 1 ? "You answered the question." : "You answered all " + rows.length + " questions.");
    description += " " + marked.length + " marked for review.";
    var buttons = [];
    if (unanswered.length) {
      buttons.push({ cls: "studyConfirmPrimary", action: "question", index: unanswered[0],
        label: "Go to question " + (unanswered[0] + 1) });
      buttons.push({ cls: "studyConfirmSecondary", action: "end", label: "Submit anyway" });
    } else {
      buttons.push({ cls: "studyConfirmPrimary", action: "end", label: "Submit block" });
      if (marked.length) buttons.push({ cls: "studyConfirmSecondary", action: "question",
        index: marked[0], label: marked.length === 1 ? "Review marked question" : "Review marked questions" });
    }
    buttons.push({ cls: "studyConfirmCancel", action: "close", label: "Keep studying" });
    return '<div class="modal-dialog"><h2 id="studyConfirmTitle">' + title + '</h2>' +
      '<p id="studyConfirmDescription">' + description + '</p>' + buttonsMarkup(buttons) + '</div>';
  }

  function buttonsMarkup(buttons) {
    return '<div class="modalButtons">' + buttons.map(function (button) {
      return '<button type="button" class="' + (button.cls || "") + '" data-action="' + button.action + '"' +
        (button.index == null ? "" : ' data-index="' + button.index + '"') + '>' + button.label + '</button>';
    }).join("") + '</div>';
  }

  // No #scrim: none of the driver's own tool dialogs (calculator/notes/
  // help — see css/panels.css's own note above this file) render a
  // backdrop, and an earlier round's invented one was removed for the same
  // reason. These modals read as elevated purely through the shared
  // `.dialog`'s 3px border + radius (or, for unauthorizedbreak, by simply
  // covering the whole viewport).
  function mount() {
    if (el) return; // idempotent, matching js/notes.js's/js/calculator.js's mount()
    el = document.createElement("div");
    el.id = "modal";
    el.className = "dialog";
    el.hidden = true;
    document.body.appendChild(el);

    el.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-action]");
      if (!b || b.disabled || submitting) return;
      if (b.dataset.action === "close") hide();
      else if (b.dataset.action === "question") {
        hide(false);
        root.S1.app.go(Number(b.dataset.index), true);
      } else if (b.dataset.action === "end") submitCurrentBlock(false);
    });
    if (el.addEventListener) el.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && submitting) { e.preventDefault(); return; }
      if (e.key === "Escape" && activeKind !== "timeout") {
        e.preventDefault(); hide(); return;
      }
      if (e.key !== "Tab" || !COPY[activeKind] || !COPY[activeKind].blocking) return;
      var focusable = el.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) { e.preventDefault(); return; }
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  function setBlocked(blocked) {
    if (!document.getElementById) return;
    var main = document.getElementById("mainUI");
    if (!main) return;
    if (blocked) {
      main.setAttribute("inert", "");
      main.setAttribute("aria-hidden", "true");
    } else {
      main.removeAttribute("inert");
      main.setAttribute("aria-hidden", "false");
    }
  }

  function show(kind) {
    var c = COPY[kind];
    if (!c || !el) return;
    // A manual End Block request can still be in flight when the clock reaches
    // zero. Replacing its blocking dialog with Timeout would leave a stale
    // inert modal behind after the first request succeeds.
    if (submitting && kind === "timeout") return;
    var icons = root.S1.icons;
    var requestedReturnFocus = document.activeElement;
    // Notes, Calculator and the overview dialogs live beside #mainUI under
    // <body>, so making only #mainUI inert does not block them. Close every
    // transient surface before a blocking prompt takes ownership of focus.
    if (c.blocking && root.S1.app && root.S1.app.closeTransientTools) {
      root.S1.app.closeTransientTools();
    }
    activeKind = kind;
    returnFocus = requestedReturnFocus;
    // Help is draggable, but every modal kind shares this same host. Inline
    // inset coordinates from a dragged Help window must never override the
    // measured End/Timeout/Lock/fullscreen geometry of the next prompt.
    if (el.removeAttribute) el.removeAttribute("style");
    else if (el.style) el.style.cssText = "";
    var study = studyConfirmMarkup(kind);
    el.className = study ? "dialog studyEndConfirm" : "dialog" +
      (c.headClass ? " " + c.headClass : "") +
      (c.center ? " center" : "") +
      (c.alert ? " alert" : "") +
      (c.timeout ? " timeout" : "") +
      (c.help ? " help-panel" : "") +
      (c.fullscreen ? " fullscreen" : "");
    if (el.setAttribute) {
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", c.blocking ? "true" : "false");
      if (study) {
        el.removeAttribute("aria-label");
        el.setAttribute("aria-labelledby", "studyConfirmTitle");
        el.setAttribute("aria-describedby", "studyConfirmDescription");
      } else {
        el.removeAttribute("aria-labelledby");
        el.removeAttribute("aria-describedby");
        el.setAttribute("aria-label", c.title);
      }
    }
    el.innerHTML = study ||
      (c.fullscreen ? "" :
        '<div class="handle"><h2>' + c.title + '</h2>' +
        (c.closable ?
          '<button type="button" class="closeButton" data-action="close" title="Close">' +
            (icons ? icons.svg("x-square-fill") : "×") +
          '</button>' : "") +
        '</div>') +
      '<div class="modal-dialog">' +
        (c.fullscreen ?
          '<h1 class="breakTitle">' + c.title + '</h1>' +
          '<p class="breakWarn">' + c.warn + '</p>' : "") +
        (c.help ? helpMarkup() : '<p>' + c.body + '</p>') +
        buttonsMarkup(c.buttons) +
      '</div>';
    setBlocked(!!c.blocking);
    el.hidden = false;
    if (c.help && root.S1.calculator && root.S1.calculator.makeDraggable) {
      root.S1.calculator.makeDraggable(el, el.querySelector(".handle"));
    }
    var first = el.querySelector("button");
    if (first) first.focus();
  }

  function hide(restoreFocus) {
    if (!el) return;
    el.hidden = true;
    setBlocked(false);
    activeKind = null;
    if (restoreFocus !== false && returnFocus && returnFocus.focus) returnFocus.focus();
    returnFocus = null;
  }

  function isOpen() { return !!(el && !el.hidden); }

  function setSubmittingUi(busy, message) {
    if (!el) return;
    if (busy) el.setAttribute("aria-busy", "true");
    else el.removeAttribute("aria-busy");
    el.querySelectorAll("button").forEach(function (button) { button.disabled = !!busy; });
    var status = el.querySelector(".modalSubmitError");
    if (status) status.remove();
    if (message) {
      status = document.createElement("p");
      status.className = "modalSubmitError";
      status.setAttribute("role", "alert");
      status.textContent = message;
      var buttons = el.querySelector(".modalButtons");
      if (buttons && buttons.parentNode) buttons.parentNode.insertBefore(status, buttons);
    }
  }

  // reference/itd-dom.html:452,458,470 — ending a block (by choice or by
  // time expiring) finalizes it: "you will not be able to revisit the
  // questions". This build's equivalent is covering the item area and
  // stopping the timer, rather than actually locking further state mutation
  // (there is nowhere else to navigate to in this replica).
  //
  // COVERING, not replacing. This used to overwrite #MainContainerID's
  // innerHTML, which destroyed #itemBody and #labsPane along with it — and
  // js/app.js caches #itemBody from start(). Ending a block, returning to the
  // launcher and beginning another therefore rendered the new block into a
  // detached node: the exam pane stayed on "This block has ended" while state
  // reported 20 live items. Nothing threw, so nothing noticed.
  // Paints the finished-block panel. `score` is {right,total} from /end, or
  // null when grading could not be reached.
  function submitCurrentBlock(keepOpen) {
    if (submitting) return Promise.resolve(false);
    submitting = true;
    setSubmittingUi(true);
    // Notes is a floating, non-blocking tool. Close it before terminal state
    // can clear the item it was opened for, or its captured id can leak into
    // the next block.
    if (root.S1.notes && root.S1.notes.flush) root.S1.notes.flush();
    // Capture the id before any completion handler clears local block state.
    var st = root.S1.state.get();
    if (!st.blockId) {
      submitting = false;
      setSubmittingUi(false);
      hide();
      endBlock(null, null);
      return Promise.resolve(true);
    }
    var responses = root.S1.state.railItems().map(function (item) {
      var chosen = Object.prototype.hasOwnProperty.call(st.answers || {}, item.id)
        ? st.answers[item.id] : null;
      var row = { itemId: item.id, chosen: chosen, marked: !!st.marked[item.id] };
      if (st.mode === "study" && st.reasoningRevisions && st.reasoningRevisions[item.id] && st.reasoningEdits[item.id]) {
        row.reasoning = st.reasoningEdits[item.id];
      }
      return row;
    });
    return root.S1.api.flush()
      .then(function () { return root.S1.api.endBlock(st.blockId, responses); })
      .then(function (out) {
        submitting = false;
        setSubmittingUi(false);
        // Always close the active modal on terminal success. This also clears
        // inert if Timeout appeared at the same boundary as a manual submit.
        hide();
        endBlock(out && out.score, out);
        return true;
      })
      .catch(function () {
        submitting = false;
        var current = root.S1.state.get();
        // If a manual submission straddled the zero boundary, timer.js has
        // already fired its one-shot expiry callback. Convert the failed
        // confirmation to the non-dismissible Timeout prompt instead of
        // re-enabling "Return to Block" at zero forever.
        if (current && Number(current.blockSecondsRemaining) <= 0 && activeKind !== "timeout") {
          show("timeout");
        }
        // Keep the blocking confirmation in place at zero and allow a retry;
        // neither mode may pretend the server finalized a request it did not.
        setSubmittingUi(false,
          "The block could not be ended. Your answers remain saved; check the connection and try again.");
        return false;
      });
  }

  function endBlock(score, result) {
    root.S1.timer.stop();
    // The server has ended the block and the answers are in. The record of
    // how the block was taken is sent now, before anything below clears the
    // state that holds it (js/activity.js). It cannot throw.
    if (root.S1.activity) root.S1.activity.ended();
    var currentState = root.S1.state.get();
    var answered = Object.keys(currentState.answers).length;
    var total = root.S1.state.count();
    if (currentState.mode === "exam") {
      document.dispatchEvent(new CustomEvent("s1:examblockended", {
        detail: {
          answered: answered,
          total: total,
          score: null,
          session: result && result.session || null
        }
      }));
      return;
    }
    var main = document.getElementById("MainContainerID");
    var frame = document.getElementById("ElementDisplayFrameID");
    if (frame) frame.hidden = true;
    var labs = document.getElementById("labsPane");
    if (labs) labs.hidden = true;
    var panel = document.getElementById("blockEnded");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "blockEnded";
      main.appendChild(panel);
    }
    panel.hidden = false;
    // A DIVERGENCE, on purpose. The real Step 1 shows nothing at block end —
    // it is pass/fail, reported weeks later. A study tool needs the feedback
    // the exam withholds. Recorded in docs/FINDINGS.md next to Return to
    // Start Screen, so nobody "fixes" it back toward the driver.
    var scoreLine = score
      ? '<p>You answered <strong>' + score.right + ' of ' + score.total + '</strong> correctly.</p>'
      : '<p>Your answers were saved, but the results could not be loaded. ' +
        'Nothing has been lost.</p>';
    var review = score && !root.S1.sample ? reviewAddress(result) : null;
    var summary = review ? summaryAddress(result, currentState.blockId) : null;
    panel.className = review ? "studyBlockResult" : "";
    panel.innerHTML = review ? studyResultMarkup(score, result, review, currentState) :
      '<h1>This block has ended.</h1>' +
      '<p>Answered ' + answered + ' of ' + total + ' items.</p>' +
      scoreLine +
      '<p class="blockEndedActions"><button id="backToStart" type="button">Return to Start Screen</button></p>' +
      answerKeyMarkup(result && result.results);
    // A block that has ended must not be resumable: without clearing the
    // saved session, the next load would restore this finished block instead
    // of offering the launcher, and "you will not be able to revisit the
    // questions" would be false on the very next reload.
    root.S1.state.abandonBlock();
    // Announced rather than called, so this module keeps knowing nothing
    // about screens. js/app.js owns which screen is up and listens for this.
    document.dispatchEvent(new CustomEvent("s1:blockended",
      { detail: { answered: answered, total: total, summary: summary } }));
  }

  // The client holds a block the server does not recognise, or the network is
  // down. SAY SO. Silently showing the launcher reads as "your block was
  // discarded"; silently continuing reads as "this is being graded". Both are
  // worse than an honest message — see docs/FINDINGS.md on checks whose false
  // branch is safe.
  function serverUnreachable() {
    var panel = document.getElementById("serverDown");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "serverDown";
      panel.className = "serverDownPanel";
      panel.setAttribute("role", "alert");
      document.body.appendChild(panel);
    }
    panel.hidden = false;
    panel.innerHTML =
      '<h1>Cannot reach the server.</h1>' +
      '<p>Any answers you have given are saved in this browser. ' +
      'Reload when you are back online — nothing has been lost.</p>';
  }

  var api = {
    COPY: COPY, mount: mount, show: show, hide: hide,
    endBlockKind: endBlockKind, endBlock: endBlock,
    submitCurrentBlock: submitCurrentBlock,
    serverUnreachable: serverUnreachable, helpMarkup: helpMarkup,
    answerKeyMarkup: answerKeyMarkup,
    reviewAddress: reviewAddress, summaryAddress: summaryAddress, studyResultMarkup: studyResultMarkup,
    isOpen: isOpen, isSubmitting: function () { return submitting; },
    activeKind: function () { return activeKind; }
  };
  root.S1 = root.S1 || {};
  root.S1.modals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
