import type { Metadata, ResolvingMetadata } from 'next';

// What a page tells a search engine and a link preview about itself: its own
// title, description and canonical address, on the site's card.
//
// A page's own `openGraph` and `twitter` replace the layout's whole objects
// rather than adding to them, and that takes the picture of the site's card
// (app/opengraph-image.png, app/twitter-image.png) with it. So the site name
// and the type are said again here, and the picture is read back from the
// layout and carried over. test/web/site.test.mjs holds the built pages to
// the landing page's picture.
export type PageCard = {
  path: string;
  title: string;
  description: string;
  // The layout adds " | firstpass" to a page's title. A title that already
  // carries the name is shown whole.
  absoluteTitle?: boolean;
};

// `article` marks a page whose statements have a date (a guide): the card
// then says it is an article and when it was last checked.
export async function pageMetadata(
  page: PageCard,
  parent: ResolvingMetadata,
  article?: { modifiedTime: string },
): Promise<Metadata> {
  const { openGraph, twitter } = await parent;
  const { path, title, description } = page;
  const card = { title, description, url: path, siteName: 'firstpass', images: openGraph?.images };
  return {
    title: page.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: article
      ? { ...card, type: 'article', modifiedTime: article.modifiedTime }
      : { ...card, type: 'website' },
    twitter: { card: 'summary_large_image', title, description, images: twitter?.images },
  };
}
