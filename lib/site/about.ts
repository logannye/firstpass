// /about: its address and the words a search result shows for it. The page
// (app/about/page.tsx), its structured data and the sitemap read them here.
// test/unit/about-page.test.mjs holds the text to its slots.
//
// The name is shared with other products, so the title a result shows says
// which firstpass this is. It carries the name already and is shown whole,
// without the " | firstpass" the layout adds to other pages. A result cuts a
// title near 60 characters and a description near 160.
export const ABOUT = {
  path: '/about',
  title: 'About firstpass | USMLE Step 1 test-day rehearsal',
  absoluteTitle: true,
  description:
    'An independent practice tool for medical students. Learn how to study by organ system during a course and rehearse the full USMLE Step 1 test day.',
  // The page's own heading, and its name in its structured data.
  heading: 'About firstpass',
  // The step below the site in a breadcrumb, and the footer's link.
  short: 'About',
} as const;
