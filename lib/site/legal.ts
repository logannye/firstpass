// The facts /privacy and /terms state, in one place so the two pages cannot
// disagree. test/unit/legal.test.mjs holds the claims in those pages to the
// code and schema they describe.

// Published on both pages for privacy and account requests, and in
// /.well-known/security.txt for reports of a weakness. An account is deleted
// by its owner from the dashboard (app/account/delete); this address is for
// everything else the privacy policy promises: a copy, a correction, or a
// deletion by someone who can no longer sign in.
//
// It is not a mailbox of its own. Mail to it is forwarded by ImprovMX (the
// domain's MX records) to the operator's Gmail, and the privacy policy names
// both under "Who else handles it". Change where it is read and that
// paragraph changes with it.
const contactEmail: string = 'support@firstpassmd.com';

export const LEGAL = {
  effective: 'November 13, 2026',
  // Who runs firstpass, and so who "we" is on both pages: a person, not a
  // company. A city and a state are published and a street address is not
  // (Logan's choice, 2026-11-13). components/site/Legal.tsx writes the three
  // out as one phrase.
  operator: 'Logan Nye',
  operatorIs: 'an individual',
  operatorLocation: 'San Francisco, California',
  contactEmail,
  minimumAge: 18,
  // Where the database and sign-in service keep account data.
  dataLocation: 'the United States',
  // Days within which a privacy or deletion request gets an answer.
  responseDays: 30,
  // Ceiling on liability in the terms, in US dollars.
  liabilityCapUsd: 100,
  governingLaw: 'California',
  venue: 'San Francisco County, California',
} as const;

// A legal page that tells a reader to write to nobody must not go live. The
// only automated check on a merge is the Vercel build, which runs no tests, so
// the production build is what refuses. Preview and local builds still work.
if (!LEGAL.contactEmail && process.env.VERCEL_ENV === 'production') {
  throw new Error('lib/site/legal.ts: contactEmail is empty. Set it before /privacy and /terms go live.');
}
