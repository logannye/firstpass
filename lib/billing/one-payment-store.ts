// Reads of the one-payment purchase record (billing_one_payment_purchases).
// Every write goes through a database function; see
// supabase/migrations/20261115010000_billing_one_payment.sql.

export type OnePaymentPurchase = {
  attempt: string; user_id: string;
  status: 'open' | 'paid' | 'refunded' | 'disputed' | 'expired' | 'failed';
  // What the buyer agreed to, fixed when the attempt was opened.
  terms_version: string; amount_cents: number; access_days: number; price_id: string;
  session_id: string | null; payment_intent_id: string | null; charge_id: string | null;
  consented_at: string; expires_at: string;
  paid_at: string | null; access_until: string | null; reversed_at: string | null;
  // A finished Checkout whose payment has not settled yet.
  pending_since?: string | null;
};

const TABLE = 'billing_one_payment_purchases';

// This code can be deployed before its migration is applied. Until the table
// exists no one-payment purchase can exist either, so a missing table reads as
// "none" and every path that was there before behaves as it did.
function none(error: { code?: string } | null): boolean {
  return ['42P01', 'PGRST205'].includes(error?.code ?? '');
}

async function one(query: PromiseLike<{ data: OnePaymentPurchase | null; error: { code?: string } | null }>): Promise<OnePaymentPurchase | null> {
  const { data, error } = await query;
  if (error) { if (none(error)) return null; throw error; }
  return data ?? null;
}

// An account has at most one attempt open (a unique index holds that).
export function openOnePaymentAttempt(db: any, userId: string): Promise<OnePaymentPurchase | null> {
  return one(db.from(TABLE).select('*').eq('user_id', userId).eq('status', 'open').maybeSingle());
}

export function onePaymentByAttempt(db: any, attempt: string): Promise<OnePaymentPurchase | null> {
  return one(db.from(TABLE).select('*').eq('attempt', attempt).maybeSingle());
}

export function onePaymentByPaymentIntent(db: any, paymentIntentId: string): Promise<OnePaymentPurchase | null> {
  return one(db.from(TABLE).select('*').eq('payment_intent_id', paymentIntentId).maybeSingle());
}
