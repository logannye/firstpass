import { GUIDES } from './guides.ts';
import { indexedPaths } from './url.ts';

export type SitemapEntry = { url: string; priority: number; lastModified?: string };

// What the sitemap lists (app/sitemap.ts prints it): the pages meant for
// search, on the one published host.
//
// A date is given only where one is recorded. A guide records the day its
// statements about the exam were last checked (lib/site/guides.ts), and that
// is its last change. No other page records when its words changed, and a
// date that only says when the site was last built teaches a crawler to
// ignore every date in the file.
export function sitemapEntries(live: boolean, siteUrl: string): SitemapEntry[] {
  const checked = new Map<string, string>(Object.values(GUIDES).map((guide) => [guide.path, guide.checked]));
  return indexedPaths(live).map((path) => {
    const entry: SitemapEntry = { url: `${siteUrl}${path === '/' ? '' : path}`, priority: path === '/' ? 1 : 0.5 };
    const day = checked.get(path);
    if (day) entry.lastModified = day;
    return entry;
  });
}
