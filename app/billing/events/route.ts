import { serviceClient } from '@/lib/exam/db';
import { serviceConfigured } from '@/lib/billing/runtime';
import { billingConfig, billingStripe, assertBillingBinding } from '@/lib/billing/stripe';
import { boundedEventBody, verifiedEvent, handleBillingEvent } from '@/lib/billing/events';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!serviceConfigured()) return new Response(null, { status: 404 });
  let config, stripe, event;
  try {
    config = billingConfig(request.url);
    stripe = billingStripe(config);
    event = verifiedEvent(stripe, config, await boundedEventBody(request), request.headers.get('stripe-signature'));
  } catch { return Response.json({ error: 'Invalid billing event.' }, { status: 400 }); }
  try {
    const db = serviceClient();
    await assertBillingBinding(db, stripe, config);
    await handleBillingEvent(db, stripe, config, event);
    return Response.json({ received: true });
  } catch { return Response.json({ error: 'Billing event could not be processed.' }, { status: 503 }); }
}
