import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { annualReferralOffered } from '@/lib/billing/runtime';
import { createClient } from '@/lib/supabase/server';
import { LEGAL } from '@/lib/site/legal';
import { ShareInvite } from './ShareInvite';

export const metadata: Metadata = { title: 'Refer a classmate', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function Refer() {
  if (!annualReferralOffered()) return <AuthShell title="Annual referrals are closed">
    <Link href="/dashboard" className="font-semibold text-chrome underline">Go to your dashboard</Link>
  </AuthShell>;
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) redirect('/login?next=/refer');
  return <AuthShell title="Give $10. Earn $20." lead="Invite a classmate to FirstPass. If their first purchase is an eligible annual plan, they get $10 back and you earn $20."
    footer={<Link href="/dashboard" className="font-semibold text-chrome underline">Back to your dashboard</Link>}>
    <ShareInvite />
    <p className="mt-5 text-sm leading-relaxed text-muted">Free, founding and paid members can refer. Tell your classmate you earn a reward. The first ten eligible annual purchases qualify across FirstPass. Sharing a link does not hold a place.</p>
    <p className="mt-3 text-sm leading-relaxed text-muted">You must be able to receive a US PayPal or Venmo payout. We send payout instructions to each person’s FirstPass email for PayPal or Venmo on the first Friday after the {LEGAL.payments.refundDays}-day refund period. <Link href="/terms#annual-referrals" className="font-semibold text-chrome underline">Referral terms</Link></p>
  </AuthShell>;
}
