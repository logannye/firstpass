import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { billingLive, serviceConfigured } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { checkOnePayment } from '@/lib/billing/one-payment';

export const runtime = 'nodejs';
// "Check payment status" for an account with a one-payment page whose outcome
// is not recorded yet. It asks Stripe about that page and confirms a payment
// already made; it never opens a page or takes a payment. It serves a purchase
// already begun, so it does not read the offer switch. An account with no such
// page gets { settled: false } and nothing is asked of Stripe.
export async function POST(request: Request) {
  if (!billingLive() || !serviceConfigured()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = billingConfig(request.url);
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    const db = serviceClient(), stripe = billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    return Response.json(await checkOnePayment(db, stripe, config, data.user.id));
  } catch {
    return Response.json({ error: 'Your payment could not be confirmed yet. You have not been charged again. Please try again in a few minutes.' }, { status: 503 });
  }
}
