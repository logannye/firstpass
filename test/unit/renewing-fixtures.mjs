// An in-memory account, plan record and Stripe for the renewing-plan tests.
//
// The database half mirrors supabase/migrations/20261117010000_billing_renewing.sql
// function by function (test/database/renewing.test.mjs runs the real ones).
// Anything the renewing path has no business touching is refused loudly: an
// RPC or table that is not listed here fails the test that reached it, which
// is how these tests show the capped machinery is never called.
//
// The Stripe half keeps a subscription, its invoices and their payments the
// way Stripe does: a renewal makes a new invoice for the next period, and an
// unpaid one leaves the subscription past due.
import { randomUUID } from 'node:crypto';
import { emptyBillingState } from '../../lib/billing/entitlement-core.ts';
import { RENEWING_MARKER } from '../../lib/billing/renewing.ts';
import { RENEWING_PLANS } from '../../lib/billing/terms.ts';
import { config as base, T, USER } from './billing-fixtures.mjs';

export { T, USER, RENEWING_MARKER };
export const PRICES = { monthly: 'price_renewmonthly', annual: 'price_renewannual' };
export const AMOUNTS = { monthly: RENEWING_PLANS.monthly.usd * 100, annual: RENEWING_PLANS.annual.usd * 100 };
// One period of each plan, in seconds. Stripe's months vary; a test only needs
// a period that is the same every time.
export const SPAN = { monthly: 30 * 86400, annual: 365 * 86400 };
export const TAX_CODE = 'txcd_20060058';
export const iso = ms => new Date(ms).toISOString();
export const config = { ...base, integration: 'managed_payments', renewingPrices: PRICES, renewingOffered: true, renewingSwitch: true };
const clone = value => structuredClone(value);
const fail = (message, code = 'P0001') => ({ error: Object.assign(new Error(message), { code }) });
function list(rows) {
  const promise = Promise.resolve({ data: clone(rows), has_more: false });
  promise[Symbol.asyncIterator] = async function* () { yield* clone(rows); };
  return promise;
}
const planOf = priceId => priceId === PRICES.annual ? 'annual' : 'monthly';

export function renewingFixture() {
  /** @type {any} */
  const f = {
    now: T, launched: true,
    member: { user_id: USER, version: 0, state: emptyBillingState(), stripe_customer_id: null, stripe_subscription_id: null,
      deleting: false, billing_stopping: false, checkout_setup_pending: false, checkout_session_pending: false,
      checkout_expires_at: null, payment_status: null, checkout_attempt: null },
    rows: [], onePayments: [], alerts: [], events: new Set(), calls: [], keys: new Map(),
    sessions: new Map(), subs: new Map(), invoices: new Map(), payments: [], intents: new Map(), charges: new Map(), schedules: [], blocks: [],
    prices: Object.fromEntries(['monthly', 'annual'].map(plan => [PRICES[plan], { id: PRICES[plan], livemode: false, active: true, currency: 'usd',
      unit_amount: AMOUNTS[plan], type: 'recurring', recurring: { interval: RENEWING_PLANS[plan].interval, interval_count: 1, usage_type: 'licensed', trial_period_days: null },
      billing_scheme: 'per_unit', transform_quantity: null, tax_behavior: 'inclusive',
      product: { id: 'prod_renewing', livemode: false, active: true, tax_code: TAX_CODE } }])),
    counter: 0, account: 'acct_fixture', binding: { mode: 'test', stripe_account_id: 'acct_fixture' },
  };
  const call = (method, fn) => (...args) => { f.calls.push({ method, args: clone(args) }); return fn(...args); };
  const matches = where => row => Object.entries(where).every(([k, v]) => row[k] === v);
  const tables = {
    billing_events: where => f.events.has(where.event_id) ? [{ event_id: where.event_id }] : [],
    billing_configuration: () => [f.binding],
    memberships: where => !f.memberGone && matches(where)(f.member) ? [f.member] : [],
    billing_renewing_subscriptions: where => f.rows.filter(matches(where)),
    billing_one_payment_purchases: where => f.onePayments.filter(matches(where)),
    blocks: () => f.blocks,
  };
  const target = attempt => f.rows.find(row => row.attempt === attempt);
  const rpcs = {
    ensure_billing_launch_membership: () => ({ configured: true, launched: f.launched, startsAt: iso(T - 86400000), evaluatedAt: iso(f.now), row: f.member }),
    ensure_billing_membership: () => f.member,
    commit_billing_state(a) {
      if (a.p_event_id && f.events.has(a.p_event_id)) return { duplicate: true, applied: false, row: f.member };
      if (f.member.deleting) return fail('deleting');
      if (a.p_expected_version !== f.member.version) return { applied: false, duplicate: false, row: f.member };
      f.member.state = clone(a.p_state); f.member.version++;
      if (a.p_event_id) f.events.add(a.p_event_id);
      return { applied: true, duplicate: false, row: f.member };
    },
    reserve_billing_renewing(a) {
      if (!['monthly', 'annual'].includes(a.p_plan)) return fail('invalid renewing plan', '22023');
      if (f.member.deleting) return fail('account is being deleted');
      if (f.member.billing_stopping || f.member.checkout_setup_pending || f.member.checkout_session_pending ||
          Date.parse(f.member.checkout_expires_at) > f.now) return fail('billing is already in progress');
      if (f.onePayments.some(p => p.user_id === a.p_user_id && ((p.status === 'open' && (Date.parse(p.expires_at) > f.now || p.pending_since)) ||
          (p.status === 'paid' && Date.parse(p.access_until) > f.now)))) return fail('a one-payment purchase is in progress');
      if (f.rows.some(row => row.user_id === a.p_user_id && row.status === 'active')) return fail('a renewing plan is already active');
      const open = f.rows.find(row => row.user_id === a.p_user_id && row.status === 'open');
      if (open) return { created: false, purchase: open, membership: f.member };
      const row = { attempt: randomUUID(), user_id: a.p_user_id, status: 'open', plan: a.p_plan, terms_version: a.p_terms_version,
        amount_cents: a.p_amount_cents, price_id: a.p_price_id, session_id: null, subscription_id: null, consented_at: iso(f.now),
        expires_at: iso(f.now + 3600000), pending_since: null, started_at: null, provider_status: null, current_period_end: null,
        ends_at: null, ended_at: null };
      f.rows.push(row);
      return { created: true, purchase: row, membership: f.member };
    },
    link_billing_renewing_customer(a) {
      if (!/^cus_[A-Za-z0-9_]+$/.test(a.p_customer_id ?? '')) return fail('invalid customer', '22023');
      if (f.member.deleting) return fail('billing is not available');
      if (!f.rows.some(row => row.attempt === a.p_attempt && row.user_id === a.p_user_id && row.status === 'open')) return fail('renewing attempt is not open');
      if (f.member.stripe_customer_id === null) { f.member.stripe_customer_id = a.p_customer_id; f.member.version++; }
      else if (f.member.stripe_customer_id !== a.p_customer_id) return fail('customer is already linked');
      return f.member;
    },
    link_billing_renewing_session(a) {
      const row = f.rows.find(r => r.attempt === a.p_attempt && r.user_id === a.p_user_id);
      if (!row) return fail('renewing attempt is unknown');
      if (row.session_id !== null) return row.session_id === a.p_session_id ? row : fail('renewing session changed');
      if (row.status !== 'open') return fail('renewing attempt is not open');
      row.session_id = a.p_session_id;
      return row;
    },
    hold_billing_renewing(a) {
      const row = target(a.p_attempt);
      if (!row) return fail('renewing attempt is unknown');
      if (!a.p_session_id || row.session_id !== a.p_session_id) return fail('renewing session changed');
      if (row.status === 'open' && row.pending_since === null) row.pending_since = iso(f.now);
      return row;
    },
    activate_billing_renewing(a) {
      if (!a.p_session_id || !/^sub_[A-Za-z0-9_]+$/.test(a.p_subscription_id ?? '')) return fail('invalid renewing subscription', '22023');
      const row = target(a.p_attempt);
      if (!row) return fail('renewing attempt is unknown');
      if (row.session_id !== a.p_session_id) return fail('renewing session changed');
      if (row.subscription_id !== null) return row.subscription_id === a.p_subscription_id ? row : fail('renewing identity changed');
      // The unique index: one attempt or plan at a time for an account.
      if (f.rows.some(other => other !== row && other.user_id === row.user_id && ['open', 'active'].includes(other.status))) return fail('duplicate key', '23505');
      Object.assign(row, { status: 'active', subscription_id: a.p_subscription_id, started_at: iso(f.now) });
      return row;
    },
    sync_billing_renewing(a) {
      if (!a.p_subscription_id || !a.p_provider_status || typeof a.p_ended !== 'boolean') return fail('invalid renewing report', '22023');
      const row = target(a.p_attempt);
      if (!row) return fail('renewing attempt is unknown');
      if (row.subscription_id !== a.p_subscription_id) return fail('renewing identity changed');
      if (row.status === 'ended') return row;
      const later = [row.current_period_end, a.p_current_period_end].filter(Boolean).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1) ?? null;
      Object.assign(row, { status: a.p_ended ? 'ended' : 'active', provider_status: a.p_provider_status, current_period_end: later,
        ends_at: a.p_ended ? row.ends_at ?? a.p_ends_at : a.p_ends_at, ended_at: a.p_ended ? iso(f.now) : null });
      return row;
    },
    close_billing_renewing(a) {
      if (!['expired', 'failed'].includes(a.p_status)) return fail('invalid renewing outcome', '22023');
      const row = target(a.p_attempt);
      if (!row) return fail('renewing attempt is unknown');
      if (['expired', 'failed'].includes(row.status)) return row;
      if (row.status !== 'open') return fail('renewing plan is activated');
      row.status = a.p_status;
      return row;
    },
    // The existing alert writer: one row per identity, a repeat changes nothing.
    record_billing_alert(a) {
      if (!f.alerts.some(row => row.p_event_id === a.p_event_id)) f.alerts.push(clone(a));
      return {};
    },
    mark_billing_deleting() { f.member.deleting = true; return f.member; },
  };
  f.db = {
    from(table) {
      const where = {};
      const read = () => {
        f.calls.push({ method: `db.select.${table}`, args: [clone(where)] });
        if (f.failRead?.(table)) return { data: null, error: Object.assign(new Error('fixture read failed'), { code: 'XX000' }) };
        if (f.missingTable && table === 'billing_renewing_subscriptions') return { data: null, error: { code: '42P01' } };
        if (!Object.hasOwn(tables, table)) throw new Error(`unexpected table: ${table}`);
        return { data: clone(tables[table](where)), error: null };
      };
      const query = {
        select: () => query, eq(k, v) { where[k] = v; return query; }, gt: () => query, order: () => query, range: () => query,
        async maybeSingle() {
          const { data, error } = read();
          if (error) return { data: null, error };
          return data.length > 1 ? { data: null, error: new Error('more than one row') } : { data: data[0] ?? null, error: null };
        },
        // A list read (the week's study blocks) is awaited directly.
        then(resolve, reject) { try { resolve(read()); } catch (error) { reject(error); } },
      };
      return query;
    },
    async rpc(name, args) {
      f.calls.push({ method: `db.${name}`, args: clone(args) });
      if (f.failRpc?.(name, args)) return { error: new Error('fixture write failed') };
      if (!Object.hasOwn(rpcs, name)) throw new Error(`unexpected rpc: ${name}`);
      const result = rpcs[name](args);
      if (result?.error) return result;
      return { data: clone(result) };
    },
  };
  const found = (map, id) => { const row = map.get(id); if (!row) throw new Error(`no such object: ${id}`); return row; };
  // What Stripe returns: line items only when asked for.
  const view = (session, expanded = false) => { const copy = clone(session); if (!expanded) delete copy.line_items; return copy; };
  f.stripe = {
    accounts: { retrieveCurrent: call('accounts.retrieveCurrent', async () => ({ id: f.account })) },
    prices: { retrieve: call('prices.retrieve', async id => clone(found(new Map(Object.entries(f.prices)), id))) },
    products: { retrieve: call('products.retrieve', async () => clone(Object.values(f.prices)[0].product)) },
    customers: { create: call('customers.create', async (args, options) => {
      if (!f.keys.has(options.idempotencyKey)) f.keys.set(options.idempotencyKey, { id: `cus_new${++f.counter}`, livemode: false, metadata: clone(args.metadata) });
      return clone(f.keys.get(options.idempotencyKey));
    }) },
    checkout: { sessions: {
      create: call('checkout.create', async (args, options) => {
        if (f.failCheckout) throw new Error('checkout unavailable');
        if (!f.keys.has(options.idempotencyKey)) {
          const id = `cs_test_${++f.counter}`, amount = f.prices[args.line_items[0].price].unit_amount;
          const session = { id, object: 'checkout.session', livemode: false, mode: args.mode, status: 'open', payment_status: 'unpaid',
            url: `https://checkout.stripe.com/c/pay/${id}`, customer: args.customer, client_reference_id: args.client_reference_id,
            metadata: clone(args.metadata), managed_payments: { enabled: args.managed_payments?.enabled === true }, expires_at: args.expires_at,
            subscription: null, setup_intent: null, payment_intent: null, invoice: null, currency: 'usd', amount_total: amount,
            // Kept beside the session so that paying on it makes the subscription asked for.
            subscription_data: clone(args.subscription_data), price: args.line_items[0].price,
            line_items: { has_more: false, data: args.line_items.map(item => ({ price: { id: item.price }, quantity: item.quantity })) } };
          f.onCheckoutCreate?.(session);
          f.sessions.set(id, session); f.keys.set(options.idempotencyKey, id);
        }
        return view(found(f.sessions, f.keys.get(options.idempotencyKey)));
      }),
      retrieve: call('checkout.retrieve', async (id, options) => view(found(f.sessions, id), options?.expand?.includes('line_items'))),
      list: call('checkout.list', args => {
        // Stripe treats a missing filter as no filter at all.
        if (!args.customer && !args.subscription) throw new Error('a list without a filter reads every customer\'s pages');
        return list([...f.sessions.values()].filter(s => (!args.customer || s.customer === args.customer) &&
          (!args.subscription || s.subscription === args.subscription) && (!args.status || s.status === args.status)).map(s => view(s)));
      }),
      expire: call('checkout.expire', async id => {
        const session = found(f.sessions, id);
        if (session.status !== 'open') throw new Error('only an open session can be expired');
        session.status = 'expired'; session.url = null;
        return view(session);
      }),
    } },
    subscriptions: {
      retrieve: call('subscriptions.retrieve', async id => clone(found(f.subs, id))),
      list: call('subscriptions.list', args => list([...f.subs.values()].filter(s => !args.customer || s.customer === args.customer))),
      update: call('subscriptions.update', async (id, args) => {
        const sub = found(f.subs, id);
        if (['canceled', 'incomplete_expired'].includes(sub.status)) throw new Error('a canceled subscription cannot be updated');
        if (args.cancel_at_period_end === true) Object.assign(sub, { cancel_at_period_end: true, cancel_at: sub.items.data[0].current_period_end, canceled_at: Math.floor(f.now / 1000) });
        return clone(sub);
      }),
      cancel: call('subscriptions.cancel', async id => {
        const sub = found(f.subs, id);
        if (f.cancelLeavesActive) return clone(sub);
        Object.assign(sub, { status: 'canceled', ended_at: Math.floor(f.now / 1000), canceled_at: sub.canceled_at ?? Math.floor(f.now / 1000) });
        return clone(sub);
      }),
    },
    subscriptionSchedules: { list: call('schedules.list', () => list(f.schedules)) },
    invoices: {
      retrieve: call('invoices.retrieve', async id => clone(found(f.invoices, id))),
      list: call('invoices.list', args => list([...f.invoices.values()].filter(i => (!args.customer || i.customer === args.customer) &&
        (!args.subscription || i.parent.subscription_details.subscription === args.subscription)))),
      finalizeInvoice: call('invoices.finalize', async id => { const invoice = found(f.invoices, id); invoice.status = 'open'; return clone(invoice); }),
      voidInvoice: call('invoices.void', async id => { const invoice = found(f.invoices, id); invoice.status = 'void'; return clone(invoice); }),
    },
    invoicePayments: { list: call('invoicePayments.list', args => {
      const rows = f.payments.filter(p => (!args.invoice || p.invoice === args.invoice) && (!args.status || p.status === args.status) &&
        (!args.payment || p.payment.payment_intent === args.payment.payment_intent));
      return Promise.resolve({ data: clone(rows), has_more: false });
    }) },
    paymentIntents: { retrieve: call('paymentIntents.retrieve', async id => clone(found(f.intents, id))) },
    charges: { retrieve: call('charges.retrieve', async id => clone(found(f.charges, id))) },
  };

  // One invoice of a subscription, for one period. Paid with its payment and
  // charge, or left open when the card was declined.
  function bill(sub, reason, start, { paid = true, tax = 0 } = {}) {
    const n = ++f.counter, priceId = sub.items.data[0].price.id, plan = planOf(priceId), amount = f.prices[priceId].unit_amount;
    const end = start + SPAN[plan], taxes = tax ? [{ amount: tax, tax_behavior: 'inclusive', type: 'tax_rate_details' }] : [];
    const invoice = { id: `in_${n}`, object: 'invoice', livemode: false, status: paid ? 'paid' : 'open', currency: 'usd', customer: sub.customer,
      billing_reason: reason, amount_paid: paid ? amount : 0, amount_due: amount, amount_remaining: paid ? 0 : amount, total: amount, subtotal: amount,
      automatic_tax: { enabled: true, status: 'complete' }, discounts: [], total_discount_amounts: [], total_pretax_credit_amounts: [],
      starting_balance: 0, pre_payment_credit_notes_amount: 0, post_payment_credit_notes_amount: 0, shipping_cost: null,
      total_taxes: clone(taxes), subtotal_excluding_tax: amount - tax, total_excluding_tax: amount - tax, metadata: {},
      status_transitions: { paid_at: paid ? Math.floor(f.now / 1000) : null },
      parent: { type: 'subscription_details', subscription_details: { subscription: sub.id, metadata: clone(sub.metadata) } },
      lines: { has_more: false, data: [{ currency: 'usd', amount, quantity: 1, period: { start, end },
        pricing: { price_details: { price: priceId }, unit_amount_decimal: String(amount) },
        parent: { type: 'subscription_item_details', subscription_item_details: { proration: false, subscription: sub.id } },
        discounts: [], discount_amounts: [], pretax_credit_amounts: [], taxes: clone(taxes) }] } };
    f.invoices.set(invoice.id, invoice);
    sub.latest_invoice = invoice.id;
    Object.assign(sub.items.data[0], { current_period_start: start, current_period_end: end });
    if (paid) settle(invoice);
    return invoice;
  }
  function settle(invoice) {
    const n = ++f.counter, amount = invoice.amount_due;
    const intent = { id: `pi_${n}`, livemode: false, managed_payments: { enabled: true }, currency: 'usd', amount, amount_received: amount,
      status: 'succeeded', customer: invoice.customer, latest_charge: `ch_${n}` };
    const charge = { id: `ch_${n}`, livemode: false, paid: true, currency: 'usd', amount, amount_refunded: 0, disputed: false,
      customer: invoice.customer, payment_intent: intent.id };
    f.intents.set(intent.id, intent); f.charges.set(charge.id, charge);
    f.payments.push({ invoice: invoice.id, amount_paid: amount, currency: 'usd', livemode: false, status: 'paid',
      payment: { type: 'payment_intent', payment_intent: intent.id } });
    Object.assign(invoice, { status: 'paid', amount_paid: amount, amount_remaining: 0 });
    invoice.status_transitions.paid_at = Math.floor(f.now / 1000);
    return { intent, charge };
  }
  // The buyer finishes Checkout. `paid: false` is a payment method that
  // settles later: the page is complete and no subscription payment exists yet.
  f.pay = (sessionId, { paid = true, tax = 0 } = {}) => {
    const session = found(f.sessions, sessionId), n = ++f.counter, start = Math.floor(f.now / 1000);
    const sub = { id: `sub_${n}`, object: 'subscription', livemode: false, status: paid ? 'active' : 'incomplete', customer: session.customer,
      metadata: clone(session.subscription_data?.metadata ?? {}), managed_payments: { enabled: true }, currency: 'usd',
      collection_method: 'charge_automatically', trial_start: null, trial_end: null, schedule: null, discounts: [],
      cancel_at: null, cancel_at_period_end: false, canceled_at: null, ended_at: null, latest_invoice: null, billing_cycle_anchor: start,
      items: { has_more: false, data: [{ quantity: 1, price: { id: session.price }, current_period_start: start, current_period_end: start + 1 }] } };
    f.subs.set(sub.id, sub);
    const invoice = bill(sub, 'subscription_create', start, { paid, tax });
    Object.assign(session, { status: 'complete', url: null, payment_status: paid ? 'paid' : 'unpaid', subscription: sub.id, invoice: invoice.id });
    return { session, sub, invoice, charge: paid ? f.charges.get([...f.charges.keys()].at(-1)) : null };
  };
  // A delayed first payment that went through.
  f.settleAsync = sessionId => {
    const session = found(f.sessions, sessionId), sub = found(f.subs, session.subscription);
    settle(found(f.invoices, session.invoice)); sub.status = 'active'; session.payment_status = 'paid';
  };
  // The period ends and Stripe bills the next one. The clock moves to that
  // moment. An unpaid renewal leaves the subscription past due.
  f.renew = (subId, options = {}) => {
    const sub = found(f.subs, subId), start = sub.items.data[0].current_period_end;
    f.now = start * 1000;
    const invoice = bill(sub, 'subscription_cycle', start, options);
    sub.status = options.paid === false ? 'past_due' : 'active';
    return { sub, invoice, charge: options.paid === false ? null : f.charges.get([...f.charges.keys()].at(-1)) };
  };
  // A renewal that failed is paid later (a retry, or a new card).
  f.payLate = invoiceId => { const invoice = found(f.invoices, invoiceId); const made = settle(invoice); found(f.subs, invoice.parent.subscription_details.subscription).status = 'active'; return made; };
  f.event = (type, object, id = `evt_${++f.counter}`) => ({ id, type, livemode: false, data: { object: clone(object) } });
  f.sessionEvent = (type, sessionId, id) => f.event(type, view(found(f.sessions, sessionId)), id);
  f.rpcNames = () => [...new Set(f.calls.filter(c => c.method.startsWith('db.') && !c.method.startsWith('db.select.')).map(c => c.method.slice(3)))];
  f.tablesRead = () => [...new Set(f.calls.filter(c => c.method.startsWith('db.select.')).map(c => c.method.slice('db.select.'.length)))];
  f.count = method => f.calls.filter(c => c.method === method).length;
  return f;
}
