import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { Notice } from '@/components/site/FormControls';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/site/auth';
import { LINK_LASTS, RESET_EMAIL_HAS_CODE } from '@/lib/site/reset';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Sign in', alternates: { canonical: '/login' } };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(next);

  return (
    <AuthShell
      title="Sign in"
      // A visitor sent here on the way somewhere keeps that destination if
      // it turns out they need an account first.
      footer={<>New to firstpass? <Link href={next === '/dashboard' ? '/signup' : `/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-chrome underline-offset-4 hover:underline">Create account</Link></>}
    >
      {error === 'link' && (
        <div className="mb-5">
          {/* A reset link that /auth/callback could not use. While the email
              is Supabase's default (see lib/site/reset.ts), the usual reasons
              are that it was opened in a browser other than the one that
              asked, or more than LINK_LASTS after it was asked for. The route
              cannot tell which, and the second happens in the right browser
              too (after "Use a different email"), so the note gives every
              rule and blames none. */}
          <Notice tone="info">
            {RESET_EMAIL_HAS_CODE
              ? 'That link has expired or has already been used.'
              : `That link did not work. It works once, for ${LINK_LASTS}, and only in the browser where you asked for it.`}{' '}
            Sign in with your password, or{' '}
            <Link href="/forgot-password" className="font-semibold text-chrome underline">reset it</Link>{' '}
            {RESET_EMAIL_HAS_CODE ? 'to get a new code.' : 'from this browser to get a new link.'}
          </Notice>
        </div>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
