import type Stripe from 'stripe';
import { membershipFor } from './membership.ts';
import { objectId, type BillingConfig } from './stripe.ts';
import { resolveOwnedInvoice, resolveOwnedSubscription } from './ownership.ts';
import { managedMandateFor, verifyManagedSubscription } from './managed-checkout.ts';

export type PaymentStatus = {
  state: 'pending' | 'action_required' | 'failed' | 'canceled' | null;
  invoiceId?: string; recoverable?: boolean; updatedAt: string;
};
type OwnedInvoice = NonNullable<Awaited<ReturnType<typeof resolveOwnedInvoice>>>;

// Stripe lists newest first; sorting also makes fixture/reconciliation input
// deterministic. A late event always observes the latest owned invoice, never
// the old event snapshot. No hosted payment URL is persisted in the database.
export async function latestOwnedInvoice(db: any, stripe: Stripe, config: BillingConfig, customer: string, subscriptionId?: string | null): Promise<OwnedInvoice | null> {
  const invoices: Stripe.Invoice[] = [];
  for await (const invoice of stripe.invoices.list({ customer, limit: 100 })) {
    if (invoices.length >= 1000) throw new Error('invoice history requires operator review');
    invoices.push(invoice);
  }
  const outstanding = (invoice: Stripe.Invoice) => ['open','uncollectible','draft'].includes(invoice.status ?? '') ? 1 : 0;
  // An older unpaid invoice still needs attention after a later renewal pays.
  // Closed old failures never displace current actionable work.
  invoices.sort((a, b) => outstanding(b) - outstanding(a) || b.created - a.created ||
    (b.lines.data[0]?.period.start ?? 0) - (a.lines.data[0]?.period.start ?? 0) || b.id.localeCompare(a.id));
  for (const candidate of invoices) {
    if (subscriptionId && objectId(candidate.parent?.subscription_details?.subscription) !== subscriptionId) continue;
    const owned = await resolveOwnedInvoice(db, stripe, config, candidate.id);
    if (owned) return owned;
  }
  return null;
}

function hostedInvoiceUrl(invoice: Stripe.Invoice): string | null {
  try {
    const url = new URL(invoice.hosted_invoice_url ?? '');
    return url.protocol === 'https:' && url.hostname === 'invoice.stripe.com' && !url.port && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

async function currentStatus(stripe: Stripe, config: BillingConfig, owned: OwnedInvoice): Promise<PaymentStatus['state']> {
  const { invoice, subscription } = owned;
  if (['canceled', 'incomplete_expired'].includes(subscription.status)) return 'canceled';
  if (invoice.status === 'paid') return null;
  if (invoice.status === 'void') return null;
  if (invoice.last_finalization_error || invoice.status === 'uncollectible') return 'failed';
  if (invoice.status === 'draft') return 'pending';
  if (invoice.status !== 'open') throw new Error('unknown invoice state');
  const payments = await stripe.invoicePayments.list({ invoice: invoice.id, limit: 100 });
  if (payments.has_more) throw new Error('invoice payments require operator review');
  let pending = false;
  for (const payment of payments.data) {
    if (payment.payment.type !== 'payment_intent' || payment.status === 'canceled') continue;
    const id = objectId(payment.payment.payment_intent);
    if (!id) throw new Error('invoice payment has no intent');
    const intent = await stripe.paymentIntents.retrieve(id);
    if (intent.livemode !== (config.mode === 'live') || objectId(intent.customer) !== objectId(invoice.customer)) throw new Error('invoice intent ownership mismatch');
    if (intent.status === 'requires_action') return 'action_required';
    if (intent.status === 'processing' || intent.status === 'succeeded') pending = true;
  }
  return pending ? 'pending' : invoice.attempted ? 'failed' : 'pending';
}

// Read both versions BEFORE Stripe. If another webhook/setup/cancellation wins,
// discard this provider read and start again; replaying stale status is unsafe.
export async function refreshPaymentStatus(db: any, stripe: Stripe, config: BillingConfig, userId: string) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const member = await membershipFor(db, userId);
    if (!member || member.deleting) return null;
    const owned = member.stripe_customer_id ? await latestOwnedInvoice(db, stripe, config, member.stripe_customer_id, member.stripe_subscription_id) : null;
    let state: PaymentStatus['state'] = null;
    if (owned) state = await currentStatus(stripe, config, owned);
    else if (member.stripe_subscription_id) {
      const sub = await resolveOwnedSubscription(db, stripe, config, member.stripe_subscription_id);
      if (!sub || sub.userId !== userId) throw new Error('stored subscription is not owned');
      state = ['canceled', 'incomplete_expired'].includes(sub.subscription.status) ? 'canceled' : 'pending';
    }
    let recoverable = !!owned && owned.invoice.status === 'open' && state !== 'canceled' && !!hostedInvoiceUrl(owned.invoice);
    if (recoverable && owned?.subscription.managed_payments?.enabled) {
      const proof = await managedMandateFor(db, member, owned.subscription.id);
      recoverable = !!proof && !proof.checkout_setup_pending;
      if (recoverable) verifyManagedSubscription(owned.subscription, config, proof);
    }
    const status: PaymentStatus = { state, ...(owned ? { invoiceId: owned.invoice.id } : {}), recoverable,
      updatedAt: new Date().toISOString() };
    const { data, error } = await db.rpc('commit_billing_payment_status', {
      p_user_id: userId, p_expected_version: member.version,
      p_expected_status_version: member.payment_status_version ?? 0, p_status: status,
    });
    if (error) throw error;
    if (data?.applied) return { status: data.row.payment_status as PaymentStatus, owned };
    if (!data?.row) throw new Error('payment status write returned no row');
  }
  throw new Error('payment status changed; retry');
}

export async function recoverPayment(db: any, stripe: Stripe, config: BillingConfig, userId: string): Promise<string> {
  const before = await membershipFor(db, userId);
  if (!before || before.deleting || before.billing_stopping) throw new Error('billing recovery unavailable');
  const current = await refreshPaymentStatus(db, stripe, config, userId);
  const after = await membershipFor(db, userId);
  if (!after || after.deleting || after.billing_stopping || after.stripe_customer_id !== before.stripe_customer_id ||
      after.stripe_subscription_id !== before.stripe_subscription_id) throw new Error('billing recovery changed');
  const invoice = current?.owned?.invoice;
  if (!current || !invoice || current.status.recoverable !== true || invoice.status !== 'open' || !['pending', 'failed', 'action_required'].includes(current.status.state ?? '')) throw new Error('no recoverable invoice');
  const url = hostedInvoiceUrl(invoice);
  if (!url) throw new Error('invalid invoice recovery destination');
  return url;
}

export async function recordBillingAlert(db: any, userId: string, eventId: string, kind: 'finalization_failed' | 'early_fraud_warning' | 'managed_cap_violation', objectId: string) {
  const { error } = await db.rpc('record_billing_alert', { p_event_id: eventId, p_user_id: userId, p_kind: kind, p_object_id: objectId });
  if (error) throw error;
}
