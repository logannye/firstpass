import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/site/AuthShell';
import { buttonPrimary } from '@/components/site/buttons';
import { RenewingPurchase } from '@/app/dashboard/PlanActions';
import { annualReferralOffered } from '@/lib/billing/runtime';
import { inviteAvailable } from '@/lib/billing/referrals';
import { planFor } from '@/lib/billing/membership';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { referralCode } from '@/lib/site/referral-path';
import { freeAccountLead } from '@/lib/site/pricing-copy';
import { LEGAL } from '@/lib/site/legal';
import { saveForFree } from './actions';

export const metadata: Metadata = { title: 'Your annual referral', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
const linkStyle = 'font-semibold text-chrome underline underline-offset-4';

export default async function Invitation({ params, searchParams }: {
  params: Promise<{ code: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { code } = await params;
  const path = '/r/' + code;
  let open = false;
  if (annualReferralOffered() && referralCode(code)) {
    try { open = await inviteAvailable(serviceClient(), code); }
    catch { return <AuthShell title="We couldn’t check this invitation">
      <Link href={path} className={linkStyle}>Try again</Link>
    </AuthShell>; }
  }
  if (!open) return <AuthShell title="This referral offer is unavailable" lead="This link is invalid, enrollment is closed, or the ten referral places are taken.">
    <Link href="/" className={linkStyle}>Explore FirstPass</Link>
  </AuthShell>;

  const { data } = await (await createClient()).auth.getUser();
  const { error } = await searchParams;
  let mayPurchase = false;
  if (data.user) {
    try {
      const plan = await planFor(serviceClient(), data.user.id, Date.now(), true);
      mayPurchase = plan.offer === 'renewing' && (plan.canCheckout || plan.canResumeCheckout);
    } catch { return <AuthShell title="We couldn’t check your plan">
      <Link href={path} className={linkStyle}>Try again</Link>
    </AuthShell>; }
  }
  return <AuthShell title="Get $10 back on annual access" lead={`Pay US$${LEGAL.payments.annualUsd} for a year of FirstPass. If this is your first paid purchase and it qualifies, you receive $10 back and your classmate earns $20.`}
    footer={<Link href="/terms#annual-referrals" className={linkStyle}>Referral terms</Link>}>
    <p className="mb-5 text-sm leading-relaxed text-muted">You must be able to receive a US PayPal or Venmo payout. The first ten eligible annual purchases qualify. Opening or saving the invitation does not reserve a place. We send PayPal or Venmo payout instructions to your FirstPass email on the first Friday after the {LEGAL.payments.refundDays}-day refund period.</p>
    {!data.user ? <div className="space-y-4">
      <Link className={buttonPrimary} href={'/signup?next=' + encodeURIComponent(path)}>Create a free account</Link>
      <p className="text-muted">Already have an account? <Link className={linkStyle} href={'/login?next=' + encodeURIComponent(path)}>Sign in</Link></p>
      <p className="text-sm text-muted">{freeAccountLead} Annual access renews at US${LEGAL.payments.annualUsd} a year until you cancel.</p>
    </div> : <>
      {error && <p role="alert" className="mb-4 text-red-800">{error === 'ineligible'
        ? 'We could not apply this invitation. You may already have a referral or payment on your account, or this may be your own link.'
        : 'We could not save your invitation. Please try again.'}</p>}
      {mayPurchase ? <RenewingPurchase referralCode={code} /> : <p className="leading-relaxed text-muted">Your account cannot open a new annual checkout right now. <Link className={linkStyle} href="/dashboard#your-plan">View your plan</Link></p>}
      <form className="mt-6 border-t border-rule pt-5" action={saveForFree.bind(null, code)}>
        <p className="mb-2 text-sm leading-relaxed text-muted">Prefer to try the free plan first? By saving this invitation, you confirm that you can receive a US PayPal or Venmo payout.</p>
        <button type="submit" name="usEligible" value="yes" className={linkStyle}>Save my invitation and study for free</button>
      </form>
    </>}
  </AuthShell>;
}
