(function (root) {
  "use strict";

  var els = {};
  var sessionClock = null;
  var sessionTransitioning = false;
  var launchStarting = false;

  function refresh(preserveExhibit) {
    var st = S1.state.get(), q = S1.state.current();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    var session = st.examSession || st.session || {};
    var activeBlock = session.block || {};
    var blockNumber = st.blockNumber || activeBlock.index || session.currentBlock || 1;
    var totalBlocks = st.totalBlocks || activeBlock.total || session.totalBlocks || 1;
    S1.header.setCounter(st.currentIndex, S1.state.count(), blockNumber, totalBlocks);
    if (S1.studyLayout) S1.studyLayout.sync();
    // A malformed or unexpectedly empty server payload must not turn into a
    // blank page. S1.state.current() returns undefined in that case, so stop
    // before q.id below and give the reader a useful recovery message.
    if (!q) {
      els.item.innerHTML = '<p class="emptyState">No questions were returned for this block. Reload the exam or try again when the server is available.</p>';
    } else {
      // item.render() replaces the complete item subtree. Pause/close a media
      // viewer before that happens so a detached <audio>/<video> cannot keep
      // playing with no remaining control capable of stopping it.
      var preserveMedia = preserveExhibit === true && els.item.dataset.questionId === q.id &&
        els.item.querySelector("[data-media-host]");
      if (!preserveMedia && S1.media && S1.media.closeActive) S1.media.closeActive(false);
      var itemFeedback = st.mode === "study" && st.feedbackMode === "item";
      S1.item.render(els.item, q, {
        itemFeedback: itemFeedback,
        accountReasoning: !!(st.reasoningRevisions && st.reasoningRevisions[q.id]),
        checkedFeedback: itemFeedback && st.checkedAnswers[q.id],
        checking: itemFeedback && S1.state.answerLocked(q.id),
        preserveMedia: preserveMedia,
        answer: st.answers[q.id],
        marked: !!st.marked[q.id],
        struck: st.strikeouts[q.id] || [],
        strikeoutVisible: st.strikeoutVisible,
        highlights: st.annotations && st.annotations[q.id] || [],
        // The last question's button ends the block (js/item.js).
        last: st.currentIndex === S1.state.count() - 1
      });
    }
    if (S1.footer.setComplete) {
      S1.footer.setComplete(S1.state.count() > 0 && Object.keys(st.answers).length >= S1.state.count());
    }
    if (S1.overviews && S1.overviews.refresh) S1.overviews.refresh();
    S1.state.save();
  }

  // Re-render the rail and persist, WITHOUT rebuilding the item DOM.
  // A full refresh() here would discard any highlighting the user has applied
  // to the stem, and it is unnecessary: the browser has already updated the
  // radio or checkbox that fired the event.
  function syncRail() {
    if (S1.studyLayout) S1.studyLayout.sync();
    var st = S1.state.get();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    if (S1.overviews && S1.overviews.refresh) S1.overviews.refresh();
    S1.state.save();
  }

  function saveReasoning(id, field) {
    var st = S1.state.get();
    if (!st.reasoningRevisions || !st.reasoningRevisions[id]) return;
    S1.state.editReasoning(id, field);
    S1.api.syncReasoning(st.blockId, id);
  }

  function retryReasoning() {
    var st = S1.state.get();
    if (st && st.mode === "study" && st.blockId && st.reasoningEdits) {
      Object.keys(st.reasoningEdits).forEach(function (id) { S1.api.syncReasoning(st.blockId, id); });
    }
  }

  function focusFeedback() {
    var heading = els.item.querySelector("#studyFeedbackHeading");
    if (!heading) return;
    document.getElementById("itemPane").scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  function checkCurrent(id) {
    var st = S1.state.get(), q = S1.state.current();
    if (!q || q.id !== id || st.mode !== "study" || st.feedbackMode !== "item" ||
        !st.answers[id] || S1.state.answerLocked(id)) return;
    var blockId = st.blockId, chosen = st.answers[id];
    var control = els.item.querySelector("#checkAnswer");
    S1.state.setChecking(id, true);
    control.disabled = true;
    control.textContent = "Checking…";
    els.item.querySelectorAll(".ITSMCOptionMarker, .strikeout-btn").forEach(function (option) { option.disabled = true; });
    return S1.api.checkAnswer(blockId, id, chosen).then(function (result) {
      if (S1.state.get() !== st || !st.blockStarted) return;
      if (!result || result.itemId !== id || !S1.state.recordChecked(result)) throw new Error("Invalid answer feedback");
      if (S1.state.current().id === id) {
        refresh(true);
        focusFeedback();
      } else syncRail();
    }).catch(function (error) {
      if (S1.state.get() !== st) return;
      S1.state.setChecking(id, false);
      if (S1.state.current().id !== id || st.checkedAnswers[id]) return;
      refresh(true);
      var message = error.body && error.body.error;
      els.item.querySelector("#studyCheckHint").textContent = typeof message === "string" ? message :
        "Couldn’t confirm your answer. Check again to retrieve your result.";
      els.item.querySelector("#checkAnswer").focus();
    });
  }

  function updateCheckedAnswers() {
    var st = S1.state.get();
    if (!st || st.mode !== "study" || st.feedbackMode !== "item" || !st.blockStarted) return;
    S1.api.activeBlock().then(function (block) {
      if (S1.state.get() !== st || !block || block.blockId !== st.blockId || !block.checkedAnswers) return;
      var q = S1.state.current(), wasChecked = !!st.checkedAnswers[q.id];
      var changed = Object.values(block.checkedAnswers).filter(function (result) {
        return !st.checkedAnswers[result.itemId] && S1.state.recordChecked(result);
      });
      if (!changed.length) return;
      if (!wasChecked && st.checkedAnswers[q.id]) {
        refresh(true);
        focusFeedback();
      } else syncRail();
    }).catch(function () { /* A check or the next resume retrieves the committed result. */ });
  }

  function go(index, focusStem) {
    // Notes (js/notes.js) is position:fixed with no backdrop, so nothing
    // stops the rail/Previous/Next from navigating while it's still open.
    // Flush any pending text to the item it was opened for and close it
    // BEFORE the current item changes, or an edit typed on the old item
    // can silently end up attributed to the new one.
    S1.notes.flush();
    S1.state.goto(index);
    refresh();
    if (S1.studyLayout) S1.studyLayout.closeDisclosure(false);
    if (S1.state.get().feedbackMode === "item" && S1.state.feedbackPaused()) {
      focusFeedback();
    } else if (S1.studyLayout) {
      S1.studyLayout.focusQuestion(focusStem);
    }
    // How the block is taken (js/activity.js): last, and it cannot throw.
    // The sample does not load it.
    if (S1.activity) S1.activity.moved();
  }

  // ---------------------------------------------------------------------
  // Screens
  //
  // The launcher, timed exam shell, and tutorial/break/completion session
  // screen are routed from the server's resumable state. Everything else in
  // this file is wired exactly once — panels mount to document.body and the
  // delegated listeners survive every screen transition — so entering a
  // screen only shows/hides and starts/stops clocks.
  // ---------------------------------------------------------------------

  function bank() { return root.STEP1_QUESTIONS || []; }
  function spec() { return root.STEP1_SPEC; }

  function stopSessionClock() {
    if (sessionClock) { root.clearInterval(sessionClock); sessionClock = null; }
  }

  function clearServerError() {
    var panel = document.getElementById("serverDown");
    if (panel) panel.remove();
  }

  function visible(id) {
    var node = document.getElementById(id);
    return !!(node && !node.hidden);
  }

  function closeTransientTools() {
    if (S1.studyLayout) S1.studyLayout.closeAll();
    // Notes captures the item id at open time, and audio/video keep playing
    // when an ancestor is merely hidden. Every phase change therefore closes
    // tools explicitly before clearing the old block state.
    if (visible("notes") && S1.notes && S1.notes.flush) S1.notes.flush();
    if (visible("calculator") && S1.calculator && S1.calculator.close) S1.calculator.close();
    if (visible("labsPane") && S1.labs && S1.labs.close) S1.labs.close();
    if (S1.overviews && S1.overviews.isOpen && S1.overviews.isOpen()) S1.overviews.closeAll();
    if (S1.media && S1.media.closeActive) S1.media.closeActive(false);
    // The five-minute warning (js/timewarning.js) is drawn over everything
    // else, so a screen that takes the exam over has to take it down here: on
    // its own it would stay above the break screen or Time Expired until its
    // next tick. The driver closes it for the unauthorized break too.
    if (S1.timewarning && S1.timewarning.close) S1.timewarning.close();
    // Help is the one non-blocking surface in the shared modal host. It can be
    // open while Settings or another screen transition is activated, so it
    // belongs in the same teardown as the other floating tools.
    if (S1.modals && S1.modals.isOpen && S1.modals.isOpen() &&
        !(S1.modals.isSubmitting && S1.modals.isSubmitting())) S1.modals.hide();
  }

  function setShellBusy(busy) {
    var main = document.getElementById("mainUI");
    if (!main || !main.setAttribute) return;
    if (busy) {
      main.setAttribute("inert", "");
      main.setAttribute("aria-busy", "true");
    } else {
      if (main.removeAttribute) {
        main.removeAttribute("inert");
        main.removeAttribute("aria-busy");
      }
    }
  }

  function setTerminalChrome(terminal) {
    ["railNav", "InfoPanelFrameID", "ControlPanelFrameID"].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node || !node.setAttribute) return;
      if (terminal) {
        node.setAttribute("inert", "");
        node.setAttribute("aria-hidden", "true");
      } else if (node.removeAttribute) {
        node.removeAttribute("inert");
        node.removeAttribute("aria-hidden");
      }
    });
  }

  // A message on the start screen, above its controls. The start screen is
  // drawn afresh each time it is entered, so nothing has to take this down.
  // `purchaseLink`: the refusal is one that full access lifts and it is on
  // sale, so the message ends with the way to it. /full-access is the
  // purchase itself, one screen and then Stripe; the link is always that
  // fixed path, never an address taken from the server's reply.
  function launchMessage(text, purchaseLink, resumeLink) {
    var launcher = document.getElementById("launcher");
    if (!launcher || !launcher.querySelector) return;
    var message = launcher.querySelector(".launchError");
    if (!message) {
      message = document.createElement("p");
      message.className = "launchError";
      message.setAttribute("role", "alert");
      var sheet = launcher.querySelector(".launchSheet");
      if (sheet) sheet.insertBefore(message, sheet.firstChild);
    }
    message.textContent = text;
    if (purchaseLink) {
      var link = document.createElement("a");
      link.href = "/full-access";
      link.textContent = "Get full access";
      message.appendChild(document.createTextNode(" "));
      message.appendChild(link);
    } else if (resumeLink) {
      var resume = document.createElement("a");
      resume.href = "/exam?start=study";
      resume.textContent = "Resume session";
      message.appendChild(document.createTextNode(" "));
      message.appendChild(resume);
    }
    // The message is at the top of the sheet and the button that was pressed
    // can be a screen below it: Begin Exam is the last control when Study Mode
    // leads. Unseen, it would be a button that did nothing.
    if (message.scrollIntoView) message.scrollIntoView({ block: "nearest" });
  }

  // The server refuses a new block or a new exam day (HTTP 429) once an
  // account has drawn its questions for 24 hours, and says when that lifts.
  // Returns the sentence to show, or null when the failure is anything else.
  // It must not be reported as a lost connection: the connection is fine, and
  // "reload when you are back online" would have the reader reload for hours.
  function limitMessage(error) {
    if (!error || error.status !== 429) return null;
    var detail = error.body || {};
    var text = detail.code === "weekly_allowance"
      ? "You have used this week's study allowance."
      : detail.limit
      ? "This account has reached the limit of " + detail.limit + " questions in 24 hours."
      : "This account has reached its limit of questions for 24 hours.";
    var at = detail.retryAt ? new Date(detail.retryAt) : null;
    if (at && !isNaN(at.getTime())) {
      text += " You can start again after " +
        at.toLocaleString([], { weekday: "long", hour: "numeric", minute: "2-digit" }) + ".";
    }
    return text;
  }

  function setLaunchBusy(busy) {
    launchStarting = !!busy;
    // Disabling the fieldset locks the topic, size and Begin button together.
    // The Begin button keeps its own disabled state for a short unseen pool.
    var studyControls = document.getElementById("studyBlockSettings");
    if (studyControls) studyControls.disabled = !!busy;
    (studyControls ? ["beginExam"] : ["beginBlock", "beginExam"]).forEach(function (id) {
      var button = document.getElementById(id);
      if (button) button.disabled = !!busy;
    });
  }

  function ensureSessionScreen() {
    var screen = document.getElementById("sessionScreen");
    if (screen) return screen;
    screen = document.createElement("main");
    screen.id = "sessionScreen";
    screen.hidden = true;
    screen.addEventListener("click", function (event) {
      var button = event.target.closest && event.target.closest("[data-session-action]");
      if (!button) return;
      var action = button.dataset.sessionAction;
      if (action === "return") {
        S1.state.abandonBlock();
        enterLauncher();
        return;
      }
      if (sessionTransitioning) return;
      button.disabled = true;
      if (action === "resume-block") {
        var current = S1.state.get().examSession;
        sessionTransitioning = true;
        routeExamSession(current, Date.now()).then(function () {
          sessionTransitioning = false;
        }).catch(function () {
          sessionTransitioning = false;
          showSessionFailure(screen, button);
        });
        return;
      }
      transitionSession(action).catch(function () {
        showSessionFailure(screen, button);
      });
    });
    document.body.appendChild(screen);
    return screen;
  }

  function showSessionFailure(screen, priorButton) {
    var button = screen.querySelector("[data-session-action=\"resume-block\"]") || priorButton;
    if (button) button.disabled = false;
    var message = screen.querySelector(".sessionError");
    if (!message) {
      message = document.createElement("p");
      message.className = "sessionError";
      message.setAttribute("role", "alert");
      if (button && button.parentNode) button.parentNode.insertBefore(message, button);
    }
    if (message) {
      message.textContent = "The server could not advance the exam. Your session and timing have been preserved; try again.";
    }
  }

  function sessionSeconds(snapshot, field, receivedAt) {
    var timing = snapshot && snapshot.timing || {};
    var initial = Math.max(0, Number(timing[field] || 0));
    var elapsed = Math.max(0, Math.floor((Date.now() - receivedAt) / 1000));
    return Math.max(0, initial - elapsed);
  }

  function sessionTime(seconds) {
    return S1.footer && S1.footer.fmt ? S1.footer.fmt(seconds) : String(seconds);
  }

  // The two ways off the last screen of an exam day. The day's report is on
  // the dashboard and never on this screen, which shows no score, as on test
  // day. The first is an ordinary link: the browser leaves the exam for it.
  function sessionExits(toDashboard) {
    return '<div class="sessionActions">' +
      '<a class="sessionPrimary" href="/dashboard">' + toDashboard + '</a>' +
      '<button type="button" class="sessionSecondary" data-session-action="return">Return to Start Screen</button></div>';
  }

  // The exam day whose block this page has loaded, by the day's id. A day has
  // a report once it is over and one of its blocks was opened and closed. But
  // a day's clock can run out with the exam closed and no block ever opened,
  // and the server does not tell this page which kind of day it has found. So
  // the last screen says "your report" only for the day whose block this page
  // loaded itself. For any other day it names the dashboard, where the day is
  // listed either way.
  var examDayWithBlock = null;

  function sessionMarkup(snapshot) {
    var phase = snapshot.phase;
    var block = snapshot.block || {};
    var day = sessionTime(snapshot.__daySeconds || 0);
    var phaseTime = sessionTime(snapshot.__phaseSeconds || 0);
    if (phase === "tutorial") {
      return '<div class="sessionSheet sessionTutorial"><p class="sessionEyebrow">Step 1 Exam Simulation</p>' +
        '<h1>Tutorial</h1><p class="sessionLead">Review the controls before the timed examination begins. ' +
        'You may end the tutorial at any time; unused tutorial time is added to your break bank.</p>' +
        '<div class="sessionClockRow"><span>Tutorial Time Remaining <strong data-session-phase-time>' + phaseTime + '</strong></span>' +
        '<span>Day Time Remaining <strong data-session-day-time>' + day + '</strong></span></div>' +
        '<div class="tutorialGrid"><section><h2>Navigate</h2><p>Use Previous, Next, or the Question Status panel to move within a block.</p></section>' +
        '<section><h2>Answer and Review</h2><p>Select one response, mark items for review, right-click to strike out choices, and highlight text.</p></section>' +
        '<section><h2>Reference Tools</h2><p>Lab Values, Notes, Calculator, Exam Overview, and Timing Overview remain available while the clock runs.</p></section>' +
        '<section><h2>Finish a Block</h2><p>End Block is final. When time reaches zero the current response is recorded and the block advances.</p></section></div>' +
        '<button type="button" class="sessionPrimary" data-session-action="finish-tutorial">End Tutorial and Begin Block 1</button></div>';
    }
    if (phase === "break") {
      return '<div class="sessionSheet sessionBreak"><p class="sessionEyebrow">Authorized Break</p>' +
        '<h1>Block ' + Number(block.index || block.completed || 0) + ' of ' + Number(block.total || 14) + ' Complete</h1>' +
        '<p class="sessionLead">The examination is paused between blocks. Starting the next block is final; ' +
        'you cannot return to completed questions.</p>' +
        '<div class="sessionClockRow"><span>Break Time Remaining <strong data-session-phase-time>' + phaseTime + '</strong></span>' +
        '<span>Day Time Remaining <strong data-session-day-time>' + day + '</strong></span></div>' +
        '<button type="button" class="sessionPrimary" data-session-action="end-break">Begin Block ' +
          Number((block.index || block.completed || 0) + 1) + '</button></div>';
    }
    if (phase === "block") {
      return '<div class="sessionSheet sessionBlockRecovery"><p class="sessionEyebrow">Exam Session</p>' +
        '<h1>Block ' + Number(block.index || 1) + ' Is In Progress</h1>' +
        '<p class="sessionLead">The authoritative block clock is running. Reconnect to load the questions.</p>' +
        '<div class="sessionClockRow"><span>Block Time Remaining <strong data-session-phase-time>' + phaseTime + '</strong></span>' +
        '<span>Day Time Remaining <strong data-session-day-time>' + day + '</strong></span></div>' +
        '<button type="button" class="sessionPrimary" data-session-action="resume-block">Load Block ' +
          Number(block.index || 1) + '</button></div>';
    }
    if (phase === "completed") {
      var reported = !!snapshot.sessionId && snapshot.sessionId === examDayWithBlock;
      return '<div class="sessionSheet sessionComplete"><p class="sessionEyebrow">Exam Session</p>' +
        '<h1>Examination Complete</h1><p class="sessionLead">All examination blocks have ended. ' +
        'As on test day, no score is shown here.</p>' +
        '<p class="sessionLead">' +
          (reported ? 'Your report is on your dashboard.' : 'This exam day is on your dashboard.') + '</p>' +
        sessionExits(reported ? 'View your report' : 'Go to your dashboard') + '</div>';
    }
    // A day the server ended early. The block that was open then is not
    // counted, so a day ended in its first block has no report, and nothing
    // here promises one; the dashboard says which it is.
    return '<div class="sessionSheet sessionComplete"><h1>Exam Session Ended</h1>' +
      sessionExits('Go to your dashboard') + '</div>';
  }

  function renderSessionTimes(screen, snapshot, receivedAt) {
    snapshot.__phaseSeconds = sessionSeconds(snapshot, "phaseSecondsRemaining", receivedAt);
    snapshot.__daySeconds = sessionSeconds(snapshot, "daySecondsRemaining", receivedAt);
    var phase = screen.querySelector("[data-session-phase-time]");
    var day = screen.querySelector("[data-session-day-time]");
    if (phase) phase.textContent = sessionTime(snapshot.__phaseSeconds);
    if (day) day.textContent = sessionTime(snapshot.__daySeconds);
    return snapshot.__phaseSeconds;
  }

  function rememberSession(snapshot, receivedAt) {
    S1.state.abandonBlock();
    S1.state.applyExamSnapshot(snapshot, receivedAt);
    S1.state.save();
  }

  function showSession(snapshot, receivedAt) {
    if (S1.studyLayout) S1.studyLayout.setSession("exam");
    receivedAt = receivedAt || Date.now();
    stopSessionClock();
    clearServerError();
    S1.timer.stop();
    closeTransientTools();
    var launcher = document.getElementById("launcher");
    var mainUI = document.getElementById("mainUI");
    if (launcher) launcher.hidden = true;
    if (mainUI) mainUI.hidden = true;
    var screen = ensureSessionScreen();
    rememberSession(snapshot, receivedAt);
    renderSessionTimes(screen, snapshot, receivedAt);
    screen.innerHTML = sessionMarkup(snapshot);
    screen.hidden = false;
    renderSessionTimes(screen, snapshot, receivedAt);
    // The keyboard starts on the screen's first control: its one button, or
    // on the last screen the link to the report.
    var first = screen.querySelector("a[href], button");
    if (first) first.focus();
    if (["tutorial", "break", "block"].indexOf(snapshot.phase) === -1) return;
    sessionClock = root.setInterval(function () {
      var left = renderSessionTimes(screen, snapshot, receivedAt);
      if (left !== 0 || sessionTransitioning) return;
      sessionTransitioning = true;
      S1.api.activeExamSession().then(function (out) {
        if (out && out.session) return routeExamSession(out.session, Date.now());
        enterLauncher();
        return false;
      }).then(function () {
        sessionTransitioning = false;
      }, function () {
        sessionTransitioning = false;
        stopSessionClock();
        showSessionFailure(screen, screen.querySelector("[data-session-action]"));
      });
    }, 1000);
  }

  function prepareExamBlock(block, receivedAt) {
    if (!block || !block.blockId || !Array.isArray(block.items)) {
      throw new Error("exam block payload is incomplete");
    }
    examDayWithBlock = block.session && block.session.sessionId || null;
    S1.state.create(block.items);
    var restored = S1.state.load();
    if (!restored || S1.state.get().blockId !== block.blockId || S1.state.get().mode !== "exam") {
      S1.state.beginExamBlock(block.items, block, receivedAt);
    } else {
      S1.state.applyExamSnapshot(block.session, receivedAt);
    }
    S1.state.setBlockId(block.blockId);
    return block;
  }

  function installExamBlock(block, receivedAt) {
    if ((!block || !block.blockId) && block && block.session) {
      return routeExamSession(block.session, receivedAt);
    }
    prepareExamBlock(block, receivedAt);
    S1.tools.apply(S1.state.get());
    S1.tools.render(document.getElementById("toolsAnchor"));
    enterExam();
  }

  function loadExamBlock(snapshot, receivedAt) {
    return S1.api.createExamBlock(snapshot.sessionId).then(function (block) {
      installExamBlock(block, receivedAt || Date.now());
      return block;
    }).catch(function (error) {
      // The transition may already have committed even if its follow-up block
      // payload fails. Replace any stale tutorial/break controls with a
      // truthful running-block recovery screen.
      showSession(snapshot, receivedAt || Date.now());
      throw error;
    });
  }

  function routeExamSession(snapshot, receivedAt) {
    if (!snapshot) { enterLauncher(); return Promise.resolve(false); }
    if (snapshot.phase === "block") return loadExamBlock(snapshot, receivedAt);
    showSession(snapshot, receivedAt || Date.now());
    return Promise.resolve(true);
  }

  function beginExamSession() {
    return S1.api.startExamSession().then(function (out) {
      if (!out || !out.session) throw new Error("exam session was not returned");
      return routeExamSession(out.session, Date.now());
    });
  }

  function transitionSession(action) {
    if (sessionTransitioning) return Promise.resolve(false);
    var snapshot = S1.state.get().examSession;
    if (!snapshot || !snapshot.sessionId) return Promise.reject(new Error("no active exam session"));
    sessionTransitioning = true;
    var attempted = S1.api.transitionExamSession(snapshot.sessionId, action, snapshot.version)
      .then(function (out) {
        if (!out || !out.session) throw new Error("session transition was not returned");
        return routeExamSession(out.session, Date.now());
      });
    // A lost response is ambiguous: the transition may have committed. Read
    // the current server phase and route it instead of retrying a stale action
    // and version while a hidden block clock runs.
    var recovered = attempted.then(null, function (originalError) {
      return S1.api.activeExamSession().then(function (out) {
        if (!out || !out.session) throw originalError;
        return routeExamSession(out.session, Date.now());
      });
    });
    return recovered.then(function (result) {
      sessionTransitioning = false;
      return result;
    }, function (error) {
        sessionTransitioning = false;
        throw error;
      });
  }

  // A size-only link presets the chooser once. Later visits to the chooser
  // in this document use the most recent size.
  var addressQuery = (root.location && root.location.search) || "";
  var sizeAskedFor = (function () {
    var m = /[?&]size=(10|20|30|40)(?:&|$)/.exec(addressQuery);
    return m ? Number(m[1]) : null;
  })();
  // A link can also say the reader came for a study block: by naming a size,
  // or with /exam?start=study, from the dashboard's "Start a study block".
  // The start screen then leads with Study Mode and puts the keyboard on its
  // button, so the screen confirms what was pressed (js/launcher.js). Unlike
  // the size, this holds for as long as the page is open: back on the start
  // screen after a block, the reader is still someone who came to study.
  var studyAskedFor = sizeAskedFor !== null || /[?&]start=study(?:&|$)/.test(addressQuery);
  var launchParams = new URLSearchParams(addressQuery);
  var hasReportTopic = (launchParams.has("system") || launchParams.has("discipline")) && !S1.sample;
  var reportFocus = null;
  if (hasReportTopic) {
    var topicField = launchParams.has("system") ? "system" : "discipline";
    var topicKey = launchParams.get(topicField);
    var labels = topicField === "system" ? spec().systems : spec().disciplineLabels;
    if (sizeAskedFor === 10 && launchParams.get("start") === "study" &&
        launchParams.getAll("system").length + launchParams.getAll("discipline").length === 1 &&
        Object.hasOwn(labels, topicKey)) {
      reportFocus = {};
      reportFocus[topicField] = topicKey;
    }
  }
  var presetFocus = reportFocus;

  // A plain URL only chooses a size. The dashboard writes a tab-local intent
  // on an actual activation, and the exam consumes it before any network wait.
  function takeQuickStudyIntent() {
    if (S1.sample) return false;
    try {
      var key = "firstpass.quick-study";
      var requested = root.sessionStorage.getItem(key);
      root.sessionStorage.removeItem(key);
      if (hasReportTopic) return !!reportFocus && requested === "/exam/index.html" + addressQuery;
      return requested === "10" && sizeAskedFor === 10 && /[?&]start=study(?:&|$)/.test(addressQuery);
    } catch (error) {
      return false;
    }
  }

  function enterLauncher() {
    if (S1.studyLayout) S1.studyLayout.setSession(null);
    stopSessionClock();
    clearServerError();
    S1.timer.stop();
    closeTransientTools();
    document.getElementById("mainUI").hidden = true;
    var sessionScreen = document.getElementById("sessionScreen");
    if (sessionScreen) sessionScreen.hidden = true;
    var el = document.getElementById("launcher");
    el.hidden = false;
    if (hasReportTopic && !reportFocus) {
      el.innerHTML = '<div class="launchSheet"><p class="launchError" role="alert">This practice link has an unknown topic.</p>' +
        '<a href="/dashboard">Back to your dashboard</a></div>';
      setShellBusy(false);
      return;
    }
    var st = S1.state.get();
    S1.launcher.render(el, spec(), sizeAskedFor || (st && st.blockSize) || S1.launcher.DEFAULT_SIZE,
      { lead: studyAskedFor ? "study" : "exam", presetSize: sizeAskedFor, focus: presetFocus });
    sizeAskedFor = null;
    presetFocus = null;
    setShellBusy(false);
    // Keep the requested mode one Enter away when its action is visible.
    // A stacked chooser should open at its heading rather than jump past the settings.
    var order = studyAskedFor ? ["#beginBlock", "#beginExam"] : ["#beginExam", "#beginBlock"];
    var first = el.querySelector && (el.querySelector(order[0]) || el.querySelector(order[1]));
    if (!first || !first.focus) return;
    var title = el.querySelector(".launchTitle");
    if (!title) { first.focus(); return; } // The public sample has its own launcher.
    el.scrollTop = 0;
    var viewport = el.getBoundingClientRect();
    var action = first.getBoundingClientRect();
    if (action.top >= viewport.top && action.bottom <= viewport.bottom &&
        action.left >= viewport.left && action.right <= viewport.right) {
      first.focus({ preventScroll: true });
    } else {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  function enterExam() {
    stopSessionClock();
    clearServerError();
    closeTransientTools();
    document.getElementById("launcher").hidden = true;
    var sessionScreen = document.getElementById("sessionScreen");
    if (sessionScreen) sessionScreen.hidden = true;
    setShellBusy(false);
    setTerminalChrome(false);
    document.getElementById("mainUI").hidden = false;
    // A previous block may have left its "this block has ended" panel over the
    // item area (js/modals.js). Take it back off before rendering into the
    // frame it covers, or the new block renders underneath it.
    var ended = document.getElementById("blockEnded");
    if (ended) ended.remove();
    var frame = document.getElementById("ElementDisplayFrameID");
    if (frame) frame.hidden = false;
    if (S1.studyLayout) S1.studyLayout.setSession(S1.state.get().mode);
    refresh();
    if (S1.activity) S1.activity.begin();
    var st = S1.state.get();
    S1.footer.setTimes(st.blockSecondsRemaining, st.daySecondsRemaining);
    S1.timer.start(function () {
      if (S1.modals.isSubmitting && S1.modals.isSubmitting()) return;
      S1.modals.show("timeout");
      if (S1.modals.submitCurrentBlock) S1.modals.submitCurrentBlock(true);
    });
    if (st.feedbackMode === "item" && S1.state.feedbackPaused()) { focusFeedback(); return; }
    if (S1.studyLayout && S1.studyLayout.focusQuestion()) return;
    var choice = els.item.querySelector &&
      (els.item.querySelector(".ITSMCOptionMarker:checked") || els.item.querySelector(".ITSMCOptionMarker"));
    if (choice && choice.focus) choice.focus();
  }

  // Build the block for `size` and start it. The subset is apportioned to the
  // published content specification (js/blockplan.js), and the clock is that
  // module's 90 seconds an item — the rate the real exam uses under both of
  // its published formats.
  function begin(size, focus, feedbackMode) {
    return S1.api.createBlock(size, focus, feedbackMode).then(function (block) {
      // A stale dashboard can open an exam day already running in another tab.
      // The server returns its existing block before considering a new one.
      if (block && block.mode === "exam" && block.session) return installExamBlock(block, Date.now());
      if (!block || !block.blockId || !Array.isArray(block.items)) throw new Error("study block was not returned");
      presetFocus = null;
      S1.state.beginBlock(block.items, block.seconds, block.blockId);
      if (S1.state.installReasoning) { S1.state.installReasoning(block); retryReasoning(); }
      if (block.feedbackMode === "item" || S1.state.get().feedbackMode === "item") S1.state.installStudyFeedback(block);
      // beginBlock() carries theme/zoom/strikeout across, but the menu's own
      // rendered state (which row is ticked) is rebuilt from state, so it has
      // to be re-applied against the state that now exists.
      S1.tools.apply(S1.state.get());
      S1.tools.render(document.getElementById("toolsAnchor"));
      enterExam();
    });
  }

  // The server identifies the active exam session or study block. Its ID and
  // questions identify any matching work in this browser. An unreachable
  // server must never be mistaken for an account with no active work.
  function resume() {
    function install(block) {
      if (block && block.session) {
        var snapshot = block.session;
        if (snapshot.phase !== "block") return { kind: "session", session: snapshot };
        if (!block.blockId) return S1.api.createExamBlock(snapshot.sessionId).then(function (started) {
          if (!started || (!started.blockId && started.session && started.session.phase === "block")) {
            throw new Error("Exam block was not returned");
          }
          return install(started);
        });
        prepareExamBlock(block, Date.now());
        return { kind: "exam" };
      }
      if (!block || !block.blockId) return false;
      S1.state.beginBlock(block.items, block.seconds, block.blockId);
      if (S1.state.installReasoning) { S1.state.installReasoning(block); retryReasoning(); }
      if (block.feedbackMode === "item" || S1.state.get().feedbackMode === "item") S1.state.installStudyFeedback(block);
      return { kind: "study" };
    }
    if (S1.api.resumeWork) return S1.api.resumeWork().then(install).catch(function () { return "unreachable"; });
    // The public sample keeps its own local adapter.
    var sessionRequest = S1.api.activeExamSession ? S1.api.activeExamSession() : Promise.resolve({});
    return sessionRequest.then(function (result) {
      return result && result.session ? install(result) : S1.api.activeBlock().then(install);
    }).catch(function () { return "unreachable"; });
  }

  function openResumed(resumable) {
    if (resumable.kind === "session") return routeExamSession(resumable.session, Date.now());
    enterExam();
    return true;
  }

  function startStudy(size, quick, focus, feedbackMode) {
    if (launchStarting) return Promise.resolve(false);
    setLaunchBusy(true);
    return begin(size, focus, feedbackMode).catch(function (error) {
      var detail = error && error.body || {};
      var limit = limitMessage(error);
      var purchase = detail.code === "weekly_allowance" && detail.pricing === "/pricing";
      if (focus && (detail.code === "insufficient_unseen" || detail.code === "active_block")) {
        if (quick) enterLauncher();
        if (detail.code === "active_block") launchMessage("You already have a session in progress.", false, true);
        else if (!quick) document.getElementById("studyBlockSettings").dispatchEvent(new CustomEvent("s1:refreshcounts"));
        return false;
      }
      if (!quick) {
        if (limit) launchMessage(limit, purchase);
        else S1.modals.serverUnreachable();
        return false;
      }
      // A lost POST response can hide a committed block. Read the active
      // session once before offering a retry without issuing another POST.
      return resume().then(function (saved) {
        if (saved && saved.kind && !focus) return openResumed(saved);
        enterLauncher();
        if (saved && saved.kind) {
          launchMessage("You already have a session in progress.", false, true);
          return false;
        }
        launchMessage(limit || "Couldn’t open your study block. Check your connection and try again.", purchase);
        return false;
      });
    }).finally(function () { setLaunchBusy(false); });
  }

  function boot(resumable, quick) {
    // The launcher and exam-day tutorial need a state before any item exists.
    if (!S1.state.get()) S1.state.create([]);
    S1.header.render(document.getElementById("InfoPanelFrameID"));
    S1.footer.render(document.getElementById("ControlPanelFrameID"));

    // The Settings gear (js/header.js) already owns aria-haspopup/
    // aria-expanded/aria-controls="tools-menu1"; this anchor is where the
    // menu itself, built by js/tools.js, actually lives in the DOM.
    var toolsAnchor = document.createElement("div");
    toolsAnchor.id = "toolsAnchor";
    toolsAnchor.style.position = "absolute";
    toolsAnchor.style.right = "20px";
    toolsAnchor.style.top = "47px";
    document.getElementById("InfoPanelFrameID").appendChild(toolsAnchor);
    S1.tools.render(toolsAnchor);
    S1.tools.apply(S1.state.get());

    var toolsBtn = document.getElementById("Tools");

    function closeToolsMenu() {
      var menu = document.getElementById("tools-menu1");
      if (menu) {
        menu.hidden = true;
        menu.querySelectorAll(".tools-menu__overlay").forEach(function (m) { m.hidden = true; });
        menu.querySelectorAll('[aria-expanded="true"]').forEach(function (m) {
          m.setAttribute("aria-expanded", "false");
        });
      }
      toolsBtn.setAttribute("aria-expanded", "false");
      toolsBtn.classList.toggle("open", false);
    }

    if (S1.studyLayout) S1.studyLayout.mount(closeToolsMenu);
    function focusSettings() {
      var trigger = S1.studyLayout ? S1.studyLayout.toolTrigger(toolsBtn) : toolsBtn;
      if (trigger.focus) trigger.focus();
    }

    toolsBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var menu = document.getElementById("tools-menu1");
      var opening = menu.hidden;
      closeToolsMenu();
      if (opening) {
        menu.hidden = false;
        toolsBtn.setAttribute("aria-expanded", "true");
        toolsBtn.classList.toggle("open", true);
        var first = menu.querySelector(':scope > .tools-menu__item');
        if (first) first.focus();
      }
    });
    document.addEventListener("click", closeToolsMenu);

    // Delegated on toolsAnchor (which persists) rather than on #tools-menu1
    // itself, which S1.tools.render() replaces wholesale on every zoom/
    // theme change — a listener bound to the old menu node would go dead
    // the moment that render() call swaps it out from under it.
    toolsAnchor.addEventListener("click", function (e) {
      e.stopPropagation();
      var li = e.target.closest(".tools-menu__item");
      if (!li) return;
      if (li.dataset.submenu) {
        var s = li.querySelector(".tools-menu__overlay");
        var opening = s && s.hidden;
        var top = li.parentElement;
        if (top) top.querySelectorAll(':scope > .tools-menu__item > .tools-menu__overlay').forEach(function (m) {
          m.hidden = true;
          if (m.parentElement) m.parentElement.setAttribute("aria-expanded", "false");
        });
        if (s && opening) {
          s.hidden = false;
          li.setAttribute("aria-expanded", "true");
          var child = s.querySelector('.tools-menu__item');
          if (child) child.focus();
        }
        return;
      }
      if (li.dataset.action === "help") {
        closeToolsMenu();
        // show() records the currently focused node for restoration. Point it
        // at the durable Settings trigger, not the menu item we just hid.
        focusSettings();
        S1.modals.show("help");
        return;
      }
      if (li.dataset.action === "restart") {
        if (launchStarting) return;
        closeToolsMenu();
        // Abandoning a block discards it, exactly as ending one does: leaving
        // the saved session behind would make the launcher's next Begin race
        // with a resume of the block just walked away from. abandonBlock()
        // rather than reset() so the reader's theme/zoom survive — changing
        // your mind about block length is not a request to undo Settings.
        var stAb = S1.state.get();
        // Close item-bound state before the server request, but do not discard
        // the block locally until the server has confirmed the abandonment.
        closeTransientTools();
        setLaunchBusy(true);
        setShellBusy(true);
        var abandon = stAb.blockId
          ? Promise.resolve().then(function () { return S1.api.abandonBlock(stAb.blockId); })
          : Promise.resolve();
        abandon.then(function () {
          S1.state.abandonBlock();
          enterLauncher();
          setLaunchBusy(false);
        }).catch(function () {
          setShellBusy(false);
          setLaunchBusy(false);
          focusSettings();
          S1.modals.serverUnreachable();
        });
        return;
      }
      if (li.dataset.action === "zoom") S1.tools.setZoom(li.dataset.value);
      if (li.dataset.action === "theme") S1.tools.setTheme(li.dataset.value);
      if (li.dataset.action === "strikeout") S1.tools.toggleStrikeout();
      S1.tools.render(toolsAnchor);
      closeToolsMenu();
      focusSettings();
      refresh();
    });

    toolsAnchor.addEventListener("keydown", function (e) {
      var current = e.target.closest && e.target.closest('.tools-menu__item');
      if (!current) return;
      var menu = current.parentElement;
      var siblings = menu ? Array.prototype.filter.call(menu.children, function (n) {
        return n.classList && n.classList.contains('tools-menu__item');
      }) : [];
      var index = siblings.indexOf(current), next;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        next = e.key === "ArrowDown" ? index + 1 : index - 1;
        siblings[(next + siblings.length) % siblings.length].focus();
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        siblings[e.key === "Home" ? 0 : siblings.length - 1].focus();
      } else if (e.key === "ArrowRight" && current.dataset.submenu) {
        e.preventDefault(); current.click();
      } else if (e.key === "ArrowLeft" && menu && menu !== document.getElementById("tools-menu1")) {
        e.preventDefault();
        menu.hidden = true;
        if (menu.parentElement) {
          menu.parentElement.setAttribute("aria-expanded", "false");
          menu.parentElement.focus();
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault(); current.click();
      } else if (e.key === "Escape") {
        e.preventDefault(); closeToolsMenu(); focusSettings();
      }
    });

    document.getElementById("Previous").addEventListener("click", function () {
      go(S1.state.get().currentIndex - 1);
    });
    document.getElementById("Next").addEventListener("click", function () {
      go(S1.state.get().currentIndex + 1);
    });

    els.rail.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-index]");
      // Enter/Space activates the rail through a zero-detail click. rail.js
      // returns focus to its replacement row for continued keyboard navigation.
      if (li) go(Number(li.dataset.index), e.detail > 0);
    });

    // One option row's strikeout, repainted from state IN PLACE. Never
    // refresh(): rebuilding the item drops stem highlights and scroll position.
    function paintStrike(id, letter) {
      var row = Array.prototype.find.call(
        els.item.querySelectorAll('.its-item-tr'),
        function (el) { return el.dataset.letter === letter; });
      if (!row) return;
      var on = S1.state.isStruck(id, letter);
      row.classList.toggle("struck", on);
      var btn = row.querySelector(".strikeout-btn");
      if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    }

    document.addEventListener("s1:checkanswer", function (e) { return checkCurrent(e.detail.id); });
    document.addEventListener("s1:answer", function (e) {
      if (S1.state.get().feedbackMode === "item") {
        if (S1.state.answerLocked(e.detail.id)) return;
        var check = els.item.querySelector("#checkAnswer");
        if (check) check.disabled = false;
      }
      S1.state.setAnswer(e.detail.id, e.detail.letter);
      // Choosing a struck-out option removes its strikeout (js/state.js).
      paintStrike(e.detail.id, e.detail.letter);
      syncRail();
      var st = S1.state.get();
      if (st.blockId) S1.api.syncResponse(st.blockId, e.detail.id, { chosen: e.detail.letter }, st.mode === "exam");
      // ⚠️ AFTER the answer has been handed to be saved, never before it: the
      // record of how the block is taken is not allowed to stand between a
      // student and their answer (test/activity-flow.test.mjs).
      if (S1.activity) S1.activity.answered(e.detail.id, e.detail.letter);
    });
    document.addEventListener("s1:mark", function (e) {
      S1.state.toggleMark(e.detail.id); syncRail();
      var st = S1.state.get();
      if (st.blockId) S1.api.syncResponse(st.blockId, e.detail.id, { marked: !!st.marked[e.detail.id] }, st.mode === "exam");
      if (S1.activity) S1.activity.marked(e.detail.id, !!st.marked[e.detail.id]);
    });
    document.addEventListener("s1:annotations", function (e) {
      if (!e.detail) return;
      S1.state.setAnnotations(e.detail.id, e.detail.highlights);
      saveReasoning(e.detail.id, "highlights");
      S1.state.save();
    });
    document.addEventListener("s1:strike", function (e) {
      S1.state.toggleStrikeout(e.detail.id, e.detail.letter);
      paintStrike(e.detail.id, e.detail.letter);
      syncRail();
    });
    document.addEventListener("s1:next", function () {
      go(S1.state.get().currentIndex + 1);
    });
    // The last question's own button. It asks the question the footer's End
    // Block asks, and ends nothing until that is answered.
    document.addEventListener("s1:endblock", function () {
      S1.modals.show(S1.modals.endBlockKind());
    });

    // Individual letter keys are exam-level shortcuts. The item module also
    // handles events that originate inside its own DOM; this fallback covers
    // body/stem focus without firing twice after the item handler prevents the
    // bubbling event.
    document.addEventListener("keydown", function (event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      var main = document.getElementById("mainUI");
      if (!main || main.hidden || (S1.modals.isOpen && S1.modals.isOpen())) return;
      var frame = document.getElementById("ElementDisplayFrameID");
      var currentQuestion = S1.state.current();
      if (!frame || frame.hidden || !currentQuestion) return;
      var target = event.target;
      if (target && target.closest && target.closest(
        "input, textarea, select, button, [contenteditable=true], [role=menu], .dialog, #labsPane, .study-questions-open #railNav, .overviewContainer")) return;
      var key = String(event.key || "").toUpperCase();
      if (!/^[A-Z]$/.test(key)) return;
      var radio = Array.prototype.find.call(els.item.querySelectorAll(".ITSMCOptionMarker"),
        function (candidate) { return String(candidate.value).toUpperCase() === key; });
      if (!radio || radio.disabled) return;
      if (!radio.checked) {
        radio.checked = true;
        els.item.dispatchEvent(new CustomEvent("s1:answer", {
          detail: { id: currentQuestion.id, letter: radio.value }, bubbles: true
        }));
      }
      radio.focus();
      event.preventDefault();
    });

    S1.annotate.enable(els.item);

    S1.notes.mount();
    document.getElementById("Note").addEventListener("click", S1.notes.toggle);

    S1.calculator.mount();
    document.getElementById("Calculator").addEventListener("click", S1.calculator.toggle);

    if (S1.overviews) {
      S1.overviews.mount();
      var infoButton = document.getElementById("TestInfoDiv");
      var clockButton = document.getElementById("Clock");
      if (infoButton) infoButton.addEventListener("click", function () {
        S1.overviews.toggleExam(infoButton);
        infoButton.setAttribute("aria-expanded", S1.overviews.isOpen() ? "true" : "false");
      });
      if (clockButton) clockButton.addEventListener("click", function () {
        S1.overviews.toggleTime(clockButton);
        clockButton.setAttribute("aria-expanded", S1.overviews.isOpen() ? "true" : "false");
      });
      if (infoButton) infoButton.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); infoButton.click(); }
      });
    }

    S1.labs.mount();
    document.getElementById("LabValues").addEventListener("click", S1.labs.toggle);

    S1.modals.mount();
    document.getElementById("EndBlock").addEventListener("click", function () {
      S1.modals.show(S1.modals.endBlockKind());
    });
    document.getElementById("Lock").addEventListener("click", function () {
      S1.modals.show("lock");
    });
    // Off in Study Mode and on in Exam Mode (js/state.js): an always-on blur
    // trap would make ordinary study hostile on a second monitor, while a
    // full exam simulation should reproduce the driver's unauthorized-break
    // guard. This matches the driver's own
    // documented Lock/unauthorized-break semantics (reference/itd-dom.
    // html:245 — leaving the exam without using Lock is what this guards
    // against). `root`, not the bare `window` global, both because that is
    // this file's own established convention (every other root.* access in
    // this IIFE goes through the closure parameter) and because it is what
    // test/unit/app.test.mjs can stub without a real browser `window`.
    root.addEventListener("blur", function () {
      if (S1.state.get().strictProctoring && !(S1.modals.isOpen && S1.modals.isOpen())) {
        S1.modals.show("unauthorizedbreak");
        // The break screen takes the place of an inactivity warning that was
        // counting down to it: take the warning down now, not a tick later.
        if (S1.inactivity) S1.inactivity.activity();
      }
    });
    // The inactivity timeout (js/inactivity.js): the second way into the
    // unauthorized break, and the only one the driver itself has. Its box is
    // mounted here; js/timer.js runs it with the block clock.
    if (S1.inactivity) S1.inactivity.mount();
    // The five-minute warnings (js/timewarning.js), run by the same clock.
    // AFTER the inactivity box, and the order matters twice. The later box in
    // the page is the one on top when both are up. And the dialog stops every
    // key for the listeners added after its own, so the inactivity listener,
    // added before it, still counts a key pressed at the dialog as activity.
    if (S1.timewarning) S1.timewarning.mount();

    document.addEventListener("s1:begin", function (e) {
      return startStudy(e.detail.size, false, e.detail.focus, e.detail.feedbackMode);
    });

    document.addEventListener("s1:beginexam", function () {
      if (launchStarting) return Promise.resolve(false);
      setLaunchBusy(true);
      return beginExamSession().then(function (out) {
        setLaunchBusy(false);
        return out;
      }).catch(function (error) {
        setLaunchBusy(false);
        if (error && error.status === 402 && error.body && error.body.code === "plan") {
          var offersAvailable = error.body.pricing === "/pricing";
          launchMessage(offersAvailable
            ? "A full exam day includes all fourteen blocks and its report. Full access opens the whole day."
            : "Full exam days require full access. New purchases are paused. You can still use study blocks within your allowance.", offersAvailable);
        } else {
          launchMessage(limitMessage(error) ||
            "The exam session could not start. Check the connection and try again.");
        }
      });
    });

    // Flush before the tab goes away, so a block left mid-answer is not lost.
    root.addEventListener("online", retryReasoning);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") { updateCheckedAnswers(); return; }
      if (document.visibilityState !== "hidden") return;
      S1.api.flush();
      retryReasoning();
      // After the answers, and on a path of its own: flush() neither sends
      // this nor waits for it.
      if (S1.activity) S1.activity.hidden();
    });

    // Replace the finished exam screen with the owner's saved results. Back
    // from a question and Reload both return to the receipt without grading
    // again. A sample or an older grade response uses its local result panel.
    document.addEventListener("s1:blockended", function (event) {
      if (S1.studyLayout) S1.studyLayout.setSession(null);
      closeTransientTools();
      var back = document.getElementById("backToStart");
      if (back) back.addEventListener("click", enterLauncher);
      // "You will not be able to revisit the questions" — so the rail must
      // stop offering them. Without this its rows stay live over a block that
      // no longer exists in state.
      S1.rail.render(els.rail, [], -1);
      setTerminalChrome(true);
      if (event.detail && event.detail.summary) {
        root.location.replace(event.detail.summary);
        return;
      }
      var nextAction = document.getElementById("reviewBlock") || back;
      if (nextAction && nextAction.focus) nextAction.focus({ preventScroll: true });
    });

    document.addEventListener("s1:examblockended", function (event) {
      S1.rail.render(els.rail, [], -1);
      closeTransientTools();
      S1.state.abandonBlock();
      var snapshot = event.detail && event.detail.session;
      var next = snapshot ? Promise.resolve({ session: snapshot }) : S1.api.activeExamSession();
      next.then(function (out) {
        if (out && out.session) return routeExamSession(out.session, Date.now());
        enterLauncher();
      }).catch(function () {
        S1.modals.serverUnreachable();
      });
    });

    // After every listener above, so that its own listeners on the Lab
    // Values and Calculator buttons run after the ones that open them.
    if (S1.activity) S1.activity.start();

    if (quick) return startStudy(10, true, reportFocus);
    if (resumable && resumable.kind) return openResumed(resumable);
    enterLauncher();
    if (resumable === "unreachable") S1.modals.serverUnreachable();
  }

  function start() {
    // An agent speculatively rendering the link has not activated it yet.
    if (document.prerendering) {
      document.addEventListener("prerenderingchange", start, { once: true });
      return;
    }
    els.rail = document.getElementById("leftnav");
    els.item = document.getElementById("itemBody");

    var quick = takeQuickStudyIntent();
    if (quick) {
      var launcher = document.getElementById("launcher");
      launcher.innerHTML = '<p class="quickStudyLoading" role="status">Opening your study block…</p>';
      launcher.hidden = false;
      // The Study POST already resumes existing blocks. Only a failed POST
      // needs a follow-up read (e.g. an exam break or a lost start response).
      return boot(null, true);
    }
    return resume().then(function (resumable) {
      return boot(resumable, false);
    });
  }

  var api = {
    start: start, refresh: refresh, syncRail: syncRail, saveReasoning: saveReasoning, go: go,
    begin: begin, beginExamSession: beginExamSession,
    enterLauncher: enterLauncher, enterExam: enterExam,
    routeExamSession: routeExamSession, transitionSession: transitionSession,
    resume: resume, closeTransientTools: closeTransientTools
  };
  root.S1 = root.S1 || {};
  root.S1.app = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
