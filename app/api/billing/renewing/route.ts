import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { billingLive, renewingOffered } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { startRenewing } from '@/lib/billing/renewing';
import { RENEWING_TERMS_VERSION, renewingPlan } from '@/lib/billing/terms';

export const runtime = 'nodejs';
// Opens Stripe Checkout for a renewing plan: US$9 a month or US$89 a year,
// charged again each period until the buyer cancels. The route exists only
// while the server's switch offers the plans: with the switch off it is a 404
// before anything is read, and the two earlier purchase routes beside it
// (../checkout/route.ts, ../one-payment/route.ts) are untouched either way.
export async function POST(request: Request) {
  if (!billingLive() || !renewingOffered()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = billingConfig(request.url);
    if (config.mode === 'live' && config.livePurchasesEnabled !== true) throw new Error('live purchases remain disabled');
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    // Pressing the button is the agreement, to the wording of this version
    // and for the plan the buyer chose. The server sets the price of each.
    const body = await request.json().catch(() => null);
    if (body?.termsAccepted !== true || body?.termsVersion !== RENEWING_TERMS_VERSION || !renewingPlan(body?.plan)) {
      return Response.json({ error: 'Review the payment terms before continuing.' }, { status: 400 });
    }
    const db = serviceClient(), stripe = billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    // { url } for Stripe Checkout, or { settled: true } when a page this
    // account already paid on has just been confirmed.
    return Response.json(await startRenewing(db, stripe, config, data.user.id, Date.now(), { version: body.termsVersion, plan: body.plan }));
  } catch {
    return Response.json({ error: 'Checkout could not be opened. Check your payment status before trying again.' }, { status: 503 });
  }
}
