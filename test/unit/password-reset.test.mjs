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
const { codeDigits, waitSeconds, afterEmailLink, RESET_EMAIL_HAS_CODE, LINK_LASTS } = await import('../../lib/site/reset.ts');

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

// Supabase takes an email of ours only from a project that sends through a
// mail sender of its own, or is on a paid plan. On the free plan and its own
// sender it refused, on 2026-11-12: "Email template modification is not
// available for free tier projects using the default email provider." So the
// registration is in one of two states in the settings file: live, or parked
// behind "# ", when Supabase's default email goes out, which has a link and
// no code.
function registration() {
  const config = read('supabase/config.toml');
  const live = config.match(/^\[auth\.email\.template\.recovery\]\n((?:(?!\n\[).)*)/ms);
  const parked = config.match(/^# \[auth\.email\.template\.recovery\]\n((?:# .*\n)+)/m);
  const section = live ? live[1] : parked ? parked[1].replace(/^# /gm, '') : '';
  return { live: Boolean(live), parked: Boolean(parked), section };
}

test('the settings file names the reset email once, live or parked, under its subject', () => {
  const { live, parked, section } = registration();
  assert.ok(live !== parked, 'the reset email is registered twice, or not at all');
  assert.match(section, /^subject = "Reset your firstpass password"$/m, 'no subject for the reset email');
  const path = (section.match(/^content_path = "\.\/([^"]+)"$/m) ?? [])[1];
  assert.equal(path, TEMPLATE, 'the settings file does not point at the reset email');
  assert.ok(existsSync(join(root, path)));
});

// The pages go by RESET_EMAIL_HAS_CODE. It has to say what the settings file
// says, or the page promises a code the email does not carry.
test('the pages ask for a code only while the email that carries one is registered', () => {
  assert.equal(RESET_EMAIL_HAS_CODE, registration().live);
});

// The live project's mail sender is connected from the sender's own dashboard
// and never set in the settings file. The push treats the two cases apart
// (supabase CLI v2.98.2, pkg/config/auth.go). With no [auth.email.smtp] table
// it neither compares nor sends anything about the sender, and it leaves the
// hourly limit on emails alone as well. With the table declared and
// `enabled = false` it sends an empty host, and Supabase reads an empty host
// as "switch the sender off". Declared and enabled, it would overwrite the
// live sender and need its key kept on the machine that pushes. So the table
// stays out, both ways.
test('the settings file declares no mail sender, so a push can neither change the live one nor switch it off', () => {
  assert.doesNotMatch(read('supabase/config.toml'), /^[ \t]*\[auth\.email\.smtp\]/m,
    'supabase/config.toml declares [auth.email.smtp]: a push would now overwrite the live sender, or switch it off');
});

// The sender is out of the file, but connecting one can still change a
// setting that is in it. On 2026-11-13 Resend's set-up for Supabase left the
// live project emailing one address as often as once a second, and the next
// preview showed the file's minute as a difference. The minute is the one
// to keep: the page says "less than a minute ago" when the service refuses,
// and two browser tests mint a reset and then ask, leaning on that refusal
// to send nothing. At one second their ask is accepted, and a real email
// goes out. So the fix for that difference is a push, never an edit here.
test('the settings file keeps one email a minute for an address, which the page says and the browser tests lean on', () => {
  const emailTable = /^\[auth\.email\]\n([\s\S]*?)\n\[/m.exec(read('supabase/config.toml'))?.[1] ?? '';
  assert.match(emailTable, /^max_frequency = "1m0s"$/m,
    'supabase/config.toml no longer keeps one minute between emails to an address ([auth.email] max_frequency)');
  assert.match(read('app/forgot-password/ResetForms.tsx'), /was sent less than a minute ago\. /,
    'the reset page no longer says how recently an email was sent: is the minute still what it waits for?');
  const browserTests = read('test/web/password-reset.test.mjs');
  assert.match(browserTests, /asking now could send a real email/,
    'the browser tests no longer guard the minute they lean on: read them before changing this');
});

// {{ .SiteURL }} in the email is the site address in the settings file. A
// slash at its end would double the one the link adds after it.
test('the link in the email is built on the domain, with no slash to double', () => {
  assert.match(read('supabase/config.toml'), /^site_url = "https:\/\/firstpassmd\.com"$/m);
  assert.match(email(), /href="\{\{ \.SiteURL \}\}\/forgot-password\?/);
});

// Where the sign-in service will send a browser back to after an email link:
// the domain, and a local build for the tests. The old vercel.app address
// was on this list while it still served the site. It redirects to the
// domain now, so nothing starts there, and an address that nothing uses is
// one more place a link could be pointed at.
test('the sign-in service returns a browser to the domain or to a local build, and nowhere else', () => {
  const line = (read('supabase/config.toml').match(/^additional_redirect_urls = (\[.*\])$/m) ?? [])[1];
  assert.ok(line, 'supabase/config.toml no longer lists the allowed return addresses on one line');
  assert.deepEqual(JSON.parse(line), ['https://firstpassmd.com/auth/callback', 'http://localhost:3000/auth/callback']);
});

// The email says how long a code lasts, and so does the page when a code is
// refused. The number is the sign-in service's, in the settings file.
test('"one hour" in the email and on the page is the expiry in the settings file', () => {
  assert.match(read('supabase/config.toml'), /^otp_expiry = 3600$/m);
  assert.match(email(), /for one hour/);
  assert.match(read('app/forgot-password/actions.ts'), /A code works once and lasts an hour\./);
});

// /auth/callback is where the link in Supabase's default email lands. A
// reset finishes that way only while the site's own email is parked. Where
// the route sends the browser next:
//   opened   the link was good, and the browser is signed in
//   reset    the sign-in library says the link was for a password reset
//   asked    this browser asked for a reset within the hour (the reset cookie)
// The first of these needs a real email to reach, so no browser test does.
test('a reset link that opens goes on to choose a new password, whether or not the browser remembers asking', () => {
  assert.equal(afterEmailLink({ opened: true, reset: true, asked: true }), '/account/password');
  assert.equal(afterEmailLink({ opened: true, reset: true, asked: false }), '/account/password');
  assert.equal(afterEmailLink({ opened: true, reset: false, asked: true }), '/account/password');
  // Any other link that signs someone in: there is none today.
  assert.equal(afterEmailLink({ opened: true, reset: false, asked: false }), '/dashboard');
});

test('a link that does not open goes back to the reset in the browser that asked, and to sign-in anywhere else', () => {
  for (const reset of [true, false]) {
    assert.equal(afterEmailLink({ opened: false, reset, asked: true }), '/forgot-password?expired=1');
    assert.equal(afterEmailLink({ opened: false, reset, asked: false }), '/login?error=link');
  }
});

// The route has to ask the library what kind of link it was and hand all
// three answers over. No test tier can reach a link that opens: only a reset
// the site asked for has one, and asking sends a real email. So this does not
// test what the route does. It notices when the lines that were run with a
// real email on 2026-11-13 are changed. That run was of Supabase's default
// email, and tools/reset-email-check.mjs can repeat it only while that is
// the email going out, so until then a change to these lines cannot be
// checked. (A link that does not open is another matter:
// test/web/site.test.mjs follows those through the built site.)
test('the callback route still reads as it did when a real email was run through it', () => {
  const route = read('app/auth/callback/route.ts');
  for (const line of [
    'const asked = jar.has(RESET_COOKIE);',
    'const { data, error } = await supabase.auth.exchangeCodeForSession(code);',
    'opened = !error;',
    "reset = !error && redirectType === 'recovery';",
    'if (opened) jar.delete(RESET_COOKIE);',
    'return NextResponse.redirect(`${origin}${afterEmailLink({ opened, reset, asked })}`);',
  ]) {
    assert.ok(route.includes(line), `changed since it was measured: ${line}`);
  }
});

// The link in Supabase's default email can be finished for five minutes from
// the newest time it was asked for, which is the sign-in service's rule and
// not a setting here. The reset screen and the sign-in page both say so, from
// one copy.
test('how long the default link lasts is said from one place', () => {
  assert.equal(LINK_LASTS, 'five minutes');
  assert.match(read('app/forgot-password/ResetForms.tsx'), /It works for \$\{LINK_LASTS\}, and it will not work in another browser or on another device\./);
  // "did not work", and not "cannot be used here": the same note is read by
  // someone in the right browser whose link was simply too old.
  assert.match(read('app/login/page.tsx'), /That link did not work\. It works once, for \$\{LINK_LASTS\}, and only in the browser where you asked for it\./);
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
