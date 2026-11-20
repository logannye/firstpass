(function (root) {
  "use strict";

  // The pre-test screen. Its layout is taken from the driver's own launcher,
  // reference/step1-orientation-01.png: a #fcfcfc page, a left-aligned bold
  // instruction block, a 1px #3852a4 rule, a centred blue section heading over
  // a radio list, a second rule, and a small footer line. Colours and the
  // 1024px column were sampled from that capture rather than estimated; see
  // css/launcher.css for the per-value citations.
  //
  // What is NOT reproduced: the USMLE wordmark and logo, the "United States
  // Medical Licensing Examination® (USMLE®)" heading, and the FSMB/NBME
  // copyright line. Those are trademarks and NOTICE commits that this
  // application ships no NBME content. The layout is replicated; the branding
  // is not, and this file does not offer a way to turn it on.

  var SIZES = [10, 20, 30, 40];
  var DEFAULT_SIZE = 40;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // "15 minutes", "1 hour", "1 hour 30 minutes" — the clock the chosen size
  // buys, spelled out, so the reader picks a length rather than a count.
  function clockLabel(seconds) {
    var h = Math.floor(seconds / 3600), m = Math.round((seconds % 3600) / 60);
    var parts = [];
    if (h) parts.push(h + (h === 1 ? " hour" : " hours"));
    if (m) parts.push(m + (m === 1 ? " minute" : " minutes"));
    return parts.join(" ") || "0 minutes";
  }

  // A size can only claim to match the published mix if some whole number of
  // items lands inside every published range at that size. Computed from the
  // spec, never asserted from a table: at 20 items Human Development's 1-3%
  // spans 0.2 to 0.6 items, so no count satisfies it and 20 cannot make the
  // claim. See js/blockplan.js and test/unit/blockplan.test.mjs.
  function fullySpecified(spec, n) {
    return ["systems", "competencies"].every(function (dim) {
      return Object.keys(spec[dim]).filter(function (k) {
        // The reference JSON carries _-prefixed notes alongside the cells;
        // treating one as a cell makes every size look unsatisfiable, silently.
        return k.charAt(0) !== "_";
      }).every(function (k) {
        var cell = spec[dim][k];
        for (var c = 0; c <= n; c++) {
          var pct = (100 * c) / n;
          if (pct >= cell.min && pct <= cell.max) return true;
        }
        return false;
      });
    });
  }

  // What the study button says: the block it begins, by size.
  function beginLabel(n) { return "Begin " + n + "-question block"; }

  var MIXED_HINT = "Choose either filter or combine both for unseen questions.";

  function topicOptions(table) {
    return Object.keys(table).map(function (key) {
      return '<option value="' + esc(key) + '">' + esc(table[key].label || table[key]) + '</option>';
    }).join("");
  }

  // A reader arrives for one half of this screen or the other. The dashboard's
  // "Start a question block" has already made the choice, so that half is
  // drawn first, as the card, and this screen is the confirmation of it: the
  // block named on its button, one press from starting. `opts.lead` is "study"
  // for that reader and anything else for Exam Mode first, which is how the
  // screen is drawn when the link asked for nothing.
  function markup(spec, selected, opts) {
    var studyLeads = !!opts && opts.lead === "study";
    var rows = SIZES.map(function (n) {
      var secs = root.S1.blockplan.blockSeconds(n);
      return '<li>' +
        '<input type="radio" name="blockSize" id="size' + n + '" value="' + n + '"' +
          (n === selected ? " checked" : "") + '>' +
        '<label for="size' + n + '">' +
          '<span class="sizeCount">' + n + ' questions</span>' +
          '<span class="sizeClock">' + esc(clockLabel(secs)) + '</span>' +
          (fullySpecified(spec, n)
            ? '<span class="sizeNote">matches every published content range</span>'
            : '<span class="sizeNote sizeNote--partial">closest achievable mix at this length</span>') +
        '</label></li>';
    }).join("");

    // The half that leads carries the card. The page's one <h1> is the line
    // at the top of the sheet, so each half is headed by an <h2>.
    function open(name, leads) {
      return '<section class="launch' + name + (leads ? " launchCard" : "") +
        '" aria-labelledby="' + name.toLowerCase() + 'ModeHeading">' +
        '<h2 id="' + name.toLowerCase() + 'ModeHeading" class="launchHeading">' + name + ' Mode</h2>';
    }

    var exam = open("Exam", !studyLeads) +
          '<p class="launchExamFormat">Runs the post-May 14, 2026 Step 1 format: 14 timed blocks of 20 items, ' +
            'a five-minute optional tutorial, and a shared 55-minute break bank ' +
            'within an eight-hour testing day.</p>' +
          '<div class="launchFacts"><span>14 blocks</span><span>280 items</span>' +
            '<span>30 minutes per block</span><span>8 hours total</span></div>' +
          '<div class="launchGo"><button id="beginExam" type="button">Begin Exam</button></div>' +
        '</section>';

    var study = open("Study", studyLeads) +
        '<p class="launchStudyLead">Choose what to practice and when to review your answers.</p>' +
        '<fieldset id="studyBlockSettings" aria-label="Study block settings">' +
        '<div class="launchFocus">' +
          '<div class="launchFocusFields">' +
            '<div><label for="studySystem">Organ system</label>' +
              '<select id="studySystem" aria-describedby="studyAvailability"><option value="">All organ systems</option>' +
                topicOptions(spec.systems) + '</select></div>' +
            '<div><label for="studySubject">Subject</label>' +
              '<select id="studySubject" aria-describedby="studyAvailability"><option value="">All subjects</option>' +
                topicOptions(spec.disciplineLabels) + '</select></div>' +
          '</div>' +
          '<div class="launchAvailability"><span id="studyAvailability" role="status">' + MIXED_HINT + '</span> ' +
            '<button id="retryStudyCount" type="button" hidden>Retry count</button></div>' +
        '</div>' +
        '<label class="studyFeedbackSetting" for="studyFeedback">Answer feedback ' +
          '<select id="studyFeedback"><option value="block">After the block</option>' +
          '<option value="item">After each question</option></select></label>' +
        '<fieldset class="launchLength"><legend>Block length</legend><ol class="launchSizes">' + rows + '</ol></fieldset>' +
        '<div class="launchGo"><button id="beginBlock" type="button">' + beginLabel(selected) + '</button></div></fieldset>' +
        '</section>';

    // The way off this screen for a reader who decides against a block: an
    // ordinary link to the dashboard. It is drawn before the sheet, in the
    // space the sheet leaves above its title (css/launcher.css), so the sheet
    // still opens on its title and a refusal written at the top of the sheet
    // goes under the link. The public sample draws its own start screen
    // (js/sample.js) and has no such link: its visitor has no account.
    return '' +
      '<p class="launchHome"><a id="toDashboard" href="/dashboard">Back to your dashboard</a></p>' +
      '<div class="launchSheet">' +
        '<h1 class="launchTitle">' + (studyLeads
          ? 'Choose a study block or a full exam-day simulation.'
          : 'Choose a full exam-day simulation or a shorter study block.') + '</h1>' +
        (studyLeads ? study : exam) +
        '<hr>' +
        (studyLeads ? exam : study) +
        '<hr>' +
        '<p class="launchFoot">Practice interface. Not affiliated with, endorsed by, or ' +
          'produced by the FSMB or the NBME.</p>' +
      '</div>';
  }

  function selectedSize(container) {
    var checked = container.querySelector('input[name="blockSize"]:checked');
    return checked ? Number(checked.value) : DEFAULT_SIZE;
  }

  function render(container, spec, selected, opts) {
    container.innerHTML = markup(spec, SIZES.indexOf(selected) !== -1 ? selected : DEFAULT_SIZE, opts);
    var exam = container.querySelector("#beginExam");
    if (exam) exam.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:beginexam", { bubbles: true }));
    });
    var settings = container.querySelector("#studyBlockSettings");
    var system = settings.querySelector("#studySystem");
    var subject = settings.querySelector("#studySubject");
    var status = settings.querySelector("#studyAvailability");
    var retry = settings.querySelector("#retryStudyCount");
    var go = settings.querySelector("#beginBlock");
    var radios = settings.querySelectorAll('input[name="blockSize"]');
    var initialSize = selectedSize(settings);
    var sizeChosen = !!(opts && opts.presetSize);
    var unseen = null;
    var countRequest = 0;

    function selectedFocus() {
      if (!system.value && !subject.value) return null;
      var focus = {};
      if (system.value) focus.system = system.value;
      if (subject.value) focus.discipline = subject.value;
      return focus;
    }

    function update() {
      var focused = !!selectedFocus();
      var size = selectedSize(settings);
      settings.classList.toggle("hasStudyFocus", focused);
      go.disabled = focused && (unseen === null || unseen < size);
      go.textContent = focused ? "Begin " + size + " new questions" : beginLabel(size);
      radios.forEach(function (radio) {
        radio.disabled = focused && unseen !== null && Number(radio.value) > unseen;
      });
      if (unseen === null) return;
      var text = unseen.toLocaleString("en-US") + " unseen question" + (unseen === 1 ? "" : "s") + " available.";
      if (focused && unseen < size) {
        text += unseen < SIZES[0] ? " A focused block needs at least 10." : " Choose a smaller block.";
      }
      status.textContent = text;
    }

    function loadCounts(event) {
      var changed = event && event.type === "s1:refreshcounts";
      var request = ++countRequest;
      unseen = null;
      retry.hidden = true;
      update();
      var focus = selectedFocus();
      if (!focus) { status.textContent = MIXED_HINT; return; }
      status.textContent = changed ? "Availability changed. Checking the new count…" : "Checking unseen questions…";
      function isCurrent() {
        return request === countRequest && container.querySelector("#studyBlockSettings") === settings;
      }
      root.S1.api.studyAvailability(focus).then(function (data) {
        if (!isCurrent()) return;
        if (!Number.isInteger(data.unseen) || data.unseen < 0) throw new Error("Invalid unseen count");
        unseen = data.unseen;
        update();
        if (changed) status.textContent = "Availability changed. " + status.textContent;
      }).catch(function () {
        if (!isCurrent()) return;
        status.textContent = "The unseen count could not be loaded.";
        retry.hidden = false;
        update();
      });
    }

    function changeFocus() {
      if (!sizeChosen) settings.querySelector("#size" + (selectedFocus() ? 10 : initialSize)).checked = true;
      loadCounts();
    }
    system.addEventListener("change", changeFocus);
    subject.addEventListener("change", changeFocus);
    if (opts && opts.focus) {
      system.value = opts.focus.system || "";
      subject.value = opts.focus.discipline || "";
      loadCounts();
    }
    retry.addEventListener("click", loadCounts);
    settings.addEventListener("s1:refreshcounts", loadCounts);
    go.addEventListener("click", function () {
      var detail = { size: selectedSize(settings) };
      var focus = selectedFocus();
      if (focus) detail.focus = focus;
      var feedback = settings.querySelector("#studyFeedback");
      if (feedback && feedback.value === "item") detail.feedbackMode = "item";
      container.dispatchEvent(new CustomEvent("s1:begin", { detail: detail, bubbles: true }));
    });
    radios.forEach(function (r) {
      r.addEventListener("click", function () { sizeChosen = true; });
      r.addEventListener("change", function () { sizeChosen = true; update(); });
      // Enter on a focused radio is how a keyboard user starts, and a radio in
      // a form-less container fires nothing on Enter by default.
      r.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && go) { e.preventDefault(); go.click(); }
      });
    });
  }

  var api = {
    render: render, markup: markup, clockLabel: clockLabel, beginLabel: beginLabel,
    fullySpecified: fullySpecified, selectedSize: selectedSize,
    SIZES: SIZES, DEFAULT_SIZE: DEFAULT_SIZE,
    EXAM_BLOCKS: 14, EXAM_BLOCK_SIZE: 20
  };
  root.S1 = root.S1 || {};
  root.S1.launcher = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
