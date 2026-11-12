import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { createClient } from '@/lib/supabase/server';
import { setPassword } from './actions';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } };

export default async function SetPassword({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // proxy.ts lets a request through on a token whose signature is good, and a
  // token outlives a deleted account by up to an hour. This asks the sign-in
  // service, so it is where such a session is turned away.
  if (!data.user) redirect('/login');

  return (
    <AuthShell
      title="Choose a new password"
      lead={<>For <strong className="font-semibold text-ink">{data.user?.email}</strong>.</>}
      footer={<Link href="/dashboard" className="font-semibold text-chrome underline-offset-4 hover:underline">Back to your dashboard</Link>}
    >
      <form action={setPassword} className="space-y-5">
        {error && (
          <Notice>
            {error === 'short' ? (
              'Use at least 12 characters.'
            ) : (
              <>
                Your password could not be changed. <Link href="/forgot-password" className="font-semibold underline">Request a new link</Link> and try again.
              </>
            )}
          </Notice>
        )}
        <PasswordField label="New password" required minLength={12} autoComplete="new-password" hint="At least 12 characters." autoFocus />
        <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
      </form>
    </AuthShell>
  );
}
