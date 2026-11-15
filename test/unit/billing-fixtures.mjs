import { randomUUID } from 'node:crypto';
import { emptyBillingState } from '../../lib/billing/entitlement-core.ts';

export const T = Math.floor(Date.now() / 1000) * 1000;
export const USER = '11111111-1111-4111-8111-111111111111';
export const ATTEMPT = '22222222-2222-4222-8222-222222222222';
export const CYCLE = '33333333-3333-4333-8333-333333333333';
export const env = { BILLING_PROVIDER_MODE: 'test', BILLING_ORIGIN: 'http://localhost:3252', STRIPE_ACCOUNT_ID: 'acct_fixture', BILLING_LIVE: '1', BILLING_LAUNCH_AT: new Date(T - 86400000).toISOString(), NODE_ENV: 'test', BILLING_TEST_ORIGIN: 'http://localhost:3252', STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_PRICE_ID: 'price_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture', STRIPE_PORTAL_CONFIGURATION_ID: 'bpc_fixture' };
export const config = { integration: 'standard', mode: 'test', accountId: 'acct_fixture', origin: env.BILLING_TEST_ORIGIN, key: env.STRIPE_SECRET_KEY, priceId: env.STRIPE_PRICE_ID, webhookSecret: env.STRIPE_WEBHOOK_SECRET, portalConfigurationId: env.STRIPE_PORTAL_CONFIGURATION_ID };
export const iso = ms => new Date(ms).toISOString();
const clone = value => structuredClone(value);
function list(rows) {
  const promise = Promise.resolve({ data: clone(rows), has_more: false });
  promise.autoPagingToArray = async () => clone(rows);
  promise[Symbol.asyncIterator] = async function* () { yield* clone(rows); };
  return promise;
}
export function fixture() {
  const f = {
    row: { billing_stopping: false, user_id: USER, version: 0, state: emptyBillingState(), stripe_customer_id: 'cus_fixture', stripe_subscription_id: null, checkout_attempt: ATTEMPT, checkout_expires_at: iso(T + 3600000), deleting: false,
      checkout_setup_pending: false, checkout_setup_started_at: null, checkout_cycle_id: null, checkout_payment_count: null, stripe_schedule_id: null },
    calls: [], events: new Set(), schedules: [], subscriptions: [], openInvoices: [], sessions: [], invoices: new Map(),
    price: { id: 'price_fixture', livemode: false, active: true, currency: 'usd', unit_amount: 1500, type: 'recurring', recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }, billing_scheme: 'per_unit' },
    setup: { id: 'seti_fixture', livemode: false, status: 'succeeded', customer: 'cus_fixture', payment_method: 'pm_fixture', metadata: { user_id: USER, cycle_id: CYCLE, checkout_attempt: ATTEMPT } },
    charge: { id: 'ch_fixture', livemode: false, paid: true, currency: 'usd', amount: 1500, amount_refunded: 0, disputed: false, customer: 'cus_fixture', payment_intent: 'pi_fixture' },
    portal: { id: 'bpc_fixture', livemode: false, active: true, is_default: false, features: { payment_method_update: { enabled: true }, invoice_history: { enabled: true }, subscription_cancel: { enabled: true, mode: 'immediately', proration_behavior: 'none' }, subscription_update: { enabled: false }, subscription_pause: { enabled: false } } },
  };
  const call = (method, fn) => (...args) => { f.calls.push({ method, args: clone(args) }); return fn(...args); };
  f.db = {
    from(table) {
      let field, value;
      return { select() { return this; }, eq(k, v) { field = k; value = v; return this; }, async maybeSingle() {
        f.calls.push({ method: `db.select.${table}`, args: [field, value] });
        if (f.readError) return { error: f.readError };
        return { data: table === 'billing_configuration' ? { mode: 'test', stripe_account_id: 'acct_fixture' } : table === 'billing_events' ? (f.events.has(value) ? { event_id: value } : null) : (!field || f.row[field] === value ? clone(f.row) : null) };
      } };
    },
    async rpc(name, args) {
      f.calls.push({ method: `db.${name}`, args: clone(args) });
      if (f.failRpc?.(name, args)) return { error: new Error('fixture write failed') };
      if (name === 'ensure_billing_launch_membership') return { data: {
        configured: f.launchConfigured ?? true, launched: f.launched ?? true,
        startsAt: iso(T - 86400000), evaluatedAt: iso(f.launchNow ?? T), row: clone(f.row),
      } };
      if (name === 'ensure_billing_membership') return { data: clone(f.row) };
      if (name === 'commit_billing_state') {
        if (args.p_event_id && f.events.has(args.p_event_id)) return { data: { duplicate: true, applied: false, row: clone(f.row) } };
        if (f.row.deleting) return { error: new Error('deleting') };
        if (args.p_expected_version !== f.row.version) return { data: { applied: false, duplicate: false, row: clone(f.row) } };
        f.row.state = clone(args.p_state); f.row.version++;
        if (args.p_event_id) f.events.add(args.p_event_id);
        return { data: { applied: true, duplicate: false, row: clone(f.row) } };
      }
      if (name === 'mark_billing_deleting') {
        if (f.row.checkout_setup_pending || f.row.checkout_session_pending || (f.row.checkout_flow === 'managed' && f.row.checkout_managed_terms && !f.row.checkout_setup_started_at)) return { error: new Error('setup unresolved') };
        if (Date.parse(f.row.checkout_expires_at) > Date.now()) return { error: new Error('checkout pending') };
        f.row.deleting = true;
      } else {
        if (f.row.deleting) return { error: new Error('deleting') };
        if (f.row.billing_stopping && ['reserve_billing_checkout', 'begin_billing_setup', 'claim_billing_setup'].includes(name)) return { error: new Error('billing stopping') };
        if (name === 'mark_billing_stopping') f.row.billing_stopping = true;
        if (name === 'finish_billing_stop') {
          if (!f.row.billing_stopping || f.row.checkout_setup_pending || args.p_attempt !== f.row.checkout_attempt) return { error: new Error('stop unresolved') };
          f.row.billing_stopping = false; f.row.checkout_expires_at = null;
          f.row.payment_status = { state: 'canceled', updatedAt: iso(Date.now()) }; f.row.payment_status_version = (f.row.payment_status_version ?? 0) + 1;
          if (f.row.checkout_flow === 'managed' && !f.row.checkout_setup_started_at) { f.row.checkout_flow = 'setup_schedule'; f.row.checkout_managed_terms = null; }
        }
        if (name === 'abandon_billing_managed_checkout') {
          if (f.row.billing_stopping || f.row.checkout_setup_pending || f.row.checkout_session_pending || f.row.checkout_setup_started_at ||
              args.p_attempt !== f.row.checkout_attempt || f.row.checkout_flow !== 'managed') return { error: new Error('managed checkout unresolved') };
          // Mirrors migration 070: a verified expired provider session clears
          // even an unexpired local lease, so reserve creates a new attempt.
          f.row.checkout_flow = 'setup_schedule'; f.row.checkout_managed_terms = null;
          f.row.checkout_expires_at = null; f.row.checkout_cancel_at = null;
        }
        if (name === 'reserve_billing_checkout' && f.row.checkout_setup_pending) return { error: new Error('setup unresolved') };
        if (name === 'reserve_billing_checkout' && !(Date.parse(f.row.checkout_expires_at) > Date.now())) {
          f.row.checkout_attempt = randomUUID(); f.row.checkout_expires_at = iso(Date.now() + 3600000);
          f.row.checkout_setup_started_at = null; f.row.checkout_cycle_id = null; f.row.checkout_payment_count = null; f.row.stripe_schedule_id = null;
        }
        if (name === 'begin_billing_setup' && (args.p_attempt !== f.row.checkout_attempt || (!f.row.stripe_subscription_id && !(Date.parse(f.row.checkout_expires_at) > Date.now())))) return { error: new Error('invalid attempt') };
        if (name === 'link_billing_provider') {
          if (args.p_attempt !== f.row.checkout_attempt) return { error: new Error('invalid attempt') };
          if (args.p_customer_id) f.row.stripe_customer_id = args.p_customer_id;
          if (args.p_subscription_id) { f.row.stripe_subscription_id = args.p_subscription_id; f.row.checkout_expires_at = null; }
        }
        if (name === 'claim_billing_setup') {
          if (args.p_attempt !== f.row.checkout_attempt) return { error: new Error('invalid attempt') };
          if (f.row.checkout_setup_started_at) {
            if (args.p_cycle_id !== f.row.checkout_cycle_id || args.p_payments !== f.row.checkout_payment_count) return { error: new Error('terms changed') };
            return { data: { claimed: false, row: clone(f.row) } };
          }
          if (!(Date.parse(f.row.checkout_expires_at) > Date.now())) return { error: new Error('expired') };
          if (args.p_expected_version !== f.row.version) return { data: { claimed: false, row: clone(f.row) } };
          f.row.checkout_setup_pending = true; f.row.checkout_setup_started_at = iso(Date.now());
          f.row.checkout_cycle_id = args.p_cycle_id; f.row.checkout_payment_count = args.p_payments; f.row.version++;
          return { data: { claimed: true, row: clone(f.row) } };
        }
        if (name === 'resolve_billing_setup') {
          if (!args.p_subscription_id && !args.p_terminal) return { error: new Error('invalid terminal result') };
          if (args.p_attempt !== f.row.checkout_attempt || args.p_customer_id !== f.row.stripe_customer_id ||
              args.p_cycle_id !== f.row.checkout_cycle_id || args.p_payments !== f.row.checkout_payment_count || !f.row.checkout_setup_started_at) return { error: new Error('invalid setup identity') };
          if (!f.row.checkout_setup_pending) {
            if (args.p_schedule_id === f.row.stripe_schedule_id && args.p_subscription_id === f.row.stripe_subscription_id) return { data: clone(f.row) };
            return { error: new Error('already resolved') };
          }
          f.row.stripe_schedule_id = args.p_schedule_id; f.row.stripe_subscription_id = args.p_subscription_id;
          f.row.checkout_setup_pending = false; f.row.checkout_expires_at = null;
        }
      }
      f.row.version++;
      return { data: clone(f.row) };
    },
  };
  f.stripe = {
    accounts: { retrieveCurrent: call('accounts.retrieveCurrent', async () => ({ id: 'acct_fixture' })) },
    prices: { retrieve: call('prices.retrieve', async () => clone(f.price)) },
    customers: { create: call('customers.create', async () => ({ id: 'cus_fixture', livemode: false })), update: call('customers.update', async (id, args) => ({ id, livemode: false, ...clone(args) })) },
    subscriptions: {
      retrieve: call('subscriptions.retrieve', async id => clone(f.subscriptions.find(s => s.id === id) ?? subscription(id))),
      list: call('subscriptions.list', () => list(f.subscriptions)),
      cancel: call('subscriptions.cancel', async id => { if (f.failCancellation) throw new Error('cancel failed'); f.subscriptions.find(s => s.id === id).status = 'canceled'; return { id, status: 'canceled' }; }),
    },
    subscriptionSchedules: {
      list: call('schedules.list', () => list(f.schedules)),
      create: call('schedules.create', async (args, options) => {
        const existing = f.schedules.find(s => s.key === options.idempotencyKey);
        if (existing) return clone(existing);
        const schedule = { ...clone(args), id: 'sub_sched_fixture', livemode: false, status: 'active', subscription: 'sub_fixture', key: options.idempotencyKey };
        for (const phase of schedule.phases) {
          const start = new Date(T), end = new Date(T);
          end.setUTCDate(1); end.setUTCMonth(end.getUTCMonth() + phase.duration.interval_count);
          const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
          end.setUTCDate(Math.min(start.getUTCDate(), last));
          phase.start_date = T / 1000; phase.end_date = end.getTime() / 1000;
        }
        f.schedules.push(schedule); f.subscriptions.push({ ...subscription('sub_fixture'), status: 'active', metadata: clone(args.phases[0].metadata), schedule: schedule.id }); return clone(schedule);
      }),
      cancel: call('schedules.cancel', async id => { if (f.failCancellation) throw new Error('cancel failed'); const schedule = f.schedules.find(s => s.id === id); schedule.status = 'canceled'; const sub = f.subscriptions.find(s => s.id === schedule.subscription); if (sub) sub.status = 'canceled'; return clone(schedule); }),
    },
    checkout: { sessions: {
      create: call('checkout.create', async args => ({ ...clone(args), id: 'cs_test_fixture', livemode: false, url: 'https://checkout.stripe.com/c/fixture' })),
      list: call('checkout.list', () => list(f.sessions)),
      expire: call('checkout.expire', async id => { const session = f.sessions.find(s => s.id === id); session.status = 'expired'; return clone(session); }),
    } },
    setupIntents: { retrieve: call('setup.retrieve', async () => clone(f.setup)) },
    invoices: {
      list: call('invoices.list', () => list([...f.invoices.values(), ...f.openInvoices])),
      retrieve: call('invoices.retrieve', async id => clone(f.invoices.get(id) ?? f.openInvoices.find(i => i.id === id))),
      update: call('invoices.update', async (id, args) => { const row = f.invoices.get(id) ?? f.openInvoices.find(i => i.id === id); Object.assign(row, args); return clone(row); }),
      finalizeInvoice: call('invoices.finalize', async (id, args) => { const row = f.invoices.get(id) ?? f.openInvoices.find(i => i.id === id); Object.assign(row, args, { status: 'open' }); return clone(row); }),
      voidInvoice: call('invoices.void', async id => { if (f.failCancellation) throw new Error('void failed'); const row = f.invoices.get(id) ?? f.openInvoices.find(i => i.id === id); row.status = 'void'; return clone(row); }),
    },
    invoicePayments: { list: call('invoicePayments.list', args => list([{
      id: 'inpay_fixture', invoice: args.invoice ?? [...f.invoices.keys()][0], amount_paid: 1500, payment: { type: 'payment_intent', payment_intent: 'pi_fixture' },
    }])) },
    paymentIntents: { retrieve: call('paymentIntents.retrieve', async () => ({ id: 'pi_fixture', livemode: false, latest_charge: 'ch_fixture' })) },
    charges: { retrieve: call('charges.retrieve', async () => clone(f.charge)) },
    billingPortal: {
      configurations: { retrieve: call('portal.configuration', async () => clone(f.portal)) },
      sessions: { create: call('portal.create', async () => ({ url: 'https://billing.stripe.com/fixture', livemode: false, flow: f.portalFlow ?? null })) },
    },
  };
  return f;
}
export function completedSession() {
  return { id: 'cs_test_fixture', livemode: false, status: 'complete', mode: 'setup', customer: 'cus_fixture', client_reference_id: USER,
    consent: { terms_of_service: 'accepted' }, setup_intent: 'seti_fixture',
    metadata: { user_id: USER, cycle_id: CYCLE, checkout_attempt: ATTEMPT, payments_left: '4' } };
}
export function invoice(id = 'in_fixture') {
  const sec = T / 1000;
  return { id, livemode: false, customer: 'cus_fixture', status: 'paid', currency: 'usd', amount_paid: 1500, total: 1500, amount_remaining: 0,
    parent: { subscription_details: { subscription: 'sub_fixture', metadata: { user_id: USER, cycle_id: CYCLE } } },
    status_transitions: { paid_at: sec }, lines: { has_more: false, data: [{ currency: 'usd', amount: 1500, quantity: 1,
      pricing: { price_details: { price: 'price_fixture' } }, period: { start: sec, end: sec + 30 * 86400 } }] } };
}
export function event(type, object, id = `evt_${type}`) { return { id, type, livemode: false, data: { object } }; }

export function subscription(id = 'sub_fixture', status = 'active') {
  return { id, livemode: false, customer: 'cus_fixture', status, metadata: { user_id: USER, cycle_id: CYCLE },
    items: { has_more: false, data: [{ price: { id: 'price_fixture' }, quantity: 1 }] } };
}
export function schedule(id = 'sched_fixture', status = 'active') {
  return { id, livemode: false, customer: 'cus_fixture', status, end_behavior: 'cancel', subscription: 'sub_fixture', metadata: { user_id: USER, cycle_id: CYCLE },
    phases: [{ items: [{ price: 'price_fixture', quantity: 1 }] }] };
}
