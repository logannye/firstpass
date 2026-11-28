import type { serviceClient } from '../exam/db';
import { referralCode } from '../site/referral-path.ts';

type Database = ReturnType<typeof serviceClient>;

export async function inviteFor(db: Database, referrerId: string) {
  const { data, error } = await db.rpc('annual_referral_invite', { p_referrer: referrerId });
  if (error || !referralCode(data)) throw new Error('Referral link unavailable');
  return data;
}

export async function inviteAvailable(db: Database, code: string) {
  const { data, error } = await db.rpc('annual_referral_available', { p_code: code });
  if (error || typeof data !== 'boolean') throw new Error('Referral availability unavailable');
  return data;
}

export async function claimInvite(db: Database, buyerId: string, code: string) {
  const { data, error } = await db.rpc('claim_annual_referral', { p_buyer: buyerId, p_code: code });
  if (error || typeof data !== 'boolean') throw new Error('Referral claim unavailable');
  return data;
}
