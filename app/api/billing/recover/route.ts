import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { serviceConfigured } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { recoverPayment } from '@/lib/billing/payment-status';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!serviceConfigured()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = billingConfig(request.url);
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    const db = serviceClient(), stripe = billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    return Response.json({ url: await recoverPayment(db, stripe, config, data.user.id) });
  } catch {
    return Response.json({ error: 'Payment recovery is unavailable. Try again or contact support.' }, { status: 503 });
  }
}
