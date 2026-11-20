(function (root) {
  "use strict";
  // The public sample block (js/sample-api.js) names its own key, so that
  // trying the sample on the same origin cannot overwrite a real block.
  var KEY = root.S1_STORAGE_KEY || "step1:session";
  var REQUEST_TIMING_KEY = "__s1RequestTiming";
  var questions = [];
  var s = null;
  var checking = new Set();

  function finiteNumber(value) {
    if (value == null || value === "") return null;
    value = Number(value);
    return isFinite(value) ? value : null;
  }

  function instant(value) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    var parsed = typeof value === "number" ? value : Date.parse(value);
    return isFinite(parsed) ? parsed : null;
  }

  function remainingSeconds(deadline, now) {
    return Math.max(0, Math.ceil((deadline - now) / 1000));
  }

  // Convert server deadlines to this browser's wall-clock domain. The local
  // midpoint between request start and response receipt is the least-biased
  // offset estimate available from one request: unlike treating receipt as
  // serverNow, it does not award the whole network trip as extra exam time.
  // Tests and static stubs do not necessarily carry request metadata, so their
  // returned second counts remain a safe relative-deadline fallback.
  function examClockAnchor(snapshot, receivedAt) {
    var timing = snapshot && snapshot.timing || {};
    var transport = snapshot && snapshot[REQUEST_TIMING_KEY];
    var suppliedAt = finiteNumber(receivedAt);
    var startedAt = finiteNumber(transport && transport.requestStartedAt);
    var responseAt = finiteNumber(transport && transport.responseReceivedAt);
    if (responseAt == null) responseAt = suppliedAt == null ? Date.now() : suppliedAt;

    var serverAt = instant(timing.serverNow);
    var validTrip = startedAt != null && startedAt <= responseAt;
    var midpoint = validTrip ? startedAt + (responseAt - startedAt) / 2 : responseAt;
    var offset = serverAt == null ? null : midpoint - serverAt;
    var serverPhaseDeadline = instant(timing.phaseDeadlineAt);
    var serverDayDeadline = instant(timing.dayDeadlineAt);
    var phaseSeconds = finiteNumber(timing.phaseSecondsRemaining);
    if (phaseSeconds == null) phaseSeconds = finiteNumber(snapshot && snapshot.block && snapshot.block.secondsRemaining);
    var daySeconds = finiteNumber(timing.daySecondsRemaining);

    return {
      source: offset != null && serverPhaseDeadline != null && serverDayDeadline != null
        ? (validTrip ? "midpoint" : "server-receipt") : "relative-seconds",
      responseReceivedAt: responseAt,
      serverOffsetMs: offset,
      phaseDeadlineClientMs: offset != null && serverPhaseDeadline != null
        ? serverPhaseDeadline + offset : responseAt + Math.max(0, phaseSeconds || 0) * 1000,
      dayDeadlineClientMs: offset != null && serverDayDeadline != null
        ? serverDayDeadline + offset : responseAt + Math.max(0, daySeconds || 0) * 1000
    };
  }

  function projectedExamClock(snapshot, anchor, now) {
    now = finiteNumber(now);
    if (now == null) now = Date.now();
    var phase = snapshot && snapshot.phase;
    var active = phase === "tutorial" || phase === "block" || phase === "break";
    var phaseSeconds = active ? remainingSeconds(anchor.phaseDeadlineClientMs, now) : 0;
    return {
      phaseSeconds: phaseSeconds,
      blockSeconds: phase === "block" ? phaseSeconds : 0,
      daySeconds: remainingSeconds(anchor.dayDeadlineClientMs, now)
    };
  }

  function updateSnapshotClocks(snapshot, clock) {
    if (!snapshot || !snapshot.timing || !snapshot.block) return;
    try {
      snapshot.timing.phaseSecondsRemaining = clock.phaseSeconds;
      snapshot.timing.daySecondsRemaining = clock.daySeconds;
      snapshot.timing.tutorialSecondsRemaining = snapshot.phase === "tutorial" ? clock.phaseSeconds : 0;
      if (snapshot.phase === "break") snapshot.timing.breakSecondsRemaining = clock.phaseSeconds;
      snapshot.block.secondsRemaining = clock.blockSeconds;
    } catch (e) { /* a frozen fixture still gets exact state-level clocks */ }
  }

  function blank() {
    return {
      blockId: null,
      mode: "study", examSession: null, examSnapshotReceivedAt: null, examClockAnchor: null,
      currentIndex: 0, answers: {}, marked: {}, notes: {}, annotations: {},
      reasoningRevisions: {}, reasoningEdits: {}, reasoningFields: {},
      strikeouts: {}, feedbackMode: "block", checkedAnswers: {},
      blockSecondsRemaining: 60 * 60, daySecondsRemaining: 60 * 60,
      theme: "default", zoom: "zoom100", strikeoutVisible: true,
      strictProctoring: false,
      // Which screen the app opens on. false means the launcher
      // (js/launcher.js) has not been dismissed yet, so there is no block to
      // resume; blockSize records the size that was chosen, for the launcher
      // to preselect if the reader comes back to it.
      blockStarted: false, blockSize: null
    };
  }

  function create(qs) { questions = qs || []; checking.clear(); s = blank(); return s; }
  function get() { return s; }
  function questionIds() { return questions.map(function (q) { return q.id; }); }

  // The chosen answer is never struck out. The USMLE Step 1 tutorial states the
  // first half (choosing a struck-out option removes its strikeout); both
  // halves were MEASURED ON THE DRIVER 2026-11-12 (docs/FINDINGS.md): the
  // strikeout control does nothing on the answer that is chosen, and the other
  // struck options are left as they are.
  function setAnswer(id, letter) {
    if (answerLocked(id)) return;
    s.answers[id] = letter;
    var list = s.strikeouts[id];
    var i = list ? list.indexOf(letter) : -1;
    if (i !== -1) list.splice(i, 1);
  }
  function answerLocked(id) {
    return s.mode === "study" && s.feedbackMode === "item" && (!!s.checkedAnswers[id] || checking.has(id));
  }
  function setChecking(id, pending) {
    if (pending) checking.add(id); else checking.delete(id);
  }
  function feedbackPaused() {
    return !!(s && current() && answerLocked(current().id));
  }
  function recordChecked(result) {
    var q = result && questions.find(function (item) { return item.id === result.itemId; });
    if (s.feedbackMode !== "item" || !q || !q.options.some(function (opt) { return opt.label === result.chosen; }) ||
        !q.options.some(function (opt) { return opt.label === result.answer; }) ||
        result.correct !== (result.chosen === result.answer)) return false;
    checking.delete(q.id);
    if (!s.checkedAnswers[q.id]) setAnswer(q.id, result.chosen);
    s.checkedAnswers[q.id] = result;
    return true;
  }
  function installStudyFeedback(block) {
    s.feedbackMode = block.feedbackMode === "item" ? "item" : "block";
    s.checkedAnswers = {};
    if (s.feedbackMode === "item" && block.checkedAnswers) Object.values(block.checkedAnswers).forEach(recordChecked);
  }
  function toggleMark(id) { s.marked[id] = !s.marked[id]; }
  function setNote(id, text) {
    if (text && text.length) s.notes[id] = text; else delete s.notes[id];
  }
  function setAnnotations(id, records) {
    id = String(id == null ? "" : id);
    if (!questions.some(function (q) { return String(q.id) === id; })) return [];
    var clean = (Array.isArray(records) ? records : []).slice(0, 1000).map(function (record) {
      var rootKey = String(record && record.root || "scope").slice(0, 100);
      var start = Number(record && record.start), end = Number(record && record.end);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
          start < 0 || end <= start || end > 1000000) return null;
      var clean = { root: rootKey, start: start, end: end };
      if (typeof record.quote === "string" && record.quote.length === end - start) clean.quote = record.quote;
      return clean;
    }).filter(Boolean).slice(0, 200);
    if (clean.length) s.annotations[id] = clean; else delete s.annotations[id];
    return clean;
  }
  // Drafts are field-specific. An old, browser-only note or highlight is never
  // uploaded merely because this block was reopened after account saving shipped.
  function installReasoning(block) {
    if (!block.reasoningRevisions) { s.reasoningRevisions = {}; return; }
    var previous = s.reasoningRevisions || {};
    var saved = block.reasoningByItem || {};
    s.reasoningRevisions = block.reasoningRevisions;
    questionIds().forEach(function (id) {
      var remote = saved[id], fields = s.reasoningFields[id] || {};
      var localOnly = (s.annotations[id] || []).filter(function (r) { return !r.quote; });
      if (previous[id] && previous[id] !== s.reasoningRevisions[id]) {
        delete s.reasoningEdits[id];
        delete s.notes[id];
        localOnly = [];
        setAnnotations(id, []);
      }
      var draft = s.reasoningEdits[id] || {};
      if ((remote && remote.note) || fields.note || "note" in draft) {
        setNote(id, "note" in draft ? draft.note : remote && remote.note || "");
        fields.note = true;
      }
      if (remote || fields.highlights || "highlights" in draft) {
        var ranges = "highlights" in draft ? draft.highlights : remote && remote.highlights || [];
        setAnnotations(id, localOnly.concat(ranges));
        fields.highlights = true;
      }
      if (fields.note || fields.highlights) s.reasoningFields[id] = fields;
    });
    save();
  }

  function editReasoning(id, field) {
    var revision = s.reasoningRevisions[id];
    if (s.mode !== "study" || !revision) return;
    var value = field === "note" ? s.notes[id] || "" :
      (s.annotations[id] || []).filter(function (range) { return typeof range.quote === "string"; });
    var draft = Object.assign({}, s.reasoningEdits[id] || {}, { revision: revision });
    draft[field] = value;
    s.reasoningEdits[id] = draft;
    (s.reasoningFields[id] || (s.reasoningFields[id] = {}))[field] = true;
    save();
  }

  function acknowledgeReasoning(blockId, id, sent) {
    if (s.blockId !== blockId || !s.reasoningEdits[id]) return;
    var draft = s.reasoningEdits[id];
    if (draft.revision !== sent.revision) return;
    var remaining = Object.assign({}, draft);
    ["note", "highlights"].forEach(function (field) {
      if (field in sent && draft[field] === sent[field]) delete remaining[field];
    });
    if ("note" in remaining || "highlights" in remaining) s.reasoningEdits[id] = remaining;
    else delete s.reasoningEdits[id];
    save();
  }
  function toggleStrikeout(id, letter) {
    if (answerLocked(id)) return;
    var list = s.strikeouts[id] || (s.strikeouts[id] = []);
    var i = list.indexOf(letter);
    // Removing always works, so a block stored before this rule with its
    // answer struck out can be cleared; adding is refused for the answer.
    if (i !== -1) list.splice(i, 1);
    else if (s.answers[id] !== letter) list.push(letter);
  }
  function isStruck(id, letter) {
    return (s.strikeouts[id] || []).indexOf(letter) !== -1;
  }
  function goto_(index) {
    s.currentIndex = Math.max(0, Math.min(questions.length - 1, index));
    return s.currentIndex;
  }
  function current() { return questions[s.currentIndex]; }
  function count() { return questions.length; }

  function railItems() {
    return questions.map(function (q) {
      return {
        id: q.id,
        answered: Object.prototype.hasOwnProperty.call(s.answers, q.id),
        marked: !!s.marked[q.id],
        hasNote: !!s.notes[q.id]
      };
    });
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ids: questionIds(), state: s }));
    } catch (e) { /* private browsing or quota — session simply is not persisted */ }
  }

  function load(blockId) {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw) return false;
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return false; }
    if (!parsed || !parsed.ids || !parsed.state) return false;
    // Older Study records did not name a mode. A sealed identity still
    // distinguishes them from this tab’s unrelated work.
    if (blockId && (parsed.state.blockId !== blockId || (parsed.state.mode && parsed.state.mode !== "study") ||
        parsed.state.blockStarted === false)) return false;
    // Refuse a session saved against a different question set.
    var mine = questionIds();
    if (parsed.ids.length !== mine.length) return false;
    for (var i = 0; i < mine.length; i++) if (parsed.ids[i] !== mine[i]) return false;
    s = Object.assign(blank(), parsed.state);
    var loadedAnnotations = s.annotations;
    s.annotations = {};
    if (loadedAnnotations && typeof loadedAnnotations === "object") {
      mine.forEach(function (id) { setAnnotations(id, loadedAnnotations[id]); });
    }
    return true;
  }

  // The ids of a saved session, WITHOUT validating them against the current
  // question set. load() cannot answer this: it compares against
  // questionIds(), which needs create() to have run, and create() needs to
  // know which subset of the bank the block was — which is exactly what is
  // being asked. Returns null when there is nothing usable stored.
  function savedIds() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
    if (!raw) return null;
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return null; }
    if (!parsed || !Array.isArray(parsed.ids) || !parsed.ids.length || !parsed.state) return null;
    return parsed.ids;
  }

  // Display preferences are not block state. Every transition between blocks
  // goes through create(), which installs a blank state — so without carrying
  // these across, choosing a dark theme and then starting, abandoning or
  // ending a block would silently put it back to light. Named rather than
  // inlined because THREE transitions need it and the first version of this
  // only remembered one of them.
  // blockSize is in here for a different reason from the rest: it is not a
  // display setting, it is the launcher's memory of the length the reader last
  // chose, so that returning to the launcher preselects it (js/launcher.js).
  // Without it, abandoning a 20-item block offered 40 on the way back.
  var PREFS = ["theme", "zoom", "strikeoutVisible", "blockSize"];

  function capturePrefs() {
    if (!s) return null;
    var out = {};
    PREFS.forEach(function (k) { out[k] = s[k]; });
    return out;
  }

  function restorePrefs(prefs) { if (prefs) Object.assign(s, prefs); }

  // Install a Study block over its questions. Without a matching saved block,
  // both clocks start fresh and only display preferences carry forward.
  function beginBlock(qs, seconds, blockId) {
    var prefs = capturePrefs();
    create(qs);
    // Both a fresh request and a reload can return an already-active block.
    // Restore its work only when its server ID and ordered question set match.
    if (blockId && load(blockId)) return s;
    restorePrefs(prefs);
    s.blockId = blockId || null;
    s.mode = "study";
    s.strictProctoring = false;
    s.examSession = null;
    s.examSnapshotReceivedAt = null;
    s.examClockAnchor = null;
    s.blockStarted = true;
    s.blockSize = qs.length;
    s.blockSecondsRemaining = seconds;
    s.daySecondsRemaining = seconds;
    save();
    return s;
  }

  // Install a server-issued Exam Mode block. Unlike Study Mode, neither clock
  // is invented from item count: both are projected from authoritative server
  // deadlines anchored by the request midpoint.
  function beginExamBlock(qs, block, receivedAt) {
    if (!block || block.mode !== "exam" || !block.session) {
      throw new Error("beginExamBlock requires an Exam Mode block payload");
    }
    var prefs = capturePrefs();
    create(qs);
    restorePrefs(prefs);
    s.mode = "exam";
    s.strictProctoring = true;
    s.blockStarted = true;
    s.blockSize = qs.length;
    s.blockId = block.blockId || null;
    applyExamSnapshot(block.session, receivedAt);
    save();
    return s;
  }

  function applyExamSnapshot(snapshot, receivedAt) {
    if (!snapshot || snapshot.mode !== "exam" || !snapshot.timing || !snapshot.block) {
      throw new Error("invalid Exam Mode session snapshot");
    }
    s.mode = "exam";
    s.examSession = snapshot;
    s.examClockAnchor = examClockAnchor(snapshot, receivedAt);
    s.examSnapshotReceivedAt = s.examClockAnchor.responseReceivedAt;

    // js/app.js's tutorial/break display starts with the snapshot's numeric
    // fields and subtracts from its own supplied receipt baseline. Rebase those
    // fields there, while state itself starts at the actual measured response
    // time carried non-enumerably by js/api.js.
    var appBaseline = finiteNumber(receivedAt);
    if (appBaseline == null) appBaseline = s.examClockAnchor.responseReceivedAt;
    updateSnapshotClocks(snapshot, projectedExamClock(snapshot, s.examClockAnchor, appBaseline));
    var current = projectedExamClock(snapshot, s.examClockAnchor, s.examClockAnchor.responseReceivedAt);
    s.blockSecondsRemaining = current.blockSeconds;
    s.daySecondsRemaining = current.daySeconds;
    return s;
  }

  // Keep rendering between server reads without trusting interval cadence. The
  // absolute derived deadlines survive throttled tabs and serialization; a
  // reload still fetches a fresh snapshot before the exam shell is shown.
  function refreshExamClock(now) {
    if (!s || s.mode !== "exam" || !s.examSession) return s;
    now = finiteNumber(now);
    if (now == null) now = Date.now();
    if (!s.examClockAnchor) {
      // Backward-compatible fallback for a pre-anchor localStorage payload.
      var elapsed = Math.max(0, Math.floor((now - Number(s.examSnapshotReceivedAt || 0)) / 1000));
      s.blockSecondsRemaining = Math.max(0,
        Number(s.examSession.block.secondsRemaining || 0) - elapsed);
      s.daySecondsRemaining = Math.max(0,
        Number(s.examSession.timing.daySecondsRemaining || 0) - elapsed);
      return s;
    }
    var clock = projectedExamClock(s.examSession, s.examClockAnchor, now);
    // Moving the local wall clock backward must never mint exam time. A fresh
    // server snapshot may increase a value legitimately; applyExamSnapshot()
    // installs that value directly before this monotonic clamp takes over.
    s.blockSecondsRemaining = Math.min(s.blockSecondsRemaining, clock.blockSeconds);
    s.daySecondsRemaining = Math.min(s.daySecondsRemaining, clock.daySeconds);
    updateSnapshotClocks(s.examSession, {
      phaseSeconds: s.examSession.phase === "block" ? s.blockSecondsRemaining : clock.phaseSeconds,
      blockSeconds: s.blockSecondsRemaining,
      daySeconds: s.daySecondsRemaining
    });
    return s;
  }

  // The server's id for the block in progress. Kept in state so a reload can
  // sync responses for the block it resumed, not a stale one.
  function setBlockId(id) { s.blockId = id; save(); }

  function reset() {
    s = blank();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
  }

  // Leave the current block for good — abandoned from Settings, or finished
  // via End Block — and return to a state with no block in it. Distinct from
  // reset(): reset() is a full wipe including display preferences, which is
  // right for a test fixture and wrong for a reader who just changed their
  // mind about the block length and expects their theme to still be theirs.
  function abandonBlock() {
    var prefs = capturePrefs();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
    create([]);
    restorePrefs(prefs);
    return s;
  }

  var api = {
    create: create, get: get, setAnswer: setAnswer, toggleMark: toggleMark,
    setBlockId: setBlockId, installStudyFeedback: installStudyFeedback, recordChecked: recordChecked,
    answerLocked: answerLocked, setChecking: setChecking, feedbackPaused: feedbackPaused,
    setNote: setNote, setAnnotations: setAnnotations,
    installReasoning: installReasoning, editReasoning: editReasoning, acknowledgeReasoning: acknowledgeReasoning,
    toggleStrikeout: toggleStrikeout, isStruck: isStruck,
    goto: goto_, current: current, count: count, railItems: railItems,
    save: save, load: load, reset: reset,
    savedIds: savedIds, beginBlock: beginBlock, beginExamBlock: beginExamBlock,
    applyExamSnapshot: applyExamSnapshot, refreshExamClock: refreshExamClock,
    abandonBlock: abandonBlock
  };
  root.S1 = root.S1 || {};
  root.S1.state = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
