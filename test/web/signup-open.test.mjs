// Sign-up is open (2026-11-11): anyone may create an account, and a new
// account is signed in at once, with no confirmation email. This asks the live
// Supabase auth endpoints, because their answer is what a visitor actually
// gets, whatever the dashboard or supabase/config.toml says.
//
// Confirmation is off by decision, not by default. When it was decided the
// project sent through Supabase's built-in email sender, which allows two
// emails an hour for everyone and could not carry public sign-up. The cost is
// that an address is not proven to belong to the person who typed it. The
// project now sends through a sender of its own, which could carry it:
// turning confirmation on is a decision of its own (docs/GO-LIVE.md).
//
// Until 2026-11-11 this file was signup-closed.test.mjs and asserted the
// opposite, by probing /auth/v1/signup for the specific `signup_disabled`
// code. A status-class assertion (`>= 400`) had passed while sign-up was wide
// open, because that endpoint returns 4xx for unrelated reasons too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !(URL_ && KEY && SRK) && 'Supabase env not set';

async function settings() {
  const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  assert.equal(res.status, 200);
  return res.json();
}

test('sign-up is open', { skip }, async () => {
  assert.equal((await settings()).disable_signup, false, 'disable_signup is not false');
});

// app/signup/actions.ts sends a new visitor to the dashboard only when sign-up
// returns a session. If confirmation were switched back on without a working
// email sender, the form would say "Check your inbox" about an email that may
// never arrive; this is the gate for that. The account it creates is deleted.
test('a new account is signed in at once, with no confirmation email', { skip }, async () => {
  assert.equal((await settings()).mailer_autoconfirm, true, 'mailer_autoconfirm is off: sign-up would wait on an email');

  const email = `firstpass-signup-gate-${Date.now()}@mailinator.com`;
  const admin = (path, init = {}) => fetch(`${URL_}/auth/v1/admin/${path}`, {
    ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json' },
  });
  let userId = null;
  try {
    const res = await fetch(`${URL_}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: randomBytes(18).toString('base64url') }),
    });
    const body = await res.json().catch(() => ({}));
    userId = body.user?.id ?? body.id ?? null;
    assert.equal(res.status, 200, `sign-up returned ${res.status} ${body.error_code ?? ''}`);
    assert.ok(body.access_token, 'sign-up did not return a session');
    assert.equal(body.user?.confirmation_sent_at ?? null, null, 'a confirmation email was sent');
  } finally {
    if (userId) {
      const del = await admin(`users/${userId}`, { method: 'DELETE' });
      assert.ok(del.ok, `could not delete the gate account: ${del.status}`);
    }
  }
});

// With confirmation off, an address is not proof of who holds the account. A
// provider that signs in by a verified email (Google, Apple, ...) would be
// linked to an existing account with the same address, so whoever registered
// that address first with a password could be handed someone else's sign-in.
// Email and password must stay the only way in until confirmation is back on.
test('no other sign-in provider is on while addresses are unconfirmed', { skip }, async () => {
  const s = await settings();
  const on = Object.entries(s.external ?? {}).filter(([, v]) => v).map(([k]) => k).sort();
  if (s.mailer_autoconfirm) assert.deepEqual(on, ['email'], `providers on with confirmation off: ${on.join(', ')}`);
});

// `[auth.email] enable_signup = false` in supabase/config.toml does not close
// sign-up: it switches the email provider off, and every password sign-in
// then fails with `email_provider_disabled`. That happened on the live
// project for a few minutes on 2026-11-11.
test('email and password sign-in is enabled', { skip }, async () => {
  const s = await settings();
  assert.equal(s.external?.email, true, 'the email provider is disabled: nobody can sign in with a password');

  const res = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nobody-here@firstpass-test.invalid', password: 'not-a-real-password-000' }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(body.error_code, 'invalid_credentials',
    `a wrong password should be refused as invalid_credentials, got ${res.status} ${body.error_code}`);
});
