// The site under its own security policy, in a real browser.
//
// test/web/headers.test.mjs shows the policy is sent. This shows it does not
// break anything: a policy that blocks one of the exam's own scripts or styles
// still returns 200 on every request and passes every fetch-based test, and
// the visitor gets a blank screen. Each test here drives a page the way a
// person would and fails on the first thing the browser refuses.
//
// The signed-in block is the one that matters most, because nobody signs in
// to production to check it by hand.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { BASE } from './server.mjs';
import { sessionFor, userIdFor, haveEnv } from './session.mjs';

// This file's OWN user: see the warning in session.mjs.
const EMAIL = 'firstpass-csp-test@mailinator.com';
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const skip = !haveEnv && 'Supabase env not set';

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// A page that records everything the policy refuses, and every request that
// fails, from the first byte.
async function watchedPage(cookies = []) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (cookies.length) await context.addCookies(cookies);
  await context.addInitScript(() => {
    window.__refused = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__refused.push(`${e.effectiveDirective} blocked ${e.blockedURI || 'inline'} at ${e.sourceFile || '?'}:${e.lineNumber}`);
    });
  });
  const page = await context.newPage();
  const seen = { console: [], failed: [], errors: [] };
  page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) seen.console.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) seen.failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('pageerror', (e) => seen.errors.push(String(e)));
  const refused = async () => [...await page.evaluate(() => window.__refused), ...seen.console];
  return { context, page, seen, refused };
}

async function assertClean({ seen, refused }, where) {
  assert.deepEqual(await refused(), [], `${where}: the policy refused something`);
  assert.deepEqual(seen.failed, [], `${where}: a request failed`);
  assert.deepEqual(seen.errors, [], `${where}: the page threw`);
}

test('the control: a page that breaks the policy is caught by this file\'s own watcher', async () => {
  const w = await watchedPage();
  try {
    // Use the exam route's actual response policy on a local control document.
    // This exercises the watcher even when signed-in test credentials are absent.
    const exam = await fetch(BASE + '/exam/index.html', { redirect: 'manual' });
    const csp = exam.headers.get('content-security-policy');
    assert.ok(csp, 'the exam route must send its policy');
    const url = BASE + '/exam-policy-control';
    await w.page.route(url, (route) => route.fulfill({
      contentType: 'text/html',
      headers: { 'content-security-policy': csp },
      body: '<!doctype html><title>Exam policy control</title><p>Exam policy control</p>',
    }));
    await w.page.goto(url);
    // An injected inline script and a script from another host: exactly what
    // the shell's policy exists to stop.
    await w.page.evaluate(() => {
      const inline = document.createElement('script');
      inline.textContent = 'window.__injected = true;';
      document.body.appendChild(inline);
      const foreign = document.createElement('script');
      foreign.src = 'https://example.com/x.js';
      document.body.appendChild(foreign);
    });
    await w.page.waitForFunction(() => window.__refused.length >= 2, null, { timeout: 5000 });
    assert.equal(await w.page.evaluate(() => window.__injected), undefined, 'the injected script ran');
    const refused = (await w.refused()).join('\n');
    assert.match(refused, /script-src(-elem)? blocked inline/);
    assert.match(refused, /script-src(-elem)? blocked https:\/\/example\.com/);
  } finally { await w.context.close(); }
});

test('the landing page loads, starts and responds with nothing refused', async () => {
  const w = await watchedPage();
  try {
    await w.page.goto(BASE + '/', { waitUntil: 'networkidle' });
    // Selecting an answer exercises the homepage's interactive exam preview.
    await w.page.click('.xp-option:nth-of-type(2) input[type="radio"]');
    assert.equal(await w.page.$eval('.xp-option:nth-of-type(2) input[type="radio"]', (r) => r.checked), true);
    await assertClean(w, 'landing page');
  } finally { await w.context.close(); }
});

for (const path of ['/step-1-exam-screen', '/step-1-test-day', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits', '/goodbye', '/no-such-page']) {
  test(`${path} loads with nothing refused`, async () => {
    const w = await watchedPage();
    try {
      const res = await w.page.goto(BASE + path, { waitUntil: 'networkidle' });
      if (path === '/no-such-page') { assert.equal(res.status(), 404); w.seen.failed.length = 0; }
      await assertClean(w, path);
    } finally { await w.context.close(); }
  });
}

test('a retired block bookmark lands on a working signup form', async () => {
  const w = await watchedPage();
  try {
    const res = await w.page.goto(BASE + '/sample', { waitUntil: 'networkidle' });
    assert.equal(res.status(), 200);
    assert.equal(new URL(w.page.url()).pathname, '/signup');
    const form = w.page.locator('form').filter({ has: w.page.locator('input[name="password"]') });
    await form.locator('input[name="password"]').fill('blue');
    await form.getByText('8 more characters to go.', { exact: true }).waitFor();
    await assertClean(w, 'free signup from a retired bookmark');
  } finally { await w.context.close(); }
});

async function clearActiveBlocks() {
  const id = await userIdFor(EMAIL);
  const res = await fetch(`${URL_}/rest/v1/blocks?user_id=eq.${id}&status=eq.active`,
    { method: 'DELETE', headers: { apikey: SRK, Authorization: `Bearer ${SRK}` } });
  assert.ok(res.ok, `could not clear blocks: ${res.status}`);
}

test('a signed-in study block runs from the launcher to the answer key with nothing refused', { skip }, async () => {
  const cookieHeader = await sessionFor(EMAIL);
  await clearActiveBlocks();
  const cookies = cookieHeader.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  });
  const w = await watchedPage(cookies);
  try {
    await w.page.goto(BASE + '/exam/index.html');
    await w.page.waitForSelector('#beginBlock');
    await w.page.check('input[name="blockSize"][value="10"]');
    await w.page.click('#beginBlock');
    await w.page.waitForSelector('.ITSStemText');
    const count = await w.page.$$eval('#leftnav li[data-index]', (rows) => rows.length);
    assert.equal(count, 10);
    // Every question is opened, so every stem, table and picture in the block
    // is written into the page under the policy.
    for (let i = 0; i < count; i++) {
      await w.page.click(`#leftnav li[data-index="${i}"]`);
      await w.page.waitForFunction((n) => document.getElementById('QuestionNumber').textContent === String(n), i + 1);
      await w.page.click('.ITSMCOptionMarker:not([disabled])');
    }
    for (const tool of ['#LabValues', '#Calculator', '#Note']) await w.page.click(tool);
    await w.page.click('#EndBlock');
    await w.page.click('.dialog button[data-action="end"]');
    await w.page.waitForURL(/\/dashboard\/blocks\/[\da-f-]+\?view=summary$/);
    await w.page.getByText('Answer key', { exact: true }).first().click();
    assert.equal(await w.page.getByRole('link', { name: /^Review question \d+$/ }).count(), 10);
    await assertClean(w, 'signed-in block');
  } finally { await w.context.close(); }
});

test('the dashboard loads signed in with nothing refused', { skip }, async () => {
  const cookieHeader = await sessionFor(EMAIL);
  const cookies = cookieHeader.split('; ').map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE };
  });
  const w = await watchedPage(cookies);
  try {
    const res = await w.page.goto(BASE + '/dashboard', { waitUntil: 'networkidle' });
    assert.equal(res.status(), 200);
    assert.equal(new URL(w.page.url()).pathname, '/dashboard');
    await assertClean(w, 'dashboard');
  } finally { await w.context.close(); }
});
