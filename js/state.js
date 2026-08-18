(function (root) {
  "use strict";
  var KEY = "step1:session";
  var questions = [];
  var s = null;

  function blank() {
    return {
      currentIndex: 0, answers: {}, marked: {}, notes: {},
      strikeouts: {}, highlights: {},
      blockSecondsRemaining: 60 * 60, daySecondsRemaining: 60 * 60,
      theme: "default", zoom: "zoom100", strikeoutVisible: true,
      strictProctoring: false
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

  function reset() {
    s = blank();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
  }

  var api = {
    create: create, get: get, setAnswer: setAnswer, toggleMark: toggleMark,
    setNote: setNote, toggleStrikeout: toggleStrikeout, isStruck: isStruck,
    goto: goto_, current: current, count: count, railItems: railItems,
    save: save, load: load, reset: reset
  };
  root.S1 = root.S1 || {};
  root.S1.state = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
