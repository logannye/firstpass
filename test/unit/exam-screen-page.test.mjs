// What /step-1-exam-screen says the exam screen does, the firstpass screen
// does.
//
// A reader of that page goes on to the sample block or to a study block, so a
// sentence there about a tool is a promise about the tool. Four of its
// sentences describe behaviour firstpass did not have when the page was first
// written. They were left off the page until it did (docs/FINDINGS.md, the
// "2026-11-12 tutorial pass"). A fifth, about the block's five-minute warning,
// was on the page from the start, and the same pass gave firstpass the exam's
// dialog for it. Each of the five is held here twice:
//
//   - word for word, so that it is not reworded without its source being read
//     again. docs/POSITIONING.md, "Search": every statement about the exam is
//     traceable to a page the USMLE publishes, opened and read on the day the
//     sentence is written.
//   - against the rule of the exam shell that makes it true of firstpass, so
//     that a change to the rule fails here and sends its author to the page.
//     Each rule has fuller tests of its own, named beside it below.
//
// Where each was read, on 2026-11-12, in the USMLE's Step 1 tutorial (reached
// from USMLE_STEP1_MATERIALS in lib/site/guides.ts), and what was tried in the
// tutorial's own software the same day:
//
//   tabs       The screen "Laboratory Values (continued)" says the tabs of the
//              other categories that hold a result are highlighted. In the
//              software every tab whose table holds a match is underlined, the
//              open one included, and a tab that holds none is not.
//   words      Tried in the software: two words typed with a space between
//              them are each marked wherever they are printed, in either
//              order. The tutorial does not say this in words. Its note says
//              the search finds exact text.
//   strikeout  The tutorial's practice question ("Highlight, Strike Out, and
//              Other Features") says it, and the software does it.
//   block,     The screen "Reduced Time Warning" says both, under "Time
//   day        Expiration Warning". docs/FINDINGS.md records that no public
//              session of the software is timed, so these two were read and
//              not watched.
//
// The words on the page are the page's own. Nothing of the tutorial's is
// copied here or there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const { GUIDES } = await import('../../lib/site/guides.ts');
const { chooseAnswer } = await import('../../lib/site/preview-answer.ts');

const SAYS = {
  tabs: 'Search looks through all four tabs at once and underlines each tab that holds a match, so you can see where else to look.',
  words: 'Type more than one word and each word is looked for on its own.',
  strikeout: 'If you choose an answer you had crossed out, its strikeout is removed.',
  block: 'A warning appears when less than five minutes remain in a block.',
  day: 'Another appears five minutes before the day’s time runs out.',
};

// The page as a reader gets it: comments gone, the line breaks and indentation
// of the source folded to one space as the browser folds them, and the
// apostrophe the source spells out turned back into a character.
const page = readFileSync(join(root, `app${GUIDES.examScreen.path}/page.tsx`), 'utf8')
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/&rsquo;/g, '’')
  .replace(/\s+/g, ' ');

// One section of the page: from its id to the next section's.
function section(id) {
  const from = page.indexOf(`id: '${id}'`);
  assert.notEqual(from, -1, `${GUIDES.examScreen.path} has no section "${id}"`);
  const next = page.indexOf("id: '", from + 1);
  return page.slice(from, next === -1 ? undefined : next);
}
function says(id, sentence) {
  assert.ok(section(id).includes(sentence), `the "${id}" section of ${GUIDES.examScreen.path} does not say: ${sentence}`);
}

// --- Lab Values search -------------------------------------------------------
//
// The rule is in js/labs.js; test/unit/labs.test.mjs holds it in full,
// `npm run test:labs` compares the drawn panel with the exam's, and
// test/sample-flow.test.mjs reads the underline off the page a visitor gets.

// Four tabs under the names the page gives them. The rows are this test's own:
// a name, and no range.
const lab = (name) => [['td', 'table-cell-1', name], ['td', 'table-cell-2', ''], ['td', 'table-cell-3', '']];
const LABS = {
  Serum: { table: {}, rows: [lab('Sodium'), lab('Potassium'), lab('Glucose')] },
  Cerebrospinal: { table: {}, rows: [lab('Glucose')] },
  Blood: { table: {}, rows: [lab('Hematocrit')] },
  'Urine and BMI': { table: {}, rows: [lab('Calcium')] },
};
const underlined = (tabs) => [...tabs.matchAll(/<li class="([^"]*)"[^>]*data-tab="([^"]*)"/g)]
  .filter(([, classes]) => classes.split(' ').includes('searched')).map(([, , name]) => name);
const marked = (html) => [...html.matchAll(/<mark>(.*?)<\/mark>/g)].map((m) => m[1]);

test('lab search: all four tabs are looked through, and each tab that holds a match is underlined', () => {
  says('lab-values', SAYS.tabs);
  assert.match(section('lab-values'), /four tabs: Serum, Cerebrospinal, Blood, and Urine and BMI\./);
  assert.deepEqual(Object.keys(LABS), ['Serum', 'Cerebrospinal', 'Blood', 'Urine and BMI']);

  const labs = require('../../js/labs.js');
  // Serum is the tab that is open. Glucose is in it and in one other.
  const hits = labs.tabHits(LABS, 'glucose');
  assert.deepEqual(hits, ['Serum', 'Cerebrospinal']);
  assert.deepEqual(underlined(labs.tabsMarkup(LABS, hits)), ['Serum', 'Cerebrospinal']);
  // A match in the last tab alone: the open tab holds none and is left plain.
  assert.deepEqual(labs.tabHits(LABS, 'calcium'), ['Urine and BMI']);
  assert.deepEqual(underlined(labs.tabsMarkup(LABS, ['Urine and BMI'])), ['Urine and BMI']);
  assert.deepEqual(labs.tabHits(LABS, 'zzzz'), []);
  assert.deepEqual(underlined(labs.tabsMarkup(LABS, [])), []);
  // "Underlines": the class those tabs are given is drawn as an underline.
  assert.match(readFileSync(join(root, 'css/panels.css'), 'utf8'), /^\.searched \{[^}]*\bunderline\b[^}]*\}/m);
});

test('lab search: each word of the search is looked for on its own', () => {
  says('lab-values', SAYS.words);
  const labs = require('../../js/labs.js');
  // In the order the table prints them, whichever was typed first, and with
  // another row between them.
  assert.deepEqual(marked(labs.tableMarkup(LABS.Serum.rows, 'sodium glucose')), ['Sodium', 'Glucose']);
  assert.deepEqual(marked(labs.tableMarkup(LABS.Serum.rows, 'glucose sodium')), ['Sodium', 'Glucose']);
  // One of the two words is enough to find a tab.
  assert.deepEqual(labs.tabHits(LABS, 'hematocrit zzzz'), ['Blood']);
});

// --- Strikeout ---------------------------------------------------------------
//
// The full screen's rule is in js/state.js (test/unit/state.test.mjs, and the
// flow and sample tiers). The working sample at the top of the page has the
// same rule in lib/site/preview-answer.ts (test/unit/preview-answer.test.mjs,
// test/web/exam-preview.test.mjs).

test('strikeout: choosing an answer that was crossed out removes its strikeout', () => {
  says('strikeout', SAYS.strikeout);

  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  delete require.cache[require.resolve('../../js/state.js')];
  const state = require('../../js/state.js');
  state.create([{ id: 'q1', stem: 'A stem', options: [{ label: 'A', text: 'one' }, { label: 'B', text: 'two' }] }]);
  state.toggleStrikeout('q1', 'A');
  state.toggleStrikeout('q1', 'B');
  assert.deepEqual([state.isStruck('q1', 'A'), state.isStruck('q1', 'B')], [true, true]);
  state.setAnswer('q1', 'A');
  assert.equal(state.get().answers.q1, 'A');
  assert.deepEqual([state.isStruck('q1', 'A'), state.isStruck('q1', 'B')], [false, true]);

  // The sample on the page itself.
  assert.deepEqual(chooseAnswer({ chosen: null, struck: ['A', 'B'] }, 'A'), { chosen: 'A', struck: ['B'] });
});

// --- The five-minute warnings ------------------------------------------------
//
// js/timewarning.js, asked once a second by js/timer.js, with the clocks handed
// in as test/unit/timewarning.test.mjs hands them. The flow tier and the sample
// tier hold the dialog on the page.

test('the clock: a warning at five minutes of the block, and another at five minutes of the day', () => {
  says('block-clock', SAYS.block);
  says('block-clock', SAYS.day);
  // In that order, one after the other.
  assert.ok(section('block-clock').includes(`${SAYS.block} ${SAYS.day}`));

  // An exam day: a block of 30 minutes with eight hours on the day's clock.
  const st = { mode: 'exam', blockSecondsRemaining: 1800, daySecondsRemaining: 28800 };
  globalThis.S1 = {
    state: { get: () => st },
    modals: { isOpen: () => false, activeKind: () => null, isSubmitting: () => false, hide() {} },
  };
  delete require.cache[require.resolve('../../js/timewarning.js')];
  const warning = require('../../js/timewarning.js');
  const second = (block, day) => {
    st.blockSecondsRemaining = block;
    st.daySecondsRemaining = day;
    return warning.tick();
  };
  assert.equal(warning.LIMIT_SECONDS, 5 * 60);

  // The block's: its clock comes down to 5:00 with hours left in the day.
  st.blockSecondsRemaining = 302;
  warning.start();
  assert.equal(second(301, 20000), null);
  assert.equal(second(300, 19999), 'block');
  assert.equal(warning.showing(), 'block');
  warning.close();

  // The day's: a later block, with the day's clock coming down to 5:00.
  st.blockSecondsRemaining = 1800;
  st.daySecondsRemaining = 302;
  warning.start();
  assert.equal(second(1799, 301), null);
  assert.equal(second(1798, 300), 'day');
  assert.equal(warning.showing(), 'day');
});
