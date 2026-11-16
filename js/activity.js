(function (root) {
  "use strict";

  // How a block is taken: how long each question was open, each change of
  // answer and of the mark, how often each tool was opened, how the block
  // ended. The design is docs/superpowers/specs/
  // 2026-11-15-student-analytics-design.md.
  //
  // ⚠️ WHAT THIS RECORDS IS COUNTS AND TIMINGS. What the student wrote, which
  // words they marked up and which options they crossed out stay in this
  // browser. Three lines below read those three parts of the state, and each
  // reads only how many there are, or whether there is one. Nothing else in
  // this file may touch them: test/unit/legal.test.mjs counts the uses, and
  // the privacy page says what it holds.
  //
  // ⚠️ NOTHING HERE MAY BREAK THE EXAM. Every function below is called from
  // the exam screen's own handlers, after they have done their work, and
  // every one swallows its own errors: a fault here costs a figure in a
  // report, never an answer or a second of the clock. It is not loaded by
  // the public sample (sample.html), which records nothing.
  //
  // The record is part of the block's state (S1.state.get().activity), so it
  // is saved, loaded and cleared with the block and survives a reload:
  //
  //   { blockId, total, last, open, skip, end, unsent: { id: true },
  //     items: { id: { rev, v: [[at, seconds]], a: [[at, letter]],
  //                    m: [[at, on]], labs, calc } } }
  //
  // `at` is seconds of the block's own clock used so far. `total` is the
  // clock's full length, `last` its reading at the last tick, `open` the
  // question whose visit is open, `unsent` the questions changed since they
  // were last handed over. `skip` says the next second that counts must not:
  // it may hold all the time the page was hidden or the screen was locked.

  // The same limits the server keeps (lib/exam/activity-core.ts).
  var LIST_CAP = 40, COUNT_CAP = 999, REV_CAP = 1000000;
  var STRUCK_CAP = 26, MARKUP_CAP = 200;
  // The block whose record this page has already taken up. A record found
  // for any other block was left by a reload, and is sent once in full.
  var begunFor = null;

  function getState() {
    return root.S1 && root.S1.state && root.S1.state.get ? root.S1.state.get() : null;
  }
  function hasBlock(st) { return !!(st && st.blockStarted && st.blockId); }
  function size(list) { return Array.isArray(list) ? list.length : 0; }
  function whole(value) { value = Math.round(Number(value)); return isFinite(value) ? value : 0; }
  function remaining(st) { return whole(st.blockSecondsRemaining); }

  // An exam block's length is the server's. A study block's is its size.
  function totalSeconds(st) {
    var total = 0;
    if (st.mode === "exam" && st.examSession && st.examSession.block) {
      total = whole(st.examSession.block.durationSeconds);
    } else if (root.S1.blockplan && root.S1.state.count) {
      total = whole(root.S1.blockplan.blockSeconds(root.S1.state.count()));
    }
    return total > 0 ? total : Math.max(0, remaining(st));
  }

  function valid(st) {
    var rec = st.activity;
    return !!(rec && typeof rec === "object" && rec.blockId === st.blockId &&
      rec.items && typeof rec.items === "object" && rec.unsent && typeof rec.unsent === "object");
  }
  // This block's record, or null when there is no block or no record yet.
  function recordOf(st) { return hasBlock(st) && valid(st) ? st.activity : null; }

  function elapsed(st, rec) {
    return Math.max(0, Math.min(rec.total, rec.total - remaining(st)));
  }
  function itemOf(rec, id) {
    var item = rec.items[id];
    if (!item || typeof item !== "object" || !Array.isArray(item.v) || !Array.isArray(item.a) || !Array.isArray(item.m)) {
      item = rec.items[id] = { rev: 0, v: [], a: [], m: [], labs: 0, calc: 0 };
    }
    return item;
  }
  // A change the student made: a visit, an answer, a mark, a tool opened.
  function changed(rec, id, item) {
    item.rev = Math.min(REV_CAP, whole(item.rev) + 1);
    rec.unsent[id] = true;
  }
  // Past the cap a list takes no new entry: its last one is replaced.
  function add(list, entry) {
    if (list.length < LIST_CAP) list.push(entry); else list[list.length - 1] = entry;
  }
  function currentId() {
    var q = root.S1.state.current ? root.S1.state.current() : null;
    return q && q.id != null ? String(q.id) : null;
  }
  function openVisit(st, rec, id) {
    var item = itemOf(rec, id);
    // Past the cap no visit is added, and the time goes to the last one.
    if (item.v.length < LIST_CAP) { item.v.push([elapsed(st, rec), 0]); changed(rec, id, item); }
    rec.open = id;
  }
  function persist() {
    try { if (root.S1.state.save) root.S1.state.save(); } catch (e) { /* not kept across a reload, then */ }
  }

  // Time counts while the page can be seen and the screen is not locked. The
  // lock dialog and the unauthorized-break dialog both leave the clock
  // running, as the exam's do. Any other dialog is the student still at work.
  function counts() {
    var doc = root.document;
    if (doc && doc.visibilityState === "hidden") return false;
    var kind = root.S1.modals && root.S1.modals.activeKind ? root.S1.modals.activeKind() : null;
    return kind !== "lock" && kind !== "unauthorizedbreak";
  }

  // What is sent for one question. A copy, so that what is waiting to be
  // sent does not change under the request layer.
  function wire(st, id, item) {
    var struck = 0, markup = 0, wrote = false;
    try { struck = size(st.strikeouts[id]); } catch (e) { /* counted as none */ }
    try { markup = size(st.annotations[id]); } catch (e) { /* counted as none */ }
    try { wrote = !!st.notes[id]; } catch (e) { /* counted as none */ }
    var pair = function (entry) { return [entry[0], entry[1]]; };
    return {
      itemId: id, rev: whole(item.rev),
      visits: item.v.map(pair), answers: item.a.map(pair), marks: item.m.map(pair),
      struck: Math.min(STRUCK_CAP, struck), highlights: Math.min(MARKUP_CAP, markup), note: wrote,
      labs: Math.min(COUNT_CAP, whole(item.labs)), calc: Math.min(COUNT_CAP, whole(item.calc))
    };
  }

  // Hand `ids` over to be sent. An exam block's go now; a study block's are
  // gathered by the request layer, unless `now` says the page may be about
  // to go. A question counts as sent once it is handed over: the request
  // layer keeps what it could not deliver. If there is no request layer to
  // hand it to, or it throws, the questions stay unsent.
  function send(st, rec, ids, now, end) {
    var items = [];
    ids.forEach(function (id) {
      var item = rec.items[id];
      if (item && typeof item === "object") items.push(wire(st, id, item));
    });
    if (!items.length && !end) return;
    var body = { items: items };
    if (end) body.block = { endedBy: end.endedBy, secondsUsed: end.secondsUsed };
    var handed = false;
    try {
      var api = root.S1.api;
      if (api && typeof api.syncActivity === "function") {
        api.syncActivity(rec.blockId, body, !!now || st.mode === "exam");
        handed = true;
      }
    } catch (e) { handed = false; }
    ids.forEach(function (id) { if (handed) delete rec.unsent[id]; else rec.unsent[id] = true; });
  }

  // The exam screen has come up on a block.
  function begin() {
    var st = getState();
    if (!hasBlock(st)) return;
    var kept = valid(st);
    if (!kept) {
      st.activity = {
        blockId: st.blockId, total: totalSeconds(st), last: remaining(st),
        open: null, skip: false, end: null, unsent: {}, items: {}
      };
    }
    var rec = st.activity;
    // Whatever the clock did while the page was away is not time on a question.
    rec.last = remaining(st);
    rec.skip = false;
    var id = currentId();
    // A reload is not a new visit: the visit that was open stays open.
    var stillOpen = kept && rec.open === id && rec.items[id] && size(rec.items[id].v) > 0;
    if (id != null && !stillOpen) openVisit(st, rec, id);
    // A record a reload left: what the last page had not delivered is gone
    // with that page, so every question goes once more.
    if (kept && begunFor !== st.blockId) send(st, rec, Object.keys(rec.items), false, null);
    begunFor = st.blockId;
    persist();
  }

  // Once a second, after the clocks have moved.
  function tick() {
    var st = getState(), rec = recordOf(st);
    if (!rec) return;
    var now = remaining(st);
    var delta = whole(rec.last) - now;
    rec.last = now;
    if (!counts()) { rec.skip = true; return; }
    // The first second back may hold all the time away.
    if (rec.skip) { rec.skip = false; return; }
    if (!(delta > 0) || rec.open == null) return;
    var item = rec.items[rec.open];
    if (!item || !size(item.v)) return;
    var visit = item.v[item.v.length - 1];
    visit[1] = whole(visit[1]) + delta;
    rec.unsent[rec.open] = true;
  }

  // The current question has changed.
  function moved() {
    var st = getState(), rec = recordOf(st);
    if (!rec) return;
    var id = currentId();
    if (id == null || id === rec.open) return;
    var left = rec.open;
    openVisit(st, rec, id);
    if (left != null) send(st, rec, [left], false, null);
    persist();
  }

  function answered(id, letter) {
    var st = getState(), rec = recordOf(st);
    if (!rec || id == null) return;
    id = String(id);
    var item = itemOf(rec, id);
    add(item.a, [elapsed(st, rec), letter == null ? null : String(letter)]);
    changed(rec, id, item);
    persist();
  }

  function marked(id, on) {
    var st = getState(), rec = recordOf(st);
    if (!rec || id == null) return;
    id = String(id);
    var item = itemOf(rec, id);
    add(item.m, [elapsed(st, rec), !!on]);
    changed(rec, id, item);
    persist();
  }

  // `tool` is "labs" or "calc".
  function opened(tool) {
    if (tool !== "labs" && tool !== "calc") return;
    var st = getState(), rec = recordOf(st);
    if (!rec) return;
    var id = currentId();
    if (id == null) return;
    var item = itemOf(rec, id);
    item[tool] = Math.min(COUNT_CAP, whole(item[tool]) + 1);
    changed(rec, id, item);
    persist();
  }

  // The server has ended the block. Called before the block's state is
  // cleared, which is the last moment the record exists.
  function ended() {
    var st = getState(), rec = recordOf(st);
    if (!rec) return;
    rec.end = { endedBy: remaining(st) <= 0 ? "clock" : "student", secondsUsed: elapsed(st, rec) };
    send(st, rec, Object.keys(rec.unsent), true, rec.end);
  }

  // The page has been hidden. It may not tick again, and it may never come
  // back, so what is unsent goes now.
  function hidden() {
    var st = getState(), rec = recordOf(st);
    if (!rec) return;
    rec.skip = true;
    send(st, rec, Object.keys(rec.unsent), true, null);
    persist();
  }

  // Once, at boot, after the app has added its own listeners to the two
  // buttons: listeners run in the order they were added, so by the time
  // these run the button already says whether the tool is now open.
  function start() {
    var doc = root.document;
    if (!doc || !doc.getElementById) return;
    [["LabValues", "labs"], ["Calculator", "calc"]].forEach(function (pair) {
      var button = doc.getElementById(pair[0]);
      if (!button || !button.addEventListener) return;
      button.addEventListener("click", function () {
        try {
          if (button.classList && button.classList.contains("open")) opened(pair[1]);
        } catch (e) { /* not counted */ }
      });
    });
  }

  function never(fn) {
    return function () {
      try { return fn.apply(null, arguments); } catch (e) { return undefined; }
    };
  }

  var api = {
    start: never(start), begin: never(begin), tick: never(tick), moved: never(moved),
    answered: never(answered), marked: never(marked), opened: never(opened),
    ended: never(ended), hidden: never(hidden)
  };
  root.S1 = root.S1 || {};
  root.S1.activity = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
