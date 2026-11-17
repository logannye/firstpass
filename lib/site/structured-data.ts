import type { FullAccessOffer } from '../billing/runtime.ts';
import { ABOUT } from './about.ts';
import type { Guide } from './guides.ts';
import { NOT_AFFILIATED } from './independence.ts';
import { LEGAL } from './legal.ts';
import { POSITIONING } from './positioning.ts';
import { onePaymentPriceSentence, priceSentence, renewingPriceLine } from './pricing-copy.ts';

// What a search engine and an AI assistant are told firstpass is, in the
// vocabulary they read (schema.org). Built here and printed by
// components/site/JsonLd.tsx, so a page never types any of it.
//
// The name is shared with other products, in exam preparation and outside
// it. So the data says which firstpass this is: the spellings people use for
// it, the exam it is for, who it is for, and one line that sets it apart.
//
// Only what is true is stated. There is no rating and no review, so there is
// none here, and a price is given only for an offer that is on sale now.
// test/unit/structured-data.test.mjs holds this file.

// How the name is written by people who are not writing it the site's way.
export const ALTERNATE_NAMES = ['FirstPass', 'FirstPass MD'] as const;

// Which paid offer a new buyer is shown, or 'none' while nothing is on sale
// (billingOffersLive() and shownOffer() decide; this file only describes).
export type ShownOffer = 'none' | FullAccessOffer;

const NAME = 'firstpass';
const CONTEXT = 'https://schema.org';
// The exam, as the thing these pages are about. The address is where the
// USMLE describes it. It names a subject, not a relationship.
export const EXAM = { '@type': 'Thing', name: 'USMLE Step 1', sameAs: 'https://www.usmle.org/step-exams/step-1' } as const;

export function graphIds(siteUrl: string) {
  return {
    website: `${siteUrl}/#website`,
    organization: `${siteUrl}/#organization`,
    application: `${siteUrl}/#application`,
  };
}

function offersOf(siteUrl: string, offer: ShownOffer) {
  const free = { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', url: `${siteUrl}/signup` };
  if (offer === 'none') return [free];
  const paid = { '@type': 'Offer', name: 'Full access' };
  const url = `${siteUrl}/pricing`;
  if (offer === 'one_payment') {
    return [free, {
      ...paid, price: String(LEGAL.payments.onePaymentUsd), priceCurrency: 'USD',
      description: onePaymentPriceSentence(), url,
    }];
  }
  // A renewing plan is a price for each month or each year, charged until it
  // is cancelled, so each is its own offer with the period it is billed for
  // (UN/CEFACT codes: MON a month, ANN a year).
  if (offer === 'renewing') {
    return [free, ...([['monthly', 'MON', LEGAL.payments.monthlyUsd], ['annual', 'ANN', LEGAL.payments.annualUsd]] as const).map(([plan, unitCode, usd]) => ({
      ...paid, name: `Full access, ${plan}`,
      priceSpecification: { '@type': 'UnitPriceSpecification', price: String(usd), priceCurrency: 'USD', unitCode, billingIncrement: 1 },
      description: `${renewingPriceLine(plan)}. Renews until cancelled.`, url,
    }))];
  }
  // The monthly plan is several payments. One payment given as the price
  // would read as the whole cost, so it is stated as a price for each month
  // and the number of months it is billed.
  return [free, {
    ...paid,
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: String(LEGAL.payments.priceUsd),
      priceCurrency: 'USD',
      unitCode: 'MON',
      billingDuration: LEGAL.payments.paymentsToCap,
    },
    description: priceSentence(), url,
  }];
}

// The landing page's data: the site, who publishes it, and the application.
export function siteGraph(siteUrl: string, offer: ShownOffer) {
  const ids = graphIds(siteUrl);
  const named = { name: NAME, alternateName: [...ALTERNATE_NAMES], url: `${siteUrl}/` };
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': ids.website,
        ...named,
        description: POSITIONING.tagline,
        inLanguage: 'en',
        publisher: { '@id': ids.organization },
      },
      {
        '@type': 'Organization',
        '@id': ids.organization,
        ...named,
        logo: `${siteUrl}/icon-512.png`,
        email: LEGAL.contactEmail,
      },
      {
        '@type': 'WebApplication',
        '@id': ids.application,
        ...named,
        description: POSITIONING.promise,
        disambiguatingDescription:
          `An independent practice tool for USMLE Step 1, at ${new URL(siteUrl).host}. ` +
          `${NOT_AFFILIATED[0].toUpperCase()}${NOT_AFFILIATED.slice(1)}.`,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any',
        about: EXAM,
        audience: {
          '@type': 'EducationalAudience',
          educationalRole: 'student',
          audienceType: 'Medical students preparing for USMLE Step 1',
        },
        publisher: { '@id': ids.organization },
        offers: offersOf(siteUrl, offer),
      },
    ],
  };
}

// A guide's data: an article about the exam, dated the day its statements
// were last checked (lib/site/guides.ts), and where it sits in the site. The
// publisher is named again in short, so the page's data stands without the
// landing page's.
export function guideGraph(guide: Guide, siteUrl: string) {
  const ids = graphIds(siteUrl);
  const url = `${siteUrl}${guide.path}`;
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: guide.title,
        description: guide.description,
        url,
        mainEntityOfPage: url,
        inLanguage: 'en',
        dateModified: guide.checked,
        about: EXAM,
        author: { '@id': ids.organization },
        publisher: { '@id': ids.organization },
        isPartOf: { '@id': ids.website },
      },
      { '@type': 'Organization', '@id': ids.organization, name: NAME, alternateName: [...ALTERNATE_NAMES], url: `${siteUrl}/` },
      breadcrumb(siteUrl, guide.short, url),
    ],
  };
}

// /about's data: that this is the page about the application, and who
// publishes it. The application is described once, on the landing page, and
// named here by its id.
export function aboutGraph(siteUrl: string) {
  const ids = graphIds(siteUrl);
  const url = `${siteUrl}${ABOUT.path}`;
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': `${url}#page`,
        url,
        name: ABOUT.heading,
        description: ABOUT.description,
        inLanguage: 'en',
        about: { '@id': ids.application },
        publisher: { '@id': ids.organization },
        isPartOf: { '@id': ids.website },
      },
      { '@type': 'Organization', '@id': ids.organization, name: NAME, alternateName: [...ALTERNATE_NAMES], url: `${siteUrl}/` },
      breadcrumb(siteUrl, ABOUT.short, url),
    ],
  };
}

function breadcrumb(siteUrl: string, name: string, url: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: NAME, item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name, item: url },
    ],
  };
}

// The data as the text of a <script> block. It is a data block and nothing
// in it runs, but a `<` inside a value could still close the tag, so every
// one is written as its escape, which a JSON reader turns back.
export function jsonLdText(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
