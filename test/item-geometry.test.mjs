// Item-body geometry gate.
//
// Everything else in test/ measures the SHELL. test/geometry.test.mjs reads
// reference/itd-measure.json, which captures 38 shell selectors and not one
// element inside the item; test/pixel.test.mjs says so in its own comment
// ("only the chrome (rail/header/footer) is gated, never the item body").
// So the question block -- the thing this project is named for -- had no
// geometry assertion at all. This file is that assertion.
//
// ---------------------------------------------------------------------------
// The rule being gated
// ---------------------------------------------------------------------------
//
// reference/itd-item-frame.txt:2557-2560 -- the driver's own item stylesheet:
//
//   html:not(.nsas).zoom100 .ITSStemText, .optionOutline, ... {max-width:56vw}
//   html:not(.nsas).zoom125 ...                              {max-width:66vw}
//   html:not(.nsas).zoom150 ...                              {max-width:80vw}
//   html:not(.nsas).zoom200 ...                              {max-width:98vw}
//
// That is the UNCONDITIONAL cap. The narrower 45%/50vw column comes from
// reference/itd-item-frame.txt:2648,2652:
//
//   html.hasViewer:not(.hasGallery) .ITSStemLeft {max-width:50vw}
//   html.hasViewer:not(.hasGallery).zoom100 .ITSStemLeft {float:left;
//                                            width:45%; margin-right:10%}
//
// -- gated on `html.hasViewer`, i.e. items that carry a media viewer. Before
// this gate existed, css/item.css applied the .ITSStemLeft number to EVERY
// item, including the text-only items the app actually ships.
//
// ---------------------------------------------------------------------------
// Where the pixel numbers come from
// ---------------------------------------------------------------------------
//
// `vw` inside the item resolves against the item IFRAME, not the window.
// reference/itd-measure.json's `iframe#ElementDisplayFrame` measures
// 1169.47px wide, so 1vw = 11.6947px. We render inline with no iframe, so
// css/tokens.css carries that as --item-vw and the widths are calc()'d off
// it; this gate asserts the resulting on-screen width.
//
// HASVIEWER_STEM_PX is not from the stylesheet -- it is measured off
// reference/step1-new-03.png, and it is what settles `width:45%` vs
// `max-width:50vw` (584.7px), which the stylesheet alone cannot settle
// because both rules apply. Method: reference/step1-new-labs.png shows the
// same item with the exhibit stacked ABOVE the stem, so the stem is fully
// legible there and the item's exact text can be read off it. Feeding that
// exact string to a wrapper at swept widths, the only widths that reproduce
// step1-new-03.png's six line-start words (A / stiffness / because /
// examination / which / patient?) are 506.1-528.2px. 50vw = 584.7px is
// outside that interval; 45% of the item body's content box is inside it.
// Re-derive with: render the stem string at 12pt in --font-item and sweep.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const ITEM_VW = 1169.47 / 100;          // reference/itd-measure.json
// The driver's body carries `MARGIN: 20px` (reference/itd-item-frame.txt:16),
// so the widest a width:auto block can be is 1169.47 - 40.
const DRIVER_CONTENT_PX = 1169.47 - 40;
// reference/itd-item-frame.txt:2557-2560. `binds` is not a style choice: a
// cap only decides a width:auto block's width when it is NARROWER than the
// space available. 98vw = 1146.1px is wider than the driver's own 1129.5px
// content box, so at zoom200 the driver renders a full-width column and the
// 98vw cap never takes effect. Asserting 1146.1px there would be asserting a
// width the driver does not produce either.
const ZOOM_LADDER = [
  { cls: 'zoom100', vw: 56 },
  { cls: 'zoom125', vw: 66 },
  { cls: 'zoom150', vw: 80 },
  { cls: 'zoom200', vw: 98 },
].map((r) => ({ ...r, binds: r.vw * ITEM_VW < DRIVER_CONTENT_PX }));
const HASVIEWER_STEM_PX = { lo: 506.1, hi: 528.2 };   // reference/step1-new-03.png

// The flush-right-edge assertion is only meaningful when the options box
// actually REACHES its cap; .optionOutline is display:inline-block, so an
// item with short options is shrink-to-fit and its right edge says nothing
// about the cap. That must not depend on which item data/questions.js
// happens to ship first — it did once, and swapping the first question broke
// the test. This fixture reaches the cap by construction.
const WIDE_TEXT_Q = {
  id: 'gate-text',
  stem: 'A 58-year-old man comes to the office because of progressive exertional '
      + 'shortness of breath and a dry cough for the past 8 months. He worked for '
      + '22 years applying pipe insulation at a shipyard and retired 15 years ago.',
  options: [
    { label: 'A', text: 'Clonal proliferation of malignant mesenchymal spindle cells within the pleura' },
    { label: 'B', text: 'Deposition of immune complexes along the alveolar-capillary basement membrane' },
    { label: 'C', text: 'Formation of non-caseating granulomas with multinucleated giant cells' },
    { label: 'D', text: 'Neutrophil-predominant infiltration of small airway walls with mucus plugging' },
    { label: 'E', text: 'Progressive interstitial fibrosis following chronic mineral fiber deposition' },
  ],
};

const MEDIA_Q = {
  id: 'gate-media',
  stem: 'A 53-year-old woman comes to the office because of a 6-year history '
      + 'of stiffness and pain of her hands.',
  options: [{ label: 'A', text: 'Anti-citrullinated peptide antibody' },
            { label: 'B', text: 'Antimitochondrial antibody assay' }],
  // 1x1 transparent GIF: this gate measures the COLUMN, not the picture, and
  // a data: URI keeps the fixture out of the repo and off the network.
  media: { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
           alt: 'gate fixture' },
};

let browser, page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await installApiStub(page);
  await page.goto('file://' + join(root, 'index.html'));
  await page.waitForSelector('#beginBlock', { timeout: 5000 });
  // The app now opens on the launcher (js/launcher.js), so this gate has to
  // start a block before there is an item to measure. 40 items keeps the
  // shipped bank's full mix on screen, which is what every reference capture
  // this file cites was taken against.
  await page.evaluate(() => S1.app.begin(40));
  await page.waitForSelector('.ITSStemText', { timeout: 5000 });
});

after(async () => { await browser.close(); });

// Every test starts from the shipped text-only item at zoom100. Without this,
// the hasViewer test would leave `html.hasViewer` set and silently relax the
// text-only assertions that run after it.
beforeEach(async () => {
  await page.evaluate(() => {
    document.documentElement.className = 'default zoom100';
    S1.app.refresh();
  });
  // Cheap insurance: every assertion below measures the item, so a screen
  // switch would turn real failures into null-dereferences that read as
  // harness breakage rather than as the regression they are.
  assert.equal(await page.evaluate(() => document.getElementById('mainUI').hidden), false,
    'the exam screen must be up for any of these measurements to mean anything');
});

const rectOf = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { w: r.width, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
           maxWidth: getComputedStyle(el).maxWidth };
}, sel);

const renderItem = (q) => page.evaluate((item) => {
  S1.item.render(document.getElementById('itemBody'), item,
    { struck: [], strikeoutVisible: true });
}, q);
const renderMedia = () => renderItem(MEDIA_Q);

test('a text-only item is NOT given the media column: no .ITSStemLeft, no html.hasViewer', async () => {
  const seen = await page.evaluate(() => ({
    stemLeft: !!document.querySelector('.ITSStemLeft'),
    stemRight: !!document.querySelector('.ITSStemRight'),
    hasViewer: document.documentElement.classList.contains('hasViewer'),
  }));
  assert.equal(seen.stemLeft, false, '.ITSStemLeft is a hasViewer-only element');
  assert.equal(seen.stemRight, false, '.ITSStemRight is a hasViewer-only element');
  assert.equal(seen.hasViewer, false, 'html.hasViewer must be off for a text-only item');
});

test('.ITSStemText and .optionOutline share one cap at zoom100 (56vw = 654.9px)', async () => {
  const stem = await rectOf('.ITSStemText');
  const opts = await rectOf('.optionOutline');
  const want = 56 * ITEM_VW;

  assert.ok(Math.abs(stem.w - want) < 1,
    `.ITSStemText renders ${stem.w.toFixed(1)}px, driver's 56vw is ${want.toFixed(1)}px`);
  assert.ok(Math.abs(parseFloat(opts.maxWidth) - want) < 1,
    `.optionOutline max-width is ${opts.maxWidth}, driver's 56vw is ${want.toFixed(1)}px`);
});

// The two are ONE rule in the driver (:2557 lists both selectors), so on a
// text-only item their right edges coincide. That flush edge is the most
// visible consequence of the rule and the one a reader checks by eye, so it
// gets its own assertion rather than being implied by the two caps above.
test('stem and options share a flush right edge on a text-only item', async () => {
  await renderItem(WIDE_TEXT_Q);
  const stem = await rectOf('.ITSStemText');
  const opts = await rectOf('.optionOutline');
  assert.ok(opts.w > 0.9 * stem.w,
    `fixture too weak: .optionOutline is only ${opts.w.toFixed(1)}px against a ` +
    `${stem.w.toFixed(1)}px cap, so it is shrink-to-fit and never tests the edge`);
  assert.ok(Math.abs(stem.right - opts.right) < 1,
    `right edges differ: stem ${stem.right.toFixed(1)}px vs options ${opts.right.toFixed(1)}px`);
});

for (const { cls, vw, binds } of ZOOM_LADDER) {
  const want = vw * ITEM_VW;

  if (binds) {
    test(`${cls} widens the column to ${vw}vw (${want.toFixed(1)}px on screen)`, async () => {
      await page.evaluate((c) => {
        document.documentElement.className = 'default ' + c;
        S1.app.refresh();
      }, cls);
      const stem = await rectOf('.ITSStemText');
      assert.ok(Math.abs(stem.w - want) < 1.5,
        `${cls}: .ITSStemText renders ${stem.w.toFixed(1)}px on screen, driver's ` +
        `${vw}vw is ${want.toFixed(1)}px`);
    });
  } else {
    test(`${cls}'s ${vw}vw cap is inert in the driver too, so the column runs full width`, async () => {
      assert.ok(want > DRIVER_CONTENT_PX,
        `this test only applies to a cap the driver cannot reach; ${vw}vw = ` +
        `${want.toFixed(1)}px fits in ${DRIVER_CONTENT_PX.toFixed(1)}px, so gate it as a real width`);
      await page.evaluate((c) => {
        document.documentElement.className = 'default ' + c;
        S1.app.refresh();
      }, cls);
      const stem = await rectOf('.ITSStemText');
      const avail = await page.evaluate(() => {
        // Visual width available to a width:auto child of #itemBody, measured
        // with a probe rather than computed. #itemBody's padding is inside
        // its own `zoom`, so subtracting the computed padding from the
        // on-screen rect mixes zoomed and unzoomed pixels: at zoom200 that
        // arithmetic was 15px out the moment the body had any side padding.
        const b = document.getElementById('itemBody');
        const probe = document.createElement('div');
        b.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return w;
      });
      assert.ok(Math.abs(stem.w - avail) < 1.5,
        `${cls}: the cap is inert, so .ITSStemText should fill its ${avail.toFixed(1)}px ` +
        `content box; it renders ${stem.w.toFixed(1)}px`);
      assert.ok(stem.w < want,
        `${cls}: ${stem.w.toFixed(1)}px must be under the inert ${want.toFixed(1)}px cap`);
    });
  }
}

// Guard against a ladder that is really one number: if every rung produced the
// same width, each assertion above could still pass under a loose tolerance.
test('the four zoom rungs are four DIFFERENT widths, strictly increasing', async () => {
  const widths = [];
  for (const { cls } of ZOOM_LADDER) {
    await page.evaluate((c) => {
      document.documentElement.className = 'default ' + c;
      S1.app.refresh();
    }, cls);
    widths.push((await rectOf('.ITSStemText')).w);
  }
  for (let i = 1; i < widths.length; i++) {
    assert.ok(widths[i] - widths[i - 1] > 50,
      `rung ${i} (${widths[i].toFixed(1)}px) must be well clear of rung ${i - 1} ` +
      `(${widths[i - 1].toFixed(1)}px) — got ${(widths[i] - widths[i - 1]).toFixed(1)}px`);
  }
});

// 22px, not the driver's 20px body margin alone: the captures put the frame's
// content 2px further in than reference/itd-measure.json's iframe rect plus
// that margin (Mark Question's checkbox is at x=129 in step1-new-03.png and
// step1-new-labs.png, where 106 + 20 + its own 1px border, 6px padding and
// 4px margin less the container's -10px gives 127). See #itemBody in
// css/item.css.
test('the item body keeps the captured 22px visual inset at every zoom rung', async () => {
  for (const { cls } of ZOOM_LADDER) {
    const inset = await page.evaluate((c) => {
      document.documentElement.className = 'default ' + c;
      S1.app.refresh();
      const pane = document.getElementById('itemPane').getBoundingClientRect();
      const body = document.getElementById('itemBody').getBoundingClientRect();
      return { left: body.left - pane.left, top: body.top - pane.top };
    }, cls);
    assert.ok(Math.abs(inset.left - 22) < 0.5,
      `${cls}: item inset is ${inset.left.toFixed(1)}px from the left; the captures show 22px`);
    assert.ok(Math.abs(inset.top - 22) < 0.5,
      `${cls}: item inset is ${inset.top.toFixed(1)}px from the top; the captures show 22px`);
  }
});

test('a media item DOES take the .ITSStemLeft column, and sets html.hasViewer', async () => {
  await renderMedia();

  const seen = await page.evaluate(() => ({
    stemLeft: !!document.querySelector('.ITSStemLeft'),
    stemRight: !!document.querySelector('.ITSStemRight'),
    hasViewer: document.documentElement.classList.contains('hasViewer'),
  }));
  assert.equal(seen.hasViewer, true, 'html.hasViewer must be on for a media item');
  assert.equal(seen.stemLeft, true, '.ITSStemLeft must wrap the stem when there is media');
  assert.equal(seen.stemRight, true, '.ITSStemRight must hold the media');

  const left = await rectOf('.ITSStemLeft');
  assert.ok(left.w >= HASVIEWER_STEM_PX.lo && left.w <= HASVIEWER_STEM_PX.hi,
    `.ITSStemLeft renders ${left.w.toFixed(1)}px; reference/step1-new-03.png's own ` +
    `line breaks put the driver's column in [${HASVIEWER_STEM_PX.lo}, ` +
    `${HASVIEWER_STEM_PX.hi}]px (50vw = ${(50 * ITEM_VW).toFixed(1)}px is outside it)`);
});

test('the media column is narrower than the text-only column — the branch changes something', async () => {
  const textOnly = (await rectOf('.ITSStemText')).w;
  await renderMedia();
  const withMedia = (await rectOf('.ITSStemLeft')).w;
  assert.ok(textOnly - withMedia > 100,
    `text-only ${textOnly.toFixed(1)}px vs media ${withMedia.toFixed(1)}px — the ` +
    `hasViewer branch is inert if these are the same`);
});

// The `no .ITSStemLeft, no html.hasViewer` test above cannot see a render()
// that only ever ADDS the class: beforeEach resets html.className itself, so
// the class would be gone for reasons that have nothing to do with the code
// under test. This one navigates media -> text-only and never touches
// className, so only render() can clear it.
test('navigating off a media item takes html.hasViewer back off', async () => {
  await renderMedia();
  assert.equal(await page.evaluate(() =>
    document.documentElement.classList.contains('hasViewer')), true, 'setup: class must be on');

  await page.evaluate(() => S1.app.refresh());   // back to the shipped text-only item
  const after = await page.evaluate(() => ({
    hasViewer: document.documentElement.classList.contains('hasViewer'),
    stemLeft: !!document.querySelector('.ITSStemLeft'),
    stemWidth: document.querySelector('.ITSStemText').getBoundingClientRect().width,
  }));
  assert.equal(after.hasViewer, false, 'html.hasViewer is stale after leaving a media item');
  assert.equal(after.stemLeft, false, '.ITSStemLeft is stale after leaving a media item');
  assert.ok(Math.abs(after.stemWidth - 56 * ITEM_VW) < 1,
    `the text-only column did not come back: ${after.stemWidth.toFixed(1)}px`);
});

// The first cut of this file asserted only the two COLUMN WIDTHS, and passed
// on a layout where the float shoved Mark Question to its right, dropped the
// exhibit below the stem, and floated the options box up beside the exhibit.
// Every width was correct and the screen was wrong. Widths are not a layout.
test('the exhibit sits BESIDE the stem, not under it', async () => {
  await renderMedia();
  const left = await rectOf('.ITSStemLeft');
  const right = await rectOf('.ITSStemRight');
  assert.ok(right.left >= left.right,
    `.ITSStemRight starts at x=${right.left.toFixed(1)}, which is left of the stem's ` +
    `right edge (${left.right.toFixed(1)}) — the two columns overlap`);
  assert.ok(Math.abs(right.top - left.top) < 5,
    `.ITSStemRight top ${right.top.toFixed(1)} vs .ITSStemLeft top ${left.top.toFixed(1)} — ` +
    `they must start on the same row, not stack`);
});

test('Mark Question stays above the row, while media-item options remain in the left column', async () => {
  await renderMedia();
  const mark = await rectOf('.markBtnContainer');
  const left = await rectOf('.ITSStemLeft');
  const right = await rectOf('.ITSStemRight');
  const opts = await rectOf('.optionOutline');

  assert.ok(mark.left < left.right && mark.bottom <= left.top + 1,
    `Mark Question is at x=${mark.left.toFixed(1)} y=${mark.top.toFixed(1)}; it must stay ` +
    `at the top left, above the stem — a float that shoves it sideways is the bug`);
  assert.ok(opts.top > (await rectOf('.ITSStemText')).bottom,
    `.optionOutline starts at y=${opts.top.toFixed(1)} and must follow the stem inside ITSStemLeft`);
  assert.ok(opts.right <= right.left + 1,
    `.optionOutline right ${opts.right.toFixed(1)} must stay left of exhibit x=${right.left.toFixed(1)}`);
});

// Mark Question draws no ring, ever.
//
// reference/itd-item-frame.txt:2109-2131 declares .markBtnContainer twice.
// The second declaration carries !important on both properties:
//
//   .markBtnContainer{ border: 1px solid transparent !important;
//                      outline: none !important; }
//   .markBtnContainer:hover{outline: 1px solid;}
//   .markBtnContainer:focus{ border: 1px dotted; border-radius: 5px;}
//
// An !important author declaration beats a normal one at any specificity, so
// the two rules under it are inert and the driver never draws a hover ring or
// a focus box. This build had dropped the !important pair AND widened :focus
// to :focus-within — which also matches when the checkbox inside is focused,
// i.e. on every click — so a dotted box appeared on click and stayed.
//
// The assertions are on the COMPUTED style in each state, not on the presence
// of a rule: carrying the driver's inert rules verbatim is deliberate, and a
// test that checked the stylesheet text would fail on the faithful thing.
const NO_RING = [
  ['idle', async () => {}],
  ['the checkbox focused (a plain click)', async () => { await page.click('#markBtn'); }],
  ['hovered', async () => { await page.hover('.markBtnContainer'); }],
];

for (const [state, act] of NO_RING) {
  test(`Mark Question shows no border or outline with ${state}`, async () => {
    await act();
    const cs = await page.evaluate(() => {
      const c = document.querySelector('.markBtnContainer');
      const s = getComputedStyle(c);
      return { borderStyle: s.borderTopStyle, borderColor: s.borderTopColor,
               outlineStyle: s.outlineStyle,
               focus: c.matches(':focus'), focusWithin: c.matches(':focus-within') };
    });
    const transparent = cs.borderStyle === 'none' ||
      /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)|transparent/.test(cs.borderColor);
    assert.ok(transparent,
      `${state}: border is ${cs.borderStyle} ${cs.borderColor} — the driver's ` +
      `!important transparent border means no visible box here`);
    assert.equal(cs.outlineStyle, 'none',
      `${state}: outline-style is ${cs.outlineStyle} — the driver's !important ` +
      `outline:none means no ring here`);
  });
}

// The click case is the one the user hit, and it only tests anything if the
// click really does put focus inside the container.
test('setup check: clicking the checkbox does put focus inside Mark Question', async () => {
  await page.click('#markBtn');
  const inside = await page.evaluate(() =>
    document.querySelector('.markBtnContainer').matches(':focus-within'));
  assert.equal(inside, true,
    'if a click no longer focuses the checkbox, the no-ring test above proves nothing');
});

test('Mark Question exposes only the native checkbox as a keyboard stop', async () => {
  const focus = await page.evaluate(() => {
    const container = document.querySelector('.markBtnContainer');
    const checkbox = document.getElementById('markBtn');
    container.focus();
    const containerTookFocus = document.activeElement === container;
    checkbox.focus();
    return {
      containerTabIndex: container.tabIndex,
      checkboxTabIndex: checkbox.tabIndex,
      containerTookFocus,
      checkboxTookFocus: document.activeElement === checkbox,
    };
  });
  assert.equal(focus.containerTabIndex, -1, 'the visual wrapper must not duplicate the checkbox tab stop');
  assert.equal(focus.containerTookFocus, false);
  assert.equal(focus.checkboxTabIndex, 0);
  assert.equal(focus.checkboxTookFocus, true);
});

// The captured driver puts the flag and text inside a label and advertises
// that whole visible control with the hand cursor. Keep the affordance and
// the native label behavior together.
test('the whole visible Mark Question label has the hand cursor', async () => {
  const cur = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).cursor : null;
    };
    return {
      checkbox: pick('.markBtnContainer .markBtn'),
      text: pick('.markBtnContainer span'),
      flag: pick('.markBtnContainer svg'),
      container: pick('.markBtnContainer'),
    };
  });
  assert.equal(cur.checkbox, 'pointer');
  assert.equal(cur.text, 'pointer');
  assert.equal(cur.flag, 'pointer');
  assert.equal(cur.container, 'pointer');
});

test('clicking the Mark Question text toggles its checkbox', async () => {
  const before = await page.isChecked('#markBtn');
  await page.click('.markBtnLabel span');
  assert.equal(await page.isChecked('#markBtn'), !before,
    'the visible label must operate the checkbox, not only look clickable');
});

test('right-clicking an answer dispatches strikeout even when the visible strikeout column is hidden', async () => {
  const seen = await page.evaluate((q) => {
    const body = document.getElementById('itemBody');
    S1.item.render(body, q, { struck: [], strikeoutVisible: false });
    window.__rightClickStrike = null;
    body.addEventListener('s1:strike', (event) => { window.__rightClickStrike = event.detail; }, { once: true });
    return body.querySelectorAll('.strikeout-btn').length;
  }, WIDE_TEXT_Q);
  assert.equal(seen, 0, 'setup: the optional visible buttons must really be hidden');
  await page.click('.its-item-tr[data-letter="B"] .ITSMCOptionACCLabel', { button: 'right' });
  assert.deepEqual(await page.evaluate(() => window.__rightClickStrike),
    { id: WIDE_TEXT_Q.id, letter: 'B' });
});

test('letter keys select any matching answer, including F and beyond A–E', async () => {
  const sixOption = {
    ...WIDE_TEXT_Q,
    id: 'six-option',
    options: [...WIDE_TEXT_Q.options, { label: 'F', text: 'A sixth valid response option' }],
  };
  await renderItem(sixOption);
  await page.focus('.ITSMCOptionMarker[value="A"]');
  await page.keyboard.press('f');
  assert.equal(await page.isChecked('.ITSMCOptionMarker[value="F"]'), true);
  assert.equal(await page.evaluate(() => S1.state.get().answers['six-option']), 'F');
});

test('the media gallery supports invert, contrast, full-screen zoom, close, and Escape', async () => {
  await renderMedia();
  assert.equal(await page.isVisible('.s1-media-viewer'), true);

  await page.click('[data-media-action="invert"]');
  assert.match(await page.getAttribute('[data-media-action="invert"]', 'aria-pressed'), /true/);
  assert.match(await page.$eval('.s1-media-image', (image) => image.style.filter), /invert\(1\)/);

  await page.click('[data-media-action="contrast"]');
  assert.equal(await page.isVisible('.s1-media-contrast-popover'), true);
  await page.$eval('[data-media-contrast]', (slider) => {
    slider.value = '150';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.match(await page.$eval('.s1-media-image', (image) => image.style.filter), /contrast\(150%\)/);

  await page.click('[data-media-action="zoom"]');
  assert.equal(await page.$eval('.s1-media-viewer', (viewer) =>
    viewer.classList.contains('s1-media-viewer--fullscreen')), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('.s1-media-viewer'), false);
  assert.equal(await page.isVisible('.s1-media-open'), true);
  await page.click('.s1-media-open');
  assert.equal(await page.isVisible('.s1-media-viewer'), true);
});

test('at enlarged text sizes the exhibit is above the stem', async () => {
  await page.evaluate((item) => {
    document.documentElement.className = 'default zoom125';
    S1.item.render(document.getElementById('itemBody'), item,
      { struck: [], strikeoutVisible: true });
  }, MEDIA_Q);
  const left = await rectOf('.ITSStemLeft');
  const right = await rectOf('.ITSStemRight');
  assert.ok(right.bottom <= left.top + 1,
    `exhibit bottom ${right.bottom.toFixed(1)} must be above stem top ${left.top.toFixed(1)}`);
});

test('highlights serialize as safe text offsets and restore after an item rerender', async () => {
  const result = await page.evaluate((q) => {
    const body = document.getElementById('itemBody');
    S1.item.render(body, q, { struck: [], strikeoutVisible: true });
    const text = body.querySelector('.ITSStemText p').firstChild;
    const range = document.createRange();
    range.setStart(text, 2);
    range.setEnd(text, 16);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    body.querySelector('.ITSStemText p').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    const records = S1.annotate.serialize(body);
    const highlighted = body.querySelector('.itdhilite').textContent;
    S1.item.render(body, q, { struck: [], strikeoutVisible: true, highlights: records });
    return {
      records,
      highlighted,
      restored: body.querySelector('.itdhilite') && body.querySelector('.itdhilite').textContent,
    };
  }, WIDE_TEXT_Q);
  assert.equal(result.records.length, 1);
  assert.deepEqual(Object.keys(result.records[0]).sort(), ['end', 'root', 'start']);
  assert.equal(result.records[0].root, 'stem');
  assert.equal(result.restored, result.highlighted);
});

// An option-table item (Step 1's "which set of changes" format) draws its
// column headings in a row built to the same structure as an option row, so
// each heading sits over its column. That only holds while optionHeaderRow
// and optionRow in js/item.js stay in step: the inter-cell "\n" joins and the
// strikeout cell's place inside .label-box both move the cells sideways.
for (const strikeoutVisible of [true, false]) {
  test(`option-table headings sit over their columns (strikeout ${strikeoutVisible ? 'on' : 'off'})`, async () => {
    const cols = await page.evaluate((visible) => {
      const q = {
        id: 'gate-table', stem: 'Which of the following sets of changes is most likely?',
        optionHeaders: ['Calcium', 'Phosphate', 'Parathyroid Hormone'],
        options: [
          { label: 'A', text: 'Decreased, Increased, Increased', cells: ['Decreased', 'Increased', 'Increased'] },
          { label: 'B', text: 'Increased, Decreased, Increased', cells: ['Increased', 'Decreased', 'Increased'] },
        ],
      };
      S1.item.render(document.getElementById('itemBody'), q, { struck: [], strikeoutVisible: visible });
      const lefts = (row) => [...row.querySelectorAll('.s1-option-cell')]
        .map((el) => el.getBoundingClientRect().left);
      const rows = [...document.querySelectorAll('#itemBody .ITSMCOptionTable')];
      return rows.map(lefts);
    }, strikeoutVisible);
    assert.equal(cols.length, 3, 'one heading row and two option rows');
    const [head, ...options] = cols;
    assert.equal(head.length, 3);
    for (const row of options) {
      row.forEach((left, i) => assert.ok(Math.abs(left - head[i]) < 0.5,
        `column ${i + 1}: heading at ${head[i].toFixed(2)}px, option cell at ${left.toFixed(2)}px`));
    }
  });
}

test('Study highlights retain exact quotes and their original cells, survive rerender, and disappear on removal', async () => {
  const evidence = await page.evaluate(() => {
    const body = document.getElementById('itemBody');
    const item = { id: 'reasoning', stem: 'fallback', stemBlocks: [
      { type: 'paragraph', content: ['same ', { text: 'word', bold: true }] },
      { type: 'paragraph', text: 'same word' },
      { type: 'table', headers: ['Condition', 'Value'], rows: [['Baseline', 'same word']] },
    ], optionHeaders: ['Change', 'Result'], options: [{ label: 'A', cells: ['No change', 'same word'] }] };
    const render = highlights => S1.item.render(body, item, { accountReasoning: true, highlights });
    const leaf = root => body.querySelector('[data-reasoning-root="' + root + '"]');
    const select = (from, start, to, end) => {
      const range = document.createRange(), selection = window.getSelection();
      range.setStart(from, start); range.setEnd(to, end);
      selection.removeAllRanges(); selection.addRange(range);
      to.parentElement.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    };
    render([]);
    const first = leaf('stem:0'), second = leaf('stem:1');
    select(first.firstChild, 2, second.firstChild, 4);
    const cell = leaf('stem:2:cell:0:1'), answer = leaf('option:A:cell:1');
    select(cell.firstChild, 5, cell.firstChild, 9);
    select(answer.firstChild, 5, answer.firstChild, 9);
    const records = S1.annotate.serialize(body);
    render(records);
    const after = S1.annotate.serialize(body);
    leaf('stem:0').querySelector('.itdhilite').dispatchEvent(new MouseEvent('mouseup', { bubbles:true }));
    const remaining = S1.annotate.serialize(body);
    item.stemBlocks[2].rows[0][1] = 'same unit';
    render(records);
    return { records, after, remaining, staleCellMarked: !!leaf('stem:2:cell:0:1').querySelector('.itdhilite') };
  });
  assert.deepEqual(evidence.records, [
    { root: 'stem:0', start: 2, end: 9, quote: 'me word' },
    { root: 'stem:1', start: 0, end: 4, quote: 'same' },
    { root: 'stem:2:cell:0:1', start: 5, end: 9, quote: 'word' },
    { root: 'option:A:cell:1', start: 5, end: 9, quote: 'word' },
  ]);
  assert.deepEqual(evidence.after, evidence.records);
  assert.deepEqual(evidence.remaining, evidence.records.slice(1));
  assert.equal(evidence.staleCellMarked, false);
});
