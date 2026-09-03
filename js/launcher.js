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

  function markup(spec, selected) {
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

    return '' +
      '<div class="launchSheet">' +
        '<p class="launchLead">Choose a full exam-day simulation or a shorter study block.</p>' +
        '<section class="launchExam" aria-labelledby="examModeHeading">' +
          '<h1 id="examModeHeading" class="launchHeading">Exam Mode</h1>' +
          '<p>Runs the post-May 14, 2026 Step 1 format: 14 timed blocks of 20 items, ' +
            'a five-minute optional tutorial, and a shared 55-minute break bank ' +
            'within an eight-hour testing day.</p>' +
          '<div class="launchFacts"><span>14 blocks</span><span>280 items</span>' +
            '<span>30 minutes per block</span><span>8 hours total</span></div>' +
          '<div class="launchGo"><button id="beginExam" type="button">Begin Exam</button></div>' +
        '</section>' +
        '<hr>' +
        '<h2 class="launchHeading">Study Mode</h2>' +
        '<p class="launchStudyLead">Select the number of questions for one practice block. ' +
          'Study Mode keeps immediate end-of-block results and is not part of the exam-day simulation.</p>' +
        '<ol class="launchSizes">' + rows + '</ol>' +
        '<p class="launchNote">Only a 40-question block can satisfy every published content ' +
          'range. Shorter blocks use the closest whole-number mix: some ranges span less ' +
          'than one question at those lengths, so no count can represent them.</p>' +
        '<div class="launchGo"><button id="beginBlock" type="button">Begin Block</button></div>' +
        '<hr>' +
        '<p class="launchFoot">Practice interface. Not affiliated with, endorsed by, or ' +
          'produced by the FSMB or the NBME.</p>' +
      '</div>';
  }

  function selectedSize(container) {
    var checked = container.querySelector('input[name="blockSize"]:checked');
    return checked ? Number(checked.value) : DEFAULT_SIZE;
  }

  function render(container, spec, selected) {
    container.innerHTML = markup(spec, SIZES.indexOf(selected) !== -1 ? selected : DEFAULT_SIZE);
    var exam = container.querySelector("#beginExam");
    if (exam) exam.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:beginexam", { bubbles: true }));
    });
    var go = container.querySelector("#beginBlock");
    if (go) go.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:begin", {
        detail: { size: selectedSize(container) }, bubbles: true
      }));
    });
    // Enter on a focused radio is how a keyboard user starts, and a radio in
    // a form-less container fires nothing on Enter by default.
    container.querySelectorAll('input[name="blockSize"]').forEach(function (r) {
      r.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && go) { e.preventDefault(); go.click(); }
      });
    });
  }

  var api = {
    render: render, markup: markup, clockLabel: clockLabel,
    fullySpecified: fullySpecified, selectedSize: selectedSize,
    SIZES: SIZES, DEFAULT_SIZE: DEFAULT_SIZE,
    EXAM_BLOCKS: 14, EXAM_BLOCK_SIZE: 20
  };
  root.S1 = root.S1 || {};
  root.S1.launcher = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
