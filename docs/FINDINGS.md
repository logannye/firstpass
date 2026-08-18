# Findings — what was measured, what was decided, what is still wrong

This is the distilled record of the build. It exists so a later session does
not re-derive decisions by re-measuring the driver. The full working ledger
(51 rulings, 44 numbered findings) lived in a scratch workspace that is not
part of this repository; what mattered is below.

Two categories matter most: **known remaining gaps** (things that are still
wrong) and **traps** (things that look wrong and are deliberate — do not
"fix" them).

---

## Known remaining gaps

| Gap | Detail |
|---|---|
| Rail residual ~3.15% | After fixing the heading offset, the left rail still differs from the reference by ~3.15% (threshold 5%). It localises to numeral antialiasing and a 1–2px `.navans` dot difference. `.navans` was never captured in `itd-measure.json`, and the dot's SVG is byte-identical to the driver's, so there is no citable fix. Settling it needs a fresh measurement of `.navans` on the live exam. |
| Timer warning threshold | `WARNING_THRESHOLD = 300` in `js/footer.js` is **an assumption, not a measurement**. Classic FRED v2 used `< 60`. The 2026 driver's value could not be determined without running a block down to the wire. Single definition, documented in place. |
| Pixel gate browser divergence | The gate screenshots in the `playwright` npm package's chromium; every reference PNG was captured in a different browser. They disagree — one defect measured 1159px in one and 1174px in the other. The noise floor was measured (0.30% rail / 0.88% header / 0.60% footer) and thresholds sit above it, but the two environments are not identical. |
| Lab data provenance | `data/labvalues.js`'s 94 rows are machine-extracted from the driver's own table. Do not hand-edit them. A hand-transcribed earlier version had a wrong value (Urea nitrogen SI as `1.2–3.0 mmol/L`; the driver says `2.5–6.4`). |
| Modal copy | Lock, Time Expired and the End Block confirms have **no captured reference screen**. They reuse the measured `.dialog` chrome rather than the driver's separate alert visual system. Help's body is a condensed summary, not verbatim. |
| Highlights are not persisted | Deliberate. They are DOM-only and discarded on navigation, because `refresh()` rebuilds the item. Serialising DOM ranges was out of scope. |

---

## Traps — deliberate, do not "fix"

**The option-highlight suppression rule is inert on purpose.** `css/item.css`
carries the driver's `/*prevents mcoption text hiliting*/` rule verbatim. It
does not work — the selector `(0,2,0)` loses to `html.default .itdhilite`
`(0,2,1)`. It does not work *in the driver either*: probing the live exam, an
`.itdhilite` span inside an option computes to `rgb(255,255,255,0)` yellow,
identical to the stem. Adding `!important` would make us *less* faithful.

**`box-sizing`.** This project sets `* { box-sizing: border-box }` globally;
the driver has **no such reset**. Every measured driver value is therefore an
*outer* size in our world. Getting this wrong caused half-scale tool icons, a
6px-short notes dialog, and a stretched calculator. When a measurement does
not land, check this first.

**The 2px overflow is load-bearing.** `#ElementDisplayFrameID`'s 1px top and
bottom borders are what push the footer to `y=966`. The real driver's column
sums to 61 + 905 + 60 = 1026 in a 1024 viewport — it overflows and clips its
own footer, and `body { overflow: hidden }` hides that. Reproducing the
overflow without the clip spawns a scrollbar that steals 15px from every
chrome element.

**`refresh()` vs `syncRail()`.** Answering, marking and striking out must
update in place. A full `refresh()` rebuilds the item DOM and destroys stem
highlights. There is a unit test gating this; if you find yourself wanting to
collapse the two functions, that test is why you should not.

**The rail dot means UNANSWERED.** It is removed when an item is answered —
the dot marks what is left to do, not what is done. Measured on the live
driver after two wrong readings from the stylesheet.

**Dark-theme highlights stay yellow.** `#FFFF00` in both themes, with
`color: black !important` in dark. Not the cyan accent.

**Search highlights, it does not filter.** Typing into the lab search marks
matches with a 4px yellow underline and leaves every row in place — verified
on the driver at 72 rows before and after. SI units are a hidden **third
column** shown alongside conventional units, never a value swap.

---

## Method notes that paid off

**Measure computed values, not source text.** "The driver's stylesheet
contains a rule" is not "the driver behaves that way" — the cascade decides.
The one time this build reasoned from source instead of probing, it produced a
wrong instruction within a round.

**Colours must cite a `reference/` file:line for the *matching selector*.** An
audit that only checked whether a literal appears *somewhere* in the driver's
stylesheets passed three wrong-place colours: `#004976` is real, just not for
menu hover. Membership is not placement.

**Every guard ships with a demonstrated failure.** The recurring defect in
this build — eight instances — was correct code paired with a test that a
weaker predicate would also satisfy. Examples: a manifest gate that skipped an
unlisted selector; a stale-session check whose only test differed in *length*
so the order comparison was never exercised; rail assertions matching span
wrappers that are emitted unconditionally, which stayed green when the icons
were stripped entirely. If you add a guard, break the thing it guards and
watch it go red first.

**Distinguish measured numbers from specified ones in any brief.** A
conflict between a measured value and an invented one was once resolved
toward the invention, reasonably, because nothing marked which was which.

---

## Where the ground truth lives

`reference/` is captured NBME material, retained as measurement source and
never served. Nothing in `index.html` links to it.

| File | Contents |
|---|---|
| `itd-inline.css` | the driver's shell stylesheet, 3,114 lines |
| `itd-item-frame.txt` | the item iframe's stylesheet + DOM |
| `itd-panels.txt` | calculator and lab-values iframes + computed dialog chrome |
| `itd-dom.html` | the driver's DOM, scripts and styles stripped |
| `itd-measure.json` | rects + computed styles for 38 shell selectors — the geometry gate reads its expectations from here |
| `icons.json` | 19 Bootstrap Icon definitions lifted from the live DOM |
| `step1-new-*.png` | driver screenshots at 1280×1024 |

The geometry gate reads expected values *from* `itd-measure.json` rather than
from hand-typed constants, and a guard test asserts every selector in that
file is either gated or explicitly excluded with a reason.
