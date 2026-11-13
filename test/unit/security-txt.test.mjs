// /.well-known/security.txt tells someone who has found a weakness in the site
// where to write, in the form security researchers and their scanners look
// for (RFC 9116). Two fields are required: an address, and a date after which
// the file should no longer be trusted. A file without the date, or past it,
// is treated as no file at all, so the date is what these tests hold hardest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const { securityTxt, SECURITY_TXT_PATH } = await import('../../lib/site/security-txt.ts');

const DAY = 24 * 60 * 60 * 1000;
const built = new Date('2026-11-13T13:45:10.000Z');
const body = securityTxt({ contactEmail: 'someone@example.test', siteUrl: 'https://example.test', now: built });
const field = (name) => body.split('\n').filter((line) => line.startsWith(`${name}: `)).map((line) => line.slice(name.length + 2));

test('it gives one address to write to, as a mailto link', () => {
  assert.deepEqual(field('Contact'), ['mailto:someone@example.test']);
});

test('it expires less than a year after it was written, and months after, not days', () => {
  const [expires] = field('Expires');
  assert.match(expires ?? '', /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/, 'Expires is not a date and time the standard accepts');
  const lasts = (new Date(expires) - built) / DAY;
  assert.ok(lasts < 365, `it lasts ${lasts} days: the standard asks for less than a year`);
  assert.ok(lasts > 300, `it lasts ${lasts} days: a site deployed once a season would let it run out`);
});

test('it names its own address on the published host, and the language to write in', () => {
  assert.equal(SECURITY_TXT_PATH, '/.well-known/security.txt');
  assert.deepEqual(field('Canonical'), ['https://example.test/.well-known/security.txt']);
  assert.deepEqual(field('Preferred-Languages'), ['en']);
});

test('it is plain lines of "Name: value" and nothing else, ending in a line break', () => {
  assert.ok(body.endsWith('\n'));
  for (const line of body.trimEnd().split('\n')) assert.match(line, /^[A-Za-z-]+: \S.*$/, `not a field: ${JSON.stringify(line)}`);
});

// The route is what a visitor gets. It is written once, when the site is
// built, so the date is renewed by every deployment; and it takes the address
// from where the legal pages take theirs, so the two cannot differ.
test('the route writes it at build time, from the address the legal pages publish and the published host', () => {
  const route = read('app/.well-known/security.txt/route.ts');
  assert.match(route, /^export const dynamic = 'force-static';$/m, 'the file is no longer written once at build time');
  assert.match(route, /securityTxt\(\{ contactEmail: LEGAL\.contactEmail, siteUrl: SITE_URL, now: new Date\(\) \}\)/);
  assert.match(route, /'Content-Type': 'text\/plain; charset=utf-8'/);
  assert.doesNotMatch(route, /@[a-z0-9-]+\.[a-z]{2,}|https?:\/\//i, 'the route hard-codes an address');
});
