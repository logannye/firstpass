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

// Servicing existing purchases must survive a pause in new offers.
export function serviceConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_PROVIDER_MODE === 'test' || env.BILLING_PROVIDER_MODE === 'live';
}
