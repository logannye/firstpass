(function (root) {
  "use strict";
  var icons = null;

  function button(id, iconName, label, extraClass) {
    return '<button id="' + id + '" class="cpButton ' + (extraClass || "") +
           '" type="button" title="' + label + '">' +
             '<div class="cpButtonIcon">' + icons.svg(iconName) + '</div>' +
             '<div class="cpButtonText">' + label + '</div>' +
           '</button>';
  }

  // Settings is the one tool button with a dropdown trigger: gear icon,
  // a visible separator pipe, and a caret, all inside one widened icon box.
  // The menu itself (tools-menu1) and its aria-expanded toggling are a later
  // task's job; this button only owns its own markup/geometry.
  function toolsButton() {
    return '<button id="Tools" class="cpButton" type="button" title="Settings" ' +
           'aria-haspopup="true" aria-expanded="false" aria-controls="tools-menu1">' +
             '<div class="cpButtonIcon">' +
               icons.svg("gear-fill") +
               '<span aria-hidden="true">&nbsp;|&nbsp;</span>' +
               icons.svg("caret-down-fill") +
             '</div>' +
             '<div class="cpButtonText">Settings</div>' +
           '</button>';
  }

  function render(container) {
    icons = root.S1.icons;
    container.innerHTML =
      '<div id="TestInfoDiv" role="button" tabindex="0" aria-controls="sessionStatusContainer" ' +
        'aria-label="Exam Overview" aria-expanded="false" title="Click for more information">' +
        '<div id="TestInfo">' +
          '<div class="ItemQuestionNumber">Item: <span id="QuestionNumber">1</span> of <span id="ItemTotal">1</span></div>' +
          '<div class="BlockQuestionNumber">Block: <span class="BlockNumber">1</span> of <span id="BlockTotal">1</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="navContainer">' +
        // Same three boxes as the driver (reference/itd-dom.html:98-112): two
        // absolutely placed 50px .navButtons pinned to the container's edges
        // and the counter in an inline-block between them.
        '<div class="navButtons navPrev">' + button("Previous", "arrow-left-circle-fill", "Previous") + '</div>' +
        '<div class="navCounter"><span id="ItemQuestionNumber">1 / 1</span></div>' +
        '<div class="navButtons navNext">' + button("Next", "arrow-right-circle-fill", "Next") + '</div>' +
      '</div>' +
      '<div id="TopControlPanelFrameID">' +
        button("LabValues", "flask", "Lab Values") +
        button("Note", "pencil-fill", "Notes") +
        button("Calculator", "calculator-fill", "Calculator") +
        toolsButton() +
      '</div>';
  }

  function setCounter(index, total, block, blocks) {
    document.getElementById("QuestionNumber").textContent = index + 1;
    document.getElementById("ItemTotal").textContent = total;
    document.querySelector(".BlockNumber").textContent = block;
    document.getElementById("BlockTotal").textContent = blocks;
    document.getElementById("ItemQuestionNumber").textContent = (index + 1) + " / " + total;
    document.getElementById("Previous").disabled = index === 0;
    document.getElementById("Next").disabled = index === total - 1;
  }

  var api = { render: render, setCounter: setCounter };
  root.S1 = root.S1 || {};
  root.S1.header = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
