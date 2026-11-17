import { billingOffersLive } from '../billing/runtime.ts';

// The one address the site is published at. robots.txt, the sitemap, each
// page's canonical link and the address of the social card are all built from
// it, so they cannot disagree about which host is the real one.
//
// Nothing needs setting when the domain changes. On Vercel,
// VERCEL_PROJECT_PRODUCTION_URL is the project's production domain: the
// custom domain once one is attached, the vercel.app address until then. It
// is the same on a preview build, which is the point: a preview's pages name
// the production address as canonical and never compete with it in search.
// NEXT_PUBLIC_SITE_URL overrides it, for a host Vercel would not pick.
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export const SITE_URL = siteUrl();

// Pages a search engine should list. Each also names itself as canonical
// (the `alternates` in its own metadata); test/web/findable.test.mjs holds
// the two lists together. The sign-in and sign-up pages are here on purpose:
// someone who searches for "firstpass sign in" should land on the form. The
// guides (lib/site/guides.ts) are the pages written to be found, and /about
// is the page that says what firstpass is.
const BASE_INDEXED_PATHS = [
  '/', '/step-1-exam-screen', '/step-1-test-day', '/step-1-2026-changes', '/step-1-practice-exam',
  '/about', '/signup', '/login', '/privacy', '/terms', '/credits',
] as const;

export function indexedPaths(live: boolean): readonly string[] {
  return live ? [...BASE_INDEXED_PATHS, '/pricing'] : BASE_INDEXED_PATHS;
}

export const INDEXED_PATHS = indexedPaths(billingOffersLive());

// Where a crawler has no business: everything behind sign-in (the purchase
// screen included), the API, and the links emailed to one person.
export const CRAWL_DISALLOWED = ['/api/', '/auth/', '/exam', '/dashboard', '/account', '/full-access'] as const;
