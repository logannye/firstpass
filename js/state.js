(function (root) {
  "use strict";
  var KEY = "step1:session";
  var questions = [];
  var s = null;

  function blank() {
    return {
      blockId: null,
      currentIndex: 0, answers: {}, marked: {}, notes: {},
      strikeouts: {},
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

  function create(qs) { questions = qs || []; s = blank(); return s; }
  function get() { return s; }
  function questionIds() { return questions.map(function (q) { return q.id; }); }

  function setAnswer(id, letter) { s.answers[id] = letter; }
  function toggleMark(id) { s.marked[id] = !s.marked[id]; }
  function setNote(id, text) {
    if (text && text.length) s.notes[id] = text; else delete s.notes[id];
  }
  function toggleStrikeout(id, letter) {
    var list = s.strikeouts[id] || (s.strikeouts[id] = []);
    var i = list.indexOf(letter);
    if (i === -1) list.push(letter); else list.splice(i, 1);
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

  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw) return false;
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return false; }
    if (!parsed || !parsed.ids || !parsed.state) return false;
    // Refuse a session saved against a different question set.
    var mine = questionIds();
    if (parsed.ids.length !== mine.length) return false;
    for (var i = 0; i < mine.length; i++) if (parsed.ids[i] !== mine[i]) return false;
    s = Object.assign(blank(), parsed.state);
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
  var PREFS = ["theme", "zoom", "strikeoutVisible", "strictProctoring", "blockSize"];

  function capturePrefs() {
    if (!s) return null;
    var out = {};
    PREFS.forEach(function (k) { out[k] = s[k]; });
    return out;
  }

  function restorePrefs(prefs) { if (prefs) Object.assign(s, prefs); }

  // Start a fresh block over `qs`, with `seconds` on both clocks. Deliberately
  // built on create() (which installs a blank state) rather than mutating the
  // current one: beginning a block must not inherit answers, marks, notes or a
  // part-spent clock from whatever came before it.
  function beginBlock(qs, seconds) {
    var prefs = capturePrefs();
    create(qs);
    restorePrefs(prefs);
    s.blockStarted = true;
    s.blockSize = qs.length;
    s.blockSecondsRemaining = seconds;
    s.daySecondsRemaining = seconds;
    save();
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
    setBlockId: setBlockId,
    setNote: setNote, toggleStrikeout: toggleStrikeout, isStruck: isStruck,
    goto: goto_, current: current, count: count, railItems: railItems,
    save: save, load: load, reset: reset,
    savedIds: savedIds, beginBlock: beginBlock, abandonBlock: abandonBlock
  };
  root.S1 = root.S1 || {};
  root.S1.state = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
