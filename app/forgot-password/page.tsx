import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { AuthShell } from '@/components/site/AuthShell';
import { Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { MIN_PASSWORD } from '@/lib/site/password';
import { RESET_COOKIE, RESET_EMAIL_HAS_CODE } from '@/lib/site/reset';
import { finishWithLink } from './actions';
import { CodeForm, LinkWait, RequestForm } from './ResetForms';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

// One address, three screens. Which one is decided here, on the server, from
// what the visitor arrives with:
//
//   ?token_hash=        the link in the reset email: choose a new password
//   the reset cookie    a reset was asked for from this browser: what to do next
//   neither             the start: an email address
//
// Opening the link redeems nothing. The token is spent when the form is sent,
// so a mail scanner that fetches the link before its reader does leaves it
// working.
//
// That is the email in supabase/templates/recovery.html, which carries a code
// and that link, and it is the one that goes out (RESET_EMAIL_HAS_CODE in
// lib/site/reset.ts). If its registration is ever parked, Supabase's default
// email goes out instead: no code, and a link that comes back through
// /auth/callback, in the browser that asked. The second and third screens say
// whichever is true.
const SENT = RESET_EMAIL_HAS_CODE ? 'code' : 'link';

export default async function ForgotPassword({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; expired?: string; error?: string }>;
}) {
  const { token_hash, expired, error } = await searchParams;
  const back = <Link href="/login" className="font-semibold text-chrome underline-offset-4 hover:underline">Back to sign in</Link>;

  if (token_hash) {
    return (
      <AuthShell title="Choose a new password" footer={back}>
        <form action={finishWithLink} className="space-y-5">
          <input type="hidden" name="token_hash" value={token_hash} />
          {error === 'short' && <Notice>Use at least {MIN_PASSWORD} characters.</Notice>}
          <PasswordField
            label="New password" required minLength={MIN_PASSWORD} autoComplete="new-password"
            hint={`${MIN_PASSWORD} characters or more. A short phrase works.`} autoFocus
          />
          <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
        </form>
      </AuthShell>
    );
  }

  const email = (await cookies()).get(RESET_COOKIE)?.value;
  if (email) {
    return (
      <AuthShell
        title="Check your email"
        lead={<>If <strong className="font-semibold text-ink">{email}</strong> has an account, we have emailed it a {SENT}. It can take a minute to arrive.</>}
        footer={back}
      >
        {RESET_EMAIL_HAS_CODE
          ? <CodeForm email={email} staleLink={expired !== undefined} />
          : <LinkWait staleLink={expired !== undefined} />}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      lead={`Enter the email you signed up with. We will send you a ${SENT} to choose a new password.`}
      footer={back}
    >
      {expired !== undefined && (
        <div className="mb-5">
          <Notice tone="info">
            {RESET_EMAIL_HAS_CODE ? 'That code or link has expired, or has already been used.' : 'That link has expired or has already been used.'}{' '}
            Enter your email and we will send a new one.
          </Notice>
        </div>
      )}
      <RequestForm />
    </AuthShell>
  );
}
