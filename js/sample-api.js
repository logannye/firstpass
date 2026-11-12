(function (root) {
  "use strict";

  // The public sample block's stand-in for js/api.js. sample.html loads this
  // file in that one's place, so the sample has NO network surface at all:
  // nothing here calls fetch, and test/unit/sample.test.mjs fails if that
  // changes. The block is the five questions in data/sample-items.js, and it
  // is graded here, in the browser, because those questions are public.
  //
  // Same interface as js/api.js, so js/app.js and js/modals.js run unchanged.
  // Every method answers with a promise, as the real ones do.

  // The sample shares an origin with the signed-in exam. Its saved state goes
  // under its own key (read by js/state.js) so that trying the sample can
  // never overwrite the notes and highlights of a real block in progress.
  root.S1_STORAGE_KEY = "step1:sample";

  var BLOCK_KEY = "step1:sample:block";
  var memory = null; // the fallback when storage is unavailable (private mode)

  function sample() { return root.STEP1_SAMPLE || { items: [] }; }

  function seconds() {
    var n = sample().items.length;
    var plan = root.S1 && root.S1.blockplan;
    return plan && plan.blockSeconds ? plan.blockSeconds(n) : n * 90;
  }

  // The shape /api/block serves: the question without its answer. The key is
  // public on this page, but nothing that renders a question should hold it.
  function publicItem(q) {
    var out = { id: q.id, stem: q.stem, options: q.options };
    if (Array.isArray(q.stemBlocks)) out.stemBlocks = q.stemBlocks;
    if (Array.isArray(q.optionHeaders)) out.optionHeaders = q.optionHeaders;
    return out;
  }

  function stored() {
    try { return root.localStorage.getItem(BLOCK_KEY) || memory; } catch (e) { return memory; }
  }
  function store(id) {
    memory = id;
    try {
      if (id) root.localStorage.setItem(BLOCK_KEY, id);
      else root.localStorage.removeItem(BLOCK_KEY);
    } catch (e) { /* the in-memory copy still holds for this page load */ }
  }

  function block(id) {
    return { blockId: id, seconds: seconds(), items: sample().items.map(publicItem) };
  }

  function activeBlock() {
    var id = stored();
    return Promise.resolve(id ? block(id) : { blockId: null });
  }

  // The size the start screen asks for is ignored: the sample is one fixed
  // block. A reload in the middle of it resumes the same block.
  function createBlock() {
    var id = stored() || "sample-" + Date.now();
    store(id);
    return Promise.resolve(block(id));
  }

  function optionText(q, letter) {
    var option = (q.options || []).filter(function (o) { return o.label === letter; })[0];
    return option ? option.text : null;
  }

  function grade(responses) {
    var chosenById = {};
    (Array.isArray(responses) ? responses : []).forEach(function (r) {
      if (r && r.itemId != null) chosenById[r.itemId] = r.chosen == null ? null : String(r.chosen);
    });
    var results = sample().items.map(function (q) {
      var chosen = Object.prototype.hasOwnProperty.call(chosenById, q.id) ? chosenById[q.id] : null;
      return {
        itemId: q.id, chosen: chosen, answer: q.answer,
        correct: chosen != null && chosen === q.answer,
        chosenText: chosen == null ? null : optionText(q, chosen),
        answerText: optionText(q, q.answer)
      };
    });
    return {
      results: results,
      score: {
        right: results.filter(function (r) { return r.correct; }).length,
        total: results.length
      }
    };
  }

  // The id is ignored: there is only ever the one sample block.
  function endBlock(_id, responses) {
    store(null);
    return Promise.resolve(grade(responses));
  }

  function abandonBlock() {
    store(null);
    return Promise.resolve({ ok: true });
  }

  var unavailable = function () {
    return Promise.reject(new Error("the sample block has no Exam Mode"));
  };

  var api = {
    activeBlock: activeBlock, createBlock: createBlock,
    endBlock: endBlock, abandonBlock: abandonBlock,
    // Answers live in js/state.js's localStorage copy; there is no server to
    // sync them to.
    syncResponse: function () {},
    flush: function () { return Promise.resolve(); },
    activeExamSession: function () { return Promise.resolve({ session: null }); },
    startExamSession: unavailable, transitionExamSession: unavailable, createExamBlock: unavailable,
    grade: grade, seconds: seconds
  };
  root.S1 = root.S1 || {};
  root.S1.api = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
