import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD } from '@/lib/site/password';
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
        {/* Not shown and not read by the server: it tells the browser's
            password manager whose password this is, so the saved login is
            updated. */}
        <input hidden readOnly type="text" name="username" autoComplete="username" value={data.user.email ?? ''} />
        {error && (
          <Notice>
            {error === 'short' ? (
              `Use at least ${MIN_PASSWORD} characters.`
            ) : error === 'weak' ? (
              'That password is too easy to guess. Choose a longer or less common one.'
            ) : (
              // Nothing has changed: the password is whatever it was before.
              <>
                Your password could not be changed. Try again. If it keeps happening, sign out
                and <Link href="/forgot-password" className="font-semibold underline">reset it by email</Link>.
              </>
            )}
          </Notice>
        )}
        <PasswordField
          label="New password" required minLength={MIN_PASSWORD} autoComplete="new-password"
          hint={`${MIN_PASSWORD} characters or more. A short phrase works.`} autoFocus
        />
        <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
      </form>
    </AuthShell>
  );
}
