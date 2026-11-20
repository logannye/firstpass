// Gates js/launcher.js's markup and its two computed claims: the clock each
// size buys, and whether that size can match the published content mix.
//
// Both are computed at render time rather than written into the markup as
// literals, so both can be wrong in a way no reader would notice — a "20
// questions / 30 minutes" label is exactly as plausible when the block turns
// out to be 45 minutes long.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
require('../../js/blockplan.js');            // launcher reads S1.blockplan
const launcher = require('../../js/launcher.js');

function loadWindowFile(rel, prop) {
  const win = {};
  new Function('window', readFileSync(join(root, rel), 'utf8'))(win);
  return win[prop];
}
const SPEC = loadWindowFile('data/step1-spec.js', 'STEP1_SPEC');

test('the four offered sizes are 10, 20, 30 and 40, defaulting to 40', () => {
  assert.deepEqual(launcher.SIZES, [10, 20, 30, 40]);
  // 40 is the only size that can satisfy every published range, so it is the
  // one an untouched launcher starts on.
  assert.equal(launcher.DEFAULT_SIZE, 40);
  assert.equal(launcher.fullySpecified(SPEC, launcher.DEFAULT_SIZE), true);
});

test('clockLabel spells out the block length each size buys', () => {
  assert.equal(launcher.clockLabel(900), '15 minutes');
  assert.equal(launcher.clockLabel(1800), '30 minutes');
  assert.equal(launcher.clockLabel(2700), '45 minutes');
  assert.equal(launcher.clockLabel(3600), '1 hour');
  assert.equal(launcher.clockLabel(5400), '1 hour 30 minutes');
  assert.equal(launcher.clockLabel(60), '1 minute');
});

test('every offered size is labelled with the clock it will actually get', () => {
  const html = launcher.markup(SPEC, 40);
  for (const n of launcher.SIZES) {
    const want = launcher.clockLabel(n * 90);
    assert.ok(html.includes(`>${n} questions</span><span class="sizeClock">${want}</span>`),
      `${n} questions must be labelled "${want}" — the clock js/blockplan.js will set`);
  }
});

// The one claim on this screen a reader cannot check for themselves.
test('only 40 is offered as matching every published range', () => {
  const matching = launcher.SIZES.filter((n) => launcher.fullySpecified(SPEC, n));
  assert.deepEqual(matching, [40],
    'fullySpecified() disagrees with the specification — at 10/20/30 some cell ' +
    'has no whole number of items inside its published range');
  const html = launcher.markup(SPEC, 40);
  assert.match(html, /Mixed blocks of 40 questions can match every published content range\. Other lengths use the closest possible mix\./);
});

test('fullySpecified is computed from the spec, not hard-coded to 40', () => {
  // A table every count can satisfy: all four sizes qualify.
  const wide = { systems: { a: { min: 0, max: 100 } }, competencies: { b: { min: 0, max: 100 } } };
  for (const n of launcher.SIZES) assert.equal(launcher.fullySpecified(wide, n), true);
  assert.match(launcher.markup({ ...SPEC, ...wide }, 10), /All four mixed-block lengths can match every published content range/);
  // A range narrower than one item at every offered size: none qualify.
  const narrow = { systems: { a: { min: 1, max: 2 } }, competencies: { b: { min: 0, max: 100 } } };
  for (const n of launcher.SIZES) assert.equal(launcher.fullySpecified(narrow, n), false);
  assert.match(launcher.markup({ ...SPEC, ...narrow }, 10), /Mixed blocks use the closest possible mix of the published content ranges/);
});

test('the chosen size is preselected, and only that one', () => {
  for (const n of launcher.SIZES) {
    const html = launcher.markup(SPEC, n);
    assert.equal((html.match(/ checked/g) || []).length, 1, `${n}: exactly one radio is checked`);
    assert.ok(html.includes(`id="size${n}" value="${n}" checked`), `${n} must be the checked one`);
  }
});

test('the launcher carries no NBME branding, only nominative reference', () => {
  const html = launcher.markup(SPEC, 40);
  // NOTICE commits that this application ships no NBME content, and the
  // driver's launcher (reference/step1-orientation-01.png) is mostly branding:
  // the USMLE wordmark and logo, the formal examination name as a page
  // heading, and an FSMB/NBME copyright line. The LAYOUT is replicated; none
  // of that is.
  //
  // What is banned here is identity, not the word. Naming the examination in
  // explanatory prose ("the rate the USMLE uses") is nominative use and is
  // what the disclaimer itself depends on; a wordmark, a logo, the formal
  // name as a title, or a copyright line would be passing this off as the
  // real thing.
  for (const banned of [
    'United States Medical Licensing Examination',   // the formal name / wordmark
    'Copyright', '\u00a9',                            // an NBME copyright line
    '<img', '<svg',                                   // any logo mark at all
    'Orientation',                                    // the driver's own page title
  ]) {
    assert.ok(!html.includes(banned), `launcher markup must not contain "${banned}"`);
  }

  // And the disclaimer that makes the nominative use unambiguous must be
  // present — a launcher that merely omitted branding could still read as
  // official.
  assert.match(html,
    /Not affiliated with, endorsed by, or produced by the FSMB or the NBME/,
    'the launcher must disclaim affiliation');
});

test('the launch button and every radio are addressable by id', () => {
  const html = launcher.markup(SPEC, 40);
  assert.ok(html.includes('id="beginExam"'));
  assert.ok(html.includes('id="beginBlock"'));
  for (const n of launcher.SIZES) assert.ok(html.includes(`id="size${n}"`));
  // Each radio's label points at its own input, so clicking the text works.
  for (const n of launcher.SIZES) assert.ok(html.includes(`for="size${n}"`));
});

test('Exam Mode advertises the exact post-May-2026 day shape', () => {
  const html = launcher.markup(SPEC, 40);
  assert.match(html, /Timed blocks<\/dt><dd>14 × 20 questions/);
  assert.match(html, /Questions<\/dt><dd>280/);
  assert.match(html, /Time per block<\/dt><dd>30 minutes/);
  assert.match(html, /optional five-minute tutorial/);
  assert.match(html, /55 minutes of shared break time/);
  assert.match(html, /Exam length<\/dt><dd>8 hours/);
  assert.equal(launcher.EXAM_BLOCKS, 14);
  assert.equal(launcher.EXAM_BLOCK_SIZE, 20);
});

// A link can say which mode the reader came for (js/app.js reads it from
// the address). That card leads both the document and the keyboard order.
const order = (html) => ['id="studyModeHeading"', 'id="examModeHeading"']
  .sort((a, b) => html.indexOf(a) - html.indexOf(b));
const sectionOf = (html, name) => html.match(new RegExp(`<section class="([^"]*)" aria-labelledby="${name}ModeHeading">`))?.[1];

test('with nothing asked for, Exam Mode leads, as the card', () => {
  for (const html of [launcher.markup(SPEC, 40), launcher.markup(SPEC, 40, {}), launcher.markup(SPEC, 40, { lead: 'exam' }), launcher.markup(SPEC, 40, { lead: 'something else' })]) {
    assert.deepEqual(order(html), ['id="examModeHeading"', 'id="studyModeHeading"']);
    assert.equal(sectionOf(html, 'exam'), 'launchExam launchCard');
    assert.equal(sectionOf(html, 'study'), 'launchStudy');
    assert.ok(html.includes('<h1 class="launchTitle">Choose a full exam-day simulation or a shorter study block.</h1>'));
    assert.ok(html.includes('<h2 id="examModeHeading" class="launchHeading">Exam Mode</h2>'));
    assert.ok(html.includes('<h2 id="studyModeHeading" class="launchHeading">Study Mode</h2>'));
  }
});

test('a reader who came for a study block is shown Study Mode first, as the card', () => {
  const html = launcher.markup(SPEC, 10, { lead: 'study' });
  assert.deepEqual(order(html), ['id="studyModeHeading"', 'id="examModeHeading"']);
  assert.equal(sectionOf(html, 'study'), 'launchStudy launchCard');
  assert.equal(sectionOf(html, 'exam'), 'launchExam');
  assert.ok(html.includes('<h1 class="launchTitle">Choose a study block or a full exam-day simulation.</h1>'));
  assert.ok(html.includes('<h2 id="studyModeHeading" class="launchHeading">Study Mode</h2>'));
  assert.ok(html.includes('<h2 id="examModeHeading" class="launchHeading">Exam Mode</h2>'));
  // The line at the top is the screen's title: its one <h1>, and the first thing on the sheet.
  assert.ok(html.includes('<div class="launchSheet"><h1 class="launchTitle">'));
  // Nothing is lost by the reordering: one of each control, one page heading.
  for (const once of ['id="beginExam"', 'id="beginBlock"', '<h1 ', 'class="launchFoot"', 'class="launchNote"']) {
    assert.equal(html.split(once).length - 1, 1, once);
  }
  assert.equal((html.match(/name="blockSize"/g) || []).length, 4);
});

// A reader who decides against a block needs a way off this screen that is
// not the browser's Back button. It is one ordinary link to the dashboard,
// drawn before the sheet, so the sheet still opens on its title.
test('the start screen has one way back to the dashboard, before the sheet, whichever half leads', () => {
  const HOME = '<p class="launchHome"><a id="toDashboard" href="/dashboard">Back to your dashboard</a></p>';
  for (const n of launcher.SIZES) {
    for (const opts of [undefined, {}, { lead: 'exam' }, { lead: 'study' }]) {
      const html = launcher.markup(SPEC, n, opts);
      const where = `${n}, ${JSON.stringify(opts)}`;
      assert.ok(html.startsWith(HOME + '<div class="launchSheet"><h1 class="launchTitle">'), where);
      assert.equal(html.split('/dashboard').length - 1, 1, where);
      // It is the screen's only link: every other control begins something.
      assert.equal(html.split('<a ').length - 1, 1, where);
    }
  }
});

test('the study button says which block it begins', () => {
  assert.equal(launcher.beginLabel(10), 'Begin 10-question block');
  for (const n of launcher.SIZES) {
    for (const lead of ['exam', 'study']) {
      assert.ok(launcher.markup(SPEC, n, { lead }).includes(`<button id="beginBlock" type="button">Begin ${n}-question block</button>`), `${n}, ${lead}`);
    }
  }
});
