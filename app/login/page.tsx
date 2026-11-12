import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { Notice } from '@/components/site/FormControls';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/site/auth';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Sign in', alternates: { canonical: '/login' } };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string; next?: string }>;
}) {
  const { error, notice, next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(next);

  return (
    <AuthShell
      title="Sign in"
      footer={<>New to firstpass? <Link href="/signup" className="font-semibold text-chrome underline-offset-4 hover:underline">Create account</Link></>}
    >
      {error === 'link' && (
        <div className="mb-5">
          <Notice tone="info">
            That link has already been used or has expired. Sign in with your password, or{' '}
            <Link href="/forgot-password" className="font-semibold text-chrome underline">reset it</Link> to get a new link.
          </Notice>
        </div>
      )}
      {notice === 'confirm' && (
        <div className="mb-5">
          <Notice tone="info">
            Sign in to continue. If you just confirmed your email, your account is ready.
          </Notice>
        </div>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
