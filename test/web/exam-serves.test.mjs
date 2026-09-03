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

  const res = await fetch(`${BASE}/exam`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(res.status, 200, `/exam returned ${res.status} to a signed-in request`);

  const html = await res.text();
  for (const marker of ['InfoPanelFrameID', 'ElementDisplayFrameID', 'railHeading', 'S1.app.start']) {
    assert.ok(html.includes(marker), `served HTML is missing ${marker}`);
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

test('the answer-bearing source bank stays unreachable when signed in', { skip }, async () => {
  const cookie = await session();
  const res = await fetch(`${BASE}/exam/data/questions.js`, {
    headers: { cookie },
    redirect: 'manual',
  });
  assert.equal(res.status, 404, `answer bank was served with status ${res.status}`);
});

test('reference/ stays unreachable even when signed in (NOTICE requires it)', { skip }, async () => {
  const cookie = await session();
  const res = await fetch(`${BASE}/exam/reference/itd-inline.css`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(res.status, 404, `reference/ was served with status ${res.status}`);
});
