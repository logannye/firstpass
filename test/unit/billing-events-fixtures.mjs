import { fixture as baseFixture, invoice as baseInvoice, config as baseConfig, USER, CYCLE, T } from './billing-fixtures.mjs';

export const config = { ...baseConfig, mode: 'test', integration: 'standard', accountId: 'acct_fixture' };
const clone = value => structuredClone(value);
export function invoice(id) { return { ...baseInvoice(id), created: T / 1000, attempted: true, attempt_count: 1 }; }
export function fixture() {
  const f = baseFixture();
  f.row.payment_status = null; f.row.payment_status_version = 0;
  f.alerts = new Map(); f.intentStatus = 'succeeded';
  f.subscription = { id: 'sub_fixture', livemode: false, customer: 'cus_fixture', status: 'active',
    metadata: { user_id: USER, cycle_id: CYCLE, firstpass_plan: 'step1' },
    items: { has_more: false, data: [{ quantity: 1, price: { id: config.priceId } }] } };
  const rpc = f.db.rpc.bind(f.db);
  f.db.rpc = async (name, args) => {
    if (!['commit_billing_payment_status', 'record_billing_alert'].includes(name)) return rpc(name, args);
    f.calls.push({ method: `db.${name}`, args: clone(args) });
    if (f.failRpc?.(name, args)) return { error: new Error('fixture write failed') };
    if (name === 'record_billing_alert') { f.alerts.set(args.p_event_id, clone(args)); return { data: null }; }
    if (f.statusConflict) { const fn = f.statusConflict; f.statusConflict = null; fn(); f.row.payment_status_version++; }
    if (args.p_expected_version !== f.row.version || args.p_expected_status_version !== f.row.payment_status_version) return { data: { applied: false, row: clone(f.row) } };
    if (f.row.deleting) return { error: new Error('deleting') };
    f.row.payment_status = clone(args.p_status); f.row.payment_status_version++;
    return { data: { applied: true, row: clone(f.row) } };
  };
  const from = f.db.from.bind(f.db);
  f.db.from = table => {
    const query = from(table); const eq = query.eq;
    query.eq = function(k, v) { if (table === 'memberships' && k === 'stripe_customer_id' && v !== f.row?.stripe_customer_id) this.maybeSingle = async () => ({ data: null }); return eq.call(this, k, v); };
    return query;
  };
  f.stripe.subscriptions.retrieve = async id => { f.calls.push({ method: 'subscriptions.retrieve', args: [id] }); return clone(f.subscription.id === id ? f.subscription : f.subscriptions.find(s => s.id === id)); };
  f.stripe.paymentIntents.retrieve = async id => { f.calls.push({ method: 'paymentIntents.retrieve', args: [id] }); return { id, livemode: false, customer: 'cus_fixture', status: f.intentStatus, latest_charge: 'ch_fixture' }; };
  return f;
}
