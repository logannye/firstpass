// The ledger's half of the one-payment purchase: a pass is one payment that
// buys a fixed span of full access. These hold the arithmetic and, above all,
// that the same payment can never be counted twice or brought back once it
// has been refunded, whatever order its events arrive in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyBillingState, entitlement, beginCycle, applyPayment, applyGrant, validateBillingState,
  applyPassPayment, applyPassRefund, applyPassDispute,
} from '../../lib/billing/entitlement-core.ts';
import { DAY_MS, ONE_PAYMENT_DAYS, ONE_PAYMENT_USD, PAID_UP_DAYS, PRICE_USD, PAYMENTS_TO_CAP, GRANT_DAYS } from '../../lib/billing/terms.ts';
import { LEGAL } from '../../lib/site/legal.ts';

const T = Date.parse('2026-11-15T12:00:00Z');
const iso = (t) => new Date(t).toISOString();
const d = (days) => T + days * DAY_MS;
const pass = (id = 'pi_one', at = T) => ({ id, paidAt: iso(at), expiresAt: iso(at + ONE_PAYMENT_DAYS * DAY_MS) });
const bought = (state = emptyBillingState()) => applyPassPayment(state, pass());

test('the one-payment amount and span are the Terms figures', () => {
  assert.equal(ONE_PAYMENT_USD, LEGAL.payments.onePaymentUsd);
  assert.equal(ONE_PAYMENT_DAYS, LEGAL.payments.onePaymentDays);
  assert.equal(ONE_PAYMENT_USD, 59);
  assert.equal(ONE_PAYMENT_DAYS, 730);
  // The same span the monthly purchase reaches with its last payment, for
  // less than its four payments together.
  assert.equal(ONE_PAYMENT_DAYS, PAID_UP_DAYS);
  assert.ok(ONE_PAYMENT_USD < PRICE_USD * PAYMENTS_TO_CAP);
  // The monthly figures did not move.
  assert.deepEqual([PRICE_USD, PAYMENTS_TO_CAP, PAID_UP_DAYS], [15, 4, 730]);
});

test('one payment buys exactly 730 days of full access from the payment', () => {
  const state = bought();
  assert.deepEqual(state.passes, [{ ...pass(), status: 'paid' }]);
  assert.deepEqual(entitlement(state, T, true), { full: true, until: iso(d(730)), paymentsLeft: 4, cycleId: null });
  assert.equal(entitlement(state, d(730) - 1, true).full, true);
  assert.equal(entitlement(state, d(730), true).full, false);
  assert.equal(entitlement(state, T - 1, true).full, false, 'nothing before the payment');
  // It is not a monthly purchase: no cycle, no invoice, no payment counted.
  assert.deepEqual([state.cycles, state.invoices, state.grants], [[], [], []]);
});

test('the same payment applied again changes nothing', () => {
  const state = bought();
  assert.strictEqual(applyPassPayment(state, pass()), state, 'the very same state comes back');
  let again = state;
  for (let n = 0; n < 5; n++) again = applyPassPayment(again, pass());
  assert.equal(again.passes.length, 1);
  assert.equal(entitlement(again, d(729), true).until, iso(d(730)), 'no second span is added on');
  // The same instant written another way is still the same payment.
  assert.strictEqual(applyPassPayment(state, { ...pass(), paidAt: '2026-11-15T12:00:00.000+00:00' }), state);
});

test('a payment cannot come back under the same identity with a different span', () => {
  const state = bought();
  assert.throws(() => applyPassPayment(state, { ...pass(), expiresAt: iso(d(1460)) }), /pass identity changed/);
  assert.throws(() => applyPassPayment(state, pass('pi_one', d(1))), /pass identity changed/);
  assert.throws(() => applyPassRefund(state, pass('pi_one', d(1))), /pass identity changed/);
  assert.throws(() => applyPassPayment(emptyBillingState(), { id: 'pi_bad', paidAt: iso(T), expiresAt: iso(T) }), /invalid pass period/);
  assert.throws(() => applyPassPayment(emptyBillingState(), { id: 'pi_bad', paidAt: iso(T), expiresAt: iso(T - 1) }), /invalid pass period/);
  assert.throws(() => applyPassPayment(emptyBillingState(), { id: '', paidAt: iso(T), expiresAt: iso(d(1)) }), /invalid billing identity/);
  assert.throws(() => applyPassPayment(emptyBillingState(), { id: 'pi_bad', paidAt: 'yesterday', expiresAt: iso(d(1)) }), /invalid billing date/);
});

test('a full refund ends the access, and a replayed payment cannot bring it back', () => {
  const refunded = applyPassRefund(bought(), pass());
  assert.deepEqual(refunded.passes, [{ ...pass(), status: 'refunded' }], 'the pass is kept, with its outcome');
  assert.deepEqual(entitlement(refunded, d(1), true), { full: false, until: null, paymentsLeft: 4, cycleId: null });
  assert.strictEqual(applyPassPayment(refunded, pass()), refunded, 'a late or repeated "paid" is ignored');
  assert.strictEqual(applyPassRefund(refunded, pass()), refunded);
  assert.equal(entitlement(applyPassPayment(refunded, pass()), d(1), true).full, false);
});

test('a dispute ends the access and outranks a refund in either order', () => {
  const disputed = applyPassDispute(bought(), pass());
  assert.equal(disputed.passes[0].status, 'disputed');
  assert.equal(entitlement(disputed, d(1), true).full, false);
  assert.strictEqual(applyPassRefund(disputed, pass()), disputed, 'a refund does not soften a dispute');
  assert.strictEqual(applyPassPayment(disputed, pass()), disputed);
  assert.equal(applyPassDispute(applyPassRefund(bought(), pass()), pass()).passes[0].status, 'disputed');
});

test('a reversal that arrives before the payment is remembered, so the payment never grants', () => {
  const early = applyPassRefund(emptyBillingState(), pass());
  assert.equal(early.passes[0].status, 'refunded');
  assert.strictEqual(applyPassPayment(early, pass()), early);
  assert.equal(entitlement(early, d(1), true).full, false);
});

test('a later purchase is its own payment and stands on its own', () => {
  const first = applyPassRefund(bought(), pass());
  const second = applyPassPayment(first, pass('pi_two', d(20)));
  assert.deepEqual(second.passes.map(p => [p.id, p.status]), [['pi_one', 'refunded'], ['pi_two', 'paid']]);
  assert.equal(entitlement(second, d(20), true).until, iso(d(750)));
  // Refunding the second leaves nothing; the first stays refunded.
  assert.equal(entitlement(applyPassRefund(second, pass('pi_two', d(20))), d(21), true).full, false);
  assert.throws(() => validateBillingState({ ...second, passes: [second.passes[1], second.passes[1]] }), /duplicate pass/);
});

test('a state written before passes existed is valid and reads exactly as it did', () => {
  const plain = emptyBillingState();
  assert.equal('passes' in plain, false);
  assert.doesNotThrow(() => validateBillingState(plain));
  let monthly = beginCycle(plain, { id: 'cycle-1', startedAt: iso(T) });
  monthly = applyPayment(monthly, { id: 'in_1', cycleId: 'cycle-1', paidAt: iso(T), periodStart: iso(T), periodEnd: iso(d(30)) });
  assert.equal('passes' in monthly, false, 'the monthly path never adds the key');
  assert.deepEqual(entitlement(monthly, d(1), true), { full: true, until: iso(d(30)), paymentsLeft: 3, cycleId: 'cycle-1' });
  for (const passes of [null, {}, 'none', 3]) assert.throws(() => validateBillingState({ ...plain, passes }), /invalid billing state/);
  assert.throws(() => validateBillingState({ ...plain, passes: [{ ...pass(), status: 'pending' }] }), /invalid pass status/);
  assert.throws(() => validateBillingState({ ...plain, passes: [{ ...pass(), expiresAt: iso(T), status: 'paid' }] }), /invalid pass period/);
});

test('a pass and a monthly purchase on one account each keep what they bought', () => {
  // An account that stopped a monthly purchase after one payment, then, once
  // that month ran out, was sold one payment.
  let state = beginCycle(emptyBillingState(), { id: 'cycle-1', startedAt: iso(T) });
  state = applyPayment(state, { id: 'in_1', cycleId: 'cycle-1', paidAt: iso(T), periodStart: iso(T), periodEnd: iso(d(30)) });
  state = applyPassPayment(state, pass('pi_one', d(40)));
  const access = entitlement(state, d(41), true);
  assert.equal(access.full, true); assert.equal(access.until, iso(d(770)), 'the longer of the two');
  assert.deepEqual([access.paymentsLeft, access.cycleId], [3, 'cycle-1'], 'the interrupted count is still on record');
  // Refunding the pass leaves the monthly payment's own month as it was.
  const refunded = applyPassRefund(state, pass('pi_one', d(40)));
  assert.equal(entitlement(refunded, d(20), true).until, iso(d(30)));
  assert.equal(entitlement(refunded, d(41), true).full, false);
});

test('the first-pass promise follows a one-payment purchase that still stands', () => {
  const request = { id: 'promise', source: 'promise', from: d(100) };
  assert.throws(() => applyGrant(emptyBillingState(), request), /paid-up cycle/);
  assert.throws(() => applyGrant(applyPassRefund(bought(), pass()), request), /paid-up cycle/, 'not after a refund');
  assert.throws(() => applyGrant(applyPassPayment(emptyBillingState(), pass('pi_later', d(200))), request), /paid-up cycle/, 'not before the payment');
  const promised = applyGrant(bought(), request);
  // A year added after the purchased access ends, as for a paid-up monthly purchase.
  assert.equal(promised.grants[0].expiresAt, iso(d(730 + GRANT_DAYS.promise)));
  assert.equal(entitlement(promised, d(800), true).full, true);
  assert.strictEqual(applyGrant(promised, request), promised);
});
