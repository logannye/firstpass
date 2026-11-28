// The response headers, read off the built site. lib/site/security-headers.ts
// explains why there are two policies; test/web/csp-browser.test.mjs runs the
// pages under them in a browser, which is the test that they do not break
// anything. This file is the test that they are there and say what is meant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BASE } from './server.mjs';

const directives = (csp) => Object.fromEntries((csp ?? '').split(';').map((d) => d.trim()).filter(Boolean)
  .map((d) => [d.split(/\s+/)[0], d.split(/\s+/).slice(1)]));

const head = (path) => fetch(BASE + path, { redirect: 'manual' });

const SITE_PAGES = ['/', '/step-1-exam-screen', '/step-1-test-day', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits', '/no-such-page'];
const SHELL = ['/exam/index.html', '/exam/js/app.js', '/exam/css/tokens.css'];
// Signed out, these redirect. The headers belong on the redirect as well.
const GATED = ['/exam', '/dashboard', '/api/block'];

for (const path of [...SITE_PAGES, ...SHELL, ...GATED, '/robots.txt', '/sitemap.xml']) {
  test(`${path} carries the headers every response must`, async () => {
    const res = await head(path);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.match(res.headers.get('permissions-policy') ?? '', /camera=\(\).*microphone=\(\).*geolocation=\(\)/);

    const csp = directives(res.headers.get('content-security-policy'));
    assert.deepEqual(csp['default-src'], ["'self'"]);
    assert.deepEqual(csp['object-src'], ["'none'"]);
    assert.deepEqual(csp['base-uri'], ["'self'"]);
    assert.deepEqual(csp['form-action'], ["'self'"]);
    assert.deepEqual(csp['frame-ancestors'], ["'none'"]);
    assert.deepEqual(csp['connect-src'], ["'self'"]);
    // No host other than this one may supply a script, on any page.
    for (const source of csp['script-src']) {
      assert.match(source, /^'(self|unsafe-inline|sha256-[A-Za-z0-9+/=]+)'$/, `script-src allows ${source}`);
    }
    // A built site never evaluates strings as code.
    assert.ok(!csp['script-src'].includes("'unsafe-eval'"), 'script-src allows eval');
  });
}

// The exam shell is where question text is written into the page, so it is
// the page that must not run anything written into it.
const shellHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
for (const path of SHELL) {
  test(`${path} allows only the shell's own scripts and its one start line`, async () => {
    const csp = directives((await head(path)).headers.get('content-security-policy'));
    assert.ok(!csp['script-src'].includes("'unsafe-inline'"), 'the shell allows inline scripts');
    const inline = [...shellHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(inline.length, 1, 'the exam shell must have one inline start line');
    const hash = `'sha256-${createHash('sha256').update(inline[0], 'utf8').digest('base64')}'`;
    assert.deepEqual(csp['script-src'], ["'self'", hash]);
  });
}

test('the exam shell carries no inline event handlers the policy would silently drop', () => {
  assert.doesNotMatch(shellHtml, /\son[a-z]+\s*=\s*["']/i);
  assert.doesNotMatch(shellHtml, /javascript:/i);
});
