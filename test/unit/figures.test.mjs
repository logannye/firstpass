// An item's figure is one of two things.
//
// A DRAWING (.svg) is original: tools/gen-figures.mjs draws it, and it is never
// edited by hand and never copied from anywhere. This file keeps the committed
// SVGs exactly what the generator draws.
//
// A PICTURE (.jpg, .png) is a photograph, radiograph, scan or micrograph that
// somebody else made. New and replacement pictures require a public-domain or
// CC0 source. Published CC BY exhibits retain their individual attributions.
// Each source is recorded in docs/image-sources.json.
// This file keeps that record complete and true to the bytes in img/,
// keeps the pictures free of embedded metadata, and keeps the public credits
// (lib/site/image-credits.json, shown at /credits) equal to what the record
// says while naming no item and no file.
//
// For both kinds: every figure an item names exists, every figure that exists
// is used, and a figure's alternative text does not hand over the finding the
// item asks the examinee to read off it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FIGURES } from '../../tools/gen-figures.mjs';
import { credits, loadSources } from '../../tools/image-credits.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const win = {};
new Function('window', readFileSync(join(root, 'data/questions.js'), 'utf8'))(win);
const QUESTIONS = win.STEP1_QUESTIONS;
const withMedia = QUESTIONS.filter((q) => q.media);
const historical = JSON.parse(readFileSync(join(root, 'reference/step1-supersession-reviews.json'), 'utf8')).historicalFigures;
const archived = new Set(JSON.parse(readFileSync(join(root, 'data/right-answers.json'), 'utf8')).retired.map(r => r.id));
for (const q of historical) {
  assert.ok(archived.has(q.id) && !QUESTIONS.some(active => active.id === q.id));
  assert.equal(createHash('sha256').update(readFileSync(join(root, q.media.src))).digest('hex'), q.sha256);
}
const allMedia = [...withMedia, ...historical];
const drawn = allMedia.filter((q) => q.media.src.endsWith('.svg'));
const pictures = allMedia.filter((q) => /\.(jpg|png)$/.test(q.media.src));
const keyText = (q) => q.options.find((o) => o.label === q.answer).text;
const SOURCES = loadSources();

// What a picture file is made of: its pixel size and the kinds of block it
// holds. Text, EXIF, XMP, IPTC and colour-profile blocks are where a camera or
// an editing program writes names, dates, places and software; none belongs in
// a file served to examinees.
function anatomy(file) {
  const b = readFileSync(file);
  const parts = [];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let width = 0, height = 0;
    for (let i = 2; i < b.length;) {
      assert.equal(b[i], 0xff, `${file}: not a well-formed JPEG`);
      const marker = b[i + 1];
      parts.push(marker.toString(16));
      if (marker >= 0xc0 && marker <= 0xc2) { height = b.readUInt16BE(i + 5); width = b.readUInt16BE(i + 7); }
      if (marker === 0xda) break; // start of scan: only image data follows
      i += 2 + b.readUInt16BE(i + 2);
    }
    return { bytes: b.length, width, height, parts, allowed: ['e0', 'db', 'c0', 'c1', 'c2', 'c4', 'dd', 'da'] };
  }
  assert.equal(b.toString('latin1', 1, 4), 'PNG', `${file}: neither a JPEG nor a PNG`);
  for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) parts.push(b.toString('latin1', i + 4, i + 8));
  return { bytes: b.length, width: b.readUInt32BE(16), height: b.readUInt32BE(20), parts, allowed: ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'] };
}

test('the committed figures are what the generator draws', () => {
  for (const [name, draw] of Object.entries(FIGURES)) {
    const file = join(root, 'img', name);
    assert.ok(existsSync(file), `${name} is missing: run node tools/gen-figures.mjs`);
    assert.equal(readFileSync(file, 'utf8'), draw(), `${name} differs from the generator's output`);
  }
});

test('every item figure exists, and every figure is used by exactly one item', () => {
  const used = allMedia.map((q) => q.media.src);
  for (const q of withMedia) {
    assert.match(q.media.src, /^img\/q\d+-[a-z-]+\.(svg|jpg|png)$/, `${q.id}: unexpected figure path ${q.media.src}`);
    assert.ok(q.media.src.startsWith(`img/${q.id}-`), `${q.id}: figure ${q.media.src} is named for another item`);
    assert.ok(existsSync(join(root, q.media.src)), `${q.id}: ${q.media.src} does not exist`);
  }
  assert.equal(new Set(used).size, used.length, 'two items share a figure');
  const onDisk = readdirSync(join(root, 'img')).map((f) => `img/${f}`).sort();
  assert.deepEqual([...used].sort(), onDisk, 'img/ holds a file no item uses, or an item names one that is not there');
  assert.deepEqual(onDisk.filter((f) => f.endsWith('.svg')), Object.keys(FIGURES).map((f) => `img/${f}`).sort(), 'img/ and the generator disagree');
});

test('a drawing is self-contained and carries no outside reference', () => {
  for (const q of drawn) {
    const svg = readFileSync(join(root, q.media.src), 'utf8');
    assert.match(svg, /^<svg[^>]+viewBox=/, `${q.id}: not a standalone SVG with a viewBox`);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|href=|url\(|@import/i, `${q.id}: figure loads or runs something`);
  }
});

test('every picture has a source on record, and the record matches the file', () => {
  const recorded = SOURCES.images.map((i) => i.file);
  assert.deepEqual([...recorded].sort(), pictures.map((q) => q.media.src).sort(),
    'docs/image-sources.json and the pictures the items show are not the same set');
  assert.equal(new Set(recorded).size, recorded.length, 'docs/image-sources.json lists a file twice');
  assert.equal(new Set(SOURCES.images.map((i) => i.commonsPage || i.originUrl)).size, recorded.length, 'two files claim the same source');
  for (const i of SOURCES.images) {
    const bytes = readFileSync(join(root, i.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), i.sha256,
      `${i.file} is not the file its source record describes: record the new file, or restore the old one`);
    assert.ok(i.author && i.origin && i.changes, `${i.file}: the record lacks an author, an origin or a note of what was changed`);
    assert.match(i.originUrl || i.commonsPage, /^https:\/\/[^\s]+$/, `${i.file}: record the individual source`);
    if (i.commonsPage) assert.match(i.commonsPage, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+$/, `${i.file}: no page to check the licence against`);
    // A CC BY work is owed its title and a link to where it was published.
    if (i.group === 'cc-by') {
      assert.ok(i.creditTitle, `${i.file}: a CC BY work must be credited by title`);
      assert.match(i.originUrl ?? '', /^https:\/\/(doi\.org|www\.flickr\.com)\//, `${i.file}: a CC BY work must link to its source`);
    }
    if (i.group === 'cdc') {
      if (i.author === 'CDC') {
        assert.equal(i.contentProvider, 'CDC', `${i.file}: record the sole provider named by PHIL`);
        assert.equal(i.photoCredit, null, `${i.file}: record the absence of an individual photo credit`);
        assert.match(i.originUrl ?? '', /^https:\/\/phil\.cdc\.gov\/Details\.aspx\?pid=\d+$/, `${i.file}: link the individual PHIL record`);
      } else {
        assert.match(i.author, /^CDC\/\S/, `${i.file}: credit CDC and its named provider`);
      }
    }
  }
});

test('new and replacement pictures require public-domain or CC0 terms, regardless of item number', () => {
  const gov = {
    file: 'img/q10-new-study.jpg', sha256: 'a'.repeat(64), author: 'Study contributor',
    group: 'us-government', licence: 'Public domain (work of the United States Government)', licenceUrl: null,
  };
  const cc0 = { group: 'cc0', licence: 'CC0 1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  const ccBy = { group: 'cc-by', licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/' };
  const project = (image) => credits({ images: [image] });
  assert.equal(project(gov).usGovernment.count, 1);
  const released = { ...gov, group: 'pd-author', licence: 'Public domain (released by the copyright holder)',
    originUrl: 'https://example.org/record/12',
    publicDomainRelease: { recordUrl: 'https://example.org/record/12', basis: 'The author released this file worldwide.' } };
  assert.throws(() => project({ ...released, publicDomainRelease: null }), /document the copyright holder/);
  assert.throws(() => project({ ...released, publicDomainRelease: { ...released.publicDomainRelease,
    recordUrl: 'https://example.org/terms' } }), /individual source record/);
  assert.deepEqual(project(released).publicDomainAuthors, { count: 1, authors: [gov.author] });
  assert.throws(() => project({ ...released, licence: 'CC BY 4.0' }), /inconsistent image licence/);
  assert.equal(project({ ...gov, ...cc0 }).cc0.count, 1);
  assert.throws(() => project({ ...gov, ...ccBy }), /new and replacement photographs require/);
  assert.throws(() => project({ ...gov, ...ccBy, group: 'cc0' }), /inconsistent image licence/);
  assert.throws(() => project({ ...gov, ...cc0, licenceUrl: ccBy.licenceUrl }), /inconsistent image licence/);

  for (const prior of SOURCES.images.filter((image) => image.group === 'cc-by')) {
    assert.equal(project(prior).ccBy.length, 1);
    assert.throws(() => project({ ...prior, sha256: gov.sha256 }), /new and replacement photographs require/);
    assert.throws(() => project({ ...prior, file: gov.file }), /original path and licence/);
    assert.throws(() => project({ ...prior, ...cc0 }), /original path and licence/);
    const version = prior.licence === 'CC BY 4.0' ? '2.0' : '4.0';
    assert.throws(() => project({ ...prior, licence: 'CC BY ' + version,
      licenceUrl: 'https://creativecommons.org/licenses/by/' + version + '/' }), /original path and licence/);
    assert.equal(project({ ...prior, author: 'Corrected spelling' }).ccBy[0].author, 'Corrected spelling');
    assert.equal(project({ ...gov, file: prior.file }).usGovernment.count, 1);
  }
});

test('a picture carries no embedded metadata and is no larger than the exhibit needs', () => {
  for (const i of SOURCES.images) {
    const a = anatomy(join(root, i.file));
    assert.deepEqual([...new Set(a.parts)].filter((p) => !a.allowed.includes(p)), [], `${i.file} holds a metadata block`);
    assert.deepEqual([a.bytes, a.width, a.height], [i.bytes, i.width, i.height], `${i.file}: size on record is not the size of the file`);
    assert.ok(a.width <= 1000 && a.height <= 1000 && a.bytes <= 300_000, `${i.file} is larger than the exhibit window can use`);
    assert.ok(Math.min(a.width, a.height) >= 400, `${i.file} is too small to read a finding from`);
  }
});

test('the public credits are what the record says, and name no item and no file', () => {
  const published = JSON.parse(readFileSync(join(root, 'lib/site/image-credits.json'), 'utf8'));
  assert.deepEqual(published, credits(SOURCES), 'lib/site/image-credits.json is stale: run node tools/image-credits.mjs --write');
  assert.equal(published.cdc.count + published.usGovernment.count + published.cc0.count + published.publicDomainAuthors.count + published.ccBy.length, pictures.length,
    'the credits do not account for every picture');
  // What reaches the browser: the JSON and the page that renders it (less the
  // page's comments, which say where the JSON comes from and are not served).
  for (const file of ['lib/site/image-credits.json', 'app/credits/page.tsx']) {
    const text = readFileSync(join(root, file), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(text, /\bq\d{2,}\b|img\/|image-sources|commons\.wikimedia/i, `${file} points at an item, a file or the full record`);
    for (const i of SOURCES.images) assert.ok(!text.includes(i.sha256), `${file} carries a file hash`);
  }
  // A title is published only where the licence requires it, so that the page
  // gives away as few answers as the law allows.
  const titles = new Set(published.ccBy.map((w) => w.title));
  assert.deepEqual([...titles].sort(), SOURCES.images.filter((i) => i.group === 'cc-by').map((i) => i.creditTitle).sort());
  const text = JSON.stringify(published);
  for (const i of SOURCES.images.filter((x) => x.group !== 'cc-by' && x.commonsPage)) {
    const title = decodeURIComponent(i.commonsPage.split('/wiki/File:')[1]).replace(/_/g, ' ').replace(/\.\w+$/, '');
    assert.ok(!text.includes(title), `the credits publish the title of ${i.file}, which nothing requires`);
  }
});

test('the full record is kept where the site cannot serve it', () => {
  const assets = readFileSync(join(root, 'lib/exam-assets.ts'), 'utf8');
  assert.doesNotMatch(assets, /image-sources|['"]docs['"]/, 'lib/exam-assets.ts would serve docs/image-sources.json');
  assert.ok(!existsSync(join(root, 'public/image-sources.json')) && !existsSync(join(root, 'img/image-sources.json')));
  const sources = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|js|json)$/.test(e.name) ? [join(dir, e.name)] : []);
  for (const file of [...sources('app'), ...sources('components'), ...sources('lib'), ...sources('js')]) {
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /image-sources\.json['"`]/, `${file} reads the full record`);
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
    assert.match(q.stem, /\b(is|are) shown\b|graph shown|\bthe (?:graph|figure|diagram) shows\b|\bin the (?:figure|graph|diagram)\b|\bspecimen shown\b|\bthe photograph shows\b/i, `${q.id}: the stem never refers to its figure`);
  }
});
