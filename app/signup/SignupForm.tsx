'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Field, Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { MIN_PASSWORD } from '@/lib/site/password';
import { signUp, type SignupState } from './actions';

// The whole of creating an account: an email address, a password, one button.
// It is used twice, on /signup and at the top of the landing page, so a
// visitor never has to go looking for it.
//
// `autoFocus` is for /signup, where the form is the page. On the landing page
// it would pull a phone's keyboard up over the headline before anyone had
// read it.
//
// `next` is where a new account goes when it is made: the dashboard, unless
// the visitor arrived by choosing full access, in which case the form carries
// them on to it (and to the sign-in page, if it turns out they have an
// account already).
export function SignupForm({ autoFocus = false, next }: { autoFocus?: boolean; next?: string }) {
  const signInPath = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const [state, action] = useActionState<SignupState, FormData>(signUp, { status: 'idle' });
  // Held here and not left to the field, so it is still there after an error.
  // Someone who mistypes their email address corrects that and presses the
  // button again; they do not type the password twice.
  const [password, setPassword] = useState('');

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
          <a href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'} className="font-semibold text-chrome underline-offset-4 hover:underline">Start again</a>
        </p>
      </div>
    );
  }

  const email = state.status === 'error' ? state.email : '';
  return (
    <form action={action} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      {state.status === 'error' && (
        <Notice>
          {state.message}
          {state.signIn && (
            <>
              {' '}
              <Link href={signInPath} className="font-semibold underline underline-offset-4">Sign in instead</Link>.
            </>
          )}
        </Notice>
      )}
      <Field label="Email" name="email" type="email" required autoComplete="email" defaultValue={email} key={email || 'email'} autoFocus={autoFocus} />
      <PasswordField
        required
        minLength={MIN_PASSWORD}
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
        autoComplete="new-password"
        hint={`${MIN_PASSWORD} characters or more. A short phrase works.`}
      />
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="text-sm leading-relaxed text-muted">
        By creating an account you agree to the{' '}
        <Link href="/terms" className="font-semibold text-chrome underline-offset-4 hover:underline">terms of use</Link>{' '}
        and the{' '}
        <Link href="/privacy" className="font-semibold text-chrome underline-offset-4 hover:underline">privacy policy</Link>.
      </p>
    </form>
  );
}
