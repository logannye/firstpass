// The address the site names as its own (lib/site/url.ts), the script hashes
// the exam shell's policy is built from (lib/site/security-headers.ts), and
// the icon files tools/icons.mjs renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { siteUrl, INDEXED_PATHS, CRAWL_DISALLOWED } = await import('../../lib/site/url.ts');
const { inlineScripts, scriptHash, securityHeaders, shellHeaders } = await import('../../lib/site/security-headers.ts');

test('the site address follows the production domain, and an explicit one wins', () => {
  assert.equal(siteUrl({}), 'http://localhost:3000');
  assert.equal(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'firstpass.example' }), 'https://firstpass.example');
  // A preview build carries the production domain too, and must name it, not
  // its own throwaway address.
  assert.equal(
    siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'firstpass.example', VERCEL_URL: 'firstpass-abc123.vercel.app' }),
    'https://firstpass.example');
  assert.equal(
    siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://www.firstpass.example/', VERCEL_PROJECT_PRODUCTION_URL: 'other.example' }),
    'https://www.firstpass.example');
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: '  ', VERCEL_PROJECT_PRODUCTION_URL: 'https://x.example/' }), 'https://x.example');
});

test('no page meant for search sits under a path crawlers are kept out of', () => {
  for (const path of INDEXED_PATHS) {
    const hit = CRAWL_DISALLOWED.find((rule) => path.startsWith(rule));
    assert.equal(hit, undefined, `${path} is both listed for search and disallowed by ${hit}`);
  }
});

test('the exam shell policy allows its own scripts and the hash of its start line', () => {
  const policy = shellHeaders().find((h) => h.key === 'Content-Security-Policy').value;
  const bodies = inlineScripts(readFileSync(join(root, 'index.html'), 'utf8'));
  assert.equal(bodies.length, 1, 'the exam shell must have one inline start line');
  const expected = `'sha256-${createHash('sha256').update(bodies[0], 'utf8').digest('base64')}'`;
  assert.equal(scriptHash(bodies[0]), expected);
  assert.equal(policy.match(/script-src[^;]*/)[0], `script-src 'self' ${expected}`);
});

test('inlineScripts sees inline scripts and ignores the ones loaded by src', () => {
  assert.deepEqual(
    inlineScripts('<script src="a.js"></script><script>go();</script><script type="x" src="b.js"></script><script>\n two()\n</script>'),
    ['go();', '\n two()\n']);
});

test('outside development the site policy never allows eval', () => {
  const policy = securityHeaders().find((h) => h.key === 'Content-Security-Policy').value;
  assert.doesNotMatch(policy, /unsafe-eval/);
  assert.match(policy, /frame-ancestors 'none'/);
});

// PNG: width and height are the two big-endian words after the IHDR tag.
const pngSize = (file) => { const b = readFileSync(join(root, file)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('the icons are the sizes their names and the manifest promise', () => {
  assert.deepEqual(pngSize('app/apple-icon.png'), [180, 180]);
  assert.deepEqual(pngSize('public/icon-192.png'), [192, 192]);
  assert.deepEqual(pngSize('public/icon-512.png'), [512, 512]);
  const ico = readFileSync(join(root, 'app/favicon.ico'));
  assert.equal(ico.readUInt16LE(2), 1, 'favicon.ico is not an icon file');
  const count = ico.readUInt16LE(4);
  const sizes = Array.from({ length: count }, (_, i) => ico.readUInt8(6 + 16 * i));
  assert.deepEqual(sizes, [16, 32, 48]);
  const manifest = readFileSync(join(root, 'app/manifest.ts'), 'utf8');
  for (const size of [192, 512]) assert.match(manifest, new RegExp(`/icon-${size}\\.png', sizes: '${size}x${size}'`));
});
