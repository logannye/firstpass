'use server';

import { redirect } from 'next/navigation';
import { annualReferralOffered } from '@/lib/billing/runtime';
import { claimInvite } from '@/lib/billing/referrals';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { referralCode } from '@/lib/site/referral-path';

export async function saveForFree(code: string, form: FormData) {
  if (!annualReferralOffered() || !referralCode(code)) redirect('/refer');
  const path = '/r/' + code;
  if (form.get('usEligible') !== 'yes') redirect(path + '?error=ineligible');
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) redirect('/login?next=' + encodeURIComponent(path));
  let accepted = false;
  try { accepted = await claimInvite(serviceClient(), data.user.id, code); }
  catch { redirect(path + '?error=unavailable'); }
  if (!accepted) redirect(path + '?error=ineligible');
  redirect('/dashboard?notice=referral-saved');
}
