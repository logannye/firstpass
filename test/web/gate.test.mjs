// THE gate. An unauthenticated request must not receive exam content.
//
// This asserts the RESPONSE, not that a function was called. A version that
// checked "updateSession ran" would pass while the CDN served index.html
// straight past it.
//
// It follows the whole redirect chain rather than asserting one status code.
// An earlier version asserted 307 exactly and failed on `/exam/`, which Next
// answers with a 308 trailing-slash normalisation BEFORE the proxy's own
// redirect. That was the test being wrong, not the gate: the chain still ends
// at /login. Asserting the DESTINATION is both correct and harder to fake —
// a 200 with exam markup can never pass, whatever status codes precede it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const EXAM_MARKUP = /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS|ITSMCOptionMarker/;

export const PROTECTED = [
  '/dashboard',
  '/account/password',
  '/account/delete',
  '/exam',
  '/exam/',
  '/exam/index.html',
  '/exam/css/tokens.css',
  '/exam/img/auth-probe.png',
  '/exam/js/state.js',
];

// Walks redirects by hand so every intermediate body can be inspected.
async function chase(path, maxHops = 5) {
  let url = BASE + path;
  const hops = [];
  for (let i = 0; i < maxHops; i++) {
    const res = await fetch(url, { redirect: 'manual' });
    const body = await res.text();
    hops.push({ url, status: res.status, body });
    const loc = res.headers.get('location');
    if (!loc) break;
    url = new URL(loc, url).toString();
  }
  return { hops, final: hops[hops.length - 1], finalUrl: url };
}

for (const path of PROTECTED) {
  test(`${path} lands on /login when signed out`, async () => {
    const { hops, finalUrl } = await chase(path);
    assert.ok(hops.length > 1, `${path} did not redirect at all (${hops[0].status})`);
    assert.match(finalUrl, /\/login/, `${path} ended at ${finalUrl}, not /login`);
  });

  test(`${path} leaks no exam content at any hop when signed out`, async () => {
    const { hops } = await chase(path);
    for (const h of hops) {
      assert.doesNotMatch(h.body, EXAM_MARKUP, `${path} leaked exam markup at ${h.url}`);
    }
  });
}

test('/ stays public', async () => {
  const res = await fetch(BASE, { redirect: 'manual' });
  assert.equal(res.status, 200);
});

test('/login stays public', async () => {
  const res = await fetch(BASE + '/login', { redirect: 'manual' });
  assert.equal(res.status, 200);
});
