import { serviceClient } from '@/lib/exam/db';
import { billingLive } from '@/lib/billing/runtime';
import { sandboxConfig, sandboxStripe } from '@/lib/billing/stripe';
import { boundedEventBody, verifiedEvent, handleBillingEvent } from '@/lib/billing/events';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!billingLive()) return new Response(null, { status: 404 });
  let config, stripe, event;
  try {
    config = sandboxConfig(request.url);
    stripe = sandboxStripe(config);
    event = verifiedEvent(stripe, config, await boundedEventBody(request), request.headers.get('stripe-signature'));
  } catch { return Response.json({ error: 'Invalid billing event.' }, { status: 400 }); }
  try {
    await handleBillingEvent(serviceClient(), stripe, config, event);
    return Response.json({ received: true });
  } catch { return Response.json({ error: 'Billing event could not be processed.' }, { status: 503 }); }
}
