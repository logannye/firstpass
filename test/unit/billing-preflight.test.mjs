import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { runBillingPreflight, REQUIRED_BILLING_RPCS, REQUIRED_BILLING_EVENTS, MANAGED_BILLING_RPCS } from '../../lib/billing/preflight.ts';
import { runCli } from '../../tools/billing-preflight.mjs';

function fixture(mode = 'test') {
  const live = mode === 'live';
  const config = { mode, integration: 'standard', launchAt: '2026-01-01T00:00:00.000Z', origin: 'https://billing.example.test', key: `sk_${mode}_private_fixture`,
    accountId: 'acct_fixture', priceId: 'price_fixture', portalConfigurationId: 'bpc_fixture', webhookSecret: 'whsec_private_fixture' };
  const state = {
    account: { id: config.accountId, charges_enabled: true, details_submitted: true, capabilities: { card_payments: 'active' } },
    price: { id: config.priceId, livemode: live, active: true, currency: 'usd', unit_amount: 1500,
      type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }, billing_scheme: 'per_unit', product: 'prod_fixture' },
    product: { id: 'prod_fixture', livemode: live, active: true },
    portal: { id: config.portalConfigurationId, livemode: live, active: true, is_default: false, features: {
      subscription_cancel: { enabled: true, mode: 'immediately', proration_behavior: 'none' },
      subscription_update: { enabled: false }, subscription_pause: { enabled: false },
      payment_method_update: { enabled: true }, invoice_history: { enabled: true },
    } },
    endpoints: [{ id: 'we_fixture', url: `${config.origin}/billing/events`, status: 'enabled', livemode: live,
      api_version: '2026-10-28.endive', enabled_events: [...REQUIRED_BILLING_EVENTS] }],
    binding: { mode, stripe_account_id: config.accountId },
    launch: {starts_at: config.launchAt},
    purchaseHealth: {healthy:true},
    health: { memberships: true, billing_events: true, billing_configuration: true, billing_alerts: true, payment_status: true,billing_launch:true,
      rpcs: Object.fromEntries(REQUIRED_BILLING_RPCS.map(name => [name, true])) },
  };
  const calls = [];
  const read = (name, fn) => async (...args) => { calls.push(name); return fn(...args); };
  const stripe = {
    accounts: { retrieveCurrent: read('account.read', () => state.account) },
    prices: { retrieve: read('price.read', () => state.price) },
    products: { retrieve: read('product.read', () => state.product) },
    billingPortal: { configurations: { retrieve: read('portal.read', () => state.portal) } },
    webhookEndpoints: { list() { calls.push('webhooks.list'); return (async function* () { yield* state.endpoints; })(); } },
  };
  const db = {
    from(table) {
      assert.ok(['billing_configuration','billing_launch'].includes(table));
      calls.push('binding.read');
      return { select() { return this; }, eq(name, value) { assert.equal(name, 'id'); assert.equal(value, true); return this; },
        async maybeSingle() { return { data: table==='billing_launch'?state.launch:state.binding, error: null }; } };
    },
    async rpc(name) { assert.ok(['billing_schema_health','billing_purchase_health'].includes(name)); calls.push('schema.read'); return { data: name==='billing_purchase_health'?state.purchaseHealth:state.health, error: null }; },
  };
  return { config, state, stripe, db, calls };
}
const failed = (result, name) => result.checks.some(check => check.name === name && check.status === 'fail');

test('test and live preflight use reads only and retain the manual verification limits', async () => {
  for (const mode of ['test', 'live']) {
    const f = fixture(mode);
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(result.passed, true);
    assert.ok(result.checks.some(check => check.name === 'portal_retention_settings' && check.status === 'manual'));
    assert.ok(result.checks.some(check => check.name === 'webhook_secret_delivery' && check.status === 'manual'));
    assert.ok(result.checks.some(check => check.name === 'runtime_cancellation_approval_policy' && check.status === 'manual'));
    assert.ok(f.calls.every(call => call.endsWith('.read') || call === 'webhooks.list'));
    assert.equal(result.counts.fail, 0);
    assert.equal(result.counts.manual, 6);
  }
});

test('Managed Payments preflight requires the confirmed inclusive price and exact trainingtaxcode without claiming activation', async () => {
  const f = fixture(); f.config.integration = 'managed_payments';
  f.state.portal.features.subscription_cancel.enabled = false;
  f.state.health.billing_managed_mandates = true;
  f.state.health.billing_cap_jobs = true; f.state.health.billing_cap_worker_health = true;
  f.state.health.billing_cap_monitor_health = true; f.state.health.billing_incident_review = true;
  f.state.health.managed_cap_alerts = true;
  f.state.price.tax_behavior = 'inclusive'; f.state.product.tax_code = 'txcd_20060058';
  Object.assign(f.state.health.rpcs, Object.fromEntries(MANAGED_BILLING_RPCS.map(name => [name, true])));
  const result = await runBillingPreflight(f.stripe, f.db, f.config);
  assert.equal(result.passed, true); assert.equal(result.counts.manual, 11);
  assert.ok(result.checks.some(c => c.name === 'managed_payments_activation' && c.status === 'manual'));
  f.state.health.billing_incident_review = false;
  assert.equal(failed(await runBillingPreflight(f.stripe,f.db,f.config),'database_schema'),true);
  f.state.health.billing_incident_review = true;
  f.state.purchaseHealth.healthy=false;assert.equal(failed(await runBillingPreflight(f.stripe,f.db,f.config),'recovery_health'),true);f.state.purchaseHealth.healthy=true;
  f.state.price.tax_behavior = 'exclusive';
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'managed_price_tax_inclusive'), true);
  f.state.price.tax_behavior = 'inclusive'; f.state.product.tax_code = 'txcd_10103000';
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'managed_product_tax_code'), true);
  f.state.product.tax_code = 'txcd_20060058'; f.state.health.rpcs.claim_billing_managed_cap = false;
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'database_schema'), true);
  f.state.health.rpcs.claim_billing_managed_cap = true; f.state.health.managed_cap_alerts = false;
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'database_schema'), true);
});

test('live Managed preflight reports the release switch separately from manual readiness', async () => {
  const f = fixture('live'); f.config.integration = 'managed_payments';
  for (const enabled of [false, true]) {
    f.config.livePurchasesEnabled = enabled;
    const result = await runBillingPreflight(f.stripe, f.db, f.config);
    assert.equal(result.livePurchaseRelease, enabled ? 'enabled' : 'disabled');
    assert.ok(result.checks.some(c => c.name === 'live_purchase_release_readiness' && c.status === 'manual'));
    assert.equal(result.counts.manual, 12);
    assert.equal(result.passed, false, 'setting the release flag cannot clear missing Managed configuration');
  }
  assert.equal((await runBillingPreflight(fixture().stripe, fixture().db, fixture().config)).livePurchaseRelease, 'not_applicable');
});

test('preflight requires exact immutable launch binding and distinguishes scheduled from active cutoffs',async()=>{
  const f=fixture();assert.equal((await runBillingPreflight(f.stripe,f.db,f.config)).launchState,'active');
  f.config.launchAt='2099-01-01T00:00:00Z';f.state.launch.starts_at='2099-01-01T00:00:00.000+00:00';
  assert.equal((await runBillingPreflight(f.stripe,f.db,f.config)).launchState,'scheduled');
  f.state.launch.starts_at='2099-01-01T00:00:01Z';const mismatch=await runBillingPreflight(f.stripe,f.db,f.config);
  assert.equal(mismatch.launchState,'mismatch');assert.equal(failed(mismatch,'launch_cutoff'),true);
  f.state.launch=null;assert.equal((await runBillingPreflight(f.stripe,f.db,f.config)).launchState,'unconfigured');
  for(const launchAt of [undefined,'not-a-date','2099-02-30T00:00:00Z']){const g=fixture();g.config.launchAt=launchAt;assert.equal(failed(await runBillingPreflight(g.stripe,g.db,g.config),'configuration'),true);assert.equal(g.calls.length,0);}
});

test('wrong account stops subsequent inspection and invalid configuration performs no reads', async () => {
  const wrong = fixture(); wrong.state.account.id = 'acct_other';
  assert.equal(failed(await runBillingPreflight(wrong.stripe, wrong.db, wrong.config), 'account_identity'), true);
  assert.deepEqual(wrong.calls, ['account.read']);
  for (const patch of [{ mode: 'disabled' }, { key: 'sk_live_private_fixture' }, { webhookSecret: '' }, { origin: 'https://billing.example.test/unexpected' }]) {
    const f = fixture();
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, { ...f.config, ...patch }), 'configuration'), true);
    assert.deepEqual(f.calls, []);
  }
});

test('live readiness fails closed; unavailable capability status is reported as manual', async () => {
  for (const patch of [{ charges_enabled: false }, { details_submitted: false }]) {
    const f = fixture('live'); Object.assign(f.state.account, patch);
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'account_ready'), true);
  }
  const inactive = fixture('live'); inactive.state.account.capabilities.card_payments = 'inactive';
  assert.equal(failed(await runBillingPreflight(inactive.stripe, inactive.db, inactive.config), 'card_payments'), true);
  const unknown = fixture('live'); delete unknown.state.account.capabilities;
  const result = await runBillingPreflight(unknown.stripe, unknown.db, unknown.config);
  assert.equal(result.passed, true);
  assert.ok(result.checks.some(check => check.name === 'card_payments' && check.status === 'manual'));
});

test('price mode, amount, cadence and active product must match the offer', async () => {
  for (const patch of [{ livemode: true }, { active: false }, { currency: 'eur' }, { unit_amount: 1400 },
    { recurring: { interval: 'year', interval_count: 1, usage_type: 'licensed' } },
    { recurring: { interval: 'month', interval_count: 2, usage_type: 'licensed' } },
    { recurring: { interval: 'month', interval_count: 1, usage_type: 'metered' } }, { billing_scheme: 'tiered' }]) {
    const f = fixture(); Object.assign(f.state.price, patch);
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'price'), true);
  }
  for (const patch of [{ livemode: true }, { active: false }, { deleted: true }]) {
    const f = fixture(); Object.assign(f.state.product, patch);
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'product'), true);
  }
});

test('portal must allow payment updates and invoice history, immediate cancellation without proration, changes or pause', async () => {
  for (const mutate of [p => p.livemode = true, p => p.active = false, p => p.is_default = true,
    p => p.features.subscription_cancel.enabled = false, p => p.features.subscription_cancel.mode = 'at_period_end',
    p => p.features.subscription_cancel.proration_behavior = 'create_prorations',
    p => p.features.subscription_update.enabled = true, p => p.features.subscription_pause.enabled = true,
    p => p.features.payment_method_update.enabled = false, p => p.features.invoice_history.enabled = false]) {
    const f = fixture(); mutate(f.state.portal);
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'portal'), true);
  }
});

test('Managed Payments portal disables cancellation and reactivation controls while retaining payment updates and invoice history', async () => {
  const f = fixture(); f.config.integration = 'managed_payments';
  // Generic cancellation controls can offer "Don't cancel subscription" and
  // remove the provider's finite cancel_at bound, even with immediate mode.
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'portal'), true);
  f.state.portal.features.subscription_cancel.enabled = false;
  assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'portal'), false);
  for (const field of ['payment_method_update', 'invoice_history']) {
    f.state.portal.features[field].enabled = false;
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'portal'), true);
    f.state.portal.features[field].enabled = true;
  }
});

test('restricted keys are supported, and failure, authentication, fraud and status subscriptions are required', async () => {
  const f = fixture(); f.config.key = 'rk_test_restricted_fixture';
  assert.equal((await runBillingPreflight(f.stripe, f.db, f.config)).passed, true);
  for (const required of ['invoice.created', 'invoice.updated', 'invoice.payment_failed', 'invoice.payment_action_required',
    'invoice.finalization_failed', 'invoice.voided', 'invoice.marked_uncollectible', 'customer.subscription.updated', 'radar.early_fraud_warning.created']) {
    assert.ok(REQUIRED_BILLING_EVENTS.includes(required), required);
    const missing = fixture(); missing.state.endpoints[0].enabled_events = REQUIRED_BILLING_EVENTS.filter(name => name !== required);
    assert.equal(failed(await runBillingPreflight(missing.stripe, missing.db, missing.config), 'webhook'), true);
  }
});

test('webhook must have the exact URL, mode, API version and complete event coverage', async () => {
  for (const patch of [{ url: 'https://other.example.test/billing/events' }, { status: 'disabled' },
    { livemode: true }, { api_version: null }, { api_version: '2025-01-01' }, { enabled_events: ['invoice.paid'] }]) {
    const f = fixture(); Object.assign(f.state.endpoints[0], patch);
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'webhook'), true);
  }
  const duplicate = fixture(); duplicate.state.endpoints.push({ ...duplicate.state.endpoints[0], id: 'we_second' });
  assert.equal(failed(await runBillingPreflight(duplicate.stripe, duplicate.db, duplicate.config), 'webhook'), true);
  const all = fixture(); all.state.endpoints[0].enabled_events = ['*'];
  assert.equal((await runBillingPreflight(all.stripe, all.db, all.config)).passed, true);
});

test('missing or mismatched database binding and every missing RPC refuse a technical pass', async () => {
  for (const binding of [null, { mode: 'live', stripe_account_id: 'acct_fixture' }, { mode: 'test', stripe_account_id: 'acct_other' }]) {
    const f = fixture(); f.state.binding = binding;
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'database_binding'), true);
  }
  for (const name of REQUIRED_BILLING_RPCS) {
    const f = fixture(); f.state.health.rpcs[name] = false;
    assert.equal(failed(await runBillingPreflight(f.stripe, f.db, f.config), 'database_schema'), true, name);
  }
  const absent = fixture(); delete absent.state.health.billing_configuration;
  assert.equal(failed(await runBillingPreflight(absent.stripe, absent.db, absent.config), 'database_schema'), true);
});

test('provider and database failures reveal neither raw messages nor identifiers', async () => {
  const f = fixture();
  f.stripe.prices.retrieve = async () => { throw new Error('sk_test_private_fixture https://secret.example.test student@example.edu'); };
  f.db.rpc = async () => ({ error: new Error('private_database_hostname') });
  const result = await runBillingPreflight(f.stripe, f.db, f.config);
  assert.equal(result.passed, false);
  assert.equal(failed(result, 'price'), true);
  assert.equal(failed(result, 'database_schema'), true);
  assert.doesNotMatch(JSON.stringify(result), /private|example|acct_|price_|whsec_|https:/);
});

test('CLI emits only technical check results and uses nonzero status for failures', async () => {
  const f = fixture(); const output = [];
  const deps = { createServices: async () => f, write: value => output.push(value) };
  assert.equal(await runCli([], deps), 0);
  assert.equal(JSON.parse(output[0]).passed, true);
  assert.doesNotMatch(output[0], /sk_test|whsec_|acct_|example|https:/);
  f.state.binding = null;
  assert.equal(await runCli([], deps), 1);
  assert.equal(JSON.parse(output[1]).passed, false);
});

test('CLI refuses mutation flags before service creation and redacts startup errors', async () => {
  let created = false; const output = [];
  const deps = { createServices: async () => { created = true; throw new Error('sk_live_secret'); }, write: value => output.push(value) };
  assert.equal(await runCli(['--apply'], deps), 1);
  assert.equal(created, false);
  assert.equal(await runCli([], deps), 1);
  assert.equal(created, true);
  assert.doesNotMatch(output.join(''), /sk_live_secret/);
});

test('the installed Stripe SDK makes only GET requests and follows webhook pagination', async () => {
  const f = fixture(); const requests = [];
  const stripe = new Stripe(f.config.key, {
    apiVersion: '2026-10-28.endive', maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async (input, options) => {
      const url = new URL(input);
      requests.push({ path: url.pathname, method: options.method, after: url.searchParams.get('starting_after') });
      assert.equal(options.method, 'GET');
      const objects = {
        '/v1/account': f.state.account,
        '/v1/prices/price_fixture': f.state.price,
        '/v1/products/prod_fixture': f.state.product,
        '/v1/billing_portal/configurations/bpc_fixture': f.state.portal,
      };
      let body = objects[url.pathname];
      if (url.pathname === '/v1/webhook_endpoints') {
        body = { object: 'list', url: '/v1/webhook_endpoints',
          data: url.searchParams.has('starting_after') ? f.state.endpoints : [{ ...f.state.endpoints[0], id: 'we_old', url: 'https://old.example.test/billing/events' }],
          has_more: !url.searchParams.has('starting_after') };
      }
      assert.ok(body, 'unexpected provider operation');
      return Response.json(body);
    }),
  });
  const result = await runBillingPreflight(stripe, f.db, f.config);
  assert.equal(result.passed, true);
  assert.equal(requests.length, 6);
  assert.deepEqual(requests.filter(request => request.path === '/v1/webhook_endpoints').map(request => request.after), [null, 'we_old']);
});
