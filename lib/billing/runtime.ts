// Server setting only. Leaving it unset preserves today's free access and
// avoids reading billing tables before their migration has been applied.
export function billingLive(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_LIVE === '1';
}
