import type Stripe from 'stripe';
import { ONE_PAYMENT_USD, PRICE_USD, RENEWING_PLANS, type RenewingPlan } from './terms.ts';
import { MANAGED_PAYMENTS_TAX_CODE } from './managed-invoice.ts';
import { billingLaunchAt } from './runtime.ts';
import { verifiedOnePaymentPrice } from './one-payment.ts';
import { verifiedRenewingPrice } from './renewing.ts';

export type PreflightConfig = {
  mode: 'test' | 'live'; integration: 'standard' | 'managed_payments'; origin: string; key: string; priceId: string;
  webhookSecret: string; portalConfigurationId: string; accountId: string; launchAt?: string; livePurchasesEnabled?: boolean;
  // The one-payment purchase. Nothing is checked until one of these is set.
  onePaymentPriceId?: string | null; onePaymentSwitch?: boolean;
  // The renewing plans. Nothing is checked until one of these is set.
  renewingPrices?: { monthly: string; annual: string } | null; renewingSwitch?: boolean;
};
type Check = { name: string; status: 'pass' | 'fail' | 'manual' };
export type PreflightReport = {
  // This describes machine-verifiable configuration, never launch approval.
  passed: boolean; checks: Check[]; counts: { pass: number; fail: number; manual: number };
  launchState: 'unknown' | 'unconfigured' | 'mismatch' | 'scheduled' | 'active';
  livePurchaseRelease: 'not_applicable' | 'disabled' | 'enabled';
};

export const PREFLIGHT_API_VERSION = '2026-10-28.endive';
export const REQUIRED_BILLING_EVENTS = [
  'checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed',
  'invoice.created', 'invoice.updated', 'invoice.paid',
  'invoice.payment_failed', 'invoice.payment_action_required', 'invoice.finalization_failed',
  'invoice.voided', 'invoice.marked_uncollectible', 'charge.refunded', 'charge.dispute.created',
  'customer.subscription.updated', 'customer.subscription.deleted', 'radar.early_fraud_warning.created',
] as const;
export const MANAGED_BILLING_RPCS = ['link_billing_managed_checkout', 'prepare_billing_managed_checkout', 'abandon_billing_managed_checkout',
  'claim_billing_managed_cap', 'resolve_billing_managed_cap', 'claim_billing_cap_jobs', 'check_billing_cap_lease', 'mark_billing_cap_violation',
  'finish_billing_cap_job', 'record_billing_cap_worker_run', 'begin_billing_cap_monitor', 'finish_billing_cap_monitor',
  'assert_billing_purchase_health', 'billing_purchase_health', 'acknowledge_billing_alert'] as const;
export const REQUIRED_BILLING_RPCS = [
  'ensure_billing_membership', 'commit_billing_state', 'reserve_billing_checkout',
  'link_billing_provider', 'begin_billing_setup', 'mark_billing_deleting',
  'create_study_block_atomic', 'claim_billing_setup', 'resolve_billing_setup',
  'commit_billing_payment_status', 'record_billing_alert',
  'mark_billing_stopping', 'finish_billing_stop',
  'configure_billing_launch', 'ensure_billing_launch_membership',
] as const;

const check = (name: string, passed: boolean): Check => ({ name, status: passed ? 'pass' : 'fail' });
function report(checks: Check[], config: PreflightConfig, launchState: PreflightReport['launchState'] = 'unknown'): PreflightReport {
  // A GET cannot inspect every portal retention setting or retrieve an existing
  // endpoint's signing secret. Neither limitation is silently called a pass.
  checks.push({ name: 'portal_retention_settings', status: 'manual' },
    { name: 'webhook_secret_delivery', status: 'manual' },
    // Actor-specific approval rules can interrupt subscription cancellation
    // even when all resource permissions and GET probes succeed. Rehearse the
    // intended runtime credential under its reviewed account policy.
    { name: 'runtime_cancellation_approval_policy', status: 'manual' },
    { name: 'revenue_recovery_settings', status: 'manual' },
    { name: 'stop_and_resume_rehearsal', status: 'manual' },
    // Reconciliation and recovery remain operational requirements. Notification
    // setup and delivery are a separate owner-deferred release decision.
    { name: 'reconciliation_recovery_operations', status: 'manual' });
  if (config.integration === 'managed_payments') checks.push(
    { name: 'managed_payments_activation', status: 'manual' },
    { name: 'cap_recovery_runtime', status: 'manual' },
    { name: 'independent_cap_monitor', status: 'manual' },
    { name: 'monitor_capacity_rehearsal', status: 'manual' },
    { name: 'managed_payments_tax_currency_cap_rehearsal', status: 'manual' });
  if (config.mode === 'live' && config.integration === 'managed_payments') {
    // Report the switch without equating it to operational launch readiness.
    // It should remain off while the operator checks these read-only results.
    checks.push({ name: 'live_purchase_release_readiness', status: 'manual' });
  }
  const counts = { pass: 0, fail: 0, manual: 0 };
  for (const item of checks) counts[item.status]++;
  const livePurchaseRelease = config.mode !== 'live' || config.integration !== 'managed_payments'
    ? 'not_applicable' : config.livePurchasesEnabled === true ? 'enabled' : 'disabled';
  return { passed: counts.fail === 0, checks, counts, launchState, livePurchaseRelease };
}

function validConfig(config: PreflightConfig): boolean {
  try {
    const origin = new URL(config.origin);
    return ['test', 'live'].includes(config.mode) && ['standard', 'managed_payments'].includes(config.integration) && origin.origin === config.origin &&
      !origin.username && !origin.password &&
      (config.mode === 'live' ? origin.protocol === 'https:' : ['http:', 'https:'].includes(origin.protocol)) &&
      [ `sk_${config.mode}_`, `rk_${config.mode}_` ].some(prefix => config.key.startsWith(prefix)) && config.accountId.startsWith('acct_') &&
      config.priceId.startsWith('price_') && config.portalConfigurationId.startsWith('bpc_') &&
      config.webhookSecret.startsWith('whsec_') && billingLaunchAt({ BILLING_LAUNCH_AT: config.launchAt }) !== null;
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
  let productOk = false, productTaxOk = false;
  try {
    const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
    productOk = !!product && !product.deleted && product.active === true && product.livemode === live;
    if (product && !product.deleted) productTaxOk = (typeof product.tax_code === 'string' ? product.tax_code : product.tax_code?.id) === MANAGED_PAYMENTS_TAX_CODE;
  } catch { /* Missing/deleted/unreadable product is a failed check. */ }
  return [check('price', priceOk), check('product', productOk), ...(config.integration === 'managed_payments'
    ? [check('managed_price_tax_inclusive', price.tax_behavior === 'inclusive'), check('managed_product_tax_code', productTaxOk)] : [])];
}

async function inspectPortal(stripe: Stripe, config: PreflightConfig): Promise<Check> {
  try {
    const portal = await stripe.billingPortal.configurations.retrieve(config.portalConfigurationId);
    // Managed purchases use a finite cancel_at. Portal cancellation controls
    // can also expose reactivation, which removes that payment bound. Stopping
    // must go through FirstPass's ownership-checked cancellation endpoint.
    const cancel = portal.features.subscription_cancel;
    const cancellationOk = config.integration === 'managed_payments'
      ? cancel.enabled === false
      : cancel.enabled === true && cancel.mode === 'immediately' && cancel.proration_behavior === 'none';
    return check('portal', portal.id === config.portalConfigurationId && portal.livemode === (config.mode === 'live') &&
      portal.active === true && portal.is_default === false && cancellationOk &&
      portal.features.subscription_update.enabled === false && portal.features.subscription_pause.enabled === false &&
      portal.features.payment_method_update.enabled === true && portal.features.invoice_history.enabled === true);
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

async function inspectLaunch(db: any, config: PreflightConfig): Promise<{ check: Check; state: PreflightReport['launchState'] }> {
  try {
    const { data, error } = await db.from('billing_launch').select('starts_at').eq('id', true).maybeSingle();
    if (error || !data) return { check: check('launch_cutoff', false), state: 'unconfigured' };
    const actual = Date.parse(data.starts_at), expected = billingLaunchAt({ BILLING_LAUNCH_AT: config.launchAt });
    if (!Number.isFinite(actual) || expected === null || actual !== expected) return { check: check('launch_cutoff', false), state: 'mismatch' };
    return { check: check('launch_cutoff', true), state: actual > Date.now() ? 'scheduled' : 'active' };
  } catch { return { check: check('launch_cutoff', false), state: 'unconfigured' }; }
}

async function inspectSchema(db: any, config: PreflightConfig): Promise<Check> {
  try {
    const { data, error } = await db.rpc('billing_schema_health');
    return check('database_schema', !error && data?.memberships === true && data?.billing_events === true &&
      data?.billing_configuration === true && data?.billing_alerts === true && data?.payment_status === true && data?.billing_launch === true &&
      REQUIRED_BILLING_RPCS.every(name => data?.rpcs?.[name] === true) &&
      (config.integration !== 'managed_payments' || (data?.billing_managed_mandates === true && data?.managed_cap_alerts === true &&
        data?.billing_cap_jobs === true && data?.billing_cap_worker_health === true && data?.billing_cap_monitor_health === true && data?.billing_incident_review === true &&
        MANAGED_BILLING_RPCS.every(name => data?.rpcs?.[name] === true))));
  } catch { return check('database_schema', false); }
}

async function inspectRecovery(db: any, config: PreflightConfig): Promise<Check[]> {
  if (config.integration !== 'managed_payments') return [];
  try {
    const { data, error } = await db.rpc('billing_purchase_health');
    return [check('recovery_health', !error && data?.healthy === true)];
  } catch { return [check('recovery_health', false)]; }
}

export const ONE_PAYMENT_RPCS = ['reserve_billing_one_payment', 'link_billing_one_payment_customer', 'link_billing_one_payment_session',
  'settle_billing_one_payment', 'close_billing_one_payment', 'hold_billing_one_payment'] as const;

// The one-payment purchase (docs/BILLING.md, "One-payment purchase"). Nothing
// is read and the report is unchanged until a one-time price or the switch is
// set. A switch without a usable price fails here, because the site would
// otherwise keep the monthly offer without saying why. The price is held to
// the rule Checkout itself applies (verifiedOnePaymentPrice).
async function inspectOnePayment(stripe: Stripe, db: any, config: PreflightConfig): Promise<Check[]> {
  if (!config.onePaymentPriceId && config.onePaymentSwitch !== true) return [];
  let priceOk = false, schemaOk = false, wordingOk = false;
  if (config.onePaymentPriceId) {
    try { await verifiedOnePaymentPrice(stripe, config, config.onePaymentPriceId, ONE_PAYMENT_USD * 100); priceOk = true; }
    catch { /* A missing, unreadable or different price is a failed check. */ }
    // Stripe's Checkout page prints the product's name and description under
    // the price. A product that describes monthly payments would print them
    // under a single payment, so its wording must not mention a month.
    try {
      const price = await stripe.prices.retrieve(config.onePaymentPriceId, { expand: ['product'] });
      const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
      wordingOk = !!product && !product.deleted && !/month/i.test(`${product.name ?? ''} ${product.description ?? ''}`);
    } catch { /* An unreadable product is a failed check. */ }
  }
  try {
    const { data, error } = await db.rpc('billing_one_payment_schema_health');
    schemaOk = !error && data?.purchases === true && data?.unconfirmed_alert === true && ONE_PAYMENT_RPCS.every(name => data?.rpcs?.[name] === true);
  } catch { /* A database without the migration is a failed check. */ }
  return [check('one_payment_setting', !!config.onePaymentPriceId && config.integration === 'managed_payments'),
    check('one_payment_price', priceOk), check('one_payment_product_wording', wordingOk), check('one_payment_schema', schemaOk),
    // No read can show that a payment made through this configuration is
    // accepted, granted once and reversed by a refund. That takes a test-mode
    // purchase and refund: SANDBOX_TESTING.md, "One-payment purchase".
    { name: 'one_payment_purchase_and_refund_rehearsal', status: 'manual' }];
}

export const RENEWING_RPCS = ['reserve_billing_renewing', 'link_billing_renewing_customer', 'link_billing_renewing_session',
  'hold_billing_renewing', 'activate_billing_renewing', 'sync_billing_renewing', 'close_billing_renewing'] as const;

// The renewing plans (docs/BILLING.md, "Renewing plans"). Nothing is read and
// the report is unchanged until the two prices or the switch are set. A
// switch without both usable prices fails here, because the site would
// otherwise keep the earlier offer without saying why. Each price is held to
// the rule Checkout itself applies (verifiedRenewingPrice).
async function inspectRenewing(stripe: Stripe, db: any, config: PreflightConfig): Promise<Check[]> {
  if (!config.renewingPrices && config.renewingSwitch !== true) return [];
  const priceOk: Record<RenewingPlan, boolean> = { monthly: false, annual: false };
  let schemaOk = false;
  for (const plan of ['monthly', 'annual'] as const) {
    const id = config.renewingPrices?.[plan];
    if (!id) continue;
    try { await verifiedRenewingPrice(stripe, config, id, plan, RENEWING_PLANS[plan].usd * 100); priceOk[plan] = true; }
    catch { /* A missing, unreadable or different price is a failed check. */ }
  }
  try {
    const { data, error } = await db.rpc('billing_renewing_schema_health');
    schemaOk = !error && data?.subscriptions === true && data?.unconfirmed_alert === true && RENEWING_RPCS.every(name => data?.rpcs?.[name] === true);
  } catch { /* A database without the migration is a failed check. */ }
  return [check('renewing_setting', !!config.renewingPrices && config.integration === 'managed_payments'),
    check('renewing_monthly_price', priceOk.monthly), check('renewing_annual_price', priceOk.annual), check('renewing_schema', schemaOk),
    // Stripe's Checkout page prints the product's name and description under
    // the price, and Stripe sends the renewal emails. No read can show what a
    // buyer is shown, or that a first payment, a renewal, a cancellation and
    // a refund each do what the site says. That takes a test-mode purchase:
    // SANDBOX_TESTING.md, "Renewing plans".
    { name: 'renewing_product_wording', status: 'manual' },
    { name: 'renewing_purchase_renewal_cancel_and_refund_rehearsal', status: 'manual' }];
}

// Every provider call is GET/list. Database RPCs are read-only schema and
// purchase-health probes. No Checkout, portal session, event, membership or grant is
// created, and raw provider/SDK responses never enter the returned report.
export async function runBillingPreflight(stripe: Stripe, db: any, config: PreflightConfig): Promise<PreflightReport> {
  const checks = [check('configuration', validConfig(config))];
  if (checks[0].status === 'fail') return report(checks, config);
  let account: Stripe.Account;
  try { account = await stripe.accounts.retrieveCurrent(); }
  catch { return report([...checks, check('account_identity', false)], config); }
  checks.push(check('account_identity', account?.id === config.accountId));
  if (account?.id !== config.accountId) return report(checks, config);
  checks.push(check('account_ready', config.mode !== 'live' || (account.charges_enabled === true && account.details_submitted === true)));
  const capability = account.capabilities?.card_payments;
  checks.push(config.mode === 'live' && capability === undefined
    ? { name: 'card_payments', status: 'manual' }
    : check('card_payments', config.mode !== 'live' || capability === 'active'));
  const [price, portal, webhook, binding, schema, launch, recovery, onePayment, renewing] = await Promise.all([
    inspectPrice(stripe, config), inspectPortal(stripe, config), inspectWebhook(stripe, config),
    inspectBinding(db, config), inspectSchema(db, config), inspectLaunch(db, config), inspectRecovery(db, config),
    inspectOnePayment(stripe, db, config), inspectRenewing(stripe, db, config),
  ]);
  return report([...checks, ...price, portal, webhook, binding, schema, launch.check, ...recovery, ...onePayment, ...renewing], config, launch.state);
}
