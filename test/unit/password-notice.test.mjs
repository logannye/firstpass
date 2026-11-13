// The email that tells the owner of an account that its password was changed.
//
// The sign-in service sends it by itself whenever a password is saved: at the
// end of a reset, and when a signed-in account chooses a new one at
// /account/password. The site does not ask for it and cannot hold it back,
// so all there is to hold here is the email and the setting that turns it
// on. Someone whose password was changed by somebody else hears of it from
// this email and from nothing else, so it has to say what happened, to which
// account, and the one thing to do about it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const exists = (rel) => existsSync(join(root, rel));
const TEMPLATE = 'supabase/templates/password-changed.html';
const email = () => (exists(TEMPLATE) ? read(TEMPLATE) : '');
const words = () => email().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// The setting, as the settings file would push it. A table behind "# " is
// not one: the service then sends nothing.
function setting() {
  const found = read('supabase/config.toml').match(/^\[auth\.email\.notification\.password_changed\]\n((?:(?!\n\[).)*)/ms);
  return found ? found[1] : null;
}

test('the settings file turns the password-changed email on, under its subject, and points at the email', () => {
  const table = setting();
  assert.ok(table !== null, 'supabase/config.toml does not declare [auth.email.notification.password_changed]: nobody is told when their password changes');
  assert.match(table, /^enabled = true$/m, 'the password-changed email is declared and not turned on');
  assert.match(table, /^subject = "Your firstpass password was changed"$/m, 'no subject for the password-changed email');
  // Relative to the supabase directory, unlike the reset email's path, which
  // is relative to the repository. The CLI (v2.98.2) reads a notification's
  // path that way, and a push stops with "no such file or directory" on a
  // path written the reset email's way (seen 2026-11-13).
  const path = (table.match(/^content_path = "\.\/([^"]+)"$/m) ?? [])[1];
  assert.equal(`supabase/${path}`, TEMPLATE, 'the settings file does not point at the password-changed email');
  assert.ok(exists(TEMPLATE), `${TEMPLATE} does not exist`);
});

test('the email says what happened and to which account', () => {
  assert.match(words(), /Your password was changed/);
  assert.match(words(), /The password for the firstpass account at \{\{ \.Email \}\} was just changed\./,
    'the email does not name the account whose password changed');
  assert.match(email(), /<title>Your firstpass password was changed<\/title>/, 'the title is not the subject');
});

test('the email tells its owner there is nothing to do, and anyone else the one thing to do', () => {
  assert.match(words(), /If you changed it, there is nothing more to do\./);
  // It ends on a colon: the button is the next thing in the email.
  assert.match(words(), /If you did not, reset your password now, so that whoever changed it can no longer sign in: Reset your password /);
});

// One way out, to the page where a reset starts. It carries nothing that
// signs anybody in: this email goes to an address whose account somebody
// else may be holding, and may be read by somebody else again.
test('the one link in the email goes to the reset page on the domain, and carries no token', () => {
  const links = [...email().matchAll(/href="([^"]*)"/g)].map((found) => found[1]);
  assert.deepEqual(links, ['{{ .SiteURL }}/forgot-password'], 'the email has no link to the reset page, or has another link');
  assert.doesNotMatch(email(), /\{\{ \.(Token|TokenHash|ConfirmationURL|RedirectTo)\b/, 'the email carries something that could sign its reader in');
  assert.match(read('supabase/config.toml'), /^site_url = "https:\/\/firstpassmd\.com"$/m);
  assert.ok(exists('app/forgot-password/page.tsx'), 'the page the email links to is gone');
});

// Only what the sign-in service fills in for this email (GoTrue v2.197.0,
// internal/mailer/templatemailer: SiteURL, Email and Data). Anything else is
// left empty, and the email would go out with a hole in it.
test('the email uses only what the sign-in service fills in for it', () => {
  const used = new Set([...email().matchAll(/\{\{\s*\.(\w+)[^}]*\}\}/g)].map((found) => found[1]));
  assert.deepEqual([...used].sort(), ['Email', 'SiteURL']);
});

test('the email says who sent it and what firstpass is not, and fetches nothing', () => {
  assert.match(words(), /firstpass is an independent practice tool\. It is not affiliated with, endorsed by, or produced by the FSMB or the NBME\./);
  assert.doesNotMatch(words(), /\b(official|guarantee[ds]?|real exam questions)\b/i);
  assert.doesNotMatch(words(), /!/, 'the email raises its voice');
  // No picture to block, no tracker, nothing loaded from anywhere.
  assert.doesNotMatch(email(), /<img|<script|<link/i);
});

// The same hand as the reset email it so often follows: one wordmark, one
// heading, one button, the same footer.
test('the email is dressed as the reset email is', () => {
  const reset = read('supabase/templates/recovery.html');
  const shell = (html) => (html.match(/<body[^>]*>\s*<div style="([^"]*)"/) ?? [])[1];
  assert.ok(shell(email()), 'the email has lost its outer block');
  assert.equal(shell(email()), shell(reset), 'the two emails no longer share a typeface, a width and a colour');
  const button = (html) => (html.match(/<a href="[^"]*" style="([^"]*)"/) ?? [])[1];
  assert.equal(button(email()), button(reset), 'the two emails no longer share a button');
});

// Every password the browser tests save is a real one of these emails, to
// one of that tier's own inboxes: the service has no way to send it to some
// accounts and not others. The file says so where it used to say it sends
// nothing, and how many, so nobody is surprised by the count at the sender.
test('the browser tests say how many of these emails a run sends', () => {
  const browserTests = read('test/web/password-reset.test.mjs');
  const saves = (browserTests.match(/waitForURL\(CHANGED\)/g) ?? []).length;
  const said = (browserTests.match(/^\/\/ THE ONLY EMAIL THIS FILE SENDS[\s\S]*?\b(\w+) to a run\b/m) ?? [])[1];
  const number = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }[said];
  assert.equal(number, saves, `the browser tests save a password ${saves} times in a run and say they send ${said ?? 'no'} password-changed emails`);
});
