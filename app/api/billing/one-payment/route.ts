import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { billingLive, onePaymentOffered } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { startOnePayment } from '@/lib/billing/one-payment';
import { ONE_PAYMENT_TERMS_VERSION } from '@/lib/billing/terms';

export const runtime = 'nodejs';
// Opens Stripe Checkout for the one-payment purchase. The route exists only
// while the server's switch offers that purchase: with the switch off it is a
// 404 before anything is read, and the monthly route beside it
// (../checkout/route.ts) is untouched either way.
export async function POST(request: Request) {
  if (!billingLive() || !onePaymentOffered()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = billingConfig(request.url);
    if (config.mode === 'live' && config.livePurchasesEnabled !== true) throw new Error('live purchases remain disabled');
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    // Pressing the button is the agreement, to the wording of this version.
    const body = await request.json().catch(() => null);
    if (body?.termsAccepted !== true || body?.termsVersion !== ONE_PAYMENT_TERMS_VERSION) {
      return Response.json({ error: 'Review the payment terms before continuing.' }, { status: 400 });
    }
    const db = serviceClient(), stripe = billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    // { url } for Stripe Checkout, or { settled: true } when a page this
    // account already paid on has just been confirmed.
    return Response.json(await startOnePayment(db, stripe, config, data.user.id, Date.now(), { version: body.termsVersion }));
  } catch {
    return Response.json({ error: 'Checkout could not be opened. Check your payment status before trying again.' }, { status: 503 });
  }
}
