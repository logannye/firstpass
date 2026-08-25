// THE gate. An unauthenticated request must not receive exam content.
//
// This asserts the RESPONSE, not that a function was called. A version that
// checked "updateSession ran" would pass while the CDN served index.html
// straight past it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';


// Task 5 appends the /exam paths to this array once that route exists.
// They are absent here so this task commits green rather than known-red.
export const PROTECTED = ['/dashboard'];

for (const path of PROTECTED) {
  test(`${path} redirects to /login when signed out`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 307, `${path} returned ${res.status}, not a redirect`);
    assert.match(res.headers.get('location') ?? '', /\/login/);
  });

  test(`${path} leaks no exam content when signed out`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    const body = await res.text();
    assert.doesNotMatch(body, /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS/);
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
