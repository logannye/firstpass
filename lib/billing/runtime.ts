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

// Servicing existing purchases must survive a pause in new offers.
export function serviceConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_PROVIDER_MODE === 'test' || env.BILLING_PROVIDER_MODE === 'live';
}
