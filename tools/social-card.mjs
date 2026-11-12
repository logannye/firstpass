// Renders the card a shared link shows: app/opengraph-image.png (and the same
// picture as app/twitter-image.png). Next serves both and writes the meta
// tags for them (file convention: opengraph-image / twitter-image).
//
//   npm run dev                      # in one terminal
//   node tools/social-card.mjs       # in another; BASE_URL=... to point elsewhere
//
// The card is a photograph of the site, not a second design. It is composed
// inside the running landing page, so the headline is set in the page's own
// self-hosted Spectral and the exam screen on it is the page's own working
// sample (components/site/ExamPreview), moved into the frame. Its words are
// the positioning's own (lib/site/positioning.ts): the headline, read off the
// page, and the line under it. Re-run it when either of those, the wordmark
// or the sample screen changes; nothing rebuilds it automatically.
// test/unit/site-facts.test.mjs checks that the files are present, the right
// size and the same picture, and test/unit/positioning.test.mjs that the alt
// text beside them quotes the headline the card should be showing.
import { writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { POSITIONING } = await import('../lib/site/positioning.ts');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WIDTH = 1200;
const HEIGHT = 630;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.xp');
  // The card shows a question with an answer chosen: the wordmark's own idea.
  await page.click('.xp-option input[type="radio"]');

  // The card is only worth writing if the page it photographs is the one the
  // positioning describes: a stale server would print an old headline.
  const onPage = (await page.textContent('h1')).trim();
  if (onPage !== POSITIONING.headline) {
    throw new Error(`the page at ${BASE} says "${onPage}", not "${POSITIONING.headline}". Restart the dev server and run this again.`);
  }

  await page.evaluate(({ WIDTH, HEIGHT, cardLine }) => {
    const headline = document.querySelector('h1').textContent.trim();
    const screen = document.querySelector('.xp');

    const card = document.createElement('div');
    card.id = 'social-card';
    card.style.cssText =
      `position:fixed;left:0;top:0;width:${WIDTH}px;height:${HEIGHT}px;z-index:2147483647;` +
      'background:#fff;overflow:hidden;';

    const text = document.createElement('div');
    text.style.cssText = 'position:absolute;left:72px;top:64px;width:500px;';
    text.innerHTML =
      '<div style="display:flex;align-items:center;gap:12px;color:#004976;' +
        'font-family:var(--font-display);font-weight:500;font-size:38px;letter-spacing:-0.01em;line-height:1">' +
        '<svg viewBox="0 0 20 20" width="30" height="30" aria-hidden="true">' +
          '<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"></circle>' +
          '<circle cx="10" cy="10" r="3.5" fill="currentColor"></circle></svg>firstpass</div>' +
      '<div data-headline style="margin-top:92px;color:#0f1e29;font-family:var(--font-display);font-weight:500;' +
        'font-size:66px;line-height:1.04;letter-spacing:-0.02em"></div>' +
      '<div data-line style="margin-top:30px;max-width:400px;color:#4b5d6b;font-family:var(--font-sans);font-size:25px;' +
        'line-height:1.4;text-wrap:balance"></div>';
    text.querySelector('[data-headline]').textContent = headline;
    text.querySelector('[data-line]').textContent = cardLine;

    // The sample screen at its desktop width, scaled to stand the full height
    // of the card between equal margins and run off the right edge. Top to
    // bottom it is all in frame, clock included; what the edge cuts is only
    // the end of each line of the question.
    const MARGIN = 56;
    const frame = document.createElement('div');
    frame.style.cssText = 'position:absolute;left:612px;width:1088px;transform-origin:top left;';
    frame.appendChild(screen);

    card.append(text, frame);
    document.body.appendChild(card);
    document.documentElement.style.overflow = 'hidden';
    const scale = (HEIGHT - 2 * MARGIN) / screen.offsetHeight;
    frame.style.top = `${MARGIN}px`;
    frame.style.transform = `scale(${scale})`;
  }, { WIDTH, HEIGHT, cardLine: POSITIONING.cardLine });

  await page.evaluate(() => document.fonts.ready);
  const png = await page.locator('#social-card').screenshot({ type: 'png' });
  const target = join(root, 'app/opengraph-image.png');
  writeFileSync(target, png);
  copyFileSync(target, join(root, 'app/twitter-image.png'));
  console.log(`wrote app/opengraph-image.png and app/twitter-image.png (${WIDTH}x${HEIGHT}, ${Math.round(png.length / 1024)} KB)`);
} finally {
  await browser.close();
}
