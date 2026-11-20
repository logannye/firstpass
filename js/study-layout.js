(function (root) {
  "use strict";

  var viewport;
  var openDisclosure;
  var closeSettings;

  function node(id) { return document.getElementById(id); }

  function compact() {
    return !!viewport && viewport.matches && document.documentElement.classList.contains("study-session");
  }

  function closeDisclosure(returnFocus) {
    if (!openDisclosure) return;
    var prior = openDisclosure;
    openDisclosure = null;
    document.documentElement.classList.remove(prior.className);
    prior.trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) prior.trigger.focus();
  }

  function closeAll() {
    closeDisclosure(false);
    if (closeSettings) closeSettings();
  }

  function setSession(mode) {
    if (!viewport) return;
    closeAll();
    document.documentElement.classList.toggle("study-session", mode === "study");
    // Full exam-day rehearsal retains the original desktop-sized layout
    // viewport on a phone. The launcher, Study and results use device width.
    var meta = node("studyViewport");
    if (mode === "exam") meta.removeAttribute("content");
    else meta.setAttribute("content", "width=device-width, initial-scale=1");
  }

  function closeCompactPanels() {
    // In the compact layout Labs occupies the question pane. A navigation
    // action must uncover the destination question and its reading focus.
    if (!compact()) return;
    if (!node("labsPane").hidden) root.S1.labs.close();
    if (!node("calculator").hidden) root.S1.calculator.close();
    if (!node("notes").hidden) root.S1.notes.flush();
  }

  function toggleDisclosure(group) {
    if (!compact()) return;
    if (openDisclosure === group) { closeDisclosure(true); return; }
    closeAll();
    closeCompactPanels();
    openDisclosure = group;
    document.documentElement.classList.add(group.className);
    group.trigger.setAttribute("aria-expanded", "true");
    var first = group.panel.querySelector(group.initialFocus);
    if (first) first.focus();
  }

  function sync() {
    if (!viewport) return;
    var state = root.S1.state.get(), question = root.S1.state.current();
    var count = root.S1.state.count();
    node("studyQuestionLabel").textContent = "Question " + (state.currentIndex + 1) + " of " + count;
    node("studyPrevious").disabled = !question || state.currentIndex === 0;
    node("studyNext").disabled = !question;
    node("studyMark").disabled = !question;
    node("studyNext").textContent = state.currentIndex === count - 1 ? "End block" : "Next";
    var marked = !!(question && state.marked[question.id]);
    node("studyMark").setAttribute("aria-pressed", String(marked));
    node("studyMarkLabel").textContent = marked ? "Marked" : "Mark";
  }

  // The timer module calls footer.setTimes for every tick, including restore.
  // Reading its formatted value keeps this presentation on the block clock.
  function setTime(value, finalMinute) {
    if (!viewport) return;
    node("studyClock").textContent = value;
    node("studyTime").classList.toggle("bwarning", finalMinute);
  }

  function focusQuestion(focusOnDesktop, options) {
    if (!viewport || !document.documentElement.classList.contains("study-session")) return false;
    var onPhone = viewport.matches;
    if (!onPhone && focusOnDesktop === false) return false;
    closeCompactPanels();
    var stem = node("itemBody").querySelector(".ITSStemText");
    if (!stem) return false;
    stem.tabIndex = -1;
    stem.setAttribute("role", "region");
    if (onPhone) stem.setAttribute("aria-labelledby", "studyQuestionLabel");
    else stem.setAttribute("aria-label", "Question " + (root.S1.state.get().currentIndex + 1) + " of " + root.S1.state.count());
    if (!options || !options.preserveScroll) node("itemPane").scrollTop = 0;
    stem.focus({ preventScroll: true });
    return true;
  }

  // Lab, note, calculator and settings triggers are inside a collapsed
  // disclosure on phones. Their dialogs must restore a visible target.
  function toolTrigger(original) {
    return compact() ? node("studyTools") : original;
  }

  function mount(closeSettingsMenu) {
    if (root.S1.sample || viewport) return;
    viewport = root.matchMedia("(max-width: 1023px)");
    closeSettings = closeSettingsMenu;
    var icons = root.S1.icons;
    node("InfoPanelFrameID").insertAdjacentHTML("afterbegin",
      '<div class="study-bar">' +
        '<button type="button" id="studyQuestions" aria-controls="railNav" aria-expanded="false">' +
          '<span id="studyQuestionLabel"></span>' + icons.svg("caret-down-fill") + '</button>' +
        '<span id="studyTime" role="timer" aria-label="Block time remaining"><span id="studyClock"></span> left</span>' +
        '<button type="button" id="studyTools" aria-controls="TopControlPanelFrameID" aria-expanded="false">Tools</button>' +
      '</div>');
    node("TopControlPanelFrameID").insertAdjacentHTML("beforeend",
      '<button class="study-tool-extra" type="button" id="studyLock">Lock screen</button>' +
      '<button class="study-tool-extra" type="button" id="studyEnd">End block</button>');
    node("ControlPanelFrameID").insertAdjacentHTML("beforeend",
      '<div class="study-actions">' +
        '<button type="button" id="studyPrevious">Previous</button>' +
        '<button type="button" id="studyMark" aria-pressed="false">' + icons.svg("flag-fill") +
          '<span id="studyMarkLabel">Mark</span></button>' +
        '<button type="button" id="studyNext">Next</button>' +
      '</div>');

    var questions = { trigger: node("studyQuestions"), panel: node("railNav"),
      className: "study-questions-open", initialFocus: '[aria-current="true"]' };
    var tools = { trigger: node("studyTools"), panel: node("TopControlPanelFrameID"),
      className: "study-tools-open", initialFocus: "#LabValues" };
    var disclosures = [questions, tools];
    disclosures.forEach(function (group) {
      group.trigger.addEventListener("click", function () { toggleDisclosure(group); });
    });
    tools.panel.addEventListener("click", function (event) {
      if (openDisclosure === tools && event.target.closest("button")) closeDisclosure(true);
    }, true);

    node("studyPrevious").addEventListener("click", function () { node("Previous").click(); });
    node("studyNext").addEventListener("click", function () {
      node("studyNext").focus();
      node("ProceedBtn").click();
    });
    node("studyMark").addEventListener("click", function () { node("markBtn").click(); });
    node("studyLock").addEventListener("click", function () { node("Lock").click(); });
    node("studyEnd").addEventListener("click", function () { node("EndBlock").click(); });

    node("itemPane").addEventListener("focusin", function (event) {
      if (viewport.matches || !event.target.matches(".ITSMCOptionMarker:focus-visible, .strikeout-btn:focus-visible")) return;
      var matrix = event.target.closest("html.study-session .s1-option-grid");
      if (!matrix) return;
      // Native focus scrolling considers a control underneath a sticky header
      // visible. Reveal its row using the height of the actual wrapped labels.
      var rowTop = event.target.closest(".its-item-tr").getBoundingClientRect().top;
      var covered = matrix.querySelector(".s1-option-head").getBoundingClientRect().bottom - rowTop;
      if (covered > 0) event.currentTarget.scrollTop -= Math.ceil(covered);
    });

    function dismissOutside(event) {
      if (openDisclosure && !openDisclosure.panel.contains(event.target) &&
          !openDisclosure.trigger.contains(event.target)) closeDisclosure(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.keyCode === 229 || !compact()) return;
      if (openDisclosure) { event.preventDefault(); closeDisclosure(true); }
    });
    viewport.addEventListener("change", function () {
      var focused = document.activeElement;
      var group = disclosures.find(function (item) {
        return item.trigger === focused || item.panel.contains(focused);
      });
      closeAll();
      if (!document.documentElement.classList.contains("study-session")) return;
      if (group) {
        var replacement = viewport.matches ? group.trigger : group.panel.querySelector(group.initialFocus);
        if (replacement) replacement.focus();
      } else if (focused && (focused.closest(".study-actions") || focused.closest(".navContainer"))) {
        var replacementButton = viewport.matches ? node("studyQuestions") : node("TestInfoDiv");
        replacementButton.focus();
      }
    });
  }

  root.S1.studyLayout = { mount: mount, setSession: setSession, closeAll: closeAll,
    closeDisclosure: closeDisclosure, sync: sync, setTime: setTime, focusQuestion: focusQuestion,
    toolTrigger: toolTrigger };
})(window);
