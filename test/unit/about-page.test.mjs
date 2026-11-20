// /about: the page a search engine or an assistant reads to answer "what is
// firstpass", "who is it for", "what does it cost" and "who runs it". It
// states facts under plain headings, and every fact has one home in the code:
// the price follows the billing switches, the day is the day the exam shell
// runs, the operator is the one the legal pages name. These tests hold the
// page to those homes. docs/POSITIONING.md, "Search", says why it exists.
//
// The plans page's own line in a search result is held here too: it is the
// other place a price reaches a results page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as signedInCopy from '../../lib/site/signed-in-copy.ts';
import { planStandIn, viewerStandIn } from './viewer-stand-in.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import { POSITIONING } from '../../lib/site/positioning.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as guides from '../../lib/site/guides.ts';
import * as structured from '../../lib/site/structured-data.ts';
import * as pageMetadataModule from '../../lib/site/page-metadata.ts';
import { ABOUT } from '../../lib/site/about.ts';
import { indexedPaths } from '../../lib/site/url.ts';
import { WEEKLY_QUESTION_LIMIT } from '../../lib/billing/terms.ts';

const require = createRequire(import.meta.url);
const { POLICY } = require('../../lib/exam/session-core.js');
const { SIZES } = require('../../js/launcher.js');
const SITE = 'https://firstpass.test';
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const empty = () => null;
const JsonLd = ({ data }) => jsx.jsx('script', {
  type: 'application/ld+json', dangerouslySetInnerHTML: { __html: structured.jsonLdText(data) },
});

// The real frame, operator and contact address, so the page is read as it is
// served. Only the footer and the wordmark are stood in for.
const legal = loadTypeScript(new URL('../../components/site/Legal.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link, '@/lib/site/legal': { LEGAL },
  './SiteChrome': { SiteFooter: empty, SignedInLinks: empty, buttonPrimary: '', buttonQuiet: '' },
  './Viewer': viewerStandIn(),
  './Wordmark': { Wordmark: empty },
});

function about({ live = true, offers = true, offer = 'one_payment' } = {}) {
  return loadTypeScript(new URL('../../app/about/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingLive: () => live, billingOffersLive: () => live && offers },
    '@/lib/billing/terms': { WEEKLY_QUESTION_LIMIT },
    '@/components/site/Legal': legal,
    '@/components/site/JsonLd': { JsonLd },
    '@/lib/site/about': { ABOUT },
    '@/lib/site/guides': guides,
    '@/lib/site/legal': { LEGAL },
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/lib/site/positioning': { POSITIONING },
    '@/lib/site/pricing-copy': { ...pricingCopy, shownOffer: () => offer },
    '@/lib/site/structured-data': structured,
    '@/lib/site/url': { SITE_URL: SITE },
  });
}
const html = (state) => renderToStaticMarkup(jsx.jsx(about(state).default, {}));
// What a reader sees, without the data block and the tags.
const words = (markup) => markup
  .replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const text = (state) => words(html(state));
// The page's own column, from its heading to its first section: the frame
// lists the sections beside it, and that list is not the opening.
const opening = (state) => {
  const page = html(state);
  const main = page.slice(page.indexOf('<main'));
  return words(main.slice(0, main.indexOf('<section')));
};

const STATES = {
  'one payment on sale': { live: true, offers: true, offer: 'one_payment' },
  'monthly on sale': { live: true, offers: true, offer: 'capped' },
  'purchases paused': { live: true, offers: false },
  'billing off': { live: false },
};

test('the page opens by saying what firstpass is, which exam it is for and where it lives', () => {
  for (const [name, state] of Object.entries(STATES)) {
    assert.match(html(state), /<h1[^>]*>About firstpass<\/h1>/, name);
    const first = opening(state);
    assert.match(first, /firstpass is a practice tool for medical students preparing for USMLE Step 1\./, name);
    assert.ok(first.includes('firstpass.test'), `${name}: the opening does not give the address`);
    assert.ok(first.includes(POSITIONING.promise), `${name}: the opening does not carry the promise`);
  }
  // The promise is read, never typed (test/unit/positioning.test.mjs).
  assert.match(read('app/about/page.tsx'), /\{POSITIONING\.promise\}/);
});

test('with an offer on sale, the page states that offer’s price and its refund, and links to the plans', () => {
  const once = text(STATES['one payment on sale']);
  assert.ok(once.includes(pricingCopy.onePaymentPriceSentence()));
  assert.ok(once.includes(pricingCopy.onePaymentRefundLine()));
  assert.ok(!once.includes(pricingCopy.priceSentence()));
  const monthly = text(STATES['monthly on sale']);
  assert.ok(monthly.includes(pricingCopy.priceSentence()));
  assert.ok(monthly.includes(`Any payment is refunded in full if you ask within ${LEGAL.payments.refundDays} days of it.`));
  assert.ok(!monthly.includes(pricingCopy.onePaymentPriceSentence()));
  for (const name of ['one payment on sale', 'monthly on sale']) {
    const page = text(STATES[name]);
    assert.match(html(STATES[name]), /<a href="\/pricing">/, name);
    assert.ok(page.includes(pricingCopy.signupLead(true)), name);
    assert.ok(page.includes(`A free account has ${WEEKLY_QUESTION_LIMIT} study questions a week.`), name);
    assert.doesNotMatch(page, /paused/, name);
  }
});

// docs/superpowers/plans/2026-11-16-findability.md, "Review Focus": a page
// rendered while new purchases are paused states no price and does not send
// the reader to a page that answers "not found".
test('with purchases paused, the page states no price and does not link to the plans', () => {
  const state = STATES['purchases paused'];
  const page = text(state);
  assert.doesNotMatch(html(state), /US\$|href="\/pricing"/);
  assert.match(page, /New purchases of full access are paused\./);
  assert.ok(page.includes(`A free account has ${WEEKLY_QUESTION_LIMIT} study questions a week.`));
});

test('with billing off, the page says firstpass is free and says nothing of plans', () => {
  const state = STATES['billing off'];
  const page = text(state);
  assert.doesNotMatch(html(state), /US\$|href="\/pricing"/);
  assert.doesNotMatch(page, /paused|questions a week|[Ff]ull access/);
  assert.match(page, /Everything on firstpass is free today\./);
});

test('the page names who runs firstpass, where to write, and that it is independent', () => {
  for (const [name, state] of Object.entries(STATES)) {
    const page = text(state);
    assert.ok(page.includes(`firstpass is run by ${LEGAL.operator}, ${LEGAL.operatorIs} in ${LEGAL.operatorLocation}.`), name);
    assert.ok(html(state).includes(`<a href="mailto:${LEGAL.contactEmail}">${LEGAL.contactEmail}</a>`), name);
    assert.match(page, /firstpass is independent\. USMLE is a joint program of the FSMB and the NBME, and firstpass is not affiliated with either\./, name);
    for (const href of ['/privacy', '/terms', '/credits']) assert.ok(html(state).includes(`href="${href}"`), `${name}: no link to ${href}`);
  }
  const source = read('app/about/page.tsx');
  assert.match(source, /<Operator \/>/);
  assert.match(source, /<ContactEmail \/>/);
});

// What Logan is, beyond the operator the legal pages name, is his to say.
// Nothing here may say it for him, and nothing may size the bank.
test('the page says nothing about the operator’s profession, and gives no size for the bank', () => {
  for (const [name, state] of Object.entries(STATES)) {
    assert.doesNotMatch(text(state), /physician|\bdoctors?\b|board[- ]certified|\bM\.D\.|\bclinician/i, name);
    assert.doesNotMatch(text(state).replace(`${WEEKLY_QUESTION_LIMIT} study questions a week`, ''), /\b\d{3,}\s+(\w+\s+)?(questions|items|images)\b/i, name);
  }
});

// The questions are firstpass's own, and the exam's outline is the USMLE's.
// A review found the page said "It shows Step 1 questions", which reads as the
// exam's, and "that Step 1 publishes", which names the wrong publisher.
test('the page says whose questions these are, and who publishes the exam’s outline', () => {
  for (const [name, state] of Object.entries(STATES)) {
    const page = text(state);
    assert.match(page, /It shows practice questions for Step 1 on a screen laid out like the one at the test center/, name);
    assert.doesNotMatch(page, /shows Step 1 questions/, name);
    assert.match(page, /the bank is built to the share of the exam that the USMLE publishes for each organ system/, name);
    assert.doesNotMatch(page, /Step 1 publishes/, name);
  }
});

test('the day the page describes is the day the exam shell runs', () => {
  const minutes = (ms) => ms / 60000;
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
  const day =
    `${words[POLICY.blockCount]} ${minutes(POLICY.blockDurationMs)}-minute blocks of ${POLICY.blockSize} questions, ` +
    `${minutes(POLICY.baseBreakDurationMs)} minutes of break time to spend between blocks, ` +
    `and ${words[minutes(POLICY.dayDurationMs) / 60]} hours on one clock`;
  for (const [name, state] of Object.entries(STATES)) assert.ok(text(state).includes(day), `${name}: expected "${day}"`);
  // Customize block opens the launcher, which owns the available study sizes.
  const sizes = `${SIZES.slice(0, -1).join(', ')} or ${SIZES.at(-1)} questions`;
  assert.ok(text(STATES['billing off']).includes(sizes));
});

test('the page links to each guide by the guide’s own words, to the exam’s materials, and plainly to the sample block', () => {
  const page = html(STATES['billing off']);
  for (const guide of Object.values(guides.GUIDES)) {
    assert.ok(page.includes(`<a href="${guide.path}">${guide.link}</a>`), `no link to ${guide.path}`);
  }
  assert.ok(page.includes(`href="${guides.USMLE_STEP1_MATERIALS}"`));
  // /sample is served by a route handler: a router link to it never finishes.
  const source = read('app/about/page.tsx');
  assert.match(source, /<a href="\/sample">/);
  assert.doesNotMatch(source, /<Link[^>]*href=["'{`]+\/(sample|exam)\b/);
});

test('the name is given as it is written, with the spellings other people use', () => {
  const page = text(STATES['billing off']);
  assert.match(page, /The name is written firstpass: one word, in lower case\./);
  assert.ok(page.includes(structured.ALTERNATE_NAMES.join(' or ')));
});

test('a search result for the page fits, names the exam, and the page is canonical and in the sitemap', async () => {
  assert.equal(ABOUT.path, '/about');
  assert.ok(ABOUT.title.length <= 60, `the title is ${ABOUT.title.length} characters`);
  assert.match(ABOUT.title, /^About firstpass \| /);
  assert.match(ABOUT.title, /USMLE Step 1/);
  assert.ok(ABOUT.description.length >= 110 && ABOUT.description.length <= 160, `the description is ${ABOUT.description.length} characters`);
  assert.match(ABOUT.description, /USMLE Step 1/);
  for (const live of [true, false]) assert.ok(indexedPaths(live).includes('/about'), 'not in the sitemap');

  const card = { url: new URL(`${SITE}/opengraph-image.png`), width: 1200, height: 630, alt: 'the card' };
  const small = { url: new URL(`${SITE}/twitter-image.png`), width: 1200, height: 630, alt: 'the card' };
  const layout = Promise.resolve({ openGraph: { images: [card] }, twitter: { images: [small] } });
  const meta = await about().generateMetadata({}, layout);
  // Shown whole: the layout's " | firstpass" would say the name twice.
  assert.deepEqual(meta.title, { absolute: ABOUT.title });
  assert.equal(meta.description, ABOUT.description);
  assert.deepEqual(meta.alternates, { canonical: '/about' });
  assert.deepEqual(meta.openGraph, {
    title: ABOUT.title, description: ABOUT.description, url: '/about', siteName: 'firstpass', type: 'website', images: [card],
  });
  assert.deepEqual(meta.twitter, {
    card: 'summary_large_image', title: ABOUT.title, description: ABOUT.description, images: [small],
  });
});

test('the page’s data says it is the page about this firstpass, one step below the site', () => {
  const block = html().match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(block), structured.aboutGraph(SITE));
});

test('the footer links to the page', () => {
  assert.match(read('components/site/SiteChrome.tsx'), /<Link href="\/about"[^>]*>About<\/Link>/);
});

// The plans page used to show the landing page's description in a search
// result. Its own names the exam and carries the price of what is on sale.
test('the plans page’s line in a search result names the exam and carries the price of the offer shown', () => {
  for (const [offer, price] of [['one_payment', pricingCopy.onePaymentPriceSentence()], ['capped', pricingCopy.priceSentence()]]) {
    const line = pricingCopy.plansDescription(offer);
    assert.ok(line.length >= 110 && line.length <= 160, `${offer}: ${line.length} characters`);
    assert.match(line, /USMLE Step 1/, offer);
    assert.ok(line.endsWith(price), `${offer}: "${line}"`);
  }
});

test('the plans page gives a search result its own line only while something is on sale', async () => {
  const layout = Promise.resolve({ openGraph: { images: ['card'] }, twitter: { images: ['small'] } });
  const pricing = (offersLive, offer) => loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('not found'); } },
    '@/lib/billing/runtime': { billingOffersLive: () => offersLive }, '@/lib/site/legal': { LEGAL },
    '@/lib/site/pricing-copy': { ...pricingCopy, shownOffer: () => offer },
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: '', buttonQuiet: '' },
    '@/components/site/Wordmark': { Mark: () => null }, '@/lib/site/signed-in-copy': signedInCopy, './PlanHeld': planStandIn(),
  });
  for (const offer of ['one_payment', 'capped']) {
    const meta = await pricing(true, offer).generateMetadata({}, layout);
    assert.equal(meta.title, 'Plans');
    assert.deepEqual(meta.alternates, { canonical: '/pricing' });
    for (const description of [meta.description, meta.openGraph.description, meta.twitter.description]) {
      assert.equal(description, pricingCopy.plansDescription(offer), offer);
    }
    assert.deepEqual(meta.openGraph.images, ['card']);
    // The page answers "not found" while nothing is on sale, and a price
    // must not ride along in that answer's tags.
    const off = await pricing(false, offer).generateMetadata({}, layout);
    assert.doesNotMatch(JSON.stringify(off), /US\$|\$\d/, offer);
    assert.equal(off.description, undefined);
  }
});
