// tools/audit-bank.mjs is what the question bank will be steered by, so its
// classifiers and its arithmetic are tested on items whose answers are known,
// and the committed report is held to the bank it claims to describe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { audit, render, loadBank, loadSpec, leadIn, task, patient, ageBand, setting } from '../../tools/audit-bank.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const spec = loadSpec();

const item = (over) => Object.assign({
  id: 'x', system: 'cardiovascular', competency: 'medical-knowledge',
  stem: 'A 30-year-old woman comes to the office because of fatigue. Which of the following is the most likely diagnosis?',
  options: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((text, i) => ({ label: 'ABCDE'[i], text })),
  answer: 'A',
}, over);

test('leadIn is the final question, and null when a stem has none', () => {
  assert.equal(leadIn('He is 5. Is he well? Which of the following is the most likely cause?'), 'Which of the following is the most likely cause?');
  assert.equal(leadIn('A statement with no question.'), null);
});

test('task classifies the closing questions it was written for', () => {
  const cases = [
    ['Which of the following is the most likely diagnosis?', 'diagnosis'],
    ['Which of the following best explains his hypoxemia?', 'mechanism / pathophysiology'],
    ['Which of the following best describes the mechanism of action of this drug?', 'drug mechanism / pharmacology'],
    ['Occlusion of which of the following arteries best accounts for these findings?', 'anatomic location / structure'],
    ['Which of the following is the sensitivity of the new assay?', 'calculation / study interpretation'],
    ['Which of the following is the most appropriate response by the physician?', 'communication / professional response'],
    ['Which of the following is the most likely cause of his hearing loss?', 'cause / etiology'],
    ['Which of the following colours is nicest?', 'other'],
    [null, 'no closing question'],
  ];
  for (const [lead, want] of cases) assert.equal(task(lead), want, String(lead));
});

test('patient, ageBand and setting read the opening of a vignette', () => {
  assert.deepEqual(patient('A 6-month-old boy is brought to the emergency department.'), { kind: 'patient vignette', sex: 'male', ageYears: 0.5 });
  assert.equal(patient('Investigators evaluate a new assay in 200 samples.').kind, 'no patient (experiment, study or concept)');
  assert.equal(ageBand(0.5), 'infant (<1 y)');
  assert.equal(ageBand(17), 'adolescent (13–17 y)');
  assert.equal(ageBand(65), 'older adult (65+ y)');
  assert.equal(ageBand(null), 'not stated');
  assert.equal(setting('A 6-month-old boy is brought to the emergency department.'), 'emergency department');
  assert.equal(setting('A 40-year-old man comes to the office because of cough.'), 'office / clinic');
  assert.equal(setting('A 40-year-old man has had cough for 2 weeks.'), 'not stated / other');
});

test('audit measures a bank whose answers are known', () => {
  const bank = [
    item({ id: 'a' }),
    item({ id: 'b', system: 'gastrointestinal', competency: 'patient-care-diagnosis', answer: 'C',
           options: [{ label: 'A', text: 'x' }, { label: 'B', text: 'y' }, { label: 'C', text: 'the longest option by far' }, { label: 'D', text: 'z' }] }),
    item({ id: 'c', options: [{ label: 'A', text: 'x' }, { label: 'B', text: 'y' }, { label: 'C', text: 'z' }], answer: 'A', media: { src: 'i.png', alt: '' } }),
    item({ id: 'd', disciplines: ['pathology', 'physiology'], stem: 'Which of the following is NOT a cause?' }),
  ];
  const r = audit(bank, spec);
  assert.equal(r.size, 4);
  const cv = r.systems.find((s) => s.key === 'cardiovascular');
  assert.equal(cv.n, 3); assert.equal(cv.pct, 75); assert.equal(cv.verdict, 'above');
  assert.equal(r.systems.find((s) => s.key === 'human-development').verdict, 'below');
  assert.deepEqual(r.format.optionCounts.map((x) => [x.key, x.n]), [['3', 1], ['4', 1], ['5', 2]]);
  assert.deepEqual(r.format.belowMinOptions, ['c'], 'the published minimum is four options');
  assert.equal(r.format.withMedia, 1);
  assert.deepEqual([r.format.withDrawing, r.format.withPicture], [0, 1], 'a figure that is not an SVG is a picture');
  assert.deepEqual(r.construction.negativeLeadIn, ['d']);
  assert.equal(r.construction.keyIsLongest.n, 1);
  assert.equal(r.disciplines.tagged, 1);
  // An empty array is a classification and stays in the denominator.
  const two = audit([item({ id: 'p', disciplines: ['pathology'] }), item({ id: 'n', disciplines: [] })], spec);
  assert.equal(two.disciplines.tagged, 2);
  assert.deepEqual(two.disciplines.unclassified, ['n']);
  assert.equal(two.disciplines.rows.find((d) => d.key === 'pathology').pct, 50);
  const fmt = audit([
    item({ id: 't', optionHeaders: ['A', 'B'], options: [{ label: 'A', text: '↑, ↓', cells: ['↑', '↓'] }, { label: 'B', text: '↓, ↑', cells: ['↓', '↑'] }] }),
    item({ id: 'g', stemBlocks: [{ type: 'paragraph', text: 'x' }, { type: 'chart', values: [1, 2] }] }),
  ], spec).format;
  assert.equal(fmt.arrowTables, 1);
  assert.equal(fmt.arrowOptions, 0, 'an arrow table is not also counted as prose');
  assert.equal(fmt.withGraph, 1);
  assert.equal(fmt.withMedia, 0, 'a drawn graph is not an image');
  assert.equal(r.disciplines.rows.find((d) => d.key === 'pathology').n, 1, 'an item counts toward every discipline it carries');
  assert.equal(r.disciplines.rows.find((d) => d.key === 'physiology').n, 1);
  assert.match(render(r, spec, '2000-01-01'), /below minimum:\*\* c/);
});

test('the specification carries the published format facts the audit reads', () => {
  assert.equal(spec.itemFormat.minOptions, 4);
  assert.equal(spec.itemFormat.format, 'single-best-answer');
  assert.match(spec.itemFormat._source.url, /^https:\/\/www\.usmle\.org\//);
  assert.equal(Object.keys(spec.disciplines).filter((k) => !k.startsWith('_')).length, 11);
  for (const [k, row] of Object.entries(spec.disciplines)) if (!k.startsWith('_')) assert.ok(row.min < row.max && row.label, k);
  assert.equal(spec._form.on_or_after_2026_05_14.blocks * spec._form.on_or_after_2026_05_14.maxItemsPerBlock, 280);
});

test('docs/BANK-AUDIT.md is the audit of the bank as committed', () => {
  const committed = readFileSync(join(root, 'docs/BANK-AUDIT.md'), 'utf8');
  const date = /on (\d{4}-\d{2}-\d{2}) from/.exec(committed);
  assert.ok(date, 'the report states when it was generated');
  assert.equal(committed, render(audit(loadBank(), spec), spec, date[1]) + '\n',
    'docs/BANK-AUDIT.md is stale — run `node tools/audit-bank.mjs --write`');
});
