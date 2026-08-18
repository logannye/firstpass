(function (root) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function optionRow(q, opt, i, opts) {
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

  function markup(q, opts) {
    opts = opts || {};
    var icons = root.S1.icons;
    var media = q.media
      ? '<div class="ITSMedia"><img src="' + esc(q.media.src) + '" alt="' + esc(q.media.alt || "") + '"></div>'
      : "";
    var options = (q.options || []).map(function (o, i) {
      return optionRow(q, o, i, opts);
    }).join("");

    return '' +
      '<div class="markBtnContainer" tabindex="0">' +
        '<input type="checkbox" id="markBtn" class="markBtn"' + (opts.marked ? " checked" : "") + '>' +
        icons.svg("flag-fill") +
        '<span>Mark Question</span>' +
      '</div>' +
      media +
      '<div class="ITSStem"><div class="ITSStemText"><p>' + esc(q.stem) + '</p></div></div>' +
      (options ? '<div class="optionOutline">' + options + '</div>' : '') +
      '<div><button id="ProceedBtn" type="button">Proceed to Next Item</button></div>';
  }

  function render(container, q, opts) {
    container.innerHTML = markup(q, opts);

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
