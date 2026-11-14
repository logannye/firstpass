import type Stripe from 'stripe';
import { membershipFor } from './membership.ts';
import { billingLive } from './runtime.ts';
import { rpcRow, sandboxCleanupConfig, sandboxStripe } from './stripe.ts';

// Marking the account first serializes deletion against Checkout/setup. No
// provider failure is allowed to fall through to the irreversible auth delete.
export async function prepareBillingDeletion(db: any, userId: string, requestUrl: string,
  env: Record<string, string | undefined> = process.env, provider?: Stripe): Promise<void> {
  try { await membershipFor(db, userId); }
  catch (error) {
    if (!billingLive(env) && ['42P01', 'PGRST205'].includes((error as { code?: string }).code ?? '')) return;
    throw error;
  }
  const row = await rpcRow(db, 'mark_billing_deleting', { p_user_id: userId });
  if (!row.stripe_customer_id) return;
  const config = sandboxCleanupConfig(requestUrl, env);
  const stripe = provider ?? sandboxStripe(config);
  const customer = row.stripe_customer_id;
  for await (const session of stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })) {
    if (session.livemode) throw new Error('live checkout refused');
    await stripe.checkout.sessions.expire(session.id);
  }
  for await (const schedule of stripe.subscriptionSchedules.list({ customer, limit: 100 })) {
    if (schedule.livemode) throw new Error('live schedule refused');
    if (['active', 'not_started'].includes(schedule.status)) await stripe.subscriptionSchedules.cancel(schedule.id, { invoice_now: false, prorate: false });
  }
  for await (const sub of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
    if (sub.livemode) throw new Error('live subscription refused');
    if (!['canceled', 'incomplete_expired'].includes(sub.status)) await stripe.subscriptions.cancel(sub.id, { invoice_now: false, prorate: false });
  }
  // An uncollectible invoice can still be paid later. Close every payable
  // invoice, and prevent unfinished drafts from finalizing automatically.
  for await (const invoice of stripe.invoices.list({ customer, limit: 100 })) {
    if (invoice.livemode) throw new Error('live invoice refused');
    if (['open', 'uncollectible'].includes(invoice.status ?? '')) await stripe.invoices.voidInvoice(invoice.id);
    else if (invoice.status === 'draft') await stripe.invoices.update(invoice.id, { auto_advance: false });
  }
}
