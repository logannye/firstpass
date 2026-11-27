import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as signedInCopy from '../../lib/site/signed-in-copy.ts';
import { planStandIn, viewerStandIn } from './viewer-stand-in.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as pageMetadataModule from '../../lib/site/page-metadata.ts';
import { billingLive, billingOffersLive, serviceConfigured } from '../../lib/billing/runtime.ts';
import { GUIDES } from '../../lib/site/guides.ts';

const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const PlanAction = ({ action, children }) => jsx.jsx('button', { 'data-action': action, children });
const LocalTime = ({ iso }) => jsx.jsx('time', { dateTime: iso, children: iso });
const planModule = loadTypeScript(new URL('../../app/dashboard/Plan.tsx', import.meta.url), {
  'react/jsx-runtime': jsx, 'next/link': Link,
  '@/components/site/LocalTime': { LocalTime }, '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy, './PlanActions': { PlanAction, RefreshPlan: () => jsx.jsx('button', { children: 'Check payment status' }) },
});
const { Plan } = planModule;
const summary = (changes = {}) => ({ full: false, until: null, paymentsLeft: 4, source: null, canManage: false, paymentState: null, initialInvoiceDelay: false, canCheckout: !changes.full, canRecover: false, canStop: false, weekly: { served: 0, left: 100 }, ...changes });
const planHtml = props => renderToStaticMarkup(jsx.jsx(Plan, props));

test('enabled offers show the free allowance and Checkout; paused offers show management only for an existing purchase', () => {
  const enabled = planHtml({ plan: summary(), offersLive: true, canService: true });
  assert.match(enabled, /Get full access/); assert.match(enabled, /100 questions left/); assert.match(enabled, /href="\/pricing"/);
  const paused = planHtml({ plan: summary({ canManage: true, source: 'stripe', paymentsLeft: 2 }), offersLive: false, canService: true });
  assert.match(paused, /New purchases are paused/); assert.match(paused, /Manage payment/);
  assert.match(paused, /2 payments left/);
  assert.doesNotMatch(paused, /Get full access|href="\/pricing"|weekly allowance/);
});

test('a failed plan read preserves payment management and an accessible support fallback while offers are paused', () => {
  const failed = planHtml({ plan: null, offersLive: false, canService: true });
  assert.match(failed, /could not be loaded/); assert.match(failed, /Manage payment/);
  assert.match(failed, new RegExp(`href="mailto:${LEGAL.contactEmail}"`));
  assert.doesNotMatch(failed, /Get full access|href="\/pricing"/);
});

function dashboardFixture({ offersLive = false, accessLive = offersLive, servicing = false, plan = summary(), fail = false, settings } = {}) {
  if (settings) { accessLive = billingLive(settings); offersLive = billingOffersLive(settings); servicing = serviceConfigured(settings); }
  const counts = { plan: 0 }; const empty = () => null;
  const module = loadTypeScript(new URL('../../app/dashboard/(overview)/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { redirect() { throw new Error('unexpected redirect'); } },
    '@/components/site/FormControls': { Notice: empty }, '@/components/site/LocalTime': { LocalTime },
    '@/components/site/SiteChrome': { Disclaimer: empty }, '@/components/site/Wordmark': { Wordmark: empty },
    '@/lib/exam/db': { serviceClient: () => ({}) },
    '@/lib/exam/progress': { loadProgress: async () => ({ progress: null, open: null }) },
    '@/lib/exam/report': { LIST_LIMIT: 10, listExamDays: async () => ({ days: [], more: false }) },
    '@/lib/supabase/dashboard-user': { dashboardUser: async () => ({ id: 'owner', email: 'student@example.test' }) },
    '../Progress': { BySubject: empty, HowYouAreDoing: empty, RecentBlocks: empty, Today: () => jsx.jsx('h1', { children: 'TODAY' }) }, '../Plan': planModule,
    '@/lib/billing/runtime': { annualReferralOffered: () => false, billingLive: () => accessLive, billingOffersLive: () => offersLive, serviceConfigured: () => servicing },
    '@/lib/billing/membership': { planFor: async (_db, user, _now, access) => { counts.plan++; assert.equal(user, 'owner'); assert.equal(access, accessLive); if (fail) throw new Error('read unavailable'); return plan; } },
  });
  return { counts, render: async (params = {}) => renderToStaticMarkup(await module.default({ searchParams: Promise.resolve(params) })) };
}

test('default disabled/off dashboard avoids billing reads and does not show a plan', async () => {
  const f = dashboardFixture();
  assert.doesNotMatch(await f.render(), /Your plan|Manage payment|Get full access/);
  assert.equal(f.counts.plan, 0);
});

test('paused configured dashboard retains management for stored customers and hides plans for free or grant-only users', async () => {
  const customer = dashboardFixture({ servicing: true, plan: summary({ canManage: true, source: 'stripe' }) });
  assert.match(await customer.render(), /Manage payment/); assert.equal(customer.counts.plan, 1);
  for (const plan of [summary(), summary({ full: true, source: 'founding' }), summary({ full: true, source: 'assistance' })]) {
    const free = dashboardFixture({ servicing: true, plan });
    assert.doesNotMatch(await free.render(), /Your plan|Manage payment|Get full access/);
    assert.equal(free.counts.plan, 1);
  }
});

test('dashboard read failure still renders payment-management recovery while offers are paused', async () => {
  const f = dashboardFixture({ servicing: true, fail: true });
  const previous = console.error; console.error = () => {};
  try { assert.match(await f.render(), /Manage payment/); }
  finally { console.error = previous; }
});

test('enabled dashboard keeps the new-purchase path', async () => {
  const f = dashboardFixture({ offersLive: true, servicing: true });
  assert.match(await f.render(), /Get full access/);
});

function legalFixture(path, settings) {
  const mode = { offers: settings ? billingOffersLive(settings) : false, servicing: settings ? serviceConfigured(settings) : false };
  const LegalPage = ({ sections }) => jsx.jsx('main', { children: sections.map(s => jsx.jsx('section', { children: s.body }, s.id)) });
  const module = loadTypeScript(new URL(`../../app/${path}/page.tsx`, import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingOffersLive: () => mode.offers, serviceConfigured: () => mode.servicing },
    '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/components/site/Legal': { LegalPage, ContactEmail: () => LEGAL.contactEmail, Operator: () => LEGAL.operator },
  });
  return { mode, render: () => renderToStaticMarkup(jsx.jsx(module.default, {})) };
}

test('the same loaded terms page distinguishes prospective, active, and paused existing purchases', () => {
  const f = legalFixture('terms');
  assert.match(f.render(), /No paid plan is offered yet/);
  f.mode.offers = true;
  assert.match(f.render(), /These terms apply when you buy full access/);
  f.mode.offers = false; f.mode.servicing = true;
  const paused = f.render();
  assert.match(paused, /New purchases are paused/); assert.match(paused, /continue to apply to purchases already made/);
  assert.doesNotMatch(paused, /No paid plan is offered yet|nothing in this section applies/);
});

test('live release-off rendering hides paid offers while retaining earned access, servicing and paused terms', async () => {
  const settings = { BILLING_LIVE: '1', BILLING_LAUNCH_AT: '2026-01-01T00:00:00Z', BILLING_PROVIDER_MODE: 'live', BILLING_INTEGRATION: 'managed_payments' };
  const stored = summary({ full: true, until: '2027-01-01T00:00:00Z', source: 'stripe', canManage: true, canStop: true });
  const dashboard = await dashboardFixture({ settings, plan: stored }).render();
  assert.match(dashboard, /Full access until/); assert.match(dashboard, /2027-01-01T00:00:00Z/);
  assert.match(dashboard, /Manage payment/); assert.match(dashboard, /Stop future payments/);
  assert.doesNotMatch(dashboard, /Get full access|href="\/pricing"/);
  const limited = await dashboardFixture({ settings, plan: summary({ weekly: { served: 100, left: 0, retryAt: '2027-01-01T00:00:00Z' } }) }).render();
  assert.match(limited, /0 questions left/); assert.doesNotMatch(limited, /Get full access|100 questions left/);
  assert.match(legalFixture('terms', settings).render(), /New purchases are paused/);
  assert.doesNotMatch(legalFixture('privacy', settings).render(), /Stripe handles nothing|No paid plan is offered yet/);
  const empty = () => null;
  const runtime = { billingOffersLive: () => billingOffersLive(settings) };
  const { default: Pricing } = loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('pricing unavailable'); } },
    '@/lib/billing/runtime': runtime, '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: '', buttonQuiet: '' },
    '@/components/site/Wordmark': { Mark: () => null }, '@/lib/site/signed-in-copy': signedInCopy, './PlanHeld': planStandIn(),
  });
  const { SiteFooter } = loadTypeScript(new URL('../../components/site/SiteChrome.tsx', import.meta.url), {
    '@/components/site/DashboardLink': { DashboardLink: ({ children, className }) => jsx.jsx('a', { href: '/dashboard', className, children }) },
    'react/jsx-runtime': jsx, 'next/link': Link, '@/lib/billing/runtime': runtime,
    '@/lib/site/guides': { GUIDES }, './Wordmark': { Wordmark: empty },
    '@/lib/site/signed-in-copy': signedInCopy, './Viewer': viewerStandIn(), './buttons': { buttonPrimary: '', buttonQuiet: '' },
  });
  assert.throws(() => renderToStaticMarkup(jsx.jsx(Pricing, {})), /pricing unavailable/);
  assert.doesNotMatch(renderToStaticMarkup(jsx.jsx(SiteFooter, {})), /href="\/pricing"/);
  settings.BILLING_LIVE_PURCHASES = '1';
  assert.match(renderToStaticMarkup(jsx.jsx(Pricing, {})), /\$15 a month/);
  assert.match(renderToStaticMarkup(jsx.jsx(SiteFooter, {})), /href="\/pricing"/);
  assert.match(await dashboardFixture({ settings }).render(), /Get full access/);
});

test('the same loaded privacy page keeps Stripe disclosures when new purchases are paused', () => {
  const f = legalFixture('privacy');
  const prospective = f.render();
  assert.match(prospective, /Three companies/); assert.match(prospective, /firstpass takes no payment today/);
  f.mode.offers = true;
  assert.match(f.render(), /Four companies/);
  f.mode.offers = false; f.mode.servicing = true;
  const paused = f.render();
  assert.match(paused, /Four companies/); assert.match(paused, /Beyond those six/);
  assert.match(paused, /New purchases are paused/); assert.match(paused, /Stripe/);
  assert.doesNotMatch(paused, /firstpass takes no payment today|When paid plans begin/);
  assert.match(paused, /future payments/);
});

import { planFor } from '../../lib/billing/membership.ts';
import { emptyBillingState } from '../../lib/billing/entitlement-core.ts';

test('paused plan reads preserve customer management without querying the unused weekly allowance', async () => {
  const tables = [];
  const row = { state: emptyBillingState(), stripe_customer_id: 'cus_existing' };
  const query = { select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: row }; } };
  const db = { from(table) { tables.push(table); assert.equal(table, 'memberships'); return query; } };
  const plan = await planFor(db, 'owner', Date.now(), false);
  assert.equal(plan.canManage, true); assert.equal(plan.full, false);
  assert.deepEqual(tables, ['memberships']);
});

test('the real payment action retains a support link after a failed portal request', async () => {
  const states = []; let cursor = 0;
  const { PlanAction: Action } = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL }, '@/lib/billing/terms': { PAYMENT_MANDATE_VERSION: 'firstpass-managed-step1-v3' }, '@/lib/site/pricing-copy': pricingCopy, 'next/navigation': { useRouter: () => ({ refresh() {} }) },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } },
  });
  const render = () => { cursor = 0; return Action({ action: 'portal', children: 'Manage payment' }); };
  const button = node => {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'button') return node;
    return (Array.isArray(node.props?.children) ? node.props.children : [node.props?.children]).map(button).find(Boolean);
  };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, '/api/billing/portal'); assert.equal(init.method, 'POST');
    return Response.json({ error: 'Payment settings are temporarily unavailable.' }, { status: 503 });
  };
  try { await button(render()).props.onClick(); }
  finally { globalThis.fetch = previousFetch; }
  const html = renderToStaticMarkup(render());
  assert.match(html, /role="alert"/); assert.match(html, /temporarily unavailable/);
  assert.match(html, /Contact support/); assert.match(html, new RegExp(`mailto:${LEGAL.contactEmail}`));
  assert.equal(button(render()).props.disabled, false);
});


test('checkout return parameters never manufacture a pending or successful payment state', async () => {
  const free = dashboardFixture({ offersLive: true, servicing: true });
  const freePage = await free.render({ billing: 'processing' });
  assert.match(freePage, /Get full access/); assert.doesNotMatch(freePage, /Payment pending/);
  const failed = dashboardFixture({ offersLive: true, servicing: true, plan: summary({ paymentState: 'failed', canCheckout: false, canRecover: true, canManage: true }) });
  const failedPage = await failed.render({ billing: 'paid', success: 'true' });
  assert.match(failedPage, /payment did not go through/); assert.match(failedPage, /Recover payment/);
  assert.doesNotMatch(failedPage, /Get full access|Full access until/);
});


test('rendered paid terms preserve the exact price, earned access, and unfinished purchase count', () => {
  const f = legalFixture('terms'); f.mode.offers = true;
  const terms = f.render();
  assert.match(terms, /US\$15 a month, including tax/);
  assert.match(terms, /maximum FirstPass price for a complete purchase is US\$60/);
  assert.match(terms, /Stripe may offer payment in another currency/);
  assert.match(terms, /US-dollar limit is not a fixed total in another currency/);
  assert.match(terms, /730 days from that payment/);
  assert.match(terms, /keep all access you have already paid for and any complimentary access/);
  assert.match(terms, /unfinished purchase keeps its payment count/);
  assert.match(terms, /Only after the access from a completed purchase ends/);
  assert.match(terms, /No new purchase starts automatically/);
  assert.doesNotMatch(terms, /keep full access to the end of the month/);
});

test('active and paused privacy distinguish merchant processing from FirstPass account records', () => {
  const f = legalFixture('privacy');
  for (const offers of [true, false]) {
    f.mode.offers = offers; f.mode.servicing = true;
    const privacy = f.render();
    assert.match(privacy, /merchant of record/);
    assert.match(privacy, /independently handles payments, tax, fraud, disputes, transaction support and refunds/);
    assert.match(privacy, /billing name and address/);
    assert.match(privacy, /confirmation of the payment terms you accepted/);
    assert.match(privacy, /Deleting your firstpass account does not delete/);
    assert.match(privacy, /href="https:\/\/stripe\.com\/privacy"/);
    assert.doesNotMatch(privacy, /They act on our instructions/);
  }
});

test('prospective privacy describes the selected payment service without claiming it handles payments today', () => {
  const f = legalFixture('privacy');
  const privacy = f.render();
  assert.match(privacy, /firstpass takes no payment today/);
  assert.match(privacy, /will sell paid access through Link as merchant of record/);
  assert.match(privacy, /will independently handle payments/);
  assert.match(privacy, /Three companies/);
  assert.doesNotMatch(privacy, /Four companies|New purchases are paused|Payment information is handled/);
});


test('rendered pricing keeps earned access and specifies the same inclusive price and fixed duration', () => {
  const empty = () => null;
  const { default: Pricing } = loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    'next/navigation': { notFound() { throw new Error('unexpected 404'); } },
    '@/lib/billing/runtime': { billingOffersLive: () => true },
    '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: '', buttonQuiet: '' },
    '@/components/site/Wordmark': { Mark: () => null }, '@/lib/site/signed-in-copy': signedInCopy, './PlanHeld': planStandIn(),
  });
  const pricing = renderToStaticMarkup(jsx.jsx(Pricing, {}));
  assert.match(pricing, /\$15 a month, including tax/);
  assert.match(pricing, /730 days from that payment/);
  assert.match(pricing, /keep all access you have already paid for and any complimentary access/);
  assert.match(pricing, /unfinished purchase keeps its payment count/);
  assert.match(pricing, /new purchase never starts automatically/);
});


// The dashboard used to offer full access only in the plan section, below the
// figures and the recent blocks, where a free account had to go looking.
test('a free account is shown the way to full access under the day’s first action, and nobody else is', async () => {
  const page = await dashboardFixture({ offersLive: true, servicing: true }).render();
  assert.match(page, /You are on the free plan\./);
  assert.match(page, /\$15 a month, including tax\. The fourth payment is the last\./);
  assert.equal(page.match(/href="\/full-access"/g).length, 2, 'once under Today and once in the plan section');
  assert.ok(page.indexOf('TODAY') < page.indexOf('You are on the free plan.'));
  assert.ok(page.indexOf('You are on the free plan.') < page.indexOf('Your plan'));
  for (const plan of [summary({ full: true, source: 'stripe' }), summary({ full: true, source: 'founding' }), summary({ canCheckout: false, paymentState: 'pending' })]) {
    assert.doesNotMatch(await dashboardFixture({ offersLive: true, servicing: true, plan }).render(), /You are on the free plan/);
  }
  const paused = await dashboardFixture({ offersLive: false, accessLive: true, servicing: true }).render();
  assert.doesNotMatch(paused, /You are on the free plan|href="\/full-access"/, 'a purchase pause offers nothing to buy');
});

test('a payment that is waiting or needs attention is the first thing on the dashboard', async () => {
  for (const paymentState of ['pending', 'failed', 'action_required', 'stopping']) {
    const page = await dashboardFixture({ offersLive: true, servicing: true, plan: summary({ canCheckout: false, paymentState, canManage: true }) }).render();
    assert.ok(page.indexOf('Your plan') >= 0 && page.indexOf('Your plan') < page.indexOf('TODAY'), paymentState);
    assert.equal(page.match(/>Your plan</g).length, 1, 'the plan is shown once, not in both places');
  }
  for (const plan of [summary(), summary({ full: true, source: 'stripe', paymentState: 'canceled' })]) {
    const page = await dashboardFixture({ offersLive: true, servicing: true, plan }).render();
    assert.ok(page.indexOf('TODAY') < page.indexOf('Your plan'));
  }
});
