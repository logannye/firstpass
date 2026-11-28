// What a buyer reads when full access is offered as a monthly or annual plan
// that renews until it is cancelled: the purchase screen, the plans page, the
// Terms, the privacy policy, the About page and the dashboard.
// All of it is behind the server's BILLING_RENEWING switch
// (lib/billing/runtime.ts). With the switch off these screens are the earlier
// ones, which the tests beside this file hold.
//
// Four things the owner decided are held here by name: the two prices and
// that they renew; that the plans do not carry the further year after a
// sitting that was not passed; that the 14-day refund is the first payment
// only; and that the offer is worded as study blocks with no weekly
// allowance, and the full exam day.
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import * as signedInCopy from '../../lib/site/signed-in-copy.ts';
import { planStandIn } from './viewer-stand-in.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import * as terms from '../../lib/billing/terms.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';
import * as pageMetadataModule from '../../lib/site/page-metadata.ts';
import { llmsText } from '../../lib/site/llms.ts';
import { siteGraph } from '../../lib/site/structured-data.ts';
import { fullAccessOffer } from '../../lib/billing/runtime.ts';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const LocalTime = ({ iso }) => jsx.jsx('time', { dateTime: iso, children: iso });
const empty = () => null;
// What a reader sees: the markup with its tags dropped.
const visible = html => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
const inOrder = (text, phrases) => { let at = -1; for (const phrase of phrases) { const next = text.indexOf(phrase, at + 1); assert.ok(next > at, `"${phrase}" is missing or out of place`); at = next; } };

// The server's switches, set for the length of one check and put back after.
const SWITCH = ['BILLING_RENEWING', 'STRIPE_RENEWING_MONTHLY_PRICE_ID', 'STRIPE_RENEWING_ANNUAL_99_PRICE_ID', 'BILLING_ONE_PAYMENT', 'STRIPE_ONE_PAYMENT_PRICE_ID', 'BILLING_INTEGRATION'];
const ON = { BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: 'price_renewmonthly', STRIPE_RENEWING_ANNUAL_99_PRICE_ID: 'price_renewannual' };
async function withSettings(settings, run) {
  const prior = Object.fromEntries(SWITCH.map(key => [key, process.env[key]]));
  for (const key of SWITCH) delete process.env[key];
  Object.assign(process.env, settings);
  try { return await run(); }
  finally { for (const key of SWITCH) { if (prior[key] === undefined) delete process.env[key]; else process.env[key] = prior[key]; } }
}
const withSwitch = (on, run) => withSettings(on ? ON : {}, run);

function elements(node, kind) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(child => elements(child, kind));
  if (node.type === kind) return [node];
  return (Array.isArray(node.props?.children) ? node.props.children : [node.props?.children]).flatMap(child => elements(child, kind));
}
function actions(component, props, router = { refresh() {} }) {
  const states = []; let cursor = 0;
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL }, '@/lib/billing/terms': terms, '@/lib/site/pricing-copy': pricingCopy,
    'next/navigation': { useRouter: () => router },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } },
  });
  const render = () => { cursor = 0; return module[component](props); };
  return { render, html: () => renderToStaticMarkup(render()), text: () => visible(renderToStaticMarkup(render())),
    buttons: () => elements(render(), 'button'), radios: () => elements(render(), 'input') };
}
async function withNetwork(reply, run) {
  const priorFetch = globalThis.fetch; const priorWindow = globalThis.window;
  const calls = []; const destinations = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return reply(); };
  globalThis.window = { location: { assign: url => destinations.push(url) } };
  try { await run(calls, destinations); }
  finally { globalThis.fetch = priorFetch; if (priorWindow === undefined) delete globalThis.window; else globalThis.window = priorWindow; }
}

// The agreement is the plan chosen, these words and the button under them,
// and RENEWING_TERMS_VERSION in lib/billing/terms.ts is the name the plan's
// record keeps for them. If this test fails because the wording changed, or
// because a price did, give the wording a new version and only then update
// the text here. A new version of THIS wording needs no redeploy of the
// recovery worker (docs/BILLING.md, "Renewing plans").
const AFTER = 'Cancel any time on your dashboard. You are not charged again, and you keep full access to the end of the time you have paid for. ' +
  'Your first payment is refunded in full if you ask within 14 days of it. The refund covers the first payment only, not renewals. ' +
  'Prices are in US dollars. If you choose another currency at checkout, Stripe converts the price at its own rate, which includes a conversion fee, so the total in that currency is not fixed.';
const CHOICES = 'Choose your plan Monthly US$9 a month, tax included Annual US$99 a year, tax included ';
const WORDING = {
  monthly: `${CHOICES}Charged when you buy, then every month until you cancel. Agree and continue to payment ` +
    `By continuing you agree to pay US$9 now and US$9 every month after that until you cancel, and to the terms of use (opens in a new tab). ${AFTER}`,
  annual: `${CHOICES}Charged when you buy, then every year until you cancel. Agree and continue to payment ` +
    `By continuing you agree to pay US$99 now and US$99 every year after that until you cancel, and to the terms of use (opens in a new tab). ${AFTER}`,
};

test('the renewing wording a buyer agrees to is held to its recorded version, for each plan', () => {
  assert.equal(terms.RENEWING_TERMS_VERSION, 'firstpass-renewing-step1-v2');
  const screen = actions('RenewingPurchase');
  assert.equal(screen.text(), WORDING.monthly, 'the monthly plan is the one selected when the screen opens');
  screen.radios()[1].props.onChange();
  assert.equal(screen.text(), WORDING.annual, 'the sentence agreed to changes with the plan chosen');
  screen.radios()[0].props.onChange();
  assert.equal(screen.text(), WORDING.monthly);
  assert.equal(terms.supportedPaymentMandate(terms.RENEWING_TERMS_VERSION), false);
});

test('where the student pays, the screen says what is charged, how often, how to cancel and what is refunded', () => {
  for (const [plan, index] of [['monthly', 0], ['annual', 1]]) {
    const screen = actions('RenewingPurchase');
    screen.radios()[index].props.onChange();
    const text = screen.text(), period = plan === 'monthly' ? 'month' : 'year', usd = plan === 'monthly' ? 9 : 99;
    inOrder(text, [`US$${usd} a ${period}, tax included`, `then every ${period} until you cancel`, 'Agree and continue to payment',
      `agree to pay US$${usd} now and US$${usd} every ${period} after that until you cancel`, 'terms of use',
      'Cancel any time on your dashboard', 'first payment is refunded in full if you ask within 14 days', 'first payment only, not renewals']);
    assert.equal(screen.radios().filter(radio => radio.props.checked).length, 1);
    assert.equal(screen.buttons().length, 1, 'one button, and nothing to tick');
    assert.match(screen.html(), /href="\/terms#paid-plans"/);
    // Nothing the plans do not carry, and nothing of the two earlier purchases.
    assert.doesNotMatch(text, /do not pass|further year|unlimited|730|US\$59|US\$15|fourth|last payment|Nothing more to pay|one payment/i);
  }
});

test('pressing the button agrees to the current wording for the plan chosen and leaves for Stripe Checkout, once', async () => {
  for (const [plan, index] of [['monthly', 0], ['annual', 1]]) {
    const screen = actions('RenewingPurchase');
    screen.radios()[index].props.onChange();
    await withNetwork(() => new Response(JSON.stringify({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' }), { status: 200 }), async (calls, destinations) => {
      await screen.buttons()[0].props.onClick();
      await screen.buttons()[0].props.onClick();
      assert.deepEqual(calls.map(c => [c.url, c.init.method, JSON.parse(c.init.body)]),
        [['/api/billing/renewing', 'POST', { termsAccepted: true, termsVersion: 'firstpass-renewing-step1-v2', plan }]], 'the screen sends no price: the server charges its own');
      assert.deepEqual(destinations, ['https://checkout.stripe.com/c/pay/cs_test_1']);
      assert.equal(screen.buttons()[0].props.disabled, true, 'held until the browser has left');
    });
  }
  // A payment already made is not asked for again, and nothing leaves for anywhere but Stripe.
  const settled = actions('RenewingPurchase');
  await withNetwork(() => new Response(JSON.stringify({ settled: true }), { status: 200 }), async (_calls, destinations) => {
    await settled.buttons()[0].props.onClick();
    assert.deepEqual(destinations, ['/dashboard#your-plan']);
  });
  for (const url of ['http://checkout.stripe.com/c/pay/x', 'https://checkout.stripe.com.example.test/x', 'https://billing.stripe.com/p/x', 'javascript:alert(1)']) {
    const screen = actions('RenewingPurchase');
    await withNetwork(() => new Response(JSON.stringify({ url }), { status: 200 }), async (_calls, destinations) => {
      await screen.buttons()[0].props.onClick();
      assert.deepEqual(destinations, [], url);
      assert.match(screen.html(), /Payment settings are unavailable/);
    });
  }
  const refused = actions('RenewingPurchase');
  await withNetwork(() => new Response(JSON.stringify({ error: 'Checkout could not be opened.' }), { status: 503 }), async () => {
    await refused.buttons()[0].props.onClick();
    assert.ok(refused.text().includes('Checkout could not be opened. Contact support'));
    assert.equal(refused.buttons()[0].props.disabled, false, 'and it can be tried again');
  });
});

test('cancelling renewal is one button and one confirmation on the site itself, and says what is kept', async () => {
  let refreshes = 0;
  const screen = actions('CancelRenewal', undefined, { refresh() { refreshes++; } });
  assert.equal(screen.text(), 'Cancel renewal');
  await withNetwork(() => new Response(JSON.stringify({ stopped: true, endsAt: '2026-12-17T00:00:00.000Z' }), { status: 200 }), async (calls, destinations) => {
    screen.buttons()[0].props.onClick();
    assert.deepEqual(calls, [], 'nothing is cancelled before it is confirmed');
    inOrder(screen.text(), ['Cancel renewal? You are not charged again. You keep full access to the end of the time you have paid for', 'Yes, cancel renewal', 'Go back']);
    await screen.buttons()[0].props.onClick();
    assert.deepEqual(calls.map(c => [c.url, c.init.method, c.init.body]), [['/api/billing/renewing/cancel', 'POST', undefined]]);
    assert.deepEqual(destinations, [], 'cancelling never leaves for another site');
    assert.equal(refreshes, 1);
    assert.equal(screen.text(), 'Your renewal is cancelled. You will not be charged again.');
  });
  // Not confirmed by the server: never reported as cancelled.
  for (const reply of [() => new Response(JSON.stringify({}), { status: 200 }), () => new Response(JSON.stringify({ error: 'We could not confirm that your renewal is cancelled.' }), { status: 503 })]) {
    const failed = actions('CancelRenewal');
    await withNetwork(reply, async () => {
      failed.buttons()[0].props.onClick();
      await failed.buttons()[0].props.onClick();
      assert.match(failed.text(), /We could not confirm that your renewal is cancelled/);
      assert.doesNotMatch(failed.text(), /Your renewal is cancelled\./);
    });
  }
  const back = actions('CancelRenewal');
  back.buttons()[0].props.onClick(); back.buttons()[1].props.onClick();
  assert.equal(back.text(), 'Cancel renewal');
});

test('the status check for a renewing plan asks its own route', async () => {
  const screen = actions('ConfirmPayment', { kind: 'renewing' });
  await withNetwork(() => new Response(JSON.stringify({ settled: true }), { status: 200 }), async (calls, destinations) => {
    await screen.buttons()[0].props.onClick();
    assert.deepEqual(calls.map(c => c.url), ['/api/billing/renewing/confirm']); assert.deepEqual(destinations, []);
  });
  const once = actions('ConfirmPayment');
  await withNetwork(() => new Response(JSON.stringify({ settled: true }), { status: 200 }), async calls => {
    await once.buttons()[0].props.onClick();
    assert.deepEqual(calls.map(c => c.url), ['/api/billing/one-payment/confirm'], 'the one-payment check is the one it was');
  });
});

const summary = (changes = {}) => ({ full: false, until: null, paymentsLeft: 4, source: null, canManage: false, paymentState: null, initialInvoiceDelay: false,
  canCheckout: !changes.full, canRecover: false, canStop: false, weekly: { served: 0, left: 100 }, ...changes });
async function purchasePage(plan) {
  const AuthShell = ({ title, lead, footer, children }) => jsx.jsxs('main', { children: [jsx.jsx('h1', { children: title }), jsx.jsx('p', { children: lead }), children, jsx.jsx('footer', { children: footer })] });
  const module = loadTypeScript(new URL('../../app/full-access/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    'next/navigation': { notFound() { throw new Error('not found'); }, redirect(to) { throw new Error(`redirect ${to}`); } },
    '@/components/site/AuthShell': { AuthShell }, '@/lib/site/pricing-copy': pricingCopy,
    '@/app/dashboard/PlanActions': {
      FullAccessPurchase: ({ paymentsLeft }) => jsx.jsx('div', { 'data-purchase': 'monthly', 'data-left': String(paymentsLeft) }),
      OnePaymentPurchase: props => jsx.jsx('div', { 'data-purchase': 'one-payment', 'data-props': JSON.stringify(props) }),
      RenewingPurchase: props => jsx.jsx('div', { 'data-purchase': 'renewing', 'data-props': JSON.stringify(props) }),
    },
    '@/lib/billing/membership': { planFor: async () => plan }, '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => true },
    '@/lib/exam/db': { serviceClient: () => ({}) }, '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } }) },
  });
  try { return renderToStaticMarkup(await module.default()); } catch (error) { return error.message; }
}

test('the purchase page shows the purchase the account\'s plan carries, in the words chosen for the offer', async () => {
  for (const on of [true, false]) {
    await withSwitch(on, async () => {
      const renewing = await purchasePage(summary({ offer: 'renewing' }));
      assert.match(renewing, /data-purchase="renewing" data-props="\{\}"/, 'the page hands the screen no price');
      assert.ok(visible(renewing).includes('Practice from the same bank of 8,000 original Step 1 questions with no weekly limit. Rehearse the eight-hour exam and review your results by block and subject.'));
      assert.doesNotMatch(renewing, /data-purchase="(monthly|one-payment)"/);
      // An account part-way through an earlier monthly purchase keeps it.
      assert.match(await purchasePage(summary({ offer: 'capped', paymentsLeft: 3 })), /data-purchase="monthly" data-left="3"/);
      assert.match(await purchasePage(summary({ offer: 'one_payment' })), /data-purchase="one-payment"/);
      assert.match(await purchasePage(summary({ offer: 'renewing', canCheckout: false, canResumeCheckout: true, paymentState: 'pending' })), /data-purchase="renewing"/);
      for (const plan of [summary({ offer: 'renewing', full: true }), summary({ offer: 'renewing', canCheckout: false }), null]) {
        assert.equal(await purchasePage(plan), 'redirect /dashboard#your-plan');
      }
    });
  }
});

function pricingModule() {
  return loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('unexpected 404'); } },
    '@/lib/billing/runtime': { annualReferralOffered: () => false, billingOffersLive: () => true }, '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: '', buttonQuiet: '' },
    '@/components/site/Wordmark': { Mark: () => null }, '@/lib/site/signed-in-copy': signedInCopy, './PlanHeld': planStandIn(),
  });
}
const pricingPage = () => renderToStaticMarkup(jsx.jsx(pricingModule().default, {}));
function legalPage(path, { offers = true, servicing = true } = {}) {
  const LegalPage = ({ sections }) => jsx.jsx('main', { children: sections.map(s => jsx.jsx('section', { id: s.id, children: s.body }, s.id)) });
  const module = loadTypeScript(new URL(`../../app/${path}/page.tsx`, import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { annualReferralOffered: () => false, billingOffersLive: () => offers, serviceConfigured: () => servicing },
    '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/components/site/Legal': { LegalPage, ContactEmail: () => LEGAL.contactEmail, Operator: () => LEGAL.operator },
  });
  return renderToStaticMarkup(jsx.jsx(module.default, {}));
}
const section = (html, id) => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf('</section>', html.indexOf(`<section id="${id}"`)));

test('with the switch on the plans page states both prices, that they renew, how to cancel and the first-payment refund', async () => {
  await withSwitch(true, () => {
    const html = pricingPage(); const page = visible(html);
    inOrder(page, [
      '8,000 original Step 1 practice questions.', '100 questions a week for free', 'a pixel-matched recreation of the 2026 USMLE Step 1 exam screen', 'Create a free account',
      'US$9 a month, or US$99 a year. Tax included.',
      'Your plan renews each month or each year until you cancel. Cancel any time on your dashboard.',
      'Get full access', 'Your first payment is refunded in full if you ask within 14 days of it. The refund covers the first payment only, not renewals.',
      'Study blocks with no weekly allowance.', 'The full exam day and a report when it is over.',
      'Renewal and cancelling',
      'A new monthly plan is US$9 when you buy and US$9 each month after that. An annual plan is US$99 when you buy and US$99 each year after that. Each renews until you cancel.',
      'Cancel any time with Cancel renewal on your dashboard. You are not charged again, and you keep full access to the end of the month or year you have paid for.',
      'Reports for days you have already sat stay yours',
      'A full refund of your first payment within 14 days',
      'Ask within 14 days of your first payment and we refund it in full. Your plan and the full access it bought end when it is refunded. The refund covers the first payment only: a renewal payment is not refunded.',
      'Fee assistance', 'How the weekly allowance is counted', 'Founding members',
    ]);
    // The further year is not part of these plans, and is not offered beside them.
    assert.doesNotMatch(page, /do not pass|further year|More time if you sit|promise/i);
    // Nor is anything of the two earlier purchases, or a word the owner set aside.
    assert.doesNotMatch(page, /US\$59|US\$15|US\$60|730|fourth|one payment|payment count|toward the last one|Stop future payments|unlimited/i);
    assert.equal(html.match(/<details/g).length, 5, 'every other heading keeps its place');
    assert.equal(html.match(/href="\/full-access"/g).length, 1); assert.match(html, /href="\/terms#paid-plans"/);
    const metadata = pricingCopy.plansDescription(pricingCopy.shownOffer());
    assert.equal(metadata, '8,000 original USMLE Step 1 questions on a pixel-matched exam screen. Get 100 a week free. US$9 a month, or US$99 a year. Tax included.');
    assert.ok(metadata.length <= 160, 'a search result cuts the line near 160 characters');
  });
});

test('with the switch on the Terms state the price, the renewal, how to cancel and the refund, then each earlier purchase under its own heading', async () => {
  await withSwitch(true, () => {
    const paid = visible(section(legalPage('terms'), 'paid-plans'));
    inOrder(paid, [
      'These terms apply when you buy full access.',
      'Monthly and annual plans',
      'For a new plan, full access is US$9 a month or US$99 a year, including tax. You choose the plan when you buy.',
      'Your plan renews automatically. The first payment is taken when you buy. Your payment method is charged the price you agreed to each month or year until you cancel. If you subscribed at US$89 a year, your annual renewal stays at US$89 until you cancel.',
      'Stripe may offer payment in another currency.',
      'Cancel any time with the Cancel renewal button on your dashboard. Cancelling stops every future charge. You keep full access to the end of the month or year you have already paid for.',
      'If you cannot sign in, write to support@firstpassmd.com and we will cancel it for you.',
      'If a renewal payment does not go through, the plan does not renew, and full access ends with the time you have paid for.',
      'We refund your first payment in full if you ask within 14 days of it',
      'The refund applies to the first payment only. A renewal payment is not refunded unless the law requires it.',
      'If a payment is refunded in full, or disputed with your bank or card issuer, the full access it bought ends and the plan is cancelled.',
      'No new plan starts automatically.',
      'Earlier purchases', 'A purchase made in either way keeps the terms under its heading below.',
      'Earlier purchase: one payment', 'Full access was sold as one payment of US$59, including tax, for 730 days of full access from that payment.',
      'Earlier purchase: monthly payments with a last payment', 'Full access was sold at US$15 a month, including tax, with the fourth payment the last in that purchase.',
      'The maximum FirstPass price for a complete purchase of this kind is US$60.',
      'Both earlier purchases', 'We refund any payment of an earlier purchase in full if you ask within 14 days of it',
      'If you paid for an earlier purchase in full, by the one payment or by every monthly payment, sit Step 1 and do not pass',
      'This applies to those two earlier purchases only.',
      'Every purchase', 'Stripe is the merchant of record', 'A report for an exam day you have sat stays yours',
    ]);
    // The further year is stated once, under the earlier purchases, and never
    // among the terms of a monthly or annual plan.
    const plans = paid.slice(paid.indexOf('Monthly and annual plans'), paid.indexOf('Earlier purchases'));
    assert.doesNotMatch(plans, /do not pass|further year|not a promise|US\$59|US\$15|730|fourth/i);
    assert.equal(paid.match(/further year/g).length, 1);
    // No sentence still offers an earlier purchase as what full access "is".
    assert.doesNotMatch(paid, /Full access is one payment|Full access is US\$15/);
  });
});

test('the renewing figures on every screen come from lib/site/legal.ts', () => {
  assert.deepEqual([LEGAL.payments.monthlyUsd, LEGAL.payments.annualUsd, LEGAL.payments.refundDays], [9, 99, 14]);
  assert.deepEqual([terms.RENEWING_PLANS.monthly.usd, terms.RENEWING_PLANS.annual.usd], [LEGAL.payments.monthlyUsd, LEGAL.payments.annualUsd]);
  for (const file of ['app/pricing/page.tsx', 'app/terms/page.tsx', 'app/dashboard/PlanActions.tsx', 'app/dashboard/Plan.tsx', 'app/about/page.tsx',
    'app/full-access/page.tsx', 'lib/site/pricing-copy.ts', 'lib/site/structured-data.ts', 'lib/site/llms.ts', 'lib/billing/renewing.ts', 'app/api/billing/renewing/route.ts']) {
    assert.doesNotMatch(read(file).replace(/\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, ''), /US\$\s?(9|89|99)\b|\b(900|8900|9900)\b/, `${file} types a renewing price of its own`);
  }
});

test('the privacy policy says what is kept for a renewing plan, and still for a one-payment purchase made before it', async () => {
  const added = /For a monthly or annual plan, the references are to that plan, to each of its payments, to whether a payment was refunded or disputed, and to when the plan renews or ends\./;
  await withSwitch(true, () => {
    for (const mode of [{ offers: true, servicing: true }, { offers: false, servicing: true }]) {
      const who = visible(section(legalPage('privacy', mode), 'who-handles-it'));
      assert.match(who, added);
      assert.match(who, /For a purchase made by one payment, the references are to that purchase/);
    }
  });
  await withSwitch(false, () => { assert.doesNotMatch(visible(legalPage('privacy')), added); });
});

test('before any paid plan is on sale the switch changes neither legal page', async () => {
  for (const path of ['terms', 'privacy']) {
    const off = await withSwitch(false, () => legalPage(path, { offers: false, servicing: false }));
    const on = await withSwitch(true, () => legalPage(path, { offers: false, servicing: false }));
    assert.equal(on, off, path);
  }
});

function planModule() {
  const PlanAction = ({ action, children }) => jsx.jsx('button', { 'data-action': action, children });
  return loadTypeScript(new URL('../../app/dashboard/Plan.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, '@/components/site/LocalTime': { LocalTime }, '@/lib/site/legal': { LEGAL },
    '@/lib/site/pricing-copy': pricingCopy, './PlanActions': { PlanAction, RefreshPlan: () => jsx.jsx('button', { children: 'Check payment status' }),
      ConfirmPayment: ({ kind = 'one-payment' } = {}) => jsx.jsx('button', { 'data-confirm': kind, children: 'Check payment status' }),
      CancelRenewal: () => jsx.jsx('button', { 'data-cancel-renewal': true, children: 'Cancel renewal' }) },
  });
}
const panel = plan => renderToStaticMarkup(jsx.jsx(planModule().Plan, { plan, offersLive: true, canService: true }));
const RENEWS = '2026-12-17T00:00:00.000Z', UNTIL = '2026-12-18T00:00:00.000Z';
const held = (renewing = {}, changes = {}) => summary({ full: true, until: UNTIL, source: 'renewing', offer: 'renewing', canManage: true, canCheckout: false, canCancelRenewal: true,
  renewing: { plan: 'monthly', amountUsd: 9, renewsAt: RENEWS, endsAt: null, unpaid: false, ...renewing }, ...changes });

test('the dashboard says when a plan renews and at what price, and offers the way to cancel', () => {
  const monthly = visible(panel(held()));
  inOrder(monthly, ['Full access', `Your monthly plan renews on ${RENEWS} at US$9, and each month after that until you cancel. Cancel renewal before then and you are not charged again.`,
    'Manage payment', 'Cancel renewal']);
  assert.doesNotMatch(monthly, /Full access until|Get full access|Stop future payments|payments? left|You paid once|do not pass|promise/);
  for (const amountUsd of [89, 99]) {
    const annual = visible(panel(held({ plan: 'annual', amountUsd })));
    assert.ok(annual.includes(`Your annual plan renews on ${RENEWS} at US$${amountUsd}, and each year after that until you cancel.`));
  }
});

test('a cancelled plan says it will not be charged again and until when access runs, with nothing left to cancel', () => {
  const html = panel(held({ renewsAt: null, endsAt: RENEWS }, { canCancelRenewal: false }));
  inOrder(visible(html), ['Full access', `Full access until ${UNTIL}`, 'Your renewal is cancelled. You will not be charged again.']);
  assert.doesNotMatch(html, /data-cancel-renewal|renews on/);
});

test('a renewal that did not go through is said plainly, with the check that records a payment made since', () => {
  const html = panel(held({ unpaid: true }, { full: false, until: null, source: null, renewingCheck: true }));
  inOrder(visible(html), ['Free', 'Your renewal payment did not go through, so your plan has not renewed. Choose Manage payment to check your card. If you have paid since, check your payment status.',
    'Check payment status', 'questions left in your rolling weekly allowance', 'Manage payment', 'Cancel renewal']);
  assert.equal(html.split('data-confirm="renewing"').length - 1, 1);
  assert.doesNotMatch(visible(html), /renews on|Get full access/);
});

test('a renewing page that is pending, or was opened earlier, uses the check that confirms a payment', () => {
  const pending = panel(summary({ offer: 'renewing', paymentState: 'pending', canCheckout: false, canResumeCheckout: true, renewingCheck: true }));
  inOrder(visible(pending), ['Payment pending', 'We are waiting for payment confirmation. Full access starts after a successful payment.', 'Continue to payment']);
  assert.equal(pending.split('data-confirm="renewing"').length - 1, 1);
  const later = panel(summary({ offer: 'renewing', renewingCheck: true }));
  assert.ok(visible(later).includes('You opened a payment page earlier. If you paid on it, check your payment status and your plan will show here. You do not need to pay again.'));
  assert.equal(later.split('data-confirm="renewing"').length - 1, 1);
  for (const quiet of [summary({ offer: 'renewing' }), held()]) assert.ok(!panel(quiet).includes('data-confirm'));
});

test('a free account is shown the offer in the words chosen for it, at the price it would pay', () => {
  const { FullAccessPrompt } = planModule();
  const prompt = offer => visible(renderToStaticMarkup(jsx.jsx(FullAccessPrompt, { offer })));
  assert.equal(prompt('renewing'), 'You are on the free plan. You can practice 100 questions a week. Full access lifts that limit and adds the eight-hour Step 1 rehearsal with a report by block and subject. US$9 a month, or US$99 a year. Tax included. Get full access See the plans');
  assert.ok(prompt('one_payment').includes('One payment of US$59, including tax, for 730 days of full access.'));
  assert.ok(prompt(undefined).includes('US$15 a month, including tax. The fourth payment is the last.'));
});

test('search engines and assistants are given the renewing prices while they are on sale', () => {
  const llms = llmsText('https://firstpassmd.com', 'renewing');
  assert.ok(llms.includes('- [Plans](https://firstpassmd.com/pricing): US$9 a month, or US$99 a year. Tax included.'));
  assert.doesNotMatch(llmsText('https://firstpassmd.com', 'none'), /US\$/);
  const app = siteGraph('https://firstpassmd.com', 'renewing')['@graph'].find(node => node.offers);
  assert.deepEqual(app.offers.map(offer => [offer.name, offer.price ?? offer.priceSpecification.price, offer.priceSpecification?.unitCode]),
    [['Free', '0', undefined], ['Full access, monthly', '9', 'MON'], ['Full access, annual', '99', 'ANN']]);
  for (const offer of app.offers.slice(1)) {
    assert.equal(offer.priceSpecification.priceCurrency, 'USD');
    assert.match(offer.description, /Renews until cancelled\.$/);
  }
});

test('with the switch off, or half set, none of the renewing wording is shown anywhere', async () => {
  const wording = /US\$9\b|US\$99|renew|Monthly and annual|Earlier purchase|Cancel renewal|first payment only/i;
  const halfSet = [{}, { BILLING_RENEWING: '1' }, { ...ON, BILLING_RENEWING: 'true' }, { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: '' },
    { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: ON.STRIPE_RENEWING_MONTHLY_PRICE_ID }, { ...ON, BILLING_INTEGRATION: 'standard' }];
  for (const settings of halfSet) {
    await withSettings(settings, () => {
      assert.equal(pricingCopy.shownOffer(), 'capped', JSON.stringify(settings));
      for (const page of [pricingPage(), section(legalPage('terms'), 'paid-plans'), legalPage('privacy'), panel(summary()),
        renderToStaticMarkup(jsx.jsx(planModule().FullAccessPrompt, {}))]) {
        // The earlier monthly terms say "renews each month until then" of their own purchase.
        assert.doesNotMatch(visible(page).replace('The plan renews each month until then, charged to your payment method.', ''), wording, JSON.stringify(settings));
      }
    });
  }
  // With the one-payment switch on and this one off, the offer is one payment, as it was.
  await withSettings({ BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: 'price_onepayment' }, () => {
    assert.equal(pricingCopy.shownOffer(), 'one_payment');
    assert.match(visible(pricingPage()), /One payment of US\$59/);
  });
});

// docs/POSITIONING.md and the site's voice: calm, plain, second person. No
// exclamation marks, no urgency, no rank among other products, no promise of
// a result, and no count of questions.
test('the renewing copy keeps the site\'s voice and states no size for the bank', async () => {
  await withSwitch(true, () => {
    const paid = visible(section(legalPage('terms'), 'paid-plans'));
    const copy = [
      ...['renewingPriceSentence', 'renewingAccessSentence', 'renewingRefundLine', 'renewingCancelLine', 'renewingReassuranceLine'].map(name => pricingCopy[name]()),
      ...['monthly', 'annual'].flatMap(plan => ['renewingPlanName', 'renewingPriceLine', 'renewingRenewalLine', 'renewingAgreementLine'].map(name => pricingCopy[name](plan))),
      WORDING.monthly, WORDING.annual, visible(pricingPage()), paid.slice(paid.indexOf('Monthly and annual plans'), paid.indexOf('Earlier purchases')),
      visible(panel(held())), visible(panel(held({ unpaid: true }))), visible(panel(held({ renewsAt: null, endsAt: RENEWS }))),
      actions('CancelRenewal').text(),
    ];
    const banned = [
      [/!/, 'an exclamation mark'],
      [/\bguarantee|\bpass rates?\b|\bhigher score\b|\bscore (boost|increase)\b|\bimprove your score\b|\bpredicted score\b/i, 'a result'],
      [/#1\b|(?<![-\w])(best|only|leading)(?![-\w])|\bmost (accurate|realistic)\b/i, 'a rank among other products'],
      [/\bbeta\b|\bhurry\b|\blimited\b|\blast chance\b|\bact now\b|\btoday\b|\bsoon\b|\bdon.t miss\b|\boffer ends\b|\bsave\b|\bdiscount\b|\bdeal\b|\bcheap|\baffordable\b/i, 'urgency or a sale'],
      [/\b\d{3,}\s+(original\s+)?(questions|items|images)\b|\bstudents (use|trust|love)\b|\bthousands?\b|\bhundreds?\b|\bunlimited\b/i, 'a count, praise or a word the owner set aside'],
      [/\bsimulat\w*|\bmock\b|\bquiz(zes)?\b|\btest day\b/i, 'a word firstpass does not use here'],
    ];
    for (const text of copy) {
      assert.ok(text.length > 5, 'a piece of the renewing copy is missing');
      // The plans page has one allowance figure, as it always has, and "first
      // payment only" is the refund's own scope, not a rank.
      const checked = text.replace(/100 questions a week/g, '').replace(/first payment only/g, '');
      for (const [pattern, what] of banned) assert.doesNotMatch(checked, pattern, `the renewing copy has ${what}: ${text.slice(0, 80)}`);
    }
  });
});

// A browser has no server settings, so the screen a buyer agrees on is told
// its offer by the page and never looks the switch up itself.
test('only the public pages read the switch, and the agreement is sent from one place', async () => {
  await withSwitch(true, () => { assert.equal(pricingCopy.shownOffer(), fullAccessOffer()); assert.equal(pricingCopy.shownOffer(), 'renewing'); });
  for (const file of ['app/dashboard/PlanActions.tsx', 'app/dashboard/Plan.tsx', 'app/dashboard/(overview)/page.tsx', 'app/full-access/page.tsx']) {
    assert.doesNotMatch(read(file), /shownOffer|process\.env|fullAccessOffer|renewingOffered/, `${file} decides the offer for itself`);
  }
  assert.match(read('app/full-access/page.tsx'), /plan\.offer === 'renewing' \? <RenewingPurchase \/>/);
  assert.equal(read('app/dashboard/PlanActions.tsx').match(/termsVersion: RENEWING_TERMS_VERSION/g)?.length, 1);
  // A client file must not pull the site's server chrome in with it.
  assert.doesNotMatch(read('app/dashboard/PlanActions.tsx'), /SiteChrome/);
  assert.match(read('package.json'), /"test:unit": "BILLING_ONE_PAYMENT= BILLING_RENEWING= node /);
});

test('referred purchase starts on annual and sends the invitation and US payout acknowledgment, never a discount', async () => {
  const referralCode = '3a730d5c-6690-41cd-9185-6641a3ed2f9a';
  const screen = actions('RenewingPurchase', { referralCode });
  assert.equal(screen.radios().length, 1);
  assert.equal(screen.radios()[0].props.value, 'annual');
  assert.match(screen.text(), /US\$99 a year/);
  assert.match(screen.text(), /PayPal or Venmo/);
  await withNetwork(() => Response.json({ error: 'This referral is unavailable.' }, { status: 409 }), async (calls, destinations) => {
    await screen.buttons()[0].props.onClick();
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      termsAccepted: true, termsVersion: terms.RENEWING_TERMS_VERSION, plan: 'annual', referralCode, usReferralEligible: true,
    });
    assert.deepEqual(destinations, []);
    assert.match(screen.text(), /This referral is unavailable/);
  });
});
