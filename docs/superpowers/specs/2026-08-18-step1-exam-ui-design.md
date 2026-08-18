# step1 — USMLE Step 1 in-exam UI replica

**Date:** 2026-08-18
**Status:** Approved design
**Target:** `~/dev/step1`

## Purpose

A browser replica of the USMLE Step 1 in-exam question screen that is visually
indistinguishable from the real test driver and functional enough to sit a
practice block in.

## Which interface

Two Step 1 interfaces are live and publicly reachable:

| | Classic FRED v2 | **New 2026 driver (this project)** |
|---|---|---|
| URL | `orientation.nbme.org/webfred` | `starttest.com` ITD `25.1.0.0` |
| Stack | AngularJS 1 + jQuery | jQuery 3.4 + iframes |
| Left rail | bare numbers, 66px | `Question Status` header, 104px |
| Mark | flag in the top bar | `Mark Question` inside the item |
| Display tools | `Reverse Color` + `Text Zoom` buttons | `Settings` gear menu |
| Options | plain radios | radios + per-option strikeout control |

**This project replicates the new 2026 driver.** The classic FRED reference is
retained in `reference/fred-classic.css` for comparison only.

## Ground truth

The build is driven off extracted source, not screenshots. `reference/` holds:

| File | What it is |
|---|---|
| `itd-inline.css` | the driver's complete shell stylesheet (82,727 B, 3,114 lines) |
| `itd-item-frame.txt` | the item iframe's stylesheet (88,851 chars) + its DOM |
| `itd-dom.html` | the driver's full DOM with scripts/styles stripped |
| `itd-measure.json` | `getBoundingClientRect` + computed styles for 38 shell selectors |
| `icons.json` | 18 Bootstrap Icon path definitions lifted from the live DOM |
| `step1-new-*.png` | driver screenshots at 1280×1024 (base, labs, settings, dark+calc, break) |
| `step1-fred-*.png` | classic FRED screenshots, for reference |

Anything the spec asserts below is traceable to one of these files.

### Palette

| Token | Value | Use |
|---|---|---|
| `--chrome` | `#004976` | header, footer, left-rail selection |
| `--chrome-accent` | `#5490cc` | gradient partner, focus |
| `--panel` | `#d7dced` | lab table rows, panel tint |
| `--row-alt` | `lightgray` (dark `#444`) | even left-rail rows |
| `--dark-accent` | `#94EAFF` | cyan — every accent in dark theme |
| `--dark-muted` | `#d6d6d6` | dimmed text in dark theme |
| `--hover-dark` | `#325B77` | `#Clock` / `#TestInfoDiv` hover in dark theme |
| `--alert` | `red` | mark flag, incomplete end-block, unauthorized break |
| `--dialog-head` | `#0A8CBD` | end-block and comment dialog title bars |

### Geometry

```
#leftnav            104px wide; li 20px tall; .navseq 27px centred, margin-left 5px
                    .navans / .navmark 20px right-aligned; .navnotes 20px, padding-left 4px
                    li.key padding-left 30px
header              61px, background #004976
footer              60px, background #004976
#TestInfoDiv        1px solid #fff, box-shadow 0 1px 1px 0 #000, padding 5px 10px, margin 4px 8px
#Clock              same treatment, 300px inner width
.cpButton           height 57px, margin 0 5px, margin-top 1.5px, position relative
.cpButtonIcon       20×20 box, margin 5px auto, padding 4px, border-radius 5px
                    default theme: 1px solid #fff + background #fff
.cpButtonText       Arial 13.333px, centred
disabled button     opacity .5, cursor default
.tools-menu__items  width 190px; items 25px tall, font-size .875rem, first mt 6px, last mb 6px
nav .navans svg     7×7, vertical-align middle, margin-top -2.5px
nav .navmark        fill red, stroke black, transform rotate(-21deg)
```

### Typography

```
shell    "Open Sans", Verdana, sans-serif — 16px base
buttons  Arial 13.333px
timer    #block 17.333px / #Day 16px
item     12pt/1.4 "Arial Unicode MS", Arial, Helvetica, sans-serif; body margin 20px
```

### Themes

Root class on `<html>`: `default` or `white-on-black`. Zoom is also a root
class: `zoom100` (default) `zoom125` `zoom150` `zoom200`.

Dark theme is not an inversion — it is a distinct palette: black grounds, white
text, and `#94EAFF` cyan for every accent (selected rail row, Next arrow, Lock,
End Block, timer text, gear caret). Dialogs stay light.

## Architecture

Vanilla HTML/CSS/JS. No build step, no dependencies, no framework.

```
index.html              shell markup: #leftnav, header, #item, footer
css/tokens.css          palette + geometry custom properties; default & dark themes; zoom classes
css/shell.css           left rail, header, footer, .cpButton
css/item.css            stem, option list, strikeout, Mark Question, media/exhibit
css/panels.css          lab values, notes, calculator, settings menu, dialogs, modals
js/state.js             exam state + localStorage persistence
js/rail.js              renders the left rail from state
js/item.js              renders the item stem/options from state
js/header.js            header markup + item counter
js/footer.js            footer markup + timer display
js/app.js               wiring: prev / next / jump, event handlers
js/icons.js             inline SVG icon paths
js/timer.js             block + day countdown, warning states
js/tools.js             settings menu: zoom, theme, strikeout visibility, help
js/labs.js              lab panel: tabs, search, SI toggle
js/calculator.js        draggable calculator
js/notes.js             per-item notes
js/annotate.js          text highlight + per-option strikeout
js/modals.js            end block, lock, unauthorized break
data/questions.js       question content
data/labvalues.js       lab reference table
test/                   geometry assertions + pixel-diff harness
reference/              extracted ground truth (above)
```

### Why `data/questions.js` and not `.json`

`fetch()` of a sibling file fails under the `file://` protocol, which would
break "double-click `index.html` and it runs". `questions.js` assigns a plain
JSON-shaped array to `window.STEP1_QUESTIONS`, so it is hand-editable like JSON
and works with no server.

### Question schema

```js
{
  id: "q1",
  stem: "A 58-year-old man comes to the office because of ...",
  options: [ { label: "A", text: "Formation of non-caseating granulomas" }, ... ],
  answer: "A",                  // optional; used only by end-of-block review
  explanation: "...",           // optional
  media: { src: "...", alt: "...", caption: "..." }  // optional
}
```

### State

One object, persisted to `localStorage` under `step1:session`:

```js
{
  currentIndex, answers: {id: "A"}, marked: Set, notes: {id: text},
  strikeouts: {id: ["B","D"]},
  blockSecondsRemaining, daySecondsRemaining, theme, zoom, strikeoutVisible
}
```

Left-rail row state derives from this. The status dot is a solid `circle-fill`
rendered **only while an item is unanswered**, and removed once it is answered —
the dot marks what is left to do, not what is done. Its fill is `currentColor`,
resolving to black on normal rows and white on the selected row.

This was measured on the live driver rather than inferred from its stylesheet,
after two wrong readings: answering an item flips its class to `answered` and
empties `.navans` entirely. The `#625955` and `#A9BBC6` fill rules in
`itd-inline.css` look authoritative but target `.incomplete`, a class the driver
never applies to rail rows.

Rows also carry `marked` (red flag, rotated −21°) and `hasNote` (pencil). The
final `li.key` row is a static legend for those symbols, not an answer key.

## Features

- Item navigation: Previous / Next / click a rail row / `n / N` counter
- Answer selection with the driver's radio styling
- `Mark Question` checkbox inside the item, flag mirrored to the rail
- Per-option strikeout, toggleable via Settings → Show/Hide Strikeout
- Text highlight over the stem
- Per-item notes with save-and-close and delete
- Lab Values split pane: search, SI Reference Intervals toggle, tabs
  Serum / Cerebrospinal / Blood / Urine and BMI
- Draggable calculator: `M+ MR MC C / ± √ 1/x / / 789x / 456- / 123+ / 0 . =`
- Settings menu: Resize Text 100/125/150/200%, Color Theme Default/Dark,
  Show/Hide Strikeout, Help
- Live block and day timers with warning state
- Lock, End Block (separate complete and incomplete confirms)
- Unauthorized Break screen — full red, `* * * Unauthorized Break * * *`,
  `WARNING`, `The clock for this block continues to run.`, `Return to Exam`.
  Triggered on window blur, but **off by default** behind a `strictProctoring`
  setting, because an always-on blur trap makes the app hostile to develop
  against and to study with on a second monitor.

## Verification

Fidelity is measured, not asserted. Three gates:

1. **Geometry** — assert our rendered shell against `itd-measure.json` field by
   field: every selector's width, height, x, y, background, font, border.
   Reading the expected values from the captured file rather than from
   hand-typed literals means the test cannot drift from the reference.
2. **Pixel diff** — Playwright renders `index.html` at 1280×1024 and diffs
   against `reference/step1-new-03.png`, reporting a percentage. This gate must
   be shown failing on a deliberately wrong value before it is trusted.
3. **Behaviour** — unit tests over `state.js`: answering sets rail state,
   marking toggles, strikeout persists per item, timers decrement and warn,
   end-block picks the right confirm.

Gate 1 covers only the chrome selectors — the left rail, header, footer and
their children. Selectors whose size is a function of viewport or of our own
content (`#mainContainer`, `#ElementDisplayFrameID`, the item iframe) are
excluded, since matching those would assert nothing. Numeric comparisons carry
a ±1px tolerance to absorb sub-pixel rounding; colours, fonts and borders are
compared exactly.

Gate 2 diffs the same chrome regions rather than the whole viewport, because
the item content is ours and will never match NBME's question text.

## Scope boundaries

- Chrome only. Question content is placeholder; NBME's items are not shipped.
- NBME's stylesheets are reference material, not shipped assets. All CSS is
  written fresh from the measurements above.
- Icons are Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0), both
  freely licensed; path data is used directly and attributed in `NOTICE`.
- Single block. Multi-block sequencing, tutorial, and break screens are out.

## Non-goals

- No scoring or analytics
- No backend, accounts, or sync
- No mobile layout — the driver is fixed-resolution and so is this
