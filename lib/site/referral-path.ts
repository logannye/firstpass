export const SIGNUP_REFERRAL_COOKIE = 'fp-signup-referral';

export function referralCode(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function signupReferralPath(next: unknown): string | null {
  if (typeof next !== 'string' || !next.startsWith('/r/')) return null;
  return referralCode(next.slice(3)) ? next : null;
}
