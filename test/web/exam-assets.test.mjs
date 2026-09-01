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

test('directory traversal is refused', () => {
  assert.equal(resolveAsset(['..', 'package.json']), null);
  assert.equal(resolveAsset(['css', '..', '..', '.env.local']), null);
});

test('directories outside the allowlist are refused', () => {
  assert.equal(resolveAsset(['reference', 'itd-measure.json']), null);
  assert.equal(resolveAsset(['docs', 'FINDINGS.md']), null);
  assert.equal(resolveAsset(['package.json']), null);
});
