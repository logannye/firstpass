// Reads of the renewing plan record (billing_renewing_subscriptions). Every
// write goes through a database function; see
// supabase/migrations/20261117010000_billing_renewing.sql.
import type { RenewingPlan } from './terms.ts';

export type RenewingSubscription = {
  attempt: string; user_id: string;
  // open: Checkout not finished. active: a subscription that has not ended.
  // ended: that subscription is over. expired, failed: never a subscription.
  status: 'open' | 'active' | 'ended' | 'expired' | 'failed';
  // What the buyer agreed to, fixed when the attempt was opened.
  plan: RenewingPlan; terms_version: string; amount_cents: number; price_id: string;
  session_id: string | null; subscription_id: string | null;
  consented_at: string; expires_at: string;
  // A finished Checkout whose first payment has not settled yet.
  pending_since?: string | null;
  started_at: string | null;
  // What Stripe last said of the subscription. Display and gating only.
  provider_status: string | null; current_period_end: string | null;
  // Set once the buyer has cancelled: the plan stops then and is not charged again.
  ends_at: string | null; ended_at: string | null;
};

const TABLE = 'billing_renewing_subscriptions';

// This code can be deployed before its migration is applied. Until the table
// exists no renewing plan can exist either, so a missing table reads as
// "none" and every path that was there before behaves as it did.
function none(error: { code?: string } | null): boolean {
  return ['42P01', 'PGRST205'].includes(error?.code ?? '');
}

async function one(query: PromiseLike<{ data: RenewingSubscription | null; error: { code?: string } | null }>): Promise<RenewingSubscription | null> {
  const { data, error } = await query;
  if (error) { if (none(error)) return null; throw error; }
  return data ?? null;
}

// An account has at most one attempt open or plan active (a unique index
// holds that), so each of these is at most one row.
export function openRenewingAttempt(db: any, userId: string): Promise<RenewingSubscription | null> {
  return one(db.from(TABLE).select('*').eq('user_id', userId).eq('status', 'open').maybeSingle());
}

export function activeRenewing(db: any, userId: string): Promise<RenewingSubscription | null> {
  return one(db.from(TABLE).select('*').eq('user_id', userId).eq('status', 'active').maybeSingle());
}

export function renewingByAttempt(db: any, attempt: string): Promise<RenewingSubscription | null> {
  return one(db.from(TABLE).select('*').eq('attempt', attempt).maybeSingle());
}

export function renewingBySubscription(db: any, subscriptionId: string): Promise<RenewingSubscription | null> {
  return one(db.from(TABLE).select('*').eq('subscription_id', subscriptionId).maybeSingle());
}
