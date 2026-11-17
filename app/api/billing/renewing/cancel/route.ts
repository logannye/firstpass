import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { serviceConfigured } from '@/lib/billing/runtime';
import { sameOrigin, billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { cancelRenewing } from '@/lib/billing/renewing';

export const runtime = 'nodejs';
// "Cancel renewal" on the dashboard: the plan is not charged again, and the
// access already paid for runs to the end of its period. Like stopping the
// earlier monthly purchase (../../cancel/route.ts) it stays available with
// every sales switch off, so a buyer can always cancel online.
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
    return Response.json(await cancelRenewing(db, stripe, config, data.user.id));
  } catch {
    return Response.json({ error: 'We could not confirm that your renewal is cancelled. Please retry or contact support.' }, { status: 503 });
  }
}
