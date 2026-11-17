import Stripe from 'stripe';
import { billingLive, serviceConfigured, livePurchasesEnabled, onePaymentOffered, onePaymentPriceId, onePaymentSwitch,
  renewingOffered, renewingPriceIds, renewingSwitch } from './runtime.ts';
import { PRICE_USD } from './terms.ts';

export type BillingConfig = {
  mode: 'test' | 'live'; integration: 'standard' | 'managed_payments'; origin: string; key: string; accountId: string;
  priceId: string; webhookSecret: string; portalConfigurationId: string; launchAt?: string; livePurchasesEnabled?: boolean;
  // The one-payment purchase (lib/billing/one-payment.ts). Unset, nothing is
  // offered that way; a purchase already made that way is still serviced.
  // `onePaymentSwitch` is the switch as set, which the preflight reports on.
  onePaymentPriceId?: string | null; onePaymentOffered?: boolean; onePaymentSwitch?: boolean;
  // The renewing plans (lib/billing/renewing.ts), on the same three terms:
  // unset, nothing is offered that way and a plan already bought is serviced.
  renewingPrices?: { monthly: string; annual: string } | null; renewingOffered?: boolean; renewingSwitch?: boolean;
};
export type SandboxConfig = BillingConfig;
export const BILLING_API_VERSION = '2026-10-28.endive' as const;

// Servicing is independent of new offers. A separate, default-off release
// switch admits new live Managed Payments purchases; standard stays test-only.
export function billingConfig(requestUrl: string, env: Record<string, string | undefined> = process.env): BillingConfig {
  if (!serviceConfigured(env)) throw new Error('billing provider unavailable');
  const mode = env.BILLING_PROVIDER_MODE as 'test' | 'live';
  const integration = env.BILLING_INTEGRATION ?? 'managed_payments';
  if (integration !== 'standard' && integration !== 'managed_payments') throw new Error('unknown billing integration');
  const origin = new URL(env.BILLING_ORIGIN ?? '');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  const productionHost = origin.hostname === 'firstpassmd.com' || origin.hostname === 'www.firstpassmd.com';
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash ||
      new URL(requestUrl).origin !== origin.origin || !['http:', 'https:'].includes(origin.protocol) ||
      !new RegExp(`^(sk|rk)_${mode}_[A-Za-z0-9_]+$`).test(env.STRIPE_SECRET_KEY ?? '') ||
      !/^acct_[A-Za-z0-9_]+$/.test(env.STRIPE_ACCOUNT_ID ?? '')) throw new Error('billing configuration mismatch');
  if (mode === 'test' && (productionHost || env.VERCEL_ENV === 'production' ||
      (!local && (origin.protocol !== 'https:' || env.VERCEL_ENV !== 'preview')))) throw new Error('sandbox environment required');
  if (mode === 'live' && (origin.origin !== 'https://firstpassmd.com' ||
      env.NODE_ENV !== 'production' || env.VERCEL_ENV !== 'production')) throw new Error('production servicing environment required');
  return { mode, integration, origin: origin.origin, key: env.STRIPE_SECRET_KEY!, accountId: env.STRIPE_ACCOUNT_ID!, launchAt: env.BILLING_LAUNCH_AT,
    livePurchasesEnabled: livePurchasesEnabled(env),
    onePaymentPriceId: onePaymentPriceId(env), onePaymentOffered: onePaymentOffered(env), onePaymentSwitch: onePaymentSwitch(env),
    renewingPrices: renewingPriceIds(env), renewingOffered: renewingOffered(env), renewingSwitch: renewingSwitch(env),
    priceId: env.STRIPE_PRICE_ID ?? '', webhookSecret: env.STRIPE_WEBHOOK_SECRET ?? '',
    portalConfigurationId: env.STRIPE_PORTAL_CONFIGURATION_ID ?? '' };
}

export function sandboxConfig(requestUrl: string, env: Record<string, string | undefined> = process.env): BillingConfig {
  const config = billingConfig(requestUrl, env);
  if (!billingLive(env) || config.mode !== 'test' || !config.priceId.startsWith('price_')) throw new Error('sandbox offer unavailable');
  return config;
}
export const sandboxCleanupConfig = billingConfig;
export function billingStripe(config: BillingConfig): Stripe {
  return new Stripe(config.key, { apiVersion: BILLING_API_VERSION, maxNetworkRetries: 1, timeout: 20_000 });
}
export const sandboxStripe = billingStripe;

// Never let a test credential operate against a production ledger or another
// Stripe account. The application binding RPC cannot rebind an existing row.
export async function assertBillingBinding(db: any, stripe: Stripe, config: BillingConfig): Promise<void> {
  const { data, error } = await db.from('billing_configuration').select('mode,stripe_account_id').eq('id', true).maybeSingle();
  if (error || data?.mode !== config.mode || data?.stripe_account_id !== config.accountId) throw new Error('billing database binding mismatch');
  const account = await stripe.accounts.retrieveCurrent();
  if (account.id !== config.accountId) throw new Error('billing provider account mismatch');
}

export function sameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin;
}

export function objectId(value: string | { id: string } | null | undefined): string | null {
  return typeof value === 'string' ? value : value?.id ?? null;
}

export async function verifiedPrice(stripe: Stripe, config: SandboxConfig, requireActive = true): Promise<void> {
  const price = await stripe.prices.retrieve(config.priceId);
  if (price.livemode !== (config.mode === 'live') || (requireActive && !price.active) || price.currency !== 'usd' || price.unit_amount !== PRICE_USD * 100 ||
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
