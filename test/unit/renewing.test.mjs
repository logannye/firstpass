// Renewing plans: US$9 a month or US$99 a year, charged again each period
// until the buyer cancels.
//
// What these hold, in the order a plan lives: Checkout opens only when the
// server's switch offers it, for the plan the buyer chose, and nothing else
// is under way; a payment is believed only if every figure on it matches what
// the buyer agreed to; each paid period is granted once however many times it
// is reported; a renewal extends access and a failed one does not; cancelling
// stops the next charge and keeps what was paid for; a full refund or a
// dispute ends the period it paid for and the plan with it; and none of it
// touches the capped monthly machinery or earns the further year.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startRenewing, settleRenewingSession, reconcileRenewingInvoice, syncRenewingSubscription, cancelRenewing, checkRenewing,
  verifiedRenewingPrice, isRenewingSession, isRenewingMetadata, RenewingRefusal, RENEWING_UNCONFIRMED_ALERT,
} from '../../lib/billing/renewing.ts';
import { handleBillingEvent } from '../../lib/billing/events.ts';
import { planFor } from '../../lib/billing/membership.ts';
import { prepareBillingDeletion } from '../../lib/billing/stripe-deletion.ts';
import { resolveOwnedSubscription, resolveOwnedInvoice } from '../../lib/billing/ownership.ts';
import { entitlement, applyPassPayment, applyGrant, emptyBillingState, validateBillingState } from '../../lib/billing/entitlement-core.ts';
import { RENEWING_TERMS_VERSION, RENEWING_PLANS, RENEWAL_GRACE_MS, PAYMENT_MANDATE_VERSION, ONE_PAYMENT_TERMS_VERSION, supportedPaymentMandate, renewingPlan } from '../../lib/billing/terms.ts';
import { billingConfig } from '../../lib/billing/stripe.ts';
import { fullAccessOffer, onePaymentOffered, renewingOffered, renewingPriceIds, renewingSwitch } from '../../lib/billing/runtime.ts';
import { LEGAL } from '../../lib/site/legal.ts';
import { env } from './billing-fixtures.mjs';
import { renewingFixture, config, T, USER, PRICES, AMOUNTS, SPAN, iso, RENEWING_MARKER } from './renewing-fixtures.mjs';

const DAY = 86400000, MINUTE = 60000;
const ON = { BILLING_RENEWING: '1', STRIPE_RENEWING_MONTHLY_PRICE_ID: PRICES.monthly, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: PRICES.annual };
const access = f => entitlement(f.member.state, f.now, true);
const consent = plan => ({ version: RENEWING_TERMS_VERSION, plan });
const start = (f, plan = 'monthly', overrides = {}) => startRenewing(f.db, f.stripe, { ...config, ...overrides }, USER, f.now, consent(plan));
const deliver = (f, event) => handleBillingEvent(f.db, f.stripe, config, event);
async function opened(f = renewingFixture(), plan = 'monthly') {
  const { url } = await start(f, plan);
  return { f, url, session: [...f.sessions.values()].at(-1), row: f.rows.at(-1) };
}
// An account that has paid on Checkout and whose payment has been confirmed.
async function subscribed(f = renewingFixture(), plan = 'monthly') {
  const o = await opened(f, plan);
  const paid = f.pay(o.session.id);
  await deliver(f, f.sessionEvent('checkout.session.completed', o.session.id));
  return { ...o, ...paid };
}
// Everything a renewing plan must never call or read. An unlisted RPC or
// table already throws in the fixture; this names the ones that matter.
const CAPPED_RPCS = ['reserve_billing_checkout', 'prepare_billing_managed_checkout', 'link_billing_managed_checkout', 'link_billing_provider',
  'claim_billing_managed_cap', 'resolve_billing_managed_cap', 'abandon_billing_managed_checkout', 'assert_billing_purchase_health',
  'billing_purchase_health', 'commit_billing_payment_status', 'mark_billing_stopping', 'reserve_billing_one_payment', 'settle_billing_one_payment'];
const CAPPED_TABLES = ['billing_cap_jobs', 'billing_managed_mandates', 'billing_alerts', 'billing_cap_worker_health', 'billing_cap_monitor_health'];
function assertUntouched(f) {
  for (const name of CAPPED_RPCS) assert.equal(f.rpcNames().includes(name), false, `${name} was called`);
  for (const table of CAPPED_TABLES) assert.equal(f.tablesRead().includes(table), false, `${table} was read`);
}

test('the prices are the ones the site states: US$9 a month and US$99 a year', () => {
  assert.deepEqual(RENEWING_PLANS, { monthly: { usd: 9, interval: 'month' }, annual: { usd: 99, interval: 'year' } });
  assert.equal(LEGAL.payments.monthlyUsd, 9);
  assert.equal(LEGAL.payments.annualUsd, 99);
  assert.equal(renewingPlan('monthly') && renewingPlan('annual'), true);
  for (const other of ['weekly', '', null, undefined, 'Monthly', 9]) assert.equal(renewingPlan(other), false, String(other));
});

test('the switch is off unless it is set with both prices, and a half-made setting stays off', () => {
  assert.equal(renewingOffered({}), false);
  assert.equal(fullAccessOffer({}), 'capped');
  assert.equal(fullAccessOffer(ON), 'renewing');
  for (const settings of [{ BILLING_RENEWING: '1' }, { ...ON, BILLING_RENEWING: 'true' }, { ...ON, BILLING_RENEWING: '0' },
    { ...ON, STRIPE_RENEWING_MONTHLY_PRICE_ID: '' }, { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: undefined },
    { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: 'prod_notaprice' },
    { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: undefined, STRIPE_RENEWING_ANNUAL_PRICE_ID: 'price_legacy89' },
    // One price for both plans would charge the monthly price for a year, or the reverse.
    { ...ON, STRIPE_RENEWING_ANNUAL_99_PRICE_ID: PRICES.monthly }, { ...ON, BILLING_INTEGRATION: 'standard' }]) {
    assert.equal(renewingOffered(settings), false, JSON.stringify(settings));
    assert.equal(fullAccessOffer(settings), 'capped', JSON.stringify(settings));
  }
  assert.equal(renewingSwitch({ BILLING_RENEWING: '1' }), true, 'the preflight can still see a switch with no usable prices');
  assert.deepEqual(renewingPriceIds(ON), PRICES);
  // While it is on it replaces the one-payment offer, whose own switch may stay set.
  const both = { ...ON, BILLING_ONE_PAYMENT: '1', STRIPE_ONE_PAYMENT_PRICE_ID: 'price_onepayment' };
  assert.equal(fullAccessOffer(both), 'renewing');
  assert.equal(onePaymentOffered(both), false);
  assert.equal(fullAccessOffer({ ...both, BILLING_RENEWING: '' }), 'one_payment', 'and switching it off brings the earlier offer back');
  const built = billingConfig(env.BILLING_ORIGIN, { ...env, ...ON });
  assert.deepEqual([built.renewingOffered, built.renewingSwitch, built.renewingPrices], [true, true, PRICES]);
  assert.equal(billingConfig(env.BILLING_ORIGIN, env).renewingOffered, false);
});

test('Checkout opens for the plan chosen, as a Managed Payments subscription that carries its own marker', async () => {
  for (const plan of ['monthly', 'annual']) {
    const { f, url, session, row } = await opened(renewingFixture(), plan);
    assert.match(url, /^https:\/\/checkout\.stripe\.com\//);
    const [args, options] = f.calls.find(c => c.method === 'checkout.create').args;
    assert.equal(args.mode, 'subscription');
    assert.deepEqual(args.managed_payments, { enabled: true });
    assert.deepEqual(args.line_items, [{ price: PRICES[plan], quantity: 1 }]);
    const metadata = { firstpass_offer: RENEWING_MARKER, renewing_user: USER, renewing_attempt: row.attempt,
      renewing_terms: RENEWING_TERMS_VERSION, renewing_plan: plan, amount_cents: String(AMOUNTS[plan]) };
    assert.deepEqual(args.metadata, metadata);
    assert.deepEqual(args.subscription_data, { metadata, billing_mode: { type: 'flexible' } }, 'every invoice of the subscription is known by the same marker');
    assert.equal(args.client_reference_id, USER);
    assert.equal(options.idempotencyKey, `firstpass-renewing-${row.attempt}`);
    // Nothing a capped purchase is found by, and nothing that changes what is charged.
    for (const key of ['firstpass_plan', 'user_id', 'cycle_id']) assert.equal(key in args.metadata, false, key);
    for (const key of ['discounts', 'allow_promotion_codes', 'payment_method_types', 'automatic_tax', 'currency', 'payment_intent_data']) assert.equal(key in args, false, key);
    assert.equal('trial_period_days' in args.subscription_data, false);
    assert.equal(isRenewingSession(session), true);
    assert.deepEqual([row.status, row.plan, row.amount_cents, row.price_id, row.terms_version, row.session_id],
      ['open', plan, AMOUNTS[plan], PRICES[plan], RENEWING_TERMS_VERSION, session.id]);
    assert.equal(access(f).full, false, 'opening Checkout grants nothing');
    assertUntouched(f);
  }
});

test('Checkout is refused unless the switch offers the plans and the buyer agreed to the current wording for a real plan', async () => {
  const f = renewingFixture();
  for (const overrides of [{ renewingOffered: false }, { renewingPrices: null }, { integration: 'standard' }, { mode: 'live', livePurchasesEnabled: false }]) {
    await assert.rejects(start(f, 'monthly', overrides), /renewing plans are not enabled/, JSON.stringify(overrides));
  }
  for (const given of [undefined, { version: RENEWING_TERMS_VERSION }, { version: RENEWING_TERMS_VERSION, plan: 'weekly' },
    { version: 'firstpass-renewing-step1-v1', plan: 'annual' }, { version: PAYMENT_MANDATE_VERSION, plan: 'monthly' }, { version: ONE_PAYMENT_TERMS_VERSION, plan: 'annual' }, { version: '', plan: 'monthly' }]) {
    await assert.rejects(startRenewing(f.db, f.stripe, config, USER, f.now, given), /payment terms consent is required/, JSON.stringify(given));
  }
  assert.equal(f.count('checkout.create'), 0);
  assert.equal(f.rows.length, 0);
  assert.equal(supportedPaymentMandate(RENEWING_TERMS_VERSION), false, 'it is not a capped mandate, so the recovery worker never has to know it');
});

test('a price that is not exactly the agreed one never opens Checkout', async () => {
  const wrong = [p => { p.unit_amount = 900 + 1; }, p => { p.currency = 'eur'; }, p => { p.active = false; }, p => { p.tax_behavior = 'exclusive'; },
    p => { p.recurring.interval = 'year'; }, p => { p.recurring.interval_count = 2; }, p => { p.recurring.trial_period_days = 7; },
    p => { p.type = 'one_time'; p.recurring = null; }, p => { p.livemode = true; }, p => { p.product.tax_code = 'txcd_other'; }, p => { p.product.active = false; }];
  for (const change of wrong) {
    const f = renewingFixture();
    change(f.prices[PRICES.monthly]);
    await assert.rejects(start(f, 'monthly'), RenewingRefusal, change.toString());
    assert.equal(f.count('checkout.create'), 0);
  }
  const f = renewingFixture();
  await verifiedRenewingPrice(f.stripe, config, PRICES.annual, 'annual', AMOUNTS.annual);
  await assert.rejects(verifiedRenewingPrice(f.stripe, config, PRICES.annual, 'monthly', AMOUNTS.annual), RenewingRefusal, 'the annual price is not a monthly plan');
});

test('a paid Checkout grants the period it paid for, once, and records the plan', async () => {
  for (const plan of ['monthly', 'annual']) {
    const { f, session, sub, invoice, row } = await subscribed(renewingFixture(), plan);
    const periodEnd = (T / 1000 + SPAN[plan]) * 1000;
    assert.deepEqual(f.member.state.passes, [{ id: invoice.id, paidAt: iso(T), expiresAt: iso(periodEnd + RENEWAL_GRACE_MS), status: 'paid', kind: 'renewing',
      ...(plan === 'annual' ? { annualPurchaseAttempt: row.attempt } : {}) }]);
    assert.deepEqual([access(f).full, access(f).until], [true, iso(periodEnd + RENEWAL_GRACE_MS)]);
    assert.deepEqual([row.status, row.subscription_id, row.provider_status, row.current_period_end, row.ends_at],
      ['active', sub.id, 'active', iso(periodEnd), null]);
    // Reported again, by the same event, by another event and by the buyer's return: nothing more is granted.
    const version = f.member.version;
    await deliver(f, f.sessionEvent('checkout.session.completed', session.id, 'evt_again'));
    await deliver(f, f.sessionEvent('checkout.session.completed', session.id, 'evt_again'));
    await deliver(f, f.event('invoice.paid', invoice));
    assert.equal(await settleRenewingSession(f.db, f.stripe, config, session.id), USER);
    assert.equal(f.member.state.passes.length, 1);
    assert.equal(f.member.state.cycles.length + f.member.state.invoices.length + f.member.state.grants.length, 0, 'no capped cycle, invoice or grant is written');
    assert.ok(f.member.version >= version);
    assert.equal(f.alerts.length, 0);
    assertUntouched(f);
  }
});

test('the invoice event can arrive before the Checkout event and is confirmed all the same', async () => {
  const { f, session } = await opened();
  const { invoice, sub } = f.pay(session.id);
  await deliver(f, f.event('invoice.paid', invoice));
  assert.equal(access(f).full, true);
  assert.deepEqual([f.rows[0].status, f.rows[0].subscription_id], ['active', sub.id]);
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(f.member.state.passes.length, 1);
});

test('each renewal that is paid extends access by its own period, and a repeat of it changes nothing', async () => {
  const { f, sub, invoice: first } = await subscribed();
  const second = f.renew(sub.id);
  assert.equal(access(f).full, true, 'the day of grace covers the hour Stripe takes to charge a renewal');
  await deliver(f, f.event('invoice.created', second.invoice));
  await deliver(f, f.event('invoice.paid', second.invoice));
  const end = second.invoice.lines.data[0].period.end * 1000;
  assert.deepEqual(f.member.state.passes.map(p => [p.id, p.status, p.expiresAt]),
    [[first.id, 'paid', iso(first.lines.data[0].period.end * 1000 + RENEWAL_GRACE_MS)], [second.invoice.id, 'paid', iso(end + RENEWAL_GRACE_MS)]]);
  assert.equal(access(f).until, iso(end + RENEWAL_GRACE_MS));
  assert.equal(f.rows[0].current_period_end, iso(end));
  await deliver(f, f.event('invoice.paid', second.invoice));
  await deliver(f, f.event('invoice.updated', second.invoice));
  assert.equal(f.member.state.passes.length, 2);
  const third = f.renew(sub.id);
  await deliver(f, f.event('invoice.paid', third.invoice));
  assert.equal(access(f).until, iso(third.invoice.lines.data[0].period.end * 1000 + RENEWAL_GRACE_MS));
  assertUntouched(f);
});

test('a renewal that is not paid grants nothing: access ends with the time paid for, and resumes if it is paid later', async () => {
  const { f, sub, invoice: first } = await subscribed();
  const paidUntil = first.lines.data[0].period.end * 1000 + RENEWAL_GRACE_MS;
  const failed = f.renew(sub.id, { paid: false });
  await deliver(f, f.event('invoice.payment_failed', failed.invoice));
  await deliver(f, f.event('customer.subscription.updated', failed.sub));
  assert.equal(f.member.state.passes.length, 1);
  assert.equal(access(f).until, iso(paidUntil));
  assert.equal(f.rows[0].provider_status, 'past_due');
  f.now = paidUntil + MINUTE;
  assert.equal(access(f).full, false, 'the plan did not renew, so the account is on the free plan');
  let plan = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([plan.full, plan.renewing.unpaid, plan.renewingCheck, plan.canCheckout, plan.canCancelRenewal], [false, true, true, false, true],
    'an unpaid plan is paid or cancelled, never bought a second time');
  await assert.rejects(start(f), /billing is already in progress/);
  // The retry goes through. "Check payment status" records it even if its event is lost.
  f.payLate(failed.invoice.id);
  assert.deepEqual(await checkRenewing(f.db, f.stripe, config, USER), { settled: true });
  assert.equal(access(f).full, true);
  assert.equal(access(f).until, iso(failed.invoice.lines.data[0].period.end * 1000 + RENEWAL_GRACE_MS));
  plan = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([plan.renewing.unpaid, plan.renewingCheck], [false, undefined]);
});

test('cancelling stops the next charge and keeps the time already paid for', async () => {
  const { f, sub, invoice } = await subscribed();
  const before = access(f).until, periodEnd = invoice.lines.data[0].period.end * 1000;
  assert.deepEqual(await cancelRenewing(f.db, f.stripe, config, USER), { stopped: true, endsAt: iso(periodEnd) });
  assert.deepEqual(f.calls.filter(c => c.method === 'subscriptions.update').map(c => c.args), [[sub.id, { cancel_at_period_end: true }]]);
  assert.equal(f.count('subscriptions.cancel'), 0, 'a paid period is never cut short');
  assert.equal(access(f).until, before);
  assert.deepEqual([f.rows[0].status, f.rows[0].ends_at], ['active', iso(periodEnd)]);
  const plan = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([plan.full, plan.renewing.renewsAt, plan.renewing.endsAt, plan.canCancelRenewal], [true, null, iso(periodEnd), false]);
  // Asked again: nothing more is sent to Stripe.
  assert.deepEqual(await cancelRenewing(f.db, f.stripe, config, USER), { stopped: true, endsAt: iso(periodEnd) });
  assert.equal(f.count('subscriptions.update'), 1);
  // Stripe ends the subscription at the period's end. The plan is over and may be bought again.
  f.now = periodEnd;
  Object.assign(f.subs.get(sub.id), { status: 'canceled', ended_at: periodEnd / 1000 });
  await deliver(f, f.event('customer.subscription.deleted', f.subs.get(sub.id)));
  assert.equal(f.rows[0].status, 'ended');
  f.now = periodEnd + RENEWAL_GRACE_MS + MINUTE;
  assert.equal(access(f).full, false);
  const again = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([again.offer, again.canCheckout, again.renewing], ['renewing', true, undefined]);
  assert.match((await start(f, 'annual')).url, /^https:\/\/checkout\.stripe\.com\//);
});

test('cancelling while a renewal is unpaid, or not yet charged, stops the plan now and closes that invoice', async () => {
  for (const status of ['open', 'draft']) {
    const { f, sub } = await subscribed();
    const due = f.renew(sub.id, { paid: false });
    // For about an hour after a period ends Stripe holds the renewal as a
    // draft and still reports the subscription as active.
    if (status === 'draft') { f.invoices.get(due.invoice.id).status = 'draft'; f.subs.get(sub.id).status = 'active'; }
    const before = access(f).until;
    const result = await cancelRenewing(f.db, f.stripe, config, USER);
    assert.equal(result.stopped, true);
    assert.equal(f.subs.get(sub.id).status, 'canceled', status);
    assert.equal(f.invoices.get(due.invoice.id).status, 'void', 'the charge that was coming is closed');
    assert.equal(f.count('subscriptions.update'), 0);
    assert.equal(access(f).until, before, 'no access was bought by it, so none is removed');
    assert.equal(f.rows[0].status, 'ended');
  }
});

test('cancelling is refused cleanly when there is nothing to cancel or Stripe will not confirm it', async () => {
  const none = renewingFixture();
  await assert.rejects(cancelRenewing(none.db, none.stripe, config, USER), /renewing plan is unavailable/);
  const { f } = await opened();
  await assert.rejects(cancelRenewing(f.db, f.stripe, config, USER), /no renewing plan to cancel/);
  const stuck = await subscribed();
  stuck.f.stripe.subscriptions.update = async id => structuredClone(stuck.f.subs.get(id));
  await assert.rejects(cancelRenewing(stuck.f.db, stuck.f.stripe, config, USER), /could not be stopped/, 'never reported as cancelled when it is not');
});

test('a legacy $89 Checkout, renewal and refund use the saved price even after it is off sale', async () => {
  const { f, session, row } = await opened(renewingFixture(), 'annual');
  // Reconstruct the page and consent as held by Stripe and the database at cutover.
  const priceId = 'price_annual_legacy';
  f.prices[priceId] = { ...f.prices[PRICES.annual], id: priceId, unit_amount: 8900, active: false };
  const priorTerms = 'firstpass-renewing-step1-v1';
  Object.assign(row, { price_id: priceId, amount_cents: 8900, terms_version: priorTerms });
  Object.assign(session, { price: priceId, amount_total: 8900 });
  session.line_items.data[0].price.id = priceId;
  for (const metadata of [session.metadata, session.subscription_data.metadata]) {
    Object.assign(metadata, { renewing_terms: priorTerms, amount_cents: '8900' });
  }
  const first = f.pay(session.id);
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(first.invoice.amount_paid, 8900);
  assert.equal((await planFor(f.db, USER, f.now, true, ON)).renewing.amountUsd, 89);
  const second = f.renew(first.sub.id);
  assert.equal(second.invoice.amount_paid, 8900);
  await deliver(f, f.event('invoice.paid', second.invoice));
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['paid', 'paid']);
  f.charges.get(first.charge.id).amount_refunded = 8900;
  await deliver(f, f.event('charge.refunded', f.charges.get(first.charge.id)));
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['refunded', 'paid']);
  assert.equal(f.subs.get(first.sub.id).status, 'canceled');
  assert.deepEqual(f.alerts, []);
});

test('a first payment refunded in full ends its access and the plan, and a late paid event cannot bring either back', async () => {
  for (const [type, change, status] of [['charge.refunded', c => { c.amount_refunded = c.amount; }, 'refunded'], ['charge.dispute.created', c => { c.disputed = true; }, 'disputed']]) {
    const { f, sub, invoice, charge } = await subscribed();
    change(f.charges.get(charge.id));
    await deliver(f, f.event(type, type === 'charge.refunded' ? f.charges.get(charge.id) : { id: 'dp_1', charge: charge.id }));
    assert.deepEqual(f.member.state.passes.map(p => p.status), [status]);
    assert.equal(access(f).full, false);
    assert.equal(f.subs.get(sub.id).status, 'canceled', 'a refunded buyer is not charged again');
    assert.equal(f.rows[0].status, 'ended');
    await deliver(f, f.event('invoice.paid', invoice));
    assert.deepEqual(f.member.state.passes.map(p => p.status), [status]);
    assert.equal(access(f).full, false);
    assertUntouched(f);
  }
});

test('a first payment already refunded or disputed when it is first confirmed never grants, and the plan is ended', async () => {
  for (const [change, status] of [[c => { c.amount_refunded = c.amount; }, 'refunded'], [c => { c.disputed = true; }, 'disputed']]) {
    const { f, session } = await opened();
    const { sub, charge } = f.pay(session.id);
    change(f.charges.get(charge.id));
    await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
    assert.deepEqual(f.member.state.passes.map(p => p.status), [status]);
    assert.equal(access(f).full, false);
    assert.equal(f.subs.get(sub.id).status, 'canceled', 'a refunded buyer is not charged again');
    assert.equal(f.rows[0].status, 'ended');
    assertUntouched(f);
  }
});

test('an initial annual partial refund disqualifies the referral while preserving paid access through replay', async () => {
  const { f, invoice, charge, row } = await subscribed(renewingFixture(), 'annual');
  const current = f.charges.get(charge.id);
  current.amount_refunded = 1;
  await deliver(f, f.event('charge.refunded', current));
  current.amount_refunded = 0;
  await deliver(f, f.event('invoice.paid', invoice));
  const pass = f.member.state.passes[0];
  assert.deepEqual([pass.annualPurchaseAttempt, pass.partialRefund, pass.status], [row.attempt, true, 'paid']);
});

test('a refund of one renewal reverses that period only; a partial refund reverses nothing', async () => {
  const { f, sub, invoice: first } = await subscribed();
  const second = f.renew(sub.id);
  await deliver(f, f.event('invoice.paid', second.invoice));
  f.charges.get(second.charge.id).amount_refunded = 100;
  await deliver(f, f.event('charge.refunded', f.charges.get(second.charge.id)));
  assert.deepEqual(f.member.state.passes.map(p => p.status), ['paid', 'paid'], 'a partial refund is not a reversal');
  assert.equal(f.subs.get(sub.id).status, 'active');
  f.charges.get(second.charge.id).amount_refunded = AMOUNTS.monthly;
  await deliver(f, f.event('charge.refunded', f.charges.get(second.charge.id)));
  assert.deepEqual(f.member.state.passes.map(p => [p.id, p.status]), [[first.id, 'paid'], [second.invoice.id, 'refunded']]);
  assert.equal(access(f).until, iso(first.lines.data[0].period.end * 1000 + RENEWAL_GRACE_MS), 'the earlier period it paid for stands');
  assert.equal(f.subs.get(sub.id).status, 'canceled');
});

test('a payment that is not exactly what the buyer agreed to grants nothing and is flagged for the owner', async () => {
  const wrong = {
    'a different amount': i => { i.amount_paid = i.total = i.subtotal = i.amount_due = 100; },
    'a discount': i => { i.discounts = ['di_1']; },
    'another price': i => { i.lines.data[0].pricing.price_details.price = 'price_other'; },
    'a proration': i => { i.lines.data[0].parent.subscription_item_details.proration = true; },
    'another currency': i => { i.currency = 'eur'; },
    'a second line': i => { i.lines.data.push(structuredClone(i.lines.data[0])); },
    'a credit': i => { i.starting_balance = -100; },
    'a period that ends before it starts': i => { i.lines.data[0].period.end = i.lines.data[0].period.start; },
  };
  for (const [label, change] of Object.entries(wrong)) {
    const { f, session } = await opened();
    const { invoice } = f.pay(session.id);
    change(f.invoices.get(invoice.id));
    await assert.rejects(deliver(f, f.sessionEvent('checkout.session.completed', session.id)), RenewingRefusal, label);
    assert.equal(access(f).full, false, label);
    assert.equal(f.member.state.passes?.length ?? 0, 0, label);
    assert.deepEqual(f.alerts.map(a => [a.p_kind, a.p_object_id, a.p_user_id]), [[RENEWING_UNCONFIRMED_ALERT, session.id, USER]], label);
  }
  // The same for a subscription that is not the plan agreed to.
  for (const change of [s => { s.items.data[0].quantity = 2; }, s => { s.trial_end = 1; }, s => { s.discounts = ['di_1']; }, s => { s.managed_payments = { enabled: false }; },
    s => { s.metadata.renewing_plan = 'annual'; }, s => { s.metadata.user_id = USER; }, s => { s.schedule = 'sub_sched_1'; }]) {
    const { f, session } = await opened();
    const { sub } = f.pay(session.id);
    change(f.subs.get(sub.id));
    await assert.rejects(deliver(f, f.sessionEvent('checkout.session.completed', session.id)), RenewingRefusal, change.toString());
    assert.equal(access(f).full, false);
    assert.equal(f.alerts.length, 1);
  }
});

test('a session or subscription for another account, or for none, is never granted here', async () => {
  const { f, session } = await opened();
  f.pay(session.id);
  f.sessions.get(session.id).metadata.renewing_user = '44444444-4444-4444-8444-444444444444';
  await assert.rejects(deliver(f, f.sessionEvent('checkout.session.completed', session.id)), RenewingRefusal);
  assert.equal(access(f).full, false);
  // A deleted account is never recreated by a late event.
  const gone = await opened();
  gone.f.pay(gone.session.id);
  gone.f.memberGone = true;
  await deliver(gone.f, gone.f.sessionEvent('checkout.session.completed', gone.session.id));
  assert.equal(gone.f.member.state.passes?.length ?? 0, 0);
  assert.equal(gone.f.rows[0].status, 'open');
});

test('a first payment that settles later grants nothing until it does, and holds the account from buying twice', async () => {
  const { f, session } = await opened();
  f.pay(session.id, { paid: false });
  await deliver(f, f.sessionEvent('checkout.session.completed', session.id));
  assert.equal(access(f).full, false);
  assert.ok(f.rows[0].pending_since);
  f.now += 2 * 3600000;
  const waiting = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([waiting.paymentState, waiting.canCheckout, waiting.canResumeCheckout, waiting.renewingCheck], ['pending', false, false, true]);
  await assert.rejects(start(f), /billing is already in progress/);
  assert.equal(f.count('checkout.create'), 1);
  f.settleAsync(session.id);
  await deliver(f, f.sessionEvent('checkout.session.async_payment_succeeded', session.id));
  assert.equal(access(f).full, true);
  assert.equal(f.rows[0].status, 'active');
  // And one that fails closes the attempt, so the buyer can start again.
  const failed = await opened();
  failed.f.pay(failed.session.id, { paid: false });
  await deliver(failed.f, failed.f.sessionEvent('checkout.session.completed', failed.session.id));
  await deliver(failed.f, failed.f.sessionEvent('checkout.session.async_payment_failed', failed.session.id));
  assert.equal(failed.f.rows[0].status, 'failed');
  assert.equal(access(failed.f).full, false);
});

test('a second press hands back the same page; a page for the other plan is ended before a new one opens', async () => {
  const { f, url, session } = await opened();
  assert.equal((await start(f)).url, url);
  assert.equal(f.count('checkout.create'), 1);
  const other = await start(f, 'annual');
  assert.notEqual(other.url, url);
  assert.equal(f.sessions.get(session.id).status, 'expired', 'two pages can never both take a payment');
  assert.deepEqual(f.rows.map(row => [row.plan, row.status]), [['monthly', 'expired'], ['annual', 'open']]);
});

test('a buyer who returns to a page they already paid on is confirmed, not charged again', async () => {
  const { f, session } = await opened();
  f.pay(session.id);
  assert.deepEqual(await start(f), { settled: true });
  assert.equal(access(f).full, true);
  assert.equal(f.count('checkout.create'), 1);
  const lost = await opened();
  lost.f.pay(lost.session.id);
  assert.deepEqual(await checkRenewing(lost.f.db, lost.f.stripe, config, USER), { settled: true }, '"Check payment status" confirms it when the event is lost');
  assert.equal(access(lost.f).full, true);
  const nothing = renewingFixture();
  assert.deepEqual(await checkRenewing(nothing.db, nothing.stripe, config, USER), { settled: false });
  assert.equal(nothing.calls.some(c => !c.method.startsWith('db.')), false, 'an account with no plan asks nothing of Stripe');
});

test('no purchase of any kind is opened on top of another', async () => {
  const active = await subscribed();
  active.f.now += DAY;
  await assert.rejects(start(active.f), /full access is already available/);
  // A capped monthly purchase under way keeps the account.
  const capped = renewingFixture();
  capped.member.checkout_session_pending = true;
  await assert.rejects(start(capped), /billing is already in progress/);
  assert.equal((await planFor(capped.db, USER, capped.now, true, ON)).offer, 'capped');
  // So does a one-payment purchase being paid (the database refuses it).
  const once = renewingFixture();
  once.onePayments.push({ user_id: USER, status: 'open', expires_at: iso(once.now + 3600000), pending_since: null });
  await assert.rejects(start(once), /one-payment purchase is in progress/);
  assert.equal(once.count('checkout.create'), 0);
  // And an account that already has full access for any reason is not sold a plan.
  const founding = renewingFixture();
  founding.member.state = applyGrant(emptyBillingState(), { id: 'founding:1', source: 'founding', from: T - DAY });
  await assert.rejects(start(founding), /full access is already available/);
});

test('the plan summary carries the offer, the plan and what the dashboard may do with it', async () => {
  const f = renewingFixture();
  const fresh = await planFor(f.db, USER, f.now, true, ON);
  assert.deepEqual([fresh.offer, fresh.canCheckout, fresh.source, fresh.renewing, fresh.renewingCheck], ['renewing', true, null, undefined, undefined]);
  assert.equal((await planFor(f.db, USER, f.now, true, {})).offer, 'capped');
  assert.equal(f.tablesRead().includes('billing_one_payment_purchases'), false);
  const { sub, invoice } = await subscribed(f, 'annual');
  const plan = await planFor(f.db, USER, f.now, true, ON);
  const periodEnd = iso(invoice.lines.data[0].period.end * 1000);
  assert.deepEqual([plan.full, plan.source, plan.canCheckout, plan.canCancelRenewal, plan.canStop, plan.paymentState], [true, 'renewing', false, true, false, null]);
  assert.deepEqual(plan.renewing, { plan: 'annual', amountUsd: 99, renewsAt: periodEnd, endsAt: null, unpaid: false });
  // A plan already bought is shown and can be cancelled with the offer switched off.
  const off = await planFor(f.db, USER, f.now, true, {});
  assert.deepEqual([off.offer, off.renewing?.plan, off.canCancelRenewal, off.source], ['capped', 'annual', true, 'renewing']);
  assert.ok(sub.id);
  // Before its migration is applied the table is missing: that reads as no plan.
  const early = renewingFixture(); early.missingTable = true;
  assert.equal((await planFor(early.db, USER, early.now, true, ON)).renewing, undefined);
});

test('the capped code reads a renewing subscription and its invoices as not its own', async () => {
  const { f, sub, invoice } = await subscribed();
  assert.equal(await resolveOwnedSubscription(f.db, f.stripe, { ...config, priceId: 'price_fixture' }, sub.id), null);
  assert.equal(await resolveOwnedInvoice(f.db, f.stripe, { ...config, priceId: 'price_fixture' }, invoice.id), null);
  assert.equal(isRenewingMetadata(sub.metadata), true);
  assert.equal(isRenewingMetadata({ firstpass_plan: 'firstpass-step1-v1' }), false);
  assert.equal(isRenewingSession({ mode: 'payment', metadata: sub.metadata }), false);
});

test('a renewing plan never earns the further year: only a completed earlier purchase does', () => {
  const state = applyPassPayment(emptyBillingState(), { id: 'in_1', paidAt: iso(T), expiresAt: iso(T + 30 * DAY), kind: 'renewing' });
  assert.throws(() => applyGrant(state, { id: 'promise:1', source: 'promise', from: T }), /promise|paid/i);
  const earlier = applyPassPayment(emptyBillingState(), { id: 'pi_1', paidAt: iso(T), expiresAt: iso(T + 730 * DAY) });
  assert.equal(applyGrant(earlier, { id: 'promise:1', source: 'promise', from: T }).grants.length, 1);
  assert.throws(() => validateBillingState({ ...emptyBillingState(), passes: [{ id: 'in_2', paidAt: iso(T), expiresAt: iso(T + DAY), status: 'paid', kind: 'gift' }] }));
});

test('an early fraud warning on a renewing payment is recorded for the owner and changes no access', async () => {
  const { f, charge } = await subscribed();
  f.rpcNames();
  const before = structuredClone(f.member.state);
  await deliver(f, f.event('radar.early_fraud_warning.created', { id: 'issfr_1', charge: charge.id }));
  assert.deepEqual(f.alerts.map(a => [a.p_kind, a.p_user_id, a.p_object_id]), [['early_fraud_warning', USER, 'issfr_1']]);
  assert.deepEqual(f.member.state, before);
});

test('deleting the account stops the plan so nothing renews for an account that is gone', async () => {
  const { f, sub } = await subscribed();
  await prepareBillingDeletion(f.db, USER, env.BILLING_ORIGIN, { ...env, BILLING_INTEGRATION: 'managed_payments' }, f.stripe);
  assert.equal(f.member.deleting, true);
  assert.equal(f.subs.get(sub.id).status, 'canceled');
  assert.deepEqual(f.calls.filter(c => c.method === 'subscriptions.cancel').map(c => c.args), [[sub.id, { invoice_now: false, prorate: false }]]);
  // A page the buyer has paid on and that is not confirmed yet holds the deletion.
  const paying = await opened();
  paying.f.pay(paying.session.id);
  await assert.rejects(prepareBillingDeletion(paying.f.db, USER, env.BILLING_ORIGIN, { ...env, BILLING_INTEGRATION: 'managed_payments' }, paying.f.stripe), /renewing payment is still being confirmed/);
  assert.equal(paying.f.member.deleting, false, 'the account is not marked while money taken could go unrecorded');
  // A page still open is ended, so it cannot be paid on afterwards.
  const browsing = await opened();
  await prepareBillingDeletion(browsing.f.db, USER, env.BILLING_ORIGIN, { ...env, BILLING_INTEGRATION: 'managed_payments' }, browsing.f.stripe);
  assert.equal(browsing.f.sessions.get(browsing.session.id).status, 'expired');
});

test('the plan record follows the subscription and never moves a period backwards or reopens an ended plan', async () => {
  const { f, sub } = await subscribed();
  const end = f.rows[0].current_period_end;
  f.subs.get(sub.id).items.data[0].current_period_end -= 1000;
  await syncRenewingSubscription(f.db, f.stripe, config, sub.id);
  assert.equal(f.rows[0].current_period_end, end);
  Object.assign(f.subs.get(sub.id), { status: 'canceled', ended_at: f.now / 1000 });
  await syncRenewingSubscription(f.db, f.stripe, config, sub.id);
  assert.equal(f.rows[0].status, 'ended');
  f.subs.get(sub.id).status = 'active';
  await syncRenewingSubscription(f.db, f.stripe, config, sub.id);
  assert.equal(f.rows[0].status, 'ended', 'a late report cannot reopen it');
  assert.equal(await syncRenewingSubscription(f.db, f.stripe, config, sub.id), USER);
  assert.equal(await reconcileRenewingInvoice(f.db, f.stripe, config, sub.latest_invoice), USER);
});
