'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Field, Notice } from '@/components/site/FormControls';
import { deleteAccount, type DeleteState } from './actions';

const MESSAGES: Record<NonNullable<DeleteState['error']>, string> = {
  billing: 'We could not confirm that future payments have stopped. Your account was not deleted. Finish any checkout in progress, or try again later.',
  mismatch: 'That is not the email address on this account. Nothing was deleted.',
  failed: 'Your account could not be deleted. Nothing was removed. Try again in a minute.',
};

// The one destructive button on the site, so it does not borrow the primary
// button's colour.
function DeleteButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit" disabled={pending} aria-disabled={pending}
      className="inline-flex w-full items-center justify-center rounded-md bg-alert px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#8f1c13] disabled:opacity-60"
    >
      {pending ? 'Deleting…' : 'Delete account'}
    </button>
  );
}

export function DeleteForm() {
  const [state, action] = useActionState<DeleteState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice>{MESSAGES[state.error]}</Notice>}
      <Field
        label="Type your email address to confirm" name="confirm" type="email" required
        autoComplete="off" autoCapitalize="none" spellCheck={false}
      />
      <DeleteButton />
    </form>
  );
}
