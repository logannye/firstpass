import type { MetadataRoute } from 'next';
import { billingOffersLive } from '@/lib/billing/runtime';
import { sitemapEntries } from '@/lib/site/sitemap';
import { SITE_URL } from '@/lib/site/url';

// Metadata routes have their own cache; the root layout does not cover them.
export const dynamic = 'force-dynamic';

// Which pages, and which of them carry a date: lib/site/sitemap.ts.
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(billingOffersLive(), SITE_URL);
}
