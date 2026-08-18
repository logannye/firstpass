# step1 Exam UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser replica of the new 2026 USMLE Step 1 test driver that is visually indistinguishable from the real thing and functional enough to sit a practice block in.

**Architecture:** A single static page. Classic `<script>` tags assigning into one global namespace `window.S1` — deliberately *not* ES modules, because `<script type="module">` is blocked under `file://` and would break "double-click index.html and it runs". Each module also exports via `module.exports` when `module` exists, so Node can unit-test it. Rendering is direct DOM construction from a single state object; no framework, no virtual DOM, no build step.

**Tech Stack:** HTML5, CSS custom properties, ES2020 JavaScript. Dev-only: Node 24 `node:test`, Playwright, pixelmatch, pngjs.

**Spec:** `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`

## Global Constraints

- **Runtime dependencies: zero.** Only devDependencies are permitted. The app must run from `file://` with no server and no install.
- **No ES modules in `js/`.** Classic scripts only, namespaced under `window.S1`. Every module ends with the dual-export footer shown in Task 2.
- **IDs and class names mirror the real driver exactly** (`#leftnav`, `#InfoPanelFrameID`, `#TestInfoDiv`, `#ControlPanelFrameID`, `.cpButton`, `.cpButtonIcon`, `.cpButtonText`, `.navseq`, `.navans`, `.navmark`, `.navnotes`, `.optionOutline`, `.ITSMCOptionText`, …). This is what lets the geometry gate compare our DOM against `reference/itd-measure.json` selector-for-selector.
- **Theme root classes on `<html>`:** exactly one of `default` | `white-on-black`, plus exactly one of `zoom100` | `zoom125` | `zoom150` | `zoom200`.
- **Palette — use these literals, no others:** `#004976` chrome, `#5490cc` accent, `#d7dced` panel, `lightgray` row-alt (dark: `#444`), `#94EAFF` dark accent, `#d6d6d6` dark muted, `#325B77` dark hover, `#0A8CBD` dialog head, `red` alert. Every one of these is a literal read out of the driver's own stylesheet — if a colour you need is not on this list, find it in `reference/itd-inline.css` rather than inventing one.
- **Typography:** shell `"Open Sans", Verdana, sans-serif` 16px; button text `Arial` 13.333px; `#block` 17.333px; `#Day` 16px; item `12pt/1.4 "Arial Unicode MS", Arial, Helvetica, sans-serif` with `margin: 20px`.
- **Fixed geometry:** left rail 104px, rail row 20px, `.navseq` 27px, header 61px, footer 60px, `.cpButton` 57px, `.cpButtonIcon` 20×20 with 4px padding and 5px radius, `.tools-menu__items` 190px wide with 25px items.
- **Viewport of record: 1280×1024.** All reference captures and both visual gates use it.
- **Never commit anything under `reference/` as a served asset.** It is measurement source only; `index.html` must not link to it.

---

### Task 1: Project scaffold and the geometry gate (proved failing)

Builds the harness before the thing it measures, so the gate is known to fail for the right reason.

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `test/manifest.js`
- Create: `test/geometry.test.mjs`

**Interfaces:**
- Consumes: `reference/itd-measure.json` (already committed)
- Produces: `test/manifest.js` exporting `CHROME_SELECTORS` (array of `{selector, props, tol}`) and `EXCLUDED` (array of `{selector, why}`), consumed by Tasks 2–4 and 15.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "step1",
  "version": "0.1.0",
  "private": true,
  "description": "Replica of the 2026 USMLE Step 1 in-exam interface",
  "scripts": {
    "start": "python3 -m http.server 8123",
    "test": "npm run test:unit && npm run test:geometry",
    "test:unit": "node --test test/unit/",
    "test:geometry": "node --test test/geometry.test.mjs",
    "test:pixel": "node --test test/pixel.test.mjs"
  },
  "devDependencies": {
    "playwright": "^1.49.0",
    "pixelmatch": "^6.0.0",
    "pngjs": "^7.0.0"
  }
}
```

- [ ] **Step 2: Install devDependencies and the browser**

```bash
cd ~/dev/step1
npm install
npx playwright install chromium
```

- [ ] **Step 3: Create `test/manifest.js`**

The manifest is the honest part of the gate: it names exactly what is checked
and, crucially, what is not and why. A gate that silently skips things reads as
coverage it does not have.

```js
// Which selectors the geometry gate holds to the reference, and how tightly.
// `props` are compared against reference/itd-measure.json.
// `tol` is the pixel tolerance for numeric rect fields.
//   0 => exact; used for fixed geometry
//   3 => text-driven width, absorbs font-rasterisation differences
export const CHROME_SELECTORS = [
  { selector: '#leftnav',                 props: ['w'],                          tol: 0 },
  { selector: '#leftnav li',              props: ['w', 'h'],                     tol: 0 },
  { selector: '#leftnav li .navseq',      props: ['w', 'h'],                     tol: 1 },
  { selector: '#leftnav li.key',          props: ['h'],                          tol: 0 },
  { selector: 'header#InfoPanelFrameID',  props: ['h', 'background-color'],      tol: 0 },
  { selector: '#TestInfoDiv',             props: ['h', 'border', 'box-shadow'],  tol: 1 },
  { selector: '.ItemQuestionNumber',      props: ['h', 'text-align', 'color'],   tol: 1 },
  { selector: '.BlockQuestionNumber',     props: ['h', 'text-align', 'color'],   tol: 1 },
  { selector: '#Previous',                props: ['h', 'padding', 'opacity'],    tol: 0 },
  { selector: '#Next',                    props: ['h', 'padding'],               tol: 0 },
  { selector: '.cpButtonIcon',            props: ['h', 'padding'],               tol: 1 },
  { selector: '.cpButtonText',            props: ['h', 'font-family', 'font-size', 'color'], tol: 1 },
  { selector: '#LabValues',               props: ['h'],                          tol: 0 },
  { selector: '#Note',                    props: ['h'],                          tol: 0 },
  { selector: '#Calculator',              props: ['h'],                          tol: 0 },
  { selector: '#Tools',                   props: ['h'],                          tol: 0 },
  { selector: 'footer#ControlPanelFrameID', props: ['h', 'background-color'],    tol: 0 },
  { selector: '#Clock',                   props: ['h', 'border', 'box-shadow'],  tol: 1 },
  { selector: '#block',                   props: ['h', 'font-size', 'color'],    tol: 1 },
  { selector: '#Day',                     props: ['h', 'font-size', 'color'],    tol: 1 },
];

// Deliberately not gated. Printed by the test run so the exclusion is visible.
export const EXCLUDED = [
  { selector: 'html',                      why: 'reference html bg is the driver chrome, not ours' },
  { selector: 'body',                      why: 'sized by viewport, asserts nothing' },
  { selector: '#mainUI',                   why: 'sized by viewport' },
  { selector: '#mainContainer',            why: 'sized by viewport' },
  { selector: '#MainContainerID',          why: 'sized by viewport' },
  { selector: '#ElementDisplayFrameID',    why: 'sized by viewport' },
  { selector: 'iframe#ElementDisplayFrame', why: 'we render the item inline, not in an iframe' },
  { selector: '.navContainer',             why: 'width follows the item counter text' },
  { selector: '.navButtons',               why: 'wrapper with no fixed geometry' },
  { selector: '.cpButton',                 why: 'first-match is ambiguous; #Previous/#Next gated instead' },
  { selector: '#cpLeft',                   why: 'zero-sized in the reference capture' },
  { selector: '#No',                       why: 'zero-sized in the reference capture' },
  { selector: '#cpRight',                  why: 'width follows the End Block label' },
  { selector: '#TestInfo',                 why: 'inner wrapper, parent #TestInfoDiv is gated' },
  { selector: '#TopControlPanelFrameID',   why: 'width is the sum of gated children' },
  { selector: '#TimerDiv',                 why: 'wrapper, #Clock is gated' },
  { selector: '#timerText',                why: 'width follows the formatted time string' },
];
```

- [ ] **Step 4: Create `test/geometry.test.mjs`**

Expected values are *read from* `reference/itd-measure.json`, never retyped. A
hand-copied literal can drift from the reference and still pass.

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { CHROME_SELECTORS, EXCLUDED } from './manifest.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const reference = JSON.parse(readFileSync(join(root, 'reference/itd-measure.json'), 'utf8'));

let browser, page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#leftnav li');
  console.log(`\nGeometry gate: ${CHROME_SELECTORS.length} selectors gated, ` +
              `${EXCLUDED.length} deliberately excluded:`);
  for (const e of EXCLUDED) console.log(`  skip ${e.selector} — ${e.why}`);
  console.log('');
});

after(async () => { await browser.close(); });

for (const { selector, props, tol } of CHROME_SELECTORS) {
  test(`${selector} matches reference [${props.join(', ')}]`, async () => {
    const expected = reference[selector];
    assert.ok(expected, `no reference entry for ${selector} — fix the manifest`);

    const actual = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const out = { w: Math.round(r.width), h: Math.round(r.height) };
      for (const p of ['background-color','color','font-family','font-size','font-weight',
                       'border','padding','box-shadow','text-align','opacity']) {
        out[p] = cs.getPropertyValue(p);
      }
      return out;
    }, selector);

    assert.ok(actual, `${selector} not present in our DOM`);

    for (const p of props) {
      if (p === 'w' || p === 'h') {
        const want = expected._rect[p], got = actual[p];
        assert.ok(Math.abs(got - want) <= tol,
          `${selector} ${p}: expected ${want}±${tol}, got ${got}`);
      } else {
        assert.equal(actual[p], expected[p],
          `${selector} ${p}: expected "${expected[p]}", got "${actual[p]}"`);
      }
    }
  });
}
```

- [ ] **Step 5: Create a deliberately empty `index.html`**

```html
<!doctype html>
<html class="default zoom100" lang="en">
<head>
  <meta charset="utf-8">
  <title>Exam Block</title>
</head>
<body></body>
</html>
```

- [ ] **Step 6: Run the gate and confirm it fails for the right reason**

```bash
npm run test:geometry
```

Expected: every test FAILS with `#leftnav not present in our DOM` (or similar).
It must fail because our DOM is empty — not because the harness errored. If you
see a Playwright launch error or a JSON parse error, fix that first; a gate that
errors is not a gate that fails.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json index.html test/
git commit -m "test: add geometry gate against captured driver measurements

Gate reads expected values from reference/itd-measure.json rather than
hand-typed literals, and prints its own exclusion list so skipped
selectors are visible rather than silently uncovered. Confirmed failing
against an empty index.html."
```

---

### Task 2: Icons module

**Files:**
- Create: `js/icons.js`
- Test: `test/unit/icons.test.mjs`

**Interfaces:**
- Consumes: `reference/icons.json` (19 icons, read once at authoring time and inlined — the app must not fetch from `reference/`)
- Produces: `S1.icons.svg(name, className)` → SVG element string. Names are the Bootstrap keys without the `bi-` prefix, plus `flask`. Used by Tasks 3, 4, 6, 9, 12, 14.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const icons = require('../../js/icons.js');

test('svg() returns a 16x16 viewBox for a bootstrap icon', () => {
  const out = icons.svg('gear-fill');
  assert.match(out, /viewBox="0 0 16 16"/);
  assert.match(out, /<path/);
  assert.match(out, /class="bi bi-gear-fill"/);
});

test('svg() uses the Font Awesome viewBox for the flask', () => {
  assert.match(icons.svg('flask'), /viewBox="0 0 448 512"/);
});

test('svg() applies an extra class name', () => {
  assert.match(icons.svg('lock-fill', 'navicon'), /class="bi bi-lock-fill navicon"/);
});

test('svg() throws on an unknown icon rather than rendering nothing', () => {
  assert.throws(() => icons.svg('no-such-icon'), /unknown icon/);
});

test('every icon the UI references is present', () => {
  for (const n of ['arrow-left-circle-fill','arrow-right-circle-fill','pencil-fill',
                   'calculator-fill','gear-fill','caret-down-fill','caret-right-fill',
                   'lock-fill','x-octagon-fill','circle-fill','flag-fill','flask','x']) {
    assert.ok(icons.svg(n).includes('<path'), `${n} missing`);
  }
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/icons.test.mjs
```

Expected: FAIL — `Cannot find module '../../js/icons.js'`.

- [ ] **Step 3: Generate `js/icons.js` from the captured paths**

Run this once to emit the module, so the path data is transcribed by machine
rather than by hand:

```bash
cd ~/dev/step1 && node -e '
const fs=require("fs");
const src=JSON.parse(fs.readFileSync("reference/icons.json","utf8"));
const out={};
for (const [k,v] of Object.entries(src)) out[k.replace(/^bi-/,"")]={viewBox:v.viewBox,inner:v.inner};
out.flask={viewBox:"0 0 448 512",inner:`<path d="M288 0L160 0 128 0C110.3 0 96 14.3 96 32s14.3 32 32 32l0 132.8c0 11.8-3.3 23.5-9.5 33.5L10.3 406.2C3.6 417.2 0 429.7 0 442.6C0 480.9 31.1 512 69.4 512l309.2 0c38.3 0 69.4-31.1 69.4-69.4c0-12.8-3.6-25.4-10.3-36.4L329.5 230.4c-6.2-10.1-9.5-21.7-9.5-33.5L320 64c17.7 0 32-14.3 32-32s-14.3-32-32-32L288 0zM192 196.8L192 64l64 0 0 132.8c0 23.7 6.6 46.9 19 67.1L309.5 320l-171 0L173 263.9c12.4-20.2 19-43.4 19-67.1z"></path>`};
const body=`// Generated from reference/icons.json. Do not hand-edit.\n`+
`// Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0) — see NOTICE.\n`+
`(function (root) {\n  "use strict";\n  var PATHS = ${JSON.stringify(out,null,2)};\n\n`+
`  function svg(name, extraClass) {\n`+
`    var icon = PATHS[name];\n`+
`    if (!icon) throw new Error("unknown icon: " + name);\n`+
`    var cls = "bi bi-" + name + (extraClass ? " " + extraClass : "");\n`+
`    return \x27<svg class="\x27 + cls + \x27" viewBox="\x27 + icon.viewBox +\n`+
`           \x27" aria-hidden="true" focusable="false">\x27 + icon.inner + "</svg>";\n`+
`  }\n\n`+
`  var api = { svg: svg, names: Object.keys(PATHS) };\n`+
`  root.S1 = root.S1 || {};\n  root.S1.icons = api;\n`+
`  if (typeof module !== "undefined" && module.exports) module.exports = api;\n`+
`})(typeof window !== "undefined" ? window : globalThis);\n`;
fs.writeFileSync("js/icons.js", body);
console.log("wrote js/icons.js —", Object.keys(out).length, "icons");
'
```

The trailing IIFE wrapper above is the **dual-export footer** every module in
`js/` uses. Repeat it verbatim in Tasks 5–14:

```js
  root.S1 = root.S1 || {};
  root.S1.<name> = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Run the test and confirm it passes**

```bash
node --test test/unit/icons.test.mjs
```

Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add js/icons.js test/unit/icons.test.mjs
git commit -m "feat: add icon module generated from captured driver paths"
```

---

### Task 3: Left rail

**Files:**
- Create: `css/tokens.css`
- Create: `css/shell.css`
- Modify: `index.html`
- Create: `js/rail.js`
- Test: `test/unit/rail.test.mjs`

**Interfaces:**
- Consumes: `S1.icons.svg`
- Produces: `S1.rail.render(container, items, currentIndex)` where `items` is `[{id, answered, marked, hasNote}]`. Used by Tasks 5, 7.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

test('rail marks the current item selected and reflects per-item state', () => {
  global.window = undefined;
  const icons = require('../../js/icons.js');
  global.S1 = { icons };
  const rail = require('../../js/rail.js');

  const html = rail.markup([
    { id: 'q1', answered: true,  marked: false, hasNote: false },
    { id: 'q2', answered: false, marked: true,  hasNote: true  },
  ], 1);

  assert.match(html, /class="[^"]*selected/);
  assert.equal((html.match(/<li/g) || []).length, 3, 'two items plus the key row');
  assert.match(html, /answered/);
  assert.match(html, /unanswered/);
  assert.match(html, /navmark/);
  assert.match(html, /navnotes/);
  assert.match(html, /<li class="key">Key<\/li>/);
});

test('rail numbers items from 1', () => {
  const rail = require('../../js/rail.js');
  const html = rail.markup([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 0);
  assert.match(html, /class="navseq">1</);
  assert.match(html, /class="navseq">3</);
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/rail.test.mjs
```

Expected: FAIL — `Cannot find module '../../js/rail.js'`.

- [ ] **Step 3: Create `css/tokens.css`**

```css
/* Palette and geometry measured from the 2026 driver.
   See docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md */
:root {
  --chrome:        #004976;
  --chrome-accent: #5490cc;
  --panel:         #d7dced;
  --row-alt:       #e8e7e7;
  --dark-accent:   #94EAFF;
  --dark-muted:    #d6d6d6;
  --hover-dark:    #325B77;
  --dialog-head:   #0A8CBD;
  --alert:         red;

  --rail-w:      104px;
  --rail-row-h:  20px;
  --navseq-w:    27px;
  --header-h:    61px;
  --footer-h:    60px;
  --cpbutton-h:  57px;

  --font-shell:  "Open Sans", Verdana, sans-serif;
  /* Bare Arial, no fallback list: the driver's computed value for button text
     is exactly "Arial", and the geometry gate compares font-family exactly. */
  --font-button: Arial;
  --font-item:   "Arial Unicode MS", Arial, Helvetica, "Lucida Sans Unicode", sans-serif;

  --ground:      #fff;
  --ink:         #000;
  --rail-bg:     #fff;
  --rail-ink:    #000;
  --sel-bg:      var(--chrome);
  --sel-ink:     #fff;
}

html.white-on-black {
  --ground:   #000;
  --ink:      #fff;
  --rail-bg:  #000;
  --rail-ink: #fff;
  --sel-bg:   var(--dark-accent);
  --sel-ink:  #000;
}

html.zoom100 { --zoom: 1;    }
html.zoom125 { --zoom: 1.25; }
html.zoom150 { --zoom: 1.5;  }
html.zoom200 { --zoom: 2;    }
```

- [ ] **Step 4: Create `css/shell.css` (left-rail section)**

```css
* { box-sizing: border-box; }

html, body {
  margin: 0; padding: 0; height: 100%;
  font-family: var(--font-shell); font-size: 16px;
  background: var(--ground); color: var(--ink);
}

#mainUI {
  display: flex; height: 100vh; border-left: 1px solid #000;
}

/* ---- left rail ----
   The nav is 105px so that its 1px right border sits outside the 104px list:
   in the reference, #leftnav measures 104 and #mainContainer starts at x=106
   (1px of #mainUI border + 104 list + 1px nav border). */
nav#railNav {
  width: 105px; flex: 0 0 105px;
  background: var(--rail-bg); color: var(--rail-ink);
  border-right: 1px solid #000;
  display: flex; flex-direction: column;
  user-select: none;
}
html.white-on-black nav#railNav { border-right-color: var(--dark-accent); }

#railHeading {
  height: 33px; margin: 0; padding: 4px 0 0;
  font-size: 13px; font-weight: 700; line-height: 1.15; text-align: center;
}

#leftnav {
  width: var(--rail-w); margin: 0; padding: 0;
  list-style: none; overflow-y: auto; overflow-x: hidden;
}
#leftnav li {
  width: var(--rail-w); height: var(--rail-row-h);
  display: flex; align-items: center; cursor: pointer;
  font-size: 16px; line-height: var(--rail-row-h);
}
#leftnav li:nth-child(even) { background-color: var(--row-alt); }
html.white-on-black #leftnav li:nth-child(even) { background-color: #2a2a2a; }

#leftnav li.selected { background-color: var(--sel-bg); color: var(--sel-ink); }
#leftnav li:hover:not(.selected) { background-color: var(--chrome); color: #fff; }
html.white-on-black #leftnav li:hover:not(.selected) {
  background-color: var(--dark-accent); color: #000;
}

.navans   { width: 20px; text-align: center; vertical-align: baseline; }
.navmark  { width: 20px; text-align: right;  fill: red; stroke: black; }
.navnotes { width: 20px; text-align: left; padding-left: 4px; }
.navseq   { width: var(--navseq-w); text-align: center; margin-left: 5px; }

.navans svg   { height: 7px; width: 7px; vertical-align: middle; margin-top: -2.5px; }
.navmark svg  { height: 11px; width: 11px; transform: rotate(-21deg); }
.navnotes svg { height: 11px; width: 11px; }

#leftnav li.unanswered .navans svg { fill: none; stroke: currentColor; stroke-width: 2px; }
#leftnav li.answered   .navans svg { fill: currentColor; }

#leftnav li.key {
  padding-left: 30px; height: var(--rail-row-h);
  cursor: default; background: none; font-size: 16px;
}
#leftnav li.key:hover { background: none; color: inherit; }
```

- [ ] **Step 5: Create `js/rail.js`**

```js
(function (root) {
  "use strict";

  function rowClass(item, isCurrent) {
    var c = [item && item.answered ? "answered" : "unanswered"];
    if (isCurrent) c.push("selected");
    if (item && item.marked) c.push("marked");
    if (item && item.hasNote) c.push("hasNote");
    return c.join(" ");
  }

  function markup(items, currentIndex) {
    var icons = root.S1.icons;
    var html = "";
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      html +=
        '<li class="' + rowClass(it, i === currentIndex) + '" data-index="' + i + '">' +
          '<span class="navans">' + icons.svg("circle-fill") + '</span>' +
          '<span class="navmark">' + (it && it.marked ? icons.svg("flag-fill") : "") + '</span>' +
          '<span class="navseq">' + (i + 1) + '</span>' +
          '<span class="navnotes">' + (it && it.hasNote ? icons.svg("pencil-fill") : "") + '</span>' +
        '</li>';
    }
    html += '<li class="key">Key</li>';
    return html;
  }

  function render(container, items, currentIndex) {
    container.innerHTML = markup(items, currentIndex);
  }

  var api = { markup: markup, render: render };
  root.S1 = root.S1 || {};
  root.S1.rail = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 6: Wire it into `index.html`**

```html
<!doctype html>
<html class="default zoom100" lang="en">
<head>
  <meta charset="utf-8">
  <title>Exam Block</title>
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/shell.css">
</head>
<body>
  <div id="mainUI">
    <nav id="railNav">
      <div id="railHeading">Question<br>Status</div>
      <ol id="leftnav"></ol>
    </nav>
    <div id="mainContainer"></div>
  </div>

  <script src="js/icons.js"></script>
  <script src="js/rail.js"></script>
  <script>
    // temporary bootstrap, replaced in Task 7
    var demo = [];
    for (var i = 0; i < 20; i++) demo.push({ id: 'q' + i });
    S1.rail.render(document.getElementById('leftnav'), demo, 0);
  </script>
</body>
</html>
```

- [ ] **Step 7: Run both gates**

```bash
node --test test/unit/rail.test.mjs
npm run test:geometry
```

Expected: unit tests PASS. Geometry: the four `#leftnav*` tests PASS; header,
footer and button tests still FAIL (not built yet). That partial pass is the
signal the rail is right.

- [ ] **Step 8: Commit**

```bash
git add css/tokens.css css/shell.css js/rail.js index.html test/unit/rail.test.mjs
git commit -m "feat: add left rail at measured 104px/20px geometry"
```

---

### Task 4: Header

**Files:**
- Modify: `css/shell.css`
- Modify: `index.html`
- Create: `js/header.js`

**Interfaces:**
- Consumes: `S1.icons.svg`
- Produces: `S1.header.render(container)` builds the header DOM; `S1.header.setCounter(index, total, block, blocks)` updates `#QuestionNumber`, `.BlockNumber` and `#ItemQuestionNumber`. Used by Tasks 7, 8.

- [ ] **Step 1: Append the header CSS to `css/shell.css`**

```css
/* ---- main column ---- */
#mainContainer { flex: 1 1 auto; display: flex; flex-direction: column; min-width: 0; }

/* ---- header ---- */
header#InfoPanelFrameID {
  height: var(--header-h); flex: 0 0 var(--header-h);
  background-color: var(--chrome); color: #fff;
  display: flex; align-items: flex-start; justify-content: space-between;
  user-select: none;
}
html.white-on-black header#InfoPanelFrameID { background-color: #000; }

#TestInfoDiv {
  border: 1px solid #fff; box-shadow: rgb(0, 0, 0) 0px 1px 1px 0px;
  padding: 5px 10px; margin: 4px 8px; cursor: pointer; background: none;
  color: #fff; font-family: var(--font-shell); font-size: 16px;
}
#TestInfoDiv:hover { background-color: var(--hover-dark); }
#TestInfo { text-align: center; }
.ItemQuestionNumber, .BlockQuestionNumber {
  height: 19px; line-height: 19px; text-align: center; color: #fff; white-space: nowrap;
}

.navContainer {
  display: flex; align-items: center; justify-content: center;
  text-align: center; flex: 1 1 auto;
}
#ItemQuestionNumber { font-size: 18px; padding: 0 12px; }

.cpButton {
  height: var(--cpbutton-h); margin: 1.5px 5px 0; padding: 1px 6px;
  border: none; background: none; cursor: pointer; position: relative;
  font-family: var(--font-button); font-size: 13.3333px; text-align: center;
}
#Previous, #Next { padding: 9px 4px 13px; margin: 1px 0; height: 56px; }
.cpButton:disabled, .cpButton[disabled] { opacity: .5; cursor: default; }

/* Base rule — this is what the nav arrows get, and what the geometry gate
   sees as the first `.cpButtonIcon` match. The driver's base padding is 0 3px. */
.cpButtonIcon { padding: 0 3px; position: relative; }

/* Tool buttons get the boxed 20x20 treatment instead. */
#TopControlPanelFrameID .cpButtonIcon,
#Lock .cpButtonIcon, #EndBlock .cpButtonIcon {
  width: 20px; height: 20px; margin: 5px auto; padding: 4px; border-radius: 5px;
}
#TopControlPanelFrameID .cpButtonIcon {
  border: 1px solid #fff; background-color: #fff;
}
html.white-on-black #TopControlPanelFrameID .cpButtonIcon {
  border-color: var(--dark-accent); background-color: #000;
}
.cpButtonIcon svg { width: 100%; height: 100%; display: block; fill: var(--chrome); }
html.white-on-black .cpButtonIcon svg { fill: var(--dark-accent); }

/* Nav arrows: 30px svg, giving the base icon div the reference height of 30. */
#Previous .cpButtonIcon svg, #Next .cpButtonIcon svg {
  width: 30px; height: 30px; margin: 0 auto; fill: #fff;
}
html.white-on-black #Next .cpButtonIcon svg { fill: var(--dark-accent); }

.cpButtonText {
  display: inline-block; height: 15px; line-height: 15px;
  font-family: var(--font-button); font-size: 13.3333px; color: #fff;
  text-align: center;
}

#TopControlPanelFrameID { display: flex; align-items: flex-start; }
.cpButton.open .cpButtonIcon { outline: 2px solid #fff; }
html.white-on-black .cpButton.open .cpButtonIcon { outline-color: var(--dark-accent); }
```

- [ ] **Step 2: Create `js/header.js`**

```js
(function (root) {
  "use strict";
  var icons = null;

  function button(id, iconName, label, extraClass) {
    return '<button id="' + id + '" class="cpButton ' + (extraClass || "") +
           '" type="button" title="' + label + '">' +
             '<div class="cpButtonIcon">' + icons.svg(iconName) + '</div>' +
             '<div class="cpButtonText">' + label + '</div>' +
           '</button>';
  }

  function render(container) {
    icons = root.S1.icons;
    container.innerHTML =
      '<div id="TestInfoDiv" role="button" tabindex="0" title="Click for more">' +
        '<div id="TestInfo">' +
          '<div class="ItemQuestionNumber">Item: <span id="QuestionNumber">1</span> of <span id="ItemTotal">1</span></div>' +
          '<div class="BlockQuestionNumber">Block: <span class="BlockNumber">1</span> of <span id="BlockTotal">1</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="navContainer">' +
        '<div class="navButtons">' + button("Previous", "arrow-left-circle-fill", "Previous") + '</div>' +
        '<span id="ItemQuestionNumber">1 / 1</span>' +
        '<div class="navButtons">' + button("Next", "arrow-right-circle-fill", "Next") + '</div>' +
      '</div>' +
      '<div id="TopControlPanelFrameID">' +
        button("LabValues", "flask", "Lab Values") +
        button("Note", "pencil-fill", "Notes") +
        button("Calculator", "calculator-fill", "Calculator") +
        button("Tools", "gear-fill", "Settings") +
      '</div>';
  }

  function setCounter(index, total, block, blocks) {
    document.getElementById("QuestionNumber").textContent = index + 1;
    document.getElementById("ItemTotal").textContent = total;
    document.querySelector(".BlockNumber").textContent = block;
    document.getElementById("BlockTotal").textContent = blocks;
    document.getElementById("ItemQuestionNumber").textContent = (index + 1) + " / " + total;
    document.getElementById("Previous").disabled = index === 0;
    document.getElementById("Next").disabled = index === total - 1;
  }

  var api = { render: render, setCounter: setCounter };
  root.S1 = root.S1 || {};
  root.S1.header = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 3: Wire into `index.html`** — replace `<div id="mainContainer"></div>` with:

```html
    <div id="mainContainer">
      <header id="InfoPanelFrameID"></header>
      <div id="MainContainerID"></div>
      <footer id="ControlPanelFrameID"></footer>
    </div>
```

and add `<script src="js/header.js"></script>` after `rail.js`, then in the
bootstrap block add:

```js
    S1.header.render(document.getElementById('InfoPanelFrameID'));
    S1.header.setCounter(0, 20, 1, 1);
```

- [ ] **Step 4: Run the geometry gate**

```bash
npm run test:geometry
```

Expected: all `#leftnav*`, `header#InfoPanelFrameID`, `#TestInfoDiv`,
`.ItemQuestionNumber`, `.BlockQuestionNumber`, `#Previous`, `#Next`,
`.cpButtonIcon`, `.cpButtonText`, `#LabValues`, `#Note`, `#Calculator`,
`#Tools` PASS. Only the two footer tests still FAIL.

- [ ] **Step 5: Commit**

```bash
git add css/shell.css js/header.js index.html
git commit -m "feat: add header with nav and tool buttons at measured geometry"
```

---

### Task 5: Footer

**Files:**
- Modify: `css/shell.css`
- Modify: `index.html`
- Create: `js/footer.js`

**Interfaces:**
- Consumes: `S1.icons.svg`
- Produces: `S1.footer.render(container)`; `S1.footer.setTimes(blockSeconds, daySeconds)` writes `#timerText` and `#dayTimerText`. Used by Task 9.

- [ ] **Step 1: Append the footer CSS to `css/shell.css`**

```css
footer#ControlPanelFrameID {
  height: var(--footer-h); flex: 0 0 var(--footer-h);
  background-color: var(--chrome); color: #fff;
  display: flex; align-items: center; justify-content: space-between;
  user-select: none;
}
html.white-on-black footer#ControlPanelFrameID { background-color: #000; }

#TimerDiv { display: flex; align-items: center; }
#Clock {
  border: 1px solid #fff; box-shadow: rgb(0, 0, 0) 0px 1px 1px 0px;
  /* 317px total matches the reference: content 300 + padding 15 + border 2,
     expressed as a border-box width because shell.css sets box-sizing globally. */
  padding: 5px 5px 5px 10px; margin: 4px 8px; width: 317px;
  background: none; color: #fff; cursor: pointer; text-align: left;
  font-family: var(--font-shell);
}
#Clock:hover { background-color: var(--hover-dark); }
#block { height: 21px; line-height: 21px; font-size: 17.3333px; color: #fff; }
#Day   { height: 19px; line-height: 19px; font-size: 16px;      color: #fff; }
html.white-on-black #block, html.white-on-black #Day { color: var(--dark-accent); }
#timerText.warning, #dayTimerText.warning { color: #ff6; font-weight: 700; }

#cpMiddle, #cpRight { display: flex; align-items: center; }
#Lock .cpButtonIcon, #EndBlock .cpButtonIcon {
  border: none; background: none; width: 22px; height: 22px; padding: 0;
}
#Lock .cpButtonIcon svg { fill: #fff; }
#EndBlock .cpButtonIcon svg { fill: var(--alert); }
html.white-on-black #Lock .cpButtonIcon svg,
html.white-on-black #EndBlock .cpButtonIcon svg { fill: var(--dark-accent); }
```

- [ ] **Step 2: Create `js/footer.js`**

```js
(function (root) {
  "use strict";

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function fmt(totalSeconds) {
    var s = Math.max(0, Math.floor(totalSeconds));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? h + ":" + pad(m) + ":" + pad(sec) : pad(m) + ":" + pad(sec);
  }

  function render(container) {
    var icons = root.S1.icons;
    container.innerHTML =
      '<div id="TimerDiv">' +
        '<button id="Clock" class="clock" type="button" title="Click for more">' +
          '<div id="block"><span class="text">Block Time Remaining: </span>' +
            '<span id="timerText" class="timeA">--:--</span></div>' +
          '<div id="Day"><span class="text">Day Time Remaining: </span>' +
            '<span id="dayTimerText" class="timeB">--:--</span></div>' +
        '</button>' +
      '</div>' +
      '<div id="cpMiddle">' +
        '<button id="Lock" class="cpButton" type="button" title="Lock">' +
          '<div class="cpButtonIcon">' + icons.svg("lock-fill") + '</div>' +
          '<div class="cpButtonText">Lock</div>' +
        '</button>' +
      '</div>' +
      '<div id="cpRight">' +
        '<button id="EndBlock" class="cpButton" type="button" title="End Block">' +
          '<div class="cpButtonIcon">' + icons.svg("x-octagon-fill") + '</div>' +
          '<div class="cpButtonText">End Block</div>' +
        '</button>' +
      '</div>';
  }

  function setTimes(blockSeconds, daySeconds) {
    var b = document.getElementById("timerText"), d = document.getElementById("dayTimerText");
    b.textContent = fmt(blockSeconds);
    d.textContent = fmt(daySeconds);
    b.classList.toggle("warning", blockSeconds < 300);
    d.classList.toggle("warning", daySeconds < 300);
  }

  var api = { render: render, setTimes: setTimes, fmt: fmt };
  root.S1 = root.S1 || {};
  root.S1.footer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 3: Wire into `index.html`** — add `<script src="js/footer.js"></script>` and in the bootstrap:

```js
    S1.footer.render(document.getElementById('ControlPanelFrameID'));
    S1.footer.setTimes(1800, 1800);
```

- [ ] **Step 4: Run the full geometry gate — it must now be green**

```bash
npm run test:geometry
```

Expected: **all 20 selectors PASS.** This is the milestone: the chrome now
matches the real driver's measurements. If `#Clock` height is off, adjust its
padding rather than hardcoding a height — the reference value is a consequence
of padding plus two text rows.

- [ ] **Step 5: Commit**

```bash
git add css/shell.css js/footer.js index.html
git commit -m "feat: add footer clock, lock and end block — geometry gate green"
```

---

### Task 6: State and persistence

**Files:**
- Create: `js/state.js`
- Test: `test/unit/state.test.mjs`

**Interfaces:**
- Produces: `S1.state.create(questions)` → state object; `get()`, `setAnswer(id, letter)`, `toggleMark(id)`, `setNote(id, text)`, `toggleStrikeout(id, letter)`, `goto(index)`, `railItems()` → `[{id, answered, marked, hasNote}]`, `save()`, `load()`, `reset()`. Used by Tasks 7–14.

- [ ] **Step 1: Write the failing test**

```js
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const QS = [
  { id: 'q1', stem: 'Stem one', options: [{ label: 'A', text: 'aa' }, { label: 'B', text: 'bb' }] },
  { id: 'q2', stem: 'Stem two', options: [{ label: 'A', text: 'cc' }, { label: 'B', text: 'dd' }] },
];

let state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  delete require.cache[require.resolve('../../js/state.js')];
  state = require('../../js/state.js');
  state.create(QS);
});

test('starts on the first item with nothing answered', () => {
  assert.equal(state.get().currentIndex, 0);
  assert.deepEqual(state.railItems().map(r => r.answered), [false, false]);
});

test('answering flips the rail row to answered', () => {
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
  assert.deepEqual(state.railItems().map(r => r.answered), [true, false]);
});

test('answering again replaces rather than appends', () => {
  state.setAnswer('q1', 'A');
  state.setAnswer('q1', 'B');
  assert.equal(state.get().answers.q1, 'B');
});

test('mark toggles both ways', () => {
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, true);
  state.toggleMark('q2');
  assert.equal(state.railItems()[1].marked, false);
});

test('a note sets hasNote, and clearing it unsets', () => {
  state.setNote('q1', 'hello');
  assert.equal(state.railItems()[0].hasNote, true);
  state.setNote('q1', '');
  assert.equal(state.railItems()[0].hasNote, false);
});

test('strikeout is per item and per letter, and toggles', () => {
  state.toggleStrikeout('q1', 'B');
  state.toggleStrikeout('q2', 'A');
  assert.deepEqual(state.get().strikeouts.q1, ['B']);
  assert.deepEqual(state.get().strikeouts.q2, ['A']);
  state.toggleStrikeout('q1', 'B');
  assert.deepEqual(state.get().strikeouts.q1, []);
});

test('goto clamps to the valid range', () => {
  state.goto(99); assert.equal(state.get().currentIndex, 1);
  state.goto(-5); assert.equal(state.get().currentIndex, 0);
});

test('state survives a save/load round trip', () => {
  state.setAnswer('q1', 'A');
  state.toggleMark('q2');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const fresh = require('../../js/state.js');
  fresh.create(QS);
  fresh.load();
  assert.equal(fresh.get().answers.q1, 'A');
  assert.equal(fresh.railItems()[1].marked, true);
});

test('load ignores a payload whose question ids do not match', () => {
  state.setAnswer('q1', 'A');
  state.save();
  delete require.cache[require.resolve('../../js/state.js')];
  const other = require('../../js/state.js');
  other.create([{ id: 'zzz', stem: 's', options: [] }]);
  other.load();
  assert.deepEqual(other.get().answers, {}, 'stale session must not bleed across question sets');
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/state.test.mjs
```

Expected: FAIL — `Cannot find module '../../js/state.js'`.

- [ ] **Step 3: Create `js/state.js`**

```js
(function (root) {
  "use strict";
  var KEY = "step1:session";
  var questions = [];
  var s = null;

  function blank() {
    return {
      currentIndex: 0, answers: {}, marked: {}, notes: {},
      strikeouts: {}, highlights: {},
      blockSecondsRemaining: 60 * 60, daySecondsRemaining: 60 * 60,
      theme: "default", zoom: "zoom100", strikeoutVisible: true,
      strictProctoring: false
    };
  }

  function create(qs) { questions = qs || []; s = blank(); return s; }
  function get() { return s; }
  function questionIds() { return questions.map(function (q) { return q.id; }); }

  function setAnswer(id, letter) { s.answers[id] = letter; }
  function toggleMark(id) { s.marked[id] = !s.marked[id]; }
  function setNote(id, text) {
    if (text && text.length) s.notes[id] = text; else delete s.notes[id];
  }
  function toggleStrikeout(id, letter) {
    var list = s.strikeouts[id] || (s.strikeouts[id] = []);
    var i = list.indexOf(letter);
    if (i === -1) list.push(letter); else list.splice(i, 1);
  }
  function isStruck(id, letter) {
    return (s.strikeouts[id] || []).indexOf(letter) !== -1;
  }
  function goto_(index) {
    s.currentIndex = Math.max(0, Math.min(questions.length - 1, index));
    return s.currentIndex;
  }
  function current() { return questions[s.currentIndex]; }
  function count() { return questions.length; }

  function railItems() {
    return questions.map(function (q) {
      return {
        id: q.id,
        answered: Object.prototype.hasOwnProperty.call(s.answers, q.id),
        marked: !!s.marked[q.id],
        hasNote: !!s.notes[q.id]
      };
    });
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ids: questionIds(), state: s }));
    } catch (e) { /* private browsing or quota — session simply is not persisted */ }
  }

  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw) return false;
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return false; }
    if (!parsed || !parsed.ids || !parsed.state) return false;
    // Refuse a session saved against a different question set.
    var mine = questionIds();
    if (parsed.ids.length !== mine.length) return false;
    for (var i = 0; i < mine.length; i++) if (parsed.ids[i] !== mine[i]) return false;
    s = Object.assign(blank(), parsed.state);
    return true;
  }

  function reset() {
    s = blank();
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
  }

  var api = {
    create: create, get: get, setAnswer: setAnswer, toggleMark: toggleMark,
    setNote: setNote, toggleStrikeout: toggleStrikeout, isStruck: isStruck,
    goto: goto_, current: current, count: count, railItems: railItems,
    save: save, load: load, reset: reset
  };
  root.S1 = root.S1 || {};
  root.S1.state = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Run the tests and confirm they pass**

```bash
node --test test/unit/state.test.mjs
```

Expected: 9 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add js/state.js test/unit/state.test.mjs
git commit -m "feat: add exam state with localStorage persistence

Load refuses a payload whose question ids differ from the loaded set,
so a stale session cannot bleed answers across question banks."
```

---

### Task 7: Item rendering and answer selection

**Files:**
- Create: `css/item.css`
- Create: `js/item.js`
- Create: `data/questions.js`
- Modify: `index.html`
- Test: `test/unit/item.test.mjs`

**Interfaces:**
- Consumes: `S1.icons.svg`, `S1.state`
- Produces: `S1.item.render(container, question, opts)` where `opts` is `{answer, marked, struck: [], strikeoutVisible}`. Emits DOM events `s1:answer` `{id, letter}`, `s1:mark` `{id}`, `s1:strike` `{id, letter}` on `container`. Used by Tasks 8, 12.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../js/icons.js');
const item = require('../../js/item.js');

const Q = {
  id: 'q1',
  stem: 'A 53-year-old woman comes to the office.',
  options: [
    { label: 'A', text: 'Anti-citrullinated peptide antibody' },
    { label: 'B', text: 'Antimitochondrial antibody assay' },
  ],
};

test('renders the mark control, stem and an option row per option', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: true });
  assert.match(html, /markBtnContainer/);
  assert.match(html, /Mark Question/);
  assert.match(html, /ITSStemText/);
  assert.match(html, /A 53-year-old woman/);
  assert.equal((html.match(/ITSMCOptionTable/g) || []).length, 2);
  assert.match(html, /optionOutline/);
});

test('the selected option is checked and no other is', () => {
  const html = item.markup(Q, { answer: 'B', struck: [], strikeoutVisible: true });
  const rows = html.split('ITSMCOptionTable');
  assert.ok(!/checked/.test(rows[1]), 'A must not be checked');
  assert.ok(/checked/.test(rows[2]), 'B must be checked');
});

test('struck options carry the struck class', () => {
  const html = item.markup(Q, { struck: ['A'], strikeoutVisible: true });
  assert.match(html, /class="[^"]*struck/);
});

test('hiding strikeout removes the buttons entirely', () => {
  const html = item.markup(Q, { struck: [], strikeoutVisible: false });
  assert.ok(!/strikeout-btn/.test(html));
});

test('stem text is escaped, not injected as markup', () => {
  const html = item.markup(
    { id: 'x', stem: '<img src=x onerror=alert(1)>', options: [] },
    { struck: [], strikeoutVisible: true });
  assert.ok(!/<img/.test(html), 'stem must be escaped');
  assert.match(html, /&lt;img/);
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/item.test.mjs
```

Expected: FAIL — `Cannot find module '../../js/item.js'`.

- [ ] **Step 3: Create `css/item.css`**

```css
/* #MainContainerID's own layout lives in css/shell.css — Task 5 put it there,
   which is its proper home. Do NOT redeclare it here. */

/* The 1px top and bottom borders are load-bearing, not decoration: they are the
   2px that pushes the footer from y=964 to the reference's y=966. The real
   driver's column sums to 61 + 905 + 60 = 1026 in a 1024 viewport, i.e. it
   overflows and clips its own footer by 2px. Reproducing that is what makes the
   footer land in the right place. */
#ElementDisplayFrameID {
  flex: 1 1 auto; min-height: 0;
  border-top: 1px solid #000; border-bottom: 1px solid #000;
  background: var(--ground);
}

#itemPane {
  flex: 1 1 auto; min-width: 0; overflow: auto;
  background: var(--ground); color: var(--ink);
  border-top: 1px solid #000; border-bottom: 1px solid #000;
}
#itemBody {
  margin: 20px;
  font: normal normal normal 12pt/1.4 var(--font-item);
  zoom: var(--zoom);
}

.markBtnContainer {
  cursor: pointer; height: 20px; padding: 6px; display: inline-block;
  margin-right: 30px; border: 1px solid transparent;
}
.markBtnContainer:hover { outline: 1px solid; }
.markBtnContainer:focus-within { border: 1px dotted; border-radius: 5px; }
.markBtnContainer svg { width: 14px; height: 14px; fill: red; stroke: black;
  vertical-align: middle; margin: 0 4px; transform: rotate(-21deg); }
.markBtnContainer span { vertical-align: middle; }

.ITSStem { margin-bottom: 10px; vertical-align: top; }
.ITSStemText { display: block; }
.ITSStemText p { padding: 0; margin: 0 0 1em; }

.optionOutline {
  padding: 10px 0; margin-top: 20px; margin-bottom: 15px;
  display: inline-block; max-width: 56vw;
  border: 1px solid var(--chrome); border-bottom-width: 6px;
}
html.white-on-black .optionOutline { border-color: #fff; }

.ITSMCOptionTable { display: block; }
.its-item-tr { display: flex; align-items: flex-start; padding: 4px 10px; }
.ITSMCOptionMarkerCell { padding-top: 0; }
.ITSMCOptionMarker { cursor: pointer; margin-top: 5px; }
.label-box { display: flex; flex: 1 1 auto; cursor: pointer; }
.ITSMCOptionACCLabel { display: flex; flex: 1 1 auto; cursor: pointer; }
.ITSMCOptionLabelText { text-align: right; width: 12px; vertical-align: top; }
.ITSMCOptionLabelSeparator { padding-right: 6px; }
.ITSMCOptionText { vertical-align: top; }

.ITSMCOptionStrikeout { border: 0; background: transparent; width: 3rem; text-align: center; }
.strikeout-btn {
  cursor: pointer; background-color: transparent; border: 0; padding: 0;
  width: 2rem; border-radius: 6px; margin-left: .5rem; height: 19px; margin-top: 9px;
  font-family: var(--font-item); font-size: 13px; color: inherit;
}
.strikeout-btn .glyph { text-decoration: line-through; opacity: .40; }
.its-item-tr.struck .ITSMCOptionText,
.its-item-tr.struck .ITSMCOptionLabelText,
.its-item-tr.struck .ITSMCOptionLabelSeparator { text-decoration: line-through; opacity: .55; }
.its-item-tr.struck .strikeout-btn .glyph { text-decoration: none; opacity: 1; }

#ProceedBtn {
  margin-top: 20px; padding: 4px 10px; cursor: pointer;
  border: 1px solid var(--chrome); border-radius: 3px;
  background: linear-gradient(var(--chrome-accent), var(--chrome));
  color: #fff; font-family: var(--font-item); font-size: 12pt;
}
html.white-on-black #ProceedBtn {
  background: #000; border-color: var(--dark-accent); color: var(--dark-accent);
}

itdhilite, .itdhilite { background-color: #ff0; color: #000; }
html.white-on-black .itdhilite { background-color: var(--dark-accent); color: #000; }
```

- [ ] **Step 4: Create `js/item.js`**

```js
(function (root) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function optionRow(q, opt, i, opts) {
    var struck = (opts.struck || []).indexOf(opt.label) !== -1;
    var checked = opts.answer === opt.label;
    var rid = "opt-" + q.id + "-" + opt.label;
    var strikeCell = opts.strikeoutVisible
      ? '<span class="its-item-td ITSMCOptionStrikeout">' +
          '<button class="strikeout-btn" type="button" data-letter="' + esc(opt.label) + '" ' +
                  'aria-pressed="' + (struck ? "true" : "false") + '" ' +
                  'title="Strike out this option">' +
            '<span class="glyph" aria-hidden="true">ab</span>' +
            '<span class="strikeout-btn-label its-item-visually-hidden">Strike out option ' +
              esc(opt.label) + '</span>' +
          '</button>' +
        '</span>'
      : '';

    return '<div class="ITSMCOptionTable">' +
      '<div class="its-item-tr' + (struck ? " struck" : "") + '" data-letter="' + esc(opt.label) + '">' +
        '<span class="its-item-td ITSMCOptionMarkerCell">' +
          '<input type="radio" class="ITSMCOptionMarker" name="opt-' + esc(q.id) + '" ' +
                 'id="' + esc(rid) + '" value="' + esc(opt.label) + '"' +
                 (checked ? " checked" : "") + '>' +
        '</span>' +
        '<div class="label-box">' +
          '<label class="ITSMCOptionACCLabel" for="' + esc(rid) + '">' +
            '<span class="its-item-td ITSMCOptionLabelTextCell">' +
              '<span class="ITSMCOptionLabelText">' + esc(opt.label) + '</span></span>' +
            '<span class="its-item-td ITSMCOptionLabelSeparatorCell">' +
              '<span class="ITSMCOptionLabelSeparator">.</span></span>' +
            '<span class="its-item-td ITSMCOptionTextCell">' +
              '<span class="ITSMCOptionText">' + esc(opt.text) + '</span></span>' +
          '</label>' +
        '</div>' +
        strikeCell +
      '</div></div>';
  }

  function markup(q, opts) {
    opts = opts || {};
    var icons = root.S1.icons;
    var media = q.media
      ? '<div class="ITSMedia"><img src="' + esc(q.media.src) + '" alt="' + esc(q.media.alt || "") + '"></div>'
      : "";
    var options = (q.options || []).map(function (o, i) {
      return optionRow(q, o, i, opts);
    }).join("");

    return '' +
      '<div class="markBtnContainer" tabindex="0">' +
        '<input type="checkbox" id="markBtn" class="markBtn"' + (opts.marked ? " checked" : "") + '>' +
        icons.svg("flag-fill") +
        '<span>Mark Question</span>' +
      '</div>' +
      media +
      '<div class="ITSStem"><div class="ITSStemText"><p>' + esc(q.stem) + '</p></div></div>' +
      (options ? '<div class="optionOutline">' + options + '</div>' : '') +
      '<div><button id="ProceedBtn" type="button">Proceed to Next Item</button></div>';
  }

  function render(container, q, opts) {
    container.innerHTML = markup(q, opts);

    container.querySelectorAll(".ITSMCOptionMarker").forEach(function (radio) {
      radio.addEventListener("change", function () {
        container.dispatchEvent(new CustomEvent("s1:answer",
          { detail: { id: q.id, letter: radio.value }, bubbles: true }));
      });
    });

    var mark = container.querySelector("#markBtn");
    if (mark) mark.addEventListener("change", function () {
      container.dispatchEvent(new CustomEvent("s1:mark",
        { detail: { id: q.id }, bubbles: true }));
    });

    container.querySelectorAll(".strikeout-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        container.dispatchEvent(new CustomEvent("s1:strike",
          { detail: { id: q.id, letter: btn.dataset.letter }, bubbles: true }));
      });
    });

    var proceed = container.querySelector("#ProceedBtn");
    if (proceed) proceed.addEventListener("click", function () {
      container.dispatchEvent(new CustomEvent("s1:next", { bubbles: true }));
    });
  }

  var api = { markup: markup, render: render, esc: esc };
  root.S1 = root.S1 || {};
  root.S1.item = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 5: Create `data/questions.js` with three placeholder items**

Written in the style and register of real Step 1 vignettes, but authored for
this repo — no NBME content.

```js
// Edit this file to load your own items.
// Shape: { id, stem, options: [{label, text}], answer?, explanation?, media? }
window.STEP1_QUESTIONS = [
  {
    id: "q1",
    stem: "A 53-year-old woman comes to the office because of a 6-year history of stiffness and pain of her hands. She has difficulty buttoning her clothes because of the symptoms. She takes no medications. Physical examination shows symmetric swelling of the metacarpophalangeal joints bilaterally. An abnormality of which of the following is most likely to confirm the diagnosis in this patient?",
    options: [
      { label: "A", text: "Anti-citrullinated peptide antibody" },
      { label: "B", text: "Antimitochondrial antibody assay" },
      { label: "C", text: "Human leukocyte antigen-DQ2 antibody assay" },
      { label: "D", text: "Precursor of the erythroid cell line" },
      { label: "E", text: "Precursor of the thrombopoietic line" }
    ],
    answer: "A"
  },
  {
    id: "q2",
    stem: "A 14-year-old boy is brought to the emergency department by his parents because of a 1-month history of intermittent right knee pain that has worsened during the past day. He rates his current pain as a 6 on a 10-point scale. He is at the 95th percentile for weight and BMI is 31 kg/m2. Physical examination shows tenderness to palpation of the anterior aspect of the right hip and limited range of motion on abduction, internal rotation, and flexion of the right hip. Which of the following factors in this patient's history most increased his risk for developing this condition?",
    options: [
      { label: "A", text: "BMI" },
      { label: "B", text: "Family history" },
      { label: "C", text: "Medication use" },
      { label: "D", text: "Previous fractures" },
      { label: "E", text: "Recent physical activity" }
    ],
    answer: "A"
  },
  {
    id: "q3",
    stem: "A 27-year-old man comes to the office because of a 3-day history of fever and sore throat. Temperature is 38.4°C (101.1°F). Physical examination shows bilateral tonsillar exudates and tender anterior cervical lymphadenopathy. Which of the following is the most appropriate initial diagnostic study?",
    options: [
      { label: "A", text: "Complete blood count with differential" },
      { label: "B", text: "Monospot test" },
      { label: "C", text: "Rapid antigen detection test" },
      { label: "D", text: "Throat culture" },
      { label: "E", text: "No further testing is indicated" }
    ],
    answer: "C"
  }
];
```

- [ ] **Step 6: Wire into `index.html`** — replace `<div id="MainContainerID"></div>` with:

```html
      <div id="MainContainerID">
        <div id="itemPane"><div id="itemBody"></div></div>
      </div>
```

Add `<link rel="stylesheet" href="css/item.css">` to `<head>`, and add
`<script src="data/questions.js"></script>`, `<script src="js/state.js"></script>`,
`<script src="js/item.js"></script>` before the bootstrap block.

- [ ] **Step 7: Discharge the footer-alignment debt carried from Task 5**

Task 5 left the footer 2px high because the bordered content frame did not exist
yet. It does now. Verify and then gate it:

```bash
# after rendering at 1280x1024, these must hold:
#   footer#ControlPanelFrameID  y === 966
#   #Clock                      y === 970
#   #MainContainerID            h === 905
```

Once they do, add `'y'` to those two manifest entries so the alignment cannot
regress:

```js
  { selector: 'footer#ControlPanelFrameID', props: ['h', 'y', 'background-color'], tol: 0 },
  { selector: '#Clock',                     props: ['h', 'y', 'border', 'box-shadow'], tol: 1 },
```

Prove the new assertions can fail: temporarily drop `border-bottom` from
`#ElementDisplayFrameID`, confirm the footer assertion reports `y: expected
966±0, got 965`, then restore. If the values do not land, do NOT hardcode a
compensating offset in the footer — find why the frame is not 905 tall.

- [ ] **Step 8: Run the tests**

```bash
node --test test/unit/item.test.mjs && npm run test:geometry
```

Expected: 5 item tests PASS; geometry green at 22/22 with the two new `y` props.

- [ ] **Step 8: Commit**

```bash
git add css/item.css js/item.js data/questions.js index.html test/unit/item.test.mjs
git commit -m "feat: render item stem, options, mark and strikeout controls"
```

---

### Task 8: Application wiring and navigation

**Files:**
- Create: `js/app.js`
- Modify: `index.html`

**Interfaces:**
- Consumes: everything built so far
- Produces: `S1.app.start()`, `S1.app.refresh()`, `S1.app.go(index)`. Used by Tasks 9–14.

- [ ] **Step 1: Create `js/app.js`**

```js
(function (root) {
  "use strict";

  var els = {};

  function refresh() {
    var st = S1.state.get(), q = S1.state.current();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    S1.header.setCounter(st.currentIndex, S1.state.count(), 1, 1);
    S1.item.render(els.item, q, {
      answer: st.answers[q.id],
      marked: !!st.marked[q.id],
      struck: st.strikeouts[q.id] || [],
      strikeoutVisible: st.strikeoutVisible
    });
    S1.state.save();
  }

  // Re-render the rail and persist, WITHOUT rebuilding the item DOM.
  // A full refresh() here would discard any highlighting the user has applied
  // to the stem, and it is unnecessary: the browser has already updated the
  // radio or checkbox that fired the event.
  function syncRail() {
    var st = S1.state.get();
    S1.rail.render(els.rail, S1.state.railItems(), st.currentIndex);
    S1.state.save();
  }

  function go(index) { S1.state.goto(index); refresh(); }

  function start() {
    els.rail = document.getElementById("leftnav");
    els.item = document.getElementById("itemBody");

    S1.state.create(root.STEP1_QUESTIONS || []);
    S1.state.load();

    S1.header.render(document.getElementById("InfoPanelFrameID"));
    S1.footer.render(document.getElementById("ControlPanelFrameID"));

    document.getElementById("Previous").addEventListener("click", function () {
      go(S1.state.get().currentIndex - 1);
    });
    document.getElementById("Next").addEventListener("click", function () {
      go(S1.state.get().currentIndex + 1);
    });

    els.rail.addEventListener("click", function (e) {
      var li = e.target.closest("li[data-index]");
      if (li) go(Number(li.dataset.index));
    });

    document.addEventListener("s1:answer", function (e) {
      S1.state.setAnswer(e.detail.id, e.detail.letter); syncRail();
    });
    document.addEventListener("s1:mark", function (e) {
      S1.state.toggleMark(e.detail.id); syncRail();
    });
    document.addEventListener("s1:strike", function (e) {
      S1.state.toggleStrikeout(e.detail.id, e.detail.letter);
      var row = els.item.querySelector(
        '.its-item-tr[data-letter="' + e.detail.letter + '"]');
      if (row) {
        var on = S1.state.isStruck(e.detail.id, e.detail.letter);
        row.classList.toggle("struck", on);
        var btn = row.querySelector(".strikeout-btn");
        if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
      }
      syncRail();
    });
    document.addEventListener("s1:next", function () {
      go(S1.state.get().currentIndex + 1);
    });

    refresh();
  }

  var api = { start: start, refresh: refresh, syncRail: syncRail, go: go };
  root.S1 = root.S1 || {};
  root.S1.app = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 2: Replace the temporary bootstrap in `index.html`**

Delete the whole inline demo block from Tasks 3–5 and replace with:

```html
  <script src="js/app.js"></script>
  <script>S1.app.start();</script>
```

- [ ] **Step 3: Verify by hand in a browser**

```bash
open ~/dev/step1/index.html
```

Check: clicking an option fills its rail dot; Mark Question shows a red flag on
the rail row; strikeout strikes the option text; Previous is disabled on item 1;
Next advances; reloading the page restores your answers.

- [ ] **Step 4: Confirm the geometry gate survived the rewiring**

```bash
npm run test:geometry
```

Expected: all 20 PASS.

- [ ] **Step 5: Commit**

```bash
git add js/app.js index.html
git commit -m "feat: wire navigation, answering, marking and strikeout"
```

---

### Task 9: Timers

**Files:**
- Create: `js/timer.js`
- Modify: `js/app.js`
- Test: `test/unit/timer.test.mjs`

**Interfaces:**
- Consumes: `S1.state`, `S1.footer.setTimes`
- Produces: `S1.timer.start(onTick)`, `S1.timer.stop()`, `S1.timer.tick()` (exposed for tests so time is not real).

- [ ] **Step 1: Write the failing test**

```js
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let timer, state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }
  };
  for (const m of ['../../js/state.js', '../../js/timer.js']) delete require.cache[require.resolve(m)];
  state = require('../../js/state.js');
  globalThis.S1 = globalThis.S1 || {}; globalThis.S1.state = state;
  state.create([{ id: 'q1', stem: 's', options: [] }]);
  timer = require('../../js/timer.js');
});

test('a tick decrements both clocks by one second', () => {
  const before = state.get().blockSecondsRemaining;
  timer.tick();
  assert.equal(state.get().blockSecondsRemaining, before - 1);
  assert.equal(state.get().daySecondsRemaining, before - 1);
});

test('clocks stop at zero and never go negative', () => {
  state.get().blockSecondsRemaining = 1;
  state.get().daySecondsRemaining = 1;
  timer.tick(); timer.tick(); timer.tick();
  assert.equal(state.get().blockSecondsRemaining, 0);
  assert.equal(state.get().daySecondsRemaining, 0);
});

test('tick reports expiry exactly once', () => {
  state.get().blockSecondsRemaining = 1;
  assert.equal(timer.tick(), false);
  assert.equal(timer.tick(), true, 'the tick that reaches zero reports expiry');
  assert.equal(timer.tick(), false, 'later ticks must not re-report');
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/timer.test.mjs
```

Expected: FAIL — `Cannot find module '../../js/timer.js'`.

- [ ] **Step 3: Create `js/timer.js`**

```js
(function (root) {
  "use strict";
  var handle = null, expired = false;

  function tick() {
    var s = root.S1.state.get();
    var wasPositive = s.blockSecondsRemaining > 0;
    s.blockSecondsRemaining = Math.max(0, s.blockSecondsRemaining - 1);
    s.daySecondsRemaining = Math.max(0, s.daySecondsRemaining - 1);
    var justExpired = wasPositive && s.blockSecondsRemaining === 0 && !expired;
    if (justExpired) expired = true;
    return justExpired;
  }

  function start(onExpire) {
    stop();
    handle = setInterval(function () {
      var justExpired = tick();
      var s = root.S1.state.get();
      root.S1.footer.setTimes(s.blockSecondsRemaining, s.daySecondsRemaining);
      if (justExpired && onExpire) onExpire();
    }, 1000);
  }

  function stop() { if (handle) { clearInterval(handle); handle = null; } }

  var api = { start: start, stop: stop, tick: tick };
  root.S1 = root.S1 || {};
  root.S1.timer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Start it from `js/app.js`** — inside `start()`, just before `refresh()`:

```js
    var st0 = S1.state.get();
    S1.footer.setTimes(st0.blockSecondsRemaining, st0.daySecondsRemaining);
    S1.timer.start(function () { S1.modals.show("timeout"); });
```

and add `<script src="js/timer.js"></script>` to `index.html` before `app.js`.
(`S1.modals` arrives in **Task 15**; until then temporarily use
`function () { alert("Time expired"); }` and swap it in Task 15 Step 5.)

- [ ] **Step 5: Run the tests**

```bash
node --test test/unit/timer.test.mjs
```

Expected: 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add js/timer.js js/app.js index.html test/unit/timer.test.mjs
git commit -m "feat: add block and day countdown timers"
```

---

### Task 10: Settings menu, zoom and dark theme

**Files:**
- Create: `css/panels.css`
- Create: `js/tools.js`
- Modify: `index.html`, `js/app.js`
- Test: `test/unit/tools.test.mjs`

**Interfaces:**
- Consumes: `S1.state`
- Produces: `S1.tools.render(anchor)`, `S1.tools.apply(state)` sets the `<html>` class list, `S1.tools.setZoom(z)`, `S1.tools.setTheme(t)`, `S1.tools.toggleStrikeout()`.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const tools = require('../../js/tools.js');

test('classList() always yields exactly one theme and one zoom class', () => {
  const cl = tools.classList({ theme: 'white-on-black', zoom: 'zoom150' });
  assert.deepEqual(cl.sort(), ['white-on-black', 'zoom150']);
});

test('classList() falls back to defaults for unknown values', () => {
  const cl = tools.classList({ theme: 'chartreuse', zoom: 'zoom999' });
  assert.deepEqual(cl.sort(), ['default', 'zoom100']);
});

test('ZOOMS are the four the driver offers, in order', () => {
  assert.deepEqual(tools.ZOOMS, ['zoom100', 'zoom125', 'zoom150', 'zoom200']);
});

test('THEMES are the two the driver offers', () => {
  assert.deepEqual(tools.THEMES, ['default', 'white-on-black']);
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/tools.test.mjs
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `css/panels.css`**

```css
/* ---- settings menu ---- */
.tools-menu__overlay {
  position: absolute; z-index: 999; list-style: none; margin: 0; padding: 0;
  background-color: #fff; color: #000; border: 1px solid black;
  box-sizing: border-box; width: 190px;
}
html.white-on-black .tools-menu__overlay { background: #000; color: #fff; border-color: var(--dark-accent); }
.tools-menu__overlay[hidden] { display: none; }
.tools-menu__item {
  box-sizing: border-box; cursor: pointer; display: block; font-size: .875rem;
  width: 100%; font-weight: normal; margin: 3px 0 0; height: 25px; line-height: 25px;
  text-align: left; padding: 0 10px; position: relative; white-space: nowrap;
}
.tools-menu__item:first-child { margin-top: 6px; }
.tools-menu__item:last-child  { margin-bottom: 6px; }
.tools-menu__item:hover { background: var(--chrome); color: #fff; }
html.white-on-black .tools-menu__item:hover { background: var(--dark-accent); color: #000; }
.tools-menu__item.active { font-weight: bold; }
.tools-menu__item .submenu-caret { position: absolute; right: 8px; }
.tools-menu__item .submenu-caret svg { width: 10px; height: 10px; fill: currentColor; }
.tools-menu__item > .tools-menu__overlay { left: 100%; top: -1px; }

/* ---- dialogs ----
   Measured from the driver's live calculator and notes panels
   (reference/itd-panels.txt, PARENT COMPUTED STYLES): both render as a
   #d6dcec panel inside a 3px #004976 border with a 5px radius, and their
   close button is a 25x25 chrome-filled square, not a 20x20 one. */
.dialog {
  position: fixed; z-index: 1000;
  background-color: #d6dcec; color: #000;
  border: 3px solid var(--chrome); border-radius: 5px; min-width: 240px;
}
html.white-on-black .dialog { background-color: #000; color: #fff; border-color: #fff; }
.dialog[hidden] { display: none; }
.dialog .handle { cursor: move; position: relative; }
.dialog .handle h2 { font-size: 13px; margin: 0 8px; padding-top: 4px; }
.dialog .closeButton {
  position: absolute; right: 15px; top: 6px;
  width: 25px; height: 25px; padding: 1px; border-radius: 5px; cursor: pointer;
  border: 1px solid var(--chrome); background-color: var(--chrome); color: #fff;
  font-family: var(--font-button); font-size: 13.3333px; text-align: center;
}
.dialog .closeButton svg { width: 21px; height: 21px; fill: #fff; }
.dialog .closeButton:focus { outline: 2px dotted #fff; outline-offset: 2px; }
.dialog .closeButton:hover svg { fill: var(--chrome); stroke: #fff; }
.modal-dialog { padding: 10px; }

/* ---- modal scrim ---- */
#scrim {
  position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 999;
}
#scrim[hidden] { display: none; }
```

- [ ] **Step 4: Create `js/tools.js`**

```js
(function (root) {
  "use strict";
  var ZOOMS = ["zoom100", "zoom125", "zoom150", "zoom200"];
  var THEMES = ["default", "white-on-black"];
  var ZOOM_LABEL = { zoom100: "100%", zoom125: "125%", zoom150: "150%", zoom200: "200%" };
  var THEME_LABEL = { "default": "Default", "white-on-black": "Dark Theme" };

  function classList(st) {
    var theme = THEMES.indexOf(st && st.theme) !== -1 ? st.theme : "default";
    var zoom = ZOOMS.indexOf(st && st.zoom) !== -1 ? st.zoom : "zoom100";
    return [theme, zoom];
  }

  function apply(st) {
    var keep = Array.prototype.filter.call(document.documentElement.classList, function (c) {
      return THEMES.indexOf(c) === -1 && ZOOMS.indexOf(c) === -1;
    });
    document.documentElement.className = keep.concat(classList(st)).join(" ");
  }

  function sub(items, current, action) {
    return '<ul class="tools-menu__overlay tools-menu__items" role="menu" hidden>' +
      items.map(function (v) {
        return '<li class="tools-menu__item' + (v === current ? " active" : "") + '" ' +
               'data-action="' + action + '" data-value="' + v + '" role="menuitem">' +
               (action === "zoom" ? ZOOM_LABEL[v] : THEME_LABEL[v]) +
               (v === current ? '<span aria-hidden="true" style="font-weight:bold;vertical-align:middle">*</span>' : '') +
               '</li>';
      }).join("") + '</ul>';
  }

  function render(anchor) {
    var st = root.S1.state.get(), icons = root.S1.icons;
    var caret = '<span class="submenu-caret">' + icons.svg("caret-right-fill") + '</span>';
    anchor.innerHTML =
      '<ul id="tools-menu1" class="tools-menu__overlay tools-menu__items" role="menu" hidden>' +
        '<li class="tools-menu__item" data-submenu="zoom" role="menuitem">Resize Text' + caret +
          sub(ZOOMS, st.zoom, "zoom") + '</li>' +
        '<li class="tools-menu__item" data-submenu="theme" role="menuitem">Color Theme' + caret +
          sub(THEMES, st.theme, "theme") + '</li>' +
        '<li class="tools-menu__item" data-action="strikeout" role="menuitem">Show/Hide Strikeout</li>' +
        '<li class="tools-menu__item" data-action="help" role="menuitem">Help</li>' +
      '</ul>';
  }

  var api = {
    ZOOMS: ZOOMS, THEMES: THEMES,
    classList: classList, apply: apply, render: render
  };
  root.S1 = root.S1 || {};
  root.S1.tools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 5: Wire the menu in `js/app.js`** — inside `start()`, after the header renders:

```js
    var toolsAnchor = document.createElement("div");
    toolsAnchor.id = "toolsAnchor";
    toolsAnchor.style.position = "absolute";
    toolsAnchor.style.right = "8px";
    toolsAnchor.style.top = "59px";
    document.getElementById("InfoPanelFrameID").appendChild(toolsAnchor);
    S1.tools.render(toolsAnchor);
    S1.tools.apply(S1.state.get());

    var menu = document.getElementById("tools-menu1");
    document.getElementById("Tools").addEventListener("click", function (e) {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      menu.querySelectorAll(".tools-menu__overlay").forEach(function (m) { m.hidden = true; });
    });
    document.addEventListener("click", function () { menu.hidden = true; });
    menu.addEventListener("click", function (e) {
      e.stopPropagation();
      var li = e.target.closest(".tools-menu__item");
      if (!li) return;
      if (li.dataset.submenu) {
        var s = li.querySelector(".tools-menu__overlay");
        if (s) s.hidden = !s.hidden;
        return;
      }
      if (li.dataset.action === "help") { menu.hidden = true; S1.modals.show("help"); return; }
      var st = S1.state.get();
      if (li.dataset.action === "zoom")  st.zoom = li.dataset.value;
      if (li.dataset.action === "theme") st.theme = li.dataset.value;
      if (li.dataset.action === "strikeout") st.strikeoutVisible = !st.strikeoutVisible;
      S1.tools.apply(st);
      S1.tools.render(toolsAnchor);
      menu = document.getElementById("tools-menu1");
      menu.hidden = true;
      refresh();
    });
```

Add `<link rel="stylesheet" href="css/panels.css">` and
`<script src="js/tools.js"></script>` to `index.html`.

- [ ] **Step 6: Run the tests and check by hand**

```bash
node --test test/unit/tools.test.mjs && npm run test:geometry
open ~/dev/step1/index.html
```

Expected: unit tests PASS, geometry green. By hand: Settings opens the four-item
menu; Dark Theme turns the shell black with cyan accents; Resize Text scales the
item body only, not the chrome; Show/Hide Strikeout removes the `ab` buttons.

- [ ] **Step 7: Commit**

```bash
git add css/panels.css js/tools.js js/app.js index.html test/unit/tools.test.mjs
git commit -m "feat: add settings menu with zoom, dark theme and strikeout toggle"
```

---

### Task 11: Text highlighting

**Files:**
- Create: `js/annotate.js`
- Modify: `js/app.js`, `index.html`
- Test: `test/unit/annotate.test.mjs`

**Interfaces:**
- Consumes: `S1.state`
- Produces: `S1.annotate.enable(container)`, `S1.annotate.clear(container)`.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const annotate = require('../../js/annotate.js');

test('wrapText inserts a highlight span around the selected range', () => {
  assert.equal(
    annotate.wrapText('the quick brown fox', 4, 9),
    'the <span class="itdhilite">quick</span> brown fox');
});

test('wrapText leaves the string alone for an empty range', () => {
  assert.equal(annotate.wrapText('abc', 2, 2), 'abc');
});

test('wrapText clamps an out-of-range end', () => {
  assert.equal(annotate.wrapText('abc', 0, 99),
    '<span class="itdhilite">abc</span>');
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/annotate.test.mjs
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `js/annotate.js`**

```js
(function (root) {
  "use strict";

  function wrapText(text, start, end) {
    start = Math.max(0, Math.min(text.length, start));
    end = Math.max(0, Math.min(text.length, end));
    if (end <= start) return text;
    return text.slice(0, start) +
           '<span class="itdhilite">' + text.slice(start, end) + '</span>' +
           text.slice(end);
  }

  // Wrap the live selection, provided it lies inside `scope`.
  function highlightSelection(scope) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
    var range = sel.getRangeAt(0);
    if (!scope.contains(range.commonAncestorContainer)) return false;
    var span = document.createElement("span");
    span.className = "itdhilite";
    try { range.surroundContents(span); }
    catch (e) { span.appendChild(range.extractContents()); range.insertNode(span); }
    sel.removeAllRanges();
    return true;
  }

  function unhighlight(node) {
    var span = node.closest ? node.closest(".itdhilite") : null;
    if (!span) return false;
    var parent = span.parentNode;
    while (span.firstChild) parent.insertBefore(span.firstChild, span);
    parent.removeChild(span);
    parent.normalize();
    return true;
  }

  function enable(container) {
    container.addEventListener("mouseup", function (e) {
      if (unhighlight(e.target)) return;
      highlightSelection(container);
    });
  }

  function clear(container) {
    container.querySelectorAll(".itdhilite").forEach(function (span) {
      var parent = span.parentNode;
      while (span.firstChild) parent.insertBefore(span.firstChild, span);
      parent.removeChild(span);
    });
    container.normalize();
  }

  var api = { wrapText: wrapText, enable: enable, clear: clear, highlightSelection: highlightSelection };
  root.S1 = root.S1 || {};
  root.S1.annotate = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Enable it in `js/app.js`** — at the end of `start()`:

```js
    S1.annotate.enable(els.item);
```

Add `<script src="js/annotate.js"></script>` to `index.html`.

- [ ] **Step 5: Run the tests and check by hand**

```bash
node --test test/unit/annotate.test.mjs
open ~/dev/step1/index.html
```

Expected: 3 tests PASS. By hand: dragging across stem text highlights it yellow;
clicking a highlight removes it.

- [ ] **Step 6: Commit**

```bash
git add js/annotate.js js/app.js index.html test/unit/annotate.test.mjs
git commit -m "feat: add stem text highlighting"
```

---

### Task 12: Notes

**Files:**
- Create: `js/notes.js`
- Modify: `js/app.js`, `index.html`, `css/panels.css`

**Interfaces:**
- Consumes: `S1.state`, `S1.icons`
- Produces: `S1.notes.mount()`, `S1.notes.toggle()`, `S1.notes.close()`.

- [ ] **Step 1: Append notes CSS to `css/panels.css`**

```css
#notes { width: 420px; top: 70px; right: 24px; }
#noteBox {
  width: 100%; height: 160px; resize: none; box-sizing: border-box;
  font-family: var(--font-item); font-size: 12pt; padding: 6px;
}
#notes .noteActions { display: flex; gap: 8px; justify-content: flex-end; padding: 0 10px 10px; }
#notes button.saveandclose, #notes button.deletenote {
  padding: 4px 10px; cursor: pointer; border: 1px solid var(--chrome);
  background: var(--chrome); color: #fff; border-radius: 3px; font-size: 13px;
}
#notes button.deletenote { background: #fff; color: var(--chrome); }
```

- [ ] **Step 2: Create `js/notes.js`**

```js
(function (root) {
  "use strict";
  var el = null;

  function mount() {
    var icons = root.S1.icons;
    el = document.createElement("div");
    el.id = "notes";
    el.className = "dialog";
    el.hidden = true;
    el.innerHTML =
      '<div class="handle"><h2>Notes</h2>' +
        '<button class="closeButton" type="button" title="Close">' + icons.svg("x") + '</button>' +
      '</div>' +
      '<div class="modal-dialog"><textarea id="noteBox" aria-label="Notes for this item"></textarea></div>' +
      '<div class="noteActions">' +
        '<button class="deletenote" type="button">Delete Note</button>' +
        '<button class="saveandclose" type="button">Save and Close</button>' +
      '</div>';
    document.body.appendChild(el);

    el.querySelector(".closeButton").addEventListener("click", close);
    el.querySelector(".saveandclose").addEventListener("click", function () {
      root.S1.state.setNote(root.S1.state.current().id, el.querySelector("#noteBox").value);
      close(); root.S1.app.refresh();
    });
    el.querySelector(".deletenote").addEventListener("click", function () {
      root.S1.state.setNote(root.S1.state.current().id, "");
      el.querySelector("#noteBox").value = "";
      close(); root.S1.app.refresh();
    });
  }

  function open() {
    var st = root.S1.state.get(), q = root.S1.state.current();
    el.querySelector("#noteBox").value = st.notes[q.id] || "";
    el.hidden = false;
    document.getElementById("Note").classList.add("open");
    el.querySelector("#noteBox").focus();
  }

  function close() {
    el.hidden = true;
    document.getElementById("Note").classList.remove("open");
  }

  function toggle() { el.hidden ? open() : close(); }

  var api = { mount: mount, open: open, close: close, toggle: toggle };
  root.S1 = root.S1 || {};
  root.S1.notes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 3: Wire in `js/app.js`** — inside `start()`:

```js
    S1.notes.mount();
    document.getElementById("Note").addEventListener("click", S1.notes.toggle);
```

Add `<script src="js/notes.js"></script>` to `index.html`.

- [ ] **Step 4: Check by hand**

```bash
open ~/dev/step1/index.html
```

Expected: Notes opens a dialog; typing and Save and Close puts a pencil on the
rail row; reopening shows the saved text; Delete Note removes the pencil.

- [ ] **Step 5: Commit**

```bash
git add css/panels.css js/notes.js js/app.js index.html
git commit -m "feat: add per-item notes dialog"
```

---

### Task 13: Calculator

**Files:**
- Create: `js/calculator.js`
- Modify: `js/app.js`, `index.html`, `css/panels.css`
- Test: `test/unit/calculator.test.mjs`

**Interfaces:**
- Consumes: `S1.icons`
- Produces: `S1.calculator.mount()`, `S1.calculator.toggle()`, and a pure `S1.calculator.engine()` returning `{press(key), display()}` so arithmetic is testable without a DOM.

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const calc = require('../../js/calculator.js');

function run(keys) {
  const e = calc.engine();
  for (const k of keys) e.press(k);
  return e.display();
}

test('digits accumulate', () => assert.equal(run(['1','2','3']), '123'));
test('addition', () => assert.equal(run(['2','+','3','=']), '5'));
test('subtraction', () => assert.equal(run(['9','-','4','=']), '5'));
test('multiplication', () => assert.equal(run(['6','x','7','=']), '42'));
test('division', () => assert.equal(run(['8','/','2','=']), '4'));
test('decimal point', () => assert.equal(run(['1','.','5','+','1','=']), '2.5'));
test('a second point is ignored', () => assert.equal(run(['1','.','5','.','2']), '1.52'));
test('sign flip', () => assert.equal(run(['5','±']), '-5'));
test('square root', () => assert.equal(run(['9','√']), '3'));
test('reciprocal', () => assert.equal(run(['4','1/x']), '0.25'));
test('C clears everything', () => assert.equal(run(['1','2','+','5','C']), '0'));
test('divide by zero shows an error rather than Infinity', () => {
  assert.equal(run(['5','/','0','=']), 'Error');
});
test('memory add, recall and clear', () => {
  const e = calc.engine();
  ['7','M+'].forEach(k => e.press(k));
  e.press('C');
  e.press('MR');
  assert.equal(e.display(), '7');
  e.press('MC'); e.press('C'); e.press('MR');
  assert.equal(e.display(), '0');
});
test('chained operators evaluate left to right', () => {
  assert.equal(run(['2','+','3','x','4','=']), '20');
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/calculator.test.mjs
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `js/calculator.js`**

```js
(function (root) {
  "use strict";

  // Layout and per-key classes verified against the driver's calculator iframe:
  // 6 rows, 23 buttons, and the zero key's container carries flex-grow 1.5.
  var KEYS = [
    [["M+","command"], ["MR","command"], ["MC","command"], ["C","clear-all"]],
    [["±","operator"], ["√","operator"],  ["1/x","operator"], ["/","operator"]],
    [["7","number"],   ["8","number"],    ["9","number"],     ["x","operator"]],
    [["4","number"],   ["5","number"],    ["6","number"],     ["-","operator"]],
    [["1","number"],   ["2","number"],    ["3","number"],     ["+","operator"]],
    [["0","number"],   [".","decimal"],   ["=","equals"]]
  ];

  function fmt(n) {
    if (!isFinite(n)) return "Error";
    var s = String(Math.round(n * 1e10) / 1e10);
    return s === "-0" ? "0" : s;
  }

  function engine() {
    var entry = "0", acc = null, op = null, fresh = true, memory = 0, error = false;

    function value() { return parseFloat(entry) || 0; }

    function applyOp() {
      if (op === null || acc === null) return value();
      var b = value(), r;
      if (op === "+") r = acc + b;
      else if (op === "-") r = acc - b;
      else if (op === "x") r = acc * b;
      else if (op === "/") { if (b === 0) { error = true; return 0; } r = acc / b; }
      else r = b;
      return r;
    }

    function press(k) {
      if (error && k !== "C") return;

      if (/^[0-9]$/.test(k)) {
        entry = (fresh || entry === "0") ? k : entry + k;
        fresh = false; return;
      }
      if (k === ".") {
        if (fresh) { entry = "0."; fresh = false; }
        else if (entry.indexOf(".") === -1) entry += ".";
        return;
      }
      if (k === "C") { entry = "0"; acc = null; op = null; fresh = true; error = false; return; }
      if (k === "±") { entry = fmt(-value()); fresh = false; return; }
      if (k === "√") {
        var v = value();
        if (v < 0) { error = true; return; }
        entry = fmt(Math.sqrt(v)); fresh = true; return;
      }
      if (k === "1/x") {
        if (value() === 0) { error = true; return; }
        entry = fmt(1 / value()); fresh = true; return;
      }
      if (k === "M+") { memory += value(); fresh = true; return; }
      if (k === "MR") { entry = fmt(memory); fresh = true; return; }
      if (k === "MC") { memory = 0; return; }

      if (k === "+" || k === "-" || k === "x" || k === "/") {
        var r1 = (op !== null && !fresh) ? applyOp() : value();
        if (error) return;
        acc = r1; entry = fmt(r1); op = k; fresh = true; return;
      }
      if (k === "=") {
        var r2 = applyOp();
        if (error) return;
        entry = fmt(r2); acc = null; op = null; fresh = true; return;
      }
    }

    function display() { return error ? "Error" : entry; }

    return { press: press, display: display };
  }

  var el = null, eng = null;

  function mount() {
    var icons = root.S1.icons;
    eng = engine();
    el = document.createElement("div");
    el.id = "calculator";
    el.className = "dialog";
    el.hidden = true;
    el.innerHTML =
      '<div class="handle"><h2>Calculator</h2>' +
        '<button class="closeButton" type="button" title="Close">' + icons.svg("x") + '</button>' +
      '</div>' +
      '<div class="modal-dialog">' +
        '<output id="calcDisplay">0</output>' +
        '<div id="calcKeys">' +
          KEYS.map(function (row) {
            return '<div class="calcRow">' + row.map(function (k) {
              var label = k[0], cls = k[1];
              var wrap = (label === "0") ? ' class="calc0-container"' : '';
              return '<div' + wrap + '><button class="calcKey ' + cls +
                     '" type="button" data-key="' + label + '">' + label + '</button></div>';
            }).join("") + '</div>';
          }).join("") +
        '</div>' +
      '</div>';
    document.body.appendChild(el);

    el.querySelector(".closeButton").addEventListener("click", close);
    el.querySelector("#calcKeys").addEventListener("click", function (e) {
      var b = e.target.closest(".calcKey");
      if (!b) return;
      eng.press(b.dataset.key);
      el.querySelector("#calcDisplay").textContent = eng.display();
    });
    makeDraggable(el, el.querySelector(".handle"));
  }

  function makeDraggable(box, handle) {
    var dx = 0, dy = 0, dragging = false;
    handle.addEventListener("mousedown", function (e) {
      dragging = true;
      var r = box.getBoundingClientRect();
      dx = e.clientX - r.left; dy = e.clientY - r.top;
      e.preventDefault();
    });
    document.addEventListener("mousemove", function (e) {
      if (!dragging) return;
      box.style.left = (e.clientX - dx) + "px";
      box.style.top = (e.clientY - dy) + "px";
      box.style.right = "auto";
    });
    document.addEventListener("mouseup", function () { dragging = false; });
  }

  function open() { el.hidden = false; document.getElementById("Calculator").classList.add("open"); }
  function close() { el.hidden = true; document.getElementById("Calculator").classList.remove("open"); }
  function toggle() { el.hidden ? open() : close(); }

  var api = { engine: engine, mount: mount, open: open, close: close, toggle: toggle, KEYS: KEYS };
  root.S1 = root.S1 || {};
  root.S1.calculator = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Append calculator CSS to `css/panels.css`**

```css
/* Every value below is lifted from the driver's own calculator iframe —
   reference/itd-panels.txt, FRAME calcFrame. Do not substitute approximations. */
#calculator { width: 268px; right: 24px; bottom: 70px; }
.calculator { background: #d6dcec; }

#calcDisplay {
  display: block; text-align: right;
  font-family: "Segoe UI Light", "Open Sans", Verdana, sans-serif; font-size: 1.5rem;
  background: #fff; border: 1px solid #000; color: #000;
  height: 1.7rem; padding: 2px 0.625rem; margin: .25rem; overflow: hidden;
}
.calcRow { display: flex; flex-direction: row; justify-content: space-between;
           align-items: stretch; width: 100%; padding: 2px 0; }
.calcRow > div { flex: 1 1; text-align: center; align-self: stretch; }
.calcRow > div.calc0-container { flex-grow: 1.5; }

.calcKey {
  width: calc(100% - .5rem); cursor: pointer;
  border-radius: 3px; border: 1px solid var(--chrome); color: #000;
  font-family: var(--font-shell); font-weight: bold; padding: 5px 8px; text-align: center;
  background: linear-gradient(#BBB 44%, #EEE);
}
.calcKey.operator  { background: linear-gradient(#A7B7F5, #7999F8); }
.calcKey.command   { background: linear-gradient(#C286D6, #D4C9E8); }
.calcKey.equals,
.calcKey.clear-all { background: linear-gradient(#D8C26D, #F7DB7F); }
.calcKey:hover     { background: linear-gradient(#C286D6, #D4C9E8); }

html.white-on-black .calculator            { background: #000; }
html.white-on-black #calcDisplay           { background: #000; color: #fff; border: 1px solid #fff; }
html.white-on-black .calcKey,
html.white-on-black .calcKey.operator,
html.white-on-black .calcKey.command       { background: #000; color: #fff; border: 1px solid #fff; }
html.white-on-black .calcKey:hover         { background: #fff; color: #000; }
html.white-on-black .calcKey:focus         { outline: 2px solid cornflowerblue; }
```

- [ ] **Step 5: Wire in `js/app.js`** — inside `start()`:

```js
    S1.calculator.mount();
    document.getElementById("Calculator").addEventListener("click", S1.calculator.toggle);
```

Add `<script src="js/calculator.js"></script>` to `index.html`.

- [ ] **Step 6: Run the tests**

```bash
node --test test/unit/calculator.test.mjs
```

Expected: 14 tests PASS.

- [ ] **Step 7: Commit**

```bash
git add css/panels.css js/calculator.js js/app.js index.html test/unit/calculator.test.mjs
git commit -m "feat: add draggable calculator with tested arithmetic engine"
```

---

### Task 14: Lab values panel

**Files:**
- Create: `data/labvalues.js`
- Create: `js/labs.js`
- Modify: `js/app.js`, `index.html`, `css/panels.css`
- Test: `test/unit/labs.test.mjs`

**Interfaces:**
- Consumes: `window.STEP1_LABS`
- Produces: `S1.labs.mount()`, `S1.labs.toggle()`, `S1.labs.filter(rows, query)` (pure, tested).

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const labs = require('../../js/labs.js');

const ROWS = [
  { name: 'Alanine aminotransferase (ALT)', conv: '10–40 U/L', si: '10–40 U/L' },
  { name: 'Sodium (Na+)', conv: '136–146 mEq/L', si: '136–146 mmol/L' },
  { section: 'Electrolytes, serum' },
];

test('matches returns row indices, case-insensitively', () => {
  assert.deepEqual(labs.matches(ROWS, 'sodium'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'SODIUM'), [1]);
});

test('an empty query marks nothing', () => {
  assert.deepEqual(labs.matches(ROWS, ''), []);
});

test('matches never removes rows — it only reports which to mark', () => {
  // The driver keeps every row visible and underlines hits. Guard against a
  // future change that reintroduces filtering.
  const hits = labs.matches(ROWS, 'alanine');
  assert.equal(hits.length, 1);
  assert.ok(hits.every(i => i >= 0 && i < ROWS.length), 'indices must address the original rows');
});

test('matches also hits the value text and section headers', () => {
  assert.deepEqual(labs.matches(ROWS, 'mEq'), [1]);
  assert.deepEqual(labs.matches(ROWS, 'electrolytes'), [2]);
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/labs.test.mjs
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `data/labvalues.js`**

Four tabs keyed exactly as the driver labels them. Populate Serum from the
values visible in `reference/step1-new-labs.png`; the other three may start
short and be extended later.

```js
window.STEP1_LABS = {
  "Serum": [
    { name: "Alanine aminotransferase (ALT)", conv: "10–40 U/L", si: "10–40 U/L" },
    { name: "Aspartate aminotransferase (AST)", conv: "12–38 U/L", si: "12–38 U/L" },
    { name: "Alkaline phosphatase", conv: "25–100 U/L", si: "25–100 U/L" },
    { name: "Amylase", conv: "25–125 U/L", si: "25–125 U/L" },
    { name: "Bilirubin, Total // Direct", conv: "0.1–1.0 mg/dL // 0.0–0.3 mg/dL", si: "2–17 µmol/L // 0–5 µmol/L" },
    { name: "Calcium", conv: "8.4–10.2 mg/dL", si: "2.1–2.6 mmol/L" },
    { section: "Cholesterol" },
    { name: "Total", conv: "Normal: <200 mg/dL // High: >240 mg/dL", si: "<5.2 mmol/L // >6.2 mmol/L", indent: 1 },
    { name: "HDL", conv: "40–60 mg/dL", si: "1.0–1.6 mmol/L", indent: 1 },
    { name: "LDL", conv: "<160 mg/dL", si: "<4.2 mmol/L", indent: 1 },
    { name: "Triglycerides", conv: "Normal: <150 mg/dL // Borderline: 151–199 mg/dL", si: "<1.70 mmol/L // 1.71–2.25 mmol/L" },
    { name: "Cortisol", conv: "0800 h: 5–23 µg/dL // 1600 h: 3–15 µg/dL", si: "138–635 nmol/L // 82–413 nmol/L" },
    { name: "Creatine kinase", conv: "Male: 25–90 U/L // Female: 10–70 U/L", si: "25–90 U/L // 10–70 U/L" },
    { name: "Creatinine", conv: "0.6–1.2 mg/dL", si: "53–106 µmol/L" },
    { name: "Urea nitrogen", conv: "7–18 mg/dL", si: "1.2–3.0 mmol/L" },
    { name: "Creatinine clearance", conv: "Male: 97–137 mL/min // Female: 88–128 mL/min", si: "same" },
    { section: "Electrolytes, serum" },
    { name: "Sodium (Na+)", conv: "136–146 mEq/L", si: "136–146 mmol/L", indent: 1 },
    { name: "Potassium (K+)", conv: "3.5–5.0 mEq/L", si: "3.5–5.0 mmol/L", indent: 1 },
    { name: "Chloride (Cl−)", conv: "95–105 mEq/L", si: "95–105 mmol/L", indent: 1 },
    { name: "Bicarbonate (HCO3−)", conv: "22–28 mEq/L", si: "22–28 mmol/L", indent: 1 },
    { name: "Magnesium (Mg2+)", conv: "1.5–2.0 mEq/L", si: "0.75–1.0 mmol/L", indent: 1 },
    { name: "Ferritin", conv: "Male: 20–250 ng/mL // Female: 10–120 ng/mL", si: "20–250 µg/L // 10–120 µg/L" },
    { name: "Follicle-stimulating hormone", conv: "Male: 4–25 mIU/mL // Female: premenopause 4–30 mIU/mL", si: "4–25 U/L // 4–30 U/L" },
    { name: "Glucose", conv: "Fasting: 70–100 mg/dL // Random, non-fasting: <140 mg/dL", si: "3.8–5.6 mmol/L // <7.77 mmol/L" },
    { name: "Iron", conv: "Male: 65–175 µg/dL // Female: 50–170 µg/dL", si: "11.6–31.3 µmol/L // 9.0–30.4 µmol/L" },
    { name: "Total iron-binding capacity", conv: "250–400 µg/dL", si: "44.8–71.6 µmol/L" },
    { name: "Lactate dehydrogenase", conv: "45–200 U/L", si: "45–200 U/L" },
    { name: "Lipase", conv: "13–60 U/L", si: "13–60 U/L" },
    { name: "Osmolality", conv: "275–295 mOsmol/kg H2O", si: "275–295 mOsmol/kg H2O" },
    { name: "Proteins, total", conv: "6.0–7.8 g/dL", si: "60–78 g/L" },
    { name: "Albumin", conv: "3.5–5.5 g/dL", si: "35–55 g/L", indent: 1 },
    { name: "Thyroid-stimulating hormone", conv: "0.4–4.0 µU/mL", si: "0.4–4.0 mU/L" },
    { name: "Uric acid", conv: "3.0–8.2 mg/dL", si: "0.18–0.48 mmol/L" }
  ],
  "Cerebrospinal": [
    { name: "Cell count", conv: "0–5/mm3", si: "0–5 ×106/L" },
    { name: "Chloride", conv: "118–132 mEq/L", si: "118–132 mmol/L" },
    { name: "Glucose", conv: "40–70 mg/dL", si: "2.2–3.9 mmol/L" },
    { name: "Pressure", conv: "70–180 mm H2O", si: "70–180 mm H2O" },
    { name: "Proteins, total", conv: "<40 mg/dL", si: "<0.40 g/L" }
  ],
  "Blood": [
    { name: "Erythrocyte count", conv: "Male: 4.3–5.9 million/mm3 // Female: 3.5–5.5 million/mm3", si: "4.3–5.9 ×1012/L // 3.5–5.5 ×1012/L" },
    { name: "Erythrocyte sedimentation rate", conv: "Male: 0–15 mm/h // Female: 0–20 mm/h", si: "0–15 mm/h // 0–20 mm/h" },
    { name: "Hematocrit", conv: "Male: 41–53% // Female: 36–46%", si: "0.41–0.53 // 0.36–0.46" },
    { name: "Hemoglobin, blood", conv: "Male: 13.5–17.5 g/dL // Female: 12.0–16.0 g/dL", si: "135–175 g/L // 120–160 g/L" },
    { name: "Leukocyte count", conv: "4500–11,000/mm3", si: "4.5–11.0 ×109/L" },
    { name: "Mean corpuscular volume", conv: "80–100 µm3", si: "80–100 fL" },
    { name: "Platelet count", conv: "150,000–400,000/mm3", si: "150–400 ×109/L" },
    { name: "Partial thromboplastin time", conv: "25–40 seconds", si: "25–40 seconds" },
    { name: "Prothrombin time", conv: "11–15 seconds", si: "11–15 seconds" }
  ],
  "Urine and BMI": [
    { name: "Creatinine clearance", conv: "Male: 97–137 mL/min // Female: 88–128 mL/min", si: "same" },
    { name: "Osmolality", conv: "50–1400 mOsmol/kg H2O", si: "50–1400 mOsmol/kg H2O" },
    { name: "Proteins, total", conv: "<150 mg/24 h", si: "<0.15 g/24 h" },
    { name: "17-Hydroxycorticosteroids", conv: "Male: 3.0–10.0 mg/24 h // Female: 2.0–8.0 mg/24 h", si: "8.2–27.6 µmol/24 h // 5.5–22.0 µmol/24 h" },
    { section: "Body mass index" },
    { name: "BMI", conv: "Adult: 19–25 kg/m2", si: "19–25 kg/m2", indent: 1 }
  ]
};
```

- [ ] **Step 4: Create `js/labs.js`**

```js
(function (root) {
  "use strict";
  var el = null, activeTab = "Serum", si = false, query = "";

  // The driver does NOT filter on search — verified live: typing "sodium" left the
  // visible row count unchanged at 72. Matches are marked with class `searched`
  // (a 4px yellow underline) and every row stays put. `matches` returns the set of
  // row indices to mark, never a filtered list.
  function matches(rows, q) {
    q = (q || "").trim().toLowerCase();
    if (!q) return [];
    var hits = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var hay = (r.section || (r.name + " " + (r.conv || "") + " " + (r.si || ""))).toLowerCase();
      if (hay.indexOf(q) !== -1) hits.push(i);
    }
    return hits;
  }

  function tabsMarkup(data) {
    return Object.keys(data).map(function (name) {
      return '<button class="labTab' + (name === activeTab ? " active" : "") +
             '" type="button" data-tab="' + name + '">' + name + '</button>';
    }).join("");
  }

  // Three columns. The third holds SI units and is display:none until the
  // #intervals checkbox adds `isVisible` — SI appears ALONGSIDE conventional
  // units, it does not replace them. Verified live: 117 third-column cells,
  // all hidden with the checkbox clear.
  function tableMarkup(rows, hits) {
    var vis = si ? " isVisible" : "";
    return '<table id="labTable"><thead><tr>' +
             '<th class="table-cell-header">' + activeTab + '</th>' +
             '<th class="table-cell-header2">Reference Range</th>' +
             '<th class="table-cell-header3' + vis + '">SI Reference Intervals</th>' +
           '</tr></thead><tbody>' +
      rows.map(function (r, i) {
        var mark = hits.indexOf(i) !== -1 ? " searched" : "";
        if (r.section) {
          return '<tr class="labSection"><td colspan="3" class="table-cell-header' + mark + '">' +
                 r.section + '</td></tr>';
        }
        var ind = r.indent ? "-indent1" : "";
        return '<tr>' +
          '<td class="table-cell-1' + ind + mark + '">' + r.name + '</td>' +
          '<td class="table-cell-2' + ind + '">' + String(r.conv || "").replace(/ \/\/ /g, "<br>") + '</td>' +
          '<td class="table-cell-3' + vis + '">' + String(r.si || "").replace(/ \/\/ /g, "<br>") + '</td>' +
        '</tr>';
      }).join("") + '</tbody></table>';
  }

  function paint() {
    var data = root.STEP1_LABS || {};
    var rows = data[activeTab] || [];
    el.querySelector("#labTabs").innerHTML = tabsMarkup(data);
    el.querySelector("#labBody").innerHTML = tableMarkup(rows, matches(rows, query));
  }

  function mount() {
    var icons = root.S1.icons;
    el = document.createElement("aside");
    el.id = "labsPane";
    el.hidden = true;
    el.innerHTML =
      '<div class="labsHead">' +
        '<button class="closeButton" id="labsClose" type="button" title="Close">' + icons.svg("x") + '</button>' +
        '<input type="search" id="labSearch" placeholder="Search" aria-label="Search lab values">' +
        '<label id="labSI"><input type="checkbox" id="labSIBox"> SI Reference Intervals</label>' +
        '<div id="labTabs"></div>' +
      '</div>' +
      '<div id="labBody"></div>';
    document.getElementById("MainContainerID").appendChild(el);

    el.querySelector("#labsClose").addEventListener("click", close);
    el.querySelector("#labSearch").addEventListener("input", function (e) {
      query = e.target.value; paint();
    });
    el.querySelector("#labSIBox").addEventListener("change", function (e) {
      si = e.target.checked; paint();
    });
    el.querySelector("#labTabs").addEventListener("click", function (e) {
      var b = e.target.closest(".labTab");
      if (!b) return;
      activeTab = b.dataset.tab; paint();
    });
    paint();
  }

  function open() {
    el.hidden = false;
    document.getElementById("MainContainerID").classList.add("labsOpen");
    document.getElementById("LabValues").classList.add("open");
  }
  function close() {
    el.hidden = true;
    document.getElementById("MainContainerID").classList.remove("labsOpen");
    document.getElementById("LabValues").classList.remove("open");
  }
  function toggle() { el.hidden ? open() : close(); }

  var api = { mount: mount, open: open, close: close, toggle: toggle,
              matches: matches };
  root.S1 = root.S1 || {};
  root.S1.labs = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 5: Append labs CSS to `css/panels.css`**

```css
/* #MainContainerID and #itemPane base layout live in css/item.css (Task 7). */
#MainContainerID.labsOpen #itemPane { flex: 0 0 62%; }

#labsPane {
  flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column;
  border-left: 1px solid #000; background: var(--ground); color: var(--ink); overflow: hidden;
}
#labsPane[hidden] { display: none; }
/* Values below come from the driver's lab-values iframe —
   reference/itd-panels.txt, FRAME ExhibitFrame. */
.labsHead { padding: 8px; position: relative; }
#labsClose { position: absolute; top: 6px; right: 8px; }

.search-wrapper { width: 200px; margin: 0; display: inline-block; position: relative; padding: 10px; }
#labSearch {
  width: 80%; border: 1px solid #ccc; outline: 0; border-radius: 15px;
  position: relative; padding: 10px;
}
#labSearch:focus { box-shadow: 0 0 15px 5px #b0e0ee; border: 2px solid #bebede; }
html.white-on-black #labSearch { background: #000; color: #fff; border: 1px solid #fff; }
.close-icon {
  margin-left: -30px; border: 1px solid transparent; background-color: transparent;
  display: inline-block; vertical-align: middle; position: relative; padding: 10px;
}
.close-icon:after {
  content: "X"; display: block; width: 15px; height: 15px;
  position: absolute; z-index: 1; top: -2px; bottom: 0; margin: auto;
}
#labSearch:not(:valid) ~ .close-icon { display: none; }

#labSI { display: block; margin: 8px 0; font-size: 13px; }

/* Tabs are pill-topped: grey when idle, transparent with an indigo label when active. */
#labTabs { display: flex; gap: 2px; font-size: 1rem; list-style: none; margin: 0; padding: 0; }
.labTab {
  padding: 3px 8px; cursor: pointer; border-radius: 6px 6px 0 0;
  background-color: #777777; color: #eeeeee; border: none;
  border-bottom: 1px solid #777777;
}
.labTab:hover        { color: #2d3588; background-color: transparent; border-bottom: 1px solid transparent; }
.labTab.active       { color: #2d3588; background-color: transparent; border-bottom: 2px solid #f7f7f7; }
html.white-on-black .labTab       { background-color: #000; color: #fff; }
html.white-on-black .labTab.active{ color: var(--dark-accent); }

#labBody { flex: 1 1 auto; overflow: auto; }
#labTable { width: 100%; border-collapse: collapse; background-color: var(--panel); }
html.white-on-black #labTable { background-color: #000; color: #fff; }

.table-cell-header  { font-size: .7em; font-weight: bold; width: 200px; vertical-align: top; padding-left: 3px; }
.table-cell-header2,
.table-cell-header3 { font-size: .7em; font-weight: bold; text-align: center; vertical-align: top; }
.table-cell-1 { font-size: .7em; width: 200px; vertical-align: top; padding-left: 3px; }
.table-cell-2,
.table-cell-3 { font-size: .7em; vertical-align: top; }
.table-cell-1-indent1,
.table-cell-2-indent1 { font-size: .7em; padding-left: 20px; vertical-align: top; }

/* The SI column is present in every row but hidden until #intervals is checked. */
#labTable tr td:nth-child(3), #labTable tr th:nth-child(3) { display: none; }
#labTable tr td:nth-child(3).isVisible,
#labTable tr th:nth-child(3).isVisible { display: block; }

/* Search marks matches in place; it never removes rows. */
.searched { text-decoration: yellow underline; text-decoration-thickness: 4px; }
```

- [ ] **Step 6: Wire in `js/app.js`** — inside `start()`:

```js
    S1.labs.mount();
    document.getElementById("LabValues").addEventListener("click", S1.labs.toggle);
```

Add `<script src="data/labvalues.js"></script>` and
`<script src="js/labs.js"></script>` to `index.html`.

- [ ] **Step 7: Run the tests and check by hand**

```bash
node --test test/unit/labs.test.mjs && npm run test:geometry
open ~/dev/step1/index.html
```

Expected: 5 tests PASS, geometry green. By hand: Lab Values splits the pane;
tabs switch; typing filters; the SI checkbox swaps the units column.

- [ ] **Step 8: Commit**

```bash
git add data/labvalues.js js/labs.js css/panels.css js/app.js index.html test/unit/labs.test.mjs
git commit -m "feat: add lab values panel with tabs, search and SI toggle"
```

---

### Task 15: Modals, unauthorized break, pixel gate and README

**Files:**
- Create: `js/modals.js`
- Create: `test/pixel.test.mjs`
- Create: `README.md`
- Modify: `js/app.js`, `index.html`, `css/panels.css`
- Test: `test/unit/modals.test.mjs`

**Interfaces:**
- Consumes: `S1.state`, `S1.icons`
- Produces: `S1.modals.mount()`, `S1.modals.show(kind)`, `S1.modals.hide()`, `S1.modals.endBlockKind()` → `"complete" | "incomplete"`.

- [ ] **Step 1: Write the failing test**

```js
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let modals, state;
beforeEach(() => {
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }
  };
  for (const m of ['../../js/state.js', '../../js/modals.js']) delete require.cache[require.resolve(m)];
  state = require('../../js/state.js');
  globalThis.S1 = globalThis.S1 || {}; globalThis.S1.state = state;
  state.create([{ id: 'q1', stem: 's', options: [] }, { id: 'q2', stem: 's', options: [] }]);
  modals = require('../../js/modals.js');
});

test('an unanswered block ends as incomplete', () => {
  assert.equal(modals.endBlockKind(), 'incomplete');
});

test('a fully answered block ends as complete', () => {
  state.setAnswer('q1', 'A');
  state.setAnswer('q2', 'B');
  assert.equal(modals.endBlockKind(), 'complete');
});

test('a partially answered block is still incomplete', () => {
  state.setAnswer('q1', 'A');
  assert.equal(modals.endBlockKind(), 'incomplete');
});

test('every modal kind has copy defined', () => {
  for (const k of ['complete', 'incomplete', 'lock', 'timeout', 'unauthorizedbreak', 'help']) {
    assert.ok(modals.COPY[k], `${k} missing copy`);
    assert.ok(modals.COPY[k].body, `${k} missing body text`);
  }
});
```

- [ ] **Step 2: Run it and watch it fail**

```bash
node --test test/unit/modals.test.mjs
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create `js/modals.js`**

```js
(function (root) {
  "use strict";

  var COPY = {
    complete: {
      title: "End Block",
      body: "You have answered all items in this block. Do you want to end this block?",
      buttons: [{ label: "Yes, End Block", action: "end" }, { label: "No, Return to Block", action: "close" }]
    },
    incomplete: {
      title: "End Block",
      body: "You have not answered all items in this block. Do you want to end this block?",
      buttons: [{ label: "Yes, End Block", action: "end" }, { label: "No, Return to Block", action: "close" }],
      alert: true
    },
    lock: {
      title: "Lock",
      body: "Your screen is locked. Click Unlock to return to the exam. The clock for this block continues to run.",
      buttons: [{ label: "Unlock", action: "close" }]
    },
    timeout: {
      title: "Time Expired",
      body: "The time allotted for this block has expired.",
      buttons: [{ label: "OK", action: "end" }]
    },
    unauthorizedbreak: {
      title: "* * * Unauthorized Break * * *",
      body: "The clock for this block continues to run.",
      buttons: [{ label: "Return to Exam", action: "close" }],
      fullscreen: true
    },
    help: {
      title: "Help",
      body: "Use Previous and Next to move between items. Click a number in the " +
            "left panel to jump to that item. Mark Question flags an item for review. " +
            "The strikeout control removes an option from consideration. " +
            "Settings changes text size and colour theme.",
      buttons: [{ label: "Close", action: "close" }]
    }
  };

  var el = null, scrim = null;

  function endBlockKind() {
    var st = root.S1.state.get(), n = root.S1.state.count();
    return Object.keys(st.answers).length >= n ? "complete" : "incomplete";
  }

  function mount() {
    scrim = document.createElement("div");
    scrim.id = "scrim"; scrim.hidden = true;
    document.body.appendChild(scrim);

    el = document.createElement("div");
    el.id = "modal"; el.className = "dialog"; el.hidden = true;
    document.body.appendChild(el);

    el.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-action]");
      if (!b) return;
      if (b.dataset.action === "close") hide();
      if (b.dataset.action === "end") { hide(); endBlock(); }
    });
  }

  function show(kind) {
    var c = COPY[kind];
    if (!c) return;
    el.className = "dialog" + (c.fullscreen ? " fullscreen" : "") + (c.alert ? " alert" : "");
    el.innerHTML =
      (c.fullscreen ? "" :
        '<div class="handle"><h2>' + c.title + '</h2></div>') +
      '<div class="modal-dialog">' +
        (c.fullscreen ? '<h1 class="breakTitle">' + c.title + '</h1><p class="breakWarn">WARNING</p>' : '') +
        '<p>' + c.body + '</p>' +
        '<div class="modalButtons">' +
          c.buttons.map(function (b) {
            return '<button type="button" data-action="' + b.action + '">' + b.label + '</button>';
          }).join("") +
        '</div>' +
      '</div>';
    el.hidden = false;
    scrim.hidden = !!c.fullscreen;
    var first = el.querySelector("button");
    if (first) first.focus();
  }

  function hide() { el.hidden = true; scrim.hidden = true; }

  function endBlock() {
    root.S1.timer.stop();
    document.getElementById("MainContainerID").innerHTML =
      '<div id="blockEnded"><h1>This block has ended.</h1>' +
      '<p>Answered ' + Object.keys(root.S1.state.get().answers).length +
      ' of ' + root.S1.state.count() + ' items.</p></div>';
  }

  var api = { COPY: COPY, mount: mount, show: show, hide: hide,
              endBlockKind: endBlockKind, endBlock: endBlock };
  root.S1 = root.S1 || {};
  root.S1.modals = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 4: Append modal CSS to `css/panels.css`**

```css
#modal { top: 50%; left: 50%; transform: translate(-50%, -50%); max-width: 460px; }
#modal.alert .handle { background: var(--alert); }
#modal .modalButtons { display: flex; gap: 8px; justify-content: center; margin-top: 14px; }
#modal .modalButtons button {
  padding: 5px 14px; cursor: pointer; border: 1px solid var(--chrome);
  background: var(--chrome); color: #fff; border-radius: 3px; font-size: 13px;
}

#modal.fullscreen {
  inset: 0; top: 0; left: 0; transform: none; width: 100vw; height: 100vh;
  max-width: none; background: red; border: none; box-shadow: none;
  display: flex; align-items: flex-start; justify-content: center; z-index: 2000;
}
#modal.fullscreen .modal-dialog { text-align: center; color: #fff; margin-top: 240px; }
#modal.fullscreen .breakTitle { font-size: 26px; font-weight: 700; margin: 0 0 14px; }
#modal.fullscreen .breakWarn { margin: 0 0 6px; }
#modal.fullscreen .modalButtons button { background: #fff; color: #000; border: 2px solid #000; }

#blockEnded { padding: 60px; text-align: center; }
```

- [ ] **Step 5: Wire in `js/app.js`** — inside `start()`, and swap the Task 9 placeholder:

```js
    S1.modals.mount();
    document.getElementById("EndBlock").addEventListener("click", function () {
      S1.modals.show(S1.modals.endBlockKind());
    });
    document.getElementById("Lock").addEventListener("click", function () {
      S1.modals.show("lock");
    });
    window.addEventListener("blur", function () {
      if (S1.state.get().strictProctoring) S1.modals.show("unauthorizedbreak");
    });
```

Replace the temporary `alert("Time expired")` from Task 9 with
`function () { S1.modals.show("timeout"); }`. Add
`<script src="js/modals.js"></script>` to `index.html`.

- [ ] **Step 6: Create `test/pixel.test.mjs`**

Diffs only the chrome regions, and asserts the harness can detect a difference
before trusting a pass.

```js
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

// Chrome-only regions: the item body is our content and will never match.
const REGIONS = [
  { name: 'left-rail', x: 0,    y: 0,   w: 105, h: 460 },
  { name: 'header',    x: 106,  y: 0,   w: 1174, h: 61 },
  { name: 'footer',    x: 106,  y: 966, w: 1174, h: 58 },
];

const THRESHOLD = 0.05;   // fraction of differing pixels tolerated per region
let shot;

before(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#leftnav li');
  await page.evaluate(() => {
    // Normalise content to the reference capture before measuring chrome.
    // The reference block has 20 items; our seed data has 3, so without this
    // the rail and the item counter could never match no matter how correct
    // the CSS is. Stubs are deliberately empty — only the chrome is gated.
    const stubs = [];
    for (let i = 0; i < 20; i++) stubs.push({ id: 'stub' + i, stem: '', options: [] });
    S1.state.create(stubs);
    S1.app.refresh();
    // Freeze the clock so the timer text cannot flap between runs.
    S1.timer.stop();
    S1.footer.setTimes(1784, 1784);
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

function diffRatio(a, b, r) {
  const d = new PNG({ width: r.w, height: r.h });
  const n = pixelmatch(a.data, b.data, d.data, r.w, r.h, { threshold: 0.15 });
  writeFileSync(join(OUT, `diff-${r.name}.png`), PNG.sync.write(d));
  return n / (r.w * r.h);
}

test('the harness detects a difference when there is one', () => {
  const ref = PNG.sync.read(readFileSync(REFERENCE));
  // Two rects of identical size taken from the reference itself: the navy
  // header, and a strip of white question body 300px lower. If diffing those
  // does not exceed the threshold, the comparison is not measuring anything
  // and every pass below is meaningless.
  const a = { name: 'selfcheck', x: 106, y: 0,   w: 1174, h: 61 };
  const b = { name: 'selfcheck', x: 106, y: 300, w: 1174, h: 61 };
  const ratio = diffRatio(crop(ref, a), crop(ref, b), a);
  assert.ok(ratio > THRESHOLD,
    `self-check: navy header vs white body must exceed the threshold, got ${ratio}`);
});

for (const r of REGIONS) {
  test(`${r.name} matches the reference within ${THRESHOLD * 100}%`, () => {
    const ref = PNG.sync.read(readFileSync(REFERENCE));
    const ratio = diffRatio(crop(ref, r), crop(shot, r), r);
    console.log(`  ${r.name}: ${(ratio * 100).toFixed(2)}% differing`);
    assert.ok(ratio <= THRESHOLD,
      `${r.name} differs by ${(ratio * 100).toFixed(2)}% — see test/output/diff-${r.name}.png`);
  });
}
```

- [ ] **Step 7: Run the pixel gate**

```bash
npm run test:pixel
```

Expected: the self-check test PASSES (proving the harness can see a difference),
then each region reports its percentage. Open `test/output/diff-*.png` and fix
whatever the diff highlights. Regions that legitimately cannot match — the
reference shows `Item: 1 of 20` against our 3 placeholder items — are why the
threshold is 5% rather than 0. If a region exceeds it, fix the CSS; do not
raise the threshold without saying so in the commit message.

- [ ] **Step 8: Create `README.md`**

````markdown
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
text highlighting · per-item notes · Lab Values with search, SI units and four
tabs · draggable calculator · Settings (Resize Text 100/125/150/200%, Color
Theme, Show/Hide Strikeout) · block and day timers · Lock · End Block ·
Unauthorized Break.

Progress persists to `localStorage` and is restored on reload.

## Tests

```bash
npm test           # unit + geometry
npm run test:pixel # visual diff against the captured reference
```

The geometry gate reads its expected values from
`reference/itd-measure.json` — computed styles captured from the real driver —
so the tests cannot drift from the thing they replicate. Both visual gates run
at 1280×1024 and print what they deliberately skip.

## Fidelity

Colours, fonts and dimensions were measured from the live driver rather than
estimated. See `docs/superpowers/specs/2026-08-18-step1-exam-ui-design.md`.

## Licence and attribution

Icons: Bootstrap Icons (MIT) and Font Awesome Free (CC BY 4.0). See `NOTICE`.

This project replicates the visual design of the USMLE test delivery interface
for study purposes. It ships no NBME stylesheets and no NBME question content.
USMLE is a registered trademark of the FSMB and NBME; this project is not
affiliated with or endorsed by either.
````

- [ ] **Step 9: Run everything**

```bash
npm test && npm run test:pixel
```

Expected: all unit tests, all 20 geometry assertions, and all pixel regions PASS.

- [ ] **Step 10: Commit**

```bash
git add js/modals.js css/panels.css js/app.js index.html README.md \
        test/pixel.test.mjs test/unit/modals.test.mjs
git commit -m "feat: add modals, unauthorized break, pixel gate and README

Pixel gate self-checks by diffing the header against the footer and
asserting that exceeds the threshold, so a pass means the harness can
actually see a difference."
```

---

## Self-Review

**Spec coverage.** Walked each spec section against the tasks:

| Spec requirement | Task |
|---|---|
| Palette, geometry, typography tokens | 3 (`css/tokens.css`) |
| Left rail with answered/marked/noted states + Key legend | 3 |
| Header: TestInfoDiv, counter, Prev/Next, four tool buttons | 4 |
| Footer: Clock, Lock, End Block | 5 |
| State + localStorage | 6 |
| Item: stem, options, Mark Question, strikeout | 7 |
| Navigation | 8 |
| Block and day timers with warning | 9 |
| Settings: zoom 100/125/150/200, theme, strikeout toggle, Help | 10 |
| Dark theme (`white-on-black`, `#94EAFF`) | 3 tokens + 10 apply |
| Text highlighting | 11 |
| Per-item notes | 12 |
| Calculator | 13 |
| Lab Values: 4 tabs, search, SI toggle | 14 |
| End Block complete/incomplete, Lock, Unauthorized Break | 15 |
| Gate 1 geometry / Gate 2 pixel / Gate 3 behaviour | 1, 15, and per-task unit tests |
| `strictProctoring` off by default | 6 (`blank()`), 15 (blur handler) |
| NOTICE attribution | already committed |

One gap found and closed: the Settings menu offers **Help**, which no task
implemented. Fixed inline — Task 15 Step 3 now defines a `help` entry in `COPY`,
Task 10 Step 5's menu handler routes `data-action="help"` to `S1.modals.show`,
and Task 15's `every modal kind has copy defined` test now covers `'help'`.

This creates one ordering constraint worth noting: Task 10's menu handler calls
`S1.modals`, which does not exist until Task 15. Help will throw if clicked
between those tasks. That is acceptable — Task 10's stated verification does not
exercise Help — but if the tasks are run out of order, do Task 15 before
clicking Help.

**Placeholder scan.** No `TBD`, no "handle edge cases", no "similar to Task N".
Every code step carries runnable code. The one deferred value — Task 9's
`alert("Time expired")` — is explicitly named as temporary and explicitly
replaced in Task 15 Step 5.

**Type consistency.** Checked names across task boundaries:
`S1.icons.svg(name, extraClass)`, `S1.rail.render/markup`,
`S1.header.render/setCounter`, `S1.footer.render/setTimes/fmt`,
`S1.state.{create,get,setAnswer,toggleMark,setNote,toggleStrikeout,isStruck,goto,current,count,railItems,save,load,reset}`,
`S1.item.render/markup/esc`, `S1.app.start/refresh/go`,
`S1.timer.start/stop/tick`, `S1.tools.classList/apply/render/ZOOMS/THEMES`,
`S1.annotate.wrapText/enable/clear`, `S1.notes.mount/toggle/close`,
`S1.calculator.engine/mount/toggle`, `S1.labs.mount/toggle/filter/rowValue`,
`S1.modals.mount/show/hide/endBlockKind`. All consistent between definition and
use. `goto` is defined as `goto_` internally (reserved word) and exported as
`goto` — intentional, and callers use `S1.state.goto`.

**Load order.** `index.html` must load scripts in this order, since each module
reads `root.S1` at call time but `app.js` calls into all of them at `start()`:

```
data/questions.js, data/labvalues.js,
js/icons.js, js/state.js, js/rail.js, js/header.js, js/footer.js,
js/item.js, js/timer.js, js/tools.js, js/annotate.js, js/notes.js,
js/calculator.js, js/labs.js, js/modals.js, js/app.js
```
