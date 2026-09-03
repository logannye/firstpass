// RLS is the whole protection for the item bank: the browser key must not be
// able to read `items` by ANY query.
//
// ⚠️ The first version of this asserted `status is 4xx OR body is []`. That
// PASSED with `items` deliberately exposed to anon, because the table was
// still empty — an empty table and a protected table both return []. RLS does
// not 403; it silently filters, so a status check cannot separate them either.
//
// The fix is DIFFERENTIAL: the same query, run with the browser key and with
// the service key, must DISAGREE. If they agree, either the browser can read
// everything or there is nothing to protect, and both must fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !(URL_ && PUB && SRK) && 'Supabase env not set';

async function readAs(key, path) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  const body = await res.text();
  let rows = null;
  try { rows = JSON.parse(body); } catch { /* not an array response */ }
  return { status: res.status, body, rows };
}

test('items: the service key sees the bank and the browser key sees none of it', { skip }, async () => {
  const asService = await readAs(SRK, 'items?select=id,answer');
  assert.equal(asService.status, 200, `service read failed: ${asService.status}`);
  assert.ok(
    Array.isArray(asService.rows) && asService.rows.length >= 100,
    `CONTROL FAILED: only ${asService.rows?.length ?? 0} items exist, so "the browser sees none" ` +
    `proves nothing. Seed the bank (tools/seed-items.mjs) before trusting this test.`
  );

  const asBrowser = await readAs(PUB, 'items?select=id,answer');
  const seen = Array.isArray(asBrowser.rows) ? asBrowser.rows.length : null;
  assert.equal(seen, 0, `the browser key read ${seen} items — RLS is not protecting the bank`);
  assert.doesNotMatch(asBrowser.body, /"answer"/, 'an answer key reached an unauthenticated reader');
});

test('sessions, blocks, and responses are not readable anonymously', { skip }, async () => {
  for (const t of ['exam_sessions', 'blocks', 'responses']) {
    const { rows, status, body } = await readAs(PUB, `${t}?select=*&limit=5`);
    assert.ok(status === 200 && Array.isArray(rows) && rows.length === 0,
      `${t} leaked to an anonymous reader: ${status} ${body.slice(0, 160)}`);
  }
});

// The lookup tables are published facts and MUST be readable. This also proves
// the browser key works at all — without it, a revoked key would make every
// "cannot read" assertion above pass for the wrong reason.
test('CONTROL: the browser key CAN read the lookup tables', { skip }, async () => {
  const { status, rows } = await readAs(PUB, 'systems?select=key&limit=50');
  assert.equal(status, 200, `systems should be world-readable, got ${status}`);
  assert.ok(rows.length >= 11, `expected >= 11 systems, got ${rows.length}`);
});
