(function (root) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function optionRow(q, opt, opts) {
    var struck = (opts.struck || []).indexOf(opt.label) !== -1;
    var checked = opts.answer === opt.label;
    var rid = "opt-" + q.id + "-" + opt.label;
    var strikeCell = opts.strikeoutVisible
      ? '<span class="its-item-td ITSMCOptionStrikeout">' +
          '<button class="strikeout-btn" type="button" data-letter="' + esc(opt.label) + '" ' +
                  'aria-pressed="' + (struck ? "true" : "false") + '" ' +
                  'title="Strike out this option">' +
            '<span class="glyph" aria-hidden="true">ab</span>' +
            '<span class="strikeout-btn-label its-item-visually-hidden">Strike out option ' +
              esc(opt.label) + '</span>' +
          '</button>' +
        '</span>'
      : '';

    return '<div class="ITSMCOptionTable">' +
      '<div class="its-item-tr' + (struck ? " struck" : "") + '" data-letter="' + esc(opt.label) + '">' +
        '<span class="its-item-td ITSMCOptionMarkerCell">' +
          '<input type="radio" class="ITSMCOptionMarker" name="opt-' + esc(q.id) + '" ' +
                 'id="' + esc(rid) + '" value="' + esc(opt.label) + '"' +
                 (checked ? " checked" : "") + '>' +
        '</span>' +
        '<div class="label-box">' +
          '<label class="ITSMCOptionACCLabel" for="' + esc(rid) + '">' +
            '<span class="its-item-td ITSMCOptionLabelTextCell">' +
              '<span class="ITSMCOptionLabelText">' + esc(opt.label) + '</span></span>' +
            '<span class="its-item-td ITSMCOptionLabelSeparatorCell">' +
              '<span class="ITSMCOptionLabelSeparator">.</span></span>' +
            '<span class="its-item-td ITSMCOptionTextCell">' +
              '<span class="ITSMCOptionText">' + esc(opt.text) + '</span></span>' +
          '</label>' +
        '</div>' +
        strikeCell +
      '</div></div>';
  }

  function hasMedia(q) { return !!(q && q.media && q.media.src); }

  // Step 1 stems routinely carry a block of laboratory values, one per line,
  // set off from the prose — the driver marks those up as a table inside
  // .ITSStemText (reference/itd-item-frame.txt:2594 gives that table its own
  // padding rule). This schema keeps stems as plain strings, so the line
  // structure has to survive the trip to HTML: a blank line starts a new
  // paragraph and a single newline is a line break. Without this, a stem's
  // lab block collapses into one run-on sentence ("...show: Hepatitis B
  // surface antigen (HBsAg): negative Antibody to hepatitis B surface
  // antigen...").
  //
  // esc() runs BEFORE the split, so the only markup this can ever produce is
  // the <p> and <br> generated here; nothing in the stem can introduce a tag.
  function stemHtml(text) {
    return esc(text)
      .split(/\n[ \t]*\n+/)
      .map(function (para) {
        return '<p>' + para.replace(/\n/g, '<br>') + '</p>';
      })
      .join("");
  }

  // The driver splits the item into .ITSStemLeft (stem) + .ITSStemRight
  // (exhibit) ONLY when the item carries a media viewer, and gates the CSS
  // for that split on a root `hasViewer` class — reference/itd-item-frame.txt
  // :2648, :2652. A text-only item has neither element and neither cap; its
  // stem is a bare .ITSStemText under the base 56vw rule (:2557).
  function markup(q, opts) {
    opts = opts || {};
    var icons = root.S1.icons;
    var stem = '<div class="ITSStemText">' + stemHtml(q.stem) + '</div>';
    if (hasMedia(q)) {
      // .ITSStemRow is OURS, not the driver's. The driver floats .ITSStemLeft
      // inside .its-item-td.s-ques, which works there because its sibling
      // .markBtnContainer is position:absolute (reference/itd-item-frame.txt
      // :2479) and so cannot be shoved sideways by the float. Ours is still
      // in flow, so the float needs a container of its own to scope it —
      // without one, Mark Question is pushed to the float's right and the
      // options box lands BESIDE the exhibit instead of below it (observed,
      // and now gated in test/item-geometry.test.mjs).
      stem = '<div class="ITSStemRow">' +
               '<div class="ITSStemLeft">' + stem + '</div>' +
               '<div class="ITSStemRight"><img src="' + esc(q.media.src) +
                 '" alt="' + esc(q.media.alt || "") + '"></div>' +
             '</div>';
    }
    var options = (q.options || []).map(function (o) {
      return optionRow(q, o, opts);
    }).join("");

    return '' +
      '<div class="markBtnContainer" tabindex="0">' +
        '<input type="checkbox" id="markBtn" class="markBtn"' + (opts.marked ? " checked" : "") + '>' +
        icons.svg("flag-fill") +
        '<span>Mark Question</span>' +
      '</div>' +
      stem +
      (options ? '<div class="optionOutline">' + options + '</div>' : '') +
      '<div><button id="ProceedBtn" type="button">Proceed to Next Item</button></div>';
  }

  function render(container, q, opts) {
    container.innerHTML = markup(q, opts);

    // The driver's viewer gate is a class on the ROOT element, not on the
    // item (reference/itd-item-frame.txt:2648 — `html.hasViewer ...`), so it
    // is set here rather than in markup(): render() is the one place that
    // both knows whether this item has media and can reach the document.
    // Toggled every render, never only added — navigating from a media item
    // to a text-only one has to take the media column back off.
    var doc = container.ownerDocument;
    if (doc && doc.documentElement) {
      doc.documentElement.classList.toggle("hasViewer", hasMedia(q));
    }

    container.querySelectorAll(".ITSMCOptionMarker").forEach(function (radio) {
      radio.addEventListener("change", function () {
        container.dispatchEvent(new CustomEvent("s1:answer",
          { detail: { id: q.id, letter: radio.value }, bubbles: true }));
      });
    });

    var mark = container.querySelector("#markBtn");
    if (mark) mark.addEventListener("change", function () {
      container.dispatchEvent(new CustomEvent("s1:mark",
        { detail: { id: q.id }, bubbles: true }));
    });

    container.querySelectorAll(".strikeout-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        container.dispatchEvent(new CustomEvent("s1:strike",
          { detail: { id: q.id, letter: btn.dataset.letter }, bubbles: true }));
      });
    });

    var proceed = container.querySelector("#ProceedBtn");
    if (proceed) proceed.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:next", { bubbles: true }));
    });
  }

  var api = { markup: markup, render: render, esc: esc };
  root.S1 = root.S1 || {};
  root.S1.item = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
