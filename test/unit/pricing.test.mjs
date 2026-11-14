import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const { signupLead, priceSentence, accessSentence, searchDescription } = await import('../../lib/site/pricing-copy.ts');
const { indexedPaths } = await import('../../lib/site/url.ts');

test('billing-off copy stays free; enabled copy describes a free entry plan', () => {
  assert.equal(signupLead(false), 'Free. No card needed.');
  assert.equal(signupLead(true), 'Free to start. No card needed.');
  assert.match(searchDescription(false), / Free\.$/);
  assert.match(searchDescription(true), / Free to start\.$/);
  for (const on of [false, true]) assert.ok(searchDescription(on).length <= 160);
});

test('the fourth payment buys 730 days without automatic renewal into another cycle', () => {
  assert.equal(priceSentence(), '$15 a month, including tax. The fourth payment is the last.');
  assert.equal(accessSentence(), 'After it you have full access for 730 days from that payment, with no further automatic payments.');
});

test('pricing is absent from the sitemap when disabled and has a page-level gate', () => {
  assert.equal(indexedPaths(false).includes('/pricing'), false);
  assert.equal(indexedPaths(true).includes('/pricing'), true);
  assert.match(read('app/pricing/page.tsx'), /if \(!billingOffersLive\(\)\) notFound\(\)/);
});

test('payment controls use a same-origin authenticated request before navigating', () => {
  const actions = read('app/dashboard/PlanActions.tsx');
  assert.match(actions, /fetch\(`\/api\/billing\/\$\{action\}`/);
  assert.match(actions, /method: 'POST'/);
  assert.match(actions, /window\.location\.assign/);
  assert.doesNotMatch(actions, /<form|sk_live|pk_live/);
});

test('pricing states the allowance, cancellation, preserved reports and voluntary repurchase', () => {
  const pricing = read('app/pricing/page.tsx');
  assert.match(pricing, /100 questions a week/);
  assert.match(pricing, /Stop any time/);
  assert.match(pricing, /Reports for days you have already sat stay yours/);
  assert.match(pricing, /choose to buy again/);
  assert.match(pricing, /LEGAL\.payments\.refundDays/);
});
