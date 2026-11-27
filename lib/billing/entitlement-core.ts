import { DAY_MS, GRANT_DAYS, PAID_UP_DAYS, PAYMENTS_TO_CAP } from './terms.ts';

export type PurchaseCycle = { id: string; startedAt: string };
export type InvoiceStatus = 'paid' | 'refunded' | 'disputed';
export type PaymentInvoice = {
  id: string;
  cycleId: string;
  paidAt: string;
  periodStart: string;
  periodEnd: string;
  status: InvoiceStatus;
};
export type InvoiceInput = Omit<PaymentInvoice, 'status'>;
export type GrantSource = keyof typeof GRANT_DAYS;
export type AccessGrant = { id: string; source: GrantSource; startsAt: string; expiresAt: string };
// A one-payment purchase: one charge that buys a fixed span of full access.
// `id` is the payment's own identity (its PaymentIntent), so the same payment
// can never be counted twice. Like an invoice it is never deleted on reversal.
//
// A renewing plan (lib/billing/renewing.ts) records each of its paid invoices
// as a pass of its own, marked `kind: 'renewing'`: `id` is that invoice, and
// the span is the period it paid for. A pass without a kind is a one-payment
// purchase, as every pass written before the renewing plans is.
export type AccessPass = { id: string; paidAt: string; expiresAt: string; status: InvoiceStatus; kind?: 'renewing'; annualPurchaseAttempt?: string; partialRefund?: true };
export type PassInput = Omit<AccessPass, 'status'>;
// `passes` is absent until an account's first one-payment purchase, so every
// state written before it existed is still valid and reads the same.
export type BillingState = { cycles: PurchaseCycle[]; invoices: PaymentInvoice[]; grants: AccessGrant[]; passes?: AccessPass[] };
export type Entitlement = { full: boolean; until: string | null; paymentsLeft: number; cycleId: string | null };

export function emptyBillingState(): BillingState {
  return { cycles: [], invoices: [], grants: [] };
}

function date(value: string): number {
  const parsed = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!Number.isFinite(parsed)) throw new Error('invalid billing date');
  return parsed;
}

function identity(value: string): void {
  if (typeof value !== 'string' || !value.trim() || value.length > 255) throw new Error('invalid billing identity');
}

function time(value: number): void {
  if (!Number.isFinite(value) || !Number.isFinite(new Date(value).getTime())) throw new Error('invalid billing time');
}

function unique<T extends { id: string }>(rows: T[], label: string): void {
  const seen = new Set<string>();
  for (const row of rows) {
    identity(row.id);
    if (seen.has(row.id)) throw new Error(`duplicate ${label}`);
    seen.add(row.id);
  }
}

function invoiceDates(invoice: InvoiceInput, cycles: PurchaseCycle[]): void {
  identity(invoice.id);
  identity(invoice.cycleId);
  const cycle = cycles.find((c) => c.id === invoice.cycleId);
  if (!cycle) throw new Error('unknown cycle');
  if (date(invoice.paidAt) < date(cycle.startedAt)) throw new Error('payment before its cycle');
  if (date(invoice.periodEnd) <= date(invoice.periodStart)) throw new Error('invalid invoice period');
}

// State read from storage is checked before it grants anything. Invoices are
// never deleted on reversal: their identity and terminal outcome outlive every
// duplicate or out-of-order delivery of their paid event.
export function validateBillingState(state: BillingState): void {
  if (!state || !Array.isArray(state.cycles) || !Array.isArray(state.invoices) || !Array.isArray(state.grants)) {
    throw new Error('invalid billing state');
  }
  unique(state.cycles, 'cycle');
  unique(state.invoices, 'invoice');
  unique(state.grants, 'grant');
  for (const cycle of state.cycles) date(cycle.startedAt);
  const paidCounts = new Map<string, number>();
  for (const invoice of state.invoices) {
    invoiceDates(invoice, state.cycles);
    if (!['paid', 'refunded', 'disputed'].includes(invoice.status)) throw new Error('invalid invoice status');
    if (invoice.status === 'paid') paidCounts.set(invoice.cycleId, (paidCounts.get(invoice.cycleId) ?? 0) + 1);
  }
  if ([...paidCounts.values()].some((n) => n > PAYMENTS_TO_CAP)) throw new Error('a cycle may have only four payments');
  for (const grant of state.grants) {
    if (!Object.hasOwn(GRANT_DAYS, grant.source)) throw new Error('invalid grant source');
    if (date(grant.expiresAt) <= date(grant.startsAt)) throw new Error('invalid grant period');
  }
  if (state.passes !== undefined) {
    if (!Array.isArray(state.passes)) throw new Error('invalid billing state');
    unique(state.passes, 'pass');
    for (const pass of state.passes) {
      if (date(pass.expiresAt) <= date(pass.paidAt)) throw new Error('invalid pass period');
      if (!['paid', 'refunded', 'disputed'].includes(pass.status)) throw new Error('invalid pass status');
      if (pass.kind !== undefined && pass.kind !== 'renewing') throw new Error('invalid pass kind');
      if (pass.annualPurchaseAttempt !== undefined && (pass.kind !== 'renewing' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pass.annualPurchaseAttempt))) throw new Error('invalid annual purchase');
      if (pass.partialRefund !== undefined && (!pass.annualPurchaseAttempt || pass.partialRefund !== true)) throw new Error('invalid refund record');
    }
  }
}

// A pass counts from its payment and only while that payment stands.
function paidPasses(state: BillingState, now: number): AccessPass[] {
  return (state.passes ?? []).filter((pass) => pass.status === 'paid' && date(pass.paidAt) <= now);
}

function latestCycle(state: BillingState, now: number = Infinity): PurchaseCycle | null {
  return state.cycles.filter((cycle) => date(cycle.startedAt) <= now)
    .sort((a, b) => date(b.startedAt) - date(a.startedAt) || b.id.localeCompare(a.id))[0] ?? null;
}

export function currentCycle(state: BillingState): PurchaseCycle | null {
  validateBillingState(state);
  return latestCycle(state);
}

function cycleAccess(state: BillingState, cycleId: string, now: number) {
  const paid = state.invoices.filter((i) => i.cycleId === cycleId && i.status === 'paid' && date(i.paidAt) <= now)
    .sort((a, b) => date(a.paidAt) - date(b.paidAt) || a.id.localeCompare(b.id));
  const count = paid.length;
  // A completed purchase cycle buys its stated two years from the fourth
  // payment. Earlier invoice periods remain available if any payment reverses.
  const until = count === PAYMENTS_TO_CAP
    ? date(paid[PAYMENTS_TO_CAP - 1].paidAt) + PAID_UP_DAYS * DAY_MS
    : Math.max(-Infinity, ...paid.map((i) => date(i.periodEnd)));
  return { count, until };
}

function accessUntil(state: BillingState, now: number): number {
  return Math.max(-Infinity,
    ...state.cycles.map((cycle) => cycleAccess(state, cycle.id, now).until),
    ...paidPasses(state, now).map((pass) => date(pass.expiresAt)),
    ...state.grants.filter((grant) => date(grant.startsAt) <= now).map((grant) => date(grant.expiresAt)));
}

export function entitlement(state: BillingState | null, now: number, live: boolean): Entitlement {
  time(now);
  if (!live) return { full: true, until: null, paymentsLeft: PAYMENTS_TO_CAP, cycleId: null };
  state = state ?? emptyBillingState();
  validateBillingState(state);
  const until = accessUntil(state, now);
  const cycle = latestCycle(state, now);
  const purchase = cycle ? cycleAccess(state, cycle.id, now) : null;
  // Expiry permits a voluntary new purchase, never an automatic renewal. An
  // interrupted cycle retains its count, however long the student was away.
  const startAgain = purchase?.count === PAYMENTS_TO_CAP && purchase.until <= now;
  return {
    full: now < until,
    until: Number.isFinite(until) ? new Date(until).toISOString() : null,
    paymentsLeft: startAgain || !purchase ? PAYMENTS_TO_CAP : PAYMENTS_TO_CAP - purchase.count,
    cycleId: cycle && !startAgain ? cycle.id : null,
  };
}

export function beginCycle(state: BillingState, cycle: PurchaseCycle): BillingState {
  validateBillingState(state);
  identity(cycle.id);
  const at = date(cycle.startedAt);
  const existing = state.cycles.find((c) => c.id === cycle.id);
  if (existing) {
    if (date(existing.startedAt) !== at) throw new Error('cycle identity changed');
    return state;
  }
  const previous = latestCycle(state);
  if (previous) {
    if (at <= date(previous.startedAt)) throw new Error('new cycle must follow the current cycle');
    const access = cycleAccess(state, previous.id, at);
    if (access.count < PAYMENTS_TO_CAP) throw new Error('resume the unfinished cycle');
    if (access.until > at) throw new Error('paid-up access has not expired');
  }
  return { ...state, cycles: [...state.cycles, { ...cycle }] };
}

const STATUS_RANK: Record<InvoiceStatus, number> = { paid: 0, refunded: 1, disputed: 2 };

function sameInvoice(a: InvoiceInput, b: InvoiceInput): boolean {
  return a.id === b.id && a.cycleId === b.cycleId &&
    date(a.paidAt) === date(b.paidAt) && date(a.periodStart) === date(b.periodStart) && date(a.periodEnd) === date(b.periodEnd);
}

function applyInvoice(state: BillingState, input: InvoiceInput, status: InvoiceStatus): BillingState {
  validateBillingState(state);
  const existing = state.invoices.find((invoice) => invoice.id === input.id);
  if (existing && !sameInvoice(existing, input)) throw new Error('invoice identity changed');
  invoiceDates(input, state.cycles);
  if (existing && STATUS_RANK[existing.status] >= STATUS_RANK[status]) return state;
  const invoice: PaymentInvoice = { ...input, status };
  const next = {
    ...state,
    invoices: existing
      ? state.invoices.map((old) => old.id === input.id ? invoice : old)
      : [...state.invoices, invoice],
  };
  validateBillingState(next);
  return next;
}

// The integration verifies invoice currency, price and full payment before
// calling this function. The core contains no Stripe objects or credentials.
export function applyPayment(state: BillingState, invoice: InvoiceInput): BillingState {
  return applyInvoice(state, invoice, 'paid');
}

// These represent a full refund or a dispute. Partial refunds are not silently
// turned into full reversals. Reinstatement needs a separate reviewed policy.
export function applyRefund(state: BillingState, invoice: InvoiceInput): BillingState {
  return applyInvoice(state, invoice, 'refunded');
}

export function applyDispute(state: BillingState, invoice: InvoiceInput): BillingState {
  return applyInvoice(state, invoice, 'disputed');
}

function samePass(a: PassInput, b: PassInput): boolean {
  return a.id === b.id && date(a.paidAt) === date(b.paidAt) && date(a.expiresAt) === date(b.expiresAt) && a.kind === b.kind;
}

// Idempotent by the payment's identity: the same pass applied again changes
// nothing, a different span under the same identity is refused, and a refund
// or dispute is terminal (a later or replayed paid event cannot undo it).
function applyPass(state: BillingState, input: PassInput, status: InvoiceStatus): BillingState {
  validateBillingState(state);
  const passes = state.passes ?? [];
  const existing = passes.find((pass) => pass.id === input.id);
  if (existing && !samePass(existing, input)) throw new Error('pass identity changed');
  if (existing?.annualPurchaseAttempt && input.annualPurchaseAttempt && existing.annualPurchaseAttempt !== input.annualPurchaseAttempt) throw new Error('annual purchase identity changed');
  // A partial refund affects referral eligibility but preserves paid access.
  // Once observed, it survives stale reads and subsequent status transitions.
  const addedEvidence = (input.partialRefund && !existing?.partialRefund) || (input.annualPurchaseAttempt && !existing?.annualPurchaseAttempt);
  if (existing && STATUS_RANK[existing.status] >= STATUS_RANK[status] && !addedEvidence) return state;
  const pass: AccessPass = { ...existing, ...input, status: existing && STATUS_RANK[existing.status] > STATUS_RANK[status] ? existing.status : status };
  const next = { ...state, passes: existing ? passes.map((old) => old.id === input.id ? pass : old) : [...passes, pass] };
  // Holds the new pass to the same rules as a stored one: a usable identity
  // and an end after its payment.
  validateBillingState(next);
  return next;
}

// The integration verifies the payment's amount, currency, price and owner
// before calling these (lib/billing/one-payment.ts). Only a full refund or a
// dispute reverses a pass; a partial refund does not.
export function applyPassPayment(state: BillingState, pass: PassInput): BillingState {
  return applyPass(state, pass, 'paid');
}

export function applyPassRefund(state: BillingState, pass: PassInput): BillingState {
  return applyPass(state, pass, 'refunded');
}

export function applyPassDispute(state: BillingState, pass: PassInput): BillingState {
  return applyPass(state, pass, 'disputed');
}

export function applyGrant(
  state: BillingState,
  request: { id: string; source: GrantSource; from: number },
): BillingState {
  validateBillingState(state);
  identity(request.id);
  time(request.from);
  if (!Object.hasOwn(GRANT_DAYS, request.source)) throw new Error('invalid grant source');
  const existing = state.grants.find((grant) => grant.id === request.id);
  if (existing) {
    if (existing.source !== request.source || date(existing.startsAt) !== request.from) throw new Error('grant identity changed');
    return state;
  }
  // The promise follows a completed purchase of either earlier kind: every
  // payment of a capped monthly purchase, or the one payment of a one-payment
  // purchase. A renewing plan does not carry it (the owner's decision of
  // 2026-11-17), so a renewing pass never qualifies.
  if (request.source === 'promise' && !state.cycles.some((cycle) => cycleAccess(state, cycle.id, request.from).count === PAYMENTS_TO_CAP) &&
      !paidPasses(state, request.from).some((pass) => pass.kind !== 'renewing')) {
    throw new Error('the promise requires a paid-up cycle');
  }
  const start = request.source === 'promise' ? Math.max(request.from, accessUntil(state, request.from)) : request.from;
  const grant: AccessGrant = {
    id: request.id, source: request.source, startsAt: new Date(request.from).toISOString(),
    expiresAt: new Date(start + GRANT_DAYS[request.source] * DAY_MS).toISOString(),
  };
  return { ...state, grants: [...state.grants, grant] };
}
