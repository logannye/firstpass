import type Stripe from 'stripe';
import { objectId, type BillingConfig } from './stripe.ts';

export const PLAN_MARKER = 'firstpass-step1-v1';
export async function allWithinLimit<T>(items: AsyncIterable<T>): Promise<T[]> {
  const rows: T[] = [];
  for await (const item of items) {
    rows.push(item);
    if (rows.length >= 1000) throw new Error('billing history needs review');
  }
  return rows;
}

async function customerMember(db: any, customer: string | null): Promise<any | null> {
  if (!customer) return null;
  const { data, error } = await db.from('memberships').select('*').eq('stripe_customer_id', customer).maybeSingle();
  if (error) throw error;
  return data;
}

export function ownedMetadata(metadata: Stripe.Metadata | null | undefined, member: any): boolean {
  return metadata?.user_id === member.user_id &&
    member.state.cycles.some((cycle: { id: string }) => cycle.id === metadata?.cycle_id);
}

export function ownedSchedule(schedule: Stripe.SubscriptionSchedule, config: BillingConfig, member: any): boolean {
  const candidate = schedule.id === member.stripe_schedule_id || schedule.metadata?.firstpass_plan === PLAN_MARKER ||
    schedule.metadata?.user_id === member.user_id;
  if (!candidate) return false;
  if (schedule.livemode !== (config.mode === 'live') || objectId(schedule.customer) !== member.stripe_customer_id ||
      !ownedMetadata(schedule.metadata, member) || schedule.end_behavior !== 'cancel' ||
      schedule.phases.length !== 1 || schedule.phases[0].items.length !== 1 ||
      objectId(schedule.phases[0].items[0].price) !== config.priceId || schedule.phases[0].items[0].quantity !== 1) {
    throw new Error('invalid owned billing schedule');
  }
  return true;
}

export type OwnedSubscription = { member: any; userId: string; subscription: Stripe.Subscription; cycleId: string };
export async function resolveOwnedSubscription(db: any, stripe: Stripe, config: BillingConfig,
  subscriptionOrId: Stripe.Subscription | string): Promise<OwnedSubscription | null> {
  const subscription = await stripe.subscriptions.retrieve(typeof subscriptionOrId === 'string' ? subscriptionOrId : subscriptionOrId.id);
  const member = await customerMember(db, objectId(subscription.customer));
  if (!member) return null; // Deleted and unrelated customers are never recreated.
  const prices = subscription.items?.data ?? [];
  const candidate = subscription.id === member.stripe_subscription_id || subscription.metadata?.firstpass_plan === PLAN_MARKER ||
    subscription.metadata?.user_id === member.user_id || prices.some(item => objectId(item.price) === config.priceId);
  if (!candidate) return null;
  // Historical subscriptions are resolved by their provider customer binding.
  // The immutable purchase-cycle metadata is an explicit compatibility fallback
  // because the membership stores only the latest subscription's ID.
  if (subscription.livemode !== (config.mode === 'live') || objectId(subscription.customer) !== member.stripe_customer_id ||
      !ownedMetadata(subscription.metadata, member) || subscription.items.has_more || prices.length !== 1 ||
      objectId(prices[0].price) !== config.priceId || prices[0].quantity !== 1) {
    throw new Error('invalid owned billing subscription');
  }
  return { member, userId: member.user_id, subscription, cycleId: subscription.metadata.cycle_id };
}

export type OwnedInvoice = OwnedSubscription & { invoice: Stripe.Invoice };
export async function resolveOwnedInvoice(db: any, stripe: Stripe, config: BillingConfig,
  invoiceOrId: Stripe.Invoice | string): Promise<OwnedInvoice | null> {
  const invoice = typeof invoiceOrId === 'string' ? await stripe.invoices.retrieve(invoiceOrId) : invoiceOrId;
  const subscriptionId = objectId(invoice.parent?.subscription_details?.subscription);
  if (!subscriptionId) {
    if (invoice.metadata?.firstpass_plan === PLAN_MARKER || invoice.parent?.subscription_details?.metadata?.user_id) throw new Error('owned invoice has no subscription');
    return null;
  }
  const owned = await resolveOwnedSubscription(db, stripe, config, subscriptionId);
  if (!owned) return null;
  const detail = invoice.parent?.subscription_details;
  if (invoice.livemode !== (config.mode === 'live') || objectId(invoice.customer) !== owned.member.stripe_customer_id ||
      detail?.metadata?.user_id !== owned.userId || detail?.metadata?.cycle_id !== owned.cycleId ||
      invoice.lines.has_more || invoice.lines.data.length !== 1 || invoice.lines.data[0].quantity !== 1 ||
      invoice.lines.data[0].pricing?.price_details?.price !== config.priceId) {
    throw new Error('invalid owned billing invoice');
  }
  return { ...owned, invoice };
}

// Subscription invoices cannot be deleted. Freeze a draft before finalizing it
// without automatic collection, then void it. Never change paid invoices.
export async function cleanupOwnedInvoices(db: any, stripe: Stripe, config: BillingConfig, member: any,
  scope: { subscriptionId?: string; beforeMutation?: () => Promise<void> } = {}): Promise<void> {
  if (!member.stripe_customer_id) return;
  for (const candidate of await allWithinLimit(stripe.invoices.list({ customer: member.stripe_customer_id, limit: 100 }))) {
    if (scope.subscriptionId && objectId(candidate.parent?.subscription_details?.subscription) !== scope.subscriptionId) continue;
    const owned = await resolveOwnedInvoice(db, stripe, config, candidate);
    if (!owned) continue;
    if (owned.member.user_id !== member.user_id) throw new Error('invoice ownership changed');
    let current = await stripe.invoices.retrieve(candidate.id);
    await resolveOwnedInvoice(db, stripe, config, current);
    if (current.status === 'draft') {
      await scope.beforeMutation?.();
      await stripe.invoices.update(current.id, { auto_advance: false });
      await scope.beforeMutation?.();
      current = await stripe.invoices.finalizeInvoice(current.id, { auto_advance: false });
    }
    if (['open', 'uncollectible'].includes(current.status ?? '')) {
      await scope.beforeMutation?.();
      await stripe.invoices.voidInvoice(current.id);
    } else if (!['paid', 'void'].includes(current.status ?? '')) {
      throw new Error('invoice cancellation is unresolved');
    }
  }
}
