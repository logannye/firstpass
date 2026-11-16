// The read-only preflight and the one-payment purchase. Before the switch is
// turned on for buyers, `tools/billing-preflight.mjs` says whether the
// one-time price is the agreed one and whether the database has the
// one-payment migration. It reads and never writes, and it reports nothing
// new until a one-time price or the switch is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBillingPreflight, REQUIRED_BILLING_RPCS, REQUIRED_BILLING_EVENTS, MANAGED_BILLING_RPCS, ONE_PAYMENT_RPCS } from '../../lib/billing/preflight.ts';
import { runCli } from '../../tools/billing-preflight.mjs';
import { billingConfig } from '../../lib/billing/stripe.ts';
import { ONE_PAYMENT_USD } from '../../lib/billing/terms.ts';

const TAX_CODE = 'txcd_20060058';
const ONE_PRICE = 'price_onepayment';

function fixture(mode = 'test') {
  const live = mode === 'live';
  const config = { mode, integration: 'managed_payments', launchAt: '2026-01-01T00:00:00.000Z', origin: 'https://billing.example.test', key: `sk_${mode}_private_fixture`,
    accountId: 'acct_fixture', priceId: 'price_fixture', portalConfigurationId: 'bpc_fixture', webhookSecret: 'whsec_private_fixture' };
  const state = {
    account: { id: config.accountId, charges_enabled: true, details_submitted: true, capabilities: { card_payments: 'active' } },
    prices: {
      price_fixture: { id: 'price_fixture', livemode: live, active: true, currency: 'usd', unit_amount: 1500, tax_behavior: 'inclusive',
        type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }, billing_scheme: 'per_unit', product: 'prod_fixture' },
      [ONE_PRICE]: { id: ONE_PRICE, livemode: live, active: true, currency: 'usd', unit_amount: ONE_PAYMENT_USD * 100, tax_behavior: 'inclusive',
        type: 'one_time', recurring: null, billing_scheme: 'per_unit', transform_quantity: null, product: 'prod_fixture' },
    },
    product: { id: 'prod_fixture', livemode: live, active: true, tax_code: TAX_CODE },
    portal: { id: config.portalConfigurationId, livemode: live, active: true, is_default: false, features: {
      subscription_cancel: { enabled: false }, subscription_update: { enabled: false }, subscription_pause: { enabled: false },
      payment_method_update: { enabled: true }, invoice_history: { enabled: true } } },
    endpoints: [{ id: 'we_fixture', url: `${config.origin}/billing/events`, status: 'enabled', livemode: live,
      api_version: '2026-10-28.endive', enabled_events: [...REQUIRED_BILLING_EVENTS] }],
    binding: { mode, stripe_account_id: config.accountId }, launch: { starts_at: config.launchAt }, purchaseHealth: { healthy: true },
    health: { memberships: true, billing_events: true, billing_configuration: true, billing_alerts: true, payment_status: true, billing_launch: true,
      billing_managed_mandates: true, managed_cap_alerts: true, billing_cap_jobs: true, billing_cap_worker_health: true, billing_cap_monitor_health: true, billing_incident_review: true,
      rpcs: Object.fromEntries([...REQUIRED_BILLING_RPCS, ...MANAGED_BILLING_RPCS].map(name => [name, true])) },
    onePaymentHealth: { purchases: true, unconfirmed_alert: true, rpcs: Object.fromEntries(ONE_PAYMENT_RPCS.map(name => [name, true])) },
    onePaymentHealthError: null,
  };
  const calls = [];
  const stripe = {
    accounts: { retrieveCurrent: async () => { calls.push('account.read'); return state.account; } },
    prices: { retrieve: async id => { calls.push(`price.read:${id}`); if (!state.prices[id]) throw new Error('No such price'); return state.prices[id]; } },
    products: { retrieve: async () => { calls.push('product.read'); return state.product; } },
    billingPortal: { configurations: { retrieve: async () => { calls.push('portal.read'); return state.portal; } } },
    webhookEndpoints: { list() { calls.push('webhooks.list'); return (async function* () { yield* state.endpoints; })(); } },
  };
  const db = {
    from(table) {
      calls.push(`table.read:${table}`);
      return { select() { return this; }, eq() { return this; },
        async maybeSingle() { return { data: table === 'billing_launch' ? state.launch : state.binding, error: null }; } };
    },
    async rpc(name) {
      calls.push(`rpc.read:${name}`);
      if (name === 'billing_one_payment_schema_health') {
        if (state.onePaymentHealthError === 'throws') throw new Error('function does not exist');
        return { data: state.onePaymentHealth, error: state.onePaymentHealthError };
      }
      assert.ok(['billing_schema_health', 'billing_purchase_health'].includes(name), name);
      return { data: name === 'billing_purchase_health' ? state.purchaseHealth : state.health, error: null };
    },
  };
  return { config, state, stripe, db, calls };
}
const status = (result, name) => result.checks.find(check => check.name === name)?.status;
const ONE_PAYMENT_CHECKS = ['one_payment_setting', 'one_payment_price', 'one_payment_product_wording', 'one_payment_schema', 'one_payment_purchase_and_refund_rehearsal'];

test('with no one-time price and no switch the preflight reads and reports exactly what it did', async () => {
  for (const mode of ['test', 'live']) {
    const f = fixture(mode);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(result.passed, true);
    for (const name of ONE_PAYMENT_CHECKS) assert.equal(status(result, name), undefined, name);
    assert.deepEqual(f.calls.filter(call => call.startsWith('rpc.read')).sort(), ['rpc.read:billing_purchase_health', 'rpc.read:billing_schema_health']);
    assert.deepEqual(f.calls.filter(call => call.startsWith('price.read')), ['price.read:price_fixture']);
    // The same holds for a switch that is explicitly off and a price left empty.
    const explicit = fixture(mode); Object.assign(explicit.config, { onePaymentPriceId: null, onePaymentSwitch: false });
    assert.deepEqual(await runBillingPreflight(explicit.stripe, explicit.db, explicit.config), result);
  }
});

test('a one-time price is checked whether or not the switch is on yet, by reads only', async () => {
  for (const mode of ['test', 'live']) {
    for (const onePaymentSwitch of [false, true]) {
      const f = fixture(mode); Object.assign(f.config, { onePaymentPriceId: ONE_PRICE, onePaymentSwitch });
      const result = await runBillingPreflight(f.stripe, f.db, f.config);
      assert.equal(result.passed, true, `${mode} ${onePaymentSwitch}`);
      assert.deepEqual(ONE_PAYMENT_CHECKS.map(name => status(result, name)), ['pass', 'pass', 'pass', 'pass', 'manual']);
      assert.ok(f.calls.includes(`price.read:${ONE_PRICE}`)); assert.ok(f.calls.includes('rpc.read:billing_one_payment_schema_health'));
      assert.ok(f.calls.every(call => /\.read(:|$)/.test(call) || call === 'webhooks.list'), 'the preflight wrote something');
      // The monthly checks beside them are untouched.
      const plain = fixture(mode);
      const before = await runBillingPreflight(plain.stripe, plain.db, plain.config);
      assert.deepEqual(result.checks.filter(check => !ONE_PAYMENT_CHECKS.includes(check.name)), before.checks);
      assert.equal(result.counts.manual, before.counts.manual + 1); assert.equal(result.counts.pass, before.counts.pass + 4);
    }
  }
});

test('a switch with no usable price fails, so the monthly offer is never kept without a reason given', async () => {
  for (const priceId of [null, undefined, '']) {
    const f = fixture(); Object.assign(f.config, { onePaymentPriceId: priceId, onePaymentSwitch: true });
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(result.passed, false);
    assert.deepEqual(ONE_PAYMENT_CHECKS.map(name => status(result, name)), ['fail', 'fail', 'fail', 'pass', 'manual']);
    assert.deepEqual(f.calls.filter(call => call.startsWith('price.read')), ['price.read:price_fixture'], 'there is no one-time price to read');
  }
  // The one-payment purchase is sold through Managed Payments only.
  const standard = fixture(); Object.assign(standard.config, { integration: 'standard', onePaymentPriceId: ONE_PRICE, onePaymentSwitch: true });
  standard.state.portal.features.subscription_cancel = { enabled: true, mode: 'immediately', proration_behavior: 'none' };
  const result = await runBillingPreflight(standard.stripe, standard.db, standard.config);
  assert.equal(status(result, 'one_payment_setting'), 'fail'); assert.equal(result.passed, false);
});

test('the one-time price must be the agreed one: US dollars, the amount in the Terms, paid once, tax included, sellable', async () => {
  const wrong = [
    ['the monthly amount', f => { f.state.prices[ONE_PRICE].unit_amount = 1500; }],
    ['another amount', f => { f.state.prices[ONE_PRICE].unit_amount = ONE_PAYMENT_USD * 100 - 1000; }],
    ['another currency', f => { f.state.prices[ONE_PRICE].currency = 'eur'; }],
    ['a recurring price', f => { Object.assign(f.state.prices[ONE_PRICE], { type: 'recurring', recurring: { interval: 'month', interval_count: 1 } }); }],
    ['tax added on top', f => { f.state.prices[ONE_PRICE].tax_behavior = 'exclusive'; }],
    ['tax behaviour left unset', f => { f.state.prices[ONE_PRICE].tax_behavior = 'unspecified'; }],
    ['an archived price', f => { f.state.prices[ONE_PRICE].active = false; }],
    ['a price from the other mode', f => { f.state.prices[ONE_PRICE].livemode = !f.state.prices[ONE_PRICE].livemode; }],
    ['tiered pricing', f => { f.state.prices[ONE_PRICE].billing_scheme = 'tiered'; }],
    ['a price sold in packs', f => { f.state.prices[ONE_PRICE].transform_quantity = { divide_by: 2 }; }],
    ['a price that does not exist', f => { delete f.state.prices[ONE_PRICE]; }],
    ['another price returned', f => { f.state.prices[ONE_PRICE].id = 'price_other'; }],
  ];
  for (const [label, change] of wrong) {
    for (const mode of ['test', 'live']) {
      const f = fixture(mode); Object.assign(f.config, { onePaymentPriceId: ONE_PRICE, onePaymentSwitch: true }); change(f);
      const result = await runBillingPreflight(f.stripe, f.db, f.config);
      assert.equal(status(result, 'one_payment_price'), 'fail', `${label} (${mode})`); assert.equal(result.passed, false, label);
      assert.equal(status(result, 'price'), 'pass', 'the monthly price is judged by itself');
    }
  }
  // Its product, with a monthly price on a product of its own so the two are judged apart.
  for (const [label, change] of [['an archived product', p => { p.active = false; }], ['a deleted product', p => { p.deleted = true; }],
    ['a product from the other mode', p => { p.livemode = !p.livemode; }], ['a product with another tax code', p => { p.tax_code = 'txcd_10000000'; }],
    ['a product with no tax code', p => { p.tax_code = null; }]]) {
    const f = fixture(); Object.assign(f.config, { onePaymentPriceId: ONE_PRICE, onePaymentSwitch: true });
    const product = { ...f.state.product, id: 'prod_onepayment' }; change(product);
    f.state.prices[ONE_PRICE].product = product;
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(status(result, 'one_payment_price'), 'fail', label); assert.equal(status(result, 'product'), 'pass', label);
  }
  // A tax code that arrives expanded is read the same way.
  const expanded = fixture(); Object.assign(expanded.config, { onePaymentPriceId: ONE_PRICE, onePaymentSwitch: true });
  expanded.state.prices[ONE_PRICE].product = { ...expanded.state.product, tax_code: { id: TAX_CODE } };
  assert.equal(status(await runBillingPreflight(expanded.stripe, expanded.db, expanded.config), 'one_payment_price'), 'pass');
});

test('the product the price sits on must not describe monthly payments, because Stripe prints it under the price', async () => {
  for (const [product, expected] of [[{ name: 'FirstPass full access' }, 'pass'], [{ name: 'FirstPass full access', description: null }, 'pass'],
    [{ name: 'FirstPass full access', description: 'Two years of full access for one payment.' }, 'pass'],
    [{ name: 'FirstPass full access', description: '$15 monthly including applicable tax, up to four qualifying payments per purchase.' }, 'fail'],
    [{ name: 'FirstPass Monthly' }, 'fail'], [{ deleted: true }, 'fail']]) {
    const f = fixture(); Object.assign(f.config, { onePaymentPriceId: ONE_PRICE }); Object.assign(f.state.product, product);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(status(result, 'one_payment_product_wording'), expected, JSON.stringify(product));
  }
});

test('the database must have the one-payment migration, every function of it', async () => {
  const broken = [
    ['no purchases table', f => { f.state.onePaymentHealth.purchases = false; }],
    ['no alert kind for an unconfirmed payment', f => { f.state.onePaymentHealth.unconfirmed_alert = false; }],
    ...ONE_PAYMENT_RPCS.map(name => [`no ${name}`, f => { f.state.onePaymentHealth.rpcs[name] = false; }]),
    ['a function missing from the answer', f => { delete f.state.onePaymentHealth.rpcs.settle_billing_one_payment; }],
    ['an empty answer', f => { f.state.onePaymentHealth = null; }],
    ['a database error', f => { f.state.onePaymentHealthError = { message: 'permission denied' }; }],
    ['a database without the health function', f => { f.state.onePaymentHealthError = 'throws'; }],
  ];
  for (const [label, change] of broken) {
    const f = fixture(); Object.assign(f.config, { onePaymentPriceId: ONE_PRICE }); change(f);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(status(result, 'one_payment_schema'), 'fail', label); assert.equal(result.passed, false, label);
    assert.equal(status(result, 'one_payment_price'), 'pass', label); assert.equal(status(result, 'database_schema'), 'pass', label);
  }
  assert.deepEqual([...ONE_PAYMENT_RPCS].sort(), ['close_billing_one_payment', 'hold_billing_one_payment', 'link_billing_one_payment_customer', 'link_billing_one_payment_session',
    'reserve_billing_one_payment', 'settle_billing_one_payment']);
});

test('the command reads the switch and the price from the settings and prints names and statuses only', async () => {
  const env = { BILLING_PROVIDER_MODE: 'test', BILLING_INTEGRATION: 'managed_payments', BILLING_ORIGIN: 'http://localhost:3000', STRIPE_SECRET_KEY: 'sk_test_private_fixture',
    STRIPE_ACCOUNT_ID: 'acct_fixture', STRIPE_PRICE_ID: 'price_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_private_fixture', STRIPE_PORTAL_CONFIGURATION_ID: 'bpc_fixture',
    BILLING_LAUNCH_AT: '2026-01-01T00:00:00.000Z' };
  const settings = (changes) => billingConfig('http://localhost:3000', { ...env, ...changes });
  assert.deepEqual([settings({}).onePaymentPriceId, settings({}).onePaymentSwitch, settings({}).onePaymentOffered], [null, false, false]);
  assert.deepEqual([settings({ BILLING_ONE_PAYMENT: '1' }).onePaymentPriceId, settings({ BILLING_ONE_PAYMENT: '1' }).onePaymentSwitch, settings({ BILLING_ONE_PAYMENT: '1' }).onePaymentOffered], [null, true, false]);
  const staged = settings({ STRIPE_ONE_PAYMENT_PRICE_ID: ONE_PRICE });
  assert.deepEqual([staged.onePaymentPriceId, staged.onePaymentSwitch, staged.onePaymentOffered], [ONE_PRICE, false, false]);
  const on = settings({ STRIPE_ONE_PAYMENT_PRICE_ID: ONE_PRICE, BILLING_ONE_PAYMENT: '1' });
  assert.deepEqual([on.onePaymentPriceId, on.onePaymentSwitch, on.onePaymentOffered], [ONE_PRICE, true, true]);
  // The switch is on for exactly `1`, as the purchase route reads it.
  for (const value of ['0', '', 'true', 'on', ' 1', '1 ', '01', 'yes']) {
    const other = settings({ STRIPE_ONE_PAYMENT_PRICE_ID: ONE_PRICE, BILLING_ONE_PAYMENT: value });
    assert.deepEqual([other.onePaymentSwitch, other.onePaymentOffered], [false, false], JSON.stringify(value));
  }

  for (const [changes, expected, code] of [
    [{}, [undefined, undefined, undefined, undefined, undefined], 0],
    [{ STRIPE_ONE_PAYMENT_PRICE_ID: ONE_PRICE }, ['pass', 'pass', 'pass', 'pass', 'manual'], 0],
    [{ STRIPE_ONE_PAYMENT_PRICE_ID: ONE_PRICE, BILLING_ONE_PAYMENT: '1' }, ['pass', 'pass', 'pass', 'pass', 'manual'], 0],
    [{ BILLING_ONE_PAYMENT: '1' }, ['fail', 'fail', 'fail', 'pass', 'manual'], 1],
    [{ BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: 'prod_notaprice' }, ['fail', 'fail', 'fail', 'pass', 'manual'], 1],
  ]) {
    const f = fixture(); f.state.endpoints[0].url = 'http://localhost:3000/billing/events';
    const written = [];
    const exit = await runCli([], { env: { ...env, ...changes }, write: line => written.push(line),
      createServices: async settingsEnv => ({ stripe: f.stripe, db: f.db, config: billingConfig(settingsEnv.BILLING_ORIGIN, settingsEnv) }) });
    assert.equal(written.length, 1);
    const result = JSON.parse(written[0]);
    assert.deepEqual(ONE_PAYMENT_CHECKS.map(name => status(result, name)), expected, JSON.stringify(changes));
    assert.equal(exit, code, JSON.stringify(changes));
    // Check names such as `managed_price_tax_inclusive` are fine; the fixture's own identifiers and credentials are not.
    assert.doesNotMatch(written[0], /price_fixture|price_onepayment|prod_notaprice|prod_fixture|private_fixture|acct_fixture|bpc_fixture|we_fixture/,
      'the report names a provider object or a credential');
    for (const check of result.checks) assert.deepEqual(Object.keys(check).sort(), ['name', 'status']);
  }
});
