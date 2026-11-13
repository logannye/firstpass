// Path resolution for the exam route. Pure function, no server needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAsset } from '../../lib/exam-assets.ts';

test('empty path resolves to index.html', () => {
  const r = resolveAsset([]);
  assert.match(r.absPath, /index\.html$/);
  assert.equal(r.contentType, 'text/html; charset=utf-8');
});

test('css resolves with the css MIME type', () => {
  const r = resolveAsset(['css', 'tokens.css']);
  assert.match(r.absPath, /css\/tokens\.css$/);
  assert.equal(r.contentType, 'text/css; charset=utf-8');
});

test('js resolves with the javascript MIME type', () => {
  const r = resolveAsset(['js', 'state.js']);
  assert.equal(r.contentType, 'text/javascript; charset=utf-8');
});

test('only the two answer-free runtime data files are public', () => {
  for (const name of ['labvalues.js', 'step1-spec.js']) {
    const r = resolveAsset(['data', name]);
    assert.match(r.absPath, new RegExp(`data/${name.replace('.', '\\.')}$`));
    assert.equal(r.contentType, 'text/javascript; charset=utf-8');
  }
});

test('answer-bearing bank fixtures cannot be resolved as exam assets', () => {
  for (const path of [
    ['data', 'questions.js'],
    ['data', 'QUESTIONS.js'],
    ['data', '.', 'questions.js'],
    ['data', 'question-bank.json'],
    ['data', 'questions-copy.js'],
    ['data', 'seed-items.json'],
    // The record of right answers is the key of every question, by id.
    ['data', 'right-answers.json'],
    ['data', '.', 'right-answers.json'],
  ]) {
    assert.equal(resolveAsset(path), null, `${path.join('/')} should be private`);
  }
});

test('exam image, audio, and video media use browser-safe MIME types', () => {
  const cases = [
    [['img', 'radiograph.jpeg'], 'image/jpeg'],
    [['img', 'histology.webp'], 'image/webp'],
    [['media', 'heart.mp3'], 'audio/mpeg'],
    [['media', 'breath-sounds.ogg'], 'audio/ogg'],
    [['media', 'echo.mp4'], 'video/mp4'],
    [['media', 'exam.webm'], 'video/webm'],
  ];

  for (const [path, contentType] of cases) {
    assert.equal(resolveAsset(path)?.contentType, contentType);
  }
});

test('media directories cannot smuggle executable or answer data', () => {
  assert.equal(resolveAsset(['media', 'question-bank.json']), null);
  assert.equal(resolveAsset(['img', 'payload.js']), null);
});

test('directory traversal is refused', () => {
  assert.equal(resolveAsset(['..', 'package.json']), null);
  assert.equal(resolveAsset(['css', '..', '..', '.env.local']), null);
});

test('directories outside the allowlist are refused', () => {
  assert.equal(resolveAsset(['reference', 'itd-measure.json']), null);
  assert.equal(resolveAsset(['docs', 'FINDINGS.md']), null);
  assert.equal(resolveAsset(['package.json']), null);
});

// ---- the public sample block (app/sample/[[...path]]/route.ts) ----
// Served without a session, so its allowlist is narrower than the exam's.
import { resolveSampleAsset } from '../../lib/exam-assets.ts';

test('the sample resolves its own page, the shell and its own questions', () => {
  assert.match(resolveSampleAsset([]).absPath, /\/sample\.html$/);
  assert.match(resolveSampleAsset(['index.html']).absPath, /\/sample\.html$/);
  assert.equal(resolveSampleAsset(['index.html']).contentType, 'text/html; charset=utf-8');
  assert.match(resolveSampleAsset(['css', 'sample.css']).absPath, /css\/sample\.css$/);
  assert.match(resolveSampleAsset(['js', 'sample-api.js']).absPath, /js\/sample-api\.js$/);
  for (const name of ['labvalues.js', 'step1-spec.js', 'sample-items.js']) {
    assert.match(resolveSampleAsset(['data', name]).absPath, new RegExp(`data/${name.replace('.', '\\.')}$`));
  }
});

test('the sample cannot resolve the bank, an exhibit or anything outside the shell', () => {
  for (const path of [
    ['data', 'questions.js'],
    ['data', 'QUESTIONS.js'],
    ['data', 'questions-copy.js'],
    ['data', 'right-answers.json'],
    ['img', 'radiograph.jpeg'],
    ['img', 'auth-probe.png'],
    ['media', 'heart.mp3'],
    ['sample.html', '..', 'package.json'],
    ['..', 'package.json'],
    ['docs', 'image-sources.json'],
    ['reference', 'itd-measure.json'],
    ['package.json'],
  ]) {
    assert.equal(resolveSampleAsset(path), null, `${path.join('/')} should not be public`);
  }
});

test('the signed-in exam does not serve the sample page or its questions', () => {
  assert.equal(resolveAsset(['sample.html']), null);
  assert.equal(resolveAsset(['data', 'sample-items.js']), null);
  assert.match(resolveAsset(['index.html']).absPath, /\/index\.html$/);
});
