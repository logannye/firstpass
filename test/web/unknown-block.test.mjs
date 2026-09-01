// The client holds a blockId the server does not recognise — a database reset,
// or a block abandoned on another device. It must be REFUSED cleanly: not a
// crash, and not a success.
//
// ⚠️ The first version of this file sent UNAUTHENTICATED requests. proxy.ts
// 307s those to /login before they reach the route at all, so "not 500 and not
// 200" was satisfied by the redirect and the test passed with the route's uuid
// guard DELETED. It proved the proxy gates /api, nothing more. Measured
// 2026-08-25. These requests carry a session so the route actually runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, haveEnv } from './session.mjs';

const EMAIL = 'firstpass-unknown-test@mailinator.com';
const session = () => sessionFor(EMAIL);
const skip = !haveEnv && 'Supabase env not set';

const NONEXISTENT = '00000000-0000-0000-0000-000000000000';
const MALFORMED = ['not-a-uuid', '1', "'; drop table blocks; --"];

// CONTROL: without this, every assertion below could be passing because the
// request never reached the route.
test('CONTROL: an authenticated request reaches the route, not the login gate', { skip }, async () => {
  const cookie = await session();
  const res = await fetch(`${BASE}/api/block/${NONEXISTENT}/end`, {
    method: 'POST', headers: { cookie }, redirect: 'manual',
  });
  assert.equal(res.status, 404, `expected the route's own 404, got ${res.status}`);
  assert.deepEqual(await res.json(), { error: 'no such block' });
});

for (const verb of ['end', 'abandon']) {
  test(`authenticated POST to a nonexistent block: ${verb} is refused`, { skip }, async () => {
    const cookie = await session();
    const res = await fetch(`${BASE}/api/block/${NONEXISTENT}/${verb}`, {
      method: 'POST', headers: { cookie }, redirect: 'manual',
    });
    assert.equal(res.status, 404, `${verb} returned ${res.status} for a block that does not exist`);
  });

  for (const bad of MALFORMED) {
    test(`authenticated POST ${verb} with id ${JSON.stringify(bad)} does not 500`, { skip }, async () => {
      const cookie = await session();
      const res = await fetch(
        `${BASE}/api/block/${encodeURIComponent(bad)}/${verb}`,
        { method: 'POST', headers: { cookie }, redirect: 'manual' }
      );
      // NOTE: this gates the BEHAVIOUR (a clean 404), not the uuid guard in the
      // route. Measured 2026-08-25: deleting that guard changes nothing here,
      // because supabase-js already yields null for a malformed id. Do not read
      // a pass as evidence the guard works — it is evidence the refusal works.
      assert.equal(res.status, 404, `"${bad}" returned ${res.status}, expected a clean 404`);
    });
  }
}

test('authenticated PATCH to a malformed block id is refused cleanly', { skip }, async () => {
  const cookie = await session();
  const res = await fetch(`${BASE}/api/block/not-a-uuid/response`, {
    method: 'PATCH',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: 'q01', chosen: 'A' }),
    redirect: 'manual',
  });
  assert.equal(res.status, 404, `malformed id returned ${res.status}, expected 404`);
});
