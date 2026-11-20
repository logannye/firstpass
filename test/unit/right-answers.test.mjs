// A stored answer is a letter, and it is compared with today's key. That is
// right only while a live question's right answer stays the same option at
// the same letter under the same id (README.md, "Editing a question that is
// live"). data/right-answers.json records the letter and the wording for every
// question that has been live, tools/right-answers.mjs holds the bank to it,
// and this file holds both.
//
// On 2026-11-11 a rewrite re-lettered 65 questions under their old numbers.
// The tests below make that edit, and the two others the rule forbids, on a
// bank of three questions. The tests under "the real bank and the real record"
// read both as they are in the repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  rightAnswerOf, checkRightAnswers, recordNewQuestions, planRetirement, digestOf,
  loadBank, loadRecord, formatRecord, run,
} from '../../tools/right-answers.mjs';

const question = (id, answer, texts, over = {}) => ({
  id,
  system: 'cardiovascular',
  competency: 'medical-knowledge',
  stem: `The vignette of ${id}. Which of the following is the most likely cause?`,
  options: texts.map((text, i) => ({ label: 'ABCDEFGHIJ'[i], text })),
  answer,
  ...over,
});

// The bank of three: s1 is keyed B "Beta", s2 A "Alpha", s3 C "Gamma".
const TEXTS = ['Alpha', 'Beta', 'Gamma'];
const s1 = () => question('s1', 'B', TEXTS);
const s2 = () => question('s2', 'A', TEXTS);
const s3 = () => question('s3', 'C', TEXTS);
const recordOf = (over = {}) => ({
  _note: 'A record for the tests.',
  first: {
    s1: { answer: 'B', text: 'Beta' },
    s2: { answer: 'A', text: 'Alpha' },
    s3: { answer: 'C', text: 'Gamma' },
  },
  changes: [],
  retired: [],
  ...over,
});

const check = (bank, record = recordOf()) => checkRightAnswers({ bank, record });
// Exactly one problem, so that a second, unexpected one cannot hide behind it.
function theOneProblem(bank, record) {
  const problems = check(bank, record);
  assert.equal(problems.length, 1, `expected one problem, got ${problems.length}:\n${problems.join('\n')}`);
  return problems[0];
}

test('the right answer of a question is its key letter and the wording at that letter', () => {
  assert.deepEqual(rightAnswerOf(s1()), { answer: 'B', text: 'Beta' });
  assert.deepEqual(rightAnswerOf(s3()), { answer: 'C', text: 'Gamma' });
  assert.throws(() => rightAnswerOf(question('s7', 'D', TEXTS)), /s7.*no option.*D/);
  // Two options at the key letter, or one with nothing written on it, is not a right answer either.
  const twoAtB = { ...s1(), id: 's8', options: [{ label: 'A', text: 'Alpha' }, { label: 'B', text: 'Beta' }, { label: 'B', text: 'Delta' }] };
  assert.throws(() => rightAnswerOf(twoAtB), /s8.*2 options.*B/);
  const blankAtB = { ...s1(), id: 's9', options: [{ label: 'A', text: 'Alpha' }, { label: 'B' }, { label: 'C', text: 'Gamma' }] };
  assert.throws(() => rightAnswerOf(blankAtB), /s9.*B.*no wording/);
});

// --- what may be edited freely ----------------------------------------------

test('an edit to a stem, and to a wrong option, passes', () => {
  assert.deepEqual(check([s1(), s2(), s3()]), [], 'the bank as it was recorded');
  const edited = question('s1', 'B', ['Aleph', 'Beta', 'Gamma', 'Omega'], { stem: 'A stem written again.' });
  assert.deepEqual(check([edited, s2(), s3()]), []);
});

// --- the three edits the rule forbids ---------------------------------------

test('a right answer moved by re-lettering fails', () => {
  // The edit of 2026-11-11: the options are sorted again and the key follows
  // its option to a new letter.
  const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
  assert.match(theOneProblem([moved, s2(), s3()]), /s1.*moved from B to A/);
});

test('a right answer replaced fails', () => {
  const replaced = question('s1', 'B', ['Alpha', 'Delta', 'Gamma']);
  assert.match(theOneProblem([replaced, s2(), s3()]), /s1.*B.*"Beta".*"Delta"/);
  // The options sorted again and the key left where it was: B is now another option.
  const shuffled = question('s1', 'B', ['Beta', 'Alpha', 'Gamma']);
  assert.match(theOneProblem([shuffled, s2(), s3()]), /s1.*B.*"Beta".*"Alpha"/);
});

test('a key changed with no recorded change fails', () => {
  const rekeyed = question('s1', 'A', TEXTS);
  const problem = theOneProblem([rekeyed, s2(), s3()]);
  assert.match(problem, /s1.*B.*"Beta".*A.*"Alpha"/);
  assert.match(problem, /no recorded change/);
});

test('a question dropped from the bank fails', () => {
  assert.match(theOneProblem([s1(), s2()]), /s3.*not listed as retired/);
});

// --- retiring an id ---------------------------------------------------------

const retiredS3 = { id: 's3', date: '2026-12-01', reason: 'Replaced by s4: the right answer changed.' };

test('a dropped question that is listed as retired passes', () => {
  assert.deepEqual(check([s1(), s2()], recordOf({ retired: [retiredS3] })), []);
});

test('a retired id that is still in the bank fails', () => {
  const problem = theOneProblem([s1(), s2(), s3()], recordOf({ retired: [retiredS3] }));
  assert.match(problem, /s3.*listed as retired.*still in the bank/);
});

test('a retired id that was never recorded, has no date or no reason, or is listed twice fails', () => {
  const gone = [s1(), s2()];
  const never = { id: 's9', date: '2026-12-01', reason: 'It was never live.' };
  assert.match(theOneProblem(gone, recordOf({ retired: [retiredS3, never] })), /s9.*retired.*never recorded/);
  assert.match(theOneProblem(gone, recordOf({ retired: [{ id: 's3', reason: 'No date.' }] })), /s3.*retired.*no date/);
  assert.match(theOneProblem(gone, recordOf({ retired: [{ ...retiredS3, date: 'soon' }] })), /s3.*retired.*no date/);
  assert.match(theOneProblem(gone, recordOf({ retired: [{ ...retiredS3, date: '2026-02-31' }] })), /s3.*retired.*no date/);
  assert.match(theOneProblem(gone, recordOf({ retired: [{ id: 's3', date: '2026-12-01' }] })), /s3.*retired.*no reason/);
  assert.match(theOneProblem(gone, recordOf({ retired: [{ ...retiredS3, reason: '  ' }] })), /s3.*retired.*no reason/);
  assert.match(theOneProblem(gone, recordOf({ retired: [retiredS3, { ...retiredS3 }] })), /s3.*retired twice/);
  assert.match(theOneProblem(gone, recordOf({ retired: [retiredS3, { date: '2026-12-01', reason: 'No id.' }] })), /retired.*no id/i);
});

// --- a question the record has never seen -----------------------------------

test('a question that was never recorded fails and names the command', () => {
  const s4 = question('s4', 'C', TEXTS);
  assert.match(theOneProblem([s1(), s2(), s3(), s4]), /s4.*tools\/right-answers\.mjs --record/);
});

test('an id that is in the bank twice fails', () => {
  // The second copy agrees with the record, and would hide the first.
  const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
  const problems = check([moved, s1(), s2(), s3()]);
  assert.equal(problems.length, 2, problems.join('\n'));
  assert.ok(problems.some((p) => /s1.*in the bank twice/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /s1.*moved from B to A/.test(p)), problems.join('\n'));
});

test('a question whose key letter no option carries fails, with its id', () => {
  assert.match(theOneProblem([question('s1', 'D', TEXTS), s2(), s3()]), /s1.*no option.*D/);
});

test('a recording with no wording fails, and so does a bank with none at the key', () => {
  // Nothing equals nothing: without this, a recording that lost its wording
  // would agree with a question that lost its own.
  const blank = { ...s1(), options: [{ label: 'A', text: 'Alpha' }, { label: 'B' }, { label: 'C', text: 'Gamma' }] };
  const noWording = recordOf();
  noWording.first.s1 = { answer: 'B' };
  assert.match(theOneProblem([blank, s2(), s3()], noWording), /s1.*B.*no wording/);
  assert.match(theOneProblem([blank, s2(), s3()]), /s1.*B.*no wording/);
  assert.match(theOneProblem([s1(), s2(), s3()], noWording), /s1.*recorded with no letter or no wording/);
  const noLetter = recordOf();
  noLetter.first.s1 = { text: 'Beta' };
  assert.match(theOneProblem([s1(), s2(), s3()], noLetter), /s1.*recorded with no letter or no wording/);
});

// --- the two changes allowed in place ---------------------------------------

const corrected = {
  id: 's1', date: '2026-12-01', kind: 'key-corrected',
  reason: 'The key was wrong: the vignette describes the first option.', answer: 'A', text: 'Alpha2',
};
const reworded = {
  id: 's1', date: '2026-12-01', kind: 'right-answer-reworded',
  reason: 'A spelling mistake in the right answer.', answer: 'B', text: 'Beta, spelled right',
};

test('a corrected key passes when it is recorded with a reason', () => {
  const bank = [question('s1', 'A', ['Alpha2', 'Beta', 'Gamma']), s2(), s3()];
  assert.deepEqual(check(bank, recordOf({ changes: [corrected] })), []);
  // The recorded change is what lets it through: without it the same bank fails.
  assert.match(theOneProblem(bank), /s1.*B.*"Beta".*A.*"Alpha2".*no recorded change/);
  // And the record with the change no longer accepts the bank as it was.
  assert.match(theOneProblem([s1(), s2(), s3()], recordOf({ changes: [corrected] })), /s1.*A.*"Alpha2".*B.*"Beta"/);
});

test('re-lettering recorded as a corrected key still fails', () => {
  const bank = [question('s1', 'A', ['Beta', 'Alpha', 'Gamma']), s2(), s3()];
  const change = { ...corrected, text: 'Beta' };
  assert.match(theOneProblem(bank, recordOf({ changes: [change] })), /s1.*same wording at a new letter/);
});

test('a corrected key whose letter did not change fails', () => {
  const bank = [question('s1', 'B', ['Alpha', 'Beta2', 'Gamma']), s2(), s3()];
  const change = { ...corrected, answer: 'B', text: 'Beta2' };
  assert.match(theOneProblem(bank, recordOf({ changes: [change] })), /s1.*key-corrected.*letter/);
});

test('a reworded right answer passes when recorded, and fails if the letter moved', () => {
  const bank = [question('s1', 'B', ['Alpha', 'Beta, spelled right', 'Gamma']), s2(), s3()];
  assert.deepEqual(check(bank, recordOf({ changes: [reworded] })), []);
  assert.match(theOneProblem(bank), /s1.*B.*"Beta".*"Beta, spelled right"/, 'without the recorded change it is a replaced answer');

  const movedToo = [question('s1', 'A', ['Beta, spelled right', 'Alpha', 'Gamma']), s2(), s3()];
  const change = { ...reworded, answer: 'A' };
  assert.match(theOneProblem(movedToo, recordOf({ changes: [change] })), /s1.*right-answer-reworded.*letter.*B to A/);
  // A change that changes nothing is not a change.
  const same = { ...reworded, text: 'Beta' };
  assert.match(theOneProblem([s1(), s2(), s3()], recordOf({ changes: [same] })), /s1.*right-answer-reworded.*wording/);
});

test('a change with no reason fails', () => {
  const bank = [question('s1', 'A', ['Alpha2', 'Beta', 'Gamma']), s2(), s3()];
  const { reason, ...noReason } = corrected;
  assert.match(theOneProblem(bank, recordOf({ changes: [noReason] })), /s1.*no reason/);
  assert.match(theOneProblem(bank, recordOf({ changes: [{ ...corrected, reason: '' }] })), /s1.*no reason/);
});

test('a change with no id or no date, an unknown kind, no letter and wording, or an id never recorded fails', () => {
  const bank = [question('s1', 'A', ['Alpha2', 'Beta', 'Gamma']), s2(), s3()];
  const { date, ...noDate } = corrected;
  assert.match(theOneProblem(bank, recordOf({ changes: [noDate] })), /s1.*no date/);
  assert.match(theOneProblem(bank, recordOf({ changes: [{ ...corrected, date: '12/01/2026' }] })), /s1.*no date/);
  assert.match(theOneProblem(bank, recordOf({ changes: [{ ...corrected, kind: 'moved' }] })), /s1.*"moved".*key-corrected.*right-answer-reworded/);
  assert.match(theOneProblem(bank, recordOf({ changes: [corrected, { ...corrected, id: 's9' }] })), /s9.*never recorded/);

  // With no id, or with no state to go to, the change explains nothing, so the
  // bank's own disagreement with the record is reported beside it.
  const { id, ...noId } = corrected;
  const withoutId = check(bank, recordOf({ changes: [noId] }));
  assert.equal(withoutId.length, 2, withoutId.join('\n'));
  assert.match(withoutId[0], /change 1.*no id/i);
  assert.match(withoutId[1], /s1.*no recorded change/);
  const { text, ...noText } = corrected;
  const withoutText = check(bank, recordOf({ changes: [noText] }));
  assert.equal(withoutText.length, 2, withoutText.join('\n'));
  assert.match(withoutText[0], /s1.*letter and.*wording/);
  assert.match(withoutText[1], /s1.*no recorded change/);
});

test('a change is measured from the change before it, not from the first recording', () => {
  // Reworded first, and then the key corrected: both in place, both recorded.
  const twice = [reworded, { ...corrected, date: '2026-12-08' }];
  const bank = [question('s1', 'A', ['Alpha2', 'Beta, spelled right', 'Gamma']), s2(), s3()];
  assert.deepEqual(check(bank, recordOf({ changes: twice })), []);
  // Reworded first, and then re-lettered: measured from the first recording
  // ("Beta") the second change has new wording; measured from the change
  // before it, it is the same wording at a new letter.
  const relettered = [reworded, { ...corrected, date: '2026-12-08', text: 'Beta, spelled right' }];
  const movedBank = [question('s1', 'A', ['Beta, spelled right', 'Alpha', 'Gamma']), s2(), s3()];
  assert.match(theOneProblem(movedBank, recordOf({ changes: relettered })), /change 2.*s1.*same wording at a new letter/i);
});

test('a record that lacks one of its three parts fails and does not throw', () => {
  for (const part of ['first', 'changes', 'retired']) {
    const { [part]: gone, ...rest } = recordOf();
    const problems = check([s1(), s2(), s3()], rest);
    assert.ok(problems.length >= 1 && problems.some((p) => p.includes(`"${part}"`)), `${part}: ${problems.join('\n')}`);
  }
  assert.ok(check([s1(), s2(), s3()], { first: [], changes: {}, retired: 'none' }).length >= 3);
  assert.ok(check([s1(), s2(), s3()], null).length >= 1);
});

// --- recording --------------------------------------------------------------

test('recording adds new ids and never changes an entry', () => {
  const record = recordOf({ retired: [] });
  const before = JSON.stringify(record);
  const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
  const s4 = question('s4', 'C', ['Kappa', 'Lambda', 'Mu']);
  const { record: next, added } = recordNewQuestions({ bank: [moved, s2(), s3(), s4], record });

  assert.deepEqual(added, ['s4']);
  assert.deepEqual(next.first.s1, { answer: 'B', text: 'Beta' }, 'an edited question stays as it was first recorded');
  assert.deepEqual(next.first, { ...recordOf().first, s4: { answer: 'C', text: 'Mu' } });
  assert.deepEqual([next.changes, next.retired, next._note], [[], [], record._note]);
  assert.equal(JSON.stringify(record), before, 'the record that was passed in is not written on');
  // Recording is not a way to get a moved answer past the check.
  assert.match(theOneProblem([moved, s2(), s3(), s4], next), /s1.*moved from B to A/);

  const again = recordNewQuestions({ bank: [moved, s2(), s3(), s4], record: next });
  assert.deepEqual(again.added, []);
  assert.deepEqual(again.record, next);

  // A record with no "first" is not given one, and a question with no id is not recorded.
  const { first, ...noFirst } = recordOf();
  assert.throws(() => recordNewQuestions({ bank: [s1()], record: noFirst }), /"first"/);
  assert.throws(() => recordNewQuestions({ bank: [{ ...s4, id: undefined }], record: recordOf() }), /no id/);
});

test('the record is written one entry to a line, and reads back as it was', () => {
  const record = recordOf({
    first: { ...recordOf().first, s4: { answer: 'D', text: '↑, ↓ and "quoted" − 5α' } },
    changes: [corrected],
    retired: [retiredS3],
  });
  const text = formatRecord(record);
  assert.deepEqual(JSON.parse(text), record);
  assert.deepEqual(Object.keys(JSON.parse(text)), ['_note', 'first', 'changes', 'retired']);
  assert.ok(text.includes('\n    "s1": { "answer": "B", "text": "Beta" },\n'), text);
  assert.ok(text.endsWith('}\n'));
  assert.equal(formatRecord(recordOf()).split('\n').filter((l) => /^ {4}"s\d"/.test(l)).length, 3);
  assert.ok(formatRecord(recordOf()).includes('  "changes": [],\n  "retired": []\n'));
});

// --- the command ------------------------------------------------------------

function inFolder(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'right-answers-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
function command(dir, bank, record, argv, recordText = formatRecord(record)) {
  const files = { bankFile: join(dir, 'questions.js'), recordFile: join(dir, 'right-answers.json') };
  writeFileSync(files.bankFile, `window.STEP1_QUESTIONS = ${JSON.stringify(bank, null, 2)};\n`);
  writeFileSync(files.recordFile, recordText);
  const out = [];
  const err = [];
  const code = run(argv, { ...files, out: (l) => out.push(String(l)), err: (l) => err.push(String(l)) });
  return { code, out: out.join('\n'), err: err.join('\n'), recordText: readFileSync(files.recordFile, 'utf8') };
}

test('the command exits 0 when the bank agrees with the record, and 1 with the problems when it does not', () => {
  inFolder((dir) => {
    const good = command(dir, [s1(), s2(), s3()], recordOf(), []);
    assert.deepEqual([good.code, good.err], [0, '']);
    assert.match(good.out, /3 questions/);

    const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
    const bad = command(dir, [moved, s2(), s3()], recordOf(), []);
    assert.equal(bad.code, 1);
    assert.match(bad.err, /s1.*moved from B to A/);
    assert.equal(bad.recordText, formatRecord(recordOf()), 'checking writes nothing');
  });
});

test('the command records new questions, and every line already recorded stays as it was', () => {
  inFolder((dir) => {
    const s4 = question('s4', 'C', ['Kappa', 'Lambda', 'Mu']);
    const before = formatRecord(recordOf());
    const done = command(dir, [s1(), s2(), s3(), s4], recordOf(), ['--record']);
    assert.equal(done.code, 0, done.err);
    assert.match(done.out, /s4/);
    assert.deepEqual(JSON.parse(done.recordText).first.s4, { answer: 'C', text: 'Mu' });
    // The comma after a line is JSON's, and the last line gains one when
    // another follows it; the entry itself is compared to the letter.
    const lines = (text) => text.split('\n').filter((l) => /^ {4}"s[123]"/.test(l)).map((l) => l.replace(/,$/, ''));
    assert.deepEqual(lines(done.recordText), lines(before));
    assert.deepEqual(lines(before), [
      '    "s1": { "answer": "B", "text": "Beta" }',
      '    "s2": { "answer": "A", "text": "Alpha" }',
      '    "s3": { "answer": "C", "text": "Gamma" }',
    ]);
    assert.ok(done.recordText.includes('\n    "s4": { "answer": "C", "text": "Mu" }\n  },\n'), done.recordText);

    // A moved answer is not recorded over: the entry stays, and the command still fails.
    const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
    const refused = command(dir, [moved, s2(), s3(), s4], recordOf(), ['--record']);
    assert.equal(refused.code, 1);
    assert.match(refused.err, /s1.*moved from B to A/);
    assert.deepEqual(JSON.parse(refused.recordText).first.s1, { answer: 'B', text: 'Beta' });
    assert.deepEqual(lines(refused.recordText), lines(before));
  });
});

test('the command writes nothing when there is nothing new to record', () => {
  inFolder((dir) => {
    // Laid out by hand, as no tool here would write it: a rewrite would show.
    const byHand = JSON.stringify(recordOf(), null, 6);
    const done = command(dir, [s1(), s2(), s3()], recordOf(), ['--record'], byHand);
    assert.equal(done.code, 0, done.err);
    assert.equal(done.recordText, byHand);
  });
});

test('the command has no flag that rewrites a recorded entry', () => {
  inFolder((dir) => {
    const moved = question('s1', 'A', ['Beta', 'Alpha', 'Gamma']);
    const before = formatRecord(recordOf());
    for (const argv of [['--record', '--force'], ['--force'], ['--rewrite'], ['--update'], ['--record=all'], ['s1']]) {
      const tried = command(dir, [moved, s2(), s3()], recordOf(), argv);
      assert.equal(tried.code, 2, `${argv.join(' ')} was accepted`);
      assert.match(tried.err, /Usage/);
      assert.equal(tried.recordText, before, `${argv.join(' ')} wrote to the record`);
    }
  });
});

test('a record file that is missing is an error, and recording does not make a new one', () => {
  inFolder((dir) => {
    const bankFile = join(dir, 'questions.js');
    const recordFile = join(dir, 'right-answers.json');
    writeFileSync(bankFile, `window.STEP1_QUESTIONS = ${JSON.stringify([s1(), s2(), s3()])};\n`);
    const quiet = { out: () => {}, err: () => {} };
    assert.throws(() => run(['--record'], { bankFile, recordFile, ...quiet }), /right-answers\.json/);
    assert.throws(() => readFileSync(recordFile), /ENOENT/, 'recording made a record from nothing');
    assert.throws(() => loadRecord(recordFile), /right-answers\.json/);
    assert.throws(() => loadBank(join(dir, 'no-such-bank.js')), /no-such-bank\.js/);
  });
});

// --- the database -----------------------------------------------------------

test('the plan for the database retires what is listed and names what is not', () => {
  assert.deepEqual(
    planRetirement({ bankIds: ['a', 'b'], retiredIds: ['c'], liveDbIds: ['a', 'b', 'c', 'd'] }),
    { retire: ['c'], unexplained: ['d'] });
  // Nothing to do when the live rows are the bank, or when the retired id is
  // not live any more.
  assert.deepEqual(
    planRetirement({ bankIds: ['a', 'b'], retiredIds: ['c'], liveDbIds: ['a', 'b'] }),
    { retire: [], unexplained: [] });
  // An id the bank still holds is never retired, whatever the record lists.
  assert.deepEqual(
    planRetirement({ bankIds: ['a', 'b'], retiredIds: ['b'], liveDbIds: ['a', 'b'] }),
    { retire: [], unexplained: [] });
});

// --- the digest -------------------------------------------------------------

test('the digest is the SHA-256 of the ids, letters and wordings, in the order asked for', () => {
  const first = { a: { answer: 'A', text: 'x' }, b: { answer: 'C', text: 'y "z"' } };
  // printf '%s' '[["b","C","y \"z\""],["a","A","x"]]' | shasum -a 256
  assert.equal(digestOf(first, ['b', 'a']), 'e44e4a1b159109f3028ecf343efa47770edd638753fffb67230e9bf1798fa61c');
  assert.notEqual(digestOf(first, ['a', 'b']), digestOf(first, ['b', 'a']));
  assert.throws(() => digestOf(first, ['a', 'c']), /c/);
});

// --- the real bank and the real record --------------------------------------

const record = loadRecord();

// q01 … q99, q100 …
const idsFrom = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `q${String(a + i).padStart(2, '0')}`);

test('the bank agrees with the record of right answers', () => {
  assert.deepEqual(checkRightAnswers({ bank: loadBank(), record }), []);
});

// The check above compares the bank with the record, so it cannot see an edit
// made to both. The digests in PINNED hold the record itself. Each of the two
// below was worked out from the commit it names and not from the record, by
// this command, with the commit and the two numbers changed for the second:
//
//   git show f470cda:data/questions.js | node -e '
//     const w = {}; new Function("window", require("fs").readFileSync(0, "utf8"))(w);
//     const by = new Map(w.STEP1_QUESTIONS.map((q) => [q.id, q]));
//     const [a, b] = process.argv.slice(1).map(Number);
//     const t = [];
//     for (let n = a; n <= b; n++) {
//       const id = "q" + String(n).padStart(2, "0"); const q = by.get(id);
//       t.push([id, q.answer, q.options.find((o) => o.label === q.answer).text]);
//     }
//     console.log(require("crypto").createHash("sha256").update(JSON.stringify(t)).digest("hex"));
//   ' 1 280
//
// A digest that no longer matches means an entry under "first" was edited or
// taken out. That is never the fix: a right answer changes in the record as an
// entry under "changes" or "retired", and "first" stays as it was written.
const EDITED = 'an entry under "first" was edited or taken out; a first recording is never edited ' +
  '(README.md, "Editing a question that is live")';

// One entry for each run of questions, as it was first recorded. An entry is
// added when questions are added, in the commit that records them, and is
// never changed afterwards.
const PINNED = [
  {
    title: 'the first 280 recordings are the bank as it was when sign-up opened (commit f470cda)',
    from: 1, to: 280,
    digest: 'ea61edf2b3b0a1cff0e42f860570577e18806d5d12ade8c9a9a1e7865c8798c0',
  },
  {
    // git show 49f370f:data/questions.js | node -e '…' 281 444
    title: 'the recordings made on 2026-11-13 for q281 to q444 have not been edited',
    from: 281, to: 444,
    digest: '1c70f83c9624f281ac04ff4e64290ff639678440f3ffcee7df6c77c06ba59bd6',
  },
  {
    title: 'the recordings made on 2026-11-13 for q445 to q484 have not been edited',
    from: 445, to: 484,
    digest: 'd9f7a73ad5904411358923cffdb3a53655d671c9ec5d7f192587658d06e4c5bc',
  },
  {
    title: 'the recordings made on 2026-11-13 for q485 to q524 have not been edited',
    from: 485, to: 524,
    digest: '6e51c3a6d8e58e1a6116f453ffcfde08d9ce50a2b636fb1a93d6cb4c36483c13',
  },
  {
    title: 'the recordings made on 2026-11-13 for q525 to q564 have not been edited',
    from: 525, to: 564,
    digest: '1fa044b73822cc01f17ddf8ca7bf34a5bdeb8e9bd780d7af1398766e46befab5',
  },
  {
    title: 'the recordings made on 2026-11-14 for q565 to q604 have not been edited',
    from: 565, to: 604,
    digest: '3948a24afb674fdb5b0269e973ed137f81b2092df05d7088aa7759c30e082359',
  },
  {
    title: 'the recordings made on 2026-11-14 for q605 to q644 have not been edited',
    from: 605, to: 644,
    digest: 'e675518f6d3bf62f0051180f6a7669d605badb570d51aee34fa959a25039870f',
  },
  {
    title: 'the recordings made on 2026-11-14 for q645 to q684 have not been edited',
    from: 645, to: 684,
    digest: '39edee8512869394609e3c2fcd551486ce5c977688f06cdaa5441065be09e199',
  },
  {
    title: 'the recordings made on 2026-11-17 for q685 to q724 have not been edited',
    from: 685, to: 724,
    digest: '3701e75ea49acd4f36e3e8c03e7f159feef493439abd724f0d18f1b213098c91',
  },
  {
    title: 'the recordings made on 2026-11-17 for q725 to q764 have not been edited',
    from: 725, to: 764,
    digest: 'c9b8bb477cf065a1c4714c50e8c1239a8c4ed7756f81520d6f9e548207b3aeb4',
  },
  {
    title: 'the recordings made on 2026-11-17 for q765 to q804 have not been edited',
    from: 765, to: 804,
    digest: '8ca7e6f636be757fda7328035659f7862d4919856759aa284300149f328098e0',
  },
  {
    title: 'the recordings made on 2026-11-17 for q805 to q844 have not been edited',
    from: 805, to: 844,
    digest: '3fe001cae7d60c9b17e72e98c76d7b730206463ff03583612535f360edac3276',
  },
  {
    title: 'the recordings made on 2026-11-18 for q845 to q884 have not been edited',
    from: 845, to: 884,
    digest: '83c980a286f22805c3cc18d8411fedf62e3dab445163cd63e1f5dc6770561177',
  },
  {
    title: 'the recordings made on 2026-11-18 for q885 to q924 have not been edited',
    from: 885, to: 924,
    digest: 'd3c9c7a8a0092368959dedae6b3d66b7da4f9f58d7fc4d63a5e7ce0f5a4d04ed',
  },
  {
    title: 'the recordings made on 2026-11-18 for q925 to q964 have not been edited',
    from: 925, to: 964,
    digest: 'fe2159c40dc44422a142333cb7a510a805577d2d50a044593d62e951a6c8db7a',
  },
  {
    title: 'the recordings made on 2026-11-18 for q965 to q1004 have not been edited',
    from: 965, to: 1004,
    digest: 'ea3fefc983ddfbad94cdfc0e9783a4db7f9c49b2d0adc3a9673fa75fe7f4efa3',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1005 to q1044 have not been edited',
    from: 1005, to: 1044,
    digest: '5cb1fd62af0cc87383203b51f1517fb05799569ffb264ac09ab8dc34db5e6dd3',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1045 to q1084 have not been edited',
    from: 1045, to: 1084,
    digest: 'baed453c73ff863081f945f27ba6bba419c27dfa660c09dddf9c2eaaec70c38d',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1085 to q1124 have not been edited',
    from: 1085, to: 1124,
    digest: '473b178e7c209607d6123787b2e5df82287537b1b29ddc0ccddb515471c43164',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1125 to q1164 have not been edited',
    from: 1125, to: 1164,
    digest: '9d342ee03f0fa348361ac58309851a338dd4a3c0c03d8c9a8fbac4ed12abea74',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1165 to q1204 have not been edited',
    from: 1165, to: 1204,
    digest: '4c1c0b2259723c862e5f0d0dfb3b8c82734fea448451a0d07278b8c1d148d1ad',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1205 to q1244 have not been edited',
    from: 1205, to: 1244,
    digest: '9ededed1237cfdaf712ad317725bdf6de91d76d70469969743855c70db5a5e2f',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1245 to q1284 have not been edited',
    from: 1245, to: 1284,
    digest: '4ba58d96a19d96bf0d6467fa3c737e750a707352dc0a570837ef7cc8e5740699',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1285 to q1324 have not been edited',
    from: 1285, to: 1324,
    digest: '98d4c06e192951c1aae98d227824e28bae2f870f0e234ab73d41e2e736604d7a',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1325 to q1364 have not been edited',
    from: 1325, to: 1364,
    digest: 'a784379e8025dda363410068de7ac2cfbbcf5768eea75eb30a6df281be046168',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1365 to q1404 have not been edited',
    from: 1365, to: 1404,
    digest: 'd31f0aab2c32ba2b2d5d81d2a11cd1784b064e64b8808b965ce2514d2cba15ac',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1405 to q1444 have not been edited',
    from: 1405, to: 1444,
    digest: 'f3fb37168b79d2e5266418bb891a21dd100839550307d1e2e9e6e16ad985a8c4',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1445 to q1484 have not been edited',
    from: 1445, to: 1484,
    digest: '9a99b3a9f14998a930e019ddf637d1aab11380fe637be9a1b4ec67b4cb559e6e',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1485 to q1524 have not been edited',
    from: 1485, to: 1524,
    digest: 'f9248bb59766444cfe9486aac8461362060e9a7da279e535c5579930c3a93bfc',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1525 to q1564 have not been edited',
    from: 1525, to: 1564,
    digest: '70a4bab3b2ca9181306adec947b6075dd81ecddc86e1d8d8ad24063fa7913eab',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1565 to q1604 have not been edited',
    from: 1565, to: 1604,
    digest: '592973f6a6181e8bdc6ac18cd4e738d73297af3c9e7e368d794726cb0e3459c8',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1605 to q1644 have not been edited',
    from: 1605, to: 1644,
    digest: '57fcd3c87ebacbbd98ba950abef40cbfff9b827dd9418ee0fad6b4cc74de14cc',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1645 to q1684 have not been edited',
    from: 1645, to: 1684,
    digest: '2c104ada9a5a002982234239e2d93828f8e65d7e2804abaf05d64b922a076ae1',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1685 to q1724 have not been edited',
    from: 1685, to: 1724,
    digest: 'c3414f19b01f00de056029e9e28b27aba6b52a1c5ea8fe9e4b513caced1d6758',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1725 to q1764 have not been edited',
    from: 1725, to: 1764,
    digest: 'd0cd1bf018435dca75d3abc6d736e9121d7403546008366af5f18d4be9c1cefb',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1765 to q1804 have not been edited',
    from: 1765, to: 1804,
    digest: '9c9bfbdc953ab0a44fcc84d5292aadeab23c9e897f3fbcf27d9d039fa8f09c67',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1805 to q1844 have not been edited',
    from: 1805, to: 1844,
    digest: 'bfc60de5815b0ee1ededc45ab79c84ee2fbefe430e0c316367bb219836f3454c',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1845 to q1884 have not been edited',
    from: 1845, to: 1884,
    digest: 'd4c8f9cbcbfadb62eace86213bbb36ee7c9a2c680867d597ef4ac72dc64d0beb',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1885 to q1924 have not been edited',
    from: 1885, to: 1924,
    digest: 'fa53a83c050776b07e95893bc9a8ac10c97fc323403c4cecc1de55dc89ffeab8',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1925 to q1964 have not been edited',
    from: 1925, to: 1964,
    digest: '6b74aec03f1bf530985942f6cd382701868033de72c899d20cc5e2ca11b6caec',
  },
  {
    title: 'the recordings made on 2026-11-18 for q1965 to q2004 have not been edited',
    from: 1965, to: 2004,
    digest: '904249fd69c28ddce3cd08bcdcb58ebf74ac4ae21390701712038de1ce3fd03c',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2005 to q2044 have not been edited',
    from: 2005, to: 2044,
    digest: '1d8d9f3355f7957dce81f5592801191a0a2f3332c895fff4b41b7ce207c9a1b8',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2045 to q2084 have not been edited',
    from: 2045, to: 2084,
    digest: 'fe6afd76e92901f4bf3272520ba1b313064e31d8c0f2b1c744a094afbc93f811',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2085 to q2124 have not been edited',
    from: 2085, to: 2124,
    digest: 'bb195f88ee89d9bae68f8d04756ad7bd5139f75e5f74a15b2f0375c5263165ff',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2125 to q2164 have not been edited',
    from: 2125, to: 2164,
    digest: 'e881f86efca73d393c8d1f7a962f62d04d3cef3062979fe912f2154aaf0eae42',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2165 to q2204 have not been edited',
    from: 2165, to: 2204,
    digest: 'c128d23e15d59aa416da7216cccc7faf03b2b22e5596001740e486fa2a605e9f',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2205 to q2244 have not been edited',
    from: 2205, to: 2244,
    digest: '407e0580b5c7f940e71aaa088b3fc5fff4f285e73d97a7e2cd48a90279479b72',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2245 to q2284 have not been edited',
    from: 2245, to: 2284,
    digest: '1b3b268eca90df03f1fe25a832867e3578e13b73bc0d0692259d4fa004b1b4c5',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2285 to q2324 have not been edited',
    from: 2285, to: 2324,
    digest: '5333441d1e898a639c98edf0a30c99ca8e6f5b983b57452dbb5aaf28ba5a3f34',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2325 to q2364 have not been edited',
    from: 2325, to: 2364,
    digest: 'dab5b9731f758e38686b377f05718eb53044f57bd134d11555388710da4db5de',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2365 to q2404 have not been edited',
    from: 2365, to: 2404,
    digest: '39e96508ed63e2b90f68edf106d584419a09629c49d9e8ffbb3ba2b0e8403b31',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2405 to q2444 have not been edited',
    from: 2405, to: 2444,
    digest: 'fe1ab63e5b95477eb4d9e2fb74704ddfc6033d20337ea8174dfe1deb5b940716',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2445 to q2484 have not been edited',
    from: 2445, to: 2484,
    digest: '3b56070191e4647ec33a06e4566f7a30ff98080cf2cfe0be07a6fc59582dd7d7',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2485 to q2524 have not been edited',
    from: 2485, to: 2524,
    digest: 'd558be9febbe528db217db56b12683cf8f8142d3fd8796fe9a8d07e36df3bf3e',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2525 to q2564 have not been edited',
    from: 2525, to: 2564,
    digest: '4feb162555f6686e31f49edbd685ff257e0d37924c85c02e6a2d4ff9b12519c1',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2565 to q2604 have not been edited',
    from: 2565, to: 2604,
    digest: '5c8fca16addc55dfee0ea606476eb3be7ec940c4766edeb94019fd4bda1d15a1',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2605 to q2644 have not been edited',
    from: 2605, to: 2644,
    digest: 'fbf032a5a329259873c7c056564b6375cd7a70850320f5c79161cb121d326445',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2645 to q2684 have not been edited',
    from: 2645, to: 2684,
    digest: '8d88d9c13e66a260032b1fb4a0ac56efdefac248c9ab75355d81cb14888f686e',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2685 to q2724 have not been edited',
    from: 2685, to: 2724,
    digest: '3320b3f4aa0ddb2cab538c0900af0febfc9ca831516279807d9e051e6b7827e5',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2725 to q2764 have not been edited',
    from: 2725, to: 2764,
    digest: '242aadf877a26965254973ad7ba4c2b0b6b2c130af7987287846a69f5858c176',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2765 to q2804 have not been edited',
    from: 2765, to: 2804,
    digest: '2874f5ca19cea7c0f84f0de4ca3c86925c3d22496c4bd15246bcd56bbc13ef7b',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2805 to q2844 have not been edited',
    from: 2805, to: 2844,
    digest: 'e577d6ed91c8587fd903a13f15bb8d128617dd15638cddc36bd6dff4850b1011',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2845 to q2884 have not been edited',
    from: 2845, to: 2884,
    digest: 'b4c1a1ce1b058eff66665d3915d28b377b66b1193d65199596ab089902749c31',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2885 to q2924 have not been edited',
    from: 2885, to: 2924,
    digest: 'f7d15459e1213cb472325c79c4548220014dc2d7178fd365e7796527de52c917',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2925 to q2964 have not been edited',
    from: 2925, to: 2964,
    digest: '178d02937c22a04d755624245749450435cdee29fa2a87e7ec2c70a87b785baa',
  },
  {
    title: 'the recordings made on 2026-11-18 for q2965 to q3004 have not been edited',
    from: 2965, to: 3004,
    digest: 'b43182c9e32dd96219325df4ace5fbff7849436ac95ef19a97a2f086579e1e20',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3005 to q3044 have not been edited',
    from: 3005, to: 3044,
    digest: '038fdccc087bb648091ad31256be161bccc3fe95c75bb38f474920824c332945',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3045 to q3084 have not been edited',
    from: 3045, to: 3084,
    digest: 'cfc4ab4f77ae4523d77ed22704dce809a14577b3fa630d6bcfcbb7993079c68b',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3085 to q3124 have not been edited',
    from: 3085, to: 3124,
    digest: '108bf0759911a526cf18e05088b42ff9e47d048d6d38875c6fe015ef421acd08',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3125 to q3164 have not been edited',
    from: 3125, to: 3164,
    digest: '1d85febab2e65edef5f942e45a02cf392a497c72d48e13ecf635fed9d8c34c7c',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3165 to q3204 have not been edited',
    from: 3165, to: 3204,
    digest: '7e4172278775609c6038ade14ab4b7d6158b2f13a4fbfb205e2f96207d2454d5',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3205 to q3244 have not been edited',
    from: 3205, to: 3244,
    digest: 'b9825587e73c1a663b2ccf00939744ec787351080253b31553041ee29637c10e',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3245 to q3284 have not been edited',
    from: 3245, to: 3284,
    digest: 'bf81280b5df2ba3ea594657a4318a6e36424373297e861298974ba053f6c31a7',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3285 to q3324 have not been edited',
    from: 3285, to: 3324,
    digest: 'f3fdf26193104d348df85f223d6dbe036b3e3b6e8e721009461d6f5b4ceec865',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3325 to q3364 have not been edited',
    from: 3325, to: 3364,
    digest: '06118d0585edc48e95f6e0a3018a51356412ea56e1f35746cd21b9967aeb40a4',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3365 to q3404 have not been edited',
    from: 3365, to: 3404,
    digest: 'c5fbcd1ab1d7e2f07d2aaadea350bed74f200b6d708f9a2d68f23a3c9702aecc',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3405 to q3444 have not been edited',
    from: 3405, to: 3444,
    digest: 'd842d16d2b22e9fb534ddd5f48633290944649d3b6e3a7dfa424f21cdc9b3594',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3445 to q3484 have not been edited',
    from: 3445, to: 3484,
    digest: 'a9c2cbd9445d9daa9cabbf57eacf8f227829e24c77c1e34642fda3bc0aaaa7fb',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3485 to q3524 have not been edited',
    from: 3485, to: 3524,
    digest: 'ddffcd7c364f00ab281d1c7f8389c9e5eae62331d30a495d465ab76d2949486b',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3525 to q3564 have not been edited',
    from: 3525, to: 3564,
    digest: '32c00bade51185e6cde2a021e98d9db524fa44c316a3b9d7ac56d7f9df4fbcd9',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3565 to q3604 have not been edited',
    from: 3565, to: 3604,
    digest: 'f3366cd6eb664f449703e5ea236827e569953830443e98117731094f8ddc70aa',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3605 to q3644 have not been edited',
    from: 3605, to: 3644,
    digest: '4f42d087894d6cb5fa669ebec393d373ef2e5679b0f2655790f0a693c1766a5f',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3645 to q3684 have not been edited',
    from: 3645, to: 3684,
    digest: '8fa8a20fd3b7935f126148fcb03c12237682a8a238b712c4ae6780ca3a35358b',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3685 to q3724 have not been edited',
    from: 3685, to: 3724,
    digest: '07658c754874c2da3b8d699f3a58e3e3f3be9bd864196ebe1137a841504cd341',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3725 to q3764 have not been edited',
    from: 3725, to: 3764,
    digest: 'b570a7fcba8aff38b997ccb9ac4ba2ff29ce186e3a8a7051d29da8fdd21ff8c9',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3765 to q3804 have not been edited',
    from: 3765, to: 3804,
    digest: '078064fbe4e01768c8f82f95ee49070e0d7092ca0e7b9abb7a477170d7599058',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3805 to q3844 have not been edited',
    from: 3805, to: 3844,
    digest: 'a49fa9625ae3d49be6e020149e90aec55ba194ba57c6349f7a8b17c52f141ca1',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3845 to q3884 have not been edited',
    from: 3845, to: 3884,
    digest: '7a978f612bde9be7c0d0fe522de0176fd2cb2782de30e02bde65561d5d3f86cd',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3885 to q3924 have not been edited',
    from: 3885, to: 3924,
    digest: '949639f949b6b4981db6a58cf0d0bbe3547e70e87049dc4107abe06dcd0b642d',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3925 to q3964 have not been edited',
    from: 3925, to: 3964,
    digest: '89fb5e5119f5b473dbe0d9b6a175267a115266aebdaa198578324784dff7cee2',
  },
  {
    title: 'the recordings made on 2026-11-19 for q3965 to q4004 have not been edited',
    from: 3965, to: 4004,
    digest: 'fc477fc4f36dfe4679d9bf8877e197bc0e603d16a257417a72fa34f197046f0e',
  },
  {
    title: 'the amendment recordings for q4005 to q4026 have not been edited',
    from: 4005, to: 4026,
    digest: '613e3616ecab3ab689d7c5f022ed5b9b35eafe081104f1a3331f64290b354a43',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4027 to q4066 have not been edited',
    from: 4027, to: 4066,
    digest: 'a9c577cf490deb77901f26a86fe1b4450bb25076d8e17b3bde2a450961ef47df',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4067 to q4106 have not been edited',
    from: 4067, to: 4106,
    digest: 'cec44617eae875d563727ee4512cccf19aed98e292fb3b505d81cd8611ba8e53',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4107 to q4146 have not been edited',
    from: 4107, to: 4146,
    digest: '3bd288130f31a47ed0deab671e2844ac03ed2afbe9653b3cc4f6d830dbbef640',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4147 to q4186 have not been edited',
    from: 4147, to: 4186,
    digest: 'e2b14d21cef435d21b07a241e989a758aa9047ac13cde510491b7745494a49d8',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4187 to q4226 have not been edited',
    from: 4187, to: 4226,
    digest: '3e94ff661bf30d97e57bb53ccffac39eba015cd9ef5b931dec9567fe660ca082',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4227 to q4266 have not been edited',
    from: 4227, to: 4266,
    digest: 'a6b527ae4eb914c347c3446f66f93edcfb0222aeb63a156d0e346894ea72d34c',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4267 to q4306 have not been edited',
    from: 4267, to: 4306,
    digest: '04a6b2579ce1f856954b347f96b2a1bcb6ed6203a793f257dd64776615282ccc',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4307 to q4346 have not been edited',
    from: 4307, to: 4346,
    digest: '6792f1ff1be2d0a6ebf08bca7d8fee2f3c592fc72503ab8dc4ab4c6547d6d257',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4347 to q4386 have not been edited',
    from: 4347, to: 4386,
    digest: '97475e7b0e74c342d69f98305402f0739ecc37211de368899e505e9cf4e750d3',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4387 to q4426 have not been edited',
    from: 4387, to: 4426,
    digest: '804452ad22ca4d2411364f5f8379434ff00d35371cd938c8a189a6b36322c051',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4427 to q4466 have not been edited',
    from: 4427, to: 4466,
    digest: '6855a6c01c7ae36c89c408dc2c8accf749228bb6e6c88322b299ee7cdf2d2c94',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4467 to q4506 have not been edited',
    from: 4467, to: 4506,
    digest: '0535b43bfd747dabb9ce2a985d6c53b7e6654539d2ad01041e4d18d4d8979157',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4507 to q4546 have not been edited',
    from: 4507, to: 4546,
    digest: 'af6134a35ccf597ab4a23720a5ed667afa832d12ab8031a00e8fa2e2153d4230',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4547 to q4586 have not been edited',
    from: 4547, to: 4586,
    digest: '4657e4d6052660dc54d2a4ea263dfe027800b9dbd57b93846a0eedbf37d7814b',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4587 to q4626 have not been edited',
    from: 4587, to: 4626,
    digest: 'c5aaea471f34dce3671c397c8b0750a78ea8326af8305775a662c0d6b3a2dc1d',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4627 to q4666 have not been edited',
    from: 4627, to: 4666,
    digest: '67ac5d567401309a6ab842a6e62c359f7d58faf5ccbf5362bf75e425c7392975',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4667 to q4706 have not been edited',
    from: 4667, to: 4706,
    digest: '70d83f2c9f49749953d35863e97cad0b3ea5831eae3cc255af344e40ff896cba',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4707 to q4746 have not been edited',
    from: 4707, to: 4746,
    digest: '0370a3e9b45c01bf78cc4fe4433b58495944895f1f7f71df5f201a1d7977000a',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4747 to q4786 have not been edited',
    from: 4747, to: 4786,
    digest: '0b331d3442a0ba36870b5dc4bbb8029b0456b6f0503059fe97eabdc3e00c4b84',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4787 to q4826 have not been edited',
    from: 4787, to: 4826,
    digest: '6059448d1cc71f9fcddffe5b9ea6a934e9e94e5506f5b5934ba53dada3fbe8f0',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4827 to q4866 have not been edited',
    from: 4827, to: 4866,
    digest: '1ddc41842cb4ce859f92906f417c1ca545e122efbcb228f84c43ee73acf757bb',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4867 to q4906 have not been edited',
    from: 4867, to: 4906,
    digest: '7c059b687e07ede0c5eede12c692337c6e1cfac698c15d254e45de7712fc22da',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4907 to q4946 have not been edited',
    from: 4907, to: 4946,
    digest: '78cd28613685050d348403e96420323ea60d66a3f9b30e00e94f330d46d13c75',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4947 to q4986 have not been edited',
    from: 4947, to: 4986,
    digest: '5aad9b3c35da0914c39eabaab2c3c2c83822f563d1bba5a89d465868aacb21c1',
  },
  {
    title: 'the recordings made on 2026-11-19 for q4987 to q5022 have not been edited',
    from: 4987, to: 5022,
    digest: 'a11ef4773c2ca7d62383b7b5ee2310aa1c556efd0b9e6eeeba44eb28d6dc2931',
  },
  {
    title: 'the successor recordings for q5023 through q5023 are unchanged',
    from: 5023, to: 5023,
    digest: '917ab94379b4f0cb06cebcf24ded088778083cd6ba46173e00ad8ad648e83c20',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5024 to q5063 have not been edited',
    from: 5024, to: 5063,
    digest: 'fcab4db52290273dd0a419c98af0e199c5068b9b72451d273c51ddeca2a783cd',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5064 to q5103 have not been edited',
    from: 5064, to: 5103,
    digest: 'c8c942274d7692a16a3a2a42e5c1820f7512060a0afb930282c3b8eda20de9bc',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5104 to q5143 have not been edited',
    from: 5104, to: 5143,
    digest: '0add104b92e7f622b5444a6c3e3cbb7fc6a6da5006e8822b6360cb47e14dbef1',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5144 to q5183 have not been edited',
    from: 5144, to: 5183,
    digest: 'bca883f58c5a7d10638b32324d65c6b582e6afc5234e4eb04ab3a1080ea404b3',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5184 to q5223 have not been edited',
    from: 5184, to: 5223,
    digest: '34f094a14811aac34f31e2c4be6e43085839b3e9306c347a8acb033a6ad8edc2',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5224 to q5263 have not been edited',
    from: 5224, to: 5263,
    digest: '1ec545893456b63141e589d21f253cd4fbf59cd1525817db322bef2346dbd949',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5264 to q5303 have not been edited',
    from: 5264, to: 5303,
    digest: 'ffcf054289a652db5c474cc79d09799f43b30aea00a1faefa8ae9fe613790f7d',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5304 to q5343 have not been edited',
    from: 5304, to: 5343,
    digest: 'c56bdcc993cb6358557743f650d1f94b417db9e9971459f30fe849675b5478d6',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5344 to q5383 have not been edited',
    from: 5344, to: 5383,
    digest: '79a4b00f3515c9a5161daa59c0c80ccc70be09c10d44d5950bdbbfe90a817f20',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5384 to q5423 have not been edited',
    from: 5384, to: 5423,
    digest: '51cf918ffc2e47dcb44718b3406623e7669b2d37ad726ae328c4c30450773c5d',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5424 to q5463 have not been edited',
    from: 5424, to: 5463,
    digest: '1a0a905b64838bbc8e085ccce6a95d34be870a91df15eaacc19e561be5b35b27',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5464 to q5503 have not been edited',
    from: 5464, to: 5503,
    digest: 'd4e79ef670da2a33201ac3d60b80de9ab3e09f0dc7270fcc19ff19beee6e10c1',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5504 to q5543 have not been edited',
    from: 5504, to: 5543,
    digest: '2e8a0aeb59e9c499c33b0bad15e4676924313b08d51aec7f78625675a5dbe238',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5544 to q5583 have not been edited',
    from: 5544, to: 5583,
    digest: 'f3d6929d15a6cd0cfcffe32db558092466821e534fb1d046201e701639c1a6e0',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5584 to q5623 have not been edited',
    from: 5584, to: 5623,
    digest: 'd36400ef897d12e298db259bde568e5fd7bd80c14db53ec1dbb319393d752cb9',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5624 to q5663 have not been edited',
    from: 5624, to: 5663,
    digest: '4d258707a95547167035de217573086ce09c1b4bc622a1e361e5830bc085f0fd',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5664 to q5703 have not been edited',
    from: 5664, to: 5703,
    digest: '130dbf5ab5831f1e5a5618c42056334c5c23080f2ff91b666b49e936036e725b',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5704 to q5743 have not been edited',
    from: 5704, to: 5743,
    digest: 'f0ca4a9c7b4d3f3c6bf40d10b5aa1e8af78f2233cb803104a223468bff3ca206',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5744 to q5783 have not been edited',
    from: 5744, to: 5783,
    digest: '540b17258fb5d890657632fd6d2e8159c0d6aff7e7e9116402fb440efc08c1d8',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5784 to q5823 have not been edited',
    from: 5784, to: 5823,
    digest: '79d4e3b19fe0c1fa8c85fbae1c612c5d8de578a26523627806ce04810637f78a',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5824 to q5863 have not been edited',
    from: 5824, to: 5863,
    digest: '3faac18b2c65ca2bcd170a408b5db1714e62e095fe5cbe759afa38b24ea0c2fa',
  },
  {
    title: 'the recordings made on 2026-11-19 for q5864 to q5903 have not been edited',
    from: 5864, to: 5903,
    digest: 'bf84f9212bb23ccc17f464394dbe942cddbb0f3a289129b617ca570521917633',
  },
  {
    title: 'the recordings made on 2026-11-20 for q5904 to q5943 have not been edited',
    from: 5904, to: 5943,
    digest: '3327437e104280a65c18951610e45d67ca38dc0b9915e6f9635991005c68fe6b',
  },
  {
    title: 'the recordings made on 2026-11-20 for q5944 to q5983 have not been edited',
    from: 5944, to: 5983,
    digest: '6cf7aebb4d42f396c10f7477b764830283a848836fb8d72351ce57ff69aaf935',
  },
  {
    title: 'the recordings made on 2026-11-20 for q5984 to q6023 have not been edited',
    from: 5984, to: 6023,
    digest: 'f677bceaed1f700bbac94d14a5a54b69b1b973d98fa940a8f5b3d6b4ba6a91a1',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6024 to q6063 have not been edited',
    from: 6024, to: 6063,
    digest: '5a9eb8df16b964c745c2f6a227996023cd1cdff36050f60a22f80a4bb849674c',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6064 to q6103 have not been edited',
    from: 6064, to: 6103,
    digest: 'bf18b67ca01927261affdd1dfd4563bb5413192db78fa28899df8caf2af770b2',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6104 to q6143 have not been edited',
    from: 6104, to: 6143,
    digest: '7c315f9a7e08556db38b75c7fb4563f4a73179a7da16f1979e8c84e15fa4c80d',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6144 to q6183 have not been edited',
    from: 6144, to: 6183,
    digest: '2803a40294e4a8be0a4d1319bc90d554d547638129ba00250b8e3d783416f52f',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6184 to q6223 have not been edited',
    from: 6184, to: 6223,
    digest: '99a031e2abb9c75a7871c82bf878e2c065194e834ed9cf35663d079c21ceaaf3',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6224 to q6263 have not been edited',
    from: 6224, to: 6263,
    digest: '8c66b29a1e4ffd73e930ff8489f0c54359899aaddae71b8821b83896d97476d1',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6264 to q6303 have not been edited',
    from: 6264, to: 6303,
    digest: '1672793dca6d97bead61706d72c90da9320cdf3d90f27183dce8160ab804d860',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6304 to q6343 have not been edited',
    from: 6304, to: 6343,
    digest: '883b4ba0d19057f671540f43f5c368e60ef84d90d4a0c03cbaf379084cb9b5e0',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6344 to q6383 have not been edited',
    from: 6344, to: 6383,
    digest: '8f5a79fb829c563fe47d4fefb1009e177853217cf13634ce21b2001f4a8fdbae',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6384 to q6423 have not been edited',
    from: 6384, to: 6423,
    digest: 'ea0daec8569f7c0b74125a6b4ddabd3fc6d27a60a4517fcb2179657d32f0d43f',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6424 to q6463 have not been edited',
    from: 6424, to: 6463,
    digest: 'eea050a5f94db822ad3cf9c5ad0036df00080428dbdee74b654c2ae0eaab92fe',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6464 to q6503 have not been edited',
    from: 6464, to: 6503,
    digest: '129257e89db94cc6670c854bd99a73d24a33fc8b4461471732c7497d7899bfab',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6504 to q6543 have not been edited',
    from: 6504, to: 6543,
    digest: 'fc4e9ebdbbaa30b9a89ba4e9c14076d3717eb98fb881dfd1fd8f3596104725fc',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6544 to q6583 have not been edited',
    from: 6544, to: 6583,
    digest: 'a73149e5f3add9c5ed189511710937d8368de114585a48f4a3c94e9cd62779a8',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6584 to q6623 have not been edited',
    from: 6584, to: 6623,
    digest: 'b525d7e6b4f3da06004e3758349d66c3bdb2a2b44109b6e60a57b710a97d802f',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6624 to q6663 have not been edited',
    from: 6624, to: 6663,
    digest: 'd2bf57c957698a77a59663a2a295f4956a2e9d46868a62cdcbe48907be32d2f9',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6664 to q6703 have not been edited',
    from: 6664, to: 6703,
    digest: '86a8d4c2b5ed9791ce15c496a36deba57d639057c450b8f00106b05562ab025a',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6704 to q6743 have not been edited',
    from: 6704, to: 6743,
    digest: 'a49e756eb2b4e13cb96816cb526e6bd041ced91e8be3c2b31bd3f6f4d678630d',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6744 to q6783 have not been edited',
    from: 6744, to: 6783,
    digest: 'e5f94575948e52b6cc8758e7e63d1767996998ef84ddf2f57c53a67fba6dae30',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6784 to q6823 have not been edited',
    from: 6784, to: 6823,
    digest: 'e0f65350d7b059467c3ab7f6cd83b6453e8f4e3dc4eb81041b3bd1e361e19cb7',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6824 to q6863 have not been edited',
    from: 6824, to: 6863,
    digest: 'd449b0aba00bffcb762f806bde2f25af41cd1fb998056c526d26810e8159e631',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6864 to q6903 have not been edited',
    from: 6864, to: 6903,
    digest: 'e8bf4c4eaf02f5ae10697cd1da8fa6f672180a56466e9e6ff05e0ecc85fa81e6',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6904 to q6943 have not been edited',
    from: 6904, to: 6943,
    digest: '757e2ce93dc0128cacf7831a77e613f0e66103a85405a6c5a102460d77f7dd4c',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6944 to q6983 have not been edited',
    from: 6944, to: 6983,
    digest: '40f3fd621f7d4e8262494080ac0bc122a1ced43854daedc598b6746d6ad30a44',
  },
  {
    title: 'the recordings made on 2026-11-20 for q6984 to q7023 have not been edited',
    from: 6984, to: 7023,
    digest: 'c8b6a12577392fffc9b2d8a55565190950da210a2686959ac3c15ba358e6dc58',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7024 to q7063 have not been edited',
    from: 7024, to: 7063,
    digest: '808d52338232854c79953fe9f4bf3a43c762aed7026d08609bafc4cdf3bb0356',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7064 to q7103 have not been edited',
    from: 7064, to: 7103,
    digest: 'ca1a76092af23528a94571417d70fdbd01e7a943b141617f699b96709c650188',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7104 to q7143 have not been edited',
    from: 7104, to: 7143,
    digest: '023c2655e7ddfed20175859965059b63377ecad10a5e5b2c045a263c3e2de4bf',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7144 to q7183 have not been edited',
    from: 7144, to: 7183,
    digest: '99e47ad68b1802ab5778a91e95f740d70532f9d40b5515fa857829045eaa080a',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7184 to q7223 have not been edited',
    from: 7184, to: 7223,
    digest: '480af14a9fb63c59c9524bfb350fc1788c10ce34fee860876c4dedf99756ac0a',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7224 to q7263 have not been edited',
    from: 7224, to: 7263,
    digest: '85cb202e45f3bb9c76c85edc19ff0b12b013e382fadc7af2a0a8b04977e405e4',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7264 to q7303 have not been edited',
    from: 7264, to: 7303,
    digest: '2f93df9ae3e483f57b2b49c8e2bb6bafaa5e54adafa2725b97b4e22d5507aa30',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7304 to q7343 have not been edited',
    from: 7304, to: 7343,
    digest: '5bbd1d1ef67779e8f881e6ab1e7232d42ef2425257a077c119cbc64cb9d4b22d',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7344 to q7383 have not been edited',
    from: 7344, to: 7383,
    digest: '1dbd37a8691bb1a69fcd6c462985f917b3c42f89a6d0406847b72777e0af5dd5',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7384 to q7423 have not been edited',
    from: 7384, to: 7423,
    digest: 'a8228b65e619d7dc3acb6615769301d703def7a40da61cb97b0246487bdd9c53',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7424 to q7463 have not been edited',
    from: 7424, to: 7463,
    digest: 'bf1e5961358b94e9bd0bce3d9622407bcb82d956f31464594d8dc3d582cf239e',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7464 to q7503 have not been edited',
    from: 7464, to: 7503,
    digest: '25a0cbdfa64dcbd57206ff6dec5f8c07b2722a0333ccc3f60ac7fb75a2d9945d',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7504 to q7543 have not been edited',
    from: 7504, to: 7543,
    digest: 'c56b8cb4d24157f40103967c44433f84ff4a4e87811eb5ef464ca684c8c5a429',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7544 to q7583 have not been edited',
    from: 7544, to: 7583,
    digest: '6ec1561f31dafb2857adbedb6ae4313f2732a60a559acb2842c9f09be7d6e19b',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7584 to q7623 have not been edited',
    from: 7584, to: 7623,
    digest: '0c4f0cfcdd99bafc39f3049964b7307d1cccb7c670e80ac9c844047d4bd7d83b',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7624 to q7663 have not been edited',
    from: 7624, to: 7663,
    digest: '88d59ab4119e3a67e5281300cbcd2b8252088226a34fd3f69680c0b1cc90fb9a',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7664 to q7703 have not been edited',
    from: 7664, to: 7703,
    digest: '2005804ed5c3abd5df0828a8c21eaee48c10cd96cb1123c78af5672e1d459079',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7704 to q7743 have not been edited',
    from: 7704, to: 7743,
    digest: '64f4140f94e3220e7c1b148a465146b113021d791d7f67597babfb36c8f7d2bc',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7744 to q7783 have not been edited',
    from: 7744, to: 7783,
    digest: '9a346cfd5e651b413bee4cb50b83341c8e0ebe4789a3f342a5174c3c74ea97c1',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7784 to q7823 have not been edited',
    from: 7784, to: 7823,
    digest: '0d9eff18067a99056a5e2bdf58bc341c92ede6066b4871cdbe968af48ef6e2d0',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7824 to q7863 have not been edited',
    from: 7824, to: 7863,
    digest: 'ce6e70c24cf68de6db4ab722b4c661c591beff413b818f30af28ebd0fbaf9b95',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7864 to q7903 have not been edited',
    from: 7864, to: 7903,
    digest: '6b59005c21b083db7b8316c1041f4b6e64c340fb496994e65c406f9bd91af06e',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7904 to q7943 have not been edited',
    from: 7904, to: 7943,
    digest: 'b6ebba59db447be668a6decb3230c3e13a50458ee15fa0fe7743a73d89ab0504',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7944 to q7983 have not been edited',
    from: 7944, to: 7983,
    digest: '7bab04bc4702a167f29cae458225ccac6884be40eaa9e9ccd46cc7b9cae6c379',
  },
  {
    title: 'the recordings made on 2026-11-20 for q7984 to q8023 have not been edited',
    from: 7984, to: 8023,
    digest: 'fab318697c12bb691b9b7a5ef0641d6ac8d7b4c182e3de9eb2127e8b082f508e',
  },
];

test('question numbers are written q01 to q99, then q100', () => {
  assert.deepEqual(idsFrom(98, 101), ['q98', 'q99', 'q100', 'q101']);
});

for (const { title, from, to, digest } of PINNED) {
  test(title, () => {
    assert.equal(digestOf(record.first, idsFrom(from, to)), digest, EDITED);
  });
}

// The ids under "first" that no entry of `pinned` names.
function notHeld(first, pinned) {
  const held = new Set(pinned.flatMap(({ from, to }) => idsFrom(from, to)));
  return Object.keys(first).filter((id) => !held.has(id));
}

// What to say about them. When they are one run of question numbers, that is
// the entry to add to PINNED, with its digest worked out.
function howToHold(first, loose) {
  const one = loose.length === 1;
  const said = `${loose.length} recording${one ? '' : 's'} under "first" ${one ? 'is' : 'are'} ` +
    `held by no digest in this file: ${loose.join(', ')}.`;
  const numbers = loose.map((id) => (/^q\d+$/.test(id) ? Number(id.slice(1)) : NaN)).sort((a, b) => a - b);
  const [from, to] = [numbers[0], numbers[numbers.length - 1]];
  const oneRun = numbers.every(Number.isInteger) && to - from + 1 === numbers.length &&
    idsFrom(from, to).every((id) => loose.includes(id));
  if (!oneRun) {
    return `${said} They are not one run of question numbers, so PINNED cannot name them as it is ` +
      'written; give it a way to, in the commit that records them.';
  }
  const [a, b] = [idsFrom(from, from)[0], idsFrom(to, to)[0]];
  return `${said} In the commit that records ${one ? 'it' : 'them'}, add this entry to PINNED, ` +
    'with the day of the recording in its title:\n' +
    '  {\n' +
    `    title: 'the recordings made on YYYY-MM-DD for ${a} to ${b} have not been edited',\n` +
    `    from: ${from}, to: ${to},\n` +
    `    digest: '${digestOf(first, idsFrom(from, to))}',\n` +
    '  },';
}

// A digest holds only the numbers it names. A question added after q444 is
// recorded by `node tools/right-answers.mjs --record`, and until its recording
// has an entry in PINNED it could be edited together with the bank and nothing
// in this file would fail. So a recording that no digest holds fails here, and
// the failure gives the entry to add.
test('a recording that no digest names is found, and the entry to add for it is given', () => {
  const first = Object.fromEntries(
    idsFrom(1, 5).map((id) => [id, { answer: 'A', text: `The right answer of ${id}` }]));
  assert.deepEqual(notHeld(first, [{ from: 1, to: 5 }]), []);
  assert.deepEqual(notHeld(first, [{ from: 1, to: 2 }, { from: 3, to: 3 }]), ['q04', 'q05']);
  assert.deepEqual(notHeld(first, []), idsFrom(1, 5));

  const said = howToHold(first, ['q04', 'q05']);
  assert.match(said, /2 recordings under "first" are held by no digest in this file: q04, q05\./);
  assert.ok(said.includes('from: 4, to: 5'), said);
  assert.ok(said.includes(digestOf(first, ['q04', 'q05'])), said);
  assert.match(howToHold(first, ['q05']), /1 recording under "first" is held by no digest in this file: q05\./);

  // Ids that are not one run of question numbers get no ready-made entry.
  const odd = { ...first, x9: { answer: 'B', text: 'Another' } };
  assert.deepEqual(notHeld(odd, [{ from: 1, to: 5 }]), ['x9']);
  assert.doesNotMatch(howToHold(odd, ['q02', 'x9']), /from:/);
  assert.doesNotMatch(howToHold(first, ['q02', 'q04']), /from:/);
});

test('every recording is held by one of the digests in this file', () => {
  const loose = notHeld(record.first, PINNED);
  assert.deepEqual(loose, [], loose.length ? howToHold(record.first, loose) : '');
});
