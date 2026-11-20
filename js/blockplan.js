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

  // ---------------------------------------------------------------------
  // A study block, planned for one student
  // ---------------------------------------------------------------------
  // plan() used to build every block from the bank alone. Three things
  // followed, all measured on the shipped bank before this was written:
  //
  // - No memory. By a student's tenth 20-question block, 27% of it was
  //   questions they had already met; by the 34th, 64%, with 39% of the bank
  //   still unmet.
  // - The same rounding every block. Twenty seats always split the same way,
  //   so Human Development (0.39 of a seat) was never served at 10 or 20
  //   questions, and Social Sciences was always 5% of a 20-question block
  //   against a published 6-9%.
  // - A favoured question. Repair took the first suitable item in the order
  //   the bank arrived in; one item turned up in 27% of 20-question blocks.
  //
  // planStudyBlock() plans from the bank AND the blocks this student has
  // already been given. Nothing is stored: like the exam day below, the plan
  // is a function of the bank and the history.
  //
  // 1. SEATS. Every system gets the whole part of its exact share of n. The
  //    seats left over go to the systems this student is owed the most:
  //    their share of everything served so far plus this block, less what
  //    they have had. A block's count is therefore always the floor or the
  //    ceiling of its own share, the running total follows the published mix,
  //    and a cell too small for a seat in any one block is served when its
  //    turn comes. At 10, 20, 30 and 40 items a first block is apportion()
  //    exactly (test/unit/studyblock.test.mjs).
  //
  //    At a size where EVERY cell has a whole number inside its published
  //    range, and the seats can all be dealt inside those ranges (40, of the
  //    sizes on offer), the count is also held inside that range, so such a
  //    block satisfies every published range whatever came before it. At
  //    smaller sizes that is not attainable for every cell at once, and
  //    holding it for some starves the rest: at 20 the nine systems that
  //    have such a number take nineteen of the twenty seats between them,
  //    leaving one for Social Sciences and Human Development, which are owed
  //    1.9 between them. That is how Human Development came never to be
  //    served.
  //
  //    A system is never dealt a seat above its floor that the bank has no
  //    item to fill. Before this planner a 20-item block never asked for a
  //    Human Development item, so a bank without one could start a block;
  //    a student being owed one must not be what stops theirs.
  //
  // 2. DRAW. Inside a system: items this student has never been given, in
  //    random order, then the rest, given longest ago first. "Longest ago"
  //    is counted in spans of a quarter of the bank, and inside a span the
  //    draw is random. Counted to the exact block, the items that sat
  //    together in a first-pass block came back together: measured, a
  //    second-pass block of 20, 30 or 40 was on average 67 to 80% one
  //    earlier block. In quarter spans it shares 21 to 28% with any one
  //    earlier block (a random draw: 16 to 21%), and no item came back
  //    sooner than 320 items after it was last given. Nothing from the
  //    block just before is taken while anything else will do.
  //
  // 3. SEARCH. Swap a drawn item for an undrawn one of the same system while
  //    that lowers, in this order:
  //      a. physician-task counts outside their published range at this n;
  //      b. items the student has met, by the same spans as the draw;
  //      c. distance from the physician-task target, which carries its own
  //         rounding the way the seats do;
  //      d. disciplines whose running total is more than one question
  //         outside their published range.
  //    Rank improving swaps by (a) through (c) and sample uniformly among
  //    those tied there. When (a) through (c) are unchanged, a swap must
  //    reduce (d), and successive swaps can repair different disciplines.
  //
  //    (d) applies only when the spec carries a discipline table. The copy
  //    the browser is sent does not; the server adds it (lib/exam/plan.ts).
  //    A question counts toward every discipline it is classified to, so
  //    those ranges are not a partition and are steered, never apportioned.
  //
  //    The one question of slack in (d) is measured, not chosen for taste.
  //    Held to the range exactly, a new student's first 20-question block
  //    has one Social Sciences seat and so needs a second Behavioral Sciences
  //    question from somewhere, every time: the handful of questions that
  //    can supply it turned up as much as four times their even share, and
  //    at 10 questions some questions were never in a first block at all.
  //    With one question of slack no question got more than 1.4 times its
  //    even share (4,000 first blocks of 20). Over 100 students and 1,400
  //    questions each, no discipline's running total was more than that one
  //    question outside its range at 20, 30 or 40 questions. At 10, one run
  //    of 100 students had it two questions outside once in 154,000 checks
  //    and another run never: a swap cannot leave its system, so a ten-seat
  //    block sometimes has no swap that would help. With no steering the
  //    running totals strayed by up to 13 questions.
  //
  //    Before using scarce unseen task choices, test whether the entire
  //    remaining first pass can still meet the attainable task ranges at
  //    this block size. Keep a feasible draw. Otherwise allocate the current
  //    flexible system/task seats from a feasible whole-pass circulation.
  //    If the whole-pass problem is infeasible or the bank has a different
  //    task topology, the general near-term reserve still steers the draw.
  //
  // 4. ARRANGE, as before.
  //
  // Every score is a whole number, so "equally the best" is exact.

  // A table's cells as whole-number weights. The exact share of n for cell k
  // is n * w[k] / total; min + max is twice the midpoint, which keeps a
  // half-point midpoint (Social Sciences, 6-9) whole.
  function weightsOf(table) {
    var keys = keysOf(table), w = {}, total = 0;
    keys.forEach(function (k) { w[k] = table[k].min + table[k].max; total += w[k]; });
    return { keys: keys, w: w, total: total };
  }

  function sumOf(counts, keys) {
    var sum = 0;
    keys.forEach(function (k) { sum += counts[k] || 0; });
    return sum;
  }

  // Step 1 above. `capacity[k]` is how many items the bank holds for cell k.
  function dealStudySeats(table, n, served, capacity) {
    var t = weightsOf(table), keys = t.keys;
    var servedTotal = sumOf(served, keys);
    var lo = {}, hi = {}, everyCellHasAWindow = true;
    keys.forEach(function (k) {
      lo[k] = Math.floor((n * t.w[k]) / t.total);
      hi[k] = (n * t.w[k]) % t.total === 0 ? lo[k] : lo[k] + 1;
      if (!feasibleWindow(table[k], n)) everyCellHasAWindow = false;
    });

    if (everyCellHasAWindow) {
      var inLo = {}, inHi = {}, least = 0, most = 0, fits = true;
      keys.forEach(function (k) {
        var win = feasibleWindow(table[k], n);
        inLo[k] = Math.max(lo[k], win.lo);
        inHi[k] = Math.min(hi[k], win.hi);
        if (inLo[k] > inHi[k]) fits = false;
        least += inLo[k]; most += inHi[k];
      });
      if (fits && least <= n && n <= most) { lo = inLo; hi = inHi; }
    }

    // No seat above the floor that the bank cannot fill. A cell whose FLOOR
    // the bank cannot fill is left as it is: that block cannot be built, and
    // the caller refuses it by name. If capping would leave too few seats to
    // deal, nothing is capped, for the same reason.
    if (capacity) {
      var capped = {}, room = 0;
      keys.forEach(function (k) {
        var have = capacity[k] || 0;
        capped[k] = have >= lo[k] ? Math.min(hi[k], have) : hi[k];
        room += capped[k];
      });
      if (room >= n) hi = capped;
    }

    // What the student is owed of cell k once this block is counted, less
    // what they have had and the seats already given above, in units of
    // 1/total of a question.
    var owed = {};
    keys.forEach(function (k) {
      owed[k] = (servedTotal + n) * t.w[k] - ((served[k] || 0) + lo[k]) * t.total;
    });
    var seats = {}, left = n;
    keys.forEach(function (k) { seats[k] = lo[k]; left -= lo[k]; });
    keys.filter(function (k) { return hi[k] > lo[k]; })
      .sort(function (a, b) {
        var d = owed[b] - owed[a];
        return d !== 0 ? d : (a < b ? -1 : a > b ? 1 : 0);
      })
      .slice(0, Math.max(0, left))
      .forEach(function (k) { seats[k] += 1; });
    return seats;
  }

  // One question, in hundredths. See (d) above.
  var DISCIPLINE_SLACK = 100;

  // How finely "given longest ago" is counted: in quarters of the bank. See
  // step 2 above.
  var RECENCY_SPANS = 4;

  function compareTaskAndFreshness(a, b) {
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  }

  // Steps 3a-3d above, as one search. `chosen` is changed in place.
  function improveBlock(chosen, pools, ctx, rng, keepAllocation) {
    var drawn = {}, tasks = {}, touched = {}, stale = 0;
    chosen.forEach(function (q) {
      drawn[q.id] = true;
      tasks[q.competency] = (tasks[q.competency] || 0) + 1;
      ctx.disciplinesOf(q).forEach(function (d) { touched[d] = (touched[d] || 0) + 1; });
      stale += ctx.cost(q);
    });

    var score = [0, stale, 0, 0];
    ctx.taskKeys.forEach(function (k) {
      score[0] += ctx.taskOut(k, tasks[k] || 0);
      score[2] += ctx.taskOff(k, tasks[k] || 0);
    });
    ctx.disciplineKeys.forEach(function (d) {
      score[3] += ctx.runMiss(d, touched[d] || 0);
    });

    // First compare the three score components that outrank discipline coverage.
    function taskAndFreshnessAfter(out, cand) {
      var s = score.slice();
      s[1] += ctx.cost(cand) - ctx.cost(out);
      if (cand.competency !== out.competency) {
        var a = out.competency, b = cand.competency;
        var ca = tasks[a] || 0, cb = tasks[b] || 0;
        s[0] += ctx.taskOut(a, ca - 1) - ctx.taskOut(a, ca) + ctx.taskOut(b, cb + 1) - ctx.taskOut(b, cb);
        s[2] += ctx.taskOff(a, ca - 1) - ctx.taskOff(a, ca) + ctx.taskOff(b, cb + 1) - ctx.taskOff(b, cb);
      }
      return s;
    }

    // While comparing replacements for one outgoing item, only the incoming
    // discipline list changes. Apply a removal once, then reuse the marginal
    // penalty for adding each distinct discipline to those remaining counts.
    function disciplineGainsAfterRemoval(out) {
      var base = score[3], gains = Object.create(null), leaving = ctx.disciplinesOf(out);
      leaving.forEach(function (d) {
        base += ctx.runMiss(d, touched[d] - 1) - ctx.runMiss(d, touched[d]);
      });
      ctx.disciplineKeys.forEach(function (d) {
        var c = (touched[d] || 0) - (leaving.indexOf(d) >= 0 ? 1 : 0);
        gains[d] = ctx.runMiss(d, c + 1) - ctx.runMiss(d, c);
      });
      return function (cand) {
        var result = base, joining = ctx.disciplinesOf(cand);
        for (var k = 0; k < joining.length; k++) result += gains[joining[k]];
        return result;
      };
    }

    // Terminating: every accepted swap strictly lowers a vector of whole
    // numbers that is bounded below. The guard is for a defect, not a case.
    for (var guard = chosen.length * 50; guard > 0; guard--) {
      var best = null, bestScore = score, ties = 0;
      for (var i = 0; i < chosen.length; i++) {
        var out = chosen[i], pool = pools[out.system] || [], replacementDisciplineScore = null;
        for (var j = 0; j < pool.length; j++) {
          var cand = pool[j];
          if (drawn[cand.id]) continue;
          if (keepAllocation && (out.competency !== cand.competency || Boolean(ctx.cost(out)) !== Boolean(ctx.cost(cand)))) continue;
          var s = taskAndFreshnessAfter(out, cand);
          var priority = compareTaskAndFreshness(s, score);
          if (priority > 0) continue;
          // No discipline penalty can improve on zero when all running
          // bounds and scores are integer counts.
          if (priority === 0 && score[3] === 0 && ctx.integerDisciplineBounds) continue;
          var order = best ? compareTaskAndFreshness(s, bestScore) : -1;
          if (order > 0) continue;
          if (ctx.disciplineKeys.length) {
            if (!replacementDisciplineScore) replacementDisciplineScore = disciplineGainsAfterRemoval(out);
            s[3] = replacementDisciplineScore(cand);
          }
          if (priority === 0 && s[3] >= score[3]) continue;
          // Once task coverage and freshness tie, sample improving swaps
          // uniformly. Ranking by the size of a discipline correction here
          // repeatedly singles out questions that carry several scarce tags.
          if (order < 0) ties = 0;
          ties += 1;
          if (ties === 1 || rng() * ties < 1) {
            best = { i: i, cand: cand };
            bestScore = s;
          }
        }
      }
      if (!best) return chosen;

      var gone = chosen[best.i], come = best.cand;
      delete drawn[gone.id];
      drawn[come.id] = true;
      tasks[gone.competency] -= 1;
      tasks[come.competency] = (tasks[come.competency] || 0) + 1;
      ctx.disciplinesOf(gone).forEach(function (d) { touched[d] -= 1; });
      ctx.disciplinesOf(come).forEach(function (d) { touched[d] = (touched[d] || 0) + 1; });
      chosen[best.i] = come;
      score = bestScore;
    }
    return chosen;
  }

  // Lower bounds represent task ranges and unseen inventory that must all be
  // consumed. A feasible integral circulation gives whole question counts.
  function studyCirculation() {
    var edges = [], balance = [], valid = true;
    function node() {
      edges.push([]); balance.push(0);
      return edges.length - 1;
    }
    function edge(from, to, low, high) {
      if (low > high) valid = false;
      var forward = { to: to, left: high - low }, reverse = { to: from, left: 0 };
      forward.back = reverse; reverse.back = forward;
      edges[from].push(forward); edges[to].push(reverse);
      balance[from] -= low; balance[to] += low;
      return function () { return low + reverse.left; };
    }
    function feasible() {
      if (!valid) return false;
      var source = node(), sink = node(), required = 0;
      for (var i = 0; i < source; i++) {
        var demand = balance[i];
        if (demand > 0) { required += demand; edge(source, i, 0, demand); }
        if (demand < 0) edge(i, sink, 0, -demand);
      }
      while (required > 0) {
        var level = new Array(edges.length).fill(-1), queue = [source];
        level[source] = 0;
        for (var j = 0; j < queue.length; j++) {
          var vertex = queue[j];
          edges[vertex].forEach(function (arc) {
            if (arc.left > 0 && level[arc.to] < 0) {
              level[arc.to] = level[vertex] + 1; queue.push(arc.to);
            }
          });
        }
        if (level[sink] < 0) return false;
        var next = new Array(edges.length).fill(0);
        function send(v, room) {
          if (v === sink) return room;
          for (; next[v] < edges[v].length; next[v]++) {
            var arc = edges[v][next[v]];
            if (arc.left <= 0 || level[arc.to] !== level[v] + 1) continue;
            var amount = send(arc.to, Math.min(room, arc.left));
            if (amount) { arc.left -= amount; arc.back.left += amount; return amount; }
          }
          return 0;
        }
        var sent;
        while (required && (sent = send(source, required)) > 0) required -= sent;
      }
      return true;
    }
    return { node: node, edge: edge, feasible: feasible };
  }

  // In the Step 1 blueprint, fixed-task systems supply their task at every
  // seat. All other systems split between the same two physician tasks. Thus
  // allocating one member of the pair also allocates the other. The network
  // uses the actual system-seat sequence through each system's last unseen
  // item. No unseen question is counted twice or shared between two blocks.
  function reserveStudyPass(chosen, pools, servedBefore, firstSeats, seatsAfter, ctx, rng) {
    var systems = Object.keys(firstSeats), pair, inventory = [], available = 0;
    for (var i = 0; i < systems.length; i++) {
      var system = systems[i], pool = pools[system] || [];
      var counts = countBy(pool, "competency"), names = Object.keys(counts).sort();
      if (names.length > 2) return false;
      if (names.length === 2) {
        if (pair && (pair[0] !== names[0] || pair[1] !== names[1])) return false;
        pair = names;
      }
      var fresh = pool.filter(function (q) { return !ctx.cost(q); });
      available += fresh.length;
      inventory.push({ system: system, names: names, counts: counts, size: pool.length,
        unseen: fresh.length, freshCounts: countBy(fresh, "competency") });
    }
    if (!pair || !available) return true;

    var n = chosen.length, full = inventory.reduce(function (sum, cell) { return sum + cell.size; }, 0);
    var remaining = inventory.map(function (cell) { return cell.unseen; });
    var profiles = [], grouped = new Map(), served = Object.assign({}, servedBefore), seats = firstSeats;
    // A zero-weight or effectively unserved system in an arbitrary custom spec
    // may never finish. Bound the forecast and retain the general planner for
    // such histories.
    var horizon = 2 * Math.ceil(full / n) + systems.length;
    for (var b = 0; available > 0 && b < horizon; b++) {
      var fixed = {}, mixedSeats = 0, bankLow = 0, bankHigh = 0, freshSeats = [], repeatSeats = [];
      for (var s = 0; s < inventory.length; s++) {
        var cell = inventory[s], quota = seats[cell.system], unseenSeats = Math.min(remaining[s], quota);
        remaining[s] -= unseenSeats; available -= unseenSeats;
        served[cell.system] = (served[cell.system] || 0) + quota;
        freshSeats[s] = unseenSeats; repeatSeats[s] = quota - unseenSeats;
        if (cell.names.length === 2) {
          mixedSeats += quota;
          bankLow += Math.max(0, quota - cell.counts[pair[1]]);
          bankHigh += Math.min(quota, cell.counts[pair[0]]);
        }
        else if (quota) {
          if (!cell.names.length) return false;
          var name = cell.names[0]; fixed[name] = (fixed[name] || 0) + quota;
        }
      }
      var low = bankLow, high = bankHigh;
      for (var t = 0; t < ctx.taskKeys.length; t++) {
        var task = ctx.taskKeys[t], range = ctx.taskBounds[task], fixedCount = fixed[task] || 0;
        if (!range) continue;
        if (task === pair[0]) {
          low = Math.max(low, range.lo - fixedCount);
          high = Math.min(high, range.hi - fixedCount);
        } else if (task === pair[1]) {
          low = Math.max(low, mixedSeats + fixedCount - range.hi);
          high = Math.min(high, mixedSeats + fixedCount - range.lo);
        }
      }
      // A fixed-task system can itself make its task's window unattainable.
      // Question selection cannot change that count. For the flexible pair,
      // keep every integer count attaining the best possible task coverage.
      if (low > high) {
        var bestMiss = Infinity;
        for (var a = bankLow; a <= bankHigh; a++) {
          var miss = ctx.taskOut(pair[0], (fixed[pair[0]] || 0) + a) +
                     ctx.taskOut(pair[1], (fixed[pair[1]] || 0) + mixedSeats - a);
          if (miss < bestMiss) { bestMiss = miss; low = a; }
          if (miss === bestMiss) high = a;
        }
      }
      // Future blocks with identical seat capacities and task bounds are
      // interchangeable. Integral bipartite flows with these bounds split
      // into identical one-block networks by integer decomposition.
      var signature = [low, high, freshSeats, repeatSeats].join("|");
      var profile = b ? grouped.get(signature) : null;
      if (profile) profile.copies++;
      else {
        profile = { low: low, high: high, fresh: freshSeats, repeat: repeatSeats, copies: 1 };
        profiles.push(profile);
        if (b) grouped.set(signature, profile);
      }
      if (available) seats = seatsAfter(served);
    }
    if (available) return false;

    var current = inventory.map(function (cell) {
      var selected = chosen.filter(function (q) { return q.system === cell.system; });
      var a = selected.filter(function (q) { return q.competency === pair[0]; });
      return { totalFresh: selected.filter(function (q) { return !ctx.cost(q); }).length,
        fresh: a.filter(function (q) { return !ctx.cost(q); }).length,
        repeat: a.filter(function (q) { return ctx.cost(q); }).length };
    });
    function allocation(slack) {
      var flow = studyCirculation(), source = flow.node(), sink = flow.node(), today = [];
      flow.edge(sink, source, 0, n * horizon);
      var supply = inventory.map(function (cell) {
        if (cell.names.length !== 2) return -1;
        var node = flow.node(), quantity = cell.freshCounts[pair[0]] || 0;
        flow.edge(source, node, quantity, quantity);
        return node;
      });
      profiles.forEach(function (profile, b) {
        var block = flow.node(), copies = profile.copies;
        flow.edge(block, sink, copies * profile.low, copies * profile.high);
        inventory.forEach(function (cell, s) {
          if (supply[s] < 0) return;
          var fresh = profile.fresh[s], repeat = profile.repeat[s], seats = fresh + repeat;
          var lower = Math.max(0, seats - cell.counts[pair[1]]), upper = Math.min(seats, cell.counts[pair[0]]);
          var fLo = 0, fHi = fresh, rLo = 0, rHi = repeat;
          if (b === 0) {
            fLo = Math.max(fLo, current[s].fresh - slack); fHi = Math.min(fHi, current[s].fresh + slack);
            rLo = Math.max(rLo, current[s].repeat - slack); rHi = Math.min(rHi, current[s].repeat + slack);
          }
          var dest = block;
          if (fresh && repeat) {
            dest = flow.node();
            flow.edge(dest, block, copies * lower, copies * upper);
          } else if (fresh) { fLo = Math.max(fLo, lower); fHi = Math.min(fHi, upper); }
          else { rLo = Math.max(rLo, lower); rHi = Math.min(rHi, upper); }
          var usedFresh = flow.edge(supply[s], dest, copies * fLo, copies * fHi);
          var usedRepeat = flow.edge(source, dest, copies * rLo, copies * rHi);
          if (!b) today[s] = { fresh: usedFresh, repeat: usedRepeat };
        });
      });
      return flow.feasible() ? today : null;
    }
    var solution = allocation(0);
    if (solution && current.every(function (row, s) { return row.totalFresh === profiles[0].fresh[s]; })) return true;
    // Only a draw that breaks future feasibility is changed. First seek the
    // smallest uniform relaxation of its system/task counts.
    if (!solution) {
      solution = allocation(1);
      if (!solution) {
        solution = allocation(n);
        if (!solution) return false;
        var lowerSlack = 1, upperSlack = n;
        while (upperSlack - lowerSlack > 1) {
          var middle = Math.floor((lowerSlack + upperSlack) / 2);
          var trial = allocation(middle);
          if (trial) { solution = trial; upperSlack = middle; }
          else lowerSlack = middle;
        }
      }
    }
    var selected = new Set(chosen), replacement = [];
    inventory.forEach(function (cell, s) {
      if (!solution[s]) {
        chosen.forEach(function (q) { if (q.system === cell.system) replacement.push(q); });
        return;
      }
      var needed = [[solution[s].fresh(), profiles[0].fresh[s] - solution[s].fresh()],
                    [solution[s].repeat(), profiles[0].repeat[s] - solution[s].repeat()]];
      var candidates = shuffle(pools[cell.system].slice(), rng);
      candidates.sort(function (a, b) { return ctx.cost(a) - ctx.cost(b) || Number(selected.has(b)) - Number(selected.has(a)); });
      candidates.forEach(function (q) {
        var row = needed[ctx.cost(q) ? 1 : 0], col = q.competency === pair[0] ? 0 : 1;
        if (row[col] > 0) { replacement.push(q); row[col]--; }
      });
    });
    chosen.splice.apply(chosen, [0, chosen.length].concat(replacement));
    improveBlock(chosen, pools, ctx, rng, true);
    return true;
  }

  // Protect the next block of the same size when its task ranges would
  // otherwise force a repeat. Preserve the current task counts if possible.
  function reserveNextBlock(chosen, pools, servedAfter, seatsAfter, ctx, rng) {
    var nextSeats = seatsAfter(servedAfter);
    var chosenIds = Object.create(null);
    chosen.forEach(function (q) { chosenIds[q.id] = true; });
    var systems = Object.keys(nextSeats), remaining = {}, freshCount = {}, bankCount = {};
    systems.forEach(function (k) {
      var pool = pools[k] || [];
      remaining[k] = pool.filter(function (q) { return !chosenIds[q.id] && !ctx.cost(q); });
      freshCount[k] = countBy(remaining[k], "competency");
      bankCount[k] = countBy(pool, "competency");
    });

    // Project through the block that uses the last unseen questions, even if
    // only part of that block will be fresh. Each system fills as many seats
    // as possible with fresh items; its other seats may use seen items.
    var n = chosen.length, available = 0;
    systems.forEach(function (k) { available += remaining[k].length; });
    var fullBlocks = Math.floor(available / n);
    var blocks = Math.ceil(available / n), finalSeats, fullBlockSeats;
    // A forced repeat in one system does not exhaust the fresh choices in
    // other systems. They still need reservations across future blocks.
    if (blocks > 1) {
      var served = Object.assign({}, servedAfter), seats = nextSeats;
      finalSeats = {};
      for (var block = 0; block < blocks; block++) {
        systems.forEach(function (k) {
          finalSeats[k] = (finalSeats[k] || 0) + seats[k];
          served[k] += seats[k];
        });
        // A partly fresh final block can use already-seen items to meet its
        // task ranges. Those extra choices cannot help an earlier full block.
        if (fullBlocks > 1 && block + 1 === fullBlocks && fullBlocks < blocks) {
          fullBlockSeats = Object.assign({}, finalSeats);
        }
        if (block + 1 < blocks) seats = seatsAfter(served);
      }
    }

    function rangeMiss(seats, length) {
      var miss = 0, tight = 0;
      ctx.taskKeys.forEach(function (task) {
        var window = ctx.taskBounds[task];
        if (!window) return;
        var minCount = 0, maxCount = 0;
        systems.forEach(function (k) {
          var fresh = remaining[k].length, seen = (pools[k] || []).length - fresh;
          var freshTask = freshCount[k][task] || 0, seenTask = (bankCount[k][task] || 0) - freshTask;
          var freshSeats = Math.min(seats[k], fresh), repeatSeats = seats[k] - freshSeats;
          // Each group must fill its seats. Even avoiding this task cannot
          // take more than the group's supply of items from other tasks.
          minCount += Math.max(0, freshSeats - (fresh - freshTask)) + Math.max(0, repeatSeats - (seen - seenTask));
          maxCount += Math.min(freshSeats, freshTask) + Math.min(repeatSeats, seenTask);
        });
        var ceiling = window.hi * length, floor = window.lo * length;
        miss += Math.max(0, minCount - ceiling) + Math.max(0, floor - maxCount);
        // If every future block must hit the same end of a flexible range,
        // a later system seat can leave no legal fresh choice. Use room in
        // today's block to keep one task seat flexible when possible.
        if (length > 1 && window.lo < window.hi && (minCount >= ceiling || maxCount <= floor)) tight++;
      });
      // One out-of-range question outweighs all tied-at-the-limit tasks.
      return miss * (ctx.taskKeys.length + 1) + tight;
    }
    function nextRangeMiss() {
      var immediate = rangeMiss(nextSeats, 1);
      if (!finalSeats) return immediate;
      // Protect tomorrow first, then all remaining full blocks, then the last
      // partly fresh block. A miss at an earlier boundary outweighs every
      // possible miss at the next boundary.
      var weight = 1 + (available + n) * ctx.taskKeys.length * (ctx.taskKeys.length + 1) + ctx.taskKeys.length;
      var terminal = rangeMiss(finalSeats, blocks);
      if (!fullBlockSeats) return immediate * weight + terminal;
      return (immediate * weight + rangeMiss(fullBlockSeats, fullBlocks)) * weight + terminal;
    }
    var shortfall = nextRangeMiss();
    if (!shortfall) return;

    var touched = {};
    function adjustDisciplines(q, delta) {
      ctx.disciplinesOf(q).forEach(function (d) { touched[d] = (touched[d] || 0) + delta; });
    }
    chosen.forEach(function (q) { adjustDisciplines(q, 1); });

    function replaceFresh(system, from, to) {
      freshCount[system][from] -= 1;
      freshCount[system][to] = (freshCount[system][to] || 0) + 1;
    }

    // Exchange tasks across two systems: both system quotas and all current
    // task counts stay exact. Only consider questions the student hasn't seen.
    function preservesDisciplines(before) {
      return ctx.disciplineKeys.every(function (d, index) {
        return ctx.runMiss(d, touched[d] || 0) <= before[index];
      });
    }

    while (shortfall) {
      var best = null, least = shortfall, ties = 0;
      var before = ctx.disciplineKeys.map(function (d) { return ctx.runMiss(d, touched[d] || 0); });
      for (var i = 0; i < chosen.length; i++) {
        var left = chosen[i], leftTask = left.competency;
        if (ctx.cost(left)) continue;
        for (var j = i + 1; j < chosen.length; j++) {
          var right = chosen[j], rightTask = right.competency;
          if (left.system === right.system || leftTask === rightTask || ctx.cost(right)) continue;
          if (!freshCount[left.system][rightTask] || !freshCount[right.system][leftTask]) continue;
          replaceFresh(left.system, rightTask, leftTask);
          replaceFresh(right.system, leftTask, rightTask);
          var trial = nextRangeMiss();
          replaceFresh(left.system, leftTask, rightTask);
          replaceFresh(right.system, rightTask, leftTask);
          if (trial >= shortfall || trial > least) continue;

          adjustDisciplines(left, -1);
          adjustDisciplines(right, -1);
          remaining[left.system].forEach(function (newLeft, leftSlot) {
            if (newLeft.competency !== rightTask) return;
            adjustDisciplines(newLeft, 1);
            remaining[right.system].forEach(function (newRight, rightSlot) {
              if (newRight.competency !== leftTask) return;
              adjustDisciplines(newRight, 1);
              var preserves = preservesDisciplines(before);
              adjustDisciplines(newRight, -1);
              if (!preserves) return;
              if (trial < least) { least = trial; ties = 0; }
              ties++;
              if (ties === 1 || rng() < 1 / ties) best = [[i, leftSlot], [j, rightSlot]];
            });
            adjustDisciplines(newLeft, -1);
          });
          adjustDisciplines(left, 1);
          adjustDisciplines(right, 1);
        }
      }
      // Across two blocks, their fixed system seats can require ten fresh
      // Diagnosis items, but choosing four today would leave six for a block
      // with a ceiling of five. Use room inside today's ranges before forcing
      // a repeat tomorrow. Prefer the smallest change to today's target.
      if (!best) {
        var current = countBy(chosen, "competency"), bestDrift = Infinity;
        chosen.forEach(function (out, index) {
          var from = out.competency, fromWindow = ctx.taskBounds[from];
          if (ctx.cost(out) || !fromWindow || current[from] <= fromWindow.lo) return;
          remaining[out.system].forEach(function (replacement, slot) {
            var to = replacement.competency, toWindow = ctx.taskBounds[to];
            if (from === to || !toWindow || (current[to] || 0) >= toWindow.hi) return;
            replaceFresh(out.system, to, from);
            var trial = nextRangeMiss();
            replaceFresh(out.system, from, to);
            if (trial >= shortfall || trial > least) return;

            adjustDisciplines(out, -1);
            adjustDisciplines(replacement, 1);
            var preserves = preservesDisciplines(before);
            adjustDisciplines(replacement, -1);
            adjustDisciplines(out, 1);
            if (!preserves) return;
            var drift = ctx.taskOff(from, current[from] - 1) - ctx.taskOff(from, current[from]) +
                        ctx.taskOff(to, (current[to] || 0) + 1) - ctx.taskOff(to, current[to] || 0);
            if (trial === least && drift > bestDrift) return;
            if (trial < least || drift < bestDrift) { least = trial; bestDrift = drift; ties = 0; }
            ties++;
            if (ties === 1 || rng() < 1 / ties) best = [[index, slot]];
          });
        });
      }
      if (!best) return;
      best.forEach(function (swap) {
        var out = chosen[swap[0]], pool = remaining[out.system], replacement = pool[swap[1]];
        replaceFresh(out.system, replacement.competency, out.competency);
        adjustDisciplines(out, -1);
        adjustDisciplines(replacement, 1);
        chosen[swap[0]] = replacement;
        pool[swap[1]] = out;
      });
      shortfall = least;
    }
  }

  // A study block for one student.
  //
  //   bank     every live item ({ id, system, competency, disciplines, ... })
  //   history  the item ids of every block this student has been given,
  //            oldest first: [[id, ...], [id, ...], ...]. Ids the bank no
  //            longer holds are passed over.
  //
  // Returns n distinct items. Throws on what plan() always threw on.
  function planStudyBlock(bank, history, n, spec, rng) {
    bank = bank || [];
    history = history || [];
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

    var disciplines = spec.disciplines || {};
    var disciplineKeys = keysOf(disciplines);
    // The published rows an item is classified to, each once. An item's list
    // comes from a plain text column: a row listed twice must count once, and
    // a tag that is not a row (or is the name of something every object has,
    // like "constructor") must count for nothing.
    var rowsOf = Object.create(null);
    function disciplinesOf(q) {
      var rows = rowsOf[q.id];
      if (rows) return rows;
      rows = [];
      (q.disciplines || []).forEach(function (d) {
        if (typeof d === "string" && disciplineKeys.indexOf(d) !== -1 && rows.indexOf(d) === -1) rows.push(d);
      });
      rowsOf[q.id] = rows;
      return rows;
    }

    // lastGiven[id] is the position in `history` of the most recent block
    // that held the item; absent means this student has never been given it.
    // givenBefore[b] is how many items the blocks before block b held.
    var byId = Object.create(null), lastGiven = Object.create(null);
    var servedSystems = {}, servedTasks = {}, servedDisciplines = {}, servedTotal = 0;
    var givenBefore = [], given = 0;
    if (history.length) bank.forEach(function (q) { byId[q.id] = q; });
    history.forEach(function (ids, b) {
      givenBefore[b] = given;
      if (!Array.isArray(ids)) return;
      given += ids.length;
      ids.forEach(function (id) {
        var q = byId[id];
        if (!q) return;                            // retired since it was given
        lastGiven[id] = b;
        servedTotal += 1;
        servedSystems[q.system] = (servedSystems[q.system] || 0) + 1;
        servedTasks[q.competency] = (servedTasks[q.competency] || 0) + 1;
        disciplinesOf(q).forEach(function (d) {
          servedDisciplines[d] = (servedDisciplines[d] || 0) + 1;
        });
      });
    });

    // An item never given costs nothing. One that was costs more the more
    // recently, counted in spans of a quarter of the bank (see step 2), and
    // one from the block just before costs the most of all. A swap trades one
    // item for one, so lowering the sum can only mean a fresher item in place
    // of a staler one.
    var span = Math.max(1, Math.ceil(bank.length / RECENCY_SPANS));
    var previous = history.length - 1;
    function cost(q) {
      var b = lastGiven[q.id];
      if (b === undefined) return 0;
      if (b === previous) return 2 + Math.floor(given / span);
      return 1 + Math.floor(givenBefore[b] / span);
    }

    var pools = groupBy(bank, "system");
    var capacity = {};
    keysOf(spec.systems).forEach(function (k) { capacity[k] = (pools[k] || []).length; });
    var seats = dealStudySeats(spec.systems, n, servedSystems, capacity);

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
      // Shuffled first, so the draw among unmet items, and every tie between
      // items met equally long ago, is random; the sort is stable.
      var pool = shuffle((pools[k] || []).slice(), rng);
      if (servedTotal) pool.sort(function (a, b) { return cost(a) - cost(b); });
      for (var i = 0; i < seats[k]; i++) chosen.push(pool[i]);
    });

    // The physician-task target: the running total's share, held between the
    // floor and the ceiling of this block's own, in units of 1/total of a
    // question so that it stays a whole number.
    var tasks = weightsOf(spec.competencies);
    var taskBounds = {}, taskTarget = {};
    tasks.keys.forEach(function (k) {
      taskBounds[k] = feasibleWindow(spec.competencies[k], n);
      var floor = Math.floor((n * tasks.w[k]) / tasks.total);
      var ceil = (n * tasks.w[k]) % tasks.total === 0 ? floor : floor + 1;
      var owed = (servedTotal + n) * tasks.w[k] - (servedTasks[k] || 0) * tasks.total;
      taskTarget[k] = Math.min(ceil * tasks.total, Math.max(floor * tasks.total, owed));
    });

    var runTotal = servedTotal + n;

    var ctx = {
      taskBounds: taskBounds,
      cost: cost,
      disciplinesOf: disciplinesOf,
      taskKeys: tasks.keys,
      disciplineKeys: disciplineKeys,
      integerDisciplineBounds: disciplineKeys.every(function (d) {
        return Number.isInteger(disciplines[d].min) && Number.isInteger(disciplines[d].max);
      }),
      taskOut: function (k, c) {
        var b = taskBounds[k];
        return b ? Math.max(0, b.lo - c) + Math.max(0, c - b.hi) : 0;
      },
      taskOff: function (k, c) {
        return taskTarget[k] === undefined ? 0 : Math.abs(c * tasks.total - taskTarget[k]);
      },
      // In hundredths of a question, because the published range is in
      // percent: how far the running total is beyond one question outside it.
      runMiss: function (d, c) {
        var have = 100 * ((servedDisciplines[d] || 0) + c);
        return Math.max(0, disciplines[d].min * runTotal - DISCIPLINE_SLACK - have) +
               Math.max(0, have - disciplines[d].max * runTotal - DISCIPLINE_SLACK);
      }
    };
    improveBlock(chosen, pools, ctx, rng);
    var unseenCount = bank.length - Object.keys(lastGiven).length;
    if (unseenCount > 0) {
      function seatsAfter(served) { return dealStudySeats(spec.systems, n, served, capacity); }
      if (!reserveStudyPass(chosen, pools, servedSystems, seats, seatsAfter, ctx, rng) && servedTotal && unseenCount > n) {
        var servedAfter = {};
        Object.keys(seats).forEach(function (k) { servedAfter[k] = (servedSystems[k] || 0) + seats[k]; });
        reserveNextBlock(chosen, pools, servedAfter, seatsAfter, ctx, rng);
      }
    }

    return arrange(chosen, rng);
  }

  // One block with nothing known about who it is for: a student with no
  // history. One code path, so everything above holds for it too.
  function plan(bank, n, spec, rng) {
    return planStudyBlock(bank, [], n, spec, rng);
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
    plan: plan, planStudyBlock: planStudyBlock, planExamBlock: planExamBlock, EXAM_DAY: EXAM_DAY,
    apportion: apportion, blockSeconds: blockSeconds,
    seededRng: seededRng, shuffle: shuffle,
    SECONDS_PER_ITEM: SECONDS_PER_ITEM
  };
  root.S1 = root.S1 || {};
  root.S1.blockplan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
