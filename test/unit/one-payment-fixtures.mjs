// An in-memory account, purchase record and Stripe for the one-payment tests.
//
// The database half mirrors supabase/migrations/20261115010000_billing_one_payment.sql
// function by function (test/database/one-payment.test.mjs runs the real ones).
// Anything the one-payment path has no business touching is refused loudly:
// an RPC or table that is not listed here fails the test that reached it, which
// is how these tests show the capped machinery is never called.
import { randomUUID } from 'node:crypto';
import { emptyBillingState } from '../../lib/billing/entitlement-core.ts';
import { ONE_PAYMENT_MARKER } from '../../lib/billing/one-payment.ts';
import { ONE_PAYMENT_DAYS, ONE_PAYMENT_USD } from '../../lib/billing/terms.ts';
import { config as base, T, USER } from './billing-fixtures.mjs';

export { T, USER };
export const PRICE = 'price_onepayment';
export const AMOUNT = ONE_PAYMENT_USD * 100;
export const SPAN_MS = ONE_PAYMENT_DAYS * 24 * 60 * 60 * 1000;
export const TAX_CODE = 'txcd_20060058';
export const iso = ms => new Date(ms).toISOString();
export const config = { ...base, integration: 'managed_payments', onePaymentPriceId: PRICE, onePaymentOffered: true };
const clone = value => structuredClone(value);
const fail = message => ({ error: Object.assign(new Error(message), { code: 'P0001' }) });
function list(rows) {
  const promise = Promise.resolve({ data: clone(rows), has_more: false });
  promise[Symbol.asyncIterator] = async function* () { yield* clone(rows); };
  return promise;
}
const RANK = { paid: 0, refunded: 1, disputed: 2 };

export function onePaymentFixture() {
  /** @type {any} */
  const f = {
    now: T, launched: true,
    member: { user_id: USER, version: 0, state: emptyBillingState(), stripe_customer_id: null, stripe_subscription_id: null,
      deleting: false, billing_stopping: false, checkout_setup_pending: false, checkout_session_pending: false,
      checkout_expires_at: null, payment_status: null },
    purchases: [], alerts: [], events: new Set(), calls: [], sessions: new Map(), intents: new Map(), charges: new Map(), keys: new Map(),
    subscriptions: [], schedules: [], invoices: [], invoicePayments: [], blocks: [],
    price: { id: PRICE, livemode: false, active: true, currency: 'usd', unit_amount: AMOUNT, type: 'one_time', recurring: null,
      billing_scheme: 'per_unit', transform_quantity: null, tax_behavior: 'inclusive',
      product: { id: 'prod_onepayment', livemode: false, active: true, tax_code: TAX_CODE } },
    counter: 0, account: 'acct_fixture', binding: { mode: 'test', stripe_account_id: 'acct_fixture' },
  };
  const call = (method, fn) => (...args) => { f.calls.push({ method, args: clone(args) }); return fn(...args); };
  const tables = {
    billing_events: where => f.events.has(where.event_id) ? [{ event_id: where.event_id }] : [],
    billing_configuration: () => [f.binding],
    memberships: where => !f.memberGone && Object.entries(where).every(([k, v]) => f.member[k] === v) ? [f.member] : [],
    billing_one_payment_purchases: where => f.purchases.filter(row => Object.entries(where).every(([k, v]) => row[k] === v)),
    blocks: () => f.blocks,
  };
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
    reserve_billing_one_payment(a) {
      if (f.member.deleting) return fail('account is being deleted');
      if (f.member.billing_stopping || f.member.checkout_setup_pending || f.member.checkout_session_pending ||
          Date.parse(f.member.checkout_expires_at) > f.now) return fail('billing is already in progress');
      if (f.purchases.some(p => p.user_id === a.p_user_id && p.status === 'paid' && Date.parse(p.access_until) > f.now)) return fail('full access is already available');
      const open = f.purchases.find(p => p.user_id === a.p_user_id && p.status === 'open');
      if (open) return { created: false, purchase: open, membership: f.member };
      const purchase = { attempt: randomUUID(), user_id: a.p_user_id, status: 'open', terms_version: a.p_terms_version,
        amount_cents: a.p_amount_cents, access_days: a.p_access_days, price_id: a.p_price_id, session_id: null,
        payment_intent_id: null, charge_id: null, consented_at: iso(f.now), expires_at: iso(f.now + 3600000),
        paid_at: null, access_until: null, reversed_at: null, pending_since: null };
      f.purchases.push(purchase);
      return { created: true, purchase, membership: f.member };
    },
    link_billing_one_payment_customer(a) {
      if (!/^cus_[A-Za-z0-9_]+$/.test(a.p_customer_id ?? '')) return fail('invalid customer');
      if (f.member.deleting) return fail('billing is not available');
      if (!f.purchases.some(p => p.attempt === a.p_attempt && p.user_id === a.p_user_id && p.status === 'open')) return fail('one-payment attempt is not open');
      if (f.member.stripe_customer_id === null) { f.member.stripe_customer_id = a.p_customer_id; f.member.version++; }
      else if (f.member.stripe_customer_id !== a.p_customer_id) return fail('customer is already linked');
      return f.member;
    },
    link_billing_one_payment_session(a) {
      const target = f.purchases.find(p => p.attempt === a.p_attempt && p.user_id === a.p_user_id);
      if (!target) return fail('one-payment attempt is unknown');
      if (target.session_id !== null) return target.session_id === a.p_session_id ? target : fail('one-payment session changed');
      if (target.status !== 'open') return fail('one-payment attempt is not open');
      target.session_id = a.p_session_id;
      return target;
    },
    settle_billing_one_payment(a) {
      if (!(a.p_status in RANK) || !a.p_session_id || !a.p_payment_intent_id) return fail('invalid one-payment outcome');
      const target = f.purchases.find(p => p.attempt === a.p_attempt);
      if (!target) return fail('one-payment attempt is unknown');
      if (target.session_id !== a.p_session_id) return fail('one-payment session changed');
      if (target.paid_at === null) {
        Object.assign(target, { status: a.p_status, payment_intent_id: a.p_payment_intent_id, charge_id: a.p_charge_id,
          paid_at: iso(f.now), access_until: iso(f.now + target.access_days * 86400000), reversed_at: a.p_status === 'paid' ? null : iso(f.now) });
        return target;
      }
      if (target.payment_intent_id !== a.p_payment_intent_id) return fail('one-payment identity changed');
      if (RANK[a.p_status] > RANK[target.status]) Object.assign(target, { status: a.p_status, reversed_at: target.reversed_at ?? iso(f.now) });
      return target;
    },
    hold_billing_one_payment(a) {
      const target = f.purchases.find(p => p.attempt === a.p_attempt);
      if (!target) return fail('one-payment attempt is unknown');
      if (!a.p_session_id || target.session_id !== a.p_session_id) return fail('one-payment session changed');
      if (target.status === 'open' && target.pending_since === null) target.pending_since = iso(f.now);
      return target;
    },
    // The existing alert writer: one row per identity, a repeat changes nothing.
    record_billing_alert(a) {
      if (!f.alerts.some(row => row.p_event_id === a.p_event_id)) f.alerts.push(clone(a));
      return {};
    },
    close_billing_one_payment(a) {
      if (!['expired', 'failed'].includes(a.p_status)) return fail('invalid one-payment outcome');
      const target = f.purchases.find(p => p.attempt === a.p_attempt);
      if (!target) return fail('one-payment attempt is unknown');
      if (['expired', 'failed'].includes(target.status)) return target;
      if (target.status !== 'open') return fail('one-payment purchase is settled');
      target.status = a.p_status;
      return target;
    },
  };
  f.db = {
    from(table) {
      const where = {};
      const read = () => {
        f.calls.push({ method: `db.select.${table}`, args: [clone(where)] });
        if (f.failRead?.(table)) return { data: null, error: Object.assign(new Error('fixture read failed'), { code: 'XX000' }) };
        if (f.missingTable && table === 'billing_one_payment_purchases') return { data: null, error: { code: '42P01' } };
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
      // `rewriteRpc` stands in for a database that hands back the wrong row.
      return { data: f.rewriteRpc ? f.rewriteRpc(name, clone(result)) : clone(result) };
    },
  };
  const found = (map, id) => { const row = map.get(id); if (!row) throw new Error(`no such object: ${id}`); return row; };
  f.stripe = {
    accounts: { retrieveCurrent: call('accounts.retrieveCurrent', async () => ({ id: f.account })) },
    prices: { retrieve: call('prices.retrieve', async () => clone(f.price)) },
    products: { retrieve: call('products.retrieve', async () => clone(f.price.product)) },
    customers: { create: call('customers.create', async (args, options) => {
      if (!f.keys.has(options.idempotencyKey)) f.keys.set(options.idempotencyKey, { id: `cus_new${++f.counter}`, livemode: false, metadata: clone(args.metadata) });
      const customer = clone(f.keys.get(options.idempotencyKey));
      f.onCustomerCreate?.(customer);
      return customer;
    }) },
    checkout: { sessions: {
      create: call('checkout.create', async (args, options) => {
        if (f.failCheckout) throw new Error('checkout unavailable');
        if (!f.keys.has(options.idempotencyKey)) {
          const id = `cs_test_${++f.counter}`;
          const session = { id, object: 'checkout.session', livemode: false, mode: args.mode, status: 'open', payment_status: 'unpaid',
            url: `https://checkout.stripe.com/c/pay/${id}`, customer: args.customer, client_reference_id: args.client_reference_id,
            metadata: clone(args.metadata), managed_payments: { enabled: args.managed_payments?.enabled === true }, expires_at: args.expires_at,
            subscription: null, setup_intent: null, payment_intent: null, invoice: null, currency: 'usd', amount_total: AMOUNT, amount_subtotal: AMOUNT,
            total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 }, discounts: [], shipping_cost: null,
            line_items: { has_more: false, data: args.line_items.map(item => ({ price: { id: item.price }, quantity: item.quantity, currency: 'usd',
              amount_total: AMOUNT, amount_subtotal: AMOUNT, amount_discount: 0, amount_tax: 0 })) } };
          // `onCheckoutCreate` stands in for Stripe making a different page than was asked for.
          f.onCheckoutCreate?.(session);
          f.sessions.set(id, session); f.keys.set(options.idempotencyKey, id);
        }
        return view(found(f.sessions, f.keys.get(options.idempotencyKey)));
      }),
      retrieve: call('checkout.retrieve', async (id, options) => view(found(f.sessions, id), options?.expand?.includes('line_items'))),
      list: call('checkout.list', args => {
        // Stripe treats a missing customer as no filter at all.
        if (typeof args.customer !== 'string' || !args.customer) throw new Error('a list without a customer reads every customer\'s pages');
        return list([...f.sessions.values()].filter(s => s.customer === args.customer && (!args.status || s.status === args.status)).map(s => view(s)));
      }),
      expire: call('checkout.expire', async id => {
        const session = found(f.sessions, id);
        if (session.status !== 'open') throw new Error('only an open session can be expired');
        if (f.expireLeavesOpen) return view(session);
        session.status = 'expired'; session.url = null;
        return view(session);
      }),
    } },
    paymentIntents: { retrieve: call('paymentIntents.retrieve', async id => clone(found(f.intents, id))) },
    charges: { retrieve: call('charges.retrieve', async id => clone(found(f.charges, id))) },
    subscriptions: { list: call('subscriptions.list', () => list(f.subscriptions)),
      retrieve: call('subscriptions.retrieve', async id => clone(f.subscriptions.find(s => s.id === id))) },
    subscriptionSchedules: { list: call('schedules.list', () => list(f.schedules)) },
    invoices: { list: call('invoices.list', () => list(f.invoices)), retrieve: call('invoices.retrieve', async id => clone(f.invoices.find(i => i.id === id))) },
    invoicePayments: { list: call('invoicePayments.list', () => list(f.invoicePayments)) },
  };
  // What Stripe returns: line items only when asked for.
  function view(session, expanded = false) {
    const copy = clone(session);
    if (!expanded) delete copy.line_items;
    return copy;
  }
  // The buyer pays on the page. `change` adjusts what Stripe then reports.
  f.pay = (sessionId, { tax = 0, paid = true } = {}) => {
    const session = found(f.sessions, sessionId), n = ++f.counter;
    session.status = 'complete'; session.url = null; session.payment_status = paid ? 'paid' : 'unpaid';
    session.total_details.amount_tax = tax; session.line_items.data[0].amount_tax = tax;
    const intent = { id: `pi_${n}`, livemode: false, managed_payments: { enabled: true }, currency: 'usd', amount: AMOUNT,
      amount_received: paid ? AMOUNT : 0, status: paid ? 'succeeded' : 'processing', customer: session.customer, latest_charge: `ch_${n}` };
    const charge = { id: `ch_${n}`, livemode: false, paid, currency: 'usd', amount: AMOUNT, amount_refunded: 0, disputed: false,
      customer: session.customer, payment_intent: intent.id };
    f.intents.set(intent.id, intent); f.charges.set(charge.id, charge); session.payment_intent = intent.id;
    return { session, intent, charge };
  };
  f.settleAsync = sessionId => {
    const session = found(f.sessions, sessionId), intent = found(f.intents, session.payment_intent), charge = found(f.charges, intent.latest_charge);
    session.payment_status = 'paid'; intent.status = 'succeeded'; intent.amount_received = AMOUNT; charge.paid = true;
  };
  f.event = (type, object, id = `evt_${++f.counter}`) => ({ id, type, livemode: false, data: { object: clone(object) } });
  f.sessionEvent = (type, sessionId, id) => f.event(type, view(found(f.sessions, sessionId)), id);
  f.rpcNames = () => [...new Set(f.calls.filter(c => c.method.startsWith('db.') && !c.method.startsWith('db.select.')).map(c => c.method.slice(3)))];
  f.tablesRead = () => [...new Set(f.calls.filter(c => c.method.startsWith('db.select.')).map(c => c.method.slice('db.select.'.length)))];
  f.count = method => f.calls.filter(c => c.method === method).length;
  return f;
}

export { ONE_PAYMENT_MARKER };
