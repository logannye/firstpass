// The public face: landing page and account screens. What must stay true is
// that they are reachable signed out, that they carry no exam markup, and that
// the email-link landing route never strands a visitor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const EXAM_MARKUP = /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS|ITSMCOptionMarker/;

for (const path of ['/', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
  test(`${path} is public, carries no exam markup, and does not call the product unfinished`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.doesNotMatch(html, EXAM_MARKUP, `${path} carries exam markup`);
    assert.doesNotMatch(html, /invite-only|in development/i);
    assert.match(html, /not affiliated with, endorsed by, or produced by/i, `${path} lost the FSMB/NBME disclaimer`);
  });
}

test('the landing page offers account creation and sign-in', async () => {
  const html = await (await fetch(BASE)).text();
  assert.match(html, /href="\/signup"/);
  assert.match(html, /href="\/login"/);
});

test('the sign-up form and every public page link to the privacy policy and the terms', async () => {
  for (const path of ['/', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
    const html = await (await fetch(BASE + path)).text();
    assert.match(html, /href="\/privacy"/, `${path} does not link to /privacy`);
    assert.match(html, /href="\/terms"/, `${path} does not link to /terms`);
  }
  const signup = await (await fetch(BASE + '/signup')).text();
  assert.match(signup, /By creating an account you agree to the/, 'the sign-up form lost its agreement line');
});

test('an email link with no code, or a code that cannot be exchanged, lands on sign-in', async () => {
  for (const query of ['', '?code=not-a-real-code']) {
    const res = await fetch(`${BASE}/auth/callback${query}`, { redirect: 'manual' });
    assert.equal(res.status, 307, `/auth/callback${query} returned ${res.status}`);
    assert.match(res.headers.get('location') ?? '', /\/login\?notice=confirm$/);
  }
});

test('the callback cannot be steered off-site by its cookie', async () => {
  const res = await fetch(`${BASE}/auth/callback?code=not-a-real-code`, {
    redirect: 'manual',
    headers: { cookie: 'fp_next=//evil.example' },
  });
  const location = res.headers.get('location') ?? '';
  assert.ok(location.startsWith(BASE + '/') || location.startsWith('http://localhost'), location);
  assert.doesNotMatch(location, /evil\.example/);
});
