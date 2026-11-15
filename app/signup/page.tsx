import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { signupLead } from '@/lib/site/pricing-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { safeNext } from '@/lib/site/auth';
import { createClient } from '@/lib/supabase/server';
import { SignupForm } from './SignupForm';

export const metadata: Metadata = { title: 'Create account', alternates: { canonical: '/signup' } };

// `?next=` is set by a page that needs an account first; today that is
// /full-access, for a visitor who chose the paid plan before signing up. The
// form carries it through, so making the account lands them where they were
// going instead of on the dashboard.
export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const onward = next !== '/dashboard';

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(next);

  return (
    <AuthShell
      title="Create your account"
      lead={next === '/full-access' && billingOffersLive() ? 'First your account. Payment for full access is the next step.' : signupLead(billingLive())}
      footer={<>Already have an account? <Link href={onward ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="font-semibold text-chrome underline-offset-4 hover:underline">Sign in</Link></>}
    >
      <SignupForm autoFocus next={onward ? next : undefined} />
    </AuthShell>
  );
}
