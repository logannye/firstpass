(function (root) {
  "use strict";

  // Builds a block of N items from the question bank, proportioned to the
  // published USMLE Step 1 test specifications (data/step1-spec.js, generated
  // from reference/step1-specifications.json).
  //
  // ---------------------------------------------------------------------
  // What can and cannot be promised
  // ---------------------------------------------------------------------
  // Only a 40-item block can satisfy every published range. For smaller
  // blocks some cells have NO integer count inside their range at all — at
  // N=20, Human Development's 1-3% spans 0.2 to 0.6 items, so 0 items is
  // under and 1 item is over. That is arithmetic, not a defect in the
  // selection, and the gate says so in exactly those terms: every cell must
  // either land inside its published range, or be one no integer could
  // satisfy at that N.
  //
  // Cells with no feasible integer, by size (computed, see
  // test/unit/blockplan.test.mjs):
  //   N=40  none
  //   N=30  Human Development, Biostatistics & Epidemiology
  //   N=20  Human Development, Social Sciences
  //   N=10  five of the eleven systems
  //
  // ---------------------------------------------------------------------
  // Method
  // ---------------------------------------------------------------------
  // 1. Apportion N seats over the SYSTEM table by largest remainder — the
  //    same calculation data/questions.js's own 40-item mix was built from.
  // 2. Apportion N seats over the COMPETENCY table the same way, and use it
  //    only to STEER, never to constrain: walk the bank in file order and
  //    take an item when its system still has a seat AND its competency
  //    still has one.
  // 3. Fill any system seat step 2 left open with the first unclaimed item
  //    of that system, competency ignored.
  //
  // Step 3 is what keeps the system quota exact. The two dimensions cannot
  // both be guaranteed from a fixed bank — that is a matrix-rounding
  // problem, not a one-dimensional apportionment — so system is the one
  // held exactly and competency is the one allowed to drift. Measured
  // outcome: competency also lands exactly at N=30 and N=40, and is off by
  // one at N=10 and N=20, where its own target is itself infeasible.
  //
  // Deterministic by construction: no shuffle, no clock, no randomness. The
  // same (bank, N) always yields the same block, which is what lets the gate
  // assert on ids rather than only on shape.

  function keysOf(table) {
    return Object.keys(table).filter(function (k) { return k.charAt(0) !== "_"; });
  }

  // Largest-remainder (Hamilton) apportionment of `n` seats over the
  // midpoints of each published range. Remainder ties break by key name so
  // the result does not depend on object key order.
  function apportion(table, n) {
    var keys = keysOf(table);
    var mid = {}, total = 0;
    keys.forEach(function (k) {
      mid[k] = (table[k].min + table[k].max) / 2;
      total += mid[k];
    });
    var quota = {}, seats = {}, used = 0;
    keys.forEach(function (k) {
      quota[k] = (mid[k] * n) / total;
      seats[k] = Math.floor(quota[k]);
      used += seats[k];
    });
    keys.slice()
      .sort(function (a, b) {
        var d = (quota[b] - seats[b]) - (quota[a] - seats[a]);
        return d !== 0 ? d : (a < b ? -1 : a > b ? 1 : 0);
      })
      .slice(0, n - used)
      .forEach(function (k) { seats[k] += 1; });
    return seats;
  }

  function plan(bank, n, spec) {
    bank = bank || [];
    if (!spec || !spec.systems || !spec.competencies) {
      throw new Error("blockplan.plan: spec with systems and competencies is required");
    }
    if (!(n > 0) || n !== Math.floor(n)) {
      throw new Error("blockplan.plan: n must be a positive whole number, got " + n);
    }
    if (n > bank.length) {
      throw new Error("blockplan.plan: asked for " + n + " items from a bank of " + bank.length);
    }

    var sysSeats = apportion(spec.systems, n);
    var compSeats = apportion(spec.competencies, n);
    var taken = {}, chosen = [];

    bank.forEach(function (q) {
      if (chosen.length >= n) return;
      if (sysSeats[q.system] > 0 && compSeats[q.competency] > 0) {
        taken[q.id] = true;
        chosen.push(q);
        sysSeats[q.system] -= 1;
        compSeats[q.competency] -= 1;
      }
    });

    // Any system seat the steer could not fill without breaking a competency
    // seat is filled here regardless. Without this the block would come back
    // short and the system quota — the one this function does guarantee —
    // would not hold.
    bank.forEach(function (q) {
      if (chosen.length >= n || taken[q.id]) return;
      if (sysSeats[q.system] > 0) {
        taken[q.id] = true;
        chosen.push(q);
        sysSeats[q.system] -= 1;
        if (compSeats[q.competency] > 0) compSeats[q.competency] -= 1;
      }
    });

    // Restore the bank's own order. The bank is interleaved across systems on
    // purpose (data/questions.js), and the two passes above would otherwise
    // emit every steered item before every filled one — which reads as a
    // block that changes character halfway through.
    var rank = {};
    bank.forEach(function (q, i) { rank[q.id] = i; });
    chosen.sort(function (a, b) { return rank[a.id] - rank[b.id]; });
    return chosen;
  }

  // 90 seconds per item. Not an invention and not a preference: it is the
  // driver's own rate under BOTH published formats — 60 minutes for 40 items
  // before 2026-05-14, and 30 minutes for 20 items after it
  // (reference/step1-specifications.json `_form`). 10 -> 15:00, 20 -> 30:00,
  // 30 -> 45:00, 40 -> 60:00.
  var SECONDS_PER_ITEM = 90;
  function blockSeconds(n) { return n * SECONDS_PER_ITEM; }

  var api = {
    plan: plan, apportion: apportion, blockSeconds: blockSeconds,
    SECONDS_PER_ITEM: SECONDS_PER_ITEM
  };
  root.S1 = root.S1 || {};
  root.S1.blockplan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
