// The landing page and the guides' own sentences, drawn for a visitor and for
// a reader who is signed in. test/unit/signed-in-chrome.test.mjs holds the
// header, the footer and the frames; this file holds what the pages
// themselves say.
//
// The landing page's first screen is where an account is made. A reader who
// has one is shown a card of the same shape that says so and leads to the
// dashboard, and is never shown the form.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as guides from '../../lib/site/guides.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as structured from '../../lib/site/structured-data.ts';
import * as dayPlan from '../../lib/site/day-plan.ts';
import * as copy from '../../lib/site/signed-in-copy.ts';
import { POSITIONING } from '../../lib/site/positioning.ts';
import { viewerStandIn } from './viewer-stand-in.mjs';

const { SIGNED_IN } = copy;
const EMAIL = 'reader@example.test';
let reader = null;
beforeEach(() => { reader = null; });

const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const empty = () => null;
const viewer = viewerStandIn(() => reader);
// The real SignOut is held by signed-in-chrome.test.mjs; here it only has to
// be recognisable.
const chrome = {
  SiteHeader: empty, SiteFooter: empty, buttonPrimary: 'primary', buttonQuiet: 'quiet',
  SignOut: () => jsx.jsx('form', { action: '/auth/signout', method: 'post', children: SIGNED_IN.signOut }),
};

const { default: Home } = loadTypeScript(new URL('../../app/page.tsx', import.meta.url), {
    '@/components/site/DashboardLink': { DashboardLink: ({ children, className }) => jsx.jsx('a', { href: '/dashboard', className, children }) },
  'react/jsx-runtime': jsx, 'next/link': Link,
  '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => true },
  '@/lib/site/pricing-copy': pricingCopy,
  '@/components/site/ExamPreview': { ExamPreview: empty },
  '@/components/site/JsonLd': { JsonLd: empty },
  '@/components/site/Charts': { BlueprintChart: empty, DayRuler: empty },
  '@/components/site/SiteChrome': chrome,
  '@/components/site/Viewer': viewer,
  '@/lib/site/guides': guides,
  '@/lib/site/positioning': { POSITIONING },
  '@/lib/site/signed-in-copy': copy,
  '@/lib/site/structured-data': structured,
  '@/lib/site/url': { SITE_URL: 'https://firstpass.test' },
  './signup/SignupForm': { SignupForm: () => jsx.jsx('form', { 'data-signup': '', children: 'the sign-up form' }) },
});
const home = () => renderToStaticMarkup(jsx.jsx(Home, {}));

const text = (markup) => markup.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&rsquo;/g, '’').replace(/\s+/g, ' ').replace(/ ([.,:?])/g, '$1').trim();
const links = (markup) => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], text(m[2])]);
const card = (markup) => markup.match(/<div id="create-account"[\s\S]*?(?=<\/div><\/div><div class="mt-14)/)?.[0] ?? '';
const band = (markup) => [...markup.matchAll(/<section class="on-chrome[\s\S]*?<\/section>/g)].at(-1)?.[0] ?? '';
const invites = /href="\/(login|signup)"/;

test('a visitor is shown the sign-up form and the way to sign in, as before', () => {
  const html = home();
  const first = card(html);
  assert.match(first, /<h2[^>]*>Create your account<\/h2>/);
  assert.match(first, /data-signup/);
  assert.deepEqual(links(first), [['/login', 'Sign in']]);
  assert.match(text(first), /Already have an account\? Sign in$/);
  assert.doesNotMatch(html, new RegExp(SIGNED_IN.welcome));
  assert.doesNotMatch(html, /href="\/dashboard"/);
  const closing = band(html);
  assert.match(closing, /Create an account and take your first block today\./);
  assert.deepEqual(links(closing), [['/signup', 'Create account'], ['/sample', 'Try a sample block']]);
});

test('a signed-in reader is shown a card that says so and leads to the dashboard, and no form', () => {
  reader = { id: 'u1', email: EMAIL };
  const html = home();
  const first = card(html);
  assert.ok(first, 'the card keeps its place on the page');
  assert.match(first, new RegExp(`<h2[^>]*>${SIGNED_IN.welcome}</h2>`));
  assert.match(first, new RegExp(`<p[^>]*>You are signed in as ${EMAIL}\\.</p>`));
  assert.deepEqual(links(first), [['/dashboard', SIGNED_IN.go]]);
  assert.match(first, /class="[^"]*\bprimary\b[^"]*\bw-full\b/, 'the one action is a full-width filled button');
  // Under the card, where a visitor is asked "Already have an account?".
  assert.match(text(first), new RegExp(`${SIGNED_IN.notYou.replace('?', '\\?')} ${SIGNED_IN.signOut}$`));
  assert.equal((first.match(/<form action="\/auth\/signout" method="post">/g) ?? []).length, 1);
  assert.doesNotMatch(first, /<p[^>]*>[^<]*<form/, 'a form may not sit inside a paragraph');
  assert.doesNotMatch(html, /Create your account|data-signup|Already have an account/);
  assert.doesNotMatch(html, invites);
});

test('a session with no email still reads as a sentence', () => {
  reader = { id: 'u1', email: null };
  assert.match(card(home()), /<p[^>]*>You are signed in\.<\/p>/);
});

test('the page still says what firstpass is to a reader who is signed in', () => {
  reader = { id: 'u1', email: EMAIL };
  const html = home();
  assert.ok(html.includes(POSITIONING.headline.replace(/'/g, '&#x27;')) || text(html).includes(POSITIONING.headline));
  for (const g of Object.values(guides.GUIDES)) assert.match(html, new RegExp(`href="${g.path}"`), g.path);
});

test('the landing page ends at the dashboard for a signed-in reader', () => {
  reader = { id: 'u1', email: EMAIL };
  const closing = band(home());
  assert.match(closing, /Walk in having done this before\./);
  assert.match(closing, new RegExp(SIGNED_IN.nextBlock));
  assert.doesNotMatch(closing, /Create an account/);
  assert.deepEqual(links(closing), [['/dashboard', SIGNED_IN.go]]);
});

// The two guides that tell a visitor "An account is free." A reader who has
// one is not told so; the sentence about full access, which is true for
// them too, still follows while a plan is on sale.
const frame = {
  GuidePage: ({ sections }) => jsx.jsx('main', { children: sections.map((s) => jsx.jsx('section', { children: s.body }, s.id)) }),
  guideRow: '', guideTable: '', guideTd: '', guideTh: '',
};
function guide(path, offers) {
  const { default: Page } = loadTypeScript(new URL(`../../app${path}/page.tsx`, import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => offers },
    '@/components/site/Guide': frame,
    '@/components/site/ExamPreview': { ExamPreview: empty },
    '@/components/site/Charts': { DayRuler: empty },
    '@/components/site/Viewer': viewer,
    '@/lib/site/day-plan': dayPlan,
    '@/lib/site/guides': guides,
    '@/lib/site/pricing-copy': pricingCopy,
  });
  return renderToStaticMarkup(jsx.jsx(Page, {}));
}
const FREE = [guides.GUIDES.examScreen.path, guides.GUIDES.testDay.path];

test('a guide tells a visitor an account is free, and does not tell a reader who has one', () => {
  for (const path of FREE) {
    for (const offers of [true, false]) {
      const out = guide(path, offers);
      assert.match(out, /\. <a href="\/signup">An account is free<\/a>\./, `${path}, a visitor`);
      assert.equal(/\. Full exam days require <a href="\/pricing">full access<\/a>\./.test(out), offers, `${path}, a visitor, offers ${offers}`);

      reader = { id: 'u1', email: EMAIL };
      const signedIn = guide(path, offers);
      reader = null;
      assert.doesNotMatch(signedIn, /An account is free/, `${path}, signed in`);
      assert.doesNotMatch(signedIn, invites, `${path}, signed in`);
      assert.equal(/[a-z]\. Full exam days require <a href="\/pricing">full access<\/a>\./.test(signedIn), offers, `${path}, signed in, offers ${offers}`);
      // Nothing else on the page depends on who is reading.
      assert.equal(text(signedIn), text(out).replace(/ An account is free\./g, ''), path);
    }
  }
});

test('the other two guides say the same to everyone', () => {
  for (const path of [guides.GUIDES.changes2026.path, guides.GUIDES.fullRehearsal.path]) {
    const out = guide(path, true);
    reader = { id: 'u1', email: EMAIL };
    assert.equal(guide(path, true), out, path);
    reader = null;
  }
});
