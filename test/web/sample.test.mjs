// Bookmarks for the retired block lead to free account creation. Its files
// have no public route and the signed-in exam stays behind its own gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

for (const path of ['/sample', '/sample.html', '/sample/index.html']) {
  test(`${path} permanently redirects directly to signup`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 308);
    assert.equal(new URL(res.headers.get('location'), BASE).href, BASE + '/signup');
  });
}

for (const path of [
  '/sample/js/sample-api.js', '/sample/js/sample.js', '/sample/js/app.js',
  '/sample/css/sample.css', '/sample/css/tokens.css',
  '/sample/data/sample-items.js', '/sample/data/labvalues.js',
  '/sample/data/questions.js', '/sample/data/right-answers.json',
  '/sample/img/q281-rhythm-strip.svg', '/sample/sample.html',
]) {
  test(`${path} is unavailable to a signed-out visitor`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 404);
  });
}

test('the landing page sends visitors to free signup', async () => {
  const res = await fetch(BASE);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /href="\/signup"/);
  assert.doesNotMatch(html, /href="\/sample[/?#".]/);
});
