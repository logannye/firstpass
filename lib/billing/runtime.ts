// Server setting only. Leaving it unset preserves today's free access and
// avoids reading billing tables before their migration has been applied.
export function billingLive(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_LIVE === '1';
}

// Servicing existing purchases must survive a pause in new offers.
export function serviceConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_PROVIDER_MODE === 'test' || env.BILLING_PROVIDER_MODE === 'live';
}
