// Sign-up is open (2026-11-11): anyone may create an account, and an account
// can sign in only after its email is confirmed. This reads the live Supabase
// auth settings endpoint, because the endpoint's answer is what a visitor
// actually gets, whatever the dashboard or supabase/config.toml says.
//
// It deliberately does NOT create an account. A real sign-up sends an email,
// and the project's built-in sender allows two an hour: a test that spent
// them would lock real visitors out of signing up.
//
// Until 2026-11-11 this file was signup-closed.test.mjs and asserted the
// opposite, by probing /auth/v1/signup for the specific `signup_disabled`
// code. A status-class assertion (`>= 400`) had passed while sign-up was wide
// open, because that endpoint returns 4xx for unrelated reasons too.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const skip = !(URL_ && KEY) && 'Supabase env not set';

async function settings() {
  const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  assert.equal(res.status, 200);
  return res.json();
}

test('sign-up is open', { skip }, async () => {
  assert.equal((await settings()).disable_signup, false, 'disable_signup is not false');
});

test('a new account must confirm its email before it can sign in', { skip }, async () => {
  assert.equal((await settings()).mailer_autoconfirm, false,
    'mailer_autoconfirm is on: anyone could sign up with an address they do not own');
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
