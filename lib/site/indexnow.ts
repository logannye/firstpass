// IndexNow: how the site tells Bing, and the search engines that share the
// protocol, which pages it has, so they need not wait to find them
// (indexnow.org/documentation, read 2026-11-16). Google does not take part.
//
// The engines check that a notice comes from the site it names by reading a
// key file from that site: public/<key>.txt, holding the key and nothing
// else. The key is not a secret. Anyone can read it at that address; what it
// proves is that whoever sent the notice could put a file on the site.
//
// This file only builds the notice. tools/indexnow.mjs sends it, by hand,
// after a release. test/unit/indexnow.test.mjs holds both.
export const INDEXNOW_KEY = '57a6939a1885dd5e4e69effb2e308b73';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

// The notice for a set of the site's pages. It is refused here, before
// anything is sent, unless the site is published over https and every address
// is on exactly that host: a notice that named another site's pages, or a
// local build's, would be sent to an outside service in the site's name.
export function indexNowRequest(siteUrl: string, urls: readonly string[]) {
  const site = new URL(siteUrl);
  if (site.protocol !== 'https:') {
    throw new Error(`IndexNow is sent for the published site only, over https. Got ${siteUrl}.`);
  }
  if (urls.length === 0) throw new Error('No addresses to send.');
  for (const url of urls) {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error(`Not an address: ${url}`);
    }
    if (parsed.origin !== site.origin) throw new Error(`${url} is not on ${site.origin}.`);
  }
  return {
    endpoint: INDEXNOW_ENDPOINT,
    body: {
      host: site.host,
      key: INDEXNOW_KEY,
      keyLocation: `${site.origin}/${INDEXNOW_KEY}.txt`,
      urlList: [...urls],
    },
  };
}

// The addresses a sitemap lists, in its order.
export function sitemapLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map(([, loc]) => loc.replace(/&amp;/g, '&'));
}
