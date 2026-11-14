import type Stripe from 'stripe';
import { applyPayment, applyRefund, applyDispute, type InvoiceInput } from './entitlement-core.ts';
import { changeMembership, membershipFor } from './membership.ts';
import { completeSetup } from './checkout.ts';
import { objectId, type SandboxConfig } from './stripe.ts';
import { PRICE_USD } from './terms.ts';

export const MAX_EVENT_BYTES = 256 * 1024;

export async function boundedEventBody(request: Request): Promise<string> {
  const length = request.headers.get('content-length');
  if (length && Number(length) > MAX_EVENT_BYTES) throw new Error('event too large');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('missing event body');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_EVENT_BYTES) { await reader.cancel(); throw new Error('event too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString('utf8');
}

export function verifiedEvent(stripe: Stripe, config: SandboxConfig, raw: string, signature: string | null): Stripe.Event {
  if (!signature || !config.webhookSecret.startsWith('whsec_') || Buffer.byteLength(raw) > MAX_EVENT_BYTES) throw new Error('invalid event');
  const event = stripe.webhooks.constructEvent(raw, signature, config.webhookSecret);
  if (event.livemode !== false) throw new Error('live event refused');
  return event;
}

function invoiceRecord(invoice: Stripe.Invoice, config: SandboxConfig): { userId: string; record: InvoiceInput } {
  const detail = invoice.parent?.subscription_details;
  const userId = detail?.metadata?.user_id;
  const cycleId = detail?.metadata?.cycle_id;
  const line = invoice.lines.data[0];
  const paid = invoice.status_transitions.paid_at;
  if (invoice.livemode || !userId || !cycleId || !detail?.subscription || invoice.status !== 'paid' ||
      invoice.currency !== 'usd' || invoice.amount_paid !== PRICE_USD * 100 || invoice.total !== PRICE_USD * 100 ||
      invoice.amount_remaining !== 0 || !paid || invoice.lines.has_more || invoice.lines.data.length !== 1 ||
      line.currency !== 'usd' || line.amount !== PRICE_USD * 100 || line.quantity !== 1 ||
      line.pricing?.price_details?.price !== config.priceId || line.period.end <= line.period.start) {
    throw new Error('invoice does not match the paid plan');
  }
  const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
  return { userId, record: { id: invoice.id, cycleId, paidAt: iso(paid), periodStart: iso(line.period.start), periodEnd: iso(line.period.end) } };
}

async function chargeForInvoice(stripe: Stripe, invoiceId: string): Promise<Stripe.Charge> {
  const payments = await stripe.invoicePayments.list({ invoice: invoiceId, status: 'paid', limit: 100 });
  if (payments.has_more || payments.data.length !== 1 || payments.data[0].amount_paid !== PRICE_USD * 100) throw new Error('unexpected invoice payment');
  const payment = payments.data[0].payment;
  if (payment.type !== 'payment_intent') throw new Error('unexpected invoice payment method');
  const intentId = objectId(payment.payment_intent);
  if (!intentId) throw new Error('missing invoice payment intent');
  const intent = await stripe.paymentIntents.retrieve(intentId);
  const chargeId = objectId(intent.latest_charge);
  if (intent.livemode || !chargeId) throw new Error('missing invoice charge');
  return stripe.charges.retrieve(chargeId);
}

async function commitInvoice(db: any, stripe: Stripe, config: SandboxConfig, invoiceId: string, eventId: string, forced?: 'refunded' | 'disputed') {
  // Read current provider state even for a delayed paid event, so a refund
  // already visible at Stripe cannot briefly restore access on replay.
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const { userId, record } = invoiceRecord(invoice, config);
  const member = await membershipFor(db, userId);
  if (!member) return; // A deleted account is never re-created by a webhook.
  if (objectId(invoice.customer) !== member.stripe_customer_id) throw new Error('invoice customer mismatch');
  const charge = await chargeForInvoice(stripe, invoice.id);
  if (charge.livemode || objectId(charge.customer) !== member.stripe_customer_id || charge.currency !== 'usd' || charge.amount !== PRICE_USD * 100 || !charge.paid) throw new Error('charge does not match the paid plan');
  const outcome = forced === 'disputed' || charge.disputed ? 'disputed'
    : forced === 'refunded' || charge.amount_refunded >= charge.amount ? 'refunded' : 'paid';
  const transition = outcome === 'disputed' ? applyDispute : outcome === 'refunded' ? applyRefund : applyPayment;
  await changeMembership(db, userId, state => transition(state, record), eventId);
}

async function invoiceForCharge(stripe: Stripe, charge: Stripe.Charge): Promise<string> {
  const intentId = objectId(charge.payment_intent);
  if (!intentId) throw new Error('charge has no invoice payment');
  const payments = await stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: intentId }, limit: 100 });
  const invoices = [...new Set(payments.data.map(p => objectId(p.invoice)).filter(Boolean))];
  if (payments.has_more || invoices.length !== 1) throw new Error('ambiguous invoice payment');
  return invoices[0]!;
}

export async function handleBillingEvent(db: any, stripe: Stripe, config: SandboxConfig, event: Stripe.Event): Promise<void> {
  if (event.livemode !== false) throw new Error('live event refused');
  const seen = await db.from('billing_events').select('event_id').eq('event_id', event.id).maybeSingle();
  if (seen.error) throw seen.error;
  if (seen.data) return;
  switch (event.type) {
    case 'checkout.session.completed': {
      const userId = await completeSetup(db, stripe, config, event.data.object);
      await changeMembership(db, userId, state => state, event.id);
      return;
    }
    case 'invoice.paid':
      await commitInvoice(db, stripe, config, event.data.object.id, event.id);
      return;
    case 'charge.refunded': {
      const charge = await stripe.charges.retrieve(event.data.object.id);
      if (charge.livemode || !charge.paid) throw new Error('invalid refunded charge');
      if (charge.amount_refunded < charge.amount) return; // A partial refund is not a full access reversal.
      await commitInvoice(db, stripe, config, await invoiceForCharge(stripe, charge), event.id, 'refunded');
      return;
    }
    case 'charge.dispute.created': {
      const chargeId = objectId(event.data.object.charge);
      if (!chargeId) throw new Error('dispute has no charge');
      const charge = await stripe.charges.retrieve(chargeId);
      if (charge.livemode) throw new Error('live charge refused');
      await commitInvoice(db, stripe, config, await invoiceForCharge(stripe, charge), event.id, 'disputed');
      return;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const userId = sub.metadata.user_id;
      if (!userId) return;
      const member = await membershipFor(db, userId);
      if (!member) return;
      if (objectId(sub.customer) !== member.stripe_customer_id) throw new Error('subscription customer mismatch');
      // Cancellation ends future collection; invoices and grants retain their
      // already-purchased access and their terminal reversal outcomes.
      await changeMembership(db, userId, state => state, event.id);
      return;
    }
    default: return;
  }
}
