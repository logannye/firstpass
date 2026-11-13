// tools/reset-email-check.mjs finishes a reset with a real email, by hand, and
// each run costs an email. The part of it that reads the email is held here
// to the email itself (supabase/templates/recovery.html), filled in the way
// the sign-in service fills it, so the first real run is not the first time
// that part has seen one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { readResetEmail } = await import('../../tools/reset-email-read.mjs');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOKEN_HASH = `pkce_${'0a1b2c3d'.repeat(7)}`;
// As it arrives: the three placeholders filled in.
const filled = ({ code = '48151623', site = 'https://firstpassmd.com' } = {}) =>
  readFileSync(join(root, 'supabase/templates/recovery.html'), 'utf8')
    .replaceAll('{{ .Token }}', code).replaceAll('{{ .SiteURL }}', site).replaceAll('{{ .TokenHash }}', TOKEN_HASH);
// What a browser calls the text of a page: the tags gone.
const textOf = (html) => html.replace(/<head>[\s\S]*<\/head>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the email as the site sends it: one code, one link to the reset page on the domain, nothing else', () => {
  const html = filled();
  const read = readResetEmail(html, textOf(html));
  assert.equal(read.code, '48151623');
  assert.equal(read.link, `https://firstpassmd.com/forgot-password?token_hash=${TOKEN_HASH}`);
  assert.equal(read.tokenHash, TOKEN_HASH);
  assert.deepEqual(read.linkHosts, ['firstpassmd.com']);
  assert.equal(read.images, 0);
  assert.deepEqual(read.problems, []);
});

// A sender can be set to follow clicks and opens. It does that by pointing
// every link at itself and adding a picture nobody sees. Either would put a
// tracker in an email the privacy policy says carries none, and the first
// would hide where the link goes.
test('a link pointed somewhere else, or a picture, is reported', () => {
  const tracked = filled()
    .replace('https://firstpassmd.com/forgot-password?token_hash=', 'https://clicks.example/CL0/https:%2F%2Ffirstpassmd.com%2Fforgot-password%3Ftoken_hash=')
    .replace('</body>', '<img src="https://opens.example/o.gif" width="1" height="1" alt=""></body>');
  const read = readResetEmail(tracked, textOf(tracked));
  assert.equal(read.link, null);
  assert.deepEqual(read.linkHosts, ['clicks.example']);
  assert.equal(read.images, 1);
  assert.equal(read.problems.length, 3, read.problems.join(' | '));
  assert.match(read.problems.join(' | '), /no link to \/forgot-password\?token_hash=/);
  assert.match(read.problems.join(' | '), /clicks\.example/);
  assert.match(read.problems.join(' | '), /1 picture/);
});

test('a link on another site, an extra parameter, or the wrong page is not taken for the reset link', () => {
  for (const [what, html] of [
    ['another site', filled({ site: 'https://firstpass-ashen.vercel.app' })],
    ['an extra parameter', filled().replace(`token_hash=${TOKEN_HASH}`, `token_hash=${TOKEN_HASH}&amp;next=/dashboard`)],
    ['the wrong page', filled().replace('/forgot-password?', '/auth/confirm?')],
  ]) {
    const read = readResetEmail(html, textOf(html));
    assert.equal(read.link, null, what);
    assert.notEqual(read.problems.length, 0, what);
  }
});

test('no code, or two different ones, is reported and neither is used', () => {
  const none = filled().replace('48151623', '');
  assert.equal(readResetEmail(none, textOf(none)).code, null);
  assert.match(readResetEmail(none, textOf(none)).problems.join(' | '), /0 eight-digit codes/);
  const two = filled().replace('</body>', '<p>Reference 16234815</p></body>');
  assert.equal(readResetEmail(two, textOf(two)).code, null);
  assert.match(readResetEmail(two, textOf(two)).problems.join(' | '), /2 eight-digit codes/);
});
