import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { billingLive } from '@/lib/billing/runtime';
import { sameOrigin, sandboxConfig, sandboxStripe } from '@/lib/billing/stripe';
import { startCheckout } from '@/lib/billing/checkout';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!billingLive()) return new Response(null, { status: 404 });
  if (!sameOrigin(request)) return Response.json({ error: 'Request unavailable.' }, { status: 403 });
  try {
    const config = sandboxConfig(request.url);
    const auth = await createClient();
    const { data } = await auth.auth.getUser();
    if (!data.user) return Response.json({ error: 'Sign in to continue.' }, { status: 401 });
    return Response.json(await startCheckout(serviceClient(), sandboxStripe(config), config, data.user.id));
  } catch {
    return Response.json({ error: 'Checkout is not available. No new purchase was started.' }, { status: 503 });
  }
}
