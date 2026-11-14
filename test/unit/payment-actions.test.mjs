import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadTypeScript } from '../load-typescript.mjs';
import { LEGAL } from '../../lib/site/legal.ts';
import { PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';
import * as pricingCopy from '../../lib/site/pricing-copy.ts';

function actionFixture(action, paymentsLeft = 4) {
  const states = []; let cursor = 0; let refreshes = 0;
  const module = loadTypeScript(new URL('../../app/dashboard/PlanActions.tsx', import.meta.url), {
    'react/jsx-runtime': jsx, '@/lib/site/legal': { LEGAL },
    '@/lib/billing/terms': { PAYMENT_MANDATE_VERSION }, '@/lib/site/pricing-copy': pricingCopy,
    'next/navigation': { useRouter: () => ({ refresh() { refreshes++; } }) },
    react: { useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = value; }]; } },
  });
  const render = () => { cursor = 0; return module.PlanAction({ action, paymentsLeft, children: action === 'cancel' ? 'Stop future payments' : 'Recover payment' }); };
  function elements(node, kind) {
    if (!node || typeof node !== 'object') return [];
    if (node.type === kind) return [node];
    return (Array.isArray(node.props?.children) ? node.props.children : [node.props?.children]).flatMap(child => elements(child, kind));
  }
  return { render, html: () => renderToStaticMarkup(render()), button: label => elements(render(), 'button').find(b => b.props.children === label) ?? elements(render(), 'button')[0],
    checkbox: () => elements(render(), 'input')[0], changeCount: value => { paymentsLeft = value; },
    refreshButton: () => module.RefreshPlan(), refreshes: () => refreshes };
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

test('Checkout and portal cannot navigate to an invoice URL returned for the wrong action', async () => {
  for (const action of ['checkout', 'portal']) {
    const f = actionFixture(action);
    await withNetwork(() => Response.json({ url: 'https://invoice.stripe.com/i/owned' }), async (_calls, destinations) => {
      await f.button().props.onClick();
      if (action === 'checkout') { f.checkbox().props.onChange({ target: { checked: true } }); await f.button('Continue to secure checkout').props.onClick(); }
      assert.deepEqual(destinations, []); assert.match(f.html(), /role="alert"/);
    });
  }
});

test('checking payment status only refreshes server-rendered state and does not request a new payment', async () => {
  const f = actionFixture('recover');
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    await f.refreshButton().props.onClick(); assert.equal(f.refreshes(), 1); assert.deepEqual(calls, []);
  });
});


test('Checkout displays the server-provided remaining mandate and requires explicit agreement before any request', async () => {
  const f = actionFixture('checkout', 3);
  await withNetwork(() => Response.json({ url: 'https://checkout.stripe.com/c/owned' }), async (calls, destinations) => {
    await f.button().props.onClick();
    assert.equal(calls.length, 0);
    const page = f.html();
    assert.match(page, /3 monthly payments of US\$15, including tax/);
    assert.match(page, /Maximum remaining FirstPass price: US\$45/);
    assert.match(page, /Stripe may offer payment in another currency/);
    assert.match(page, /conversion fee in its exchange rate/);
    assert.match(page, /US-dollar limit is not a fixed total in another currency/);
    assert.match(page, /730 days/); assert.match(page, /fourth qualifying payment/);
    assert.match(page, /No automatic fifth payment/); assert.match(page, /stop future payments anytime/);
    assert.match(page, /keep the access you have already paid for/); assert.match(page, /href="\/terms"/);
    assert.equal(f.button('Continue to secure checkout').props.disabled, true);
    await f.button('Continue to secure checkout').props.onClick(); assert.equal(calls.length, 0);
    f.checkbox().props.onChange({ target: { checked: true } });
    assert.equal(f.button('Continue to secure checkout').props.disabled, false);
    await f.button('Continue to secure checkout').props.onClick();
    assert.equal(calls.length, 1); assert.equal(calls[0].url, '/api/billing/checkout');
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    assert.equal(PAYMENT_MANDATE_VERSION, 'firstpass-managed-step1-v2');
    assert.deepEqual(JSON.parse(calls[0].init.body), { termsAccepted: true, mandateVersion: PAYMENT_MANDATE_VERSION, paymentsLeft: 3 });
    assert.deepEqual(destinations, ['https://checkout.stripe.com/c/owned']);
  });
});

test('leaving Checkout confirmation discards agreement and sends no request', async () => {
  const f = actionFixture('checkout', 1);
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    await f.button().props.onClick();
    assert.match(f.html(), /1 monthly payment of US\$15/); assert.match(f.html(), /Maximum remaining FirstPass price: US\$15/);
    f.checkbox().props.onChange({ target: { checked: true } });
    await f.button('Go back').props.onClick(); await f.button().props.onClick();
    assert.equal(f.checkbox().props.checked, false); assert.equal(calls.length, 0);
  });
});

test('a changed server payment count invalidates prior agreement', async () => {
  const f = actionFixture('checkout', 2);
  await withNetwork(() => { throw new Error('must not request'); }, async calls => {
    await f.button().props.onClick(); f.checkbox().props.onChange({ target: { checked: true } });
    f.changeCount(3);
    assert.equal(f.checkbox().props.checked, false); assert.equal(f.button('Continue to secure checkout').props.disabled, true);
    await f.button('Continue to secure checkout').props.onClick(); assert.equal(calls.length, 0);
  });
});

test('Checkout never offers or posts an invalid remaining payment count', async () => {
  for (const count of [0, 5, 1.5, NaN, null]) {
    const f = actionFixture('checkout', count);
    await withNetwork(() => { throw new Error('must not request'); }, async calls => {
      await f.button().props.onClick(); assert.equal(calls.length, 0);
      assert.match(f.html(), /role="alert"/); assert.doesNotMatch(f.html(), /Continue to secure checkout/);
    });
  }
});
