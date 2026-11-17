// What a search engine is given: robots.txt, the sitemap, a canonical address
// on every page it should list, a refusal on every page it should not, the
// icons, the manifest and the structured data. All read off the built site.
//
// The address in these files is whatever host the build believes is the
// published one (lib/site/url.ts). The tests do not name it; they hold every
// file to the SAME one, which is the property that matters: a sitemap on one
// host and canonical links on another is how a site splits its own ranking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from './server.mjs';

const { GUIDES } = await import('../../lib/site/guides.ts');
const { INDEXNOW_KEY } = await import('../../lib/site/indexnow.ts');

const GUIDE_PATHS = Object.values(GUIDES).map((guide) => guide.path);
const INDEXED = ['/', ...GUIDE_PATHS, '/about', '/signup', '/login', '/privacy', '/terms', '/credits'];
const dataOf = (html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(blocks.length, 1, `expected one block of structured data, found ${blocks.length}`);
  return Object.fromEntries(JSON.parse(blocks[0])['@graph'].map((node) => [node['@type'], node]));
};
const text = async (path) => (await fetch(BASE + path)).text();
const canonicalOf = (html) => (html.match(/<link rel="canonical" href="([^"]+)"/) ?? [])[1] ?? null;
const robotsMetaOf = (html) => (html.match(/<meta name="robots" content="([^"]+)"/) ?? [])[1] ?? null;
const trimSlash = (url) => url.replace(/\/$/, '');

async function sitemapUrls() {
  const res = await fetch(BASE + '/sitemap.xml');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /xml/);
  return [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

test('robots.txt lets crawlers in, keeps them out of what is behind sign-in, and names the sitemap', async () => {
  const res = await fetch(BASE + '/robots.txt');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /text\/plain/);
  const body = await res.text();
  assert.match(body, /^User-Agent: \*$/mi);
  assert.match(body, /^Allow: \/$/m);
  for (const path of ['/api/', '/auth/', '/exam', '/dashboard', '/account']) {
    assert.match(body, new RegExp(`^Disallow: ${path}$`, 'm'), `robots.txt does not disallow ${path}`);
  }
  // The public pages and the sample block must not be shut out by a rule
  // that was meant for something else.
  const disallowed = [...body.matchAll(/^Disallow: (.+)$/gm)].map((m) => m[1]);
  for (const path of [...INDEXED, '/sample', '/sample/index.html']) {
    const hit = disallowed.find((rule) => path.startsWith(rule));
    assert.equal(hit, undefined, `${path} is disallowed by "${hit}"`);
  }
  const sitemap = (body.match(/^Sitemap: (.+)$/m) ?? [])[1];
  assert.ok(sitemap, 'robots.txt names no sitemap');
  assert.equal(new URL(sitemap).pathname, '/sitemap.xml');
});

test('the sitemap lists exactly the pages meant for search, on one host', async () => {
  const urls = await sitemapUrls();
  const origins = new Set(urls.map((u) => new URL(u).origin));
  assert.equal(origins.size, 1, `the sitemap names ${origins.size} hosts`);
  assert.deepEqual(urls.map((u) => new URL(u).pathname).sort(), [...INDEXED].sort());

  const robots = await text('/robots.txt');
  assert.equal(new URL(robots.match(/^Sitemap: (.+)$/m)[1]).origin, [...origins][0],
    'robots.txt and the sitemap disagree about the host');
});

for (const path of INDEXED) {
  test(`${path} names itself as canonical on the sitemap's host and may be indexed`, async () => {
    const origin = new URL((await sitemapUrls())[0]).origin;
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 200);
    const html = await res.text();
    const canonical = canonicalOf(html);
    assert.ok(canonical, `${path} has no canonical link`);
    assert.equal(trimSlash(canonical), trimSlash(origin + path));
    assert.doesNotMatch(robotsMetaOf(html) ?? '', /noindex/);
    assert.equal(res.headers.get('x-robots-tag'), null);
  });
}

for (const path of ['/forgot-password', '/goodbye', '/no-such-page']) {
  test(`${path} asks not to be indexed`, async () => {
    const html = await text(path);
    assert.match(robotsMetaOf(html) ?? '', /noindex/, `${path} has no noindex`);
    assert.equal(canonicalOf(html), null, `${path} claims a canonical address`);
  });
}

// Signed out, these answer with a redirect to sign-in. The header has to be
// on that answer too: it is the only one a crawler ever gets.
for (const path of ['/exam', '/exam/index.html', '/dashboard', '/account/password', '/account/delete', '/api/block', '/auth/callback']) {
  test(`${path} carries a noindex header`, async () => {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.match(res.headers.get('x-robots-tag') ?? '', /noindex/, `${path} (${res.status}) has no X-Robots-Tag`);
  });
}

test('the sample block is not kept out of search', async () => {
  const res = await fetch(BASE + '/sample/index.html');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), null);
});

test('the icons a browser, a phone and a crawler ask for are served', async () => {
  for (const [path, type] of [
    ['/favicon.ico', /image\/(x-icon|vnd\.microsoft\.icon)/],
    ['/icon.svg', /image\/svg\+xml/],
    ['/apple-icon.png', /image\/png/],
    ['/icon-192.png', /image\/png/],
    ['/icon-512.png', /image\/png/],
  ]) {
    const res = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(res.status, 200, `${path} returned ${res.status}`);
    assert.match(res.headers.get('content-type') ?? '', type, `${path} is ${res.headers.get('content-type')}`);
  }
  const html = await text('/');
  assert.match(html, /<link rel="icon" href="\/favicon\.ico/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-icon\.png/);
});

test('the manifest is linked, parses, and every icon in it is served', async () => {
  assert.match(await text('/'), /<link rel="manifest" href="\/manifest\.webmanifest"/);
  const res = await fetch(BASE + '/manifest.webmanifest');
  assert.equal(res.status, 200);
  const manifest = await res.json();
  assert.equal(manifest.name, 'firstpass');
  assert.equal(manifest.start_url, '/');
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    const got = await fetch(BASE + icon.src);
    assert.equal(got.status, 200, `${icon.src} returned ${got.status}`);
    assert.equal(got.headers.get('content-type'), icon.type);
  }
});

// Where someone who finds a weakness is told to write (RFC 9116). Read off the
// built site: the address is the one a reader of the privacy policy is given,
// the file names itself on the sitemap's host, and its date has not passed.
test('security.txt is served, gives the address the privacy policy gives, and has not expired', async () => {
  const res = await fetch(BASE + '/.well-known/security.txt', { redirect: 'manual' });
  assert.equal(res.status, 200, `/.well-known/security.txt returned ${res.status}`);
  assert.match(res.headers.get('content-type') ?? '', /^text\/plain/);
  const body = await res.text();
  const field = (name) => (body.match(new RegExp(`^${name}: (.+)$`, 'm')) ?? [])[1];
  const contact = field('Contact') ?? '';
  assert.match(contact, /^mailto:[^@\s]+@[^@\s]+$/, 'security.txt gives no address to write to');
  assert.ok((await text('/privacy')).includes(`href="${contact}"`), 'security.txt and the privacy policy give different addresses');
  const left = new Date(field('Expires')) - Date.now();
  assert.ok(left > 0, 'security.txt has expired');
  assert.ok(left < 366 * 24 * 60 * 60 * 1000, 'security.txt expires more than a year from now');
  const canonical = new URL(field('Canonical'));
  assert.equal(canonical.origin, new URL((await sitemapUrls())[0]).origin, 'security.txt and the sitemap disagree about the host');
  assert.equal(canonical.pathname, '/.well-known/security.txt');
});

test('the landing page describes the site in structured data, and claims nothing it does not have', async () => {
  const html = await text('/');
  const block = (html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? [])[1];
  assert.ok(block, 'no structured data on the landing page');
  const data = JSON.parse(block);
  const origin = new URL((await sitemapUrls())[0]).origin;
  const byType = Object.fromEntries(data['@graph'].map((node) => [node['@type'], node]));
  assert.equal(byType.WebSite.name, 'firstpass');
  assert.equal(trimSlash(byType.WebSite.url), origin);
  assert.equal(trimSlash(byType.Organization.url), origin);
  const logo = await fetch(BASE + new URL(byType.Organization.logo).pathname);
  assert.equal(logo.status, 200, 'the logo named in the structured data is not served');
  // No rating or review exists, so none may be claimed.
  assert.doesNotMatch(block, /aggregateRating|ratingValue|"review"/);
  // What firstpass is: an application for the exam, on this host. This tier
  // runs with nothing on sale (test/web/server.mjs), so the one offer stated
  // is the free account, and no other price may appear.
  const app = byType.WebApplication;
  assert.equal(app.name, 'firstpass');
  assert.equal(app.applicationCategory, 'EducationalApplication');
  assert.equal(app.about.name, 'USMLE Step 1');
  assert.ok(app.disambiguatingDescription.includes(new URL(origin).host), 'the application does not say which host it is');
  // The data travels without a footer, so it carries the independence
  // sentence in full (docs/POSITIONING.md, "No affiliation").
  assert.match(app.disambiguatingDescription, /Not affiliated with, endorsed by, or produced by the FSMB or the NBME\.$/);
  assert.deepEqual(app.offers.map((offer) => [offer.name, offer.price, offer.priceCurrency]), [['Free', '0', 'USD']]);
  assert.equal(new URL(app.offers[0].url).origin, origin);
  assert.equal((block.match(/"price"/g) ?? []).length, 1, 'a price is stated beyond the free account');
});

// Each guide says the day its statements about the exam were last checked,
// in three places that have to agree: on the page, in the page's structured
// data, and as the page's last change in the sitemap.
for (const guide of Object.values(GUIDES)) {
  test(`${guide.path} is an article about the exam, dated the same day on the page, in its data and in the sitemap`, async () => {
    const origin = new URL((await sitemapUrls())[0]).origin;
    const html = await text(guide.path);
    const { Article, BreadcrumbList } = dataOf(html);
    assert.equal(Article.headline, guide.title);
    assert.equal(Article.mainEntityOfPage, origin + guide.path);
    assert.equal(Article.about.name, 'USMLE Step 1');
    assert.match(Article.dateModified, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(Article.dateModified, guide.checked);
    assert.deepEqual(BreadcrumbList.itemListElement.map((step) => step.item), [`${origin}/`, origin + guide.path]);
    const shown = (html.match(/Checked against what the USMLE publishes on <time dateTime="([^"]+)"/i) ?? [])[1];
    assert.equal(shown, guide.checked, 'the page does not show the day it was checked');
    assert.equal((html.match(/<meta property="article:modified_time" content="([^"]+)"/) ?? [])[1], guide.checked);

    const sitemap = await text('/sitemap.xml');
    const entry = (sitemap.match(new RegExp(`<url>\\s*<loc>${origin + guide.path}</loc>[\\s\\S]*?</url>`)) ?? [''])[0];
    assert.equal((entry.match(/<lastmod>([^<]+)<\/lastmod>/) ?? [])[1], guide.checked, 'the sitemap gives another day');
  });
}

test('only the guides have a date in the sitemap', async () => {
  const sitemap = await text('/sitemap.xml');
  assert.equal((sitemap.match(/<lastmod>/g) ?? []).length, GUIDE_PATHS.length);
});

// /about is the page that answers "what is firstpass". Its title carries the
// name once, its data says which application it is about, and in this tier,
// where nothing is on sale, it states no price and does not link to the plans.
test('/about says what firstpass is, names who runs it, and states no price while nothing is on sale', async () => {
  const origin = new URL((await sitemapUrls())[0]).origin;
  const html = await text('/about');
  const title = (html.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? '';
  assert.match(title, /^About firstpass \| .*USMLE Step 1/);
  assert.equal((title.match(/firstpass/g) ?? []).length, 1, `the title is "${title}"`);
  assert.ok(title.length <= 60, `the title is ${title.length} characters`);
  const description = (html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? '';
  assert.match(description, /USMLE Step 1/);
  assert.equal((html.match(/<meta property="og:description" content="([^"]*)"/) ?? [])[1], description);
  assert.ok((html.match(/<meta property="og:image" content="([^"]*)"/) ?? [])[1], '/about lost the social card');
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1);

  const { AboutPage, BreadcrumbList } = dataOf(html);
  assert.equal(AboutPage.url, `${origin}/about`);
  assert.equal(AboutPage.about['@id'], `${origin}/#application`);
  assert.deepEqual(BreadcrumbList.itemListElement.map((step) => step.item), [`${origin}/`, `${origin}/about`]);

  const main = (html.match(/<main[\s\S]*<\/main>/) ?? [''])[0];
  assert.match(main, /firstpass is a practice tool for medical students preparing for USMLE Step 1\./);
  assert.match(main, /firstpass is run by /);
  assert.match(main, /href="mailto:[^"@]+@[^"@]+"/);
  for (const path of GUIDE_PATHS) assert.ok(main.includes(`href="${path}"`), `/about does not link to ${path}`);
  assert.doesNotMatch(main, /US\$|\$\d|href="\/pricing"/);
  assert.match(main, /Everything on firstpass is free today\./);
});

// While nothing is on sale the plans page answers "not found". That answer
// must not carry a price in its tags either (app/pricing/page.tsx).
test('the plans page, while nothing is on sale, is not found and carries no price', async () => {
  const res = await fetch(BASE + '/pricing', { redirect: 'manual' });
  assert.equal(res.status, 404);
  const html = await res.text();
  assert.doesNotMatch(html, /US\$\d/);
  assert.equal(canonicalOf(html), null);
});

// A plain-text index of the site for assistants (lib/site/llms.ts). Every
// address in it is on the sitemap's host and leads to a page that is served.
test('/llms.txt is plain text, on the sitemap’s host, and every page it lists is served', async () => {
  const urls = await sitemapUrls();
  const origin = new URL(urls[0]).origin;
  const res = await fetch(BASE + '/llms.txt', { redirect: 'manual' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /^text\/plain/);
  assert.equal(res.headers.get('x-robots-tag'), null);
  const body = await res.text();
  assert.match(body, /^# firstpass\n/);
  assert.doesNotMatch(body, /US\$|\/pricing/);
  // No footer travels with this file, so it says the footer's sentence itself.
  assert.match(body, /\nfirstpass is an independent practice tool\. It is not affiliated with, endorsed by, or produced by the FSMB or the NBME\.\n/);
  const listed = [...body.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(listed.length >= GUIDE_PATHS.length + 2);
  for (const url of listed) {
    assert.equal(new URL(url).origin, origin, `${url} is not on the sitemap's host`);
    const page = await fetch(BASE + new URL(url).pathname);
    assert.equal(page.status, 200, `${url} returned ${page.status}`);
  }
  for (const path of [...GUIDE_PATHS, '/about']) assert.ok(listed.includes(origin + path), `${path} is not listed`);
});

// The key file a search engine reads to check that an IndexNow notice came
// from this site (lib/site/indexnow.ts). It has to be served as it is.
test('the IndexNow key file is served from the root and holds the key', async () => {
  const res = await fetch(`${BASE}/${INDEXNOW_KEY}.txt`, { redirect: 'manual' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /^text\/plain/);
  assert.equal((await res.text()).trim(), INDEXNOW_KEY);
});
