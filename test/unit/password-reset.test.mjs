// The password reset, as far as it can be held without a browser: the email
// the sign-in service sends, the settings file that registers it, and the two
// small readings the reset actions depend on. test/web/password-reset.test.mjs
// takes the pages themselves through a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const TEMPLATE = 'supabase/templates/recovery.html';
const email = () => read(TEMPLATE);
const { codeDigits, waitSeconds } = await import('../../lib/site/reset.ts');

// The two ways out of the email. The code is typed on the page that asked for
// it. The link carries a token the reset page itself redeems, so it opens in
// any browser. Supabase's own {{ .ConfirmationURL }} is neither: it only
// finishes in the browser that asked, and a mail scanner that opens it uses
// it up.
test('the reset email carries a code, and a link that opens in any browser', () => {
  assert.match(email(), /\{\{ \.Token \}\}/, 'the email has no code');
  assert.match(email(), /href="\{\{ \.SiteURL \}\}\/forgot-password\?token_hash=\{\{ \.TokenHash \}\}"/, 'the email has no link to the reset page');
  assert.doesNotMatch(email(), /ConfirmationURL/, 'the email went back to the link that only works in one browser');
  // The page the link names exists, and reads the token it is given.
  assert.match(read('app/forgot-password/page.tsx'), /token_hash/);
});

test('the reset email says who sent it, what to do if it was not asked for, and what firstpass is not', () => {
  const text = email().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /firstpass/);
  assert.match(text, /If you did not ask to reset your password, ignore this email\. Your password stays as it is\./);
  assert.match(text, /firstpass is an independent practice tool\. It is not affiliated with, endorsed by, or produced by the FSMB or the NBME\./);
  assert.doesNotMatch(text, /\b(official|guarantee[ds]?|real exam questions)\b/i);
  // Nothing in it is fetched from anywhere: no picture to block, no tracker.
  assert.doesNotMatch(email(), /<img|<script|<link/i);
});

test('the settings file registers the reset email under its subject', () => {
  const config = read('supabase/config.toml');
  const section = (config.match(/^\[auth\.email\.template\.recovery\]\n((?:(?!\n\[).)*)/ms) ?? [])[1] ?? '';
  assert.match(section, /^subject = "Reset your firstpass password"$/m, 'no subject for the reset email');
  const path = (section.match(/^content_path = "\.\/([^"]+)"$/m) ?? [])[1];
  assert.equal(path, TEMPLATE, 'the settings file does not point at the reset email');
  assert.ok(existsSync(join(root, path)));
});

// {{ .SiteURL }} in the email is the site address in the settings file. A
// slash at its end would double the one the link adds after it.
test('the link in the email is built on the domain, with no slash to double', () => {
  assert.match(read('supabase/config.toml'), /^site_url = "https:\/\/firstpassmd\.com"$/m);
  assert.match(email(), /href="\{\{ \.SiteURL \}\}\/forgot-password\?/);
});

// The email says how long a code lasts, and so does the page when a code is
// refused. The number is the sign-in service's, in the settings file.
test('"one hour" in the email and on the page is the expiry in the settings file', () => {
  assert.match(read('supabase/config.toml'), /^otp_expiry = 3600$/m);
  assert.match(email(), /for one hour/);
  assert.match(read('app/forgot-password/actions.ts'), /A code works once and lasts an hour\./);
});

test('a code that is typed or pasted is reduced to its digits', () => {
  assert.equal(codeDigits('12345678'), '12345678');
  assert.equal(codeDigits(' 1234 5678 '), '12345678');
  assert.equal(codeDigits('1234-5678'), '12345678');
  assert.equal(codeDigits('code: 1234 5678.'), '12345678');
  assert.equal(codeDigits(''), '');
});

// Measured against the live service on 2026-11-12: asking twice within a
// minute is refused with this sentence, and with the same error code as the
// hourly limit on all email. Only the sentence tells them apart.
test('the one-minute wait is read from the refusal, and the hourly limit is not mistaken for it', () => {
  assert.equal(waitSeconds('For security purposes, you can only request this after 36 seconds.'), 36);
  assert.equal(waitSeconds('For security purposes, you can only request this after 1 seconds.'), 1);
  assert.equal(waitSeconds('email rate limit exceeded'), null);
  // A number in some other sentence is not a wait.
  assert.equal(waitSeconds('Email rate limit exceeded: 2 emails per hour'), null);
  assert.equal(waitSeconds(''), null);
  assert.equal(waitSeconds(undefined), null);
});
