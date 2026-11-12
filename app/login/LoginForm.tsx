'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Field, Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { CARRIED_EMAIL } from '@/lib/site/reset';
import { signIn, type LoginState } from './actions';

// The address in the form goes along to the reset page, so someone who has
// just typed it does not type it again. It is left in this tab's own storage
// and never put in the link.
function carryEmail(event: React.MouseEvent<HTMLAnchorElement>) {
  const field = event.currentTarget.closest('form')?.elements.namedItem('email');
  const email = field instanceof HTMLInputElement ? field.value.trim() : '';
  try {
    if (email) sessionStorage.setItem(CARRIED_EMAIL, email);
    else sessionStorage.removeItem(CARRIED_EMAIL);
  } catch {
    // No storage in this browser: the reset page asks for the address.
  }
}

function ResetLink({ children, className }: { children: React.ReactNode; className: string }) {
  return <Link href="/forgot-password" onClick={carryEmail} className={className}>{children}</Link>;
}

const MESSAGES: Record<NonNullable<LoginState['error']>, React.ReactNode> = {
  credentials: (
    <>
      That email and password do not match. Check both and try again, or{' '}
      <ResetLink className="font-semibold underline">reset your password</ResetLink>.
    </>
  ),
  unconfirmed: 'Confirm your email first. Open the link we sent when you created your account.',
  busy: 'Too many attempts. Wait a minute, then try again.',
};

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {state.error && <Notice>{MESSAGES[state.error]}</Notice>}
      <Field
        label="Email" name="email" type="email" required autoComplete="email"
        defaultValue={state.email ?? ''} key={state.email ?? 'email'} autoFocus
      />
      <PasswordField
        required autoComplete="current-password"
        action={
          <ResetLink className="text-sm font-semibold text-chrome underline-offset-4 hover:underline">
            Forgot password?
          </ResetLink>
        }
      />
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
