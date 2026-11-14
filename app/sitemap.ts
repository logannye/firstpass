import type { MetadataRoute } from 'next';
import { indexedPaths, SITE_URL } from '@/lib/site/url';
import { billingOffersLive } from '@/lib/billing/runtime';

// Metadata routes have their own cache; the root layout does not cover them.
export const dynamic = 'force-dynamic';

// No lastModified: nothing here records when a page's words last changed, and
// a date that only says when the site was last built teaches a crawler to
// ignore it.
export default function sitemap(): MetadataRoute.Sitemap {
  return indexedPaths(billingOffersLive()).map((path) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    priority: path === '/' ? 1 : 0.5,
  }));
}
