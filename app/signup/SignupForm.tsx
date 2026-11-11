'use client';

import { useActionState } from 'react';
import { Field, Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { signUp, type SignupState } from './actions';

export function SignupForm() {
  const [state, action] = useActionState<SignupState, FormData>(signUp, { status: 'idle' });

  if (state.status === 'sent') {
    return (
      <div role="status" className="rounded-md border border-chrome/30 bg-mist p-5">
        <h2 className="text-lg font-semibold text-ink">Check your inbox</h2>
        <p className="mt-2 leading-relaxed text-muted">
          We sent a confirmation link to <strong className="font-semibold text-ink">{state.email}</strong>.
          Open it to finish creating your account. It can take a minute to arrive.
        </p>
        <p className="mt-4 text-[0.9375rem] text-muted">
          Wrong address?{' '}
          <a href="/signup" className="font-semibold text-chrome underline-offset-4 hover:underline">Start again</a>
        </p>
      </div>
    );
  }

  const email = state.status === 'error' ? state.email : '';
  return (
    <form action={action} className="space-y-5">
      {state.status === 'error' && <Notice>{state.message}</Notice>}
      <Field label="Email" name="email" type="email" required autoComplete="email" defaultValue={email} key={email || 'email'} autoFocus />
      <PasswordField required minLength={12} autoComplete="new-password" hint="At least 12 characters." />
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
    </form>
  );
}
