(function (root) {
  "use strict";
  var el = null;
  // The item id Notes was opened FOR, captured once in open(). saveandclose/
  // deletenote/flush must write to THIS id, never re-read S1.state.current()
  // at click time: .dialog is `position: fixed` with no backdrop, and
  // Previous/Next/the rail all navigate unconditionally regardless of
  // whether Notes is open, so the user can type on item 1, click a
  // different rail row, and still be looking at a dialog that says it's
  // editing item 1 while current() has already moved to item 2. Reading
  // current() at click time silently wrote (or deleted) the WRONG item's
  // note and lost the original edit -- this is the binding fix for that.
  var openForId = null;

  // reference/itd-dom.html:138-149 is the driver's real Notes markup: id="Note"
  // toggles #notesContainer > #notes (class="dialog modal-dialog-container
  // notes"), and inside #notes the .handle, .modal-dialog and the two action
  // buttons are plain siblings — there is no wrapping flex row around the
  // buttons in the driver, so this mirrors that structure directly instead
  // of inventing a `.noteActions` container. See css/panels.css for the
  // geometry/colour citations (reference/itd-panels.txt:10228-10283).
  function mount() {
    if (el) return; // idempotent: a second mount() must not double-append/bind
    var icons = root.S1.icons;
    el = document.createElement("div");
    el.id = "notes";
    el.className = "dialog notes";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "false");
    el.setAttribute("aria-labelledby", "notesTitle");
    el.hidden = true;
    el.innerHTML =
      '<div class="handle">' +
        '<h2 id="notesTitle">Notepad</h2>' +
        '<button class="closeButton" type="button" title="Close" aria-label="Close Notes">' + icons.svg("x") + '</button>' +
      '</div>' +
      '<div class="modal-dialog">' +
        // maxlength=700 -- reference/itd-dom.html:143's own <textarea
        // maxlength="700" ...> for #noteBox, quoted verbatim.
        '<p class="noteReviewHint" hidden>Saved with this question for review.</p>' +
        '<textarea id="noteBox" aria-label="Notes for this item" maxlength="700"></textarea>' +
      '</div>' +
      '<button class="saveandclose" type="button">Save and Close</button>' +
      '<button class="deletenote" type="button">Delete Note</button>';
    document.body.appendChild(el);

    el.querySelector(".closeButton").addEventListener("click", close);
    el.querySelector(".saveandclose").addEventListener("click", saveAndClose);
    el.querySelector(".deletenote").addEventListener("click", function () {
      writeNote("");
      el.querySelector("#noteBox").value = "";
      close();
      root.S1.app.syncRail();
    });
    var handle = el.querySelector(".handle");
    if (handle && root.S1.calculator && root.S1.calculator.makeDraggable) {
      root.S1.calculator.makeDraggable(el, handle);
    }
    if (el.addEventListener) el.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
    });
  }

  function writeNote(text) {
    var changed = (root.S1.state.get().notes[openForId] || "") !== text;
    root.S1.state.setNote(openForId, text);
    if (changed && root.S1.app.saveReasoning) root.S1.app.saveReasoning(openForId, "note");
  }

  // Shared by the Save and Close button and flush() (called from
  // js/app.js's go() before every navigation) — always writes to
  // openForId, never to whatever S1.state.current() happens to be right now.
  function saveAndClose() {
    writeNote(el.querySelector("#noteBox").value);
    close();
    // syncRail(), not refresh(): refresh() rebuilds the item DOM and would
    // discard any stem highlights the user has applied (same reasoning as
    // the s1:answer/s1:mark/s1:strike handlers in js/app.js). syncRail()
    // still re-renders the rail — so the pencil icon updates — and saves.
    root.S1.app.syncRail();
  }

  function open() {
    var st = root.S1.state.get(), q = root.S1.state.current();
    openForId = q.id;
    var hint = el.querySelector(".noteReviewHint");
    if (hint) hint.hidden = !(st.mode === "study" && st.reasoningRevisions && st.reasoningRevisions[q.id]);
    el.querySelector("#noteBox").value = st.notes[q.id] || "";
    el.hidden = false;
    document.getElementById("Note").classList.add("open");
    el.querySelector("#noteBox").focus();
  }

  function close() {
    el.hidden = true;
    var trigger = document.getElementById("Note");
    trigger.classList.remove("open");
    if (root.S1.studyLayout) trigger = root.S1.studyLayout.toolTrigger(trigger);
    if (typeof trigger.focus === "function") trigger.focus();
  }

  function toggle() { if (el.hidden) open(); else close(); }

  // Called by js/app.js's go() before every navigation (Previous/Next/rail
  // click all funnel through go()). If Notes is open, persists whatever is
  // currently typed against the item it was opened for and closes it, so
  // the dialog can never be left open — silently drifting onto the wrong
  // item — across a navigation. Driver-consistent: classic FRED called
  // exam.saveNotes() on navigation. No-op if Notes isn't open.
  function flush() {
    if (el && !el.hidden) saveAndClose();
  }

  var api = { mount: mount, open: open, close: close, toggle: toggle, flush: flush };
  root.S1 = root.S1 || {};
  root.S1.notes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
