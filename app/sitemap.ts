import type { MetadataRoute } from 'next';
import { INDEXED_PATHS, SITE_URL } from '@/lib/site/url';

// No lastModified: nothing here records when a page's words last changed, and
// a date that only says when the site was last built teaches a crawler to
// ignore it.
export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXED_PATHS.map((path) => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    priority: path === '/' ? 1 : 0.5,
  }));
}
