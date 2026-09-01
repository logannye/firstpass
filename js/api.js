(function (root) {
  "use strict";

  // The ONLY place this application calls fetch. Everything else in js/ goes
  // through here, which is what makes the network surface auditable by eye and
  // stubbable in test/launcher-flow.test.mjs and test/pixel.test.mjs.
  //
  // localStorage remains the PRIMARY write path (js/state.js). This is a sync
  // target: the UI never waits on it, and a dropped connection does not
  // interrupt a block.

  var pending = {};   // "blockId|itemId" -> accumulated patch
  var timer = null;
  var DEBOUNCE_MS = 2000;

  function request(url, method, body) {
    var opts = { method: method, credentials: "same-origin" };
    if (body) {
      opts.headers = { "Content-Type": "application/json" };
      opts.body = JSON.stringify(body);
    }
    return root.fetch(url, opts).then(function (res) {
      if (!res.ok) throw new Error(method + " " + url + " -> " + res.status);
      return res.json();
    });
  }

  function activeBlock() { return request("/api/block", "GET"); }
  function createBlock(size) { return request("/api/block", "POST", { size: size }); }
  function endBlock(id) { return request("/api/block/" + id + "/end", "POST"); }
  function abandonBlock(id) { return request("/api/block/" + id + "/abandon", "POST"); }

  // Coalesce: answering, re-answering and then marking the same item is ONE
  // write, not three. Without this, every strikeout click is a request.
  function syncResponse(blockId, itemId, patch) {
    var key = blockId + "|" + itemId;
    var merged = { blockId: blockId, itemId: itemId };
    var prev = pending[key];
    var k;
    if (prev) for (k in prev) if (Object.prototype.hasOwnProperty.call(prev, k)) merged[k] = prev[k];
    for (k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) merged[k] = patch[k];
    pending[key] = merged;

    if (timer) return;
    timer = root.setTimeout(function () { flush(); }, DEBOUNCE_MS);
  }

  function flush() {
    if (timer) { root.clearTimeout(timer); timer = null; }
    var keys = Object.keys(pending);
    if (!keys.length) return Promise.resolve();

    var jobs = keys.map(function (key) {
      var p = pending[key];
      delete pending[key];
      var body = { itemId: p.itemId };
      if ("chosen" in p) body.chosen = p.chosen;
      if ("marked" in p) body.marked = p.marked;
      // A sync failure must never break a block. The write already landed in
      // localStorage; losing the server copy is recoverable, an exception
      // thrown into an event handler is not.
      return request("/api/block/" + p.blockId + "/response", "PATCH", body)
        .catch(function () { return null; });
    });
    return Promise.all(jobs).then(function () { return undefined; });
  }

  var api = {
    activeBlock: activeBlock, createBlock: createBlock, syncResponse: syncResponse,
    endBlock: endBlock, abandonBlock: abandonBlock, flush: flush
  };
  root.S1 = root.S1 || {};
  root.S1.api = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
