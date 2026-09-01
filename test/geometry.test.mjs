import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { CHROME_SELECTORS, EXCLUDED } from './manifest.js';
import { installApiStub } from './api-stub.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const reference = JSON.parse(readFileSync(join(root, 'reference/itd-measure.json'), 'utf8'));

let browser, page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
  await installApiStub(page);
  await page.goto('file://' + join(root, 'index.html'));
  // The app opens on the launcher (js/launcher.js) now, so a block has to be
  // started before the exam shell exists to measure. 40 items is the size
  // every reference capture in reference/ was taken against.
  await page.waitForSelector('#beginBlock', { timeout: 5000 });
  await page.evaluate(() => S1.app.begin(40));
  // Best-effort settle wait for JS-rendered content (rail items are rendered
  // by inline script once app.js exists). Bounded and non-fatal: on a DOM
  // that never gets a #leftnav li (e.g. the empty Task 1 stub), this must
  // not throw out of `before` and mask every test behind one hook timeout.
  // Each test's own `not present in our DOM` assertion is the honest signal.
  await page.waitForSelector('#leftnav li', { timeout: 2000 }).catch(() => {});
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
      const out = { w: Math.round(r.width), h: Math.round(r.height),
                     x: Math.round(r.x), y: Math.round(r.y) };
      for (const p of ['background-color','color','font-family','font-size','font-weight',
                       'border','padding','box-shadow','text-align','opacity']) {
        out[p] = cs.getPropertyValue(p);
      }
      return out;
    }, selector);

    assert.ok(actual, `${selector} not present in our DOM`);

    // tol is per-selector-row, but a single number would apply the same
    // slack to every numeric prop on that row (w, h, x, y alike) — which is
    // how a w:1 tolerance meant only for a scrollbar-width rounding error
    // quietly loosened the footer's y assertion too. Accept tol as either a
    // plain number (existing behaviour, unchanged) or an object keyed by
    // prop, so a per-prop exception doesn't have to loosen its neighbors.
    const tolFor = (p) => (typeof tol === 'object' && tol !== null) ? (tol[p] ?? 0) : tol;

    for (const p of props) {
      if (p === 'w' || p === 'h' || p === 'x' || p === 'y') {
        const want = expected._rect[p], got = actual[p], t = tolFor(p);
        assert.ok(Math.abs(got - want) <= t,
          `${selector} ${p}: expected ${want}±${t}, got ${got}`);
      } else {
        assert.equal(actual[p], expected[p],
          `${selector} ${p}: expected "${expected[p]}", got "${actual[p]}"`);
      }
    }
  });
}

test('every reference selector is either gated or explicitly excluded', () => {
  const gated = new Set(CHROME_SELECTORS.map(s => s.selector));
  const skipped = new Set(EXCLUDED.map(s => s.selector));
  const unaccounted = Object.keys(reference).filter(
    (k) => !gated.has(k) && !skipped.has(k));
  assert.deepEqual(unaccounted, [],
    `unaccounted reference selectors (gate them or add them to EXCLUDED with a reason): ${unaccounted.join(', ')}`);
});
