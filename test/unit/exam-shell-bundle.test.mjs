import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readExamShellFile } from '../../lib/exam-shell.ts';

test('two authenticated shell requests preserve source order, CSS URL base, and the hashed inline bootstrap', async () => {
  const source = await readFile('index.html', 'utf8');
  const document = String(await readExamShellFile('index.html', 'index.html'));
  assert.deepEqual([...document.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), ['js/exam-shell.bundle.js']);
  assert.deepEqual([...document.matchAll(/href="(css\/[^"]+)"/g)].map(m => m[1]), ['css/exam-shell.bundle.css']);
  assert.deepEqual([...document.matchAll(/<script>([^<]+)<\/script>/g)].map(m => m[1]),
    [...source.matchAll(/<script>([^<]+)<\/script>/g)].map(m => m[1]));
  for (const [path, regex, separator] of [
    ['js/exam-shell.bundle.js', /<script src="([^"]+)"/g, '\n;\n'],
    ['css/exam-shell.bundle.css', /href="(css\/[^"]+)"/g, '\n'],
  ]) {
    const parts = await Promise.all([...source.matchAll(regex)].map(m => readFile(m[1], 'utf8')));
    assert.equal(String(await readExamShellFile(path, path)), parts.join(separator));
  }
});
