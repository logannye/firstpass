(function (root) {
  "use strict";

  // The ONLY place this application calls fetch. Everything else in js/ goes
  // through here, which is what makes the network surface auditable by eye and
  // stubbable in test/launcher-flow.test.mjs and test/pixel.test.mjs.
  //
  // Local edits persist in localStorage (js/state.js), and the UI does not
  // wait for the network. Exam reporting counts only answers the server
  // accepts before its cutoff; a browser draft is not an acknowledgement.

  var pending = {};   // "blockId|itemId" -> accumulated patch
  var inFlight = {}; // one write at a time per item, in the order it was edited
  var timer = null;
  var DEBOUNCE_MS = 2000;
  var REQUEST_TIMING_KEY = "__s1RequestTiming";

  function now() {
    var clock = root.Date && typeof root.Date.now === "function" ? root.Date : Date;
    var value = Number(clock.now());
    return isFinite(value) ? value : Date.now();
  }

  // The session snapshot contains a server timestamp and absolute deadlines.
  // Preserve the two client-side observations needed for an NTP-style midpoint
  // offset without putting transport bookkeeping into JSON/localStorage or API
  // snapshots inspected by the rest of the app.
  function attachRequestTiming(value, startedAt, receivedAt) {
    if (!value || typeof value !== "object") return value;
    var timing = Object.freeze({
      requestStartedAt: startedAt,
      responseReceivedAt: receivedAt
    });
    [value, value.session].forEach(function (target) {
      if (!target || typeof target !== "object") return;
      try {
        Object.defineProperty(target, REQUEST_TIMING_KEY, {
          value: timing, enumerable: false, configurable: true
        });
      } catch (e) { /* fresh JSON is extensible; a frozen test stub safely falls back */ }
    });
    return value;
  }

  // `keepalive` lets a request that was sent as the page is hidden finish
  // after the page has gone. Only a recording asks for it.
  function request(url, method, body, keepalive) {
    var opts = { method: method, credentials: "same-origin" };
    if (keepalive) opts.keepalive = true;
    if (body) {
      opts.headers = { "Content-Type": "application/json" };
      opts.body = JSON.stringify(body);
    }
    var startedAt = now();
    return root.fetch(url, opts).then(function (res) {
      if (!res.ok) {
        // A refusal can carry a reason the reader should be told (429: the
        // daily question limit, with the time it lifts). The status and the
        // body travel on the error so the caller can tell that apart from a
        // server that could not be reached. A body that is not JSON is null.
        var failure = new Error(method + " " + url + " -> " + res.status);
        failure.status = res.status;
        var read = typeof res.json === "function" ? res.json() : null;
        return Promise.resolve(read).then(null, function () { return null; }).then(function (detail) {
          failure.body = detail && typeof detail === "object" ? detail : null;
          throw failure;
        });
      }
      return res.json().then(function (value) {
        return attachRequestTiming(value, startedAt, now());
      });
    });
  }

  function resumeWork() { return request("/api/block?resume=1", "GET"); }
  function activeBlock() { return request("/api/block", "GET"); }
  function studyAvailability(focus) {
    var query = new URLSearchParams({ availability: "study" });
    Object.keys(focus).forEach(function (key) { query.set(key, focus[key]); });
    return request("/api/block?" + query.toString(), "GET");
  }
  function createBlock(size, focus, feedbackMode) {
    var body = { size: size };
    if (focus) body.focus = focus;
    if (feedbackMode === "item") body.feedbackMode = "item";
    return request("/api/block", "POST", body);
  }
  function checkAnswer(blockId, itemId, chosen) {
    return request("/api/block/" + encodeURIComponent(blockId) + "/check", "POST", { itemId: itemId, chosen: chosen });
  }
  function activeExamSession() { return request("/api/exam-session", "GET"); }
  function startExamSession() { return request("/api/exam-session", "POST"); }
  function transitionExamSession(id, action, expectedVersion) {
    var body = { action: action };
    if (expectedVersion != null) body.expectedVersion = expectedVersion;
    return request("/api/exam-session/" + id + "/transition", "POST", body);
  }
  function createExamBlock(sessionId) {
    return request("/api/block", "POST", { mode: "exam", sessionId: sessionId });
  }
  function discardPending(id) {
    Object.keys(pending).forEach(function (key) {
      if (key.slice(0, String(id).length + 1) === String(id) + "|") delete pending[key];
    });
  }
  function endBlock(id, responses) {
    var body = Array.isArray(responses) ? { responses: responses } : null;
    return request("/api/block/" + id + "/end", "POST", body).then(function (out) {
      discardPending(id);
      return out;
    });
  }
  function abandonBlock(id) {
    return request("/api/block/" + id + "/abandon", "POST").then(function (out) {
      discardPending(id);
      return out;
    });
  }

  // One write at a time per item, using its most recent durable local draft.
  // The terminal snapshot also includes unsaved fields, so an offline edit can
  // be committed atomically with grading even when an earlier PATCH failed.
  var reasoningWrites = {};
  function syncReasoning(blockId, itemId) {
    var key = blockId + "|" + itemId, state = root.S1.state;
    if (reasoningWrites[key]) return reasoningWrites[key].then(function () { return syncReasoning(blockId, itemId); });
    var active = state.get();
    var draft = active.blockId === blockId && active.reasoningEdits && active.reasoningEdits[itemId];
    if (!draft) return Promise.resolve();
    var body = Object.assign({ itemId: itemId }, draft);
    var send = request("/api/block/" + encodeURIComponent(blockId) + "/reasoning", "PATCH", body, true)
      .then(function () { state.acknowledgeReasoning(blockId, itemId, draft); }, function () { /* retry on resume, online, or submission */ })
      .then(function () { delete reasoningWrites[key]; });
    reasoningWrites[key] = send;
    return send;
  }

  // Study Mode coalesces edits. Exam Mode sends them now: its server cutoff
  // cannot accept a final snapshot after expiry to rescue a two-second delay.
  function syncResponse(blockId, itemId, patch, immediate) {
    var key = blockId + "|" + itemId;
    var merged = { blockId: blockId, itemId: itemId };
    var prev = pending[key];
    var k;
    if (prev) for (k in prev) if (Object.prototype.hasOwnProperty.call(prev, k)) merged[k] = prev[k];
    for (k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) merged[k] = patch[k];
    pending[key] = merged;

    if (immediate) return flush();
    if (timer) return;
    timer = root.setTimeout(function () { flush(); }, DEBOUNCE_MS);
  }

  function requeue(key, failed) {
    // A newer local edit wins over the failed payload, but fields that were
    // not edited again must remain queued. The next answer/mark, visibility
    // flush, or online event retries the complete merged response.
    var newer = pending[key], merged = {}, k;
    for (k in failed) if (Object.prototype.hasOwnProperty.call(failed, k)) merged[k] = failed[k];
    if (newer) for (k in newer) if (Object.prototype.hasOwnProperty.call(newer, k)) merged[k] = newer[k];
    pending[key] = merged;
  }

  function sendPending(key) {
    // Read the latest pending patch after the earlier request finishes. This
    // also merges any failed earlier fields with the student's newer edit.
    if (inFlight[key]) return inFlight[key].then(function () { return sendPending(key); });
    var p = pending[key];
    if (!p) return Promise.resolve();
    delete pending[key];
    var body = { itemId: p.itemId };
    if ("chosen" in p) body.chosen = p.chosen;
    if ("marked" in p) body.marked = p.marked;
    var job = request("/api/block/" + p.blockId + "/response", "PATCH", body)
      .catch(function () { requeue(key, p); return null; })
      .then(function () {
        if (inFlight[key] === job) delete inFlight[key];
      });
    inFlight[key] = job;
    return job;
  }

  function flush() {
    if (timer) { root.clearTimeout(timer); timer = null; }
    var keys = Object.keys(pending);
    Object.keys(inFlight).forEach(function (key) {
      if (keys.indexOf(key) < 0) keys.push(key);
    });
    var jobs = keys.map(sendPending);
    return Promise.all(jobs).then(function () { return undefined; });
  }

  // ---- Recording how a block is taken -------------------------------------
  //
  // How long each question was open, each change of answer and of the mark,
  // how often each tool was used (js/activity.js gathers it; the design is
  // docs/superpowers/specs/2026-11-15-student-analytics-design.md).
  //
  // ⚠️ A QUEUE OF ITS OWN. It shares request() with the code above and
  // nothing else: not `pending`, not `inFlight`, not `timer`. flush() neither
  // sends a recording nor waits for one, and endBlock() and abandonBlock()
  // do not either. A recording may fail, hang or be refused, and what that
  // costs is a figure in a report, never an answer. test/unit/
  // api-seam.test.mjs and test/activity-flow.test.mjs hold this.
  //
  // What a question's record holds is not this file's business: a record is
  // passed on as it is given, and the only part of it read here is the id of
  // its question, to tell a newer record of a question from an older one.
  var gathered = {};      // block id -> what has not been sent yet
  var sending = null;     // the round of requests in progress, if any
  var sendAgain = false;  // something asked to send while a round was open
  var gatherTimer = null;
  // A request that has not been answered in this long is treated as failed,
  // so that one stuck request cannot hold every later record.
  var GIVE_UP_MS = 20000;

  // `newer` over `older`: a question's later record replaces its earlier one
  // (in the earlier one's place), and so does how the block ended.
  function mergeRecords(older, newer) {
    var out = { items: [] }, place = {};
    [older, newer].forEach(function (part) {
      if (!part || typeof part !== "object") return;
      if (Array.isArray(part.items)) part.items.forEach(function (record) {
        if (!record || typeof record !== "object") return;
        var id = String(record.itemId);
        if (Object.prototype.hasOwnProperty.call(place, id)) out.items[place[id]] = record;
        else { place[id] = out.items.length; out.items.push(record); }
      });
      if (part.block) out.block = part.block;
    });
    return out;
  }

  // The server's answer was no, and would be no again to the same record: it
  // was malformed, too long, or its block is closed or is not this
  // student's. Signed out (401), too slow (408) and too many (429) pass.
  function refusedForGood(failure) {
    var status = failure && failure.status;
    return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
  }

  // One block's gathered record, as one request. The promise always
  // resolves. A record that could not be delivered goes back under anything
  // that gathered meanwhile.
  function sendRecords(blockId) {
    var sent = gathered[blockId];
    if (!sent) return Promise.resolve();
    delete gathered[blockId];
    return new Promise(function (resolve) {
      var over = false, giveUp = null;
      function done(keep) {
        if (over) return;
        over = true;
        if (giveUp) root.clearTimeout(giveUp);
        if (keep) gathered[blockId] = mergeRecords(sent, gathered[blockId]);
        resolve();
      }
      try {
        giveUp = root.setTimeout(function () { done(true); }, GIVE_UP_MS);
        request("/api/block/" + blockId + "/activity", "PATCH", sent, true).then(
          function () { done(false); },
          function (failure) { done(!refusedForGood(failure)); }
        );
      } catch (e) { done(true); }
    });
  }

  // One request at a time, a block after another, so that a block whose
  // record cannot be delivered does not hold up the next. Asked again while
  // a round is open, it goes round once more when that one is over, with
  // whatever has gathered. A failure by itself does not start a round: the
  // record waits for the next thing to send, the next flushActivity(), or
  // the browser coming back online.
  function flushActivity() {
    if (gatherTimer) { root.clearTimeout(gatherTimer); gatherTimer = null; }
    if (sending) { sendAgain = true; return sending; }
    var ids = Object.keys(gathered);
    if (!ids.length) return Promise.resolve();
    sendAgain = false;
    var round = new Promise(function (resolve) {
      var i = 0;
      (function next() {
        if (i >= ids.length) { resolve(); return; }
        sendRecords(ids[i++]).then(next);
      })();
    });
    sending = round.then(function () {
      sending = null;
      if (sendAgain) return flushActivity();
    });
    return sending;
  }

  // Never throws, and returns nothing to wait on. Exam Mode and the moments
  // a page may be about to go (`immediate`) send now; otherwise what gathers
  // in two seconds goes as one request.
  function syncActivity(blockId, records, immediate) {
    try {
      gathered[blockId] = mergeRecords(gathered[blockId], records);
      if (immediate) { flushActivity(); return; }
      if (gatherTimer) return;
      gatherTimer = root.setTimeout(function () { gatherTimer = null; flushActivity(); }, DEBOUNCE_MS);
    } catch (e) { /* a recording is never worth an error on the exam screen */ }
  }

  var api = {
    resumeWork: resumeWork, activeBlock: activeBlock, studyAvailability: studyAvailability, createBlock: createBlock, checkAnswer: checkAnswer, syncResponse: syncResponse, syncReasoning: syncReasoning,
    syncActivity: syncActivity, flushActivity: flushActivity,
    activeExamSession: activeExamSession, startExamSession: startExamSession,
    transitionExamSession: transitionExamSession, createExamBlock: createExamBlock,
    endBlock: endBlock, abandonBlock: abandonBlock, flush: flush,
    REQUEST_TIMING_KEY: REQUEST_TIMING_KEY
  };
  if (root.addEventListener) root.addEventListener("online", function () { flush(); flushActivity(); });
  root.S1 = root.S1 || {};
  root.S1.api = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
