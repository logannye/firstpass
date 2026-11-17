// The plans page, drawn for a visitor and for a reader who is signed in.
//
// A visitor is offered a free account and full access. A reader who has an
// account is told which plan is theirs instead: "Your current plan" on the
// Free card, or "You have full access." on the other. If their access cannot
// be read the page names no plan as theirs, still stands, and still sells.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as pageMetadataModule from '../../lib/site/page-metadata.ts';
import * as copy from '../../lib/site/signed-in-copy.ts';
import { planStandIn } from './viewer-stand-in.mjs';

const { SIGNED_IN } = copy;
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const empty = () => null;

function held({ viewer = { id: 'u1', email: 'a@b.c' }, access = async () => ({ full: false }) } = {}) {
  const seen = { reads: [], logged: [] };
  const module = loadTypeScript(new URL('../../app/pricing/PlanHeld.tsx', import.meta.url), {
    'react/jsx-runtime': jsx,
    react: { cache: (fn) => { seen.cached = true; return fn; } },
    '@/lib/billing/membership': { accessFor: async (db, id) => { seen.reads.push([db, id]); return access(); } },
    '@/lib/exam/db': { serviceClient: () => 'the service client' },
    '@/lib/site/viewer': { currentViewer: async () => viewer },
  });
  return { ...module, seen };
}

test('a visitor holds no plan, and the database is not asked', async () => {
  const { heldPlan, seen } = held({ viewer: null });
  assert.equal(await heldPlan(), 'signed_out');
  assert.deepEqual(seen.reads, []);
});

test('a reader holds the free plan or full access, read for their own account', async () => {
  const free = held();
  assert.equal(await free.heldPlan(), 'free');
  assert.deepEqual(free.seen.reads, [['the service client', 'u1']]);
  assert.equal(free.seen.cached, true, 'one request reads the plan once');
  assert.equal(await held({ access: async () => ({ full: true }) }).heldPlan(), 'full');
});

test('access that cannot be read is "unknown", and nothing is thrown', async (t) => {
  const error = t.mock.method(console, 'error', () => {});
  assert.equal(await held({ access: async () => { throw new Error('billing launch state unavailable'); } }).heldPlan(), 'unknown');
  assert.equal(await held({ access: async () => null }).heldPlan(), 'unknown');
  assert.equal(await held({ access: async () => ({}) }).heldPlan(), 'unknown');
  assert.equal(error.mock.callCount(), 3);
  // The log says where, and carries nothing about the account.
  for (const call of error.mock.calls) assert.deepEqual(call.arguments, ['pricing: plan unavailable']);
});

test('ForPlan draws the branch for the plan held and adds nothing of its own', async () => {
  const branches = { signedOut: 'out', free: 'free', full: 'full', unknown: 'unknown' };
  const draw = async (options) => renderToStaticMarkup(await held(options).ForPlan(branches));
  assert.equal(await draw({ viewer: null }), 'out');
  assert.equal(await draw({}), 'free');
  assert.equal(await draw({ access: async () => ({ full: true }) }), 'full');
});

// The page itself, with ForPlan stood in for.
let plan = 'signed_out';
beforeEach(() => { plan = 'signed_out'; });
function page(offer = 'one_payment') {
  const { default: Pricing } = loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('unexpected 404'); } },
    '@/lib/billing/runtime': { billingOffersLive: () => true }, '@/lib/site/legal': { LEGAL },
    '@/lib/site/pricing-copy': { ...pricingCopy, shownOffer: () => offer },
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/lib/site/signed-in-copy': copy,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: 'primary', buttonQuiet: 'quiet' },
    '@/components/site/Wordmark': { Mark: () => jsx.jsx('svg', { 'aria-hidden': 'true' }) },
    './PlanHeld': planStandIn(() => plan),
  });
  return renderToStaticMarkup(jsx.jsx(Pricing, {}));
}
const text = (markup) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:?])/g, '$1').trim();
const links = (markup) => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], text(m[2])]);
const cardOf = (markup, id) => markup.match(new RegExp(`<section aria-labelledby="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';
const REFUND = { one_payment: pricingCopy.onePaymentRefundLine(), capped: 'Stop any time.' };

for (const offer of ['one_payment', 'capped']) {
  test(`a visitor is offered a free account and full access, as before (${offer})`, () => {
    const html = page(offer);
    assert.deepEqual(links(cardOf(html, 'free-plan')), [['/signup', 'Create a free account']]);
    const full = cardOf(html, 'full-plan');
    assert.deepEqual(links(full), [['/full-access', 'Get full access']]);
    assert.ok(text(full).includes(REFUND[offer]));
    for (const words of [SIGNED_IN.currentPlan, SIGNED_IN.haveFull, SIGNED_IN.seePlan]) assert.ok(!html.includes(words), words);
  });

  test(`a reader on the free plan is told it is theirs, and can still buy (${offer})`, () => {
    const out = page(offer);
    plan = 'free';
    const html = page(offer);
    const free = cardOf(html, 'free-plan');
    assert.deepEqual(links(free), [], 'the Free card invites nobody');
    assert.match(free, new RegExp(`<svg aria-hidden="true"></svg>${SIGNED_IN.currentPlan}</p>`));
    assert.equal((html.match(new RegExp(SIGNED_IN.currentPlan, 'g')) ?? []).length, 1);
    assert.equal(cardOf(html, 'full-plan'), cardOf(out, 'full-plan'), 'the Full access card is the visitor’s');
    assert.doesNotMatch(html, /href="\/signup"/);
  });

  test(`a reader with full access is told so and is not sold it (${offer})`, () => {
    plan = 'full';
    const html = page(offer);
    const full = cardOf(html, 'full-plan');
    assert.match(full, new RegExp(`<svg aria-hidden="true"></svg>${SIGNED_IN.haveFull}</p>`));
    assert.deepEqual(links(full), [['/dashboard#your-plan', SIGNED_IN.seePlan]]);
    assert.ok(!text(full).includes('Get full access'));
    assert.ok(!text(full).includes(REFUND[offer]), 'the refund line belongs to the purchase button');
    // What full access is, and what it costs a new buyer, is still stated.
    assert.ok(text(full).includes(offer === 'one_payment' ? pricingCopy.onePaymentPriceSentence() : pricingCopy.priceSentence()));
    const free = cardOf(html, 'free-plan');
    assert.deepEqual(links(free), []);
    assert.ok(!free.includes(SIGNED_IN.currentPlan));
    assert.doesNotMatch(html, /href="\/(signup|full-access)"/);
  });

  test(`a reader whose access cannot be read still gets the page, and the purchase (${offer})`, () => {
    const out = page(offer);
    plan = 'unknown';
    const html = page(offer);
    // No plan is named as theirs, and they are not invited to make an account.
    assert.deepEqual(links(cardOf(html, 'free-plan')), []);
    assert.equal(cardOf(html, 'full-plan'), cardOf(out, 'full-plan'));
    assert.ok(!html.includes(SIGNED_IN.currentPlan) && !html.includes(SIGNED_IN.haveFull));
  });
}

test('everything under the two cards is the same for every reader', () => {
  const details = (markup) => markup.slice(markup.indexOf('<section aria-labelledby="plan-details"'));
  const out = details(page());
  for (const which of ['free', 'full', 'unknown']) {
    plan = which;
    assert.equal(details(page()), out, which);
  }
});
