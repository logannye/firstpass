// The public face: landing page and account screens. What must stay true is
// that they are reachable signed out, that they carry no exam markup, and that
// the email-link landing route never strands a visitor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE } from './server.mjs';

const BANK_TOTAL = JSON.parse(readFileSync(new URL('../../lib/site/bank-facts.json', import.meta.url), 'utf8')).total;
// Visible text only: tags, scripts and styles carry class names and build
// hashes that can contain any digits.
const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ');

const EXAM_MARKUP = /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS|ITSMCOptionMarker/;

for (const path of ['/', '/step-1-exam-screen', '/step-1-test-day', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
  test(`${path} is public, carries no exam markup, and does not call the product unfinished`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.doesNotMatch(html, EXAM_MARKUP, `${path} carries exam markup`);
    assert.doesNotMatch(html, /invite-only|in development/i);
    assert.match(html, /not affiliated with, endorsed by, or produced by/i, `${path} lost the FSMB/NBME disclaimer`);
  });
}

// The bank grows with every release. Its size on a page is a number a
// visitor compares with other products, and a number that goes stale.
for (const path of ['/', '/step-1-exam-screen', '/step-1-test-day', '/login', '/signup', '/forgot-password', '/credits']) {
  test(`${path} does not print the size of the bank`, async () => {
    const html = await (await fetch(BASE + path)).text();
    const text = visible(html);
    assert.doesNotMatch(text, new RegExp(`\\b${BANK_TOTAL}\\b`), `${path} prints the bank size`);
    assert.doesNotMatch(text, /\b\d{3,}\s+(original\s+)?(questions|items|images)\b/i, `${path} prints a count`);
    assert.doesNotMatch(html, new RegExp(`content="[^"]*\\b${BANK_TOTAL}\\b`), `${path} prints the bank size in its metadata`);
  });
}

// The two pages written to be found in a search (lib/site/guides.ts). What a
// results page shows of each has to fit it, and each ends at the sample block
// and at account creation. test/unit/guides.test.mjs holds their sources.
for (const path of ['/step-1-exam-screen', '/step-1-test-day']) {
  test(`${path} fits a search result, and ends at the sample block and at account creation`, async () => {
    const html = await (await fetch(BASE + path)).text();
    const title = (html.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? '';
    const description = (html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? '';
    assert.match(title, /Step 1.* \| firstpass$/, `the title is "${title}"`);
    assert.ok(title.length <= 60, `the title is ${title.length} characters`);
    assert.match(description, /USMLE Step 1/);
    assert.ok(description.length <= 160, `the description is ${description.length} characters`);
    // A shared link says what this page is, not what the landing page is,
    // under the landing page's picture. A page that sets its own card text
    // loses the picture unless it carries it over (lib/site/guides.ts).
    const meta = (page, key) => (page.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`)) ?? [])[1];
    const landing = await (await fetch(BASE)).text();
    assert.equal(meta(html, 'og:title'), title.replace(' | firstpass', ''));
    assert.equal(meta(html, 'twitter:title'), meta(html, 'og:title'));
    assert.equal(meta(html, 'og:description'), description);
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image');
    for (const key of ['og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:image']) {
      assert.ok(meta(landing, key), `the landing page has no ${key} to compare with`);
      assert.equal(meta(html, key), meta(landing, key), `${path} lost the social card: ${key}`);
    }
    // All of it where a crawler reads it: in the head, not streamed in after.
    const head = (html.match(/<head>[\s\S]*?<\/head>/) ?? [''])[0];
    for (const tag of ['<title>', 'name="description"', 'rel="canonical"', 'property="og:image"']) {
      assert.ok(head.includes(tag), `${path}: ${tag} is not in the head`);
    }
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'a page has one main heading');

    const main = (html.match(/<main[\s\S]*<\/main>/) ?? [''])[0];
    const links = [...main.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)]
      .map((m) => [m[1], visible(m[2]).trim()]);
    assert.deepEqual(links.slice(-2), [['/sample', 'Try a sample block'], ['/signup', 'Create account']]);
    // The other guide is one click away.
    const other = path === '/step-1-exam-screen' ? '/step-1-test-day' : '/step-1-exam-screen';
    assert.ok(links.some(([href]) => href.split('#')[0] === other), `${path} does not link to ${other}`);
  });
}

test('the landing page links to both guides from the sections they belong to', async () => {
  const html = await (await fetch(BASE)).text();
  const section = (id) => (html.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`)) ?? [''])[0];
  assert.match(section('exam-screen'), /href="\/step-1-exam-screen"/);
  assert.match(section('exam-day'), /href="\/step-1-test-day"/);
});

test('an address the site does not have gets the site\'s own page, not the framework\'s', async () => {
  const res = await fetch(BASE + '/no-such-page', { redirect: 'manual' });
  assert.equal(res.status, 404);
  const html = await res.text();
  assert.match(html, /That page isn(’|&#x27;|&rsquo;|')t here/);
  assert.match(html, /href="\/"/);
  assert.match(html, /not affiliated with, endorsed by, or produced by/i);
});

test('a shared link carries a large card, and its picture is served', async () => {
  const html = await (await fetch(BASE)).text();
  const meta = (key) => (html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`)) ?? [])[1];
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.match(meta('og:image:alt') ?? '', /firstpass/);
  for (const key of ['og:image', 'twitter:image']) {
    const url = new URL((meta(key) ?? '').replace(/&amp;/g, '&'));
    // The tag names whatever host the build believes it is on; the picture is
    // asked of the server under test.
    const res = await fetch(BASE + url.pathname + url.search, { redirect: 'manual' });
    assert.equal(res.status, 200, `${key} ${url.pathname} returned ${res.status}`);
    assert.equal(res.headers.get('content-type'), 'image/png');
  }
});

// An account is made on the landing page itself: the form, not a link to it.
// test/web/landing-signup.test.mjs uses it in a browser.
test('the landing page holds the sign-up form, and offers sign-in', async () => {
  const html = await (await fetch(BASE)).text();
  assert.match(html, /<input[^>]*name="email"/, 'no email field');
  assert.match(html, /<input[^>]*name="password"/, 'no password field');
  assert.match(html, /<button[^>]*type="submit"[^>]*>Create account<\/button>/, 'no Create account button');
  assert.match(html, /By creating an account you agree to the/, 'the form lost its agreement line');
  assert.match(html, /href="\/login"/);
  assert.match(html, /href="\/signup"/);
});

// Above the form there is the name and the way back in for someone who has an
// account, and nothing else to choose between.
test('the landing page header is the name and Sign in', async () => {
  const html = await (await fetch(BASE)).text();
  const header = (html.match(/<header[\s\S]*?<\/header>/) ?? [''])[0];
  const links = [...header.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(links, ['/', '/login']);
  assert.doesNotMatch(header, /<button/);
});

test('the sign-up form and every public page link to the privacy policy and the terms', async () => {
  for (const path of ['/', '/step-1-exam-screen', '/step-1-test-day', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
    const html = await (await fetch(BASE + path)).text();
    assert.match(html, /href="\/privacy"/, `${path} does not link to /privacy`);
    assert.match(html, /href="\/terms"/, `${path} does not link to /terms`);
  }
  const signup = await (await fetch(BASE + '/signup')).text();
  assert.match(signup, /By creating an account you agree to the/, 'the sign-up form lost its agreement line');
});

test('an email link with no code, or a code that cannot be exchanged, lands on sign-in', async () => {
  for (const query of ['', '?code=not-a-real-code']) {
    const res = await fetch(`${BASE}/auth/callback${query}`, { redirect: 'manual' });
    assert.equal(res.status, 307, `/auth/callback${query} returned ${res.status}`);
    assert.match(res.headers.get('location') ?? '', /\/login\?notice=confirm$/);
  }
});

test('the callback cannot be steered off-site by its cookie', async () => {
  const res = await fetch(`${BASE}/auth/callback?code=not-a-real-code`, {
    redirect: 'manual',
    headers: { cookie: 'fp_next=//evil.example' },
  });
  const location = res.headers.get('location') ?? '';
  assert.ok(location.startsWith(BASE + '/') || location.startsWith('http://localhost'), location);
  assert.doesNotMatch(location, /evil\.example/);
});
