// THE POSITIVE CONTROL, and the reason it has to exist.
//
// Every assertion in gate.test.mjs and production-gate.test.mjs checks that a
// SIGNED-OUT request is refused. All of them would pass against a route
// handler that returned 404 for everything — the gate would look perfect while
// serving nothing. Until this file existed, no committed test proved /exam
// serves the exam app at all; it was checked once by hand and would have
// rotted from there.
//
// Signs in with a dedicated test account via a one-time magic link, so no
// password exists anywhere in the repo, the environment, or this test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, haveEnv } from './session.mjs';

// This file's OWN user — see the warning in session.mjs.
const EMAIL = 'firstpass-serve-test@mailinator.com';
const session = () => sessionFor(EMAIL);

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';


test('a signed-in request gets the real exam app', { skip }, async () => {
  const cookie = await session();

  // The bare path redirects: index.html's relative asset URLs only resolve
  // under /exam/, so serving the HTML at /exam itself renders a blank page.
  const bare = await fetch(`${BASE}/exam`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(bare.status, 307, `/exam returned ${bare.status} to a signed-in request`);
  // Same origin, not merely the same path: a redirect to another host loses
  // the session cookie and lands a signed-in user on the login page.
  const pageUrl = new URL(bare.headers.get('location'), BASE);
  assert.equal(pageUrl.href, `${BASE}/exam/index.html`);

  const res = await fetch(pageUrl, { headers: { cookie }, redirect: 'manual' });
  assert.equal(res.status, 200, `${pageUrl.pathname} returned ${res.status} to a signed-in request`);

  const html = await res.text();
  for (const marker of ['InfoPanelFrameID', 'ElementDisplayFrameID', 'railHeading', 'S1.app.start']) {
    assert.ok(html.includes(marker), `served HTML is missing ${marker}`);
  }
});

// The test above proves the HTML is served; the allowlist test below proves
// some assets are served. Neither proves the page can LOAD its assets: /exam
// once returned the HTML with 200 while every stylesheet and script it named
// 404'd, because the relative URLs resolved outside /exam/. Resolve each one
// the way a browser does — against the URL the page actually ends up at.
test('every stylesheet and script the exam page names loads from where the page is', { skip }, async () => {
  const cookie = await session();

  const page = await fetch(`${BASE}/exam`, { headers: { cookie } });
  assert.equal(page.status, 200);
  assert.equal(new URL(page.url).href, `${BASE}/exam/index.html`,
    `/exam ended up at ${page.url} — off-origin or on the login page, not the exam`);
  const html = await page.text();

  const refs = [
    ...[...html.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]),
  ];
  assert.ok(refs.length >= 10, `expected the page to name its assets, found ${refs.length}`);

  for (const ref of refs) {
    const url = new URL(ref, page.url);
    const res = await fetch(url, { headers: { cookie }, redirect: 'manual' });
    assert.equal(res.status, 200, `${ref} resolved to ${url.pathname} and returned ${res.status}`);
  }
});

test('a signed-in request gets the exam assets, with the right MIME types', { skip }, async () => {
  const cookie = await session();

  const cases = [
    ['/exam/css/tokens.css', 'text/css'],
    ['/exam/js/state.js', 'text/javascript'],
    ['/exam/data/step1-spec.js', 'text/javascript'],
    ['/exam/data/labvalues.js', 'text/javascript'],
  ];
  for (const [path, type] of cases) {
    const res = await fetch(BASE + path, { headers: { cookie }, redirect: 'manual' });
    assert.equal(res.status, 200, `${path} returned ${res.status} to a signed-in request`);
    assert.match(res.headers.get('content-type') ?? '', new RegExp(type), `${path} wrong content-type`);
    assert.match(res.headers.get('cache-control') ?? '', /private/, `${path} is not private — a shared cache could serve it to a signed-out visitor`);
    assert.ok((await res.text()).length > 100, `${path} served a suspiciously empty body`);
  }
});

// data/right-answers.json is the key of every question, by id: the letter and
// the wording of the right answer. It is as private as the bank itself.
test('the answer-bearing source bank and the record of right answers stay unreachable when signed in', { skip }, async () => {
  const cookie = await session();
  for (const file of ['questions.js', 'right-answers.json']) {
    const res = await fetch(`${BASE}/exam/data/${file}`, { headers: { cookie }, redirect: 'manual' });
    assert.equal(res.status, 404, `data/${file} was served with status ${res.status}`);
  }
});

test('reference/ stays unreachable even when signed in (NOTICE requires it)', { skip }, async () => {
  const cookie = await session();
  const res = await fetch(`${BASE}/exam/reference/itd-inline.css`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(res.status, 404, `reference/ was served with status ${res.status}`);
});

// An item's figure is a RELATIVE path ("img/q281-rhythm-strip.svg") that the
// exam page resolves against /exam/. The unit tier proves each file exists in
// the repository; only the built app can prove the file was traced into the
// deployment and is served, as an image, from where the page will ask for it.
// A figure that 404s leaves an item whose deciding finding is missing.
test('every figure the bank names is served to the exam page as an image', { skip }, async () => {
  const cookie = await session();
  const { readFileSync } = await import('node:fs');
  const win = {};
  new Function('window', readFileSync(new URL('../../data/questions.js', import.meta.url), 'utf8'))(win);
  const figures = win.STEP1_QUESTIONS.filter((q) => q.media).map((q) => q.media.src);
  assert.ok(figures.length >= 17, `only ${figures.length} items carry a figure — the bank was not read`);
  for (const src of figures) {
    const url = new URL(src, `${BASE}/exam/index.html`);
    const res = await fetch(url, { headers: { cookie }, redirect: 'manual' });
    assert.equal(res.status, 200, `${url.pathname} returned ${res.status} to a signed-in request`);
    // A drawing is an SVG; a photograph, radiograph, scan or micrograph is a
    // JPEG or a PNG. Whichever it is, what arrives must be the committed file.
    const type = { svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png' }[src.split('.').pop()];
    assert.ok(type, `${src} is a kind of figure this test does not know how to check`);
    assert.ok((res.headers.get('content-type') ?? '').startsWith(type), `${url.pathname} is not served as ${type}`);
    const body = Buffer.from(await res.arrayBuffer());
    assert.ok(body.equals(readFileSync(new URL(`../../${src}`, import.meta.url))), `${url.pathname} is not the figure`);
    const out = await fetch(url, { redirect: 'manual' });
    assert.notEqual(out.status, 200, `${url.pathname} was served to a signed-out request`);
  }
});
