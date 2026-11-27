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
    'app/page.tsx': ['POSITIONING.headline', 'POSITIONING.promise'],
    // The one-line form and the promise are what structured data says the site is.
    'lib/site/structured-data.ts': ['POSITIONING.tagline', 'POSITIONING.promise'],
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

// Until the exam-day report, three pages said an exam day on firstpass ends
// without a score, and that was the whole of it. It still ends on a screen
// with no score, as the real day does. What those sentences may no longer
// say is that there is none: the day's report is on the dashboard when the
// day is over (docs/superpowers/specs/2026-11-13-exam-day-report-design.md).
const flat = (src) => src.replace(/\s+/g, ' ');

test('no page says an exam day on firstpass has no score, now that it has a report', () => {
  const landing = flat(read('app/page.tsx'));
  const dashboard = flat(read('app/dashboard/(overview)/page.tsx'));
  const guide = flat(read('app/step-1-test-day/page.tsx'));

  for (const [file, src] of [['app/page.tsx', landing], ['app/dashboard/(overview)/page.tsx', dashboard]]) {
    assert.doesNotMatch(src, /without a score|no score at the end/, file);
  }
  assert.match(landing, /the day ends the way the real one does, with no score on the last screen\. When the day is over, your dashboard has its report: how many you got right, block by block and subject by subject, and how you used the clock\./);
  assert.match(dashboard, /Eight hours on the clock\. The last screen shows no score, as on the real exam, and the day&rsquo;s report is here when it is over\./);

  // The guide to the real test day says twice that the real day gives no
  // score: in its opening line, and where it describes the last screen. Both
  // are about the exam and both stay. Its one paragraph about firstpass is
  // the one that changes.
  assert.match(guide, /and no score at the end\. Here is how the day runs/, 'the guide no longer opens with the real day');
  assert.match(guide, /There is no score on that screen\. Step 1 is reported as pass or fail/);
  const aboutFirstpass = guide.match(/Exam day on firstpass runs this format in full:.*?An account is free/);
  assert.ok(aboutFirstpass, 'the guide has no paragraph about an exam day on firstpass');
  assert.doesNotMatch(aboutFirstpass[0], /without a score|no score at the end/);
  assert.match(aboutFirstpass[0], /eight hours on the clock, and a last screen with no score on it\. When the day is over, your dashboard has its report\. Run it once on a free day/);
});

// Within one exam day no question is given twice. On another day it can come
// back, and the report counts those ("seen before", rule 11 of the design). So
// the landing page's claim stops at the day.
test('the landing page says no question repeats within the day, and promises no more than that', () => {
  const landing = flat(read('app/page.tsx'));
  assert.match(landing, /on the same clock\. No question repeats within the day, your place is saved/);
  assert.doesNotMatch(landing, /No question repeats(?! within the day)/);
});

// The report shows a percent, and a percent after a practice exam is the
// number a student most wants to read as a forecast. The page says once what
// the number is and is not, and nowhere else uses a word of that kind
// ("No promise of a result" in docs/POSITIONING.md).
test('the report promises no result: the words appear only in the sentence that says what the number is', () => {
  const reportPage = flat(read('app/dashboard/exam-days/[id]/page.tsx'));
  const sentence = 'It is not a predicted Step 1 result.';
  assert.equal(reportPage.split(sentence).length - 1, 1, 'the report says once that its number is not a predicted result');
  assert.doesNotMatch(reportPage.replace(sentence, ''), /pass|fail|predict/i);
});

// Since 2026-11-17 firstpass has explanations, and Logan's line for them is
// "in-depth explanations". They are written and reviewed a batch at a time,
// so some questions have one and most do not yet. The claim is said as it is
// true: that firstpass has them and what one holds, never that every
// question has one, and never with a count ("No numbers it cannot keep").
// docs/POSITIONING.md, "After a block: in-depth explanations".
test('explanations are called in-depth, said where the site says what is in it, and never claimed for every question', () => {
  const positioning = flat(read('docs/POSITIONING.md'));
  const readme = read('README.md');
  const opening = flat(readme.slice(0, readme.indexOf('\n## Run it\n')));
  const about = flat(read('app/about/page.tsx'));

  assert.match(positioning, /## After a block: in-depth explanations/);
  assert.doesNotMatch(positioning, /has no answer explanations/, 'the positioning still says there are no explanations');
  assert.doesNotMatch(opening, /There are no answer explanations/, 'the README still says there are no explanations');
  for (const [where, text] of [['the README\'s opening', opening], ['the About page', about]]) {
    assert.match(text, /in-depth explanations?/i, `${where} does not say firstpass has in-depth explanations`);
    // What one holds, in the order a student reads it.
    assert.match(text, /what (a|the) question is testing, why the right answer is right, and why each of the others is not/, where);
    assert.match(text, /after each question or after the block/i, where + ' does not describe the study feedback choice');
    assert.match(text, /In Exam Mode, answers and explanations open after the (full|whole) day ends/, where + ' does not give the exam feedback boundary');
    assert.doesNotMatch(text, /(every|each|all) (of the |of its )?questions?[^.]{0,60}explanation|explanations? (for|to|on|with) (every|each|all)\b|fully explained|complete explanations/i,
      `${where} says or suggests that every question has an explanation`);
  }
});
