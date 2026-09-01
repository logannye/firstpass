(function (root) {
  "use strict";

  // ---- copy + chrome per modal kind ----
  //
  // Every modal reuses css/panels.css's shared `.dialog` chrome (#d6dcec
  // ground, 3px solid var(--chrome) border, 5px radius — measured in Task
  // 12, reference/itd-inline.css:2384-2389) rather than the driver's
  // separate white/black `.alert.modal-dialog-container` family. That is a
  // disclosed simplification: the real driver renders End Block/Time
  // Expired as a *different* visual system (reference/itd-inline.css:2377-
  // 2389 — 1px black border, white background) from Notes/Calculator/Help's
  // `.dialog`. Building a second chrome for five modals, most of which have
  // no captured screenshot to validate against, would be inventing pixels
  // no reference confirms. Reusing the one chrome that IS measured keeps
  // every visible pixel here traceable to something real. `headClass` below
  // still reproduces the driver's own per-kind HANDLE colour, which *is*
  // independently measured for each kind that has one.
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
      body: "Use Previous and Next, or click a number in the left panel, " +
            "to move between items. Mark Question flags an item for " +
            "review. The strikeout control removes an option from " +
            "consideration; Notes attaches a note to the current item. " +
            "Lab Values and Calculator open their own panels. Settings " +
            "changes text size, colour theme, and whether strikeout marks " +
            "are shown.",
      buttons: [{ label: "Close", action: "close", cls: "yesBtn" }]
    }
  };

  var el = null;

  // "complete" once every item has an answer recorded, "incomplete"
  // otherwise — compared against the question count, not against any
  // particular id, so it works unchanged whether the block has 3 items or
  // the reference's 20.
  function endBlockKind() {
    var st = root.S1.state.get(), n = root.S1.state.count();
    return Object.keys(st.answers).length >= n ? "complete" : "incomplete";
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
      if (!b) return;
      if (b.dataset.action === "close") hide();
      else if (b.dataset.action === "end") {
        hide();
        // Capture the id BEFORE endBlock() runs: it calls state.abandonBlock(),
        // which clears blockId.
        var st = root.S1.state.get();
        if (!st.blockId) { endBlock(null); return; }
        root.S1.api.flush()
          .then(function () { return root.S1.api.endBlock(st.blockId); })
          .then(function (out) { endBlock(out && out.score); })
          .catch(function () { endBlock(null); });
      }
    });
  }

  function show(kind) {
    var c = COPY[kind];
    if (!c || !el) return;
    var icons = root.S1.icons;
    el.className = "dialog" +
      (c.headClass ? " " + c.headClass : "") +
      (c.center ? " center" : "") +
      (c.fullscreen ? " fullscreen" : "");
    el.innerHTML =
      (c.fullscreen ? "" :
        '<div class="handle"><h2>' + c.title + '</h2>' +
        (c.closable ?
          '<button type="button" class="closeButton" data-action="close" title="Close">' +
            (icons ? icons.svg("x") : "×") +
          '</button>' : "") +
        '</div>') +
      '<div class="modal-dialog">' +
        (c.fullscreen ?
          '<h1 class="breakTitle">' + c.title + '</h1>' +
          '<p class="breakWarn">' + c.warn + '</p>' : "") +
        '<p>' + c.body + '</p>' +
        '<div class="modalButtons">' +
          c.buttons.map(function (b) {
            return '<button type="button" class="' + (b.cls || "") +
              '" data-action="' + b.action + '">' + b.label + '</button>';
          }).join("") +
        '</div>' +
      '</div>';
    el.hidden = false;
    var first = el.querySelector("button");
    if (first) first.focus();
  }

  function hide() { if (el) el.hidden = true; }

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
  function endBlock(score) {
    root.S1.timer.stop();
    var answered = Object.keys(root.S1.state.get().answers).length;
    var total = root.S1.state.count();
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
    panel.innerHTML =
      '<h1>This block has ended.</h1>' +
      '<p>Answered ' + answered + ' of ' + total + ' items.</p>' +
      scoreLine +
      '<p><button id="backToStart" type="button">Return to Start Screen</button></p>';
    // A block that has ended must not be resumable: without clearing the
    // saved session, the next load would restore this finished block instead
    // of offering the launcher, and "you will not be able to revisit the
    // questions" would be false on the very next reload.
    root.S1.state.abandonBlock();
    // Announced rather than called, so this module keeps knowing nothing
    // about screens. js/app.js owns which screen is up and listens for this.
    document.dispatchEvent(new CustomEvent("s1:blockended",
      { detail: { answered: answered, total: total } }));
  }

  // The client holds a block the server does not recognise, or the network is
  // down. SAY SO. Silently showing the launcher reads as "your block was
  // discarded"; silently continuing reads as "this is being graded". Both are
  // worse than an honest message — see docs/FINDINGS.md on checks whose false
  // branch is safe.
  function serverUnreachable() {
    var main = document.getElementById("MainContainerID");
    if (!main) return;
    var panel = document.getElementById("serverDown");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "serverDown";
      main.appendChild(panel);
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
    serverUnreachable: serverUnreachable
  };
  root.S1 = root.S1 || {};
  root.S1.modals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
