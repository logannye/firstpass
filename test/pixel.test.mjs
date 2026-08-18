import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'test/output');
const REFERENCE = join(root, 'reference/step1-new-03.png');

// ---- THE BROWSER PROBLEM ----
//
// This gate screenshots in the `playwright` npm package's chromium. Every
// reference PNG in reference/ was captured in a DIFFERENT browser (the
// Claude-in-Chrome extension, driving the user's real Chrome). The two
// have already disagreed on a real defect: the same page once measured
// 1159px wide in playwright's chromium and 1174px in the MCP browser (a
// ~15px scrollbar-width discrepancy, fixed in commit ed797c8 — "clip body
// overflow to match the driver, stop a 15px scrollbar tax"). So a region
// diff against reference/ conflates two different things: real CSS
// mismatches, and pure cross-browser rendering variance (font
// substitution, hinting/anti-aliasing, sub-pixel layout).
//
// The right way to separate them is to screenshot THIS SAME page in both
// browsers and diff those against each other — that isolates rendering
// noise with zero CSS involved. That was attempted here: the Claude-in-
// Chrome MCP extension was not connected in this environment (tabs_context_
// mcp returned "Browser extension is not connected"), so that A/B could
// not be run. Per instruction, that gap is disclosed here rather than
// papered over with an invented threshold.
//
// What follows instead is the more practical fallback: (1) a self-check
// that proves the harness can actually detect a real difference, using
// only the reference image (no environment question involved at all), and
// (2) the raw region diff numbers against the reference, reported without
// an asserted pass/fail threshold — a threshold chosen without knowing how
// much of it is environment noise would be arbitrary. Diagnostic evidence
// gathered alongside the numbers (see the region loop below) points at
// text-glyph rendering rather than layout/colour as the dominant source of
// the residual diff, but that is a plausibility argument, not proof.

// Chrome-only regions: the item body is our content and will never match.
const REGIONS = [
  { name: 'left-rail', x: 0,    y: 0,   w: 105, h: 460 },
  { name: 'header',    x: 106,  y: 0,   w: 1174, h: 61 },
  { name: 'footer',    x: 106,  y: 966, w: 1174, h: 58 },
];
const COLOR_THRESHOLD = 0.15; // pixelmatch's own per-pixel colour-distance sensitivity, not a pass/fail bound

let shot;

before(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#leftnav li');
  await page.evaluate(() => {
    // Normalise content to the reference capture before measuring chrome.
    // The reference block has 20 items; our seed data (data/questions.js)
    // has 3, so without this the rail and the "Item: N of 20" counter could
    // never match no matter how correct the CSS is, and that mismatch
    // would read as a defect it is not. Stubs are deliberately empty —
    // only the chrome (rail/header/footer) is gated, never the item body.
    const stubs = [];
    for (let i = 0; i < 20; i++) stubs.push({ id: 'stub' + i, stem: '', options: [] });
    S1.state.create(stubs);
    S1.app.refresh();
    // Freeze the clock so the timer text cannot flap between runs or drift
    // from the reference's own frozen instant. 1778 seconds == "29:38",
    // read directly off reference/step1-new-03.png's footer.
    S1.timer.stop();
    S1.footer.setTimes(1778, 1778);
  });
  const buf = await page.screenshot();
  writeFileSync(join(OUT, 'actual.png'), buf);
  shot = PNG.sync.read(buf);
  await browser.close();
});

function crop(png, r) {
  const out = new PNG({ width: r.w, height: r.h });
  PNG.bitblt(png, out, r.x, r.y, r.w, r.h, 0, 0);
  return out;
}

// A named guard, not an inline check: an earlier draft of the self-check
// below cropped a 61px-tall rect against a 58px-tall one. pixelmatch does
// NOT reject mismatched dimensions on its own (it reads width*height*4
// bytes from each buffer regardless of what either PNG actually contains),
// so that bug would have silently read past one crop's real data into
// whatever memory followed it and thrown a confusing error — or worse,
// not thrown at all. This makes that failure mode loud and immediate.
function assertSameSize(a, b, label) {
  assert.equal(a.width, b.width, `${label}: crop widths must match (${a.width} vs ${b.width})`);
  assert.equal(a.height, b.height, `${label}: crop heights must match (${a.height} vs ${b.height})`);
}

function diffRatio(a, b, r, outName) {
  assertSameSize(a, b, outName);
  const d = new PNG({ width: r.w, height: r.h });
  const n = pixelmatch(a.data, b.data, d.data, r.w, r.h, { threshold: COLOR_THRESHOLD });
  writeFileSync(join(OUT, `diff-${outName}.png`), PNG.sync.write(d));
  return n / (r.w * r.h);
}

test('the harness detects a difference when there is one (self-check)', () => {
  const ref = PNG.sync.read(readFileSync(REFERENCE));
  // Two EQUAL-SIZE rects cut from the reference itself: the navy header
  // band, and a same-size strip of white question body 300px lower. Both
  // images come from the SAME file, so this involves no cross-browser
  // question at all — it only tests whether pixelmatch, our crop math, and
  // our region coordinates are actually wired together. If this does not
  // exceed the threshold, or if the crops were mismatched in size, nothing
  // measured below can be trusted.
  const a = { name: 'selfcheck-navy',  x: 106, y: 0,   w: 1174, h: 61 };
  const b = { name: 'selfcheck-white', x: 106, y: 300, w: 1174, h: 61 };
  assert.equal(a.w, b.w, 'self-check regions must be the same width');
  assert.equal(a.h, b.h, 'self-check regions must be the same height');
  const ratio = diffRatio(crop(ref, a), crop(ref, b), a, 'selfcheck');
  console.log(`  self-check (navy header vs white body, reference-vs-itself): ${(ratio * 100).toFixed(2)}% differing`);
  assert.ok(ratio > 0.5,
    `self-check: navy header vs white body must be overwhelmingly different, got ${(ratio * 100).toFixed(2)}% — the harness cannot see a difference`);

  // Sanity check on the OTHER end: a region diffed against an identical
  // crop of itself must read exactly zero. This is the complementary proof
  // that a non-zero result above means something (not just that pixelmatch
  // always reports SOME nonzero noise).
  const zero = diffRatio(crop(ref, a), crop(ref, a), a, 'selfcheck-truezero');
  assert.equal(zero, 0, 'an identical crop diffed against itself must read exactly zero');
});

for (const r of REGIONS) {
  test(`${r.name}: report diff against the reference (no pass/fail — see file header)`, () => {
    const ref = PNG.sync.read(readFileSync(REFERENCE));
    const ratio = diffRatio(crop(ref, r), crop(shot, r), r, r.name);
    console.log(`  ${r.name}: ${(ratio * 100).toFixed(2)}% differing from reference/step1-new-03.png (no calibrated noise floor — see test/pixel.test.mjs header)`);
    // NOT a fidelity gate: with no measured browser-vs-browser noise floor
    // (see the file header), asserting some percentage here would be
    // exactly the "threshold picked without knowing the floor" this task
    // was told not to invent. This assertion only catches total breakage —
    // e.g. a blank screenshot, a wrong URL, or an exception before the
    // stub-item seeding above ran — which would read as ~100% and is a
    // different, much coarser, kind of failure than "the CSS is a few
    // percent off".
    assert.ok(ratio < 0.5,
      `${r.name} differs by ${(ratio * 100).toFixed(2)}% — this is a smoke check against total breakage, not a fidelity bound; see test/output/diff-${r.name}.png`);
  });
}
