import type { MetadataRoute } from 'next';
import { CRAWL_DISALLOWED, SITE_URL } from '@/lib/site/url';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: [...CRAWL_DISALLOWED] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
