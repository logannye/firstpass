// Signing a test user in, without any password existing anywhere.
//
// ⚠️ Each test FILE must use its OWN email. Supabase keeps a single outstanding
// magic-link token per user, so two files minting for the same user invalidate
// each other and whichever redeems second gets `/login?error=link`. Measured
// 2026-08-25: this presented as flaky auth (28/9, 34/3, 37/0 across runs) and
// survived both --test-concurrency=1 and a hardened server lifecycle, because
// neither addressed the actual contention.
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const haveEnv = !!(URL_ && SRK);

const admin = (path, init = {}) => fetch(`${URL_}/auth/v1/admin/${path}`, {
  ...init,
  headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
});

// Self-provisioning: creates the account if it is missing, so a fresh database
// needs no manual setup. Signup being closed does not block the admin API.
async function ensureUser(email) {
  const res = await admin('users', {
    method: 'POST',
    body: JSON.stringify({ email, email_confirm: true }),
  });
  if (res.ok) return;
  const body = await res.json().catch(() => ({}));
  const already = /already|exists|registered/i.test(JSON.stringify(body));
  assert.ok(already, `could not create ${email}: ${res.status} ${JSON.stringify(body).slice(0, 160)}`);
}

// A test account starts each run with no history. The daily limit on
// questions (lib/exam/limits.ts) counts every block an account drew in the
// last 24 hours, and a test account draws more than a day's worth in a few
// runs of this tier, after which every block it asks for is refused.
//
// The pattern is the guard: this deletes rows, in the database the site runs
// on, so it refuses any address that is not one of this tier's own.
export const TEST_ACCOUNT = /^firstpass-[a-z0-9-]+-test@mailinator\.com$/;

export async function forgetHistory(email) {
  assert.match(email, TEST_ACCOUNT, `refusing to delete the history of ${email}: not a test account`);
  const id = await userIdFor(email);
  // Sessions first: their exam blocks are ON DELETE CASCADE.
  for (const table of ['exam_sessions', 'blocks']) {
    const res = await fetch(`${URL_}/rest/v1/${table}?user_id=eq.${id}`, {
      method: 'DELETE',
      headers: { apikey: SRK, Authorization: `Bearer ${SRK}` },
    });
    assert.ok(res.ok, `could not clear ${table} for ${email}: ${res.status} ${(await res.text()).slice(0, 160)}`);
  }
}

const cache = new Map();

export function sessionFor(email) {
  if (!cache.has(email)) cache.set(email, (async () => {
    await ensureUser(email);
    await forgetHistory(email);

    const gen = await admin('generate_link', {
      method: 'POST',
      body: JSON.stringify({ type: 'magiclink', email }),
    });
    const body = await gen.json();
    const token = (body.properties ?? body).hashed_token;
    assert.ok(token, `could not mint a magic link for ${email}: ${JSON.stringify(body).slice(0, 200)}`);

    const res = await fetch(
      `${BASE}/auth/confirm?token_hash=${token}&type=magiclink&next=/dashboard`,
      { redirect: 'manual' }
    );
    const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    assert.match(cookies, /auth-token/,
      `no session cookie for ${email} (status ${res.status}, location ${res.headers.get('location')})`);
    return cookies;
  })());
  return cache.get(email);
}

// The list comes back a page at a time, 50 by default. Asking for the largest
// page keeps this working once real accounts outnumber the test ones.
export async function userIdFor(email) {
  const users = await admin('users?per_page=1000').then((r) => r.json());
  const u = (users.users ?? []).find((x) => x.email === email);
  assert.ok(u, `user ${email} not found`);
  return u.id;
}
