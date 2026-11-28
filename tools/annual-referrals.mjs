// An accounting tool only: no command sends money. With no arguments it
// lists referral obligations without outputting contact details.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
export function referralCommand(args) {
  if (!args.length || (args.length === 1 && args[0] === 'list')) return ['list_annual_referrals', {}];
  const [op, key, value] = args;
  if (!UUID.test(key ?? '')) throw new Error('A referral or payout UUID is required.');
  if (op === 'review' && args.length === 2) return ['review_annual_referral', { p_referral: key }];
  if (op === 'show' && args.length === 2) return ['annual_referral_payout_detail', { p_payout: key }];
  if (op === 'begin' && args.length === 3 && ['buyer', 'referrer'].includes(value))
    return ['begin_annual_referral_payout', { p_referral: key, p_recipient: value }];
  if (op === 'decline' && args.length === 3 && ['payout_ineligible', 'self_referral', 'abuse'].includes(value))
    return ['decline_annual_referral', { p_referral: key, p_reason: value }];
  if (op === 'record' && args.length === 3 && value.length >= 1 && value.length <= 160 && value === value.trim())
    return ['record_annual_referral_payout', { p_payout: key, p_reference: value }];
  throw new Error('Use list, review <referral>, begin <referral> buyer|referrer, show <payout>, record <payout> <individual-transfer-id>, or decline <referral> payout_ineligible|self_referral|abuse.');
}

export async function runReferralCommand(args, env = process.env) {
  const [name, params] = referralCommand(args);
  const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Set the database URL and service credential for the authorized environment.');
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc(name, params);
  if (error) {
    // Never emit PostgREST bodies: they may contain personal details.
    throw new Error('Operation refused or unavailable. Inspect the list and existing payout before any retry.');
  }
  if (name === 'annual_referral_payout_detail' && !data?.length) throw new Error('No such payout.');
  return data;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await runReferralCommand(process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
