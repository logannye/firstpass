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

  function request(url, method, body) {
    var opts = { method: method, credentials: "same-origin" };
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

  function activeBlock() { return request("/api/block", "GET"); }
  function createBlock(size) { return request("/api/block", "POST", { size: size }); }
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

  var api = {
    activeBlock: activeBlock, createBlock: createBlock, syncResponse: syncResponse,
    activeExamSession: activeExamSession, startExamSession: startExamSession,
    transitionExamSession: transitionExamSession, createExamBlock: createExamBlock,
    endBlock: endBlock, abandonBlock: abandonBlock, flush: flush,
    REQUEST_TIMING_KEY: REQUEST_TIMING_KEY
  };
  if (root.addEventListener) root.addEventListener("online", function () { flush(); });
  root.S1 = root.S1 || {};
  root.S1.api = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
