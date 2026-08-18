# step1

A browser replica of the 2026 USMLE Step 1 in-exam interface.

![the exam screen](reference/step1-new-03.png)

## Run it

Open `index.html`. No build, no server, no dependencies.

```bash
open index.html
```

Or serve it, which additionally lets you load questions from a `.json` URL:

```bash
npm start   # http://localhost:8123
```

## Load your own questions

Edit `data/questions.js`:

```js
window.STEP1_QUESTIONS = [
  {
    id: "q1",
    stem: "A 53-year-old woman comes to the office because of ...",
    options: [
      { label: "A", text: "Anti-citrullinated peptide antibody" },
      { label: "B", text: "Antimitochondrial antibody assay" }
    ],
    answer: "A",                                   // optional
    media: { src: "img/hand.jpg", alt: "..." }     // optional
  }
];
```

When served over http you can also pass `?questions=path/to/items.json`.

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

## Tests

```bash
npm test           # unit + geometry
npm run test:pixel # visual diff against the captured reference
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
2. **Per-region report** — diffs `left-rail`/`header`/`footer` against the
   reference and prints the percentage. There is no calibrated
   browser-vs-browser noise floor for this environment: establishing one
   requires a same-page A/B between the two browsers, and the
   Claude-in-Chrome MCP extension was not connected when this gate was
   built, so that A/B could not be run. The only assertion left on these
   is a coarse smoke check (<50%) against total breakage, not a fidelity
   bound.

Last measured: self-check 91.76%, left-rail 4.13%, header 2.61%, footer
1.22%. Diagnostically, the diff images concentrate on text-glyph edges
(numerals, button labels) with borders/icons/layout aligned, and the
residual shrinks sharply as pixelmatch's own colour-distance tolerance is
loosened (left-rail 4.13% → 1.50% going from a 0.15 to 0.8 threshold) —
consistent with rendering noise rather than wrong CSS, but not proof of
it. Run `npm run test:pixel` yourself and read `test/output/diff-*.png` to
judge.

## Fidelity

Colours, fonts and dimensions were measured from the live driver rather
than estimated. See `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`.

## Licence and attribution

Icons: Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0). See `NOTICE`.

This project replicates the visual design of the USMLE test delivery interface
for study purposes. It ships no NBME stylesheets and no NBME question content.
USMLE is a registered trademark of the FSMB and NBME; this project is not
affiliated with or endorsed by either.
