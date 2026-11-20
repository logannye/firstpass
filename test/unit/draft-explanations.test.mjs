// Draft explanations (tools/draft-explanations.mjs, data/draft-explanations.json):
// written, each statement with the page it was checked on, and read by no
// one yet. A draft carries no approval and reaches no student: it is not in
// the manifest, is not seeded, and is not a file the site serves. It becomes
// an approved entry only by `approve`, which is given the reviewer's name,
// the time of the review and its source, and writes none of them itself.
//
// Design: docs/superpowers/specs/2026-11-17-explanations-in-parts-design.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionHash, approvedParts, textOf } from '../../lib/exam/explanations.ts';
import { validateManifest, loadExplanations } from '../../tools/approved-explanations.mjs';
import { loadBank } from '../../tools/right-answers.mjs';
import { validateDrafts, approveDrafts, sheetOf, loadDrafts, LAST_BOOK_PAGE } from '../../tools/draft-explanations.mjs';
import { resolveAsset, resolveSampleAsset } from '../../lib/exam-assets.ts';

const question = (id = 'fixture') => ({
  id, system: 'cardiovascular', stem: 'Fixture <b>question</b>', answer: 'B',
  options: [{ label: 'A', text: 'First' }, { label: 'B', text: 'Second' }, { label: 'C', text: 'Third' }],
});
const PARTS = { point: 'The point.', right: 'Why the second.', wrong: { A: 'Not the first.', C: 'Not the <i>third</i>.' } };
const CHECKS = [
  { part: 'point', statement: 'A fact in the point.', page: 296 },
  { part: 'right', statement: 'A fact about the key.', page: 297 },
  { part: 'wrong.A', statement: 'A fact about the first.', page: 12 },
  { part: 'wrong.C', statement: 'A fact about the third.', page: null, note: 'not found in the book' },
];
const draft = (q, over = {}) => ({ id: q.id, questionHash: questionHash(q), parts: PARTS, checks: CHECKS, ...over });
const file = (...drafts) => ({ version: 1, pagesOf: 'Fixture book for the exam, 2026', citeAs: 'Fixture Book 2026', drafts });
const EMPTY = { version: 1, explanations: [] };
const REVIEW = { reviewedBy: 'Fixture reviewer', reviewedAt: '2026-11-17T20:00:00Z', source: 'fixture-review-v1' };

test('a draft is the parts of its question, as it is today, with a check for every part', () => {
  const q = question();
  assert.deepEqual([...validateDrafts([q], file(draft(q))).keys()], ['fixture']);
  const without = (part) => CHECKS.filter((check) => check.part !== part);
  for (const [why, bad] of [
    ['a question the bank does not have', draft(q, { id: 'other' })],
    ['a question changed since the draft was written', draft(q, { questionHash: '0'.repeat(64) })],
    ['parts that are not this question\'s', draft(q, { parts: { ...PARTS, wrong: { A: 'x' } } })],
    ['a part with no check', draft(q, { checks: without('wrong.A') })],
    ['no checks', draft(q, { checks: [] })],
    ['a check on a part the draft does not have', draft(q, { checks: [...CHECKS, { part: 'wrong.B', statement: 'x', page: 1 }] })],
    ['a check with no statement', draft(q, { checks: [...without('point'), { part: 'point', statement: ' ', page: 1 }] })],
    ['a page that is not a page of the book', draft(q, { checks: [...without('point'), { part: 'point', statement: 'x', page: LAST_BOOK_PAGE + 1 }] })],
    ['a page that is not a whole number', draft(q, { checks: [...without('point'), { part: 'point', statement: 'x', page: '296' }] })],
    ['no page and no word on why', draft(q, { checks: [...without('point'), { part: 'point', statement: 'x', page: null }] })],
    ['a field a check does not have', draft(q, { checks: [...without('point'), { part: 'point', statement: 'x', page: 1, verified: true }] })],
  ]) assert.throws(() => validateDrafts([q], file(bad)), /fixture|other/, why);
  assert.throws(() => validateDrafts([q], file(draft(q), draft(q))), /fixture/, 'the same question twice');
  assert.throws(() => validateDrafts([q], { version: 2, pagesOf: 'x', drafts: [] }));
  assert.throws(() => validateDrafts([q], { version: 1, citeAs: 'x', drafts: [] }), /pagesOf/);
  // Every reference names its book, so the file has to say what to call it.
  assert.throws(() => validateDrafts([q], { version: 1, pagesOf: 'x', drafts: [] }), /citeAs/);
});

test('a draft carries no approval: any field of a review on it is refused', () => {
  const q = question();
  for (const over of [{ status: 'approved' }, { status: 'draft' }, { reviewedBy: 'Someone' }, { reviewedAt: '2026-11-17T00:00:00Z' }, { source: 'x' }, { text: 'x' }]) {
    assert.throws(() => validateDrafts([q], file(draft(q, over))), /fixture/, JSON.stringify(over));
  }
  // And a question that is already approved has no draft.
  const approved = { id: q.id, status: 'approved', questionHash: questionHash(q), text: 'Reviewed.', ...REVIEW };
  assert.throws(() => validateDrafts([q], file(draft(q)), { version: 1, explanations: [approved] }), /fixture/);
});

test('approving moves a draft into the manifest with the review it was given, and leaves the rest drafts', () => {
  const bank = [question('one'), question('two')];
  const drafts = file(draft(bank[0]), draft(bank[1]));
  const out = approveDrafts({ bank, drafts, manifest: EMPTY, ids: ['two'], ...REVIEW });
  assert.deepEqual(out.drafts.drafts.map((d) => d.id), ['one']);
  assert.deepEqual(out.manifest.explanations, [{
    id: 'two', status: 'approved', questionHash: questionHash(bank[1]), text: textOf(PARTS, bank[1]), parts: PARTS,
    ...REVIEW, pagesOf: 'Fixture book for the exam, 2026', checks: CHECKS,
  }]);
  // What was given is not changed.
  assert.equal(drafts.drafts.length, 2);
  assert.equal(EMPTY.explanations.length, 0);
  // The manifest it wrote is one the seed accepts, and a student would be shown its parts.
  const stored = validateManifest(bank, out.manifest).get('two');
  assert.deepEqual(approvedParts({ ...bank[1], explanation: stored }), PARTS);
  assert.equal('checks' in stored, false, 'the pages stay in the repository');
  // And the files it wrote are still valid together.
  assert.equal(validateDrafts(bank, out.drafts, out.manifest).size, 1);
});

test('nothing is approved without the review\'s own name, time and source, or for a question that has no draft', () => {
  const bank = [question('one')];
  const base = { bank, drafts: file(draft(bank[0])), manifest: EMPTY, ids: ['one'], ...REVIEW };
  for (const [why, over] of [
    ['no name', { reviewedBy: '' }], ['no name at all', { reviewedBy: undefined }],
    ['no time', { reviewedAt: undefined }], ['a time that is not a UTC time', { reviewedAt: '2026-11-17' }],
    ['no source', { source: ' ' }],
    ['no questions', { ids: [] }], ['a question with no draft', { ids: ['two'] }], ['a question named twice', { ids: ['one', 'one'] }],
    ['a draft that is not valid', { drafts: file(draft(bank[0], { questionHash: '0'.repeat(64) })) }],
  ]) assert.throws(() => approveDrafts({ ...base, ...over }), Error, why);
});

test('the sheet shows each draft with its question, its key and its pages, and runs none of their words', () => {
  const q = question();
  const html = sheetOf([q], file(draft(q)));
  assert.ok(html.includes('fixture'));
  assert.ok(html.includes('Fixture &lt;b&gt;question&lt;/b&gt;'));
  assert.ok(html.includes('Not the &lt;i&gt;third&lt;/i&gt;.'));
  assert.doesNotMatch(html, /<b>question|<i>third/);
  assert.ok(html.includes('Fixture book for the exam, 2026'));
  // A page is the page of the physical book, and only that: no page of a PDF.
  // And every reference names the book it is a page of.
  assert.match(html, /<span class="page">Fixture Book 2026, p\. 296<\/span>/);
  assert.doesNotMatch(html, /PDF/);
  const references = [...html.matchAll(/<span class="page">(.*?)<\/span>/g)].map((m) => m[1]);
  assert.equal(references.length, CHECKS.length);
  for (const reference of references) assert.ok(reference.includes('Fixture Book 2026'), reference);
  assert.ok(html.includes('Not in Fixture Book 2026: not found in the book'));
  assert.match(html, /B\. Second[^<]*<span[^>]*>Correct answer/);
  // A figure of the bank's is written into the page, so the page is whole
  // wherever it is opened.
  const pictured = { ...q, media: { src: 'img/q379-forced-expiration.svg', alt: 'Four curves' } };
  const withFigure = sheetOf([pictured], file(draft(pictured)));
  assert.match(withFigure, /<img src="data:image\/svg\+xml;base64,[A-Za-z0-9+\/=]+" alt="Four curves">/);
  // Its script holds no draft text a browser would read as markup.
  const script = html.slice(html.indexOf('<script>'));
  assert.doesNotMatch(script.replace(/<\/script>\s*<\/body>\s*<\/html>\s*$/, ''), /<\/script/);
});

test('the drafts file is not a file the site serves, signed in or not', () => {
  assert.equal(resolveAsset(['data', 'draft-explanations.json']), null);
  assert.equal(resolveSampleAsset(['data', 'draft-explanations.json']), null);
});

function unqualifiedPageReference(text, citeAs) {
  const withoutBookReferences = text
    .replaceAll(`${citeAs} pp. `, '#')
    .replaceAll(`${citeAs} p. `, '#');
  return withoutBookReferences.match(/\b(?:pages?|book|pp?\.) ?\d+/i)?.[0];
}

test('a node label and a qualified source in separate fields do not form a bare page reference', () => {
  const book = 'First Aid 2026';
  assert.equal(unqualifiedPageReference('Q is downstream of P.', book), undefined);
  assert.equal(unqualifiedPageReference('First Aid 2026 p. 96, lymph nodes.', book), undefined);
  assert.equal(unqualifiedPageReference('Compare P. First Aid 2026 p. 96.', book), undefined);
  assert.equal(unqualifiedPageReference('Compare First Aid 2026 pp. 95–96 with p. 110.', book), 'p. 110');
  assert.equal(unqualifiedPageReference('See page 96.', book), 'page 96');
});

test('the repository\'s own drafts are valid against its bank and its manifest', () => {
  const file = loadDrafts();
  const bank = loadBank();
  const manifest = loadExplanations();
  const approved = validateManifest(bank, manifest);
  const drafts = validateDrafts(bank, file, manifest);
  const unpaired = bank.filter(q => !approved.has(q.id) && !drafts.has(q.id));
  assert.deepEqual(unpaired.map(q => q.id), [], 'every new question needs its paired explanation');
  // A page named inside a note or a statement names its book too.
  for (const draft of drafts.values()) {
    for (const check of draft.checks) {
      for (const text of [check.statement, check.note ?? '']) {
        const bare = unqualifiedPageReference(text, file.citeAs);
        assert.equal(bare, undefined, `${draft.id} ${check.part}: "${bare}" does not say which book`);
      }
    }
  }
});
