// A reader who is signed in, on the built site: every public page shows it,
// and none invites them to sign in or to create an account.
//
// The unit tier holds what each page draws for each reader
// (test/unit/signed-in-*.test.mjs), with who is reading stood in for. What it
// cannot see is the real thing joined up: the session cookie, the reading of
// it on the server (lib/site/viewer.ts), and the page that comes back. This
// file asks for the pages as a browser with a session would, and as one
// without.
//
// The tier runs with billing off, so the plans page answers "not found" here
// and is held by test/unit/signed-in-pricing.test.mjs alone.
//
// It sends no email: the session is made the way session.mjs makes every
// one, with no password and no message.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';
import { sessionFor, haveEnv } from './session.mjs';

// This file's OWN user: see the warning in session.mjs.
const EMAIL = 'firstpass-signed-in-test@mailinator.com';
const skip = !haveEnv && 'Supabase env not set';

const { GUIDES } = await import('../../lib/site/guides.ts');
const { SIGNED_IN } = await import('../../lib/site/signed-in-copy.ts');
const PAGES = ['/', ...Object.values(GUIDES).map((guide) => guide.path), '/about', '/privacy', '/terms', '/credits'];
const MISSING = '/no-such-page';

let cookie = '';
before(async () => { if (haveEnv) cookie = await sessionFor(EMAIL); });

const get = (path, signedIn) => fetch(BASE + path, { redirect: 'manual', headers: signedIn ? { cookie } : {} });
// What the page shows: scripts carry the page again as data, and the
// structured data names /signup as where the free plan is.
const shown = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '');
const part = (html, tag) => html.match(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`))?.[0] ?? '';
const invites = /href="\/(login|signup)(\?[^"]*)?"/;

for (const path of [...PAGES, MISSING]) {
  test(`${path}, signed in: no invitation to sign in or sign up, and a way to the dashboard`, { skip }, async () => {
    const res = await get(path, true);
    assert.equal(res.status, path === MISSING ? 404 : 200);
    const html = shown(await res.text());
    assert.doesNotMatch(html, invites, `${path} invites a signed-in reader`);
    assert.match(html, /href="\/dashboard"/, `${path} has no way to the dashboard`);
    assert.doesNotMatch(html, />Create account<|>Sign in</, path);
    // The footer is the same on all of them: the dashboard, and the way out.
    const footer = part(html, 'footer');
    assert.match(footer, new RegExp(`<a[^>]*href="/dashboard"[^>]*>${SIGNED_IN.nav}</a>`), path);
    assert.match(footer, /<form[^>]*action="\/auth\/signout"[^>]*method="post"/, path);
  });
}

for (const path of PAGES) {
  test(`${path}, signed in: the header names the account and leads to the dashboard`, { skip }, async () => {
    const header = part(shown(await (await get(path, true)).text()), 'header');
    assert.match(header, new RegExp(`<span[^>]*>${EMAIL}</span>`), `${path}: the header does not say whose session this is`);
    assert.match(header, new RegExp(`<a[^>]*href="/dashboard"[^>]*>${SIGNED_IN.nav}</a>`), path);
  });
}

test('the landing page, signed in: the card says who is signed in and leads to the dashboard, with no form to fill in', { skip }, async () => {
  const html = shown(await (await get('/', true)).text());
  assert.match(html, new RegExp(`<h2[^>]*>${SIGNED_IN.welcome}</h2>`));
  assert.match(html, new RegExp(`You are signed in as ${EMAIL}\\.`));
  assert.doesNotMatch(html, /Create your account|type="password"|Already have an account/);
});

// A page drawn for one reader must never be kept and handed to another.
for (const path of PAGES) {
  test(`${path}, signed in, is not for any shared cache`, { skip }, async () => {
    const cache = (await get(path, true)).headers.get('cache-control') ?? '';
    assert.match(cache, /\bprivate\b/, `${path}: ${cache}`);
    assert.match(cache, /\bno-store\b/, `${path}: ${cache}`);
  });
}

// Being signed in is also never being asked to sign in again.
for (const path of ['/login', '/signup']) {
  test(`${path}, signed in, goes straight to the dashboard`, { skip }, async () => {
    const res = await get(path, true);
    assert.equal(res.status, 307);
    assert.equal(new URL(res.headers.get('location'), BASE).pathname, '/dashboard');
  });
}

// The other half: a visitor, and so a crawler, is shown none of it.
for (const path of [...PAGES, MISSING]) {
  test(`${path}, signed out: nothing of a signed-in page`, async () => {
    const html = shown(await (await get(path, false)).text());
    assert.doesNotMatch(html, /href="\/dashboard"|action="\/auth\/signout"/, path);
    assert.doesNotMatch(html, new RegExp(`${SIGNED_IN.welcome}|${SIGNED_IN.go}|You are signed in`), path);
    assert.match(html, /href="\/login"/, path);
  });
}

test('the same address answers each reader with their own page', { skip }, async () => {
  const [mine, theirs] = await Promise.all([get('/', true), get('/', false)]).then((all) => Promise.all(all.map((res) => res.text())));
  assert.ok(mine.includes(EMAIL));
  assert.ok(!theirs.includes(EMAIL), 'a visitor was sent a page with an account’s email on it');
});
