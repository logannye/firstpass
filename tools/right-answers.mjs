// A live question keeps its right answer.
//
// A stored answer is a letter, and it is compared with today's key. That is
// right only while a question's right answer is the same option at the same
// letter as on the day it was answered. Nothing else holds that:
// tools/seed-items.mjs writes data/questions.js over the database rows that
// have the same ids, and re-sorting a question's options re-letters it. On
// 2026-11-11 a rewrite did that to 65 questions under their old numbers.
//
// data/right-answers.json records, for every question that has been live, its
// key letter and the wording of the option at that letter. This file holds the
// bank to that record. The rule, and what to do when the check fails, is in
// README.md under "Editing a question that is live".
//
// Run:  node tools/right-answers.mjs            (lists what breaks the rule; exits 1 if anything does)
//       node tools/right-answers.mjs --record   (records the questions the record has never seen)
//
// Nothing here writes over an entry that is already recorded, and no flag
// makes it. A right answer changes in the record only as an entry somebody
// adds to "changes" or "retired" by hand, with a date and a reason.

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BANK_FILE = join(root, 'data/questions.js');
const RECORD_FILE = join(root, 'data/right-answers.json');

const WHERE = '(README.md, "Editing a question that is live")';
const RULE = `A live question keeps its right answer, the same option at the same letter ${WHERE}.`;
const RECORD_COMMAND = 'node tools/right-answers.mjs --record';
const KINDS = ['key-corrected', 'right-answer-reworded'];
const USAGE = 'Usage: node tools/right-answers.mjs [--record]';

// data/questions.js is the project's own browser file: it assigns to `window`
// and exports nothing. This is the shim tools/seed-items.mjs and
// test/unit/questions.test.mjs use to read it.
export function loadBank(file = BANK_FILE) {
  const win = {};
  new Function('window', readFileSync(file, 'utf8'))(win);
  if (!Array.isArray(win.STEP1_QUESTIONS)) throw new Error(`${file} does not set window.STEP1_QUESTIONS to a list`);
  return win.STEP1_QUESTIONS;
}

export function loadRecord(file = RECORD_FILE) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    // The record is never made again from today's bank: that would record
    // whatever the bank says now as if it had always said it.
    throw new Error(`The record of right answers cannot be read: ${file} (${e.code || e.message}). ` +
      'It is not made again from the bank. Restore it from git.');
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`The record of right answers is not valid JSON: ${file} (${e.message})`);
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';

// The key letter of a question and the wording of the option at that letter.
// It throws unless exactly one option carries the letter and has wording.
export function rightAnswerOf(question) {
  const { id, answer } = question;
  const atKey = Array.isArray(question.options) ? question.options.filter((o) => o && o.label === answer) : [];
  if (atKey.length === 0) throw new Error(`${id}: no option carries the key letter ${answer}.`);
  if (atKey.length > 1) throw new Error(`${id}: ${atKey.length} options carry the key letter ${answer}.`);
  if (!isText(atKey[0].text)) throw new Error(`${id}: the option at the key letter ${answer} has no wording.`);
  return { answer, text: atKey[0].text };
}

// A day written 2026-12-01, and a day the calendar has.
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const quoted = (v) => JSON.stringify(v);

// Every way the bank disagrees with the record, one sentence each, each naming
// its id. An empty list means every right answer is where it was recorded.
export function checkRightAnswers({ bank, record }) {
  const problems = [];
  if (!isObject(record)) return ['The record of right answers is not an object.'];
  if (!isObject(record.first)) problems.push('The record has no "first" object.');
  if (!Array.isArray(record.changes)) problems.push('The record has no "changes" list.');
  if (!Array.isArray(record.retired)) problems.push('The record has no "retired" list.');
  if (!Array.isArray(bank)) problems.push('The bank is not a list of questions.');
  if (problems.length) return problems;

  const recorded = (id) => Object.hasOwn(record.first, id);

  // What each recorded id should be today: its first recording, with the
  // changes recorded for it applied in the order they are listed. A change is
  // measured from the state before it, and it becomes the state the bank is
  // compared with even when the change itself breaks a rule below: the change
  // is then the one thing reported, not the change and its consequence.
  const expected = new Map(Object.entries(record.first).map(([id, e]) => [id, { answer: e?.answer, text: e?.text }]));
  record.changes.forEach((change, i) => {
    const n = i + 1;
    if (!isObject(change) || !isText(change.id)) {
      problems.push(`Change ${n} in the record has no id.`);
      return;
    }
    const { id } = change;
    if (!recorded(id)) {
      problems.push(`Change ${n} in the record is for ${id}, which was never recorded.`);
      return;
    }
    const name = `Change ${n} in the record (${id})`;
    if (!isDate(change.date)) problems.push(`${name} has no date in the form 2026-12-01.`);
    if (!isText(change.reason)) problems.push(`${name} has no reason.`);
    if (!KINDS.includes(change.kind)) {
      problems.push(`${name} has the kind ${quoted(change.kind)}. The two kinds are ${KINDS.join(' and ')}.`);
    }
    if (!isText(change.answer) || !isText(change.text)) {
      problems.push(`${name} does not give the letter and the wording after the change.`);
      return;
    }
    const before = expected.get(id);
    const sameLetter = change.answer === before.answer;
    const sameWording = change.text === before.text;
    if (change.kind === 'key-corrected') {
      if (sameLetter) {
        problems.push(`${name} is a key-corrected change and the letter stays at ${before.answer}. A corrected key is at another letter.`);
      } else if (sameWording) {
        problems.push(`${name} is a key-corrected change with the same wording at a new letter ` +
          `(${quoted(change.text)}, ${before.answer} to ${change.answer}). That is a moved answer, not a corrected key. ${RULE}`);
      }
    }
    if (change.kind === 'right-answer-reworded') {
      if (!sameLetter) {
        problems.push(`${name} is a right-answer-reworded change and the letter moves from ${before.answer} to ${change.answer}. ` +
          `A reworded right answer keeps its letter. ${RULE}`);
      } else if (sameWording) {
        problems.push(`${name} is a right-answer-reworded change and the wording is the same as before.`);
      }
    }
    expected.set(id, { answer: change.answer, text: change.text });
  });

  const inBank = new Set(bank.map((q) => q?.id));

  // An entry under "retired" retires its id even when the entry itself is
  // incomplete: the entry is reported, and the id is not also reported as gone.
  const retired = new Set();
  const twice = new Set();
  record.retired.forEach((entry, i) => {
    if (!isObject(entry) || !isText(entry.id)) {
      problems.push(`Retired entry ${i + 1} in the record has no id.`);
      return;
    }
    const { id } = entry;
    if (retired.has(id)) {
      if (!twice.has(id)) problems.push(`${id} is listed as retired twice.`);
      twice.add(id);
    }
    retired.add(id);
    if (!recorded(id)) problems.push(`${id} is listed as retired and was never recorded.`);
    if (inBank.has(id)) problems.push(`${id} is listed as retired and is still in the bank.`);
    if (!isDate(entry.date)) problems.push(`${id} is listed as retired with no date in the form 2026-12-01.`);
    if (!isText(entry.reason)) problems.push(`${id} is listed as retired with no reason.`);
  });

  // Every question in the bank, and not one per id: a second copy that agrees
  // with the record must not stand in for a first that does not.
  const seen = new Set();
  bank.forEach((question, i) => {
    if (!isObject(question) || !isText(question.id)) {
      problems.push(`Question ${i + 1} in the bank has no id.`);
      return;
    }
    const { id } = question;
    if (seen.has(id)) problems.push(`${id} is in the bank twice.`);
    seen.add(id);
    if (!recorded(id)) {
      problems.push(`${id} is in the bank and its right answer was never recorded. Record it: ${RECORD_COMMAND}`);
      return;
    }
    let now;
    try {
      now = rightAnswerOf(question);
    } catch (e) {
      problems.push(e.message);
      return;
    }
    const was = expected.get(id);
    if (!isText(was.answer) || !isText(was.text)) {
      problems.push(`${id} is recorded with no letter or no wording.`);
    } else if (now.answer !== was.answer && now.text === was.text) {
      problems.push(`${id}: the right answer ${quoted(was.text)} moved from ${was.answer} to ${now.answer}. ${RULE}`);
    } else if (now.answer !== was.answer) {
      problems.push(`${id}: the key was ${was.answer} (${quoted(was.text)}) and is now ${now.answer} (${quoted(now.text)}), ` +
        `and no recorded change explains it. ${RULE}`);
    } else if (now.text !== was.text) {
      problems.push(`${id}: the right answer at ${was.answer} was ${quoted(was.text)} and is now ${quoted(now.text)}, ` +
        `and no recorded change explains it. ${RULE}`);
    }
  });

  for (const id of Object.keys(record.first)) {
    if (!inBank.has(id) && !retired.has(id)) {
      problems.push(`${id} was recorded and is gone from the bank, and it is not listed as retired. ` +
        `A live question is retired, never deleted ${WHERE}.`);
    }
  }
  return problems;
}

// Adds the bank's ids that the record has never seen, with the right answer
// each has today. An id that is already recorded is left exactly as it is,
// whatever the bank now says about it.
export function recordNewQuestions({ bank, record }) {
  // A record that has lost its "first" is not given a new one from today's bank.
  if (!isObject(record) || !isObject(record.first)) throw new Error('The record has no "first" object to add to.');
  const first = { ...record.first };
  const added = [];
  for (const question of bank) {
    if (!isObject(question) || !isText(question.id)) throw new Error('A question in the bank has no id.');
    if (Object.hasOwn(first, question.id)) continue;
    first[question.id] = rightAnswerOf(question);
    added.push(question.id);
  }
  return { record: { ...record, first }, added };
}

// What tools/seed-items.mjs does with the rows that are live in the database
// and are no longer in the bank: the ones the record retires are marked
// retired, and the rest are named, because nothing explains them.
export function planRetirement({ bankIds, retiredIds, liveDbIds }) {
  const bank = new Set(bankIds);
  const retired = new Set(retiredIds);
  const gone = liveDbIds.filter((id) => !bank.has(id));
  return {
    retire: gone.filter((id) => retired.has(id)),
    unexplained: gone.filter((id) => !retired.has(id)),
  };
}

// A fingerprint of the first recordings of the ids given, in the order given.
// test/unit/right-answers.test.mjs holds two of these as literals, so that an
// entry under "first" cannot be edited without a test failing.
export function digestOf(first, ids) {
  const triples = ids.map((id) => {
    if (!Object.hasOwn(first, id)) throw new Error(`digestOf: ${id} is not in the record`);
    return [id, first[id].answer, first[id].text];
  });
  return createHash('sha256').update(JSON.stringify(triples)).digest('hex');
}

// One entry to a line, so that a change to a recorded entry is one changed
// line in a diff.
const onOneLine = (entry) => (isObject(entry)
  ? `{ ${Object.entries(entry).map(([k, v]) => `${quoted(k)}: ${quoted(v)}`).join(', ')} }`
  : quoted(entry));
export function formatRecord(record) {
  const parts = Object.entries(record).map(([key, value]) => {
    let body = quoted(value);
    if (Array.isArray(value) && value.length) {
      body = `[\n${value.map((entry) => `    ${onOneLine(entry)}`).join(',\n')}\n  ]`;
    } else if (isObject(value) && Object.keys(value).length) {
      body = `{\n${Object.entries(value).map(([id, entry]) => `    ${quoted(id)}: ${onOneLine(entry)}`).join(',\n')}\n  }`;
    }
    return `  ${quoted(key)}: ${body}`;
  });
  return `{\n${parts.join(',\n')}\n}\n`;
}

// The command line, as a function so that the unit tier can run it on files
// of its own. Returns the exit code.
export function run(argv, { bankFile = BANK_FILE, recordFile = RECORD_FILE, out = console.log, err = console.error } = {}) {
  if (argv.some((arg) => arg !== '--record')) {
    err(USAGE);
    err('Without --record it lists what breaks the rule. With it, it records the questions the record has never seen.');
    err('Nothing rewrites an entry that is already recorded.');
    return 2;
  }
  const bank = loadBank(bankFile);
  let record = loadRecord(recordFile);
  if (argv.includes('--record')) {
    const next = recordNewQuestions({ bank, record });
    if (next.added.length) {
      writeFileSync(recordFile, formatRecord(next.record));
      record = next.record;
      out(`Recorded ${next.added.length}: ${next.added.join(', ')}`);
    } else {
      out('Nothing to record: every question in the bank is already recorded.');
    }
  }
  const problems = checkRightAnswers({ bank, record });
  if (problems.length) {
    for (const problem of problems) err(problem);
    err(`${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}. The bank and the record of right answers disagree.`);
    return 1;
  }
  out(`The bank agrees with the record of right answers: ${bank.length} questions.`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
