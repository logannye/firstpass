import type Stripe from 'stripe';
import { membershipFor } from './membership.ts';
import { billingLive, serviceConfigured } from './runtime.ts';
import { rpcRow, billingConfig, billingStripe, assertBillingBinding } from './stripe.ts';
import { stopBilling, stopOwnedProviderBilling } from './stop.ts';
import { closeOnePaymentForDeletion } from './one-payment.ts';

// Marking the account first serializes deletion against Checkout/setup. No
// provider failure is allowed to fall through to the irreversible auth delete.
export async function prepareBillingDeletion(db: any, userId: string, requestUrl: string,
  env: Record<string, string | undefined> = process.env, provider?: Stripe): Promise<void> {
  let member: any;
  try { member = await membershipFor(db, userId); }
  catch (error) {
    if (!billingLive(env) && !serviceConfigured(env) && ['42P01', 'PGRST205'].includes((error as { code?: string }).code ?? '')) return;
    throw error;
  }
  let config, stripe;
  // A linked Managed Checkout can still create/charge a subscription after
  // its local lease expires. Settle it under the stop barrier before deletion.
  if (member?.checkout_flow === 'managed' && member.checkout_managed_terms && !member.checkout_setup_started_at) {
    config = billingConfig(requestUrl, env); stripe = provider ?? billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    await stopBilling(db, stripe, config, userId);
  }
  const row = await rpcRow(db, 'mark_billing_deleting', { p_user_id: userId });
  if (!row.stripe_customer_id) return;
  if (!config || !stripe) {
    config = billingConfig(requestUrl, env); stripe = provider ?? billingStripe(config);
    await assertBillingBinding(db, stripe, config);
  }
  await stopOwnedProviderBilling(db, stripe, config, row);
  await closeOnePaymentForDeletion(db, stripe, row);
}
