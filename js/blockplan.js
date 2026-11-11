(function (root) {
  "use strict";

  // Builds a block of N items from the question bank: a DIFFERENT block each
  // time, with the SAME content distribution every time.
  //
  // ---------------------------------------------------------------------
  // Why stratified, and not just random
  // ---------------------------------------------------------------------
  // Drawing N items at random from the bank would preserve the published mix
  // only on average. At N=40 the Patient Care: Diagnosis count has a standard
  // deviation of about 2.6 against a permitted window of 8-10 items, so an
  // unrepaired random draw lands outside its published range more often than
  // not. Randomness is therefore confined INSIDE each stratum: the number of
  // items each system contributes is fixed by apportionment, and only WHICH
  // of that system's items are drawn is random. The distribution is exact
  // because the randomness cannot cross a stratum boundary.
  //
  // ---------------------------------------------------------------------
  // What can and cannot be promised
  // ---------------------------------------------------------------------
  // Only a 40-item block can satisfy every published range. For smaller
  // blocks some cells have no integer count inside their range at all — at
  // N=20, Human Development's 1-3% spans 0.2 to 0.6 items, so 0 is under and
  // 1 is over. That is arithmetic, not a defect in the selection, and
  // test/unit/blockplan.test.mjs states the claim in exactly those terms:
  // every cell must either land inside its published range, or be one no
  // integer could satisfy at that N.
  //
  // ---------------------------------------------------------------------
  // Method
  // ---------------------------------------------------------------------
  // 1. Apportion N over the SYSTEM table by largest remainder. Exact.
  // 2. Draw that many items at random from each system's pool.
  // 3. Repair the COMPETENCY mix by swapping within a system — trade a drawn
  //    item for an undrawn one of the same system and a different competency.
  //    Every swap is intra-system, so step 1 cannot be disturbed by step 3.
  // 4. Arrange the block so no two consecutive items share a system.
  //
  // System is held exactly and competency is repaired toward its own
  // apportionment because the two cannot both be guaranteed from a fixed
  // bank — that is a matrix-rounding problem, not a one-dimensional
  // apportionment. Where the competency target is reachable, repair reaches
  // it; where it is not, the block stops at the closest attainable mix and
  // the gate's "or impossible at that N" clause is what covers it.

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

  // A small deterministic generator, so a test can pin a block without
  // stubbing Math.random globally. mulberry32: one 32-bit state word, good
  // enough for shuffling a 120-item list and, unlike a bare LCG, not visibly
  // patterned in its low bits. Not for anything that needs real entropy.
  function seededRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fisher-Yates, unbiased. A sort() with a random comparator is NOT a
  // shuffle — it leaves a distribution that depends on the sort algorithm —
  // and this is the one place the block's variety comes from.
  function shuffle(list, rng) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }

  function groupBy(items, field) {
    var out = {};
    items.forEach(function (q) { (out[q[field]] = out[q[field]] || []).push(q); });
    return out;
  }

  function countBy(items, field) {
    var out = {};
    items.forEach(function (q) { out[q[field]] = (out[q[field]] || 0) + 1; });
    return out;
  }

  // Integer counts that satisfy a published range at block size n. An empty
  // window means no whole number of items can represent that cell at this
  // size — Human Development's 1-3% at n=20 spans 0.2 to 0.6 items — and such
  // cells are simply not steered.
  // NOT named `window`: this module's IIFE resolves the global `window` at call
  // time, but a local function of that name shadows it for everything inside,
  // which is a trap waiting for the first line that needs the real one.
  function feasibleWindow(cell, n) {
    var lo = Math.ceil((cell.min * n) / 100), hi = Math.floor((cell.max * n) / 100);
    return lo <= hi ? { lo: lo, hi: hi } : null;
  }

  // How badly a set of counts misses. Two numbers, ranked lexicographically:
  // being OUTSIDE a published range is a different kind of wrong from missing
  // the apportionment inside it, and repair must never trade the first away to
  // improve the second.
  //
  // That ordering is the whole point. At n=10 the competency apportionment is
  // MK 7 / Dx 2 / comm 1 / PBLI 0, but the single Biostatistics seat forces a
  // Practice-based Learning item into the block, so MK and Dx have 8 seats
  // between them for targets summing to 9 — one of them must miss. Repairing
  // toward the apportionment alone leaves Dx at 1 (10%, outside its published
  // 20-25%) while MK sits exactly on 7. Repairing toward the RANGE puts Dx on
  // 2 (20%, inside) and MK on 6 (60%, also inside). Same total deviation from
  // the apportionment; one block is conformant and the other is not.
  function score(counts, bounds, target) {
    var outOfRange = 0, offTarget = 0;
    Object.keys(target).forEach(function (k) {
      var c = counts[k] || 0, b = bounds[k];
      if (b) outOfRange += Math.max(0, b.lo - c) + Math.max(0, c - b.hi);
      offTarget += Math.abs(c - target[k]);
    });
    return [outOfRange, offTarget];
  }

  function better(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); }

  // Swap drawn items for undrawn ones of the SAME system, taking any swap
  // that strictly improves the score above. Every swap is intra-system, so
  // the system apportionment — the thing this module actually guarantees —
  // cannot be disturbed. Terminating: the score strictly decreases on each
  // accepted swap and is bounded below by zero.
  //
  // `target` defaults to the apportionment of n. The exam day passes its own
  // (see planExamBlock): what the rest of the day still owes each competency,
  // spread over the blocks that are left, which need not be a whole number.
  function repairCompetency(chosen, pools, spec, n, target) {
    target = target || apportion(spec.competencies, n);
    var bounds = {};
    Object.keys(target).forEach(function (k) {
      bounds[k] = feasibleWindow(spec.competencies[k], n);
    });

    var drawn = {};
    chosen.forEach(function (q) { drawn[q.id] = true; });

    for (var guard = chosen.length * 4; guard > 0; guard--) {
      var counts = countBy(chosen, "competency");
      var current = score(counts, bounds, target);
      if (current[0] === 0 && current[1] === 0) return chosen;

      var best = null;
      for (var i = 0; i < chosen.length; i++) {
        var out = chosen[i], pool = pools[out.system] || [];
        for (var j = 0; j < pool.length; j++) {
          var cand = pool[j];
          if (drawn[cand.id] || cand.competency === out.competency) continue;
          var trial = Object.assign({}, counts);
          trial[out.competency] = (trial[out.competency] || 0) - 1;
          trial[cand.competency] = (trial[cand.competency] || 0) + 1;
          var s = score(trial, bounds, target);
          if (better(s, best ? best.score : current)) best = { i: i, cand: cand, score: s };
        }
      }
      if (!best) return chosen;                    // nothing left that improves

      delete drawn[chosen[best.i].id];
      drawn[best.cand.id] = true;
      chosen[best.i] = best.cand;
    }
    return chosen;
  }

  // Order the block so no two consecutive items come from one system: a run
  // of three cardiology items reads as a block that marches by subject, which
  // no real form does. Greedy — repeatedly take from whichever system has the
  // most left, skipping the one just used. That always succeeds while no
  // system holds more than ceil(n/2) of the block, which apportionment
  // guarantees here (the largest share is 5 of 40).
  function arrange(chosen, rng) {
    var pools = groupBy(shuffle(chosen.slice(), rng), "system");
    var out = [], last = null;
    while (out.length < chosen.length) {
      var pick = null;
      Object.keys(pools).forEach(function (k) {
        if (!pools[k].length || k === last) return;
        if (!pick || pools[k].length > pools[pick].length) pick = k;
      });
      // Only reachable if every remaining item is from `last`; taking it
      // anyway beats looping forever, and the gate reports the adjacency.
      if (!pick) {
        pick = Object.keys(pools).filter(function (k) { return pools[k].length; })[0];
      }
      out.push(pools[pick].shift());
      last = pick;
    }
    return out;
  }

  function plan(bank, n, spec, rng) {
    bank = bank || [];
    rng = rng || Math.random;
    if (!spec || !spec.systems || !spec.competencies) {
      throw new Error("blockplan.plan: spec with systems and competencies is required");
    }
    if (!(n > 0) || n !== Math.floor(n)) {
      throw new Error("blockplan.plan: n must be a positive whole number, got " + n);
    }
    if (n > bank.length) {
      throw new Error("blockplan.plan: asked for " + n + " items from a bank of " + bank.length);
    }

    var seats = apportion(spec.systems, n);
    var pools = groupBy(bank, "system");

    // Refuse rather than silently return a short block: a bank that has run
    // out of one system produces a block whose system mix is wrong, which is
    // the one thing this function exists to guarantee.
    keysOf(spec.systems).forEach(function (k) {
      var have = (pools[k] || []).length;
      if (have < seats[k]) {
        throw new Error("blockplan.plan: system " + k + " needs " + seats[k] +
                        " items for a block of " + n + ", bank has " + have);
      }
    });

    var chosen = [];
    keysOf(spec.systems).forEach(function (k) {
      var pool = shuffle((pools[k] || []).slice(), rng);
      for (var i = 0; i < seats[k]; i++) chosen.push(pool[i]);
    });

    repairCompetency(chosen, pools, spec, n);
    return arrange(chosen, rng);
  }

  // ---------------------------------------------------------------------
  // The exam day
  // ---------------------------------------------------------------------
  // Exam Mode is fourteen blocks of twenty, and the published ranges describe
  // the whole 280-item form, not one block. Planning each block on its own
  // with plan() cannot finish that day: twenty items apportion to the same
  // fixed seats every time (Gastrointestinal 2, Human Development 0, ...), so
  // fourteen blocks ask for 28 Gastrointestinal items where a bank apportioned
  // for 280 holds 22, and never serve a Human Development item at all. The
  // unused pool runs dry at block 12 of 14.
  //
  // So the DAY is apportioned, and each block is dealt out of what the day
  // still owes:
  //
  // 1. Apportion 280 over the system table. That is the day.
  // 2. Subtract what the earlier blocks of this session already served. What
  //    is left, divided by the blocks that are left, is this block's quota
  //    for each system — rarely a whole number (Gastrointestinal owes 22 over
  //    14 blocks, 1.57 a block).
  // 3. Every system gets the whole part of its quota. The fractional parts
  //    sum to a whole number of seats, and those are dealt by systematic
  //    sampling: lay the fractions end to end in random order and take every
  //    point one seat apart from a random start. Each system is rounded up
  //    with probability equal to its fraction and never by more than one, so
  //    every block's count is the floor or the ceiling of the day's quota —
  //    within one item of plan()'s 20-item block — and the fourteen blocks
  //    sum to the day's apportionment exactly.
  // 4. Fill each system's seats from items this session has not seen. Only a
  //    system that has run out recycles, and it takes its least recently used
  //    items; nothing from the immediately preceding block is ever eligible.
  // 5. Repair competency within system and arrange, exactly as plan() does,
  //    toward what the day still owes each competency.
  //
  // Nothing is stored. The plan for a block is a function of the bank and the
  // blocks already served, so a session resumes, survives a deploy mid-day,
  // and absorbs a bank that changed under it, with no day plan to migrate.
  var EXAM_DAY = { blocks: 14, blockSize: 20 };

  // What the day still owes each cell of `table`: its apportionment of the
  // whole day less what `served` already holds. If the day is already fully
  // served (a fifteenth block, or blocks that overshot every cell) there is
  // nothing left to steer by, and the day's own proportions stand in.
  function owed(table, total, served) {
    var day = apportion(table, total), out = {}, sum = 0;
    Object.keys(day).forEach(function (k) {
      out[k] = Math.max(0, day[k] - (served[k] || 0));
      sum += out[k];
    });
    return sum > 0 ? { by: out, sum: sum } : { by: day, sum: total };
  }

  // Step 3 above. Integer arithmetic throughout: seat k's share is
  // size * owed[k] / owedTotal, so its whole part and its remainder are both
  // exact, and the remainders sum to an exact multiple of owedTotal.
  function dealSeats(owedSystems, size, rng) {
    var keys = Object.keys(owedSystems.by).sort();
    var seats = {}, extra = {};
    keys.forEach(function (k) {
      var share = size * owedSystems.by[k];
      seats[k] = Math.floor(share / owedSystems.sum);
      extra[k] = share - seats[k] * owedSystems.sum;
    });
    var cumulative = 0, next = rng() * owedSystems.sum;
    shuffle(keys.filter(function (k) { return extra[k] > 0; }), rng).forEach(function (k) {
      cumulative += extra[k];
      if (cumulative > next) { seats[k] += 1; next += owedSystems.sum; }
    });
    return seats;
  }

  // The next block of an exam day.
  //
  //   bank         every live item ({ id, system, competency, ... })
  //   priorBlocks  the item ids of the blocks this session has already been
  //                served, oldest first: [[id, ...], [id, ...], ...]
  //
  // Returns `day.blockSize` distinct items, none of them from the last of
  // priorBlocks. Throws only when that is impossible — the bank, less the
  // previous block, holds fewer items than a block needs.
  function planExamBlock(bank, priorBlocks, spec, rng, day) {
    bank = bank || [];
    priorBlocks = priorBlocks || [];
    rng = rng || Math.random;
    day = day || EXAM_DAY;
    if (!spec || !spec.systems || !spec.competencies) {
      throw new Error("blockplan.planExamBlock: spec with systems and competencies is required");
    }
    var size = day.blockSize, total = day.blocks * size;

    // lastUsed[id] is the position in priorBlocks of the most recent block
    // that served the item; absent means this session has never seen it.
    var byId = {}, lastUsed = {};
    var servedSystems = {}, servedCompetencies = {};
    bank.forEach(function (q) { byId[q.id] = q; });
    priorBlocks.forEach(function (ids, b) {
      (ids || []).forEach(function (id) {
        lastUsed[id] = b;
        var q = byId[id];
        if (!q) return;                            // retired since it was served
        servedSystems[q.system] = (servedSystems[q.system] || 0) + 1;
        servedCompetencies[q.competency] = (servedCompetencies[q.competency] || 0) + 1;
      });
    });
    var previous = priorBlocks.length - 1;
    var eligible = bank.filter(function (q) { return lastUsed[q.id] !== previous; });
    if (eligible.length < size) {
      throw new Error("blockplan.planExamBlock: a block needs " + size +
                      " items that were not in the previous block, bank has " + eligible.length);
    }

    var seats = dealSeats(owed(spec.systems, total, servedSystems), size, rng);
    var isFresh = function (q) { return lastUsed[q.id] === undefined; };
    var pools = groupBy(eligible, "system");
    var chosen = [], swappable = {}, taken = {};

    Object.keys(seats).sort().forEach(function (k) {
      if (!seats[k]) return;
      // Shuffled first, so that both the fresh draw and every tie between
      // equally stale items are random; the sort below is stable.
      var pool = shuffle((pools[k] || []).slice(), rng);
      var fresh = pool.filter(isFresh);
      var picks;
      if (fresh.length >= seats[k]) {
        picks = fresh.slice(0, seats[k]);
        swappable[k] = fresh;                      // repair may trade among unseen items
      } else {
        // This system is short. Every unseen item it has, then its least
        // recently used. Repair is given nothing to trade: swapping here
        // could only exchange a stale item for a fresher one.
        var stale = pool.filter(function (q) { return !isFresh(q); })
          .sort(function (a, b) { return lastUsed[a.id] - lastUsed[b.id]; });
        picks = fresh.concat(stale).slice(0, seats[k]);
        swappable[k] = picks;
      }
      picks.forEach(function (q) { taken[q.id] = true; chosen.push(q); });
    });

    // A system with too few items to fill its seats even by recycling — one
    // the bank barely holds, or does not hold at all. A full block with one
    // seat from a neighbouring system keeps the day running; a short block or
    // a refusal does not. Unseen items first, then least recently used.
    if (chosen.length < size) {
      var rest = shuffle(eligible.filter(function (q) { return !taken[q.id]; }), rng)
        .sort(function (a, b) {
          var x = isFresh(a) ? -1 : lastUsed[a.id], y = isFresh(b) ? -1 : lastUsed[b.id];
          return x - y;
        });
      rest.slice(0, size - chosen.length).forEach(function (q) { chosen.push(q); });
    }

    var owedCompetencies = owed(spec.competencies, total, servedCompetencies);
    var target = {};
    Object.keys(owedCompetencies.by).forEach(function (k) {
      target[k] = (size * owedCompetencies.by[k]) / owedCompetencies.sum;
    });
    repairCompetency(chosen, swappable, spec, size, target);
    return arrange(chosen, rng);
  }

  // 90 seconds per item. Not an invention and not a preference: it is the
  // driver's own rate under BOTH published formats — 60 minutes for 40 items
  // before 2026-05-14, and 30 minutes for 20 items after it
  // (reference/step1-specifications.json `_form`). 10 -> 15:00, 20 -> 30:00,
  // 30 -> 45:00, 40 -> 60:00.
  var SECONDS_PER_ITEM = 90;
  function blockSeconds(n) { return n * SECONDS_PER_ITEM; }

  var api = {
    plan: plan, planExamBlock: planExamBlock, EXAM_DAY: EXAM_DAY,
    apportion: apportion, blockSeconds: blockSeconds,
    seededRng: seededRng, shuffle: shuffle,
    SECONDS_PER_ITEM: SECONDS_PER_ITEM
  };
  root.S1 = root.S1 || {};
  root.S1.blockplan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
