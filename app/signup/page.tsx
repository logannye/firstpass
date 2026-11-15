import { billingLive } from '@/lib/billing/runtime';
import { signupLead } from '@/lib/site/pricing-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { createClient } from '@/lib/supabase/server';
import { SignupForm } from './SignupForm';

export const metadata: Metadata = { title: 'Create account', alternates: { canonical: '/signup' } };

export default async function Signup() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect('/dashboard');

  return (
    <AuthShell
      title="Create your account"
      lead={signupLead(billingLive())}
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-chrome underline-offset-4 hover:underline">Sign in</Link></>}
    >
      <SignupForm autoFocus />
    </AuthShell>
  );
}
