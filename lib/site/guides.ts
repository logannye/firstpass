import type { Metadata, ResolvingMetadata } from 'next';
import { pageMetadata } from './page-metadata.ts';

// The pages written for what students type into a search box, or ask an
// assistant, before Step 1: what the exam screen looks like, how the test day
// runs, what changed in 2026, and how to rehearse the whole day
// (docs/POSITIONING.md, "Search"). Their addresses, the titles and
// descriptions a search result shows, and the words every link to them uses
// live here, so the pages, the landing page, the footer and the sitemap
// cannot drift apart. test/unit/guides.test.mjs holds the text to its slots.
//
// A result cuts a title near 60 characters, and the layout adds
// " | firstpass" to each of these, so a title here has 48 to spend. A
// description is cut near 160.
//
// `checked` is the day the page's statements about the exam were last read
// against what the USMLE publishes. The page prints it, its structured data
// and its card carry it, and the sitemap gives it as the page's last change.
// It moves only when the statements are read again at their sources, never
// because the site was built or a sentence about firstpass changed.
export const GUIDES = {
  examScreen: {
    path: '/step-1-exam-screen',
    title: 'Step 1 exam interface: the screen, tool by tool',
    description:
      'What the USMLE Step 1 exam screen looks like and where every tool is: question list, Mark, ' +
      'strikeout, highlighting, notes, lab values, calculator and clock.',
    link: 'The exam screen, tool by tool',
    short: 'The exam screen',
    checked: '2026-11-12',
  },
  testDay: {
    path: '/step-1-test-day',
    title: 'Step 1 test day schedule and break time',
    description:
      'How many blocks USMLE Step 1 has, how long each one is, how break time works, and how the ' +
      'eight-hour test day runs, hour by hour. Then rehearse it.',
    link: 'The test day, hour by hour',
    short: 'The test day',
    checked: '2026-11-12',
  },
  changes2026: {
    path: '/step-1-2026-changes',
    title: 'Step 1 changes in 2026: 14 blocks of 30 minutes',
    description:
      'What changed in USMLE Step 1 on May 14, 2026: fourteen 30-minute blocks in place of seven ' +
      'hour-long ones, more break time, a shorter tutorial and a new screen.',
    link: 'What changed in 2026',
    short: 'The 2026 changes',
    checked: '2026-11-16',
  },
  // "Practice exam" and "simulation" are what people search with, so the
  // address, the title and the description carry "practice exam" and the
  // description carries "simulation". They are not what firstpass calls
  // itself (docs/POSITIONING.md, "Words"); the page says "rehearsal".
  fullRehearsal: {
    path: '/step-1-practice-exam',
    title: 'Step 1 practice exam: a full test-day rehearsal',
    description:
      'How to take a full-length USMLE Step 1 practice exam as a test-day simulation: fourteen timed ' +
      'blocks, planned breaks, the same screen. What to use, and how.',
    link: 'A full rehearsal, step by step',
    short: 'A full rehearsal',
    checked: '2026-11-16',
  },
} as const;

export type Guide = (typeof GUIDES)[keyof typeof GUIDES];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// "2026-11-12" as "November 12, 2026". A date that is not one is refused
// here, so a page can never print "Invalid Date" or a day that does not exist.
export function longDate(iso: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const date = parts ? new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))) : null;
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Not a calendar date: ${iso}`);
  }
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

// Where the USMLE publishes its own tutorial and practice blocks for Step 1.
// Both guides send the reader there as well: firstpass is practice in
// addition to the exam's own materials, never instead of them.
export const USMLE_STEP1_MATERIALS = 'https://www.usmle.org/exam-resources/step-1-materials';
// Where the USMLE states the format of the Step 1 day, and its notice of
// 2026-05-14 that the new software, and with it the new format, is in place.
// (It announced the change earlier, in notices of 2026-02-05 and 2026-03-10.)
// A page that says what the format is sends the reader to both.
export const USMLE_STEP1_FORMAT = 'https://www.usmle.org/step-exams/step-1';
export const USMLE_2026_CHANGE = 'https://www.usmle.org/test-delivery-software-updates-place-step-1';
// Where the NBME, which co-sponsors the USMLE, sells its self-assessments.
export const NBME_SELF_ASSESSMENTS = 'https://www.nbme.org/examinees/self-assessments';

// What a guide tells a search engine and a link preview: a page exports the
// result as its `generateMetadata`. The card is an article's, dated the day
// the guide was checked (lib/site/page-metadata.ts builds it).
export function guideMetadata(guide: Guide) {
  return (_props: unknown, parent: ResolvingMetadata): Promise<Metadata> =>
    pageMetadata(guide, parent, { modifiedTime: guide.checked });
}
