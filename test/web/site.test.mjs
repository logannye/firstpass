// The public face: landing page and account screens. What must stay true is
// that they are reachable signed out, that they carry no exam markup, and that
// the email-link landing route never strands a visitor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE } from './server.mjs';

// Which reset email is going out, a code or only a link: the pages and these
// tests go by the one switch.
const { RESET_EMAIL_HAS_CODE } = await import('../../lib/site/reset.ts');

const BANK_TOTAL = JSON.parse(readFileSync(new URL('../../lib/site/bank-facts.json', import.meta.url), 'utf8')).total;
// Visible text only: tags, scripts and styles carry class names and build
// hashes that can contain any digits.
const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ');

// The pages written to be found (lib/site/guides.ts), and the page that says
// what firstpass is.
const { GUIDES } = await import('../../lib/site/guides.ts');
const GUIDE_PATHS = Object.values(GUIDES).map((guide) => guide.path);

const EXAM_MARKUP = /InfoPanelFrameID|ITSStemText|STEP1_QUESTIONS|ITSMCOptionMarker/;
// Where a redirect points, without the host: the server names itself
// "localhost" in a Location header whatever address it was asked on.
const landsOn = (res) => {
  const to = new URL(res.headers.get('location'));
  return to.pathname + to.search;
};

for (const path of ['/', ...GUIDE_PATHS, '/about', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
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
for (const path of ['/', ...GUIDE_PATHS, '/about', '/login', '/signup', '/forgot-password', '/credits']) {
  test(`${path} does not print the size of the bank`, async () => {
    const html = await (await fetch(BASE + path)).text();
    const text = visible(html);
    assert.doesNotMatch(text, new RegExp(`\\b${BANK_TOTAL}\\b`), `${path} prints the bank size`);
    assert.doesNotMatch(text, /\b\d{3,}\s+(original\s+)?(questions|items|images)\b/i, `${path} prints a count`);
    assert.doesNotMatch(html, new RegExp(`content="[^"]*\\b${BANK_TOTAL}\\b`), `${path} prints the bank size in its metadata`);
  });
}

// The pages written to be found in a search (lib/site/guides.ts). What a
// results page shows of each has to fit it, and each ends at the sample block
// and at account creation. test/unit/guides.test.mjs holds their sources.
for (const path of GUIDE_PATHS) {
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
    // Every other guide is one click away, from the page's own column and
    // not only from the footer: the frame lists them under the last section,
    // in the words every link to them uses.
    const more = (main.match(/<nav aria-label="More guides"[\s\S]*?<\/nav>/) ?? [''])[0];
    const listed = [...more.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], visible(m[2]).trim()]);
    assert.deepEqual(listed, Object.values(GUIDES).filter((g) => g.path !== path).map((g) => [g.path, g.link]), `${path} does not list the other guides`);
  });
}

test('the landing page links to both guides from the sections they belong to', async () => {
  const html = await (await fetch(BASE)).text();
  const section = (id) => (html.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`)) ?? [''])[0];
  assert.match(section('exam-screen'), /href="\/step-1-exam-screen"/);
  assert.match(section('exam-day'), /href="\/step-1-test-day"/);
  assert.match(section('exam-day'), /href="\/step-1-2026-changes"/);
  assert.match(section('exam-day'), /href="\/step-1-practice-exam"/);
  // And every public page's footer leads to all of them and to /about.
  const footer = (html.match(/<footer[\s\S]*<\/footer>/) ?? [''])[0];
  for (const path of [...GUIDE_PATHS, '/about']) assert.ok(footer.includes(`href="${path}"`), `the footer does not link to ${path}`);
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
  for (const path of ['/', ...GUIDE_PATHS, '/about', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/credits']) {
    const html = await (await fetch(BASE + path)).text();
    assert.match(html, /href="\/privacy"/, `${path} does not link to /privacy`);
    assert.match(html, /href="\/terms"/, `${path} does not link to /terms`);
  }
  const signup = await (await fetch(BASE + '/signup')).text();
  assert.match(signup, /By creating an account you agree to the/, 'the sign-up form lost its agreement line');
});

// The reset starts with one question. test/web/password-reset.test.mjs takes
// the rest of it through a browser.
test('the reset page asks for an email address and nothing else', async () => {
  const html = await (await fetch(BASE + '/forgot-password')).text();
  const fields = html.match(/<input(?![^>]*type="hidden")[^>]*>/g) ?? [];
  assert.equal(fields.length, 1, `the page has ${fields.length} fields`);
  assert.match(fields[0], /name="email"/);
  // In the words of the email that is going out: see RESET_EMAIL_HAS_CODE.
  assert.match(html, new RegExp(`<button[^>]*type="submit"[^>]*>Email me a ${RESET_EMAIL_HAS_CODE ? 'code' : 'link'}</button>`));
  assert.match(html, /href="\/login"/, 'no way back to sign-in');
});

// /auth/callback is where Supabase's own email links land. Nothing the site
// sends uses them any more, but one already in an inbox still arrives here.
// With email confirmation off, the only such email is a password reset, so a
// link that cannot be used is told how to get a code instead.
test('an email link with no code, or a code that cannot be exchanged, lands on sign-in with the way to a new one', async () => {
  for (const query of ['', '?code=not-a-real-code']) {
    const res = await fetch(`${BASE}/auth/callback${query}`, { redirect: 'manual' });
    assert.equal(res.status, 307, `/auth/callback${query} returned ${res.status}`);
    assert.match(res.headers.get('location') ?? '', /\/login\?error=link$/);
  }
  const html = await (await fetch(BASE + '/login?error=link')).text();
  // The default email's link only opens in the browser that asked for it, and
  // someone who opened it anywhere else lands here. So does someone in the
  // right browser who pressed "Use a different email" and then opened a link
  // that was too old. While that is the email going out, the page gives all
  // three rules, and does not say which one was broken, because it cannot
  // tell.
  assert.match(html, RESET_EMAIL_HAS_CODE
    ? /That link has expired or has already been used\./
    : /That link did not work\. It works once, for five minutes, and only in the browser where you asked for it\./);
  assert.match(html, /href="\/forgot-password"/);
});

test('in the browser that asked for the reset, a link that cannot be used goes back to the reset page, which keeps its place', async () => {
  const res = await fetch(`${BASE}/auth/callback?code=not-a-real-code`, {
    redirect: 'manual',
    headers: { cookie: 'fp_reset=someone%40example.com' },
  });
  assert.equal(res.status, 307);
  assert.equal(landsOn(res), '/forgot-password?expired=1');
  // The cookie that says a reset was asked for is left alone, so the page is
  // still "Check your email": a newer email may be waiting, and "Send a new
  // link" is one press away with nothing to type again.
  // test/web/password-reset.test.mjs opens that page with the cookie.
  assert.doesNotMatch(res.headers.getSetCookie().join('\n'), /^fp_reset=/m);
});

test('the callback cannot be steered off-site by its cookie', async () => {
  for (const cookie of ['fp_reset=//evil.example', 'fp_next=//evil.example']) {
    const res = await fetch(`${BASE}/auth/callback?code=not-a-real-code`, { redirect: 'manual', headers: { cookie } });
    const location = res.headers.get('location') ?? '';
    assert.ok(location.startsWith(BASE + '/') || location.startsWith('http://localhost'), location);
    assert.doesNotMatch(location, /evil\.example/);
  }
});

// A reset link built for /auth/confirm would be used up by whatever asked for
// it first, a mail scanner included, and would sign its reader in without a
// new password. It is handed to the reset page unopened instead.
test('a reset link sent to the general link route is passed to the reset page, unopened', async () => {
  const res = await fetch(`${BASE}/auth/confirm?token_hash=not-a-real-token&type=recovery`, { redirect: 'manual' });
  assert.equal(res.status, 307);
  assert.equal(landsOn(res), '/forgot-password?token_hash=not-a-real-token');
});
