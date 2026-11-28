// What a buyer reads when full access is offered as one payment: the purchase
// screen, the plans page, the Terms, the privacy policy and the dashboard.
// All of it is behind the server's BILLING_ONE_PAYMENT switch
// (lib/billing/runtime.ts). With the switch off these screens are the monthly
// ones, which the tests beside this file hold and which were not changed.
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
import { fullAccessOffer } from '../../lib/billing/runtime.ts';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const Link = ({ children, ...props }) => jsx.jsx('a', { ...props, children });
const LocalTime = ({ iso }) => jsx.jsx('time', { dateTime: iso, children: iso });
const empty = () => null;
// What a reader sees: the markup with its tags dropped.
const visible = html => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();

// The server's switch, set for the length of one check and put back after, so
// nothing here depends on the settings of the machine it runs on.
const SWITCH = ['BILLING_ONE_PAYMENT', 'STRIPE_ONE_PAYMENT_PRICE_ID', 'BILLING_INTEGRATION'];
async function withSwitch(on, run) {
  const prior = Object.fromEntries(SWITCH.map(key => [key, process.env[key]]));
  for (const key of SWITCH) delete process.env[key];
  if (on) { process.env.BILLING_ONE_PAYMENT = '1'; process.env.STRIPE_ONE_PAYMENT_PRICE_ID = 'price_onepayment'; }
  try { return await run(); }
  finally { for (const key of SWITCH) { if (prior[key] === undefined) delete process.env[key]; else process.env[key] = prior[key]; } }
}

function elements(node, kind) {
  if (!node || typeof node !== 'object') return [];
  if (node.type === kind) return [node];
  return (Array.isArray(node.props?.children) ? node.props.children : [node.props?.children]).flatMap(child => elements(child, kind));
}
// The one screen where the purchase is agreed to (/full-access).
function purchaseFixture(component = 'OnePaymentPurchase', props = undefined) {
  const states = []; let cursor = 0;
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL }, '@/lib/billing/terms': terms, '@/lib/site/pricing-copy': pricingCopy,
    'next/navigation': { useRouter: () => ({ refresh() {} }) },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } },
  });
  const render = () => { cursor = 0; return module[component](props); };
  return { render, html: () => renderToStaticMarkup(render()), text: () => visible(renderToStaticMarkup(render())), button: () => elements(render(), 'button')[0] };
}
async function withNetwork(reply, run) {
  const priorFetch = globalThis.fetch; const priorWindow = globalThis.window;
  const calls = []; const destinations = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return reply(); };
  globalThis.window = { location: { assign: url => destinations.push(url) } };
  try { await run(calls, destinations); }
  finally { globalThis.fetch = priorFetch; if (priorWindow === undefined) delete globalThis.window; else globalThis.window = priorWindow; }
}

// The agreement is these words and the button under them, and
// ONE_PAYMENT_TERMS_VERSION in lib/billing/terms.ts is the name the purchase
// record keeps for them. If this test fails because the wording changed, or
// because the amount or the number of days did, give the wording a new
// version and only then update the text here. A new version of THIS wording
// needs no redeploy of the recovery worker (docs/BILLING.md, "One-payment
// purchase"); the monthly mandate's does.
const WORDING = 'Price US$59, tax included What you get Two years of full access (730 days). Nothing more to pay. Agree and continue to payment ' +
  'By continuing you agree to one payment of US$59 and to the terms of use (opens in a new tab). ' +
  'The payment is refunded in full if you ask within 14 days of it. Prices are in US dollars. If you choose another currency at checkout, Stripe converts the price at its own rate, which includes a conversion fee, so the total in that currency is not fixed.';

test('the one-payment wording a buyer agrees to is held to its recorded version', () => {
  assert.equal(terms.ONE_PAYMENT_TERMS_VERSION, 'firstpass-one-payment-step1-v1');
  assert.equal(purchaseFixture().text(), WORDING);
  assert.equal(terms.supportedPaymentMandate(terms.ONE_PAYMENT_TERMS_VERSION), false, 'it is not a monthly mandate, so the recovery worker never has to know it');
});

test('the one-payment screen is the price, what it buys, one button and three sentences: nothing is counted, capped or stopped', async () => {
  const f = purchaseFixture();
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    assert.equal(elements(f.render(), 'dt').length, 2, 'the price and what it buys');
    assert.equal(elements(f.render(), 'button').length, 1);
    assert.deepEqual(elements(f.render(), 'input'), [], 'nothing to tick');
    assert.equal(f.button().props.children, 'Agree and continue to payment');
    assert.match(f.html(), /href="\/terms#paid-plans"/);
    assert.equal(calls.length, 0, 'showing the terms asks the server for nothing');
  });
  assert.doesNotMatch(f.text(), /month|at most|in all|\bleft\b|\bcap\b|\bstop/i);
  // Shorter than the monthly screen it stands in for, in rows and in words.
  const monthly = purchaseFixture('FullAccessPurchase', { paymentsLeft: LEGAL.payments.paymentsToCap });
  assert.equal(elements(monthly.render(), 'dt').length, 3);
  assert.ok(f.text().length < monthly.text().length, `the one-payment screen is ${f.text().length} characters and the monthly one ${monthly.text().length}`);
});

test('pressing the button agrees to the current wording and leaves for Stripe Checkout, once', async () => {
  const f = purchaseFixture();
  let release; const held = new Promise(resolve => { release = resolve; });
  await withNetwork(async () => { await held; return Response.json({ url: 'https://checkout.stripe.com/c/owned' }); }, async (calls, destinations) => {
    const first = f.button().props.onClick();
    const second = f.button().props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls.length, 1, 'a second press while the first is in flight sends nothing more');
    release(); await Promise.all([first, second]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/billing/one-payment'); assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    // The page sends its agreement and nothing else: no amount, no days and
    // no payment count. The server charges its own price.
    assert.deepEqual(JSON.parse(calls[0].init.body), { termsAccepted: true, termsVersion: terms.ONE_PAYMENT_TERMS_VERSION });
    assert.deepEqual(destinations, ['https://checkout.stripe.com/c/owned']);
    assert.equal(f.button().props.disabled, true, 'the button stays held while the browser leaves for Stripe');
    assert.equal(f.button().props.children, 'Opening secure payment…');
  });
});

test('a payment already made is not asked for again: the buyer goes to their dashboard', async () => {
  const f = purchaseFixture();
  await withNetwork(() => Response.json({ settled: true }), async (_calls, destinations) => {
    await f.button().props.onClick();
    assert.deepEqual(destinations, ['/dashboard#your-plan']);
    assert.doesNotMatch(f.html(), /role="alert"/);
  });
  // Only the server's own `true` counts, and a page address beside it is ignored.
  for (const reply of [{ settled: 'true' }, { settled: 1 }, { settled: false }, {}]) {
    const g = purchaseFixture();
    await withNetwork(() => Response.json(reply), async (_calls, destinations) => {
      await g.button().props.onClick();
      assert.deepEqual(destinations, [], JSON.stringify(reply)); assert.match(g.html(), /role="alert"/);
    });
  }
  const both = purchaseFixture();
  await withNetwork(() => Response.json({ settled: true, url: 'https://evil.example/c' }), async (_calls, destinations) => {
    await both.button().props.onClick(); assert.deepEqual(destinations, ['/dashboard#your-plan']);
  });
});

test('the one-payment purchase goes nowhere but Stripe Checkout over HTTPS', async () => {
  for (const url of ['https://evil.example/c', 'https://checkout.stripe.com.evil.example/c', 'https://user@checkout.stripe.com/c', 'https://checkout.stripe.com:444/c', 'http://checkout.stripe.com/c', 'javascript:alert(1)', 'https://invoice.stripe.com/i/owned', 'https://billing.stripe.com/p/session/owned', '/dashboard', 'not a url', 7]) {
    const f = purchaseFixture();
    await withNetwork(() => Response.json({ url }), async (_calls, destinations) => {
      await f.button().props.onClick(); assert.deepEqual(destinations, [], String(url));
      assert.match(f.html(), /role="alert"/); assert.match(f.html(), /Contact support/);
      assert.doesNotMatch(f.html(), /Invalid URL/);
      assert.equal(f.button().props.disabled, false);
    });
  }
});

test('a refusal is shown in the server\'s own words, with a way to reach support, and can be tried again', async () => {
  const f = purchaseFixture();
  await withNetwork(() => Response.json({ error: 'Checkout could not be opened. Check your payment status before trying again.' }, { status: 503 }), async (_calls, destinations) => {
    await f.button().props.onClick();
    assert.deepEqual(destinations, []);
    assert.match(f.html(), /role="alert"/); assert.match(f.html(), /Checkout could not be opened/);
    assert.match(f.html(), new RegExp(`mailto:${LEGAL.contactEmail}`));
    assert.equal(f.button().props.disabled, false);
    assert.equal(f.button().props.children, 'Agree and continue to payment');
  });
  const missing = purchaseFixture();
  await withNetwork(() => new Response(null, { status: 404 }), async (_calls, destinations) => {
    await missing.button().props.onClick();
    assert.deepEqual(destinations, []); assert.match(missing.html(), /Payment settings are unavailable/);
  });
});

// /full-access. The account's plan says which purchase it is offered
// (planFor): one payment while the switch is on, unless a monthly purchase of
// its own is under way. The page shows what the plan says and decides nothing.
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
    },
    '@/lib/billing/membership': { planFor: async () => plan }, '@/lib/billing/runtime': { billingLive: () => true, billingOffersLive: () => true },
    '@/lib/exam/db': { serviceClient: () => ({}) }, '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) } }) },
  });
  try { return renderToStaticMarkup(await module.default()); } catch (error) { return error.message; }
}

test('the purchase page shows the purchase the account\'s plan carries, whatever the switch says', async () => {
  for (const on of [true, false]) {
    await withSwitch(on, async () => {
      const one = await purchasePage(summary({ offer: 'one_payment' }));
      assert.match(one, /data-purchase="one-payment" data-props="\{\}"/, 'the page hands the screen no price and no number of days');
      assert.doesNotMatch(one, /data-purchase="monthly"/);
      // An account part-way through a monthly purchase keeps that purchase.
      const monthly = await purchasePage(summary({ offer: 'capped', paymentsLeft: 3 }));
      assert.match(monthly, /data-purchase="monthly" data-left="3"/); assert.doesNotMatch(monthly, /one-payment/);
      assert.match(await purchasePage(summary()), /data-purchase="monthly" data-left="4"/, 'a plan that names no offer is the monthly one');
      // A page that was opened and not paid on can be gone back to.
      assert.match(await purchasePage(summary({ offer: 'one_payment', canCheckout: false, canResumeCheckout: true, paymentState: 'pending' })), /data-purchase="one-payment"/);
      // Anything else is the dashboard's to explain, as before.
      for (const plan of [summary({ offer: 'one_payment', full: true }), summary({ offer: 'one_payment', canCheckout: false }), null]) {
        assert.equal(await purchasePage(plan), 'redirect /dashboard#your-plan');
      }
    });
  }
});

function pricingPage() {
  const { default: Pricing } = loadTypeScript(new URL('../../app/pricing/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { notFound() { throw new Error('unexpected 404'); } },
    '@/lib/billing/runtime': { billingOffersLive: () => true }, '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/lib/site/page-metadata': pageMetadataModule,
    '@/components/site/SiteChrome': { SiteFooter: empty, SiteHeader: empty, buttonPrimary: '', buttonQuiet: '' },
    '@/components/site/Wordmark': { Mark: () => null }, '@/lib/site/signed-in-copy': signedInCopy, './PlanHeld': planStandIn(),
  });
  return renderToStaticMarkup(jsx.jsx(Pricing, {}));
}
function legalPage(path, { offers = true, servicing = true } = {}) {
  const LegalPage = ({ sections }) => jsx.jsx('main', { children: sections.map(s => jsx.jsx('section', { id: s.id, children: s.body }, s.id)) });
  const module = loadTypeScript(new URL(`../../app/${path}/page.tsx`, import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link,
    '@/lib/billing/runtime': { billingOffersLive: () => offers, serviceConfigured: () => servicing },
    '@/lib/site/legal': { LEGAL }, '@/lib/site/pricing-copy': pricingCopy,
    '@/components/site/Legal': { LegalPage, ContactEmail: () => LEGAL.contactEmail, Operator: () => LEGAL.operator },
  });
  return renderToStaticMarkup(jsx.jsx(module.default, {}));
}
// One section of a legal page, as markup.
const section = (html, id) => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf('</section>', html.indexOf(`<section id="${id}"`)));
const inOrder = (text, phrases) => { let at = -1; for (const phrase of phrases) { const next = text.indexOf(phrase, at + 1); assert.ok(next > at, `"${phrase}" is missing or out of place`); at = next; } };

test('with the switch on the plans page states one payment, what it buys and the refund, and nothing about months', async () => {
  await withSwitch(true, () => {
    const html = pricingPage(); const page = visible(html);
    inOrder(page, [
      '100 questions a week', 'Create a free account',
      'One payment of US$59, including tax, for 730 days of full access.',
      'Your access runs from that payment. Nothing renews and no further payment is taken.',
      'Get full access', 'The payment is refunded in full if you ask within 14 days of it.',
      'When your access ends', 'Your full access runs for 730 days from your payment.',
      'After those days end, you can buy again if you wish. A new purchase never starts automatically.',
      'Reports for days you have already sat stay yours',
      'A full refund within 14 days', 'Ask within 14 days of your payment and we refund it in full. The full access it bought ends when it is refunded.',
      'More time if you sit Step 1 and do not pass', 'If you have paid for full access, sit Step 1 and do not pass, write to us for a further year of full access free.',
      'it does not promise a result', 'Fee assistance', 'How the weekly allowance is counted', 'Founding members',
    ]);
    assert.doesNotMatch(page, /month|fourth|payment count|every payment|toward the last one|Stop any time|Stop future payments|\bstop\b|US\$15|US\$60/i);
    assert.equal(html.match(/<details/g).length, 6, 'every heading keeps its place');
    assert.equal(html.match(/href="\/full-access"/g).length, 1); assert.match(html, /href="\/terms#paid-plans"/);
  });
});

test('with the switch on the Terms open with the one-payment purchase and keep the monthly terms under their own heading', async () => {
  await withSwitch(true, () => {
    const paid = visible(section(legalPage('terms'), 'paid-plans'));
    inOrder(paid, [
      'These terms apply when you buy full access.',
      'One payment',
      'Full access is one payment of US$59, including tax. You have full access for 730 days from that payment. Nothing renews and no further payment is taken.',
      'Stripe may offer payment in another currency.', 'The US-dollar price is not a fixed total in another currency.',
      // A refund or a dispute ends the access that payment bought, as the code does.
      'If that payment is refunded in full, or disputed with your bank or card issuer, the full access it bought ends.',
      'After that access ends you may choose to buy again. No new purchase starts automatically.',
      'Monthly payments',
      'Full access was sold by monthly payments before one payment was offered. A purchase started that way keeps these terms.',
      // The monthly terms a purchase already made agreed to, word for word.
      'Full access is US$15 a month, including tax. The fourth payment is the last in that purchase.',
      'After it you have full access for 730 days from that payment, with no further automatic payments.',
      'The maximum FirstPass price for a complete purchase is US$60.',
      'Stop any time with the Stop future payments button on your dashboard.',
      'An unfinished purchase keeps its payment count if you choose to resume it later.',
      'After the access from a completed monthly purchase ends you may choose to buy again, by one payment as described above.',
      'Every purchase',
      'We refund any payment in full if you ask within 14 days of it',
      // Counting toward a last payment is a monthly matter; one payment has no count.
      'A refunded monthly payment no longer counts toward the last one.',
      'You can also contact Link support about a payment or refund.',
      'Stripe is the merchant of record',
      'This is not a promise that you will pass. If you have paid for full access in full, by the one payment or by every monthly payment, sit Step 1 and do not pass',
      'you get a further year of full access at no charge.',
      'A report for an exam day you have sat stays yours',
    ]);
    // A new purchase is by one payment now, so the monthly "same terms" sentence is not shown.
    assert.doesNotMatch(paid, /buy again on the same terms/);
    // While new purchases are paused the same terms stay published for purchases already made.
    const paused = visible(section(legalPage('terms', { offers: false, servicing: true }), 'paid-plans'));
    inOrder(paused, ['New purchases are paused. These terms continue to apply to purchases already made.', 'One payment', 'Full access is one payment of US$59', 'Monthly payments', 'Every purchase']);
  });
});

test('the one-payment figures on every screen come from lib/site/legal.ts', () => {
  assert.equal(LEGAL.payments.onePaymentUsd, terms.ONE_PAYMENT_USD); assert.equal(LEGAL.payments.onePaymentDays, terms.ONE_PAYMENT_DAYS);
  const TERMS = read('app/terms/page.tsx');
  const paid = TERMS.slice(TERMS.indexOf("id: 'paid-plans'"), TERMS.indexOf("id: 'changes-to-the-service'"));
  assert.match(paid, /one payment of US\$\{LEGAL\.payments\.onePaymentUsd\}, including tax/);
  assert.match(paid, /access for \{LEGAL\.payments\.onePaymentDays\} days from that payment/);
  for (const file of ['app/terms/page.tsx', 'app/privacy/page.tsx', 'app/pricing/page.tsx', 'app/full-access/page.tsx', 'app/dashboard/Plan.tsx', 'app/dashboard/PlanActions.tsx', 'lib/site/pricing-copy.ts']) {
    assert.doesNotMatch(read(file), /\b(59|49|730)\b/, `${file} hard-codes a figure that lib/site/legal.ts holds`);
  }
});

test('the privacy policy says what is kept for a one-payment purchase while one is offered', async () => {
  const added = /For a purchase made by one payment, the references are to that purchase, to its payment, and to whether the payment was refunded or disputed\./;
  await withSwitch(true, () => {
    for (const mode of [{ offers: true, servicing: true }, { offers: false, servicing: true }]) {
      const who = visible(section(legalPage('privacy', mode), 'who-handles-it'));
      inOrder(who, ['We keep references to your customer record', 'and the date your access runs to. For a purchase made by one payment, the references are to that purchase']);
      assert.match(who, added);
    }
  });
  await withSwitch(false, () => { assert.doesNotMatch(visible(legalPage('privacy')), added); });
});

// Before any paid plan is on sale both pages describe what is planned, and
// that description is not this pull request's to change.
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
      ConfirmPayment: () => jsx.jsx('button', { 'data-confirm': true, children: 'Check payment status' }) },
  });
}
async function dashboardPage(plan) {
  const module = loadTypeScript(new URL('../../app/dashboard/(overview)/page.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, 'next/link': Link, 'next/navigation': { redirect() { throw new Error('unexpected redirect'); } },
    '@/components/site/FormControls': { Notice: empty }, '@/components/site/LocalTime': { LocalTime },
    '@/components/site/SiteChrome': { Disclaimer: empty }, '@/components/site/Wordmark': { Wordmark: empty },
    '@/lib/exam/db': { serviceClient: () => ({}) },
    '@/lib/exam/progress': { loadProgress: async () => ({ progress: null, open: null }) },
    '@/lib/exam/report': { LIST_LIMIT: 10, listExamDays: async () => ({ days: [], more: false }) },
    '@/lib/supabase/dashboard-user': { dashboardUser: async () => ({ id: 'owner', email: 'student@example.test' }) },
    '../Progress': { BySubject: empty, HowYouAreDoing: empty, RecentBlocks: empty, Today: () => jsx.jsx('h1', { children: 'TODAY' }) }, '../Plan': planModule(),
    '@/lib/billing/runtime': { annualReferralOffered: () => false, billingLive: () => true, billingOffersLive: () => true, serviceConfigured: () => true },
    '@/lib/billing/membership': { planFor: async () => plan },
  });
  return visible(renderToStaticMarkup(await module.default({ searchParams: Promise.resolve({}) })));
}

test('the dashboard prices the purchase the account would make, and a buyer who paid once is told nothing more is taken', async () => {
  const ONE = 'One payment of US$59, including tax, for 730 days of full access.';
  const MONTHLY = 'US$15 a month, including tax. The fourth payment is the last.';
  // The plan decides, not the switch: an account part-way through a monthly
  // purchase is shown the monthly price while new buyers see one payment.
  for (const on of [true, false]) {
    await withSwitch(on, async () => {
      const one = await dashboardPage(summary({ offer: 'one_payment' }));
      assert.ok(one.includes(`You are on the free plan. Full access opens the full exam day and its report, and study blocks without the weekly allowance. ${ONE}`));
      assert.ok(!one.includes(MONTHLY));
      for (const plan of [summary({ offer: 'capped' }), summary()]) {
        const monthly = await dashboardPage(plan);
        assert.ok(monthly.includes(MONTHLY)); assert.ok(!monthly.includes(ONE));
      }
    });
  }
  const { Plan } = planModule();
  const paid = visible(renderToStaticMarkup(jsx.jsx(Plan, { plan: summary({ full: true, until: '2028-11-14T00:00:00.000Z', source: 'one_payment', offer: 'one_payment', canManage: true }), offersLive: true, canService: true })));
  inOrder(paid, ['Full access', 'Full access until 2028-11-14T00:00:00.000Z', 'You paid once for this access. No more payments will be taken.', 'Manage payment']);
  assert.doesNotMatch(paid, /payments? left|Every payment in this purchase|Stop future payments|Get full access|Continue to payment/);
  // Access that has ended, or that a grant now carries, does not claim a payment.
  for (const plan of [summary({ source: 'one_payment', offer: 'one_payment' }), summary({ full: true, source: 'founding' }), summary({ full: true, source: 'stripe', paymentsLeft: 0 })]) {
    assert.doesNotMatch(visible(renderToStaticMarkup(jsx.jsx(Plan, { plan, offersLive: true, canService: true }))), /You paid once/);
  }
  // A page that was opened and not paid on: the way back to it stays on screen.
  const waiting = visible(renderToStaticMarkup(jsx.jsx(Plan, { plan: summary({ offer: 'one_payment', canCheckout: false, canResumeCheckout: true, paymentState: 'pending', canManage: true }), offersLive: true, canService: true })));
  inOrder(waiting, ['Payment pending', 'If you did not finish paying, choose Continue to payment.', 'Continue to payment']);
  assert.doesNotMatch(waiting, /Get full access|Stop future payments/);
});

test('a one-payment payment that is pending says nothing about an hour, and its status check is the one that confirms', async () => {
  const HOUR = 'The first payment can take about an hour after checkout.';
  const pending = { paymentState: 'pending', canCheckout: false, canResumeCheckout: true };
  const plan = (extra) => renderToStaticMarkup(planModule().Plan({ plan: summary({ offer: 'one_payment', ...pending, ...extra }), offersLive: true, canService: true }));
  const one = plan({ initialInvoiceDelay: false, onePaymentCheck: true });
  assert.ok(!visible(one).includes(HOUR));
  assert.ok(visible(one).includes('We are waiting for payment confirmation. Full access starts after a successful payment. You do not need to start another purchase.'));
  assert.equal(one.split('data-confirm').length - 1, 1, 'the confirming check, once');
  // The monthly setup flow keeps its sentence and its plain refresh.
  const monthly = renderToStaticMarkup(planModule().Plan({ plan: summary({ ...pending, initialInvoiceDelay: true }), offersLive: true, canService: true }));
  assert.ok(visible(monthly).includes(HOUR)); assert.ok(!monthly.includes('data-confirm'));
  // After the page's hour the account reads as free again. A buyer who paid
  // on that page is told how to have it confirmed, without paying again.
  const LATER = 'You opened a payment page earlier. If you paid on it, check your payment status and your access will show here. You do not need to pay again.';
  const later = renderToStaticMarkup(planModule().Plan({ plan: summary({ offer: 'one_payment', onePaymentCheck: true }), offersLive: true, canService: true }));
  assert.ok(visible(later).includes(LATER)); assert.equal(later.split('data-confirm').length - 1, 1);
  for (const quiet of [summary({ offer: 'one_payment' }), summary(), summary({ offer: 'one_payment', onePaymentCheck: true, full: true, until: '2028-11-14T00:00:00.000Z' })]) {
    const html = renderToStaticMarkup(planModule().Plan({ plan: quiet, offersLive: true, canService: true }));
    assert.ok(!visible(html).includes('You opened a payment page earlier')); assert.ok(!html.includes('data-confirm'));
  }
});

test('the confirming check asks the server to confirm the payment, then reads the page again, and never leaves for Stripe', async () => {
  let refreshes = 0; const states = []; let cursor = 0;
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL }, '@/lib/billing/terms': terms, '@/lib/site/pricing-copy': pricingCopy,
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++; } }) },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } },
  });
  const render = () => { cursor = 0; return module.ConfirmPayment(); };
  await withNetwork(() => new Response(JSON.stringify({ settled: true }), { status: 200 }), async (calls, destinations) => {
    await elements(render(), 'button')[0].props.onClick();
    assert.deepEqual(calls.map(c => [c.url, c.init.method, c.init.body]), [['/api/billing/one-payment/confirm', 'POST', undefined]]);
    assert.equal(refreshes, 1); assert.deepEqual(destinations, []);
    assert.equal(visible(renderToStaticMarkup(render())), 'Check payment status');
  });
  // A refusal is shown in the server's words with the support address, and the page is still read again.
  await withNetwork(() => new Response(JSON.stringify({ error: 'Your payment could not be confirmed yet.' }), { status: 503 }), async () => {
    await elements(render(), 'button')[0].props.onClick();
    assert.equal(refreshes, 2);
    const html = renderToStaticMarkup(render());
    assert.ok(visible(html).includes('Your payment could not be confirmed yet. Contact support')); assert.ok(html.includes('mailto:support@firstpassmd.com'));
  });
  // The plain check is what it was: a refresh and no request.
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    cursor = 0; await module.RefreshPlan().props.onClick();
    assert.equal(refreshes, 3); assert.deepEqual(calls, []);
  });
});

test('with the switch off, or half set, none of the one-payment wording is shown anywhere', async () => {
  const wording = /one payment|paid once|US\$59|When your access ends|Monthly payments|Every purchase|refunded monthly payment/i;
  const halfSet = [{}, { BILLING_ONE_PAYMENT: '1' }, { STRIPE_ONE_PAYMENT_PRICE_ID: 'price_onepayment' }, { BILLING_ONE_PAYMENT: 'true', STRIPE_ONE_PAYMENT_PRICE_ID: 'price_onepayment' },
    { BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: 'prod_notaprice' }, { BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: 'price_onepayment', BILLING_INTEGRATION: 'standard' }];
  for (const settings of halfSet) {
    await withSwitch(false, async () => {
      Object.assign(process.env, settings);
      assert.equal(pricingCopy.shownOffer(), 'capped', JSON.stringify(settings));
      const pages = [pricingPage(), legalPage('terms'), legalPage('privacy'), await dashboardPage(summary()),
        renderToStaticMarkup(jsx.jsx(planModule().FullAccessPrompt, {}))];
      for (const page of pages) assert.doesNotMatch(visible(page), wording, JSON.stringify(settings));
      assert.match(visible(pages[0]), /US\$15 a month, including tax\. The fourth payment is the last\./);
      assert.match(visible(pages[1]), /Full access is US\$15 a month, including tax\./);
    });
  }
});

// docs/POSITIONING.md and the site's voice: calm, plain, second person. No
// exclamation marks, no urgency, no rank among other products, no promise of
// a result, and no count of questions.
test('the one-payment copy keeps the site\'s voice', async () => {
  await withSwitch(true, () => {
    const terms = visible(section(legalPage('terms'), 'paid-plans'));
    const copy = [
      ...['onePaymentPriceSentence', 'onePaymentAccessSentence', 'onePaymentCurrencyDisclosure', 'onePaymentPriceLine', 'onePaymentAccessLine',
        'onePaymentAgreementLine', 'onePaymentRefundLine', 'onePaymentReassuranceLine'].map(name => pricingCopy[name]()),
      purchaseFixture().text(), visible(pricingPage()),
      // The Terms' own one-payment paragraphs. The monthly ones under them are not new.
      terms.slice(terms.indexOf('One payment'), terms.indexOf('Full access is US$15 a month')),
      terms.slice(terms.indexOf('After the access from a completed monthly purchase ends'), terms.indexOf('We refund any payment')),
      'You paid once for this access. No more payments will be taken.',
      'For a purchase made by one payment, the references are to that purchase, to its payment, and to whether the payment was refunded or disputed.',
    ];
    const banned = [
      [/!/, 'an exclamation mark'],
      [/\bguarantee|\bpass rates?\b|\bhigher score\b|\bscore (boost|increase)\b|\bimprove your score\b|\bpredicted score\b/i, 'a result'],
      [/#1\b|(?<![-\w])(best|only|leading)(?![-\w])|\bmost (accurate|realistic)\b/i, 'a rank among other products'],
      [/\bbeta\b|\bhurry\b|\blimited\b|\blast chance\b|\bact now\b|\btoday\b|\bsoon\b|\bdon.t miss\b|\boffer ends\b|\bsave\b|\bdiscount\b|\bdeal\b/i, 'urgency or a sale'],
      [/\b\d{3,}\s+(original\s+)?(questions|items|images)\b|\bstudents (use|trust|love)\b|\bthousands?\b|\bhundreds?\b/i, 'a count or praise'],
      [/\bsimulat\w*|\bmock\b|\bquiz(zes)?\b|\btest day\b/i, 'a word firstpass does not use here'],
    ];
    for (const text of copy) {
      assert.ok(text.length > 10, 'a piece of the one-payment copy is missing');
      // The plans page has one allowance figure, as it always has.
      const checked = text.replace(/100 questions a week/g, '');
      for (const [pattern, what] of banned) assert.doesNotMatch(checked, pattern, `the one-payment copy has ${what}: ${text.slice(0, 80)}`);
    }
  });
});

// A browser has no server settings, so the screen a buyer agrees on is told
// its offer by the page and never looks the switch up itself. The account's
// own screens follow the plan; only the public pages follow the switch.
test('only the public pages read the switch, and they read it through one function', async () => {
  for (const on of [true, false]) await withSwitch(on, () => { assert.equal(pricingCopy.shownOffer(), fullAccessOffer()); assert.equal(pricingCopy.shownOffer(), on ? 'one_payment' : 'capped'); });
  for (const file of ['app/dashboard/PlanActions.tsx', 'app/dashboard/Plan.tsx', 'app/dashboard/(overview)/page.tsx', 'app/full-access/page.tsx']) {
    assert.doesNotMatch(read(file), /shownOffer|process\.env|fullAccessOffer|onePaymentOffered/, `${file} decides the offer for itself`);
  }
  assert.match(read('app/full-access/page.tsx'), /plan\.offer === 'one_payment' \? <OnePaymentPurchase \/> : <FullAccessPurchase paymentsLeft=\{plan\.paymentsLeft\} \/>/);
  assert.match(read('app/dashboard/(overview)/page.tsx'), /<FullAccessPrompt offer=\{plan\.offer\} \/>/);
  // Each public page reads the offer once and branches on what it read.
  for (const file of ['app/pricing/page.tsx', 'app/terms/page.tsx', 'app/privacy/page.tsx']) {
    assert.equal(read(file).match(/shownOffer\(\)/g)?.length, file === 'app/pricing/page.tsx' ? 2 : 1, file);
    assert.match(read(file), /const offer = [^;]*shownOffer\(\)[^;]*;[\s\S]*offer === 'one_payment'/, file);
  }
  assert.equal(read('app/dashboard/PlanActions.tsx').match(/termsVersion: ONE_PAYMENT_TERMS_VERSION/g)?.length, 1, 'one agreement, in one place');
});

// The pages read the switch from the server's settings. The unit tier clears
// it, so a local settings file that turns the offer on for a trial purchase
// cannot change what the monthly tests beside this file see.
test('the unit tier runs with the switch off whatever a local settings file says', () => {
  assert.match(read('package.json'), /"test:unit": "BILLING_ONE_PAYMENT= BILLING_RENEWING= node --env-file-if-exists=\.env\.local --test test\/unit\/\*\.test\.mjs"/);
});
