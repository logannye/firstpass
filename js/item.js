(function (root) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function inlineHtml(value) {
    if (Array.isArray(value)) return value.map(inlineHtml).join("");
    if (value == null || typeof value !== "object") return esc(value);
    if (value.type === "break") return "<br>";

    var html = esc(value.text == null ? "" : value.text);
    // This is deliberately a fixed vocabulary. Item authors can express the
    // typography medical questions need without ever supplying executable
    // markup, attributes, URLs, or CSS.
    if (value.superscript || value.type === "sup") html = "<sup>" + html + "</sup>";
    if (value.subscript || value.type === "sub") html = "<sub>" + html + "</sub>";
    if (value.bold || value.type === "strong") html = "<strong>" + html + "</strong>";
    if (value.italic || value.type === "em") html = "<em>" + html + "</em>";
    if (value.underline) html = "<u>" + html + "</u>";
    return html;
  }

  function cellHtml(cell) {
    if (cell && typeof cell === "object" && !Array.isArray(cell)) {
      if (Array.isArray(cell.content)) return inlineHtml(cell.content);
      if (Object.prototype.hasOwnProperty.call(cell, "text")) return inlineHtml(cell);
    }
    return inlineHtml(cell);
  }

  function tableHtml(block) {
    var headers = Array.isArray(block.headers) ? block.headers : [];
    var rows = Array.isArray(block.rows) ? block.rows : [];
    var caption = block.caption ? '<caption>' + inlineHtml(block.caption) + '</caption>' : "";
    var head = headers.length ? '<thead><tr>' + headers.map(function (cell) {
      return '<th scope="col">' + cellHtml(cell) + '</th>';
    }).join("") + '</tr></thead>' : "";
    var body = '<tbody>' + rows.slice(0, 100).map(function (row) {
      row = Array.isArray(row) ? row : [];
      return '<tr>' + row.slice(0, 20).map(function (cell, index) {
        var tag = block.rowHeaders && index === 0 ? "th" : "td";
        var scope = tag === "th" ? ' scope="row"' : "";
        return '<' + tag + scope + '>' + cellHtml(cell) + '</' + tag + '>';
      }).join("") + '</tr>';
    }).join("") + '</tbody>';
    return '<div class="s1-stem-table-wrap"><table class="s1-stem-table">' +
      caption + head + body + '</table></div>';
  }

  function chartHtml(block) {
    var points = Array.isArray(block.values) ? block.values :
      (Array.isArray(block.data) ? block.data : []);
    var labels = Array.isArray(block.labels) ? block.labels : [];
    var values = points.slice(0, 12).map(function (value) {
      value = Number(value);
      return isFinite(value) ? Math.max(0, value) : 0;
    });
    if (!values.length) return "";

    var yTicks = Array.isArray(block.yTicks) ? block.yTicks.slice(0, 12).filter(function (v) {
      return typeof v === "number" && isFinite(v) && v >= 0;
    }) : [];
    var width = 440, height = 230, left = block.yAxisLabel ? 59 : 42, top = 14;
    var plotW = width - left - 16, plotH = 168;
    var max = Math.max.apply(Math, values.concat(yTicks, [1]));
    var title = String(block.title || "Chart");
    var svg = '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' +
      esc(block.ariaLabel || title) + '"><title>' + esc(title) + '</title>' +
      '<path class="s1-chart-axis" d="M' + left + ' ' + top + 'V' + (top + plotH) + 'H' +
      (left + plotW) + '"></path>';

    svg += yTicks.map(function (tick) {
      var y = (top + plotH - tick / max * plotH).toFixed(1);
      return '<path class="s1-chart-axis" d="M' + left + ' ' + y + 'h-4"></path>' +
        '<text class="s1-chart-label" x="' + (left - 8) + '" y="' + y +
        '" dy=".35em" text-anchor="end">' + tick + '</text>';
    }).join("");
    if (block.yAxisLabel) {
      svg += '<text class="s1-chart-label" transform="translate(14 ' + (top + plotH / 2) +
        ') rotate(-90)" text-anchor="middle">' + esc(block.yAxisLabel) + '</text>';
    }
    if (block.xAxisLabel) {
      svg += '<text class="s1-chart-label" x="' + (left + plotW / 2) +
        '" y="225" text-anchor="middle">' + esc(block.xAxisLabel) + '</text>';
    }

    if (block.variant === "line") {
      var step = values.length > 1 ? plotW / (values.length - 1) : 0;
      var coords = values.map(function (value, index) {
        return (left + index * step).toFixed(1) + ',' + (top + plotH - value / max * plotH).toFixed(1);
      }).join(" ");
      svg += '<polyline class="s1-chart-line" points="' + coords + '"></polyline>' +
        values.map(function (value, index) {
          var x = left + index * step, y = top + plotH - value / max * plotH;
          return '<circle class="s1-chart-point" cx="' + x.toFixed(1) + '" cy="' +
            y.toFixed(1) + '" r="4"><title>' + esc(labels[index] || String(index + 1)) +
            ': ' + value + '</title></circle>';
        }).join("");
    } else {
      var slot = plotW / values.length;
      var barW = Math.max(8, slot * .62);
      svg += values.map(function (value, index) {
        var barH = value / max * plotH;
        var x = left + index * slot + (slot - barW) / 2;
        var y = top + plotH - barH;
        return '<rect class="s1-chart-bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
          '" width="' + barW.toFixed(1) + '" height="' + barH.toFixed(1) + '"><title>' +
          esc(labels[index] || String(index + 1)) + ': ' + value + '</title></rect>';
      }).join("");
    }
    svg += values.map(function (_value, index) {
      var x = values.length === 1 ? left + plotW / 2 :
        (block.variant === "line" ? left + index * plotW / (values.length - 1) : left + (index + .5) * plotW / values.length);
      return '<text class="s1-chart-label" x="' + x.toFixed(1) + '" y="207" text-anchor="middle">' +
        esc(labels[index] || String(index + 1)) + '</text>';
    }).join("") + '</svg>';
    return '<figure class="s1-stem-chart">' + svg +
      (block.caption ? '<figcaption>' + inlineHtml(block.caption) + '</figcaption>' : '') + '</figure>';
  }

  function blockHtml(block) {
    if (block == null || typeof block !== "object") return '<p>' + esc(block) + '</p>';
    if (block.type === "table") return tableHtml(block);
    if (block.type === "chart") return chartHtml(block);
    if (block.type === "list") {
      var tag = block.ordered ? "ol" : "ul";
      var items = Array.isArray(block.items) ? block.items : [];
      return '<' + tag + ' class="s1-stem-list">' + items.slice(0, 50).map(function (item) {
        return '<li>' + inlineHtml(item && item.content ? item.content : item) + '</li>';
      }).join("") + '</' + tag + '>';
    }
    if (block.type === "heading") {
      return '<h3 class="s1-stem-heading">' + inlineHtml(block.content || block.text) + '</h3>';
    }
    return '<p>' + inlineHtml(block.content || block.text) + '</p>';
  }

  function richStemHtml(q) {
    var blocks = q && q.stemBlocks;
    if (!Array.isArray(blocks) && q && q.stem && typeof q.stem === "object") {
      blocks = Array.isArray(q.stem) ? q.stem : q.stem.blocks;
    }
    if (!Array.isArray(blocks)) return stemHtml(q && q.stem);
    return blocks.slice(0, 100).map(blockHtml).join("");
  }

  function cellWord(cell) {
    if (Array.isArray(cell)) return cell.map(cellWord).join("");
    if (cell && typeof cell === "object") return cell.type === "break" ? " " : cellWord(cell.text);
    if (cell == null) return "";
    return cell === "\u2191" ? "increased" : cell === "\u2193" ? "decreased" : String(cell);
  }

  function optionRow(q, opt, opts) {
    var struck = (opts.struck || []).indexOf(opt.label) !== -1;
    var checked = opts.answer === opt.label;
    var rid = "opt-" + q.id + "-" + opt.label;
    var matrixLabel = Array.isArray(opt.cells) && Array.isArray(q.optionHeaders) &&
      opt.cells.map(function (cell, index) {
        return cellWord(q.optionHeaders[index]) + ": " + cellWord(cell);
      }).join("; ");
    var strikeCell = opts.strikeoutVisible
      ? '<span class="its-item-td ITSMCOptionStrikeout">' +
          '<button class="strikeout-btn" type="button" data-letter="' + esc(opt.label) + '" ' +
                  'aria-pressed="' + (struck ? "true" : "false") + '" ' +
                  (opts.checkedFeedback || opts.checking ? 'disabled ' : '') + 'title="Strike out this option">' +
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
                 (matrixLabel ? ' aria-label="' + esc(opt.label + ". " + matrixLabel) + '"' : "") +
                 (checked ? " checked" : "") + (opts.checkedFeedback || opts.checking ? " disabled" : "") + '>' +
        '</span>' +
        '<div class="label-box">' +
          '<label class="ITSMCOptionACCLabel" for="' + esc(rid) + '">' +
            // The two "\n" joins are load-bearing. The driver's cells are
            // inline, and the only thing that spaces "A" from "." from the
            // option text is the newline between their tags in its markup
            // (reference/itd-item-frame.txt:3147-3149): one collapsed space
            // each, the first pulled back by the separator cell's -5px margin.
            '<span class="its-item-td ITSMCOptionLabelTextCell">' +
              '<span class="ITSMCOptionLabelText">' + esc(opt.label) + '</span></span>\n' +
            '<span class="its-item-td ITSMCOptionLabelSeparatorCell">' +
              '<span class="ITSMCOptionLabelSeparator">.</span></span>\n' +
            '<span class="its-item-td ITSMCOptionTextCell">' +
              '<span class="ITSMCOptionText" data-annotation-root="option-' + esc(opt.label) + '"' +
                (matrixLabel ? ' aria-label="' + esc(matrixLabel) + '"' : '') + '>' +
                (Array.isArray(opt.blocks) ? opt.blocks.map(blockHtml).join("") :
                  Array.isArray(opt.cells) ? optionCellsHtml(opt.cells, "", q.optionHeaders) : inlineHtml(opt.text)) +
              '</span></span>' +
          '</label>' +
          // Inside .label-box, after the label, as in the driver
          // (reference/itd-item-frame.txt:3149). As a sibling of .label-box it
          // took a different share of the row's flex shrink and came out 6px
          // narrower and 6px further right.
          strikeCell +
        '</div>' +
      '</div></div>';
  }

  function hasMedia(q) {
    if (!q || !q.media) return false;
    if (root.S1 && root.S1.media) return root.S1.media.normalize(q.media).length > 0;
    return !!(q.media.src || (Array.isArray(q.media) && q.media.length) ||
      (Array.isArray(q.media.items) && q.media.items.length));
  }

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
  //
  // A paragraph in which EVERY line is "name: value" is a block of results,
  // and those are set as a two-column table so the values line up under one
  // another instead of trailing each name at a ragged offset. The table is
  // borderless: it is a layout for a list of results, not a gridded exhibit
  // (that is what a `stemBlocks` table is for).
  var LAB_LINE = /^([^:\n]{2,70}):[ \t]+(\S.*)$/;

  function labBlockHtml(lines) {
    return '<table class="s1-lab-block"><tbody>' + lines.map(function (line) {
      var m = LAB_LINE.exec(line);
      return '<tr><td>' + m[1] + '</td><td>' + m[2] + '</td></tr>';
    }).join("") + '</tbody></table>';
  }

  function stemHtml(text) {
    return esc(text)
      .split(/\n[ \t]*\n+/)
      .map(function (para) {
        var lines = para.split("\n");
        if (lines.length > 1 && lines.every(function (l) { return LAB_LINE.test(l); })) {
          return labBlockHtml(lines);
        }
        return '<p>' + para.replace(/\n/g, '<br>') + '</p>';
      })
      .join("");
  }

  // Options that are combinations of changes ("arrow tables"): the item names
  // the columns once in `optionHeaders`, and each option carries one cell per
  // column. The heading row reuses the option row's own structure with its
  // marker and letter hidden, so the columns line up without a second layout.
  function optionCellsHtml(cells, tag, headers) {
    return '<span class="s1-option-cells">' + cells.slice(0, 8).map(function (cell, index) {
      var label = Array.isArray(headers) && headers[index] != null
        ? ' data-study-label="' + esc(cellWord(headers[index])) + '"' : "";
      return '<span class="s1-option-cell' + (tag ? ' ' + tag : '') + '"' + label + '>' + inlineHtml(cell) + '</span>';
    }).join("") + '</span>';
  }

  function optionHeaderRow(q, opts) {
    if (!Array.isArray(q.optionHeaders) || !q.optionHeaders.length) return "";
    return '<div class="ITSMCOptionTable s1-option-head" aria-hidden="true">' +
      '<div class="its-item-tr">' +
        '<span class="its-item-td ITSMCOptionMarkerCell">' +
          '<input type="radio" class="ITSMCOptionMarker" disabled tabindex="-1"></span>' +
        '<div class="label-box"><span class="ITSMCOptionACCLabel">' +
          // The same "\n" joins and the same strikeout position as optionRow,
          // so the headings sit over the option cells to the pixel.
          '<span class="its-item-td ITSMCOptionLabelTextCell"><span class="ITSMCOptionLabelText">A</span></span>\n' +
          '<span class="its-item-td ITSMCOptionLabelSeparatorCell"><span class="ITSMCOptionLabelSeparator">.</span></span>\n' +
          '<span class="its-item-td ITSMCOptionTextCell"><span class="ITSMCOptionText">' +
            optionCellsHtml(q.optionHeaders, "s1-option-heading") + '</span></span>' +
        '</span>' +
        (opts.strikeoutVisible ? '<span class="its-item-td ITSMCOptionStrikeout"></span>' : '') +
        '</div>' +
      '</div></div>';
  }

  // The driver splits the item into .ITSStemLeft (stem) + .ITSStemRight
  // (exhibit) ONLY when the item carries a media viewer, and gates the CSS
  // for that split on a root `hasViewer` class — reference/itd-item-frame.txt
  // :2648, :2652. A text-only item has neither element and neither cap; its
  // stem is a bare .ITSStemText under the base 56vw rule (:2557).
  function markup(q, opts) {
    opts = opts || {};
    var icons = root.S1.icons;
    var options = (q.options || []).map(function (o) {
      return optionRow(q, o, opts);
    }).join("");
    var stem = '<div class="ITSStemText" data-annotation-root="stem">' + richStemHtml(q) + '</div>';
    var optionBox = options
      ? '<div class="optionOutline' + (Array.isArray(q.optionHeaders) && q.optionHeaders.length ? ' s1-option-grid' : '') +
        '">' + optionHeaderRow(q, opts) + options + '</div>'
      : '';
    // The last question of a block has no next item, so there the button
    // ends the block, in the words of the footer's own control (js/footer.js).
    // `opts.last` is js/app.js's: this module does not know the block.
    var proceed = '<div class="nextBtnContainer"><button id="ProceedBtn" class="nextBtn" type="button">' +
      (opts.last ? 'End Block' : 'Proceed to Next Item') + '</button></div>';

    // In the captured driver the stem, options, and Proceed button all live in
    // ITSStemLeft; the gallery is their ITSStemRight sibling. This lets the
    // answers continue below the stem while a tall exhibit remains alongside
    // them, rather than forcing every answer below the image.
    if (opts.checkedFeedback) {
      var next = '<button class="studyFeedbackNext" id="ProceedBtn" type="button">' +
        (opts.last ? "End block" : "Next question") + '</button>';
      stem = root.S1.studyFeedback.feedback(q, opts.checkedFeedback, next) +
        '<details class="studyQuestionDetails"><summary>Question and answer choices</summary>' + stem + optionBox + '</details>';
      optionBox = "";
      proceed = "";
    } else if (opts.itemFeedback) {
      proceed = root.S1.studyFeedback.checkControl(opts.answer, opts.checking);
    }
    if (!opts.checkedFeedback && hasMedia(q)) {
      stem = '<div class="ITSStemRow">' +
               '<div class="ITSStemLeft">' + stem + optionBox + proceed + '</div>' +
               '<div class="ITSStemRight" data-media-host>' +
                 (root.S1.media ? root.S1.media.markup(q.media) :
                   '<img src="' + esc(q.media.src) + '" alt="' + esc(q.media.alt || "") + '">') +
               '</div>' +
             '</div>';
      optionBox = "";
      proceed = "";
    }

    return '' +
      '<div class="markBtnContainer">' +
        '<input type="checkbox" id="markBtn" class="markBtn"' + (opts.marked ? " checked" : "") + '>' +
        '<label class="markBtnLabel" for="markBtn">' + icons.svg("flag-fill") +
          '<span>Mark Question</span></label>' +
      '</div>' +
      stem +
      optionBox + proceed;
  }

  // Record offsets in the actual paragraph, header or cell the learner sees.
  // Neither the answer rail nor labels such as “Mark Question” are question text.
  function identifyReasoningText(container, question) {
    function identify(node, key) { if (node) node.dataset.reasoningRoot = key; }
    var stem = container.querySelector(".ITSStemText");
    Array.prototype.forEach.call(stem.children, function (part, index) {
      var key = "stem:" + index;
      var table = part.matches("table") ? part : part.querySelector("table");
      if (table) {
        identify(table.caption, key + ":caption");
        if (table.tHead) Array.from(table.tHead.rows[0].cells).forEach(function (cell, c) {
          identify(cell, key + ":header:" + c);
        });
        Array.from(table.tBodies[0].rows).forEach(function (row, r) {
          Array.from(row.cells).forEach(function (cell, c) { identify(cell, key + ":cell:" + r + ":" + c); });
        });
      } else if (part.matches("ul,ol")) {
        Array.from(part.children).forEach(function (entry, i) { identify(entry, key + ":list:" + i); });
      } else if (part.matches("figure")) {
        var blocks = question.stemBlocks || (Array.isArray(question.stem) ? question.stem : question.stem.blocks);
        var block = blocks[index];
        var labels = Array.from(part.querySelectorAll("svg > text"));
        identify(part.querySelector("figcaption"), key + ":caption");
        identify(part.querySelector("svg > title"), key + ":title");
        (block.yTicks || []).slice(0, 12).filter(function (tick) { return Number.isFinite(tick) && tick >= 0; })
          .forEach(function (_, i) { identify(labels.shift(), key + ":tick:" + i); });
        if (block.yAxisLabel) identify(labels.shift(), key + ":y-axis");
        if (block.xAxisLabel) identify(labels.shift(), key + ":x-axis");
        labels.forEach(function (label, i) { identify(label, key + ":label:" + i); });
      } else identify(part, key);
    });
    container.querySelectorAll(".s1-option-heading").forEach(function (cell, i) { identify(cell, "matrix:header:" + i); });
    container.querySelectorAll(".its-item-tr[data-letter]").forEach(function (row) {
      var option = row.querySelector(".ITSMCOptionText");
      var cells = option.querySelectorAll(".s1-option-cell"), key = "option:" + row.dataset.letter;
      if (!cells.length) identify(option, key);
      cells.forEach(function (cell, i) { identify(cell, key + ":cell:" + i); });
    });
  }

  function render(container, q, opts) {
    opts = opts || {};
    container.innerHTML = markup(q, opts);
    container.dataset.questionId = q.id;
    if (opts.accountReasoning) identifyReasoningText(container, q);
    container.dataset.accountReasoning = opts.accountReasoning ? "true" : "false";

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

    var mediaHost = container.querySelector("[data-media-host]");
    if (opts.preserveMedia && mediaHost) {
      opts.preserveMedia.className = mediaHost.className;
      mediaHost.replaceWith(opts.preserveMedia);
      var viewer = opts.preserveMedia.querySelector(".s1-media-viewer");
      if (viewer && viewer.hidden) root.S1.media.open(opts.preserveMedia);
    } else if (mediaHost && root.S1.media) root.S1.media.bind(mediaHost);

    var check = container.querySelector("#checkAnswer");
    if (check) check.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:checkanswer", { detail: { id: q.id }, bubbles: true }));
    });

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

    // The testing interface always offers right-click elimination, even when
    // the optional visible strikeout column is hidden in Settings.
    container.querySelectorAll(".its-item-tr").forEach(function (row) {
      row.addEventListener("contextmenu", function (event) {
        event.preventDefault();
        container.dispatchEvent(new CustomEvent("s1:strike",
          { detail: { id: q.id, letter: row.dataset.letter }, bubbles: true }));
      });
    });

    if (container.__s1AnswerByLetter) {
      container.removeEventListener("keydown", container.__s1AnswerByLetter);
    }
    container.__s1AnswerByLetter = function answerByLetter(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      var target = event.target;
      if (target && (target.matches("textarea, select") || target.isContentEditable ||
          (target.matches("input") && target.type !== "radio" && target.type !== "checkbox"))) return;
      var key = String(event.key || "").toUpperCase();
      if (!/^[A-Z]$/.test(key)) return;
      var radio = Array.prototype.find.call(container.querySelectorAll(".ITSMCOptionMarker"),
        function (candidate) { return String(candidate.value).toUpperCase() === key; });
      if (!radio || radio.disabled) return;
      if (!radio.checked) {
        radio.checked = true;
        container.dispatchEvent(new CustomEvent("s1:answer",
          { detail: { id: q.id, letter: radio.value }, bubbles: true }));
      }
      radio.focus();
      event.preventDefault();
    };
    container.addEventListener("keydown", container.__s1AnswerByLetter);

    if (root.S1.annotate && typeof root.S1.annotate.restore === "function") {
      root.S1.annotate.restore(container, opts.highlights || opts.annotations || []);
    }

    var proceed = container.querySelector("#ProceedBtn");
    if (proceed) proceed.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent(opts.last ? "s1:endblock" : "s1:next", { bubbles: true }));
    });
  }

  var api = {
    markup: markup, render: render, esc: esc, inlineHtml: inlineHtml,
    richStemHtml: richStemHtml, stemHtml: stemHtml, hasMedia: hasMedia
  };
  root.S1 = root.S1 || {};
  root.S1.item = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
