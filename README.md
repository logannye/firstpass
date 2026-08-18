# step1

A browser replica of the 2026 USMLE Step 1 in-exam interface.

![the exam screen](reference/step1-new-03.png)

## Run it

Open `index.html`. No build, no server, no dependencies.

```bash
open index.html
```

Or serve it over http instead (no functional difference from opening the file
directly):

```bash
npm start   # http://localhost:8123
```

## Load your own questions

Edit `data/questions.js`:

```js
window.STEP1_QUESTIONS = [
  {
    id: "q1",
    stem: "A 58-year-old man comes to the office because of ...",
    options: [
      { label: "A", text: "Formation of non-caseating granulomas" },
      { label: "B", text: "Progressive interstitial fibrosis" }
    ],
    answer: "A",                                   // optional
    media: { src: "img/hand.jpg", alt: "..." }     // optional
  }
];
```

## Lab Values data

`data/labvalues.js`'s four tabs (94 rows: Serum 57, Cerebrospinal 6, Blood
24, Urine and BMI 7) are all extracted programmatically from the real
driver's own captured DOM — `reference/itd-panels.txt`, FRAME
`ExhibitFrame` — not hand-transcribed and not invented. An earlier version
had only the Serum tab (32 rows) transcribed from a screenshot, with the
other three tabs (19 rows) plausible-but-invented placeholder data; that
was disclosed in the file's own comment but never surfaced here, so a
reader had no way to know a third of the table wasn't driver-sourced. See
`data/labvalues.js`'s header comment for the exact line-range citation and
the two disclosed formatting choices (Unicode sub/superscript in place of
the driver's inline `<span>` markup; one section-header row that also
carries a real value, "Body Mass Index (BMI)", kept as a plain data row
since the schema has no "bold data row" shape).

## What works

Item navigation · answer selection · Mark Question · per-option strikeout ·
text highlighting · per-item notes · Lab Values with search, SI units and
four tabs · draggable calculator · Settings (Resize Text 100/125/150/200%,
Color Theme, Show/Hide Strikeout, Help) · block and day timers · Lock ·
End Block (with distinct complete/incomplete confirmations) · Time Expired ·
Unauthorized Break.

Progress persists to `localStorage` and is restored on reload.

## What's simplified or not replicated

Being direct about the gaps, rather than letting the CSS quietly stand in
for research that was never done:

- **Lock, Time Expired, and Help have no captured reference screen.**
  `reference/` has the Lock/End Block *buttons* and Help's own DOM/CSS
  citations, but no screenshot or captured markup of what the driver
  actually shows once you click Lock, once time runs out, or inside the
  full Help panel. Those three (plus both End Block confirmations) are
  built by reusing the one dialog chrome that *is* measured (`.dialog` —
  `#d6dcec` ground, `3px solid #004976` border, `5px` radius, from Task 12's
  Notes/Calculator panels) rather than the driver's separate white/black
  `.alert.modal-dialog-container` system those specific dialogs actually
  use — see `js/modals.js`'s file-level comment for the full citation
  trail. Help's body text is a condensed, non-verbatim summary of the
  driver's real multi-page orientation manual.
- **Unauthorized Break is fully measured** — both structurally
  (`reference/itd-inline.css:1871-1904`) and visually
  (`reference/step1-new-break.png`) — and is the one dialog kept off the
  shared `.dialog` chrome, since the reference shows it as a genuine
  full-viewport red screen. It's gated behind `strictProctoring` (default
  `false`): there's no UI to turn it on, because an always-on blur trap
  would make the app hostile to develop against and to study with on a
  second monitor.
- **Ending a block replaces the page content** rather than advancing to a
  next block, since this replica has only ever had the one block.
- No exam login, block selection, or multi-block flow — this is a single
  block, matching the one reference capture it's built against.
- **Text highlights are per-view, not persisted.** Selecting stem text
  highlights it, but nothing about that highlight is written to state —
  navigating away and back loses it, by design (`js/app.js`'s `go()` swaps
  in a fresh render for the new item, and there is nowhere the old
  highlight's ranges are saved to restore it from).

## Tests

```bash
npm test           # unit + geometry
npm run test:pixel # visual diff against the captured reference
npm run test:all   # all three gates, in one command
```

The geometry gate reads its expected values from
`reference/itd-measure.json` — computed styles captured from the real
driver — so those tests cannot drift from the thing they replicate.

### The pixel gate's browser problem

`npm run test:pixel` screenshots in the `playwright` npm package's
Chromium. Every PNG under `reference/` was captured in a *different*
browser (the Claude-in-Chrome extension driving a real Chrome). The two
have already disagreed on a real defect once: the same page measured
1159px wide in one and 1174px in the other (a scrollbar-width difference,
fixed in commit `ed797c8`). So a raw diff against `reference/` conflates
two different things — actual CSS bugs, and pure cross-browser rendering
variance (font substitution, anti-aliasing, sub-pixel layout) — and the
test file says so up front rather than picking a pass/fail number that
can't tell them apart.

What the gate actually does:

1. **Self-check** — diffs the reference's own navy header band against a
   same-size strip of its own white body. This asserts a real difference
   (>50%) purely within one file, proving the harness can see one at all,
   plus a true-zero check (an identical crop diffed against itself must
   read exactly 0).
2. **Per-region gate** — diffs `left-rail`/`header`/`footer` against the
   reference and asserts each stays under a calibrated threshold.

The noise floor this environment couldn't establish (the Claude-in-Chrome
MCP extension wasn't connected when this gate was first built) was
measured independently in review: our own page, rendered identically in
both browsers and diffed against each other, agreed to within ~1% per
region. That means the multi-point residual this gate measures against
`reference/` is real, not environmental, and the per-region checks now
assert on it — `left-rail` ≤5%, `header` ≤4%, `footer` ≤2%, each roughly
1.5x the currently-measured value (3.15% / 2.61% / 1.22%) for headroom
against ordinary cross-run font-rendering jitter, not to hide a known gap.
See `test/pixel.test.mjs`'s file header for the full numbers and citation
trail, and `css/shell.css`'s `#railHeading` comment for a real defect (an
uncited `padding: 4px 0 0` pushing the rail heading ~3px low) that review
round found and fixed, dropping `left-rail` from 4.13% to 3.15%.

`left-rail` keeps the most headroom: per-row pixel comparison confirms the
heading text now matches the reference exactly, and the remaining residual
localizes to numeral glyph rendering and a 1-2px difference in the
unanswered-dot icon whose container (`.navans`) was never captured in
`reference/itd-measure.json` — the icon's own SVG source is byte-identical
to the driver's, so there's no further citable fix without a live capture.
Run `npm run test:pixel` yourself and read `test/output/diff-*.png` to
judge.

## Fidelity

Colours, fonts and dimensions were measured from the live driver rather
than estimated. See `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`.

## Licence and attribution

Icons: Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0). See `NOTICE`.

This project replicates the visual design of the USMLE test delivery interface
for study purposes. The application itself ships no NBME stylesheets and no
NBME question content — every rule in `css/` is written fresh from the
measurements in `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`,
and `data/questions.js`'s items are original. Files under `reference/`
(`itd-inline.css`, `fred-classic.css`, two `.txt` captures and screenshots)
are captured NBME material kept as measurement source only — see `NOTICE` —
and are never served by the application. USMLE is a registered trademark of
the FSMB and NBME; this project is not affiliated with or endorsed by either.
