import { billingLive } from '../billing/runtime.ts';
import { searchDescription } from './pricing-copy.ts';

// What firstpass is known for, in the words every surface shares: an exact
// rehearsal of Step 1 test day, repeated until the real one is routine.
//
// One place, so the landing page, the title a search result shows, the card a
// shared link shows and the line under the name cannot drift apart. The long
// form, with what may and may not be claimed and how to say it in an email or
// an advertisement, is docs/POSITIONING.md. test/unit/positioning.test.mjs
// holds these strings to their slots and to the pages that quote them.
export const POSITIONING = {
  // The landing page's headline. The social card prints it and its alt text
  // quotes it, so `npm run social-card` has to be re-run when it changes.
  headline: 'Make Step 1 feel like just another practice block.',

  // The promise under the headline: what is the same as test day.
  promise:
    'Practice the organ system you’re studying in class. Then take an exact rehearsal of Step 1 test day ' +
    'with the same screen, the same tools, the same clock and the same eight-hour schedule.',

  // Wherever only one line fits: structured data, the web manifest.
  tagline: 'An exact rehearsal of USMLE Step 1 test day.',

  // The second line on the social card, under the headline.
  cardLine: 'The same screen, the same clock, the same eight-hour day.',

  // A search result's title and description. A result cuts a title near 60
  // characters and a description near 160.
  title: 'firstpass | USMLE Step 1, exactly as on test day',
  get description() { return searchDescription(billingLive()); },
} as const;
