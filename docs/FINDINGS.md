# Findings — what was measured, what was decided, what is still wrong

This is the distilled record of the build. It exists so a later session does
not re-derive decisions by re-measuring the driver. The full working ledger
(51 rulings, 44 numbered findings) lived in a scratch workspace that is not
part of this repository; what mattered is below.

Two categories matter most: **known remaining gaps** (things that are still
wrong) and **traps** (things that look wrong and are deliberate — do not
"fix" them).

---

## Known remaining gaps and operational caveats

> **2026-09-02 fidelity pass:** the older Lab width, plain exhibit viewer,
> single-block flow, and non-persistent-highlight entries below are superseded.
> Labs now use the captured 69.8/30.2 viewport split (3.06% crop residual since
> the 2026-11-10 rebuild),
> media has the draggable Invert/Contrast/Zoom gallery, highlights persist by
> text offset, and Exam Mode runs the 14-block day. Uncaptured modal wording
> and the timer-warning threshold remain genuine uncertainties.
>
> **2026-11-11 correction:** the claim made here on 2026-09-02, that the
> 120-item bank "recycles older material after six unique blocks", was never
> measured and was false. Each block was planned alone, a 20-item block takes
> the same seats from every system each time, and the unused pool ran out of
> one system at block 5 of 14 (block 12 on a 280-item bank); the route then
> answered 409. No test drove a whole day. The day is now planned as a day
> (`planExamBlock` in `js/blockplan.js`, gated by
> `test/unit/examday.test.mjs`): the 120-item bank completes all fourteen
> blocks, each item served two or three times, the first repeat falling
> between blocks 3 and 7; a bank with 280 live items apportioned over the
> system table is served with no repeat.

> **2026-11-10 fidelity pass:** the item body and the header/footer positions
> were measured against the driver for the first time and were wrong in a
> dozen places with every suite green; see "The item body was never gated"
> under Traps. The rows marked 2026-11-10 below are what that pass left open.

> **2026-11-12 tutorial pass:** the USMLE runs its Step 1 tutorial and
> practice blocks in public, in its own test software (driver 25.1.0.0;
> address under "Where the ground truth lives"). The tutorial states four
> things about the exam screen that this build did differently or had recorded
> as unknown. Each was checked against the running driver and brought over:
> the lab search (every tab holding a match is underlined), strikeout (the
> chosen answer is never struck out), the inactivity timeout (a warning after
> 4½ idle minutes, the unauthorized break at 5) and the five-minute time
> warnings (a dialog for the block and one for the day; the red clock belongs
> to the last minute). The rows marked 2026-11-12 below are what that pass
> left open, and the entries dated 2026-11-12 under Traps say what must not be
> "fixed" back.
>
> **How each was established is not the same.** The search and the strikeout
> were watched happening in the driver. The inactivity timeout and the time
> warnings were not: every public session is untimed (both clocks read
> "untimed"), and the driver exempts an untimed session from the inactivity
> timeout. They were read in the driver's code and produced by calling the
> driver's own functions (its clock function handed 5:01, 5:00, 0:59 and so on
> as the time remaining; its inactivity function called directly). What the
> screens look like, what closes them and what they do to each other is
> therefore measured. That the driver reaches them by itself at those times is
> read, not seen. The 2026-09-02 note above calls the timer-warning threshold a
> genuine uncertainty; it is closed in that sense and no further.

| Gap | Detail |
|---|---|
| Media viewer (2026-11-10) | Still a stand-in. In `reference/step1-new-03.png` the photograph is drawn at its natural size from x=617, y=148 and runs off the right edge behind a horizontal scrollbar; the Invert / Contrast / Zoom controls sit at y=471 / 527 / 583 with different icons; there is no close button. This build scales the image to fit, draws its controls ~36px higher with other icons, and adds a close button. The gallery's stylesheet (`TW_MG_styles.css`) was never captured, so there is nothing to rebuild from — only the screenshots. |
| Lab Values panel (closed 2026-11-10) | Rebuilt from the driver. The panel was restated by hand from `reference/itd-panels.txt` and had drifted in seven ways at once behind an 8.29% pixel residual: the shell typeface instead of the frame's, a 15px line box (15.68px), sub-row indents overridden by a more specific padding rule, every ` // ` turned into a line break when the driver prints it, continuation rows merged into the row above, no wrapper border, and no scrollbar gutter. It now carries the frame's own rules and structure; `npm run test:labs` compares every box on all four tabs with the rebuilt frame to 0.5px and the residual is 3.06% (threshold 5%). **Still open:** Resize Text rungs for this panel (the frame has `zoom200`/`zoom300` rules that are not carried over); the close-search "X" was never captured in use; raised/lowered characters match the driver's box but are drawn from Unicode-keyed data. What the search underlines was measured in use on 2026-11-12 and was wrong here: next row. |
| Lab search (closed 2026-11-12) | **Tutorial:** matches are highlighted in the open category, and the tabs of other categories that hold a match are highlighted too. **Before:** the field's text was one string, looked for in a row's three cells run together; the name cell of each matching row in the open tab got the 4px underline and no tab was ever marked ("sodium potassium" and "WBC" marked nothing with Serum open). **Driver (watched):** the text goes to a text-marking library on its defaults. It is split on spaces and each distinct word is looked for on its own, longest first, ignoring case, inside words, and inside one text node only (never across a raised or lowered character, never from one cell into the next), in all three columns of all four tables: the SI column while it is hidden, the tabs that are not open. Each match is wrapped in a `<mark>` (yellow, black text). Every tab whose table holds one gets the frame's `searched` underline, the open tab included; no cell gets it. No row is removed and the table is not scrolled to the match. **Now:** `js/labs.js` does that. `test/unit/labs.test.mjs` holds the rule and that every shipped cell is cut into the driver's text nodes; `npm run test:labs` compares the marked panel with the rebuilt frame; the sample tier checks the page a visitor gets. **Still open:** the driver's search reaches past the tables: one of its six marks for "Na" and three of its 153 for "a" were in the panel's own labels, which this build does not mark. The library's accent folding is left out (no lab cell holds an accented letter). |
| Strikeout control (2026-11-10) | The driver draws it with an image file (`strikeout-icon-defaultSVG.svg`) that is NBME's and is not shipped. The letters that stand in for it cover the same 20 x 12 pixels in the same place, but are not the same drawing. |
| Strikeout and the chosen answer (closed 2026-11-12) | **Tutorial:** strikeout is removed from an option when that option is selected as the answer. **Before:** choosing a struck-out option left it struck out and chosen, and the chosen answer's strikeout button struck it out. **Driver (watched, on a practice item):** choosing a struck-out option by its radio, its letter key or a click on its text removes the strikeout; the other struck-out options stay as they are; pressing the chosen answer's strikeout button, or right-clicking it, does nothing. **Now:** `setAnswer` and `toggleStrikeout` in `js/state.js`, painted in place by `js/app.js`; `test/unit/state.test.mjs`, the flow tier and the sample tier. A block stored before this rule with its answer struck out can still be cleared with the button. |
| Text-only item origin (2026-11-10) | Every capture is of one item, and it has a gallery. A text-only item's position (10px right and 5px lower) comes from `reference/itd-item-frame.txt:2868` applied to the rebuilt frame, not from a screenshot. The root classes a real text-only item carries are assumed, not captured. |
| Resize Text rungs (2026-11-10) | No capture exists at 125 / 150 / 200%. Widths follow the driver's ladder; positions at those rungs are unverified. |
| Rail residual ~0.43% | Correcting the driver DOM order (answer → number → mark → note) reduced the rail crop from 3.15% to 0.43%. The remainder is cross-browser antialiasing. |
| Time warnings (closed 2026-11-12) | **Before:** `WARNING_THRESHOLD = 300` in `js/footer.js`, recorded here as an assumption: under five minutes both clocks' digits turned red and the caution triangle showed. No dialog. **Tutorial:** a warning dialog when less than five minutes of block time remain, and the same warning five minutes before the day's time runs out; it pictures the dialog, and pictures the triangle with a different warning (reduced time). **Driver (read in its code and produced by calling its clock function; see the 2026-11-12 note above):** the two agree, and both differ from what this build did. A dialog when the block clock reads 5:00, once a block; another when the day clock reads 5:00; if both come due in the same second the Day one is left on screen and the block's is spent. One button and a close button; a key, Escape or the mouse do not close it. An open alert (the End Block question) is closed for it; Lab Values, the calculator and Help stay open. Under the unauthorized break a block warning waits for Return to Exam and a day warning is not given. An inactivity warning that comes due while the dialog is up closes it, and it does not come back (produced; see the next row). Digits turn red, and flash, only under one minute on that clock. The triangle is set only for a block with reduced time. **Now:** `js/timewarning.js` (the dialogs, run by `js/timer.js`), `js/footer.js` (`FINAL_MINUTE = 60`, no triangle). **Decided here, for the owner to overrule:** see "The five-minute warning is a dialog" under Traps. **Still open:** the reduced-time warning and its triangle are not built (this build has no reduced-time state); the dialog's sentence is this build's own wording; its white-on-black colours and the driver's zoom rules for it were read in the stylesheet, not measured. |
| Inactivity timeout (new 2026-11-12) | **Before:** nothing; the only way into the unauthorized break was the window losing focus. **Tutorial:** after five minutes with no action the Unauthorized Break screen appears by itself, with a warning 30 seconds before; moving the mouse returns to the exam. **Driver (read and produced by calling its inactivity function):** its one-second loop warns once more than 270 000 ms have passed since the last activity; the warning is a box with no heading and no button over a dimmed page; it reads 29 for two seconds and then counts down; 30 seconds after it the red screen goes up. Before it shows the warning the driver closes its other alerts: an open End Block question and an open five-minute warning come down, and neither returns when the warning is dismissed; Lab Values, the calculator, Notes and Help stay open behind it (all produced on the driver). The loop sets its clock first and checks for inactivity second (read), so in a second where both warnings come due the five-minute one is put up and closed in the same turn. While the warning is up, moving the mouse or pressing a key takes it down and starts the count again. With no warning up, moving the mouse is not activity. **Now:** `js/inactivity.js`, run by `js/timer.js`. **Decided here:** see "Five idle minutes lock an Exam Mode block" under Traps. **Still open:** the driver's own activity list has gaps that look like accidents of its frames (its toolbar buttons, its strikeout button and a right click do not reset its count) and they are not reproduced; the sentence is this build's own wording; the real exam asks for the candidate's number to come back from the break and this build's Return to Exam does not. |
| Pixel gate browser divergence | The gate screenshots in the `playwright` npm package's chromium; every reference PNG was captured in a different browser. They disagree — one defect measured 1159px in one and 1174px in the other. The noise floor was measured (0.30% rail / 0.88% header / 0.60% footer) and thresholds sit above it, but the two environments are not identical. |
| Lab data provenance | `data/labvalues.js` is generated by `tools/gen-labs.mjs` from the driver's own table, row for row (120 `<tr>`s: 72 / 7 / 31 / 10), and `test/unit/labs.test.mjs` fails if the two disagree. Do not hand-edit it. A hand-transcribed earlier version had a wrong value (Urea nitrogen SI as `1.2–3.0 mmol/L`; the driver says `2.5–6.4`); the first machine extraction was value-correct but merged continuation rows with ` // `, the same string the driver prints literally in nine cells. |
| Modal copy | Lock, Time Expired and the End Block confirms have **no captured reference copy**. They now use the driver's distinct timeout/alert geometries and Help is a full scrollable manual; only uncaptured wording remains reconstructed. **2026-11-12:** there is a source for these now. The public driver shows its own Lock warning (two buttons, Unauthorized Break and Return to Exam, before the red screen), its Unauthorized Break screen and both time warnings, and the same code holds Time Expired and the End Block confirms. None of that was brought over in the 2026-11-12 pass: Lock here is still a Lock/Unlock dialog, and the wording is still reconstructed, including the two warnings that pass added. |
| `/exam` gating on Vercel | **RESOLVED 2026-08-25.** The open question was whether Vercel's CDN serves static assets before `proxy.ts` runs, which would make the auth gate cosmetic. It does not: `/exam`, `/exam/index.html`, and authenticated exam assets under `/exam/css/*`, `/exam/js/*`, `/exam/img/*`, and the allowlisted `/exam/data/*` paths redirect to `/login` in production with no exam markup in any body. Gated by `test/web/production-gate.test.mjs`, which carries a CONTROL asserting `/` is publicly reachable — without it, Vercel's own deployment protection would 401 everything and the gate would pass vacuously. Re-run after any change to `next.config.ts` or the exam route's cache headers. |

| Server-side block delivery | **SHIPPED and verified in production 2026-08-25.** `POST /api/block` returns 40 items with **no `answer` field**; the key crosses only at `/end`. Verified against https://firstpass-ashen.vercel.app: resume returns the same block, grading is consistent, an ended block stops being active. `js/blockplan.js` runs UNMODIFIED on the server, so its 191 unit tests gate production code. Re-verify with the script pattern in this file's history if `next.config.ts`'s `outputFileTracingIncludes` changes — the route reads `js/blockplan.js` and `data/step1-spec.js` off disk at request time. |

| Supabase free-tier pause | **MITIGATED, not eliminated.** `.github/workflows/supabase-keepalive.yml` touches the database daily so the project never reaches the ~7-day idle timeout. Proven in both directions 2026-09-01: green with the real key, **FAILS** with a deliberately bad one, green again on restore. ⚠️ **GitHub disables scheduled workflows in a repository with no activity for 60 days** — a quiet repo silently stops its own keepalive, and the first symptom is the site being down. If firstpass goes untouched for two months, re-enable the schedule from the Actions tab. |
| Vercel preview env vars | **SET, not end-to-end verified.** `vercel env add … preview` failed on CLI v50.28.0 even with the CLI's own suggested syntax; upgrading to v59.11.0 fixed it. `NEXT_PUBLIC_*` values match `.env.local` byte-for-byte. `SUPABASE_SERVICE_ROLE_KEY` was stored as **Secret** type, so `vercel env pull` returns the literal string `[SENSITIVE]` for it — a naive comparison reads as a MISMATCH and is not one. A preview deployment could not be probed from outside because Vercel Deployment Protection SSO-gates every path (302 → `vercel.com/sso-api`), which is intended behaviour. |
| Google sign-in | **NOT DONE and not CLI-doable.** `gcloud` is not installed, and even with it, generic OAuth 2.0 client creation is not exposed — `gcloud alpha iap oauth-clients` is IAP-specific. It also ends in a client *secret* that has to be pasted into Supabase. This one requires Google Cloud Console by hand. |

---

## Traps — deliberate, do not "fix"

**The item body was never gated, and a rebuild of the driver is the gate.**
`test/pixel.test.mjs` blanks the item on purpose and `test/item-geometry.test.mjs`
checks widths, so nothing said where anything inside the item is drawn. Measured
2026-11-10 against `reference/step1-new-03.png`: Mark Question 8px right and 8px
high, the stem 18px high, option rows 36.7px apart instead of 39.4px in a box
443px wide instead of 421px, and Proceed to Next Item drawn in the driver's
*hover* gradient, 26px too wide. `reference/itd-item-frame.txt` holds the item
frame's whole stylesheet and DOM; put back together and laid out by the same
engine, it reproduces the capture to the pixel, so `test/item-driver.test.mjs`
compares the app against that rebuild element by element instead of against
numbers reasoned out of the cascade. Do not hand-derive item CSS from the
source text again — the cascade has later overrides for most of it
(`.optionOutline`'s margin-bottom is 60px, not the 15px its own rule states).

**The item frame's content is 2px in from where its rect says.** The rebuilt
frame puts Mark Question's checkbox at (127, 98) in window coordinates; both
captures have it at (129, 100), and the stem, options box and Proceed carry
the same (2, 2). `#itemBody`'s 22px margin is that, not a typo for 20.

**`.navContainer`'s 50% is half the window, not half the header.** The driver
centres it with `left:50%; margin-left:-45px` inside the 1281px `#mainUI`, so
it sits at x=596. Centring it in the header (which starts at x=106) is 5px
out. Same family: `#TopControlPanelFrameID`'s `right:3px` is measured from
x=1281, so it is 2px from the viewport edge, and End Block is
`position:fixed; bottom:1px; right:5px`, not the footer's last flex item.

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

**The item column width has TWO branches, and the narrow one is conditional.**
`.ITSStemText`/`.optionOutline` are capped at `56vw` for every item
(`itd-item-frame.txt:2557`). The narrower `.ITSStemLeft` column — `width:45%`,
`max-width:50vw` (`:2648`, `:2652`) — applies **only under `html.hasViewer`**,
i.e. items with a media viewer. For a year of this build the `.ITSStemLeft`
number was applied unconditionally, so every text-only item (which is every
item the app ships) rendered a media-item layout: 567px instead of 654.9px,
and a stem right edge 68px short of the options box where the driver has the
two flush. Both branches are now gated in `test/item-geometry.test.mjs`.

**`vw` inside the item is not `vw` in the window.** The driver renders the
item in an iframe measured at 1169.47px (`itd-measure.json`,
`iframe#ElementDisplayFrame`), so `56vw` there is 654.9px; written literally
in our inline render it would resolve against the 1280px window and give
716.8px. `--item-vw: 11.6947px` (`css/tokens.css`) is that conversion, in one
place, with the citation attached.

**Zoom moves TWO independent things.** How big the type gets (`--zoom`) and
how wide the column gets (`--item-cols`: 56 / 66 / 80 / 98 vw,
`itd-item-frame.txt:2557-2560`). The second is not derivable from the first —
the driver's ladder is 1x / 1.18x / 1.43x / 1.75x, not 1x / 1.25x / 1.5x / 2x.
While the column was one fixed percentage, raising the zoom made the line
*shorter* (measured: 567 → 562 → 557 → 547px) where the driver lengthens it.

**`zoom200`'s 98vw cap is inert, in the driver too.** 98vw = 1146.1px is wider
than the driver's own body content box (1169.47 − 40px margin = 1129.5px), so
a `width:auto` block never reaches it. The gate asserts *that*, rather than
asserting a width nothing renders.

**Mark Question's hover and focus rules are inert — in the driver too.**
`reference/itd-item-frame.txt:2109-2131` declares `.markBtnContainer` twice,
and the second declaration carries `!important` on both properties: `border:
1px solid transparent !important; outline: none !important`. An `!important`
author declaration beats a normal one at any specificity, so the
`:hover{outline:1px solid}` and `:focus{border:1px dotted}` rules that follow
it never take effect. The real exam draws no ring on Mark Question at all.
This build had dropped the `!important` pair *and* widened `:focus` to
`:focus-within` — a different selector, which also matches when the checkbox
*inside* the container is focused, i.e. on every ordinary click — so a dotted
box appeared on click and stayed until something else took focus. Both inert
rules are kept verbatim; deleting the `!important` line to "make them work"
would make the replica less faithful, not more.

**Only a 40-item block can satisfy every published range, and that is
arithmetic.** Human Development's published share is 1-3%; at 20 items that
spans 0.2 to 0.6 questions, so no whole number lands inside it. The launcher's
shorter blocks therefore cannot make the claim the 40-item set makes, and
`test/unit/blockplan.test.mjs` gates the achievable form instead: every cell
either lands inside its range, or is one no integer could satisfy at that
size. That wording is what keeps the gate un-fakeable — a selection that
missed a cell it COULD have hit still fails, and the set of genuinely
impossible cells is pinned in its own assertion so widening the excuse shows
up as a failure. Measured: 0 impossible cells at 40, 3 at 30, 3 at 20, 7 at
10, and in every case the apportionment misses nothing that was reachable.

**Ending a block must not overwrite a container something else is cached
from.** `endBlock()` replaced `#MainContainerID`'s innerHTML, which destroyed
`#itemBody` (cached by `js/app.js` at `start()`) and `#labsPane` (mounted there
by `js/labs.js`). End a block, return to the launcher, begin another: the new
block rendered into a DETACHED node. Nothing threw, nothing logged, the screen
stayed on "This block has ended" while state reported 20 live items. It now
COVERS the frame with an appended panel and `enterExam()` removes it.

**A test that stops at the screen it was checking will miss what comes next.**
The End Block test ended a block, returned to the launcher, asserted the right
screen was up — and passed throughout the bug above. Ending a block is only
really tested by *starting another one*. Three assertions were added for that,
and all three fail against the innerHTML version.

**A gate suite that only tests REFUSAL certifies a broken app as working.**
`test/web/gate.test.mjs` has 16 signed-out assertions across eight protected
paths. Measured 2026-08-25: with `resolveAsset()` short-circuited to
return `null` — the handler serving literally nothing — **all 16 still passed**,
because a 404 refuses a signed-out visitor just as well as a redirect does. The
suite would have declared a completely broken application secure and correct.
`test/web/exam-serves.test.mjs` is the other half: it signs in with a dedicated
test account via a one-time magic link (no password exists anywhere) and asserts
`/exam` returns 200 with `InfoPanelFrameID`, `railHeading` and `S1.app.start`,
that the assets carry the right MIME types and `Cache-Control: private`, and
that `reference/` still 404s. Both halves are needed; neither alone means much.

**An RLS gate on an EMPTY table proves nothing.** `test/web/schema.test.mjs`
first asserted "the browser key gets 4xx, or an empty array". Measured
2026-08-25: with `items` deliberately exposed to `anon`, that gate stayed
GREEN, because the table had not been seeded yet — an empty table and a
protected one both return `[]`, and RLS does not 403, it silently filters, so
a status check cannot separate them either. The gate is now DIFFERENTIAL: the
same query run with the browser key and the service key must DISAGREE, and it
fails loudly with "CONTROL FAILED: only N items exist" rather than passing when
there is nothing to protect. Re-run against a seeded bank, the perturbation
turns it red.

**Repair Supabase migration history BEFORE deleting a migration file.**
Deleting a scratch migration that has already been pushed leaves it recorded in
the remote history table with no local counterpart, and every subsequent
`db push` fails with "Make sure your local git repo is up-to-date". The fix is
`supabase migration repair --status reverted <version>...`, then delete. Doing
it in the wrong order cost two rounds and silently made a second perturbation
attempt *not apply at all* — which looked exactly like a passing gate.

**One magic-link token per USER, so one test USER per FILE.** Supabase keeps a
single outstanding email token per user: minting a second invalidates the
first, and whichever test redeems second gets `/login?error=link`. With two
test files signing in as the same account this presented as flaky auth —
37/0, 28/9, 34/3, 28/9 across consecutive runs, always "no session cookie
issued". Two plausible fixes were tried and BOTH failed to help, which is the
useful part: `--test-concurrency=1` did not stop it, and neither did hardening
the server lifecycle to wait for the port to close. Neither addressed the
actual contention. `test/web/session.mjs` now gives each file its own
self-provisioning account, and the tier is green across repeated runs with
files running in parallel again. When a fix does not work, the hypothesis was
wrong — do not keep the fix.

**An assertion MESSAGE can have side effects.** `assert.equal(res.status, 200,
`...${await res.text()}`)` consumes the response body on EVERY call, because a
template literal evaluates eagerly — including when the assertion passes. The
next `res.json()` then throws "Body is unusable: Body has already been read".
Read the body once into a variable and assert against that.

**A test fixture must not depend on endpoints its own task has not built yet.**
The block-API tests cleared state through `/api/block/:id/abandon`, which a
later task creates. The call 404'd silently, the stale block survived, and the
next POST resumed it instead of creating one — surfacing as "got 10 items"
when the test asked for 40. The fixture now clears state through the service
key directly.

**A dynamic `path.join` traces the WHOLE project into the deployment.**
Turbopack warned that `lib/exam-assets.ts`'s `join(ROOT, normalized)` "causes
tracing of the whole project" — which would upload `reference/`, the captured
NBME stylesheets and screenshots, to Vercel on every deploy. It would still be
unreachable, because the route's allowlist refuses it, but `NOTICE` says that
material is never served and shipping it is the wrong posture regardless. The
fix is `join(/* turbopackIgnore: true */ ROOT, normalized)` plus the explicit
`outputFileTracingIncludes` entry that already lists what the route needs. Read
build warnings; this one was three lines below a passing build.

**A test asserting 404 passes before the route exists.** "a response cannot be
written to a block the user does not own" expected 404 and went green while
`/api/block/:id/response` was still missing — a missing route 404s too. It now
also requires the route's own JSON refusal body, so an absent route fails it.

**Making start() async breaks FOUR browser tiers, not one.** Plan 2 predicted
that only launcher-flow (16) and pixel (4) would need the API seam stubbed.
Measured: all four browser tiers time out — geometry (22), item (20), panels
(8) and flow (16), 66 tests — because every one of them loads `index.html`,
which calls `S1.app.start()`, which now asks the server what block is in
progress. `test/api-stub.mjs` installs the stub for all five files.

**An addInitScript stub is OVERWRITTEN by the real module.** The stub set
`window.S1.api`, then `js/api.js` loaded and did `root.S1.api = api` — so the
page really tried to `fetch file:///api/block`. Install it with
`Object.defineProperty(window.S1, 'api', { get, set(){} })`: a plain read-only
property THROWS instead, because `js/api.js` is in strict mode.

**A stub that diverges from the server presents as an app bug.** The real
`/end` marks a block `ended`, so it is no longer the ACTIVE one. The stub left
it active, so a reload after End Block resumed a finished block and the test
failed — against the stub, not the app. When a stubbed test fails, check the
stub's fidelity before the code's.

**js/launcher.js needs blockplan for its CLOCK LABELS, not for planning.**
Plan 2 said to drop `js/blockplan.js` from `index.html` once planning moved
server-side. That broke the launcher: it calls `S1.blockplan.blockSeconds(n)`
to render "1 hour" next to "40 questions". The file ships to the browser
again — it contains the sampler, not the answer key, so it leaks nothing.

**An UNAUTHENTICATED test of an /api route tests the proxy, not the route.**
`test/web/unknown-block.test.mjs` first sent requests with no session. proxy.ts
307s those to `/login` before the route runs, so its assertions ("not 500 and
not 200") were satisfied by the redirect — the file passed in full with the
route's uuid guard DELETED. Any test of `/api/*` behaviour must carry a session,
and needs a CONTROL asserting it reached the route rather than the login gate.

**The uuid guards in `app/api/block/[id]/*` are REDUNDANT — deliberately kept.**
They were written under the claim "Postgres rejects a non-uuid comparison, so
an unguarded route 500s". Measured 2026-08-25 with the guard removed: every
malformed id still returns a clean `404 {"error":"no such block"}`, because
supabase-js's `.maybeSingle()` swallows the type error and yields null. The
guards stay so the refusal is explicit rather than dependent on that client
behaviour, but they are not load-bearing and their tests pass without them.
The rationale in the comments is now the measured one.

**Sweep for cueing, do not spot-check it.** Three of 120 items contained their
own keyed answer in the stem — q41 described the finding it then asked the
reader to name, q99 reported the very analyte it asked for. Every structural
gate passed them. A one-line sweep (does the stem contain its answer?) found
all three at once and is now a gate.

**Randomness has to be confined inside the strata, not applied to the bank.**
Drawing N items at random from a 120-item bank preserves the published mix only
on average: at N=40 the Diagnosis count has an SD of about 2.6 against a
permitted window of 8-10 items, so an unrepaired draw is outside its range more
often than not. `js/blockplan.js` fixes how many items each system contributes
and randomises only WHICH of that system's items are drawn, so no draw can
cross a stratum boundary. Every repair swap is intra-system for the same
reason.

**Repair aims at the RANGE, not at the apportionment, and the difference is
not cosmetic.** At N=10 the competency apportionment is MK 7 / Dx 2 / comm 1 /
PBLI 0, but the single Biostatistics seat forces a PBLI item into the block, so
MK and Dx have 8 seats between them for targets summing to 9 — one must miss.
Repairing toward the apportionment leaves Dx at 1 (10%, OUTSIDE its published
20-25%) with MK exactly on 7. Repairing toward the range puts Dx on 2 (20%,
inside) and MK on 6 (60%, also inside). Identical distance from the
apportionment; one block conforms and the other does not. The score function is
lexicographic — out-of-range first, off-target second — so repair can never
trade conformance away for a better-looking apportionment.

**A randomness gate needs a "did it actually vary" assertion.** Every
distribution check in `test/unit/blockplan.test.mjs` would pass a sampler that
ignored its rng entirely: the mix would be perfect and the block identical
every time. There is an explicit assertion that 200 seeds give >90% distinct
blocks, and another that 200 blocks of 40 collectively touch every item in the
bank — a sampler always taking the first k of each system would satisfy every
other check while making most of the bank unreachable.

**A duplicate-detector keyed on shared PHRASES finds only boilerplate.** The
first version flagged five pairs, all of them the exam's own scaffolding
("which of the following is the most likely diagnosis", "comes to the emergency
department because of") — text every item is supposed to share. The working
version measures overlap in RARE words, with rarity computed from the bank
itself (carried by at most three stems) rather than from a hand-written
stoplist. Worst real pair shares 5; the gate fires at 8, and a second test
prints the real maximum so the headroom is visible rather than asserted.

**An alphabetically ordered bank can still have a biased answer key.** The real
exam orders options alphabetically, which is what makes the correct answer's
position arbitrary. 102 of the first 120 items here already did — and E was
still keyed only 7 times (5.8%) against an expected 20%, because the correct
answers systematically started with early letters. That is a bank that teaches
"E is rarely right", which the real exam does not reward. Fixed by rephrasing
13 distractors (several pure rewordings that lose nothing) so the keyed answer
lands on E as often as ordering would produce naturally: now 14.2-25.8% across
the five letters. Both the ordering convention and the letter spread are gated.

**System is held exactly; competency is allowed to drift.** A block cannot
guarantee both dimensions out of a fixed bank — that is a matrix-rounding
problem, not a one-dimensional apportionment. `js/blockplan.js` apportions
systems, then fills those seats while steering competency toward its own
apportionment, and a second pass fills any seat the steer could not, so the
system quota always holds. Competency happens to land exactly at 30 and 40
and is off by one at 10 and 20, where its own target is unsatisfiable anyway.

**Display preferences are not block state, and THREE transitions can eat
them.** Beginning, abandoning and ending a block all route through
`create()`, which installs a blank state. The first version of this carried
theme/zoom/strikeout across only `beginBlock()`, so abandoning a block from
Settings silently reverted a dark theme — caught by
`test/launcher-flow.test.mjs`, not by review. `state.abandonBlock()` now
exists precisely so "leave this block" and "wipe everything" (`reset()`) are
different operations.

**The launcher reproduces a layout, not a brand.** Its ground, rule colour,
heading colour and 1024px column were sampled from
`reference/step1-orientation-01.png` with pngjs. The USMLE wordmark and logo,
the formal examination name as a page heading, and the FSMB/NBME copyright
line are deliberately absent, and `test/unit/launcher.test.mjs` gates their
absence — while allowing the exam to be NAMED in explanatory prose, which is
nominative use and is what the screen's own disclaimer depends on. The first
version of that test banned the substring "USMLE" outright and failed on the
disclaimer.

**The Settings menu has a fifth row the driver does not.**
`reference/step1-new-settings.png` shows exactly four: Resize Text, Color
Theme, Show/Hide Strikeout, Help. *Return to Start Screen* is ours, added so a
reader who picked the wrong block length has a way back that is not "finish or
abandon the whole block". End Block — the driver's own control — also returns
to the launcher, so this is the lighter of two paths rather than the only one.
It lives in a popup and changes no measured geometry.

**The start screen has a link off the exam, which the driver's does not.**
The driver's launcher (`reference/step1-orientation-01.png`) offers nothing
but beginning. Ours is reached from the dashboard, and a reader who decided
against a block had only the browser's Back button. `markup()` in
`js/launcher.js` now draws one link, *Back to your dashboard*, before the
sheet, in the 56px the sheet left above its title; the sheet gives up that
padding when the link is there, so the title is where it was (56px down at
1280, 1000 and 375px wide, measured before and after on 2026-11-17). The link
shares the title's left edge and colour. A refusal is written at the top of
the sheet, so it goes under the link. The sample draws its own start screen
and has no such link: its visitor has no account. Held by
`test/launcher-flow.test.mjs`, `test/unit/launcher.test.mjs`,
`test/sample-flow.test.mjs` and, in a signed-in browser,
`test/web/dashboard.test.mjs`.

**The screen after a Study Mode block is ours, and it leads off the exam
screen.** `endBlock()` in `js/modals.js` covers the frame with a panel: the
score, *Return to Start Screen* and the answer key. Its comment says why a
study tool shows what the exam does not at the end of a block. The panel also
holds a link, *Review this block*, drawn as the exam's button, and each
question number of the key links to that question on the site's review page
(`/dashboard/blocks/<id>`), which is a page of the site and not of the exam
screen. The address is the server's (`review` in the answer to
`POST /api/block/<id>/end`); the shell checks its shape and builds none, so
the sample and a block the server did not grade have no link. Exam Mode ends
a block before this panel is drawn and has neither. Held by
`test/launcher-flow.test.mjs`, `test/sample-flow.test.mjs` and
`test/unit/modals.test.mjs`.

**What takes the keyboard decides what is on the screen.** *Return to Start
Screen* is given the keyboard when the panel appears, and a browser scrolls
to whatever takes the keyboard. While the button sat under the key, a block
of 40 at 1366 by 768 arrived showing the foot of its key and the button: the
score, and the link to the review when it was added, were scrolled out of
sight above. A block of 10 fits the screen, and the one test of the panel
used 10. Both controls now sit under the score and above the key, and
`test/launcher-flow.test.mjs` ends a block of 40.

**Mark Question's words are inside a real `<label for="markBtn">`**, as in the
driver (`itd-item-frame.txt:2134`): clicking the flag or the text toggles the
checkbox. An earlier note here described a bare `<span>` and a deliberately
narrowed pointer cursor; that was superseded when the label was added.

**The calculator display's height is a CONTENT height.** Same box-sizing trap
as above, found in the wild: `reference/itd-panels.txt:3058` sets `height:
1.7rem` on `.calculator .top .output`, which under the driver's un-reset box
model is 27.2px of content and 33.2px outer. Under this project's global
`border-box` the same declaration made 27.2px the *outer* height, leaving a
21.2px well for a 24px font whose line box is 29px — `overflow: hidden` then
sheared 7.8px off the bottom of every digit. Three more properties from that
same rule had been dropped for a plain `display:block; text-align:right`:
`display:flex`, `flex-direction:row-reverse` (what right-aligns the value) and
`align-items:flex-end` (what seats the digits on the floor rather than hanging
them from the ceiling, so the ~1.8px of surplus leading is spent above the
glyphs instead of below them).

**Dark-theme highlights stay yellow.** `#FFFF00` in both themes, with
`color: black !important` in dark. Not the cyan accent.

**Search highlights, it does not filter.** Typing into the lab search marks
matches and leaves every row in place — verified on the driver at 72 rows
before and after. SI units are a hidden **third column** shown alongside
conventional units, never a value swap.

**The search underline belongs to the TABS, the yellow to the matched text
(2026-11-12).** The frame's `searched` rule (a 4px yellow underline) goes on
every tab whose table holds a match, the open one included, and never on a
cell; the matched letters themselves are wrapped in a `<mark>`. Until
2026-11-12 this build put `searched` on the name cell of a matching row and
on no tab, which read as plausible for months because the rule's name does
not say what it is for. Each word of the field is looked for on its own, in
every column of every tab, hidden ones included: "sodium potassium" marks
both, and a tab can be underlined for a match in an SI column nobody is
showing. That is the driver. So is a match that stops at a raised or lowered
character ("2+" finds nothing in Mg²⁺): the library looks inside one text
node at a time.

**A ` // ` in a lab value is text.** The driver prints "Bilirubin, Total //
Direct" and "0.1–1.0 mg/dL // 0.0–0.3 mg/dL" with the slashes on screen.
Entries that really do run to several lines (Cortisol, Creatine kinase) are
separate table rows with an empty name cell and their own top rule.

**Only the Serum table has `cellspacing="0" cellpadding="5"`.** The other
three tabs are bare `<table>`s, so they get the browser's 2px cell spacing and
default cell padding and are visibly laid out differently. That is the driver,
not a defect here; the attributes travel with the data.

**"Bold" in the lab frame is drawn regular.** Its stack starts with "Arial
Unicode MS", which has no bold face, so `font-weight: bold` on section rows and
the active tab changes nothing wherever that font is installed — which is why
the capture shows regular weight. Do not "fix" the bold away in CSS; on a
machine without the font, Arial's real bold is what the driver shows too.

**The "pressed" Lab Values button is `:hover`.** The darker fill with a black
outline in `step1-new-labs.png` is the pointer resting on the button it just
clicked (`.cpButton:hover`). The driver has no open-state style.

**Playwright hides scrollbars.** Headless Chromium is launched with
`--hide-scrollbars`, which removes styled `::-webkit-scrollbar` gutters as
well as native ones. A layout that depends on a scrollbar's width (the lab
table is 336px, not 351px, because of one) measures wrong on both sides of a
differential and passes. Launch with `ignoreDefaultArgs: ['--hide-scrollbars']`.

**A cell's rectangle does not move when its padding does.** The first lab
differential compared every cell's box, passed, and could not see the missing
indents. It measures where each cell's text starts as well.

**The chosen answer is never struck out (2026-11-12).** Choosing a struck-out
option clears its strikeout, and the strikeout button and a right click do
nothing on the option that is chosen. The second half is not in the tutorial;
it was watched on the driver. A strikeout button that "does not work" on the
selected option is the rule, not a dead control.

**The five-minute warning is a dialog; the red clock is the last minute
(2026-11-12).** Until 2026-11-12 both clocks turned red under five minutes and
the caution triangle came on. Neither was ever measured. The driver puts up a
dialog at 5:00 (block: once a block; day: Exam Mode's second clock), turns a
clock's digits red only under one minute, and keeps the triangle for a block
with reduced time, which this build does not have. So `#TimerDiv.warning` is
set by nothing and the triangle stays hidden: do not wire it to a low clock
again. Decided in `js/timewarning.js`, where the sources do not settle it:

- *Crossing, not reading.* The driver asks whether the clock reads exactly
  5:00. A throttled or sleeping tab can skip that second, so this build asks
  whether the clock crossed five minutes since the last tick. A block that
  starts with five minutes or less gets no warning.
- *One clock, one warning.* In Study Mode and the public sample the "day" is
  the block's own time counting down beside it. By the driver's rule both
  would come due together and the Day warning would be the one shown, so
  outside Exam Mode only the block warning is given. The sample's 7:30 clock
  means every visitor meets it two and a half minutes in.
- *Lock holds it like the break.* This build's Lock dialog stands where the
  driver's unauthorized break does: a block warning that comes due under
  either waits for Return to Exam, and a day warning is not given (the day
  case is read in the driver's code; the block case was produced and seen).
- *The two warnings meet in one order only.* A five-minute warning that comes
  due while the inactivity countdown is showing goes over it, on one dimming
  layer, and the countdown goes on. The other way round there is nothing to
  stack: an inactivity warning that comes due while a five-minute warning is
  up closes it, as it closes the End Block question, and neither comes back
  when the countdown is dismissed. Both were produced on the driver, whose
  inactivity function clears its other alerts before it shows its own (Help,
  Notes, Lab Values and the calculator stay open). Do not "fix" the inactivity
  warning to sit over them.
- *In the second where both come due, the five-minute warning loses.* The
  driver's loop sets its clock and then checks for inactivity (read in its
  code, not produced), so the dialog is put up and closed in the same turn,
  unseen, and the block has had its one warning. `js/timer.js` asks in the
  same order. Swapping its two lines would show both, the dialog on top: a
  kinder rule, and not the driver's.
- *Keys stop at the dialog.* A letter does not answer the question under it
  and Escape does not close a picture's viewer, wherever the focus is.

**Five idle minutes lock an Exam Mode block, and only an Exam Mode block
(2026-11-12).** `js/inactivity.js` warns after 4½ minutes without a press, a
key, the wheel or a touch and puts up the unauthorized break 30 seconds later.
Decided there, where the sources do not settle it:

- *Moving the mouse counts only against a warning that is up.* That is the
  driver: its warning tells the candidate to move the mouse, and movement
  before the warning resets nothing. Do not add `mousemove` to the activity
  list to be kind; a pointer drifting over the page would then hold a locked
  exam open for ever.
- *The key that wakes the screen does nothing else.* A letter pressed to
  dismiss the warning must not choose an answer.
- *Study Mode and the public sample are not watched.* The timeout goes with
  `strictProctoring`, like the guard below. Nobody reading a question for five
  minutes on a study block or on the sample is put on a red screen.
- *Losing the window is still a second way in, and it is this build's own.*
  No focus handler was found in the driver's code: its ways into the
  unauthorized break are the Lock confirmation and this countdown. The guard
  in `js/app.js` that fires when the window loses focus predates this pass
  and was left in place.
- *No time is charged for the break.* Both clocks run through the warning and
  the break, as the driver's break screen says its block clock does. Nothing
  else is deducted.
- *Nothing is put over a screen that already holds the exam.* No warning over
  Lock, the unauthorized break or Time Expired, nor while a block is being
  submitted.
- *It closes the End Block question and a five-minute warning that are up.*
  That is the driver (see "The two warnings meet in one order only" above),
  and it means a candidate who asked to end the block and then walked away
  comes back to the exam, or to the break screen, not to the question.

**No public session of the driver is timed (2026-11-12).** The tutorial, the
orientation and all six practice blocks run with both clocks reading
"untimed", and the driver exempts an untimed session from the inactivity
timeout. Sitting in front of it for an hour shows nothing. Its clock function
takes the time remaining as arguments and its warning functions can be called
by name, which is how every timed screen in the two entries above was
produced. Say so wherever one of those screens is cited: "produced by calling
the driver's own function", not "observed".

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

**A width is not a layout.** The first cut of the item-geometry gate asserted
both column widths and passed a `hasViewer` render in which the float shoved
Mark Question sideways, dropped the exhibit below the stem, and floated the
options box up beside the exhibit. Every number it checked was right and the
screen was wrong. The gate now also asserts relative position — exhibit beside
the stem, options below both — and that assertion was watched fail against the
exact markup that shipped the bug.

**A stem's line breaks can measure a width the stylesheet cannot settle.**
`width:45%` and `max-width:50vw` both match `.ITSStemLeft`, so the source
cannot say which binds. `step1-new-labs.png` shows the same item with the
exhibit stacked above the stem, so the item's exact text is legible there;
feeding that string to a wrapper at swept widths, only 506.1–528.2px
reproduces `step1-new-03.png`'s six line-start words. That excludes 50vw
(584.7px). An earlier pass of this same reconstruction guessed one filler word
wrong ("morning" for "stiffness") and landed on 50vw — read the text off a
capture, never infer it.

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

**The driver itself, in public (found 2026-11-12).** The USMLE publishes its
Step 1 tutorial, an orientation and six practice blocks in its own test
software at `https://www.starttest.com/custom/usmle/?stpf1`, linked from
usmle.org's Step 1 sample test questions page as the Interactive Testing
Experience. No sign-in. It is driver 25.1.0.0 running, not a description of
it: the tutorial states the interface's behaviour screen by screen, and the
software around it can be tried. Three things about using it:

- A measurement of the running driver outranks a sentence in the tutorial.
  On 2026-11-12 the two agreed on all four points checked, and the driver
  added what the sentences leave out (the second half of the strikeout rule,
  the red clock's one minute, what the warnings do to each other).
- Nothing saved from it goes into this repository: no text, no picture, no
  script. Paraphrase. The headings and button labels of the two warning
  dialogs are control labels and are used as they are; their sentences are
  this build's own.
- Its sessions are untimed (see "No public session of the driver is timed"
  under Traps).
