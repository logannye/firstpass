// Signup must be closed. This calls the live Supabase auth endpoint rather
// than asserting a dashboard setting, because the setting is not what
// protects you — the endpoint's response is.
//
// ⚠️ The first version of this asserted only `res.status >= 400`. That PASSED
// while signup was wide open, because the endpoint returns 4xx for at least
// three unrelated reasons (measured 2026-08-25):
//   400 email_address_invalid        — @example.com is rejected outright
//   429 over_email_send_rate_limit   — confirmation-email throttling
//   422 signup_disabled              — the only one that means what we want
// A status-class assertion cannot tell those apart, so it gated nothing.
// This version requires the SPECIFIC code and fails loudly on the others.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const skip = !(URL_ && KEY) && 'Supabase env not set';

test('signup is refused with signup_disabled, not merely with some 4xx', { skip }, async () => {
  const res = await fetch(`${URL_}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `gate-probe-${Date.now()}@fastmail.com`,
      password: 'Str0ng-Pass-9271!',
    }),
  });
  const body = await res.json().catch(() => ({}));
  const code = body.error_code ?? '(none)';

  assert.notEqual(res.status, 200, 'signup SUCCEEDED — signups are open');
  assert.notEqual(
    code, 'email_address_invalid',
    'probe address was rejected as invalid, so this run proves nothing — change the probe domain'
  );
  assert.notEqual(
    code, 'over_email_send_rate_limit',
    'hit the email rate limit, so this run is INCONCLUSIVE: a throttled signup and a ' +
    'disabled signup both return 4xx. Re-run later; do not read this as a pass.'
  );
  assert.equal(code, 'signup_disabled', `expected signup_disabled, got ${res.status} ${code}`);
});

test('the settings endpoint agrees signup is disabled', { skip }, async () => {
  const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  const s = await res.json();
  assert.equal(s.disable_signup, true, 'disable_signup is not true');
});
