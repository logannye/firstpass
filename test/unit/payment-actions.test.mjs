import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import { PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';

const dependencies = (extra) => ({
  'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL },
  '@/lib/billing/terms': { PAYMENT_MANDATE_VERSION }, '@/lib/site/pricing-copy': pricingCopy, ...extra,
});
function hooks() {
  const states = []; let cursor = 0;
  return { rewind() { cursor = 0; },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } } };
}
function elements(node, kind) {
  if (!node || typeof node !== 'object') return [];
  if (node.type === kind) return [node];
  return (Array.isArray(node.props?.children) ? node.props.children : [node.props?.children]).flatMap(child => elements(child, kind));
}
// What a reader sees: the markup with its tags dropped.
const visible = html => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();

function actionFixture(action) {
  const h = hooks(); let refreshes = 0;
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), dependencies({
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++; } }) }, react: h.react }));
  const render = () => { h.rewind(); return module.PlanAction({ action, children: action === 'cancel' ? 'Stop future payments' : 'Recover payment' }); };
  return { render, html: () => renderToStaticMarkup(render()), button: label => elements(render(), 'button').find(b => b.props.children === label) ?? elements(render(), 'button')[0],
    refreshButton: () => module.RefreshPlan(), refreshes: () => refreshes };
}
// The one screen where a purchase is agreed to (/full-access).
function purchaseFixture(paymentsLeft) {
  const h = hooks();
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), dependencies({
    'next/navigation': { useRouter: () => ({ refresh() {} }) }, react: h.react }));
  const render = () => { h.rewind(); return module.FullAccessPurchase({ paymentsLeft }); };
  return { render, html: () => renderToStaticMarkup(render()), text: () => visible(renderToStaticMarkup(render())),
    button: () => elements(render(), 'button')[0], inputs: () => elements(render(), 'input') };
}
async function withNetwork(reply, run) {
  const priorFetch = globalThis.fetch; const priorWindow = globalThis.window;
  const calls = []; const destinations = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return reply(); };
  globalThis.window = { location: { assign: url => destinations.push(url) } };
  try { await run(calls, destinations); }
  finally { globalThis.fetch = priorFetch; if (priorWindow === undefined) delete globalThis.window; else globalThis.window = priorWindow; }
}

test('stopping needs a clear confirmation and refreshes only after the server confirms success', async () => {
  const f = actionFixture('cancel');
  await withNetwork(() => Response.json({ stopped: true }), async (calls, destinations) => {
    await f.button().props.onClick();
    assert.equal(calls.length, 0); assert.match(f.html(), /You keep the access you have already paid for/);
    assert.match(f.html(), /Confirm stopping future payments/);
    await f.button('Yes, stop payments').props.onClick();
    assert.equal(calls[0].url, '/api/billing/cancel'); assert.equal(calls[0].init.method, 'POST');
    assert.equal(f.refreshes(), 1); assert.deepEqual(destinations, []);
    assert.match(f.html(), /Future payments have stopped/);
  });
});

test('leaving the stop confirmation makes no billing request', async () => {
  const f = actionFixture('cancel');
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    await f.button().props.onClick(); await f.button('Go back').props.onClick();
    assert.equal(calls.length, 0); assert.doesNotMatch(f.html(), /Yes, stop payments/);
  });
});

test('an unresolved or malformed stop response never claims that payments stopped', async () => {
  for (const reply of [() => Response.json({ error: 'We are still checking the payment setup. Please try again.' }, { status: 503 }), () => Response.json({ received: true })]) {
    const f = actionFixture('cancel');
    await withNetwork(reply, async () => {
      await f.button().props.onClick(); await f.button('Yes, stop payments').props.onClick();
      assert.equal(f.refreshes(), 0); assert.match(f.html(), /role="alert"/);
      assert.doesNotMatch(f.html(), /Future payments have stopped/);
      assert.match(f.html(), /Contact support/);
      assert.equal(f.button('Yes, stop payments').props.disabled, false);
    });
  }
});

test('payment recovery navigates only to the server-returned approved HTTPS invoice or portal host', async () => {
  for (const url of ['https://invoice.stripe.com/i/owned', 'https://billing.stripe.com/p/session/owned']) {
    const f = actionFixture('recover');
    await withNetwork(() => Response.json({ url }), async (calls, destinations) => {
      await f.button().props.onClick();
      assert.equal(calls[0].url, '/api/billing/recover'); assert.equal(calls[0].init.method, 'POST');
      assert.deepEqual(destinations, [url]);
    });
  }
});

test('recovery refuses untrusted destinations, embedded credentials, ports, and non-HTTPS URLs', async () => {
  for (const url of ['https://evil.example/i', 'https://invoice.stripe.com.evil.example/i', 'https://user@invoice.stripe.com/i', 'https://invoice.stripe.com:444/i', 'http://invoice.stripe.com/i', 'javascript:alert(1)', 'https://checkout.stripe.com/c/other']) {
    const f = actionFixture('recover');
    await withNetwork(() => Response.json({ url }), async (_calls, destinations) => {
      await f.button().props.onClick(); assert.deepEqual(destinations, []);
      assert.match(f.html(), /role="alert"/); assert.equal(f.button().props.disabled, false);
    });
  }
});


test('portal cannot navigate to an invoice URL returned for the wrong action', async () => {
  const f = actionFixture('portal');
  await withNetwork(() => Response.json({ url: 'https://invoice.stripe.com/i/owned' }), async (_calls, destinations) => {
    await f.button().props.onClick();
    assert.deepEqual(destinations, []); assert.match(f.html(), /role="alert"/);
  });
});

test('checking payment status only refreshes server-rendered state and does not request a new payment', async () => {
  const f = actionFixture('recover');
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    await f.refreshButton().props.onClick(); assert.equal(f.refreshes(), 1); assert.deepEqual(calls, []);
  });
});

// The agreement is these words and the button under them. The version in
// lib/billing/terms.ts is the name the ledger keeps for them, so the two move
// together: if this test fails because the wording changed, give the wording a
// new PAYMENT_MANDATE_VERSION, keep the old one in supportedPaymentMandate,
// and only then update the text here.
const AFTER = 'After the last payment Two years of full access (730 days). Nothing more to pay. Agree and continue to payment';
const REASSURANCE = 'Stop any time on your dashboard and keep the access you have paid for. Any payment is refunded in full if you ask within 14 days of it. Prices are in US dollars. If you choose another currency at checkout, Stripe converts the price at its own rate, which includes a conversion fee, so the total in that currency is not fixed.';
const WORDING = {
  4: `Price US$15 a month, tax included Payments 4 at most. US$60 in all. ${AFTER} By continuing you agree to 4 monthly payments of US$15, charged each month unless you stop first, and to the terms of use (opens in a new tab). ${REASSURANCE}`,
  3: `Price US$15 a month, tax included Payments 3 left. US$45 in all. ${AFTER} By continuing you agree to 3 monthly payments of US$15, charged each month unless you stop first, and to the terms of use (opens in a new tab). ${REASSURANCE}`,
  1: `Price US$15 a month, tax included Payments 1 left. US$15. ${AFTER} By continuing you agree to 1 payment of US$15 and to the terms of use (opens in a new tab). ${REASSURANCE}`,
};

test('the wording a buyer agrees to is held to its recorded version', () => {
  assert.equal(PAYMENT_MANDATE_VERSION, 'firstpass-managed-step1-v3');
  for (const [left, wording] of Object.entries(WORDING)) assert.equal(purchaseFixture(Number(left)).text(), wording);
});

test('the purchase is one screen: the terms, one button that is the agreement, and nothing to tick', async () => {
  const f = purchaseFixture(4);
  await withNetwork(() => Response.json({ url: 'https://checkout.stripe.com/c/owned' }), async (calls, destinations) => {
    assert.equal(calls.length, 0, 'showing the terms asks the server for nothing');
    assert.deepEqual(f.inputs(), []);
    assert.equal(elements(f.render(), 'button').length, 1);
    assert.equal(f.button().props.children, 'Agree and continue to payment');
    assert.equal(f.button().props.disabled, false);
    assert.match(f.html(), /href="\/terms#paid-plans"/);
    await f.button().props.onClick();
    assert.equal(calls.length, 1); assert.equal(calls[0].url, '/api/billing/checkout');
    assert.equal(calls[0].init.method, 'POST'); assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(calls[0].init.body), { termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 4 });
    assert.deepEqual(destinations, ['https://checkout.stripe.com/c/owned']);
    assert.equal(f.button().props.disabled, true, 'the button stays held while the browser leaves for Stripe');
    assert.equal(f.button().props.children, 'Opening secure payment…');
  });
});

test('a purchase picked up again agrees to the payments the server says are left', async () => {
  const f = purchaseFixture(3);
  await withNetwork(() => Response.json({ url: 'https://checkout.stripe.com/c/owned' }), async calls => {
    await f.button().props.onClick();
    assert.deepEqual(JSON.parse(calls[0].init.body), { termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 3 });
  });
});

test('a second press while the first is in flight sends nothing more', async () => {
  const f = purchaseFixture(4);
  let release; const held = new Promise(resolve => { release = resolve; });
  await withNetwork(async () => { await held; return Response.json({ url: 'https://checkout.stripe.com/c/owned' }); }, async (calls, destinations) => {
    const first = f.button().props.onClick();
    const second = f.button().props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls.length, 1);
    release(); await Promise.all([first, second]);
    assert.equal(calls.length, 1);
    assert.deepEqual(destinations, ['https://checkout.stripe.com/c/owned']);
  });
});

test('the purchase goes nowhere but Stripe Checkout over HTTPS', async () => {
  for (const url of ['https://evil.example/c', 'https://checkout.stripe.com.evil.example/c', 'https://user@checkout.stripe.com/c', 'https://checkout.stripe.com:444/c', 'http://checkout.stripe.com/c', 'javascript:alert(1)', 'https://invoice.stripe.com/i/owned', 'https://billing.stripe.com/p/session/owned', 'not a url', 7]) {
    const f = purchaseFixture(4);
    await withNetwork(() => Response.json({ url }), async (_calls, destinations) => {
      await f.button().props.onClick(); assert.deepEqual(destinations, []);
      assert.match(f.html(), /role="alert"/); assert.match(f.html(), /Contact support/);
      assert.doesNotMatch(f.html(), /Invalid URL/);
      assert.equal(f.button().props.disabled, false);
    });
  }
});

test('a refusal from the server is shown in its own words, with a way to reach support, and can be tried again', async () => {
  const f = purchaseFixture(4);
  await withNetwork(() => Response.json({ error: 'Checkout could not be opened. Check your payment status before trying again.' }, { status: 503 }), async (_calls, destinations) => {
    await f.button().props.onClick();
    assert.deepEqual(destinations, []);
    assert.match(f.html(), /role="alert"/); assert.match(f.html(), /Checkout could not be opened/);
    assert.match(f.html(), new RegExp(`mailto:${LEGAL.contactEmail}`));
    assert.equal(f.button().props.disabled, false);
    assert.equal(f.button().props.children, 'Agree and continue to payment');
  });
});

test('a remaining payment count the terms cannot describe shows no button and sends nothing', async () => {
  for (const count of [0, 5, 1.5, NaN, null, undefined, '4']) {
    const f = purchaseFixture(count);
    await withNetwork(() => { throw new Error('must not request'); }, async calls => {
      assert.deepEqual(elements(f.render(), 'button'), []);
      assert.match(f.html(), /role="alert"/); assert.doesNotMatch(f.html(), /Agree and continue/);
      assert.equal(calls.length, 0);
    });
  }
});

test('the dashboard carries no purchase of its own: one agreement, in one place', () => {
  const actions = readFileSync(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(actions, /type="checkbox"|Continue to secure checkout|Review your full-access purchase/);
  assert.equal(actions.match(/mandateVersion: PAYMENT_MANDATE_VERSION/g)?.length, 1);
  const plan = readFileSync(new URL('../../app/dashboard/Plan.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(plan, /action="checkout"/);
  assert.match(plan, /href="\/full-access"/);
});
