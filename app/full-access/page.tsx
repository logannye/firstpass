import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { FullAccessPurchase, OnePaymentPurchase, RenewingPurchase } from '@/app/dashboard/PlanActions';
import { planFor } from '@/lib/billing/membership';
import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { serviceClient } from '@/lib/exam/db';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Full access', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Where every "Get full access" on the site leads: one screen, one button,
// then Stripe. Whoever arrives is sent to the step they are actually on.
//   - No account yet: create one, and come straight back here.
//   - Can buy, or opened Stripe's page and stepped back: the purchase.
//   - Anything else (already has full access, a payment that is waiting or
//     needs attention): the dashboard, which says which and what to do.
// It is not in the proxy's protected list on purpose. That list sends a
// visitor to sign in, and a visitor who has just chosen full access almost
// never has an account to sign in to.
//
// While new purchases are switched off the page does not exist, as /pricing
// does not. An account can still arrive then, from a dashboard drawn before
// the switch or straight from signing up to buy, and it gets its dashboard
// rather than a missing page.
const PURCHASE_PATH = '/full-access';

export default async function FullAccess() {
  const offered = billingOffersLive();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!offered) {
    if (data.user) redirect('/dashboard');
    notFound();
  }
  if (!data.user) redirect(`/signup?next=${PURCHASE_PATH}`);

  let plan: Awaited<ReturnType<typeof planFor>> | null = null;
  try {
    plan = await planFor(serviceClient(), data.user.id, Date.now(), billingLive());
  } catch {
    console.error('full access: plan unavailable');
  }
  if (!plan || !(plan.canCheckout || plan.canResumeCheckout)) redirect('/dashboard#your-plan');

  return (
    <AuthShell
      title="Full access"
      lead={plan.offer === 'renewing'
        ? 'Practice beyond the free weekly allowance. Rehearse the eight-hour Step 1 exam and review your performance by block and subject.'
        : 'The full exam day and its report, and study blocks without the weekly allowance.'}
      footer={<>Not today? <Link href="/dashboard" className="font-semibold text-chrome underline-offset-4 hover:underline">Back to your dashboard</Link></>}
    >
      {/* The plan says which purchase this account is offered: a renewing
          plan or one payment while the server's switch for it is on, unless a
          monthly purchase of its own is under way (planFor). */}
      {plan.offer === 'renewing' ? <RenewingPurchase />
        : plan.offer === 'one_payment' ? <OnePaymentPurchase /> : <FullAccessPurchase paymentsLeft={plan.paymentsLeft} />}
    </AuthShell>
  );
}
