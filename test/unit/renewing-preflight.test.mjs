// The read-only preflight and the renewing plans. Before the switch is turned
// on for buyers, `tools/billing-preflight.mjs` says whether the two recurring
// prices are the agreed ones and whether the database has the renewing
// migration. It reads and never writes, and it reports nothing new until the
// prices or the switch are set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBillingPreflight, REQUIRED_BILLING_RPCS, REQUIRED_BILLING_EVENTS, MANAGED_BILLING_RPCS, RENEWING_RPCS } from '../../lib/billing/preflight.ts';
import { billingConfig } from '../../lib/billing/stripe.ts';
import { RENEWING_PLANS } from '../../lib/billing/terms.ts';
import { env } from './billing-fixtures.mjs';

const TAX_CODE = 'txcd_20060058';
const PRICES = { monthly: 'price_renewmonthly', annual: 'price_renewannual' };

function fixture(mode = 'test') {
  const live = mode === 'live';
  const config = { mode, integration: 'managed_payments', launchAt: '2026-01-01T00:00:00.000Z', origin: 'https://billing.example.test', key: `sk_${mode}_private_fixture`,
    accountId: 'acct_fixture', priceId: 'price_fixture', portalConfigurationId: 'bpc_fixture', webhookSecret: 'whsec_private_fixture' };
  const recurring = (id, usd, interval) => ({ id, livemode: live, active: true, currency: 'usd', unit_amount: usd * 100, tax_behavior: 'inclusive',
    type: 'recurring', recurring: { interval, interval_count: 1, usage_type: 'licensed', trial_period_days: null }, billing_scheme: 'per_unit', transform_quantity: null, product: 'prod_fixture' });
  const state = {
    account: { id: config.accountId, charges_enabled: true, details_submitted: true, capabilities: { card_payments: 'active' } },
    prices: { price_fixture: recurring('price_fixture', 15, 'month'),
      [PRICES.monthly]: recurring(PRICES.monthly, RENEWING_PLANS.monthly.usd, 'month'), [PRICES.annual]: recurring(PRICES.annual, RENEWING_PLANS.annual.usd, 'year') },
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
    renewingHealth: { subscriptions: true, unconfirmed_alert: true, rpcs: Object.fromEntries(RENEWING_RPCS.map(name => [name, true])) },
    renewingHealthError: null,
  };
  const calls = [];
  const stripe = {
    accounts: { retrieveCurrent: async () => { calls.push('account.read'); return state.account; } },
    prices: { retrieve: async id => { calls.push(`price.read:${id}`); if (!state.prices[id]) throw new Error('No such price'); return structuredClone(state.prices[id]); } },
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
      if (name === 'billing_renewing_schema_health') {
        if (state.renewingHealthError === 'throws') throw new Error('function does not exist');
        return { data: state.renewingHealth, error: state.renewingHealthError };
      }
      assert.ok(['billing_schema_health', 'billing_purchase_health'].includes(name), name);
      return { data: name === 'billing_purchase_health' ? state.purchaseHealth : state.health, error: null };
    },
  };
  return { config, state, stripe, db, calls };
}
const status = (result, name) => result.checks.find(check => check.name === name)?.status;
const CHECKS = ['renewing_setting', 'renewing_monthly_price', 'renewing_annual_price', 'renewing_schema', 'renewing_product_wording',
  'renewing_purchase_renewal_cancel_and_refund_rehearsal'];
const set = f => { f.config.renewingPrices = { ...PRICES }; f.config.renewingSwitch = true; return f; };

test('with no renewing prices and no switch the preflight reads and reports exactly what it did', async () => {
  for (const mode of ['test', 'live']) {
    const f = fixture(mode);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    for (const name of CHECKS) assert.equal(status(result, name), undefined, name);
    assert.equal(f.calls.includes('rpc.read:billing_renewing_schema_health'), false);
    assert.equal(f.calls.some(call => call.startsWith('price.read:price_renew')), false);
    const explicit = fixture(mode); explicit.config.renewingPrices = null; explicit.config.renewingSwitch = false;
    assert.deepEqual(await runBillingPreflight(explicit.stripe, explicit.db, explicit.config), result);
  }
});

test('with both prices and the migration in place every machine check passes and the rehearsals stay manual', async () => {
  for (const mode of ['test', 'live']) {
    const f = set(fixture(mode));
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.deepEqual(CHECKS.map(name => status(result, name)), ['pass', 'pass', 'pass', 'pass', 'manual', 'manual'], mode);
    assert.equal(result.passed, true);
    assert.ok(f.calls.every(call => /^(account|price|product|portal|webhooks|table|rpc)\.(read|list)/.test(call)), 'it reads and never writes');
  }
});

test('a switch without both usable prices fails, because the site would keep the earlier offer without saying why', async () => {
  const f = fixture(); f.config.renewingSwitch = true; f.config.renewingPrices = null;
  const result = await runBillingPreflight(f.stripe, f.db, f.config);
  assert.deepEqual(['renewing_setting', 'renewing_monthly_price', 'renewing_annual_price'].map(name => status(result, name)), ['fail', 'fail', 'fail']);
  assert.equal(result.passed, false);
  const standard = set(fixture()); standard.config.integration = 'standard';
  standard.state.portal.features.subscription_cancel = { enabled: true, mode: 'immediately', proration_behavior: 'none' };
  assert.equal(status(await runBillingPreflight(standard.stripe, standard.db, standard.config), 'renewing_setting'), 'fail');
});

test('a price that is not exactly the agreed one fails its own check and no other', async () => {
  const wrong = [p => { p.unit_amount += 100; }, p => { p.currency = 'eur'; }, p => { p.active = false; }, p => { p.tax_behavior = 'exclusive'; },
    p => { p.recurring.interval_count = 3; }, p => { p.recurring.trial_period_days = 14; }, p => { p.type = 'one_time'; p.recurring = null; }, p => { p.livemode = !p.livemode; }];
  for (const plan of ['monthly', 'annual']) {
    for (const change of wrong) {
      const f = set(fixture());
      change(f.state.prices[PRICES[plan]]);
      const result = await runBillingPreflight(f.stripe, f.db, f.config);
      assert.equal(status(result, `renewing_${plan}_price`), 'fail', `${plan}: ${change}`);
      assert.equal(status(result, `renewing_${plan === 'monthly' ? 'annual' : 'monthly'}_price`), 'pass');
      assert.equal(result.passed, false);
    }
  }
  // The two prices the wrong way round: each is a real price, and neither is its plan's.
  const swapped = set(fixture()); swapped.config.renewingPrices = { monthly: PRICES.annual, annual: PRICES.monthly };
  const result = await runBillingPreflight(swapped.stripe, swapped.db, swapped.config);
  assert.deepEqual([status(result, 'renewing_monthly_price'), status(result, 'renewing_annual_price')], ['fail', 'fail']);
  const missing = set(fixture()); delete missing.state.prices[PRICES.annual];
  assert.equal(status(await runBillingPreflight(missing.stripe, missing.db, missing.config), 'renewing_annual_price'), 'fail');
});

test('a database without the renewing migration fails the schema check', async () => {
  for (const change of [s => { s.renewingHealth.subscriptions = false; }, s => { s.renewingHealth.unconfirmed_alert = false; },
    s => { s.renewingHealthError = { code: 'PGRST202' }; }, s => { s.renewingHealthError = 'throws'; }, s => { s.renewingHealth = null; },
    ...RENEWING_RPCS.map(name => s => { s.renewingHealth.rpcs[name] = false; })]) {
    const f = set(fixture()); change(f.state);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(status(result, 'renewing_schema'), 'fail', change.toString());
    assert.equal(result.passed, false);
  }
});

test('the preflight is handed the switch and the prices by the server\'s own configuration', () => {
  const on = billingConfig(env.BILLING_ORIGIN, { ...env, BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: PRICES.monthly, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: PRICES.annual });
  assert.deepEqual([on.renewingSwitch, on.renewingPrices], [true, PRICES]);
  const half = billingConfig(env.BILLING_ORIGIN, { ...env, BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: PRICES.monthly });
  assert.deepEqual([half.renewingSwitch, half.renewingPrices, half.renewingOffered], [true, null, false]);
});
