import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as settings from '../../lib/billing/stripe.ts';
import * as runtime from '../../lib/billing/runtime.ts';

const env = { BILLING_PROVIDER_MODE: 'test', BILLING_LIVE: '0', BILLING_ORIGIN: 'http://localhost:3252',
  STRIPE_SECRET_KEY: 'rk_test_fixture', STRIPE_ACCOUNT_ID: 'acct_fixture', STRIPE_PRICE_ID: 'price_fixture',
  STRIPE_WEBHOOK_SECRET: 'whsec_fixture', STRIPE_PORTAL_CONFIGURATION_ID: 'bpc_fixture' };
const config = delta => settings.billingConfig(env.BILLING_ORIGIN, { ...env, ...delta });

test('provider servicing is explicitly configured independently of new purchases', () => {
  assert.equal(runtime.billingLive(env), false);
  assert.equal(runtime.serviceConfigured(env), true);
  for (const mode of [undefined, '', 'disabled', 'TEST', '1']) assert.equal(runtime.serviceConfigured({ BILLING_PROVIDER_MODE: mode }), false);
  assert.throws(() => config({ BILLING_PROVIDER_MODE: 'disabled' }));
});

test('sandbox configuration accepts restricted keys and a local production build without permitting the production site', () => {
  assert.equal(config().mode, 'test');
  assert.equal(config({ NODE_ENV: 'production' }).accountId, 'acct_fixture');
  assert.equal(config({ STRIPE_SECRET_KEY: 'sk_test_fixture' }).mode, 'test');
  for (const delta of [{ STRIPE_SECRET_KEY: 'rk_live_fixture' }, { STRIPE_ACCOUNT_ID: '' }, { VERCEL_ENV: 'production' }]) assert.throws(() => config(delta));
  for (const origin of ['https://www.firstpassmd.com', 'https://firstpassmd.com']) assert.throws(() => settings.billingConfig(origin, { ...env, BILLING_ORIGIN: origin }));
});

test('remote sandbox requires HTTPS and an explicit preview environment and exact origin', () => {
  const origin = 'https://firstpass-fixture.vercel.app';
  const preview = { ...env, NODE_ENV: 'production', VERCEL_ENV: 'preview', BILLING_ORIGIN: origin };
  assert.equal(settings.billingConfig(origin + '/billing/events', preview).origin, origin);
  assert.throws(() => settings.billingConfig(origin, { ...preview, VERCEL_ENV: undefined }));
  assert.throws(() => settings.billingConfig(origin, { ...preview, BILLING_ORIGIN: 'http://firstpass-fixture.vercel.app' }));
  assert.throws(() => settings.billingConfig('https://another.vercel.app', preview));
  for (const suffix of ['/unexpected', '?key=value', '#hash']) assert.throws(() => settings.billingConfig(origin, { ...preview, BILLING_ORIGIN: origin + suffix }));
});

test('live servicing requires the canonical production environment, but is not a new-purchase authorization', () => {
  const origin = 'https://firstpassmd.com';
  const live = { ...env, BILLING_PROVIDER_MODE: 'live', STRIPE_SECRET_KEY: 'rk_live_fixture', BILLING_ORIGIN: origin, NODE_ENV: 'production', VERCEL_ENV: 'production' };
  for (const path of ['/billing/events', '/api/billing/checkout']) {
    assert.equal(settings.billingConfig(origin + path, live).mode, 'live');
    assert.equal(settings.billingConfig(origin + path, live).origin, origin);
    assert.throws(() => settings.billingConfig('https://www.firstpassmd.com' + path, live));
  }
  assert.throws(() => settings.billingConfig('https://www.firstpassmd.com/billing/events', { ...live, BILLING_ORIGIN: 'https://www.firstpassmd.com' }));
  assert.throws(() => settings.billingConfig(origin, { ...live, BILLING_ORIGIN: 'https://firstpassmd.com:8443' }));
  for (const delta of [{ NODE_ENV: 'test' }, { VERCEL_ENV: 'preview' }, { STRIPE_SECRET_KEY: 'rk_test_fixture' }]) assert.throws(() => settings.billingConfig(origin, { ...live, ...delta }));
});

test('database/account mismatch prevents provider access; correct binding verifies the authenticated Stripe account', async () => {
  let reads = 0;
  let row = { mode: 'test', stripe_account_id: 'acct_fixture' };
  const db = { from: table => { assert.equal(table, 'billing_configuration'); return { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: row }) }; } };
  const stripe = { accounts: { retrieveCurrent: async () => { reads++; return { id: 'acct_fixture' }; } } };
  await settings.assertBillingBinding(db, stripe, config());
  assert.equal(reads, 1);
  for (const wrong of [null, { mode: 'live', stripe_account_id: 'acct_fixture' }, { mode: 'test', stripe_account_id: 'acct_other' }]) {
    row = wrong;
    await assert.rejects(settings.assertBillingBinding(db, stripe, config()));
    assert.equal(reads, 1);
  }
  row = { mode: 'test', stripe_account_id: 'acct_fixture' };
  await assert.rejects(settings.assertBillingBinding(db, { accounts: { retrieveCurrent: async () => ({ id: 'acct_other' }) } }, config()));
});
