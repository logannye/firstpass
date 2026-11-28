import { WEEKLY_QUESTION_LIMIT } from '../billing/terms.ts';

// The published bank milestone verified against the released questions.
// A larger draft bank does not increase the advertised count.
export const PRACTICE_QUESTION_COUNT = 8000;
export const PRACTICE_QUESTIONS = PRACTICE_QUESTION_COUNT.toLocaleString('en-US');
export const FREE_STUDY_QUESTIONS = WEEKLY_QUESTION_LIMIT;
export const PIXEL_SCREEN = 'a pixel-matched recreation of the 2026 USMLE Step 1 exam screen';
