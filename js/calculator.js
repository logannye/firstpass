(function (root) {
  "use strict";

  // Layout and per-key classes verified against the driver's calculator iframe
  // (reference/itd-panels.txt, FRAME calcFrame, lines 3172-3292): 6 rows, 23
  // buttons, and the zero key's container carries flex-grow 1.5 (:3098).
  var KEYS = [
    [["M+","command"], ["MR","command"], ["MC","command"], ["C","clear-all"]],
    [["±","operator"], ["√","operator"],  ["1/x","operator"], ["÷","operator","/"]],
    [["7","number"],   ["8","number"],    ["9","number"],     ["x","operator"]],
    [["4","number"],   ["5","number"],    ["6","number"],     ["-","operator"]],
    [["1","number"],   ["2","number"],    ["3","number"],     ["+","operator"]],
    [["0","number"],   [".","decimal"],   ["=","equals"]]
  ];

  function fmt(n) {
    if (!isFinite(n)) return "Error";
    var s = String(Math.round(n * 1e10) / 1e10);
    return s === "-0" ? "0" : s;
  }

  // Pure arithmetic core: no DOM. press(key)/display() only, so this is
  // testable head-on from test/unit/calculator.test.mjs without a document.
  function engine() {
    var entry = "0", acc = null, op = null, fresh = true, memory = 0, error = false;

    function value() { return parseFloat(entry) || 0; }

    function applyOp() {
      if (op === null || acc === null) return value();
      var b = value(), r;
      if (op === "+") r = acc + b;
      else if (op === "-") r = acc - b;
      else if (op === "x") r = acc * b;
      else if (op === "/") { if (b === 0) { error = true; return 0; } r = acc / b; }
      else r = b;
      return r;
    }

    function press(k) {
      if (error && k !== "C") return;

      if (/^[0-9]$/.test(k)) {
        entry = (fresh || entry === "0") ? k : entry + k;
        fresh = false; return;
      }
      if (k === ".") {
        if (fresh) { entry = "0."; fresh = false; }
        else if (entry.indexOf(".") === -1) entry += ".";
        return;
      }
      if (k === "C") { entry = "0"; acc = null; op = null; fresh = true; error = false; return; }
      if (k === "±") { entry = fmt(-value()); fresh = false; return; }
      if (k === "√") {
        var v = value();
        if (v < 0) { error = true; return; }
        entry = fmt(Math.sqrt(v)); fresh = true; return;
      }
      if (k === "1/x") {
        if (value() === 0) { error = true; return; }
        entry = fmt(1 / value()); fresh = true; return;
      }
      // Chained operators evaluate left to right (no precedence): this
      // matches the driver's own four-function calculator, which applies
      // the pending op immediately against the next operand rather than
      // deferring for */÷ precedence — e.g. 2 + 3 x 4 = 20, not 14.
      if (k === "M+") { memory += value(); fresh = true; return; }
      if (k === "MR") { entry = fmt(memory); fresh = true; return; }
      if (k === "MC") { memory = 0; return; }

      if (k === "+" || k === "-" || k === "x" || k === "/") {
        var r1 = (op !== null && !fresh) ? applyOp() : value();
        if (error) return;
        acc = r1; entry = fmt(r1); op = k; fresh = true; return;
      }
      if (k === "=") {
        var r2 = applyOp();
        if (error) return;
        entry = fmt(r2); acc = null; op = null; fresh = true; return;
      }
    }

    // Division by zero and negative-root/reciprocal-of-zero set `error`
    // instead of ever letting entry hold Infinity/NaN — display() reports
    // "Error" from that flag rather than formatting a non-finite number.
    function display() { return error ? "Error" : entry; }
    function memoryActive() { return memory !== 0; }

    return { press: press, display: display, memoryActive: memoryActive };
  }

  var el = null, eng = null;

  // reference/itd-dom.html-style markup: id="calculator" toggles a
  // .dialog (shared chrome from css/panels.css, Task 12) containing a
  // .handle, an output display and the key grid — same shape as
  // js/notes.js's #notes dialog.
  function mount() {
    if (el) return; // idempotent: a second mount() must not double-append/bind
    var icons = root.S1.icons;
    eng = engine();
    el = document.createElement("div");
    el.id = "calculator";
    el.className = "dialog calculator";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "false");
    el.setAttribute("aria-labelledby", "calculatorTitle");
    el.hidden = true;
    el.innerHTML =
      '<div class="handle"><h2 id="calculatorTitle">Calculator</h2>' +
        '<button class="closeButton" type="button" title="Close" aria-label="Close Calculator">' + icons.svg("x") + '</button>' +
      '</div>' +
      '<div class="modal-dialog">' +
        '<div class="calcTop"><span id="calcMemory" aria-hidden="true" hidden>M</span>' +
        '<output id="calcDisplay" aria-live="polite" aria-atomic="true">0</output></div>' +
        '<div id="calcKeys">' +
          KEYS.map(function (row) {
            return '<div class="calcRow">' + row.map(function (k) {
              var label = k[0], cls = k[1], key = k[2] || label;
              var wrap = (label === "0") ? ' class="calc0-container"' : '';
              return '<div' + wrap + '><button class="calcKey ' + cls +
                     '" type="button" data-key="' + key + '">' + label + '</button></div>';
            }).join("") + '</div>';
          }).join("") +
        '</div>' +
      '</div>';
    document.body.appendChild(el);

    el.querySelector(".closeButton").addEventListener("click", close);
    function renderDisplay() {
      el.querySelector("#calcDisplay").textContent = eng.display();
      var memory = el.querySelector("#calcMemory");
      if (memory) memory.hidden = !eng.memoryActive();
    }

    el.querySelector("#calcKeys").addEventListener("click", function (e) {
      var b = e.target.closest(".calcKey");
      if (!b) return;
      eng.press(b.dataset.key);
      renderDisplay();
    });
    function onKeydown(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      var target = e.target && e.target.tagName;
      if (target === "INPUT" || target === "TEXTAREA") return;
      var key = e.key;
      if (key === "Enter") key = "=";
      else if (key === "*") key = "x";
      else if (key === "Delete" || key === "Backspace") key = "C";
      if (!/^[0-9]$/.test(key) && [".", "+", "-", "x", "/", "="].indexOf(key) === -1) return;
      e.preventDefault();
      eng.press(key);
      renderDisplay();
    }
    if (el.addEventListener) el.addEventListener("keydown", onKeydown);
    makeDraggable(el, el.querySelector(".handle"));
  }

  function makeDraggable(box, handle) {
    var dx = 0, dy = 0, dragging = false;
    handle.addEventListener("mousedown", function (e) {
      dragging = true;
      var r = box.getBoundingClientRect();
      dx = e.clientX - r.left; dy = e.clientY - r.top;
      e.preventDefault();
    });
    document.addEventListener("mousemove", function (e) {
      if (!dragging) return;
      box.style.left = (e.clientX - dx) + "px";
      box.style.top = (e.clientY - dy) + "px";
      // Both right (default position) AND bottom (#calculator's own
      // right:24px/bottom:70px placement) must be cleared, not just right:
      // with top explicit and bottom still set, CSS 2.1 §10.6.4 case 5
      // computes height to satisfy both offsets instead of moving the box —
      // it stretches downward from the drag point rather than relocating.
      box.style.right = "auto";
      box.style.bottom = "auto";
    });
    document.addEventListener("mouseup", function () { dragging = false; });
  }

  function open() {
    el.hidden = false;
    document.getElementById("Calculator").classList.add("open");
    var first = el.querySelector(".calcKey");
    if (first) first.focus();
  }
  function close() {
    el.hidden = true;
    var trigger = document.getElementById("Calculator");
    trigger.classList.remove("open");
    if (root.S1.studyLayout) trigger = root.S1.studyLayout.toolTrigger(trigger);
    if (typeof trigger.focus === "function") trigger.focus();
  }
  function toggle() { el.hidden ? open() : close(); }

  var api = {
    engine: engine, mount: mount, open: open, close: close, toggle: toggle,
    makeDraggable: makeDraggable, KEYS: KEYS
  };
  root.S1 = root.S1 || {};
  root.S1.calculator = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
