import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessFor, planFor, purchaseMembershipFor } from '../../lib/billing/membership.ts';
import { emptyBillingState } from '../../lib/billing/entitlement-core.ts';

const T = Date.parse('2026-12-01T00:00:00.000Z');
const iso = value => new Date(value).toISOString();
const grant = { id: 'founding-launch:owner', source: 'founding', startsAt: iso(T), expiresAt: iso(T + 365 * 86400000) };
function fixture({ configured = true, launched = true, founder = false, now = T, error = null } = {}) {
  const row = { user_id: 'owner', version: founder ? 1 : 0, state: { ...emptyBillingState(), grants: founder ? [grant] : [] }, stripe_customer_id: null, stripe_subscription_id: null };
  const calls = [];
  const db = {
    async rpc(name, args) {
      calls.push(name); assert.equal(name, 'ensure_billing_launch_membership'); assert.deepEqual(args, { p_user_id: 'owner' });
      return { data: { configured, launched, startsAt: configured ? iso(T) : null, evaluatedAt: iso(now), row }, error };
    },
    from(table) {
      assert.equal(table, 'blocks'); calls.push(table);
      const q = { select() { return q; }, eq() { return q; }, gt() { return q; }, order() { return q; }, async range() { return { data: [] }; } }; return q;
    },
  };
  return { db, row, calls };
}

test('missing or future activation keeps practice free and rejects checkout before any provider work', async () => {
  for (const options of [{ configured: false, launched: false }, { launched: false, now: T - 1 }]) {
    const f = fixture(options);
    assert.equal((await accessFor(f.db, 'owner', T - 1, true)).full, true);
    const plan = await planFor(f.db, 'owner', T - 1, true);
    assert.equal(plan.full, true); assert.equal(plan.canCheckout, false);
    assert.equal(f.calls.includes('blocks'), false);
    await assert.rejects(purchaseMembershipFor(f.db, 'owner'), /launch is not active/);
  }
});

test('a founder is granted before access, plan, or purchase admission and has no weekly gate', async () => {
  const f = fixture({ founder: true });
  const access = await accessFor(f.db, 'owner', T, true);
  assert.equal(access.full, true); assert.equal(access.until, grant.expiresAt);
  const plan = await planFor(f.db, 'owner', T, true);
  assert.equal(plan.source, 'founding'); assert.equal(plan.canCheckout, false);
  assert.equal(f.calls.includes('blocks'), false);
  await assert.rejects(purchaseMembershipFor(f.db, 'owner'), /full access is already available/);
});

test('accounts at or after cutoff have no founding grant and use the ordinary free allowance', async () => {
  const f = fixture();
  assert.equal((await accessFor(f.db, 'owner', T, true)).full, false);
  const plan = await planFor(f.db, 'owner', T, true);
  assert.equal(plan.canCheckout, true); assert.equal(plan.source, null);
  assert.deepEqual(f.calls, ['ensure_billing_launch_membership', 'ensure_billing_launch_membership', 'blocks']);
});

test('late first visits never restart the fixed founding year', async () => {
  const f = fixture({ founder: true, now: T + 365 * 86400000 });
  assert.equal((await accessFor(f.db, 'owner', T + 365 * 86400000, true)).full, false);
  assert.equal((await planFor(f.db, 'owner', T + 365 * 86400000, true)).canCheckout, true);
  assert.equal(f.row.state.grants[0].expiresAt, grant.expiresAt);
});

test('billing-off access makes no launch or membership call; database failure cannot bypass the active gate', async () => {
  assert.equal((await accessFor({}, 'owner', T, false)).full, true);
  const f = fixture({ error: new Error('unavailable') });
  await assert.rejects(accessFor(f.db, 'owner', T, true), /unavailable/);
  await assert.rejects(purchaseMembershipFor(f.db, 'owner'), /unavailable/);
});

import { startCheckout } from '../../lib/billing/checkout.ts';
import { startManagedCheckout } from '../../lib/billing/managed-checkout.ts';
import { fixture as providerFixture, config, USER, T as providerNow, iso as providerIso } from './billing-fixtures.mjs';
import { PAYMENT_MANDATE_VERSION } from '../../lib/billing/terms.ts';

test('both real Checkout adapters check launch and founding access before any provider call or reservation', async () => {
  for (const managed of [false, true]) {
    for (const state of ['unconfigured', 'scheduled', 'founder']) {
      const f = providerFixture();
      if (state !== 'founder') { f.launched = false; f.launchConfigured = state === 'scheduled'; }
      else f.row.state.grants.push({ id: `founding-launch:${USER}`, source: 'founding', startsAt: providerIso(providerNow - 1), expiresAt: providerIso(providerNow + 365 * 86400000) });
      const start = managed
        ? () => startManagedCheckout(f.db, f.stripe, { ...config, integration: 'managed_payments' }, USER, providerNow, { version: PAYMENT_MANDATE_VERSION, payments: 4 })
        : () => startCheckout(f.db, f.stripe, config, USER, providerNow);
      await assert.rejects(start, state === 'founder' ? /full access/ : /launch is not active/);
      assert.deepEqual(f.calls.map(call => call.method), ['db.ensure_billing_launch_membership']);
    }
  }
});

test('database time protects the launch boundary even when the application clock differs', async () => {
  const f = fixture({ founder: true, now: T });
  assert.equal((await accessFor(f.db, 'owner', T - 1, true)).full, true);
  assert.equal((await planFor(f.db, 'owner', T + 400 * 86400000, true)).canCheckout, false);
  await assert.rejects(purchaseMembershipFor(f.db, 'owner'), /full access/);
});


test('configured application and database launch instants must match before access or purchase admission', async () => {
  const previous = process.env.BILLING_LAUNCH_AT;
  process.env.BILLING_LAUNCH_AT = iso(T + 1);
  try {
    const f = fixture();
    await assert.rejects(accessFor(f.db, 'owner', T, true), /configuration mismatch/);
    await assert.rejects(purchaseMembershipFor(f.db, 'owner'), /configuration mismatch/);
  } finally {
    if (previous === undefined) delete process.env.BILLING_LAUNCH_AT;
    else process.env.BILLING_LAUNCH_AT = previous;
  }
});
