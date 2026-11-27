(function (root) {
  "use strict";

  // The two screens that make the public sample block (sample.html) a sample
  // and not the product: its own start screen in place of the launcher, and a
  // way to an account on the screen a finished block leaves behind.
  //
  // Everything between those two screens is the exam shell itself, unchanged.
  // This file is loaded by sample.html only, after js/launcher.js and before
  // js/app.js, and it works by replacing S1.launcher.render: js/app.js looks
  // that function up each time it shows the start screen.

  var SIGNUP = "/signup";
  var HOME = "/";

  // "7 minutes 30 seconds". js/launcher.js's clockLabel() rounds to the
  // minute, which is right for its 15-minute steps and wrong for 450 seconds.
  function clockLabel(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60, parts = [];
    if (m) parts.push(m + (m === 1 ? " minute" : " minutes"));
    if (s) parts.push(s + (s === 1 ? " second" : " seconds"));
    return parts.join(" ") || "0 seconds";
  }

  function count() {
    return (root.STEP1_SAMPLE && root.STEP1_SAMPLE.items || []).length;
  }

  // Same classes as the launcher (css/launcher.css), so the sample opens on
  // the screen an account holder sees, with one block on it.
  function startMarkup(n, seconds) {
    var each = n ? Math.round(seconds / n) : 0;
    return '' +
      '<div class="launchSheet">' +
        '<p class="launchLead">This is a sample of firstpass. You do not need an account.</p>' +
        '<section class="launchExam launchCard" aria-labelledby="sampleHeading">' +
          '<h1 id="sampleHeading" class="launchHeading">Sample Block</h1>' +
          '<p>A short block on the exam screen, timed at exam pace. The clock starts ' +
            'when you begin. When you end the block, you see your score and the answer key.</p>' +
          '<div class="launchFacts"><span>' + n + ' questions</span>' +
            '<span>' + clockLabel(seconds) + '</span>' +
            '<span>' + each + ' seconds per question</span></div>' +
          '<div class="launchGo"><button id="beginBlock" type="button">Begin Block</button></div>' +
        '</section>' +
        '<hr>' +
        '<p class="launchStudyLead sampleMore">With a free account, choose an organ system or subject for a timed ' +
          'study block of 10 to 40 questions. <a href="' + SIGNUP + '">Create account</a> or ' +
          '<a href="' + HOME + '">return to the home page</a>.</p>' +
        '<hr>' +
        '<p class="launchFoot">Practice interface. Not affiliated with, endorsed by, or ' +
          'produced by the FSMB or the NBME.</p>' +
      '</div>';
  }

  function renderStart(container) {
    var n = count();
    container.innerHTML = startMarkup(n, root.S1.api.seconds());
    var go = container.querySelector("#beginBlock");
    if (go) go.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:begin", { detail: { size: n }, bubbles: true }));
    });
  }

  // What the finished-block panel gains in the sample: where to go next.
  function nextMarkup() {
    return '<div class="sampleNext">' +
      '<p>Ready for a longer block? With a free account, practice 10 to 40 ' +
        'questions on a subject you are covering in class.</p>' +
      '<p><a class="sampleSignup" href="' + SIGNUP + '">Create account</a></p>' +
      '</div>';
  }

  function addNext() {
    var panel = document.getElementById("blockEnded");
    if (!panel || panel.querySelector(".sampleNext")) return;
    var back = document.getElementById("backToStart");
    var holder = document.createElement("div");
    holder.innerHTML = nextMarkup();
    var next = holder.firstChild;
    // Above "Return to Start Screen", so the two ways on sit together.
    if (back && back.parentNode && back.parentNode.parentNode === panel) {
      panel.insertBefore(next, back.parentNode);
    } else {
      panel.appendChild(next);
    }
  }

  function install() {
    root.S1.launcher.render = renderStart;
    document.addEventListener("s1:blockended", addNext);
  }

  var api = {
    install: install, startMarkup: startMarkup, nextMarkup: nextMarkup,
    clockLabel: clockLabel, renderStart: renderStart
  };
  root.S1 = root.S1 || {};
  root.S1.sample = api;
  if (root.S1.launcher && typeof document !== "undefined") install();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
