// Proves data/questions.js is not lifted from the captured NBME reference
// material. For every stem and option string in data/questions.js, finds
// the longest run of characters it shares with the concatenation of
// reference/itd-item-frame.txt, reference/itd-panels.txt and
// reference/itd-dom.html, and reports both the length and the text of that
// run.
//
// Method: binary search on the run length L. For a given L, every
// length-L substring of the reference corpus is hashed (Rabin-Karp rolling
// hash, double-hashed into one BigInt-free key) into a Set in one O(m)
// pass; every length-L substring of the candidate string is then checked
// against that Set in O(n). This finds the longest common substring in
// O((n + m) log n) instead of the O(n * m) a naive DP would cost against a
// ~500KB corpus. A hash hit is confirmed with a real substring compare
// before being trusted, so a hash collision can only under-report (fail to
// confirm a real hit at that length, forcing the search down) and can
// never over-report a run that isn't really there.
//
// Run with: node tools/check-verbatim.mjs
// Safe to delete once C1 is closed and this has been run once — see
// final-fix-report.md for the numbers this produced.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const require = createRequire(import.meta.url);

const REFERENCE_FILES = [
  "reference/itd-item-frame.txt",
  "reference/itd-panels.txt",
  "reference/itd-dom.html",
];

const corpus = REFERENCE_FILES
  .map((f) => readFileSync(path.join(repoRoot, f), "utf8"))
  .join("\n");

// Load data/questions.js the same way the test suite does: it assigns to
// window.STEP1_QUESTIONS, so stub `window` before requiring it.
global.window = {};
require(path.join(repoRoot, "data/questions.js"));
const QUESTIONS = global.window.STEP1_QUESTIONS;

const MOD1 = 1000000007n, BASE1 = 131n;
const MOD2 = 998244353n, BASE2 = 137n;

function rollingHashes(str, L) {
  const n = str.length;
  const hashes = new Array(Math.max(0, n - L + 1));
  if (n < L) return hashes;
  let pow1 = 1n, pow2 = 1n;
  for (let i = 1; i < L; i++) { pow1 = (pow1 * BASE1) % MOD1; pow2 = (pow2 * BASE2) % MOD2; }
  let h1 = 0n, h2 = 0n;
  for (let i = 0; i < L; i++) {
    const c = BigInt(str.charCodeAt(i));
    h1 = (h1 * BASE1 + c) % MOD1;
    h2 = (h2 * BASE2 + c) % MOD2;
  }
  hashes[0] = h1 + "_" + h2;
  for (let i = L; i < n; i++) {
    const out = BigInt(str.charCodeAt(i - L));
    const inC = BigInt(str.charCodeAt(i));
    h1 = ((h1 - out * pow1) * BASE1 + inC) % MOD1; if (h1 < 0n) h1 += MOD1;
    h2 = ((h2 - out * pow2) * BASE2 + inC) % MOD2; if (h2 < 0n) h2 += MOD2;
    hashes[i - L + 1] = h1 + "_" + h2;
  }
  return hashes;
}

// Returns the longest substring of `query` of length exactly L that is
// verbatim present in `corpus`, or null if none exists at that length.
function findCommonRunOfLength(query, corpusStr, L) {
  if (L === 0) return "";
  if (query.length < L) return null;
  const corpusHashes = rollingHashes(corpusStr, L);
  const set = new Map(); // hash -> first index in corpus (for confirmation)
  for (let i = 0; i < corpusHashes.length; i++) {
    if (!set.has(corpusHashes[i])) set.set(corpusHashes[i], i);
  }
  const queryHashes = rollingHashes(query, L);
  for (let i = 0; i < queryHashes.length; i++) {
    const idx = set.get(queryHashes[i]);
    if (idx === undefined) continue;
    const candidate = query.slice(i, i + L);
    // Confirm with a real compare -- the hash only tells us where to look.
    if (corpusStr.indexOf(candidate) !== -1) return candidate;
  }
  return null;
}

function longestCommonRun(query, corpusStr) {
  let lo = 0, hi = query.length, best = "";
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const found = findCommonRunOfLength(query, corpusStr, mid);
    if (found !== null) { best = found; lo = mid + 1; }
    else hi = mid - 1;
  }
  return best;
}

let worst = 0;
console.log("Longest verbatim run shared with reference/itd-item-frame.txt + itd-panels.txt + itd-dom.html:\n");
for (const q of QUESTIONS) {
  let qBest = { len: 0, text: "" };
  const stemRun = longestCommonRun(q.stem, corpus);
  if (stemRun.length > qBest.len) qBest = { len: stemRun.length, text: stemRun, field: "stem" };
  for (const opt of q.options) {
    const run = longestCommonRun(opt.text, corpus);
    if (run.length > qBest.len) qBest = { len: run.length, text: run, field: "option " + opt.label };
  }
  console.log(`${q.id}: longest run = ${qBest.len} chars (in ${qBest.field})`);
  console.log(`  "${qBest.text}"`);
  worst = Math.max(worst, qBest.len);
}
console.log(`\nWorst case across all questions: ${worst} chars.`);
