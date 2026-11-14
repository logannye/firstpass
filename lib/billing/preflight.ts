import type Stripe from 'stripe';
import { PRICE_USD } from './terms.ts';

export type PreflightConfig = {
  mode: 'test' | 'live'; origin: string; key: string; priceId: string;
  webhookSecret: string; portalConfigurationId: string; accountId: string;
};
type Check = { name: string; status: 'pass' | 'fail' | 'manual' };
export type PreflightReport = {
  // This describes machine-verifiable configuration, never launch approval.
  passed: boolean; checks: Check[]; counts: { pass: number; fail: number; manual: number };
};

export const PREFLIGHT_API_VERSION = '2026-10-28.endive';
export const REQUIRED_BILLING_EVENTS = [
  'checkout.session.completed', 'invoice.paid', 'charge.refunded',
  'charge.dispute.created', 'customer.subscription.deleted',
] as const;
export const REQUIRED_BILLING_RPCS = [
  'ensure_billing_membership', 'commit_billing_state', 'reserve_billing_checkout',
  'link_billing_provider', 'begin_billing_setup', 'mark_billing_deleting',
  'create_study_block_atomic', 'claim_billing_setup', 'resolve_billing_setup',
] as const;

const check = (name: string, passed: boolean): Check => ({ name, status: passed ? 'pass' : 'fail' });
function report(checks: Check[]): PreflightReport {
  // A GET cannot inspect every portal retention setting or retrieve an existing
  // endpoint's signing secret. Neither limitation is silently called a pass.
  checks.push({ name: 'portal_retention_settings', status: 'manual' },
    { name: 'webhook_secret_delivery', status: 'manual' });
  const counts = { pass: 0, fail: 0, manual: 0 };
  for (const item of checks) counts[item.status]++;
  return { passed: counts.fail === 0, checks, counts };
}

function validConfig(config: PreflightConfig): boolean {
  try {
    const origin = new URL(config.origin);
    return ['test', 'live'].includes(config.mode) && origin.origin === config.origin &&
      !origin.username && !origin.password &&
      (config.mode === 'live' ? origin.protocol === 'https:' : ['http:', 'https:'].includes(origin.protocol)) &&
      config.key.startsWith(`sk_${config.mode}_`) && config.accountId.startsWith('acct_') &&
      config.priceId.startsWith('price_') && config.portalConfigurationId.startsWith('bpc_') &&
      config.webhookSecret.startsWith('whsec_');
  } catch { return false; }
}

async function inspectPrice(stripe: Stripe, config: PreflightConfig): Promise<Check[]> {
  let price: Stripe.Price;
  const live = config.mode === 'live';
  try { price = await stripe.prices.retrieve(config.priceId, { expand: ['product'] }); }
  catch { return [check('price', false), check('product', false)]; }
  const priceOk = !!price && price.id === config.priceId && price.livemode === live && price.active === true &&
    price.currency === 'usd' && price.unit_amount === PRICE_USD * 100 && price.type === 'recurring' &&
    price.recurring?.interval === 'month' && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === 'licensed' && price.billing_scheme === 'per_unit';
  let productOk = false;
  try {
    const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
    productOk = !!product && !product.deleted && product.active === true && product.livemode === live;
  } catch { /* Missing/deleted/unreadable product is a failed check. */ }
  return [check('price', priceOk), check('product', productOk)];
}

async function inspectPortal(stripe: Stripe, config: PreflightConfig): Promise<Check> {
  try {
    const portal = await stripe.billingPortal.configurations.retrieve(config.portalConfigurationId);
    return check('portal', portal.id === config.portalConfigurationId && portal.livemode === (config.mode === 'live') &&
      portal.active === true && portal.is_default === false && portal.features.subscription_cancel.enabled === true &&
      portal.features.subscription_cancel.mode === 'immediately' && portal.features.subscription_cancel.proration_behavior === 'none' &&
      portal.features.subscription_update.enabled === false && portal.features.subscription_pause.enabled === false);
  } catch { return check('portal', false); }
}

async function inspectWebhook(stripe: Stripe, config: PreflightConfig): Promise<Check> {
  try {
    const matching: Stripe.WebhookEndpoint[] = [];
    let inspected = 0;
    for await (const endpoint of stripe.webhookEndpoints.list({ limit: 100 })) {
      if (++inspected > 1000) return check('webhook', false);
      if (endpoint.url === `${config.origin}/billing/events` && endpoint.status === 'enabled') matching.push(endpoint);
    }
    // Multiple enabled destinations at this URL leave the signing-secret
    // association ambiguous. A disabled historical endpoint is harmless.
    const endpoint = matching.length === 1 ? matching[0] : null;
    return check('webhook', !!endpoint && endpoint.livemode === (config.mode === 'live') &&
      endpoint.api_version === PREFLIGHT_API_VERSION &&
      (endpoint.enabled_events.includes('*') || REQUIRED_BILLING_EVENTS.every(name => endpoint.enabled_events.includes(name))));
  } catch { return check('webhook', false); }
}

async function inspectBinding(db: any, config: PreflightConfig): Promise<Check> {
  try {
    const { data, error } = await db.from('billing_configuration').select('mode,stripe_account_id').eq('id', true).maybeSingle();
    return check('database_binding', !error && data?.mode === config.mode && data?.stripe_account_id === config.accountId);
  } catch { return check('database_binding', false); }
}

async function inspectSchema(db: any): Promise<Check> {
  try {
    const { data, error } = await db.rpc('billing_schema_health');
    return check('database_schema', !error && data?.memberships === true && data?.billing_events === true &&
      data?.billing_configuration === true && REQUIRED_BILLING_RPCS.every(name => data?.rpcs?.[name] === true));
  } catch { return check('database_schema', false); }
}

// Every provider call is GET/list. The one database RPC is a read-only schema
// health probe. No Checkout, portal session, event, membership or grant is
// created, and raw provider/SDK responses never enter the returned report.
export async function runBillingPreflight(stripe: Stripe, db: any, config: PreflightConfig): Promise<PreflightReport> {
  const checks = [check('configuration', validConfig(config))];
  if (checks[0].status === 'fail') return report(checks);
  let account: Stripe.Account;
  try { account = await stripe.accounts.retrieveCurrent(); }
  catch { return report([...checks, check('account_identity', false)]); }
  checks.push(check('account_identity', account?.id === config.accountId));
  if (account?.id !== config.accountId) return report(checks);
  checks.push(check('account_ready', config.mode !== 'live' || (account.charges_enabled === true && account.details_submitted === true)));
  const capability = account.capabilities?.card_payments;
  checks.push(config.mode === 'live' && capability === undefined
    ? { name: 'card_payments', status: 'manual' }
    : check('card_payments', config.mode !== 'live' || capability === 'active'));
  const [price, portal, webhook, binding, schema] = await Promise.all([
    inspectPrice(stripe, config), inspectPortal(stripe, config), inspectWebhook(stripe, config),
    inspectBinding(db, config), inspectSchema(db),
  ]);
  return report([...checks, ...price, portal, webhook, binding, schema]);
}
