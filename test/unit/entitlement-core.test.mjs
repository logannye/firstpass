import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyBillingState, currentCycle, entitlement, beginCycle,
  applyPayment, applyRefund, applyDispute, applyGrant,
} from '../../lib/billing/entitlement-core.ts';
import { DAY_MS, PRICE_USD, PAYMENTS_TO_CAP, PAID_UP_DAYS, REFUND_DAYS } from '../../lib/billing/terms.ts';
import { LEGAL } from '../../lib/site/legal.ts';

const T = Date.parse('2026-11-14T12:00:00Z');
const iso = (t) => new Date(t).toISOString();
const d = (days) => T + days * DAY_MS;
const cycle = (state = emptyBillingState(), id = 'cycle-1', at = T) => beginCycle(state, { id, startedAt: iso(at) });
const invoice = (n, overrides = {}) => ({
  id: `invoice-${n}`, cycleId: 'cycle-1', paidAt: iso(d((n - 1) * 30)),
  periodStart: iso(d((n - 1) * 30)), periodEnd: iso(d(n * 30)), ...overrides,
});
function paidUp() {
  let state = cycle();
  for (let n = 1; n <= 4; n++) state = applyPayment(state, invoice(n));
  return state;
}
const grant = (id, source = 'founding', from = T) => ({ id, source, from });

test('billing uses the terms constants, with one exact day unit', () => {
  assert.equal(PRICE_USD, LEGAL.payments.priceUsd);
  assert.equal(PAYMENTS_TO_CAP, LEGAL.payments.paymentsToCap);
  assert.equal(PAID_UP_DAYS, LEGAL.payments.paidUpDays);
  assert.equal(REFUND_DAYS, LEGAL.payments.refundDays);
  assert.equal(DAY_MS, 86_400_000);
});

test('billing off grants full access without a purchase or a deadline', () => {
  assert.deepEqual(entitlement(null, T, false), { full: true, until: null, paymentsLeft: 4, cycleId: null });
  assert.deepEqual(entitlement(paidUp(), d(1000), false), { full: true, until: null, paymentsLeft: 4, cycleId: null });
});

test('a new free account has four payments available and no access', () => {
  assert.deepEqual(entitlement(null, T, true), { full: false, until: null, paymentsLeft: 4, cycleId: null });
  assert.deepEqual(emptyBillingState(), { cycles: [], invoices: [], grants: [] });
  assert.equal(currentCycle(emptyBillingState()), null);
});

test('payment one grants its paid period, with exact expiry boundaries', () => {
  const state = applyPayment(cycle(), invoice(1));
  assert.deepEqual(entitlement(state, d(30) - 1, true), { full: true, until: iso(d(30)), paymentsLeft: 3, cycleId: 'cycle-1' });
  assert.equal(entitlement(state, d(30), true).full, false);
  assert.equal(entitlement(state, d(30) + 1, true).full, false);
});

test('the fourth payment grants 730 days from the fourth, not first, payment', () => {
  const state = paidUp();
  assert.deepEqual(entitlement(state, d(90), true), { full: true, until: iso(d(90 + 730)), paymentsLeft: 0, cycleId: 'cycle-1' });
  assert.deepEqual(entitlement(state, d(820), true), { full: false, until: iso(d(820)), paymentsLeft: 4, cycleId: null });
});

test('future-dated payments do not grant access or count before they happen', () => {
  const state = paidUp();
  assert.deepEqual(entitlement(state, T - 1, true), { full: false, until: null, paymentsLeft: 4, cycleId: null });
  assert.deepEqual(entitlement(state, d(30) - 1, true), { full: true, until: iso(d(30)), paymentsLeft: 3, cycleId: 'cycle-1' });
});

test('a returner keeps earlier payments in the same cycle even years later', () => {
  let state = applyPayment(applyPayment(cycle(), invoice(1)), invoice(2));
  assert.deepEqual(entitlement(state, d(800), true), { full: false, until: iso(d(60)), paymentsLeft: 2, cycleId: 'cycle-1' });
  assert.throws(() => cycle(state, 'cycle-2', d(800)), /unfinished cycle/);
  state = applyPayment(state, invoice(3, { paidAt: iso(d(800)), periodStart: iso(d(800)), periodEnd: iso(d(830)) }));
  state = applyPayment(state, invoice(4, { paidAt: iso(d(830)), periodStart: iso(d(830)), periodEnd: iso(d(860)) }));
  assert.equal(entitlement(state, d(830), true).until, iso(d(1560)));
});

test('a paid-up account can voluntarily start a fresh cycle only when the cap expires', () => {
  const first = paidUp();
  assert.throws(() => cycle(first, 'cycle-2', d(820) - 1), /paid-up access/);
  let second = cycle(first, 'cycle-2', d(820));
  assert.equal(currentCycle(second).id, 'cycle-2');
  assert.equal(entitlement(second, d(820), true).paymentsLeft, 4);
  second = applyPayment(second, invoice(5, { cycleId: 'cycle-2', paidAt: iso(d(820)), periodStart: iso(d(820)), periodEnd: iso(d(850)) }));
  assert.deepEqual(entitlement(second, d(821), true), { full: true, until: iso(d(850)), paymentsLeft: 3, cycleId: 'cycle-2' });
  assert.equal(second.invoices.length, 5, 'a new cycle retains old invoice identities');
});

test('cycle creation is idempotent and never rewrites an existing identity', () => {
  const state = cycle();
  assert.strictEqual(cycle(state), state);
  assert.throws(() => cycle(state, 'cycle-1', d(1)), /cycle identity/);
});

test('payments are idempotent, keep their original cycle and do not mutate input', () => {
  const before = cycle();
  const unchanged = structuredClone(before);
  const first = applyPayment(before, invoice(1));
  assert.deepEqual(before, unchanged);
  assert.strictEqual(applyPayment(first, invoice(1)), first);
  assert.throws(() => applyPayment(first, invoice(1, { cycleId: 'some-other-cycle' })), /invoice identity/);
  assert.throws(() => applyPayment(first, invoice(1, { periodEnd: iso(d(31)) })), /invoice identity/);
});

test('an invoice cannot buy a fifth valid payment in one cycle, even after expiry', () => {
  assert.throws(() => applyPayment(paidUp(), invoice(5)), /four payments/);
  assert.throws(() => applyPayment(paidUp(), invoice(5, { paidAt: iso(d(900)), periodStart: iso(d(900)), periodEnd: iso(d(930)) })), /four payments/);
});

test('the fourth cap is independent of paid event delivery order', () => {
  let state = cycle();
  for (const n of [4, 2, 1, 3]) state = applyPayment(state, invoice(n));
  assert.deepEqual(entitlement(state, d(100), true), entitlement(paidUp(), d(100), true));
});

test('refunding payment four removes only that invoice and its two-year entitlement', () => {
  const state = applyRefund(paidUp(), invoice(4));
  assert.equal(state.invoices.length, 4, 'the invoice remains in the ledger');
  assert.equal(state.invoices.find((i) => i.id === 'invoice-4').status, 'refunded');
  assert.deepEqual(entitlement(state, d(91), true), { full: false, until: iso(d(90)), paymentsLeft: 1, cycleId: 'cycle-1' });
  const replaced = applyPayment(state, invoice(5, { paidAt: iso(d(100)), periodStart: iso(d(100)), periodEnd: iso(d(130)) }));
  assert.equal(entitlement(replaced, d(101), true).until, iso(d(830)));
});

test('paid then refunded then a paid replay cannot revive a refunded invoice', () => {
  const refunded = applyRefund(applyPayment(cycle(), invoice(1)), invoice(1));
  assert.strictEqual(applyPayment(refunded, invoice(1)), refunded);
  assert.strictEqual(applyRefund(refunded, invoice(1)), refunded);
  assert.equal(entitlement(refunded, T, true).full, false);
  assert.equal(entitlement(refunded, T, true).paymentsLeft, 4);
});

test('a refund delivered before its paid event remains terminal', () => {
  const refunded = applyRefund(cycle(), invoice(1));
  const replayed = applyPayment(refunded, invoice(1));
  assert.strictEqual(replayed, refunded);
  assert.equal(replayed.invoices.length, 1);
  assert.equal(entitlement(replayed, d(1), true).until, null);
});

test('disputes remain terminal across payment and refund replays', () => {
  const disputed = applyDispute(applyPayment(cycle(), invoice(1)), invoice(1));
  assert.strictEqual(applyPayment(disputed, invoice(1)), disputed);
  assert.strictEqual(applyDispute(disputed, invoice(1)), disputed);
  assert.strictEqual(applyRefund(disputed, invoice(1)), disputed);
  const reversed = applyDispute(applyRefund(cycle(), invoice(1)), invoice(1));
  assert.deepEqual(reversed, disputed);
});

test('an older refund does not erase a later valid payment period', () => {
  const state = applyRefund(applyPayment(applyPayment(cycle(), invoice(1)), invoice(2)), invoice(1));
  assert.equal(entitlement(state, d(40), true).until, iso(d(60)));
  assert.equal(entitlement(state, d(40), true).full, true);
});

test('a refund of an old cycle cannot reset the current cycle or its access', () => {
  let state = cycle(paidUp(), 'cycle-2', d(820));
  state = applyPayment(state, invoice(5, { cycleId: 'cycle-2', paidAt: iso(d(820)), periodStart: iso(d(820)), periodEnd: iso(d(850)) }));
  state = applyRefund(state, invoice(4));
  assert.deepEqual(entitlement(state, d(821), true), { full: true, until: iso(d(850)), paymentsLeft: 3, cycleId: 'cycle-2' });
});

test('founding and assistance grants keep their separate dates after cap refunds', () => {
  let state = applyGrant(paidUp(), grant('founder'));
  state = applyGrant(state, grant('assistance', 'assistance'));
  assert.equal(entitlement(state, d(91), true).until, iso(d(820)));
  state = applyRefund(state, invoice(4));
  assert.equal(entitlement(state, d(91), true).until, iso(d(730)));
  assert.equal(state.grants.find((g) => g.id === 'founder').expiresAt, iso(d(365)));
  assert.equal(state.grants.find((g) => g.id === 'assistance').expiresAt, iso(d(730)));
});

test('a payment does not shorten a grant and a grant does not shorten paid access', () => {
  const granted = applyGrant(cycle(), grant('founder'));
  assert.equal(entitlement(applyPayment(granted, invoice(1)), T, true).until, iso(d(365)));
  assert.equal(entitlement(applyGrant(paidUp(), grant('founder')), d(91), true).until, iso(d(820)));
});

test('grant delivery is idempotent by id and checks its original request', () => {
  const first = applyGrant(emptyBillingState(), grant('founder'));
  assert.strictEqual(applyGrant(first, grant('founder')), first);
  assert.throws(() => applyGrant(first, grant('founder', 'founding', d(1))), /grant identity/);
  assert.throws(() => applyGrant(first, grant('founder', 'assistance')), /grant identity/);
});

test('the promise requires a paid-up cycle and adds a year from the later date', () => {
  assert.throws(() => applyGrant(cycle(), grant('promise', 'promise')), /paid-up cycle/);
  const early = applyGrant(paidUp(), grant('promise', 'promise', d(100)));
  assert.equal(entitlement(early, d(101), true).until, iso(d(1185)));
  assert.strictEqual(applyGrant(early, grant('promise', 'promise', d(100))), early);
  const late = applyGrant(paidUp(), grant('promise', 'promise', d(900)));
  assert.equal(entitlement(late, d(901), true).until, iso(d(1265)));
});

test('a granted promise is preserved independently if an invoice is later disputed', () => {
  const promised = applyGrant(paidUp(), grant('promise', 'promise', d(100)));
  const disputed = applyDispute(promised, invoice(4));
  assert.equal(entitlement(disputed, d(101), true).until, iso(d(1185)));
});

test('future grants do not grant access before their start', () => {
  const state = applyGrant(emptyBillingState(), grant('later', 'assistance', d(10)));
  assert.equal(entitlement(state, d(10) - 1, true).full, false);
  assert.equal(entitlement(state, d(10), true).until, iso(d(740)));
});

test('malformed invoice records and unknown cycles are rejected before a state change', () => {
  assert.throws(() => applyPayment(cycle(), invoice(1, { cycleId: 'missing' })), /unknown cycle/);
  assert.throws(() => applyPayment(cycle(), invoice(1, { paidAt: 'bad' })), /date/);
  assert.throws(() => applyPayment(cycle(), invoice(1, { periodEnd: iso(T) })), /period/);
  assert.throws(() => applyPayment(cycle(), invoice(1, { paidAt: iso(T - 1) })), /before.*cycle/);
  assert.throws(() => beginCycle(emptyBillingState(), { id: '', startedAt: iso(T) }), /identity/);
});

test('malformed persisted ledgers fail closed rather than granting unverifiable access', () => {
  const state = paidUp();
  assert.throws(() => entitlement({ ...state, invoices: [...state.invoices, state.invoices[0]] }, d(100), true), /duplicate invoice/);
  assert.throws(() => entitlement({ ...state, grants: [{ id: 'bad', source: 'founding', startsAt: iso(T), expiresAt: 'bad' }] }, T, true), /date/);
});
