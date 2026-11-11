// Figures are drawn by tools/gen-figures.mjs, never edited by hand and never
// copied from anywhere. This file keeps three things true: the committed SVGs
// are exactly what the generator draws, every figure an item names exists (and
// every figure that exists is used), and a figure's alternative text does not
// hand over the finding the item asks the examinee to read off it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FIGURES } from '../../tools/gen-figures.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const win = {};
new Function('window', readFileSync(join(root, 'data/questions.js'), 'utf8'))(win);
const QUESTIONS = win.STEP1_QUESTIONS;
const withMedia = QUESTIONS.filter((q) => q.media);
const keyText = (q) => q.options.find((o) => o.label === q.answer).text;

test('the committed figures are what the generator draws', () => {
  for (const [name, draw] of Object.entries(FIGURES)) {
    const file = join(root, 'img', name);
    assert.ok(existsSync(file), `${name} is missing: run node tools/gen-figures.mjs`);
    assert.equal(readFileSync(file, 'utf8'), draw(), `${name} differs from the generator's output`);
  }
});

test('every item figure exists, and every figure is used by exactly one item', () => {
  const used = withMedia.map((q) => q.media.src);
  for (const q of withMedia) {
    assert.match(q.media.src, /^img\/q\d+-[a-z-]+\.svg$/, `${q.id}: unexpected figure path ${q.media.src}`);
    assert.ok(q.media.src.startsWith(`img/${q.id}-`), `${q.id}: figure ${q.media.src} is named for another item`);
    assert.ok(existsSync(join(root, q.media.src)), `${q.id}: ${q.media.src} does not exist`);
  }
  assert.equal(new Set(used).size, used.length, 'two items share a figure');
  const onDisk = readdirSync(join(root, 'img')).filter((f) => f.endsWith('.svg')).map((f) => `img/${f}`).sort();
  assert.deepEqual([...used].sort(), onDisk, 'img/ holds a figure no item uses, or an item names one that is not there');
  assert.deepEqual(onDisk, Object.keys(FIGURES).map((f) => `img/${f}`).sort(), 'img/ and the generator disagree');
});

test('a figure is self-contained and carries no outside reference', () => {
  for (const q of withMedia) {
    const svg = readFileSync(join(root, q.media.src), 'utf8');
    assert.match(svg, /^<svg[^>]+viewBox=/, `${q.id}: not a standalone SVG with a viewBox`);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|href=|url\(|@import/i, `${q.id}: figure loads or runs something`);
  }
});

test('alternative text describes the figure without giving the answer', () => {
  for (const q of withMedia) {
    const alt = q.media.alt;
    assert.ok(alt && alt.length >= 30 && /\.$/.test(alt), `${q.id}: alternative text is missing or not a sentence`);
    const key = keyText(q).toLowerCase();
    // A lettered or one-word key ("C", "Study D") cannot be withheld from a
    // description that says the figure is labeled A through E; anything longer can.
    if (key.length > 8) {
      assert.ok(!alt.toLowerCase().includes(key), `${q.id}: alternative text contains the keyed answer`);
      // A word the stem already uses is not a leak ("glucose" in a question
      // about glucose handling); a word only the key and the description share is.
      const words = key.split(/[^a-z]+/).filter((w) => w.length > 6 && !q.stem.toLowerCase().includes(w));
      const leaked = words.filter((w) => alt.toLowerCase().includes(w));
      assert.deepEqual(leaked, [], `${q.id}: alternative text uses the key's own words`);
    }
  }
});

test('an item with a figure tells the examinee that one is shown', () => {
  for (const q of withMedia) {
    assert.match(q.stem, /\b(is|are) shown\b|graph shown|\bThe graph shows\b/, `${q.id}: the stem never refers to its figure`);
  }
});
