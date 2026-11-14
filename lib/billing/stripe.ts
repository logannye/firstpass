import Stripe from 'stripe';
import { billingLive } from './runtime.ts';
import { PRICE_USD } from './terms.ts';

export type SandboxConfig = { origin: string; key: string; priceId: string; webhookSecret: string; portalConfigurationId: string };

// This draft deliberately cannot call Stripe from production or a remote
// deployment. Enabling the offer switch alone never enables real charging.
function configuration(requestUrl: string, env: Record<string, string | undefined>, requireLive: boolean): SandboxConfig {
  if ((requireLive && !billingLive(env)) || env.NODE_ENV === 'production') throw new Error('billing sandbox unavailable');
  const origin = new URL(env.BILLING_TEST_ORIGIN ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) ||
      !['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash || new URL(requestUrl).origin !== origin.origin ||
      !env.STRIPE_SECRET_KEY?.startsWith('sk_test_') || (requireLive && !env.STRIPE_PRICE_ID?.startsWith('price_'))) {
    throw new Error('billing sandbox unavailable');
  }
  return { origin: origin.origin, key: env.STRIPE_SECRET_KEY, priceId: env.STRIPE_PRICE_ID ?? '',
    webhookSecret: env.STRIPE_WEBHOOK_SECRET ?? '', portalConfigurationId: env.STRIPE_PORTAL_CONFIGURATION_ID ?? '' };
}

export function sandboxConfig(requestUrl: string, env: Record<string, string | undefined> = process.env): SandboxConfig {
  return configuration(requestUrl, env, true);
}

// Turning offers off must not strand an existing sandbox subscription. This
// narrower entry point is used only to stop billing before account deletion.
export function sandboxCleanupConfig(requestUrl: string, env: Record<string, string | undefined> = process.env): SandboxConfig {
  return configuration(requestUrl, env, false);
}

export function sandboxStripe(config: SandboxConfig): Stripe {
  return new Stripe(config.key, { apiVersion: '2026-10-28.endive', maxNetworkRetries: 1, timeout: 20_000 });
}

export function sameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin;
}

export function objectId(value: string | { id: string } | null | undefined): string | null {
  return typeof value === 'string' ? value : value?.id ?? null;
}

export async function verifiedPrice(stripe: Stripe, config: SandboxConfig): Promise<void> {
  const price = await stripe.prices.retrieve(config.priceId);
  if (price.livemode || !price.active || price.currency !== 'usd' || price.unit_amount !== PRICE_USD * 100 ||
      price.type !== 'recurring' || price.recurring?.interval !== 'month' || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== 'licensed' || price.billing_scheme !== 'per_unit') {
    throw new Error('unexpected billing price');
  }
}

export async function rpcRow(db: any, name: string, args: Record<string, unknown>): Promise<any> {
  const { data, error } = await db.rpc(name, args);
  if (error || !data) throw error ?? new Error('billing write failed');
  return data;
}
