// The local gate test proves the proxy LOGIC. This proves the DEPLOYMENT:
// that Vercel's CDN does not serve exam assets before the proxy runs.
// Only this file answers the spec's open question.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.PROD_BASE_URL;
const EXAM_MARKUP = /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS|ITSMCOptionMarker/;

const PROTECTED = [
  '/exam',
  '/exam/index.html',
  '/exam/css/tokens.css',
  '/exam/img/auth-probe.png',
  '/exam/js/state.js',
  '/exam/data/questions.js',
  '/exam/data/right-answers.json',
  '/dashboard',
  '/api/block',
];

// CONTROL. If the whole deployment sits behind Vercel's own auth wall, every
// path 401s and the assertions below would pass while proving nothing about
// our proxy. This must be 200 for the rest of the file to mean anything.
test('CONTROL: / is publicly reachable', { skip: !BASE && 'PROD_BASE_URL not set' }, async () => {
  const res = await fetch(BASE, { redirect: 'manual' });
  assert.equal(
    res.status, 200,
    `/ returned ${res.status}. If 401, Vercel deployment protection is on and ` +
    `every other assertion in this file is vacuous.`
  );
  assert.match(await res.text(), /firstpass/i);
});

for (const path of PROTECTED) {
  test(`production ${path} does not serve exam content when signed out`,
    { skip: !BASE && 'PROD_BASE_URL not set' }, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    const body = await res.text();

    assert.doesNotMatch(body, EXAM_MARKUP, `${path} leaked exam content (status ${res.status})`);
    assert.ok(
      res.status === 307 || res.status === 302 || res.status === 308,
      `${path} returned ${res.status}, not a redirect`
    );
    if (res.status !== 308) {
      assert.match(res.headers.get('location') ?? '', /\/login/, `${path} redirected somewhere other than /login`);
    }
  });
}

// The public sample block is the one place the exam shell is served without a
// session. In production it must give out its own five questions and nothing
// from behind the sign-in.
test('production /sample opens the sample page signed out',
  { skip: !BASE && 'PROD_BASE_URL not set' }, async () => {
  const res = await fetch(BASE + '/sample/index.html', { redirect: 'manual' });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /src="js\/sample-api\.js"/);
  assert.doesNotMatch(html, /src="js\/api\.js"|questions\.js/);
  // Every script the page names must be in the deployed function: a file
  // missing from the build trace is a blank exam screen in production only.
  for (const [, file] of html.matchAll(/<script src="([^"]+)"/g)) {
    const asset = await fetch(`${BASE}/sample/${file}`, { redirect: 'manual' });
    assert.equal(asset.status, 200, `/sample/${file} returned ${asset.status}`);
  }
});

// data/right-answers.json is the key of every question, by id. It is in the
// repository beside the two data files the shell does load.
for (const path of [
  '/sample/data/questions.js', '/sample/data/right-answers.json',
  '/sample/img/auth-probe.png', '/sample/img/q281-rhythm-strip.svg',
]) {
  test(`production ${path} is not served`, { skip: !BASE && 'PROD_BASE_URL not set' }, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 404, `${path} returned ${res.status}`);
    assert.doesNotMatch(await res.text(), /STEP1_QUESTIONS|<svg|"first"|"answer"/);
  });
}

