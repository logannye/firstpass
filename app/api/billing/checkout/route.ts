import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { billingLive } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { startCheckout } from '@/lib/billing/checkout';
import { startManagedCheckout } from '@/lib/billing/managed-checkout';
import { PAYMENT_MANDATE_VERSION } from '@/lib/billing/terms';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!billingLive()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = billingConfig(request.url);
    if (config.mode === 'live' && (config.integration !== 'managed_payments' || config.livePurchasesEnabled !== true)) throw new Error('live purchases remain disabled');
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    let consent: { version: string; payments: number } | undefined;
    if (config.integration === 'managed_payments') {
      const body = await request.json().catch(() => null);
      if (body?.termsAccepted !== true || body?.mandateVersion !== PAYMENT_MANDATE_VERSION ||
          !Number.isInteger(body?.paymentsLeft) || body.paymentsLeft < 1 || body.paymentsLeft > 4) {
        return Response.json({ error: 'Review and accept the payment plan before continuing.' }, { status: 400 });
      }
      consent = { version: body.mandateVersion, payments: body.paymentsLeft };
    }
    const db = serviceClient(), stripe = billingStripe(config);
    await assertBillingBinding(db, stripe, config);
    const result = config.integration === 'managed_payments'
      ? await startManagedCheckout(db, stripe, config, data.user.id, Date.now(), consent)
      : await startCheckout(db, stripe, config, data.user.id);
    return Response.json(result);
  } catch {
    return Response.json({ error: 'Checkout could not be opened. Check your payment status before trying again.' }, { status: 503 });
  }
}
