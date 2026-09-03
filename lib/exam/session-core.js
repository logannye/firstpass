"use strict";

// Pure, clock-driven model for the post-2026-05-14 Step 1 day.  It deliberately
// has no database or browser dependencies: the server uses it as the authority
// and unit tests can move time forward without sleeping.
//
// All stored durations are milliseconds.  Keeping the fractional second is
// important when time is credited from an early tutorial/block finish to the
// break bank; repeatedly rounding to seconds would manufacture time.
const POLICY = Object.freeze({
  blockCount: 14,
  blockSize: 20,
  blockDurationMs: 30 * 60 * 1000,
  dayDurationMs: 8 * 60 * 60 * 1000,
  baseBreakDurationMs: 55 * 60 * 1000,
  tutorialDurationMs: 5 * 60 * 1000,
});

const ACTIVE_PHASES = Object.freeze(["tutorial", "block", "break"]);
const ACTIONS = Object.freeze(["finish-tutorial", "end-block", "end-break", "abandon"]);

function iso(ms) { return new Date(ms).toISOString(); }

function millis(value, name) {
  const out = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(out)) throw new Error(`exam session: invalid ${name}`);
  return out;
}

function remaining(deadline, now) {
  return Math.max(0, millis(deadline, "deadline") - now);
}

function seconds(ms) { return Math.max(0, Math.ceil(ms / 1000)); }

function copy(input) { return Object.assign({}, input); }

function initial(nowValue) {
  const now = millis(nowValue == null ? Date.now() : nowValue, "start time");
  return {
    mode: "exam",
    phase: "tutorial",
    blockCount: POLICY.blockCount,
    blockSize: POLICY.blockSize,
    blockDurationMs: POLICY.blockDurationMs,
    dayDurationMs: POLICY.dayDurationMs,
    tutorialDurationMs: POLICY.tutorialDurationMs,
    currentBlockIndex: 0,
    completedBlockCount: 0,
    breakRemainingMs: POLICY.baseBreakDurationMs,
    startedAt: iso(now),
    dayDeadlineAt: iso(now + POLICY.dayDurationMs),
    phaseStartedAt: iso(now),
    phaseDeadlineAt: iso(now + POLICY.tutorialDurationMs),
    endedAt: null,
  };
}

function assertState(s) {
  if (!s || s.mode !== "exam") throw new Error("exam session: mode must be exam");
  if (![...ACTIVE_PHASES, "completed", "abandoned"].includes(s.phase)) {
    throw new Error(`exam session: invalid phase ${s.phase}`);
  }
  ["blockCount", "blockSize", "blockDurationMs", "dayDurationMs", "tutorialDurationMs",
    "currentBlockIndex", "completedBlockCount", "breakRemainingMs"].forEach((key) => {
    if (!Number.isFinite(Number(s[key])) || Number(s[key]) < 0) {
      throw new Error(`exam session: invalid ${key}`);
    }
  });
  millis(s.startedAt, "startedAt");
  millis(s.dayDeadlineAt, "dayDeadlineAt");
  if (ACTIVE_PHASES.includes(s.phase)) {
    millis(s.phaseStartedAt, "phaseStartedAt");
    millis(s.phaseDeadlineAt, "phaseDeadlineAt");
  }
  if (s.currentBlockIndex > s.blockCount || s.completedBlockCount > s.blockCount) {
    throw new Error("exam session: block progress exceeds the configured block count");
  }
  if (s.phase === "tutorial" && (s.currentBlockIndex !== 0 || s.completedBlockCount !== 0)) {
    throw new Error("exam session: tutorial cannot contain block progress");
  }
  if (s.phase === "block" && s.completedBlockCount !== s.currentBlockIndex - 1) {
    throw new Error("exam session: active block progress is inconsistent");
  }
  if (s.phase === "break" && s.completedBlockCount !== s.currentBlockIndex) {
    throw new Error("exam session: break progress is inconsistent");
  }
  return s;
}

function enterBlock(s, index, at) {
  s.phase = "block";
  s.currentBlockIndex = index;
  s.phaseStartedAt = iso(at);
  s.phaseDeadlineAt = iso(Math.min(at + s.blockDurationMs, millis(s.dayDeadlineAt, "dayDeadlineAt")));
  return s;
}

function enterBreak(s, at) {
  s.phase = "break";
  s.phaseStartedAt = iso(at);
  s.phaseDeadlineAt = iso(Math.min(at + s.breakRemainingMs, millis(s.dayDeadlineAt, "dayDeadlineAt")));
  return s;
}

function complete(s, at) {
  s.phase = "completed";
  s.phaseStartedAt = iso(at);
  s.phaseDeadlineAt = iso(at);
  s.endedAt = iso(at);
  return s;
}

function nominalPhaseDeadline(s) {
  const started = millis(s.phaseStartedAt, "phaseStartedAt");
  if (s.phase === "tutorial") return started + s.tutorialDurationMs;
  if (s.phase === "block") return started + s.blockDurationMs;
  if (s.phase === "break") return started + s.breakRemainingMs;
  return started;
}

function expireCurrentPhase(s, at) {
  if (s.phase === "tutorial") return enterBlock(s, 1, at);
  if (s.phase === "block") {
    s.completedBlockCount = s.currentBlockIndex;
    if (s.currentBlockIndex >= s.blockCount) return complete(s, at);
    return enterBreak(s, at);
  }
  if (s.phase === "break") {
    s.breakRemainingMs = 0;
    return enterBlock(s, s.currentBlockIndex + 1, at);
  }
  return s;
}

// Advance every deadline that has passed.  This can cross several phases on a
// long-disconnected resume; clocks keep running in an exam environment, so a
// browser reload cannot restore time that elapsed while the page was absent.
function normalize(input, nowValue) {
  const now = millis(nowValue == null ? Date.now() : nowValue, "server time");
  const s = assertState(copy(input));
  let changed = false;
  let guard = s.blockCount * 2 + 4;

  while (ACTIVE_PHASES.includes(s.phase) && guard-- > 0) {
    // phaseDeadlineAt is the visible/acceptance deadline and is clamped to the
    // day cap. Use the nominal duration to decide which clock caused an equal
    // stored deadline; otherwise a day-truncated block looks like a phase tie
    // and zero-length phases can cascade through every remaining block.
    const phaseDeadline = nominalPhaseDeadline(s);
    const dayDeadline = millis(s.dayDeadlineAt, "dayDeadlineAt");
    const nextDeadline = Math.min(phaseDeadline, dayDeadline);
    if (now < nextDeadline) break;

    changed = true;
    // A normal phase boundary wins a tie with the day boundary.  The final
    // block therefore completes as a completed block at the exact 8-hour mark.
    if (phaseDeadline <= dayDeadline) expireCurrentPhase(s, phaseDeadline);
    else complete(s, dayDeadline);
  }

  if (guard < 0) throw new Error("exam session: transition guard exhausted");
  assertState(s);
  return { state: s, changed };
}

function transition(input, action, nowValue) {
  if (!ACTIONS.includes(action)) throw new Error(`exam session: unknown action ${action}`);
  const now = millis(nowValue == null ? Date.now() : nowValue, "server time");
  const normalized = normalize(input, now);
  const s = normalized.state;

  if (action === "abandon") {
    if (!ACTIVE_PHASES.includes(s.phase)) return { state: s, changed: normalized.changed };
    s.phase = "abandoned";
    s.phaseStartedAt = iso(now);
    s.phaseDeadlineAt = iso(now);
    s.endedAt = iso(now);
    return { state: assertState(s), changed: true };
  }

  const expected = {
    "finish-tutorial": "tutorial",
    "end-block": "block",
    "end-break": "break",
  }[action];
  if (s.phase !== expected) {
    const error = new Error(`exam session: ${action} is not valid during ${s.phase}`);
    error.code = "invalid_transition";
    throw error;
  }

  if (now < millis(s.phaseStartedAt, "phaseStartedAt")) {
    throw new Error("exam session: server time precedes the active phase");
  }

  if (action === "finish-tutorial") {
    s.breakRemainingMs += remaining(s.phaseDeadlineAt, now);
    enterBlock(s, 1, now);
  } else if (action === "end-block") {
    s.breakRemainingMs += remaining(s.phaseDeadlineAt, now);
    s.completedBlockCount = s.currentBlockIndex;
    if (s.currentBlockIndex >= s.blockCount) complete(s, now);
    else enterBreak(s, now);
  } else {
    s.breakRemainingMs = remaining(s.phaseDeadlineAt, now);
    enterBlock(s, s.currentBlockIndex + 1, now);
  }

  return { state: assertState(s), changed: true };
}

function snapshot(input, nowValue) {
  const now = millis(nowValue == null ? Date.now() : nowValue, "server time");
  const normalized = normalize(input, now);
  const s = normalized.state;
  const phaseRemainingMs = ACTIVE_PHASES.includes(s.phase)
    ? remaining(s.phaseDeadlineAt, now)
    : 0;
  const breakMs = s.phase === "break" ? phaseRemainingMs : s.breakRemainingMs;

  return {
    sessionId: s.id || null,
    mode: "exam",
    phase: s.phase,
    version: Number(s.version || 0),
    block: {
      index: s.currentBlockIndex,
      total: s.blockCount,
      size: s.blockSize,
      durationSeconds: seconds(s.blockDurationMs),
      secondsRemaining: s.phase === "block" ? seconds(phaseRemainingMs) : 0,
      completed: s.completedBlockCount,
    },
    timing: {
      serverNow: iso(now),
      startedAt: s.startedAt,
      dayDeadlineAt: s.dayDeadlineAt,
      phaseStartedAt: s.phaseStartedAt,
      phaseDeadlineAt: s.phaseDeadlineAt,
      daySecondsRemaining: seconds(remaining(s.dayDeadlineAt, now)),
      phaseSecondsRemaining: seconds(phaseRemainingMs),
      tutorialSecondsRemaining: s.phase === "tutorial" ? seconds(phaseRemainingMs) : 0,
      breakSecondsRemaining: seconds(breakMs),
    },
  };
}

module.exports = {
  POLICY,
  ACTIVE_PHASES,
  ACTIONS,
  initial,
  normalize,
  transition,
  snapshot,
};
