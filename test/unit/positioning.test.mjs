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

// "Exact" is a strong word in front of a careful reader, so the page that
// makes the claim also says where it stops. It says so as what firstpass is:
// the questions are its own, in the section about them, and the footer of
// every page says firstpass is independent of the people who run the exam.
test('the landing page says where "exact" stops, as what firstpass is', () => {
  const page = read('app/page.tsx');
  // Not the exam's questions: a heading, and the sentence under it.
  assert.match(page, /<h2 className=\{h2\}>Original questions, weighted like the exam\.<\/h2>/);
  assert.match(page, /written in the form of the\s+exam&rsquo;s own sample questions/);
  // No tie to the exam's owners: the footer, which this page ends with.
  assert.match(read('components/site/SiteChrome.tsx'), /not affiliated with, endorsed by, or produced by/);
  assert.match(page, /<SiteFooter \/>/, 'the landing page no longer ends with the footer that carries the disclaimer');
});

// Until 2026-11-13 the page ended with five questions and answers under the
// heading "What it is, and what it isn't", and docs/POSITIONING.md said that
// section stays. Logan took it out that day: it advertised its five items as
// shortcomings. The limits it stated are still stated, once each and as facts
// (the test above, and "The site" in docs/POSITIONING.md). This fails if the
// list comes back, from an old branch or a well-meant edit.
test('the landing page does not list what firstpass is not', () => {
  const page = read('app/page.tsx');
  assert.doesNotMatch(page, /What it is, and what it isn/);
  assert.doesNotMatch(page, /id="answers"/);
  for (const question of [
    /Is this the real exam software\?/,
    /Are these real Step 1 questions\?/,
    /What does it cost\?/,
    /Why is there no score at the end of an exam day\?/,
    /Can I practice on my phone\?/,
  ]) {
    assert.doesNotMatch(page, question, `the landing page asks ${question} again`);
  }
  // The guide records the decision, so the next reader does not put it back.
  assert.match(read('docs/POSITIONING.md').replace(/\s+/g, ' '), /does not list what firstpass is not/);
});

test('the guide and the code say the same thing', () => {
  const guide = read('docs/POSITIONING.md');
  for (const key of ['headline', 'tagline', 'promise']) {
    assert.ok(guide.includes(POSITIONING[key]), `docs/POSITIONING.md does not carry the ${key} as the site has it`);
  }
});

// The README opens with what firstpass is and who it is for, ahead of
// everything about how it is built. It is what a collaborator reads first and
// the text most likely to be copied somewhere public, so the opening is held
// the way a page is: the line is the site's, the student it is written for is
// named, the sentence every page carries is there, and the limits are those
// of "Where the claim stops" and "Words" in docs/POSITIONING.md, as
// test/unit/guides.test.mjs holds the guide pages to them. From "Run it" down
// the file is engineering notes, which say things no page may: the size of
// the bank, for one.
test('the README opens with what firstpass is, who it is for, and where the claim stops', () => {
  const readme = read('README.md');
  const end = readme.indexOf('\n## Run it\n');
  assert.ok(end > 0, 'the README has no "Run it" section for its opening to end at');
  const opening = readme.slice(0, end).replace(/\s+/g, ' ');

  assert.match(readme, /^# firstpass\n/, 'the README is not titled firstpass');
  assert.ok(opening.includes(POSITIONING.tagline), 'the README does not open with the tagline as the site has it');
  // The same list the promise is held to, so "exact" is a list here too.
  for (const thing of ['screen', 'tools', 'clock', 'eight-hour schedule']) {
    assert.match(opening, new RegExp(`same ${thing}`), `the README's opening no longer names the ${thing}`);
  }
  assert.match(opening, /first-year US medical students?/, 'the README no longer says who firstpass is for');

  // The sentence in the footer of every page, word for word.
  const independence = 'firstpass is an independent practice tool. It is not affiliated with, endorsed by, or produced by the FSMB or the NBME.';
  assert.ok(read('components/site/SiteChrome.tsx').replace(/\s+/g, ' ').includes(independence),
    'the footer no longer says this sentence: the README should say what the footer says');
  assert.ok(opening.includes(independence), 'the README does not carry the sentence every page carries');

  const banned = [
    [/\bofficial(ly)?\b|\bauthori[sz]ed\b|\bendorsed by\b/i, 'a tie to the exam’s owners'],
    [/\breal (exam )?questions\b|\bactual (exam )?questions\b|\bidentical\b|\brecalls?\b/i, 'the exam’s own questions'],
    [/\bguarantee|\bpass rates?\b|\bhigher score\b|\bscore (boost|increase)\b|\bimprove your score\b|\bpredicted score\b/i, 'a result'],
    [/#1\b|(?<![-\w])(best|only|leading)(?![-\w])|\bmost (accurate|realistic)\b/i, 'a rank among other products'],
    [/\bsimulat\w*|\breplicas?\b|\bclones?\b|\bmock\b|\bquiz(zes)?\b/i, 'a word firstpass does not use for itself'],
    // Three digits is the size of the bank, or a count of something else.
    [/\d{3,}|\bthousands?\b|\bhundreds?\b|\bstudents (use|trust|love)\b|\btestimonial/i, 'a count or praise'],
    [/\buworld\b|\bamboss\b|\bkaplan\b|\btruelearn\b|\busmle-?rx\b|\bboards and beyond\b|\bpathoma\b|\bsketchy\b|\banki\b/i, 'another product by name'],
    // `![` opens a picture in Markdown.
    [/!(?![=\w(.[-])/, 'an exclamation mark'],
  ];
  // The independence sentence is the one place "endorsed by" belongs.
  const claims = opening.replace(independence, ' ');
  for (const [pattern, what] of banned) {
    assert.doesNotMatch(claims, pattern, `the README's opening has ${what}`);
  }
});
