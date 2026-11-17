// What a search engine and an assistant are told firstpass is, in the
// vocabulary they read (schema.org): lib/site/structured-data.ts. The name is
// shared with other products, so the data has to say which firstpass this is,
// who it is for and what it costs, and may claim nothing that is not true:
// no rating, no review, no count, and no price while nothing is on sale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGAL } from '../../lib/site/legal.ts';
import { POSITIONING } from '../../lib/site/positioning.ts';
import { onePaymentPriceSentence, priceSentence } from '../../lib/site/pricing-copy.ts';
import { GUIDES } from '../../lib/site/guides.ts';
import { ABOUT } from '../../lib/site/about.ts';
import { NOT_AFFILIATED } from '../../lib/site/independence.ts';
import { ALTERNATE_NAMES, aboutGraph, graphIds, guideGraph, jsonLdText, siteGraph } from '../../lib/site/structured-data.ts';

const SITE = 'https://firstpass.test';
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const nodes = (graph) => Object.fromEntries(graph['@graph'].map((node) => [node['@type'], node]));

test('the site is described as a site, its publisher and an application, under one name', () => {
  const graph = siteGraph(SITE, 'none');
  assert.equal(graph['@context'], 'https://schema.org');
  assert.deepEqual(graph['@graph'].map((node) => node['@type']), ['WebSite', 'Organization', 'WebApplication']);
  const { WebSite, Organization, WebApplication } = nodes(graph);
  assert.deepEqual(ALTERNATE_NAMES, ['FirstPass', 'FirstPass MD']);
  for (const node of [WebSite, Organization, WebApplication]) {
    assert.equal(node.name, 'firstpass');
    assert.deepEqual(node.alternateName, ['FirstPass', 'FirstPass MD']);
    assert.ok(node['@id'].startsWith(`${SITE}/#`), node['@id']);
    assert.equal(node.url, `${SITE}/`);
  }
  assert.equal(new Set([WebSite, Organization, WebApplication].map((n) => n['@id'])).size, 3);
  assert.equal(WebSite.description, POSITIONING.tagline);
  assert.deepEqual(WebSite.publisher, { '@id': Organization['@id'] });
  assert.equal(Organization.logo, `${SITE}/icon-512.png`);
  assert.equal(Organization.email, LEGAL.contactEmail);
  assert.deepEqual(WebApplication.publisher, { '@id': Organization['@id'] });
});

test('the application says which firstpass this is, what it is for and who it is for', () => {
  const app = nodes(siteGraph(SITE, 'none')).WebApplication;
  assert.equal(app.applicationCategory, 'EducationalApplication');
  assert.equal(app.operatingSystem, 'Any');
  assert.equal(app.description, POSITIONING.promise);
  assert.deepEqual(app.about, { '@type': 'Thing', name: 'USMLE Step 1', sameAs: 'https://www.usmle.org/step-exams/step-1' });
  assert.deepEqual(app.audience, {
    '@type': 'EducationalAudience', educationalRole: 'student',
    audienceType: 'Medical students preparing for USMLE Step 1',
  });
  // The one line that separates it from the other products with the name.
  assert.equal(app.disambiguatingDescription,
    'An independent practice tool for USMLE Step 1, at firstpass.test. ' +
    'Not affiliated with, endorsed by, or produced by the FSMB or the NBME.');
});

test('a price is stated only for what is on sale', () => {
  const offersOf = (offer) => nodes(siteGraph(SITE, offer)).WebApplication.offers;
  const free = { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', url: `${SITE}/signup` };
  assert.deepEqual(offersOf('none'), [free]);
  assert.deepEqual(offersOf('one_payment'), [free, {
    '@type': 'Offer', name: 'Full access', price: String(LEGAL.payments.onePaymentUsd), priceCurrency: 'USD',
    description: onePaymentPriceSentence(), url: `${SITE}/pricing`,
  }]);
  // The monthly plan is several payments, so it is stated as a price for each
  // month and the number of months it is billed (schema.org,
  // UnitPriceSpecification: billingDuration, with the unit in unitCode; read
  // 2026-11-16). A bare price of one payment would read as the whole cost.
  const monthly = offersOf('capped')[1];
  assert.deepEqual(offersOf('capped'), [free, {
    '@type': 'Offer', name: 'Full access',
    priceSpecification: {
      '@type': 'UnitPriceSpecification', price: String(LEGAL.payments.priceUsd), priceCurrency: 'USD',
      unitCode: 'MON', billingDuration: LEGAL.payments.paymentsToCap,
    },
    description: priceSentence(), url: `${SITE}/pricing`,
  }]);
  assert.ok(!('price' in monthly), 'the monthly plan states one payment as its price');
  assert.ok(LEGAL.payments.paymentsToCap > 1);
  assert.doesNotMatch(JSON.stringify(siteGraph(SITE, 'none')), /pricing|US\$/);
});

test('nothing is claimed that firstpass does not have', () => {
  for (const offer of ['none', 'capped', 'one_payment']) {
    const text = JSON.stringify(siteGraph(SITE, offer));
    assert.doesNotMatch(text, /aggregateRating|ratingValue|"review"|reviewCount|userInteractionCount|award/i, offer);
    // The independence sentence is the one place "endorsed" belongs.
    const said = NOT_AFFILIATED[0].toUpperCase() + NOT_AFFILIATED.slice(1);
    assert.ok(text.includes(said), offer);
    assert.doesNotMatch(text.replace(said, ' '), /official|endorsed|\bbest\b|\bleading\b/i, offer);
  }
});

test('a value cannot close the tag the data is printed in', () => {
  const text = jsonLdText({ a: '</script><script>alert(1)</script>', b: ['<'] });
  assert.ok(!text.includes('<'), text);
  assert.deepEqual(JSON.parse(text), { a: '</script><script>alert(1)</script>', b: ['<'] });
});

test('the landing page prints what the builder returns and types none of it', () => {
  const page = read('app/page.tsx');
  assert.match(page, /<JsonLd data=\{siteGraph\(SITE_URL, billingOffersLive\(\) \? shownOffer\(\) : 'none'\)\} \/>/);
  assert.doesNotMatch(page, /'@type'|application\/ld\+json|dangerouslySetInnerHTML/);
  assert.match(read('components/site/JsonLd.tsx'), /jsonLdText\(data\)/);
});

test('a guide is an article about the exam, dated the day it was checked, one step below the site', () => {
  const guide = { ...GUIDES.testDay, checked: '2026-05-04' };
  const url = `${SITE}${guide.path}`;
  assert.deepEqual(guideGraph(guide, SITE), {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', '@id': `${url}#article`, headline: guide.title, description: guide.description,
        url, mainEntityOfPage: url, inLanguage: 'en', dateModified: '2026-05-04',
        about: { '@type': 'Thing', name: 'USMLE Step 1', sameAs: 'https://www.usmle.org/step-exams/step-1' },
        author: { '@id': `${SITE}/#organization` }, publisher: { '@id': `${SITE}/#organization` },
        isPartOf: { '@id': `${SITE}/#website` },
      },
      { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'firstpass', alternateName: ['FirstPass', 'FirstPass MD'], url: `${SITE}/` },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'firstpass', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: guide.short, item: url },
        ],
      },
    ],
  });
});

// /about is where "what is firstpass" is answered in sentences. Its data says
// that this is that page, and which application and publisher it is about.
// The application itself is described once, on the landing page.
test('the About page is marked as the page about this application, one step below the site', () => {
  const graph = aboutGraph(SITE);
  assert.equal(graph['@context'], 'https://schema.org');
  assert.deepEqual(graph['@graph'].map((node) => node['@type']), ['AboutPage', 'Organization', 'BreadcrumbList']);
  const { AboutPage, Organization, BreadcrumbList } = nodes(graph);
  const ids = graphIds(SITE);
  assert.deepEqual(AboutPage, {
    '@type': 'AboutPage',
    '@id': `${SITE}/about#page`,
    url: `${SITE}/about`,
    name: ABOUT.heading,
    description: ABOUT.description,
    inLanguage: 'en',
    about: { '@id': ids.application },
    publisher: { '@id': ids.organization },
    isPartOf: { '@id': ids.website },
  });
  assert.equal(Organization['@id'], ids.organization);
  assert.equal(Organization.name, 'firstpass');
  assert.deepEqual(Organization.alternateName, ['FirstPass', 'FirstPass MD']);
  assert.deepEqual(BreadcrumbList.itemListElement, [
    { '@type': 'ListItem', position: 1, name: 'firstpass', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: 'About', item: `${SITE}/about` },
  ]);
  assert.doesNotMatch(JSON.stringify(graph), /aggregateRating|ratingValue|"review"|"price"/);
});
