import type { Metadata, ResolvingMetadata } from 'next';

// The two pages written for what students type into a search box before
// Step 1: what the exam screen looks like, and how the test day runs
// (docs/POSITIONING.md, "Search"). Their addresses, the titles and
// descriptions a search result shows, and the words every link to them uses
// live here, so the pages, the landing page, the footer and the sitemap
// cannot drift apart. test/unit/guides.test.mjs holds the text to its slots.
//
// A result cuts a title near 60 characters, and the layout adds
// " | firstpass" to each of these, so a title here has 48 to spend. A
// description is cut near 160.
export const GUIDES = {
  examScreen: {
    path: '/step-1-exam-screen',
    title: 'Step 1 exam interface: the screen, tool by tool',
    description:
      'What the USMLE Step 1 exam screen looks like and where every tool is: question list, Mark, ' +
      'strikeout, highlighting, notes, lab values, calculator and clock.',
    link: 'The exam screen, tool by tool',
    short: 'The exam screen',
  },
  testDay: {
    path: '/step-1-test-day',
    title: 'Step 1 test day schedule and break time',
    description:
      'How many blocks USMLE Step 1 has, how long each one is, how break time works, and how the ' +
      'eight-hour test day runs, hour by hour. Then rehearse it.',
    link: 'The test day, hour by hour',
    short: 'The test day',
  },
} as const;

export type Guide = (typeof GUIDES)[keyof typeof GUIDES];

// Where the USMLE publishes its own tutorial and practice blocks for Step 1.
// Both guides send the reader there as well: firstpass is practice in
// addition to the exam's own materials, never instead of them.
export const USMLE_STEP1_MATERIALS = 'https://www.usmle.org/exam-resources/step-1-materials';

// What a guide tells a search engine and a link preview: a page exports the
// result as its `generateMetadata`.
//
// A page's own `openGraph` and `twitter` replace the layout's whole objects
// rather than adding to them, and that takes the picture of the site's card
// (app/opengraph-image.png, app/twitter-image.png) with it. So the site name
// and the type are said again here, and the picture is read back from the
// layout and carried over. test/web/site.test.mjs holds each guide to the
// landing page's picture.
export function guideMetadata(guide: Guide) {
  return async (_props: unknown, parent: ResolvingMetadata): Promise<Metadata> => {
    const { openGraph, twitter } = await parent;
    return {
      title: guide.title,
      description: guide.description,
      alternates: { canonical: guide.path },
      openGraph: {
        title: guide.title,
        description: guide.description,
        url: guide.path,
        siteName: 'firstpass',
        type: 'article',
        images: openGraph?.images,
      },
      twitter: {
        card: 'summary_large_image',
        title: guide.title,
        description: guide.description,
        images: twitter?.images,
      },
    };
  };
}
