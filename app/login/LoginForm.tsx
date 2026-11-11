'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Field, Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { signIn, type LoginState } from './actions';

const MESSAGES: Record<NonNullable<LoginState['error']>, string> = {
  credentials: 'That email and password do not match. Check both and try again, or reset your password.',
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
          <Link href="/forgot-password" className="text-sm font-semibold text-chrome underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        }
      />
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
