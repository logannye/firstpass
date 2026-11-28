import { billingLive } from '../billing/runtime.ts';
import { searchDescription } from './pricing-copy.ts';
import { FREE_STUDY_QUESTIONS, PIXEL_SCREEN, PRACTICE_QUESTIONS } from './product-facts.ts';

// These are shared by the homepage, search, structured data, manifest and
// social cards. tools/social-card.mjs renders the card from the homepage.
export const POSITIONING = {
  headline: `${PRACTICE_QUESTIONS} original Step 1 practice questions.`,
  promise: `Practice on ${PIXEL_SCREEN}, with the question list, lab values, calculator and clock where you’ll find them on test day.`,
  tagline: `${PRACTICE_QUESTIONS} original practice questions for USMLE Step 1 on a pixel-matched exam screen.`,
  cardLine: `${FREE_STUDY_QUESTIONS} free every week on a pixel-matched Step 1 exam screen.`,
  title: `firstpass | ${PRACTICE_QUESTIONS} USMLE Step 1 practice questions`,
  get description() { return searchDescription(billingLive()); },
} as const;
