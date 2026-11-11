'use client';

import { useActionState } from 'react';
import { Field, Notice, SubmitButton } from '@/components/site/FormControls';
import { requestReset, type ResetState } from './actions';

export function ResetForm() {
  const [state, action] = useActionState<ResetState, FormData>(requestReset, { status: 'idle' });

  if (state.status === 'sent') {
    return (
      <div role="status" className="rounded-md border border-chrome/30 bg-mist p-5">
        <h2 className="text-lg font-semibold text-ink">Check your inbox</h2>
        <p className="mt-2 leading-relaxed text-muted">
          If <strong className="font-semibold text-ink">{state.email}</strong> has an account, a reset link is
          on its way. Open it on this device to choose a new password.
        </p>
      </div>
    );
  }

  const email = state.status === 'error' ? state.email : '';
  return (
    <form action={action} className="space-y-5">
      {state.status === 'error' && <Notice>{state.message}</Notice>}
      <Field label="Email" name="email" type="email" required autoComplete="email" defaultValue={email} key={email || 'email'} autoFocus />
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
