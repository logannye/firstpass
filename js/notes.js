(function (root) {
  "use strict";
  var el = null;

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
    el.hidden = true;
    el.innerHTML =
      '<div class="handle">' +
        '<h2>Notepad</h2>' +
        '<button class="closeButton" type="button" title="Close">' + icons.svg("x") + '</button>' +
      '</div>' +
      '<div class="modal-dialog" role="dialog" aria-label="Notes" aria-describedby="noteBox">' +
        '<textarea id="noteBox" aria-label="Notes for this item" maxlength="700"></textarea>' +
      '</div>' +
      '<button class="saveandclose" type="button">Save and Close</button>' +
      '<button class="deletenote" type="button">Delete Note</button>';
    document.body.appendChild(el);

    el.querySelector(".closeButton").addEventListener("click", close);
    el.querySelector(".saveandclose").addEventListener("click", function () {
      root.S1.state.setNote(root.S1.state.current().id, el.querySelector("#noteBox").value);
      close();
      // syncRail(), not refresh(): refresh() rebuilds the item DOM and would
      // discard any stem highlights the user has applied (same reasoning as
      // the s1:answer/s1:mark/s1:strike handlers in js/app.js). syncRail()
      // still re-renders the rail — so the pencil icon updates — and saves.
      root.S1.app.syncRail();
    });
    el.querySelector(".deletenote").addEventListener("click", function () {
      root.S1.state.setNote(root.S1.state.current().id, "");
      el.querySelector("#noteBox").value = "";
      close();
      root.S1.app.syncRail();
    });
  }

  function open() {
    var st = root.S1.state.get(), q = root.S1.state.current();
    el.querySelector("#noteBox").value = st.notes[q.id] || "";
    el.hidden = false;
    document.getElementById("Note").classList.add("open");
    el.querySelector("#noteBox").focus();
  }

  function close() {
    el.hidden = true;
    document.getElementById("Note").classList.remove("open");
  }

  function toggle() { if (el.hidden) open(); else close(); }

  var api = { mount: mount, open: open, close: close, toggle: toggle };
  root.S1 = root.S1 || {};
  root.S1.notes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
