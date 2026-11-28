'use server';

import { redirect } from 'next/navigation';
import { annualReferralOffered } from '@/lib/billing/runtime';
import { inviteAvailable, inviteFor } from '@/lib/billing/referrals';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { requestOrigin } from '@/lib/site/auth';

export type ShareState = { link?: string; error?: string };

export async function createInvite(_previous: ShareState, form: FormData): Promise<ShareState> {
  if (!annualReferralOffered()) return { error: 'The referral offer is closed.' };
  if (form.get('usEligible') !== 'yes') return { error: 'Confirm US payout eligibility to get your referral link.' };
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) redirect('/login?next=/refer');
  try {
    const db = serviceClient();
    const code = await inviteFor(db, data.user.id);
    if (!await inviteAvailable(db, code)) return { error: 'All ten referral places are taken.' };
    return { link: new URL('/r/' + code, await requestOrigin()).href };
  } catch {
    return { error: 'Your referral link could not be loaded. Please try again.' };
  }
}
