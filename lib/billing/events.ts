import type Stripe from 'stripe';
import { applyPayment, applyRefund, applyDispute, type InvoiceInput } from './entitlement-core.ts';
import { changeMembership } from './membership.ts';
import { completeSetup } from './checkout.ts';
import { objectId, type BillingConfig } from './stripe.ts';
import { PRICE_USD } from './terms.ts';
import { resolveOwnedInvoice, resolveOwnedSubscription, cleanupOwnedInvoices } from './ownership.ts';
import { refreshPaymentStatus, recordBillingAlert } from './payment-status.ts';
import { completeManagedCheckout, enforceManagedCap, inspectManagedCap, managedMandateFor, verifyManagedSubscription } from './managed-checkout.ts';
import { verifyManagedInvoiceAmounts, verifyManagedPayment } from './managed-invoice.ts';
import { failOnePaymentSession, isOnePaymentSession, reverseOnePaymentCharge, settleOnePaymentSession } from './one-payment.ts';
import { failRenewingSession, isRenewingMetadata, isRenewingSession, reconcileRenewingInvoice, renewingInvoiceOwner, settleRenewingSession, syncRenewingSubscription } from './renewing.ts';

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

export function verifiedEvent(stripe: Stripe, config: BillingConfig, raw: string, signature: string | null): Stripe.Event {
  if (!signature || !config.webhookSecret.startsWith('whsec_') || Buffer.byteLength(raw) > MAX_EVENT_BYTES) throw new Error('invalid event');
  const event = stripe.webhooks.constructEvent(raw, signature, config.webhookSecret);
  if (event.livemode !== (config.mode === 'live')) throw new Error('event mode mismatch');
  return event;
}

function invoiceRecord(invoice: Stripe.Invoice, config: BillingConfig): { userId: string; record: InvoiceInput } {
  const detail = invoice.parent?.subscription_details;
  const userId = detail?.metadata?.user_id;
  const cycleId = detail?.metadata?.cycle_id;
  const line = invoice.lines.data[0];
  const paid = invoice.status_transitions.paid_at;
  if (invoice.livemode !== (config.mode === 'live') || !userId || !cycleId || !detail?.subscription || invoice.status !== 'paid' ||
      invoice.currency !== 'usd' || invoice.amount_paid !== PRICE_USD * 100 || invoice.total !== PRICE_USD * 100 ||
      invoice.amount_remaining !== 0 || !paid || invoice.lines.has_more || invoice.lines.data.length !== 1 ||
      line.currency !== 'usd' || line.amount !== PRICE_USD * 100 || line.quantity !== 1 ||
      line.pricing?.price_details?.price !== config.priceId || line.period.end <= line.period.start) {
    throw new Error('invoice does not match the paid plan');
  }
  const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
  return { userId, record: { id: invoice.id, cycleId, paidAt: iso(paid), periodStart: iso(line.period.start), periodEnd: iso(line.period.end) } };
}

async function chargeForInvoice(stripe: Stripe, config: BillingConfig, invoiceId: string, managed = false): Promise<{ charge: Stripe.Charge; intent: Stripe.PaymentIntent }> {
  const payments = await stripe.invoicePayments.list({ invoice: invoiceId, status: 'paid', limit: 100 });
  if (payments.has_more || payments.data.length !== 1 || payments.data[0].amount_paid !== PRICE_USD * 100) throw new Error('unexpected invoice payment');
  if (managed && (payments.data[0].currency !== 'usd' || payments.data[0].livemode !== (config.mode === 'live') ||
      payments.data[0].status !== 'paid' || objectId(payments.data[0].invoice) !== invoiceId)) throw new Error('managed invoice payment mismatch');
  const payment = payments.data[0].payment;
  if (payment.type !== 'payment_intent') throw new Error('unexpected invoice payment method');
  const intentId = objectId(payment.payment_intent);
  if (!intentId) throw new Error('missing invoice payment intent');
  const intent = await stripe.paymentIntents.retrieve(intentId);
  const chargeId = objectId(intent.latest_charge);
  if (intent.livemode !== (config.mode === 'live') || !chargeId) throw new Error('missing invoice charge');
  return { charge: await stripe.charges.retrieve(chargeId), intent };
}

export async function reconcileInvoice(db: any, stripe: Stripe, config: BillingConfig, invoiceId: string, forced?: 'refunded' | 'disputed', reversalsOnly = false): Promise<string | null> {
  // Read current provider state even for a delayed paid event, so a refund
  // already visible at Stripe cannot briefly restore access on replay.
  const owned = await resolveOwnedInvoice(db, stripe, config, invoiceId);
  if (!owned || owned.member.deleting) return null;
  const { invoice, member } = owned;
  if (invoice.status !== 'paid') {
    if (forced) throw new Error('reversed invoice is not paid');
    return owned.userId;
  }
  const { userId, record } = invoiceRecord(invoice, config);
  if (objectId(invoice.customer) !== member.stripe_customer_id) throw new Error('invoice customer mismatch');
  const managed = owned.subscription.managed_payments?.enabled === true;
  if (owned.subscription.metadata.firstpass_integration === 'managed_payments' && !managed) throw new Error('managed subscription proof missing');
  if (managed) {
    const proof = await managedMandateFor(db, member, owned.subscription.id);
    if (!proof || proof.checkout_setup_pending) throw new Error('managed payment cap is not yet durable');
    const cap = verifyManagedSubscription(owned.subscription, config, proof);
    const line = invoice.lines.data[0];
    if (!['subscription_create','subscription_cycle'].includes(invoice.billing_reason ?? '') ||
        line.period.start < owned.subscription.billing_cycle_anchor || line.period.end > cap.cancelAt ||
        objectId(line.parent?.subscription_item_details?.subscription) !== owned.subscription.id) throw new Error('managed invoice is outside its finite term');
    const price = await stripe.prices.retrieve(config.priceId, { expand: ['product'] });
    verifyManagedInvoiceAmounts(invoice, price, config);
  }
  const { charge, intent } = await chargeForInvoice(stripe, config, invoice.id, managed);
  if (charge.livemode !== (config.mode === 'live') || objectId(charge.customer) !== member.stripe_customer_id || charge.currency !== 'usd' || charge.amount !== PRICE_USD * 100 || !charge.paid) throw new Error('charge does not match the paid plan');
  if (managed) verifyManagedPayment(intent, charge, invoice, config);
  const outcome = forced === 'disputed' || charge.disputed ? 'disputed'
    : forced === 'refunded' || charge.amount_refunded >= charge.amount ? 'refunded' : 'paid';
  const transition = outcome === 'disputed' ? applyDispute : outcome === 'refunded' ? applyRefund : applyPayment;
  if (reversalsOnly && outcome === 'paid') return userId;
  // Access transition is idempotent by invoice identity. Consume the delivery
  // only after its independent status/alert work also succeeds.
  await changeMembership(db, userId, state => transition(state, record));
  return userId;
}

export async function invoiceForCharge(stripe: Stripe, charge: Stripe.Charge): Promise<string | null> {
  const intentId = objectId(charge.payment_intent);
  if (!intentId) return null;
  const payments = await stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: intentId }, limit: 100 });
  const invoices = [...new Set(payments.data.map(p => objectId(p.invoice)).filter(Boolean))];
  if (payments.has_more || invoices.length > 1) throw new Error('ambiguous invoice payment');
  return invoices[0] ?? null;
}

export async function handleBillingEvent(db: any, stripe: Stripe, config: BillingConfig, event: Stripe.Event): Promise<void> {
  if (event.livemode !== (config.mode === 'live')) throw new Error('event mode mismatch');
  const seen = await db.from('billing_events').select('event_id').eq('event_id', event.id).maybeSingle();
  if (seen.error) throw seen.error;
  if (seen.data) return;
  let userId: string | null = null;
  switch (event.type) {
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.completed': {
      const session = event.data.object;
      // A one-payment purchase is confirmed on its own path, which records
      // this event with the access it grants. It has no cap, subscription or
      // payment status to refresh, so it never reaches the rest of this file.
      if (isOnePaymentSession(session)) { await settleOnePaymentSession(db, stripe, config, session.id, event.id); return; }
      // So is a renewing plan (lib/billing/renewing.ts): its Checkout, its
      // invoices and its subscription are each handled there and recorded with
      // their event, and none of them reaches the capped code below.
      if (isRenewingSession(session)) { await settleRenewingSession(db, stripe, config, session.id, event.id); return; }
      if (!['setup', 'subscription'].includes(session.mode) || (!session.metadata?.firstpass_plan && !session.metadata?.user_id && !session.metadata?.cycle_id)) return;
      const customer = objectId(session.customer);
      if (!customer) throw new Error('setup has no customer');
      const result = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
      if (result.error) throw result.error;
      if (!result.data || result.data.deleting) return;
      if (result.data.user_id !== session.metadata?.user_id) throw new Error('setup customer mismatch');
      if (session.mode === 'subscription') {
        if (session.managed_payments?.enabled !== true || session.metadata?.firstpass_integration !== 'managed_payments') throw new Error('unexpected subscription checkout');
        // The route already verified the event signature, account binding and
        // mode; ownership is checked again by completion. Servicing an owned
        // purchase must continue when offers or the release switch are off.
        userId = await completeManagedCheckout(db, stripe, config, session, Date.now(), undefined, true);
        // If invoice.paid arrived before the cap was persisted, its delivery
        // remains retryable. The verified current invoice can now fill access
        // immediately without relying on the customer's redirect or retry lag.
        const invoiceId = objectId(session.invoice);
        if (invoiceId) await reconcileInvoice(db, stripe, config, invoiceId);
      } else userId = await completeSetup(db, stripe, config, session);
      break;
    }
    case 'checkout.session.async_payment_failed': {
      const session = event.data.object;
      if (isOnePaymentSession(session)) { await failOnePaymentSession(db, stripe, config, session.id, event.id); return; }
      if (isRenewingSession(session)) { await failRenewingSession(db, stripe, config, session.id, event.id); return; }
      const subscriptionId = objectId(session.subscription);
      if (!subscriptionId || session.mode !== 'subscription') return;
      const owned = await resolveOwnedSubscription(db, stripe, config, subscriptionId);
      if (!owned || owned.member.deleting) return;
      userId = owned.userId;
      break;
    }
    case 'invoice.created':
    case 'invoice.updated':
    case 'invoice.paid':
    case 'invoice.payment_failed':
    case 'invoice.payment_action_required':
    case 'invoice.finalization_failed':
    case 'invoice.voided':
    case 'invoice.marked_uncollectible': {
      // The event's copy only says which path to take. That path reads the
      // invoice and its subscription afresh and checks them against the
      // account's own record before anything is written.
      if (isRenewingMetadata(event.data.object.parent?.subscription_details?.metadata)) {
        await reconcileRenewingInvoice(db, stripe, config, event.data.object.id, event.id);
        return;
      }
      userId = await reconcileInvoice(db, stripe, config, event.data.object.id);
      if (userId && event.type === 'invoice.finalization_failed') {
        const current = await resolveOwnedInvoice(db, stripe, config, event.data.object.id);
        if (current?.invoice.last_finalization_error && !['paid', 'void'].includes(current.invoice.status ?? '')) {
          await recordBillingAlert(db, userId, event.id, 'finalization_failed', event.data.object.id);
        }
      }
      break;
    }
    case 'charge.refunded': {
      const charge = await stripe.charges.retrieve(event.data.object.id);
      if (charge.livemode !== (config.mode === 'live') || !charge.paid) throw new Error('invalid refunded charge');
      const invoiceId = await invoiceForCharge(stripe, charge);
      if (charge.amount_refunded < charge.amount) {
        // A partial refund can disqualify an annual referral while paid access continues.
        if (invoiceId) await reconcileRenewingInvoice(db, stripe, config, invoiceId, event.id);
        return;
      }
      if (invoiceId) userId = await reconcileInvoice(db, stripe, config, invoiceId, 'refunded');
      // Not a capped payment: a renewing plan's refund ends the period that
      // payment bought, and the plan with it.
      if (!userId && invoiceId && await reconcileRenewingInvoice(db, stripe, config, invoiceId, event.id, 'refunded')) return;
      // Nor an invoice at all: a one-payment purchase's refund ends its access.
      if (!userId && await reverseOnePaymentCharge(db, config, charge, 'refunded', event.id)) return;
      break;
    }
    case 'charge.dispute.created': {
      const chargeId = objectId(event.data.object.charge);
      if (!chargeId) throw new Error('dispute has no charge');
      const charge = await stripe.charges.retrieve(chargeId);
      if (charge.livemode !== (config.mode === 'live')) throw new Error('charge mode mismatch');
      const invoiceId = await invoiceForCharge(stripe, charge);
      if (invoiceId) userId = await reconcileInvoice(db, stripe, config, invoiceId, 'disputed');
      if (!userId && invoiceId && await reconcileRenewingInvoice(db, stripe, config, invoiceId, event.id, 'disputed')) return;
      if (!userId && await reverseOnePaymentCharge(db, config, charge, 'disputed', event.id)) return;
      break;
    }
    case 'radar.early_fraud_warning.created': {
      const chargeId = objectId(event.data.object.charge);
      if (!chargeId) throw new Error('warning has no charge');
      const charge = await stripe.charges.retrieve(chargeId);
      if (charge.livemode !== (config.mode === 'live')) throw new Error('charge mode mismatch');
      const invoiceId = await invoiceForCharge(stripe, charge);
      const owned = invoiceId ? await resolveOwnedInvoice(db, stripe, config, invoiceId) : null;
      if (!owned) {
        // A renewing plan's payment: the owner is told the same way, and
        // nothing of the capped purchase is refreshed for it.
        const buyer = invoiceId ? await renewingInvoiceOwner(db, stripe, config, invoiceId) : null;
        if (!buyer) return;
        await recordBillingAlert(db, buyer, event.id, 'early_fraud_warning', event.data.object.id);
        await changeMembership(db, buyer, state => state, event.id);
        return;
      }
      if (owned.member.deleting) return;
      userId = owned.userId;
      await recordBillingAlert(db, userId, event.id, 'early_fraud_warning', event.data.object.id);
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      if (isRenewingMetadata(event.data.object.metadata)) {
        await syncRenewingSubscription(db, stripe, config, event.data.object.id, event.id);
        return;
      }
      const owned = await resolveOwnedSubscription(db, stripe, config, event.data.object.id);
      if (!owned || owned.member.deleting) return;
      userId = owned.userId;
      let subscription = owned.subscription;
      if (subscription.managed_payments?.enabled || subscription.metadata.firstpass_integration === 'managed_payments') {
        const guarded = await enforceManagedCap(db, stripe, config, owned.member, subscription.id,
          () => recordBillingAlert(db, owned.userId, event.id, 'managed_cap_violation', subscription.id));
        subscription = guarded.subscription;
        // If alert storage failed, the guard still canceled the subscription
        // and left this delivery retryable. Only a signed transition from a
        // previously valid positive bound proves this was a post-cap violation;
        // an old initial uncapped snapshot or an ordinary cancel is not proof.
        if (event.type === 'customer.subscription.updated' && !guarded.canceledForCapViolation) {
          const priorCap = event.data.previous_attributes?.cancel_at;
          const proof = await managedMandateFor(db, owned.member, subscription.id);
          let priorViolation = false;
          if (proof && !proof.checkout_setup_pending && typeof priorCap === 'number' && Number.isSafeInteger(priorCap) &&
              priorCap > 0 && priorCap <= Date.parse(proof.checkout_cancel_at) / 1000) {
            try { priorViolation = inspectManagedCap(event.data.object, config, proof); }
            catch { /* A snapshot that cannot prove the same mandate is not evidence. */ }
          }
          if (priorViolation) await recordBillingAlert(db, owned.userId, event.id, 'managed_cap_violation', subscription.id);
        }
      }
      if (['canceled', 'incomplete_expired'].includes(subscription.status)) {
        await cleanupOwnedInvoices(db, stripe, config, owned.member, { subscriptionId: subscription.id });
      }
      break;
    }
    default: return;
  }
  if (!userId) return;
  await refreshPaymentStatus(db, stripe, config, userId);
  await changeMembership(db, userId, state => state, event.id);
}
