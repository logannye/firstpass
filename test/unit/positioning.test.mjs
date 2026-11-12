// What firstpass is known for is said in one place, lib/site/positioning.ts,
// and explained in docs/POSITIONING.md: an exact rehearsal of Step 1 test day.
// These tests hold three things. Every surface that carries the claim reads it
// from that one file. The text fits where it is shown. And the claim never
// travels without its limits: the word "exact" is about the screen, the tools,
// the clock and the schedule, and never about the exam's own questions or any
// tie to the people who run it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const { POSITIONING } = await import('../../lib/site/positioning.ts');

test('the search title and description fit a results page', () => {
  // Past about 60 characters a title is cut, and past about 160 a description.
  assert.ok(POSITIONING.title.length <= 60, `the title is ${POSITIONING.title.length} characters`);
  assert.ok(POSITIONING.description.length <= 160, `the description is ${POSITIONING.description.length} characters`);
  assert.ok(POSITIONING.description.length >= 110, 'the description leaves most of its line unused');
  assert.match(POSITIONING.title, /^firstpass \| /);
});

test('every line says which exam, and says the practice is exact', () => {
  for (const key of ['title', 'description', 'tagline']) {
    assert.match(POSITIONING[key], /USMLE Step 1/, `${key} does not name the exam`);
    assert.match(POSITIONING[key], /\bexact(ly)?\b/, `${key} lost the claim`);
  }
  assert.match(POSITIONING.headline, /Step 1/);
  assert.match(POSITIONING.promise, /\bexact\b/);
  // What is the same as test day, named, so "exact" is a list and not a mood.
  for (const thing of ['screen', 'tools', 'clock', 'eight-hour schedule']) {
    assert.match(POSITIONING.promise, new RegExp(`same ${thing}`), `the promise no longer names the ${thing}`);
  }
});

// These lines go where there is no room for a disclaimer beside them: a search
// result, a link preview, a home-screen label. So none of them may lean on a
// claim that needs one.
test('no line claims a tie to the exam, a result, a rank or a number', () => {
  const banned = [
    [/\bofficial\b|\bNBME\b|\bFSMB\b|\bPrometric\b|\bauthori[sz]ed\b|\bendorsed\b/i, 'a tie to the exam’s owners'],
    [/\breal (exam )?questions\b|\bactual (exam )?questions\b|\bidentical\b/i, 'the exam’s own questions'],
    [/\bguarantee|\bpass rate\b|\bhigher score\b|\bscore (boost|increase)\b|\bimprove your score\b/i, 'a result'],
    [/#1\b|\bbest\b|\bonly\b|\bleading\b|\bmost (accurate|realistic)\b/i, 'a rank among other products'],
    [/\d{3,}|\bthousands?\b|\bhundreds?\b/i, 'a count'],
  ];
  for (const [key, text] of Object.entries(POSITIONING)) {
    for (const [pattern, what] of banned) {
      assert.doesNotMatch(text, pattern, `POSITIONING.${key} claims ${what}`);
    }
  }
});

test('the pages, the browser manifest and the card read the positioning and do not retype it', () => {
  const uses = {
    'app/page.tsx': ['POSITIONING.headline', 'POSITIONING.promise', 'POSITIONING.tagline'],
    'app/layout.tsx': ['POSITIONING.title', 'POSITIONING.description'],
    'app/manifest.ts': ['POSITIONING.tagline'],
    'tools/social-card.mjs': ['POSITIONING.headline', 'POSITIONING.cardLine'],
  };
  for (const [file, names] of Object.entries(uses)) {
    const src = read(file);
    for (const name of names) assert.ok(src.includes(name), `${file} does not use ${name}`);
  }

  // A second copy typed into a page is the one that goes stale.
  const sources = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|mjs)$/.test(e.name) ? [join(dir, e.name)] : []);
  for (const file of [...sources('app'), ...sources('components'), ...sources('tools')]) {
    const src = read(file);
    for (const key of ['headline', 'promise', 'tagline', 'cardLine', 'title', 'description']) {
      assert.ok(!src.includes(POSITIONING[key]), `${file} retypes POSITIONING.${key}`);
    }
  }
});

// The card is a picture: nothing can read the headline off it here. Its alt
// text is written by hand beside it, so a headline that changes without the
// card being rendered again (npm run social-card) shows up as this failure.
test('the social card’s alt text quotes the headline the card should show', () => {
  for (const file of ['app/opengraph-image.alt.txt', 'app/twitter-image.alt.txt']) {
    assert.ok(read(file).includes(POSITIONING.headline),
      `${file} does not quote the headline. Run npm run social-card, then update the alt text.`);
  }
});

// "Exact" is a strong word in front of a careful reader. The landing page says
// where it stops, in the visitor's own questions, and the footer of every page
// carries the disclaimer. If the answers go, the claim goes with them.
test('the landing page says where "exact" stops', () => {
  const page = read('app/page.tsx');
  assert.match(page, /Is this the real exam software\?/);
  assert.match(page, /not affiliated with or endorsed by the FSMB or the NBME/);
  assert.match(page, /Are these real Step 1 questions\?/);
  assert.match(page, /Every question here is original/);
  assert.match(read('components/site/SiteChrome.tsx'), /not affiliated with, endorsed by, or produced by/);
});

test('the guide and the code say the same thing', () => {
  const guide = read('docs/POSITIONING.md');
  for (const key of ['headline', 'tagline', 'promise']) {
    assert.ok(guide.includes(POSITIONING[key]), `docs/POSITIONING.md does not carry the ${key} as the site has it`);
  }
});
