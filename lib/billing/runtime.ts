// Server setting only. Leaving it unset preserves today's free access and
// avoids reading billing tables before their migration has been applied.
export function billingLaunchAt(env: Record<string, string | undefined> = process.env): number | null {
  const value = env.BILLING_LAUNCH_AT;
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const instant = Date.parse(value);
  const canonical = value.includes('.') ? value : value.slice(0, -1) + '.000Z';
  if (!Number.isFinite(instant) || new Date(instant).toISOString() !== canonical) return null;
  return instant;
}

export function billingLive(env: Record<string, string | undefined> = process.env, now = Date.now()): boolean {
  if (env.BILLING_LIVE !== '1') return false;
  const startsAt = billingLaunchAt(env);
  return startsAt !== null && Number.isFinite(now) && now >= startsAt;
}

// This release switch only admits new live Managed Payments purchases. It
// must not change earned access or disable servicing an existing purchase.
export function livePurchasesEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_LIVE_PURCHASES === '1';
}

export function billingOffersLive(env: Record<string, string | undefined> = process.env, now = Date.now()): boolean {
  return billingLive(env, now) && (env.BILLING_PROVIDER_MODE !== 'live' ||
    ((env.BILLING_INTEGRATION ?? 'managed_payments') === 'managed_payments' && livePurchasesEnabled(env)));
}

// Which purchase a NEW buyer is offered. Off by default: unset, the offer is
// the capped monthly purchase exactly as before. On needs both the switch and
// a one-time price, so a half-made setting falls back to the capped offer and
// never to a button that cannot open Checkout.
//
// It decides the offer only. Access already earned, and the servicing of a
// purchase already made (either kind: its webhooks, refunds and disputes), do
// not read it.
export type FullAccessOffer = 'capped' | 'one_payment' | 'renewing';
export function onePaymentPriceId(env: Record<string, string | undefined> = process.env): string | null {
  const value = env.STRIPE_ONE_PAYMENT_PRICE_ID ?? '';
  return /^price_[A-Za-z0-9_]+$/.test(value) ? value : null;
}
// The switch as it was set, before asking whether it can take effect. Only
// the preflight reads this by itself, to say when a switch has no usable price.
export function onePaymentSwitch(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_ONE_PAYMENT === '1';
}
export function onePaymentOffered(env: Record<string, string | undefined> = process.env): boolean {
  return onePaymentSwitch(env) && onePaymentPriceId(env) !== null && !renewingOffered(env) &&
    (env.BILLING_INTEGRATION ?? 'managed_payments') === 'managed_payments';
}

// The renewing plans: US$9 a month or US$99 a year, charged again each period
// until the buyer cancels (lib/billing/renewing.ts). Off by default. On needs
// the switch and BOTH recurring prices, two different ones, so a half-made
// setting falls back to whatever was offered before and never to a plan that
// cannot open Checkout. While it is on it is the one offer a new buyer sees:
// the one-payment switch may stay as it is and is not offered.
//
// Like the one-payment switch it decides the offer only. Access already
// earned and the servicing of a purchase already made (its renewals, its
// cancellation, refunds and disputes) do not read it.
export function renewingPriceIds(env: Record<string, string | undefined> = process.env): { monthly: string; annual: string } | null {
  const monthly = env.STRIPE_RENEWING_MONTHLY_PRICE_ID ?? '', annual = env.STRIPE_RENEWING_ANNUAL_99_PRICE_ID ?? '';
  const valid = (value: string) => /^price_[A-Za-z0-9_]+$/.test(value);
  return valid(monthly) && valid(annual) && monthly !== annual ? { monthly, annual } : null;
}
// The switch as it was set, before asking whether it can take effect. Only
// the preflight reads this by itself.
export function renewingSwitch(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_RENEWING === '1';
}
export function renewingOffered(env: Record<string, string | undefined> = process.env): boolean {
  return renewingSwitch(env) && renewingPriceIds(env) !== null &&
    (env.BILLING_INTEGRATION ?? 'managed_payments') === 'managed_payments';
}
export function fullAccessOffer(env: Record<string, string | undefined> = process.env): FullAccessOffer {
  return renewingOffered(env) ? 'renewing' : onePaymentOffered(env) ? 'one_payment' : 'capped';
}

// Servicing existing purchases must survive a pause in new offers.
export function serviceConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_PROVIDER_MODE === 'test' || env.BILLING_PROVIDER_MODE === 'live';
}

// A separate switch opens the ten-buyer pilot only while new annual
// subscriptions are actually on sale. Fulfillment survives closing enrollment.
export function annualReferralOffered(env: Record<string, string | undefined> = process.env, now = Date.now()): boolean {
  return env.BILLING_ANNUAL_REFERRALS === '1' && billingOffersLive(env, now) && renewingOffered(env);
}
