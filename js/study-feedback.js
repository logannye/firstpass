(function (root) {
  "use strict";

  function choice(q, letter) {
    var option = q.options.find(function (o) { return o.label === letter; });
    var item = root.S1.item;
    var text = "";
    if (option && Array.isArray(option.cells)) {
      text = option.cells.map(function (cell, index) {
        var heading = q.optionHeaders && q.optionHeaders[index];
        return (heading ? item.inlineHtml(heading) + ": " : "") + item.inlineHtml(cell);
      }).join(" · ");
    } else if (option && Array.isArray(option.blocks)) {
      text = item.richStemHtml({ stemBlocks: option.blocks });
    } else if (option) text = item.inlineHtml(option.text);
    return item.esc(letter) + (text ? ". " + text : "");
  }

  function feedback(q, result, next) {
    var item = root.S1.item;
    var exhibit = "";
    if (item.hasMedia(q)) {
      exhibit = '<div class="studyFeedbackExhibit" data-media-host>' + root.S1.media.markup(q.media) + '</div>';
    } else {
      var blocks = q.stemBlocks || (q.stem && (Array.isArray(q.stem) ? q.stem : q.stem.blocks));
      var figures = Array.isArray(blocks) && blocks.filter(function (b) { return b && (b.type === "chart" || b.type === "table"); });
      if (figures && figures.length) exhibit = '<div class="studyFeedbackExhibit">' + item.richStemHtml({ stemBlocks: figures }) + '</div>';
    }
    var why = result.correctRationale || result.explanation;
    var copy = '<div class="studyFeedbackCopy"><h3>Rationale</h3>' +
      '<div class="studyFeedbackChoice"><span>Correct answer</span>' + choice(q, result.answer) + '</div>' +
      (why ? '<p>' + item.esc(why) + '</p>' : '') +
      (!result.correct ? '<div class="studyFeedbackChoice"><span>Your answer</span>' + choice(q, result.chosen) + '</div>' : '') +
      (!result.correct && result.chosenRationale ? '<p>' + item.esc(result.chosenRationale) + '</p>' : '') +
      (result.point && result.point !== why ? '<h4>Learning point</h4><p>' + item.esc(result.point) + '</p>' : '') +
      (!why && !result.point && !result.chosenRationale ? '<p>A rationale is not available for this question.</p>' : '') +
      next + '</div>';
    return '<section class="studyFeedback" aria-labelledby="studyFeedbackHeading">' +
      '<header class="studyFeedbackHeader"><h2 id="studyFeedbackHeading" tabindex="-1">' +
        (result.correct ? 'Correct' : 'Incorrect') + '</h2><span class="studyFeedbackClock">Timer paused</span></header>' +
      '<div class="studyFeedbackBody' + (exhibit ? ' withExhibit' : '') + '">' + exhibit + copy + '</div></section>';
  }

  function checkControl(answer, pending) {
    return '<div class="studyCheckControl"><button type="button" id="checkAnswer" aria-describedby="studyCheckHint"' +
      (pending || !answer ? ' disabled' : '') + '>' + (pending ? 'Checking…' : 'Check answer') +
      '</button><span id="studyCheckHint" role="status">Checking locks your choice and pauses the timer.</span></div>';
  }

  root.S1 = root.S1 || {};
  root.S1.studyFeedback = { feedback: feedback, checkControl: checkControl };
})(typeof window !== "undefined" ? window : globalThis);
