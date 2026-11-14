import type Stripe from 'stripe';
import { recoverManagedCheckout, settleManagedCheckoutForStop } from './managed-checkout.ts';
import { recoverSetup } from './checkout.ts';
import { membershipFor } from './membership.ts';
import { rpcRow, objectId, type BillingConfig } from './stripe.ts';
import { allWithinLimit, ownedMetadata, ownedSchedule, resolveOwnedSubscription, cleanupOwnedInvoices } from './ownership.ts';

// Called with either the durable stopping barrier or the deletion barrier set.
// Each remote operation is retryable, and no entitlement record is removed.
export async function stopOwnedProviderBilling(db: any, stripe: Stripe, config: BillingConfig, member: any): Promise<void> {
  if (!member.billing_stopping && !member.deleting) throw new Error('billing stop is not reserved');
  if (member.checkout_setup_pending || member.checkout_session_pending) throw new Error('billing setup outcome is unresolved');
  const beforeMutation = async () => {
    const current = await membershipFor(db, member.user_id);
    if (!current || current.checkout_attempt !== member.checkout_attempt ||
        !(member.deleting ? current.deleting : current.billing_stopping)) throw new Error('billing stop ownership changed');
  };
  const customer = member.stripe_customer_id;
  if (!customer) return;
  for (const session of await allWithinLimit(stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 }))) {
    if (!ownedMetadata(session.metadata, member)) continue;
    if (session.livemode !== (config.mode === 'live') || objectId(session.customer) !== customer) throw new Error('invalid owned checkout');
    await beforeMutation();
    await stripe.checkout.sessions.expire(session.id);
  }
  for (const schedule of await allWithinLimit(stripe.subscriptionSchedules.list({ customer, limit: 100 }))) {
    if (ownedSchedule(schedule, config, member) && ['active', 'not_started'].includes(schedule.status)) {
      await beforeMutation();
      await stripe.subscriptionSchedules.cancel(schedule.id, { invoice_now: false, prorate: false });
    }
  }
  for (const candidate of await allWithinLimit(stripe.subscriptions.list({ customer, status: 'all', limit: 100 }))) {
    const owned = await resolveOwnedSubscription(db, stripe, config, candidate);
    if (owned && !['canceled', 'incomplete_expired'].includes(owned.subscription.status)) {
      await beforeMutation();
      await stripe.subscriptions.cancel(candidate.id, { invoice_now: false, prorate: false });
    }
  }
  await cleanupOwnedInvoices(db, stripe, config, member, { beforeMutation });
}

export async function stopBilling(db: any, stripe: Stripe, config: BillingConfig, userId: string): Promise<{ stopped: true }> {
  let row = await rpcRow(db, 'mark_billing_stopping', { p_user_id: userId });
  if (row.checkout_flow === 'managed') row = await settleManagedCheckoutForStop(db, stripe, config, row);
  if (row.checkout_setup_pending) {
    if (row.checkout_flow === 'managed') await recoverManagedCheckout(db, stripe, config, row);
    else await recoverSetup(db, stripe, config, row);
    row = await membershipFor(db, userId);
    if (!row) throw new Error('billing membership disappeared');
  }
  await stopOwnedProviderBilling(db, stripe, config, row);
  await rpcRow(db, 'finish_billing_stop', { p_user_id: userId, p_attempt: row.checkout_attempt });
  return { stopped: true };
}
