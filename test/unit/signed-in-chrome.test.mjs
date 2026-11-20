// The parts every public page shares, drawn for a visitor and for a reader
// who is signed in: the header, the footer, the guides' frame with its closing
// band, the frame of the long-form pages, and the "not found" page.
//
// The rule (docs/superpowers/specs/2026-11-16-signed-in-everywhere-design.md):
// a signed-in reader is shown that they are signed in and is never invited to
// sign in or to create an account; a visitor is shown what they were shown
// before. The real components are rendered. Only who is reading is stood in
// for, with a ForViewer that picks its branch from `reader` below.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as guides from '../../lib/site/guides.ts';
import * as structured from '../../lib/site/structured-data.ts';
import * as copy from '../../lib/site/signed-in-copy.ts';
import * as buttons from '../../components/site/buttons.ts';
import { LEGAL } from '../../lib/site/legal.ts';
import { viewerStandIn } from './viewer-stand-in.mjs';

const { SIGNED_IN } = copy;
const EMAIL = 'reader@example.test';
let reader = null;
beforeEach(() => { reader = null; });

const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const viewer = viewerStandIn(() => reader);
const wordmark = { Wordmark: ({ href = '/' }) => jsx.jsx('a', { href, children: 'firstpass' }) };

const chrome = loadTypeScript(new URL('../../components/site/SiteChrome.tsx', import.meta.url), {
    '@/components/site/DashboardLink': { DashboardLink: ({ children, className }) => jsx.jsx('a', { href: '/dashboard', className, children }) },
  'react/jsx-runtime': jsx, 'next/link': Link,
  '@/lib/billing/runtime': { billingOffersLive: () => true },
  '@/lib/site/guides': guides,
  '@/lib/site/signed-in-copy': copy,
  './buttons': buttons,
  './Viewer': viewer,
  './Wordmark': wordmark,
});
const { GuidePage } = loadTypeScript(new URL('../../components/site/Guide.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link,
  './SiteChrome': chrome, './Viewer': viewer, './Wordmark': wordmark,
  './JsonLd': { JsonLd: () => null },
  '@/lib/site/guides': guides,
  '@/lib/site/signed-in-copy': copy,
  '@/lib/site/structured-data': structured,
  '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
});
const { LegalPage } = loadTypeScript(new URL('../../components/site/Legal.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link, '@/lib/site/legal': { LEGAL },
  './SiteChrome': chrome, './Viewer': viewer, './Wordmark': wordmark,
});
const { default: NotFound } = loadTypeScript(new URL('../../app/not-found.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link,
  '@/components/site/SiteChrome': chrome,
  '@/components/site/Viewer': viewer,
  '@/components/site/Wordmark': wordmark,
  '@/lib/site/signed-in-copy': copy,
});

const render = (Component, props = {}) => renderToStaticMarkup(jsx.jsx(Component, props));
const guide = () => render(GuidePage, {
  guide: guides.GUIDES.testDay, title: 'A title', lede: 'A lede.',
  sections: [{ id: 'one', title: 'One', body: 'Body.' }],
  close: { title: 'Close', text: 'The closing words for a visitor.' },
});
const legal = () => render(LegalPage, { title: 'A title', intro: 'An intro.', sections: [{ id: 'one', title: 'One', body: 'Body.' }] });

const text = (markup) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const links = (markup) => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], text(m[2])]);
const part = (markup, tag) => markup.match(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`))?.[0] ?? '';
const band = (markup) => markup.match(/<section class="on-chrome[\s\S]*?<\/section>/)?.[0] ?? '';
const signOutForms = (markup) => [...markup.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map((m) => m[0])
  .filter((form) => /action="\/auth\/signout"/.test(form) && /method="post"/.test(form));
const invites = /href="\/(login|signup)"/;

const HEADERS = {
  'the landing page and the plans page': () => part(render(chrome.SiteHeader), 'header'),
  'a guide': () => part(guide(), 'header'),
  'a long-form page': () => part(legal(), 'header'),
};

test('a visitor is shown the headers as they were', () => {
  assert.deepEqual(links(HEADERS['the landing page and the plans page']()), [['/', 'firstpass'], ['/login', 'Sign in']]);
  for (const name of ['a guide', 'a long-form page']) {
    assert.deepEqual(links(HEADERS[name]()), [['/', 'firstpass'], ['/login', 'Sign in'], ['/signup', 'Create account']], name);
    assert.doesNotMatch(HEADERS[name](), new RegExp(EMAIL), name);
  }
});

test('a signed-in reader is shown their email and the way to the dashboard in every header, and no invitation', () => {
  reader = { id: 'u1', email: EMAIL };
  for (const [name, header] of Object.entries(HEADERS)) {
    const html = header();
    assert.deepEqual(links(html), [['/', 'firstpass'], ['/dashboard', SIGNED_IN.nav]], name);
    assert.doesNotMatch(html, invites, name);
    // The email gives way first: it is left out on a phone, and a long one is
    // cut, so the button never leaves the row.
    const email = html.match(new RegExp(`<span class="([^"]*)">${EMAIL}</span>`));
    assert.ok(email, `${name}: no email`);
    assert.match(email[1], /\bhidden\b/, name);
    assert.match(email[1], /\bsm:inline-block\b|\bsm:block\b|\bsm:inline\b/, name);
    assert.match(email[1], /\btruncate\b/, name);
    assert.match(email[1], /\bmax-w-/, name);
  }
});

test('a reader whose session has no email still gets the way to the dashboard', () => {
  reader = { id: 'u1', email: null };
  for (const [name, header] of Object.entries(HEADERS)) {
    assert.deepEqual(links(header()), [['/', 'firstpass'], ['/dashboard', SIGNED_IN.nav]], name);
  }
});

test('the footer: Sign in and Create account for a visitor; Dashboard and Sign out for a reader', () => {
  const out = render(chrome.SiteFooter);
  assert.deepEqual(links(out).slice(-5), [
    ['/login', 'Sign in'], ['/signup', 'Create account'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/credits', 'Image credits'],
  ]);
  assert.equal(signOutForms(out).length, 0);
  assert.doesNotMatch(out, /href="\/dashboard"/);

  reader = { id: 'u1', email: EMAIL };
  const signedIn = render(chrome.SiteFooter);
  assert.doesNotMatch(signedIn, invites);
  assert.deepEqual(links(signedIn).slice(-4), [
    ['/dashboard', SIGNED_IN.nav], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/credits', 'Image credits'],
  ]);
  const forms = signOutForms(signedIn);
  assert.equal(forms.length, 1);
  assert.match(forms[0], new RegExp(`<button type="submit"[^>]*>${SIGNED_IN.signOut}</button>`));
  // The pages written to be read are listed for everyone.
  for (const g of Object.values(guides.GUIDES)) assert.match(signedIn, new RegExp(`href="${g.path}"`));
  assert.match(signedIn, /href="\/pricing"/);
  assert.match(signedIn, /href="\/about"/);
});

test('SignOut is the form the dashboard uses: a POST to /auth/signout with one button', () => {
  const html = render(chrome.SignOut, { className: 'k' });
  assert.equal(signOutForms(html).length, 1);
  assert.match(html, new RegExp(`<button type="submit" class="k">${SIGNED_IN.signOut}</button>`));
});

test('a guide ends at the sample block and account creation for a visitor', () => {
  const closing = band(guide());
  assert.deepEqual(links(closing), [['/sample', 'Try a sample block'], ['/signup', 'Create account']]);
  assert.match(closing, /The closing words for a visitor\./);
  assert.doesNotMatch(closing, new RegExp(SIGNED_IN.nextBlock));
});

test('a guide ends at the dashboard for a signed-in reader', () => {
  reader = { id: 'u1', email: EMAIL };
  const html = guide();
  const closing = band(html);
  assert.deepEqual(links(closing), [['/dashboard', SIGNED_IN.go]]);
  assert.match(closing, />Close</, 'the band keeps the guide’s own heading');
  assert.match(closing, new RegExp(SIGNED_IN.nextBlock));
  assert.doesNotMatch(closing, /The closing words for a visitor\./);
  assert.doesNotMatch(html, invites, 'nowhere in the frame');
  // The guide itself is the same page: its sections and the other guides.
  assert.match(html, /<h2 id="one-title">One<\/h2>/);
  assert.equal((html.match(/<nav aria-label="More guides"/g) ?? []).length, 1);
});

test('a long-form page invites nobody who is signed in', () => {
  assert.match(legal(), invites);
  reader = { id: 'u1', email: EMAIL };
  assert.doesNotMatch(legal(), invites);
});

test('the "not found" page offers the way home, and then Sign in or the dashboard', () => {
  const main = (markup) => part(markup, 'main');
  assert.deepEqual(links(main(render(NotFound))), [['/', 'Go to the home page'], ['/login', 'Sign in']]);
  reader = { id: 'u1', email: EMAIL };
  const html = render(NotFound);
  assert.deepEqual(links(main(html)), [['/', 'Go to the home page'], ['/dashboard', SIGNED_IN.go]]);
  assert.doesNotMatch(html, invites);
});
