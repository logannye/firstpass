'use client';

import { useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Field, Notice, PasswordField, SubmitButton } from '@/components/site/FormControls';
import { MIN_PASSWORD } from '@/lib/site/password';
import { CARRIED_EMAIL, LINK_LASTS, RESET_EMAIL_HAS_CODE } from '@/lib/site/reset';
import {
  finishWithCode, requestReset, sendAgain, startOver,
  type AgainState, type CodeState, type RequestState,
} from './actions';

// What the email carries, in the words on the buttons. See lib/site/reset.ts.
const SENT = RESET_EMAIL_HAS_CODE ? 'code' : 'link';

// The first screen: one question.
export function RequestForm() {
  const [state, action] = useActionState<RequestState, FormData>(requestReset, { status: 'idle' });
  const [email, setEmail] = useState('');

  // Most people arrive from the sign-in page, where they have just typed
  // their address. It comes along, so it is not typed twice.
  useEffect(() => {
    try {
      const carried = sessionStorage.getItem(CARRIED_EMAIL);
      if (!carried) return;
      sessionStorage.removeItem(CARRIED_EMAIL);
      setEmail((typed) => typed || carried);
    } catch {
      // No storage in this browser: the field starts empty.
    }
  }, []);

  return (
    <form action={action} className="space-y-5">
      {state.status === 'error' && <Notice>{state.message}</Notice>}
      <Field
        label="Email" name="email" type="email" required autoComplete="email" autoFocus
        value={email} onChange={(event) => setEmail(event.currentTarget.value)}
      />
      {/* One string, so the server sends the label as one piece of text. */}
      <SubmitButton pendingLabel="Sending…">{`Email me a ${SENT}`}</SubmitButton>
    </form>
  );
}

const quiet = 'font-semibold text-chrome underline-offset-4 hover:underline disabled:opacity-60';

function QuietButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={quiet}>
      {pending ? pendingLabel : children}
    </button>
  );
}

// The second screen: the code from the email and the new password, together.
// Both fields keep what was typed when the code turns out to be wrong.
export function CodeForm({ email, staleLink = false }: { email: string; staleLink?: boolean }) {
  const [state, action] = useActionState<CodeState, FormData>(finishWithCode, {});
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  return (
    <>
      <form id="enter-code" action={action} className="space-y-5">
        {/* Not shown and not read by the server. It tells the browser's
            password manager whose password the new one is, so the login it
            has saved is updated and a second, nameless one is not added. */}
        <input hidden readOnly type="text" name="username" autoComplete="username" value={email} />
        {state.error ? <Notice>{state.error}</Notice> : staleLink && (
          <Notice tone="info">
            That link has expired or has already been used. Enter the code from the newest email, or send a new code.
          </Notice>
        )}
        <Field
          label="Code from the email" name="code" required autoFocus
          inputMode="numeric" autoComplete="one-time-code" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          hint="Or open the link in the email. It does the same thing."
          value={code} onChange={(event) => setCode(event.currentTarget.value)}
        />
        <PasswordField
          label="New password" required minLength={MIN_PASSWORD} autoComplete="new-password"
          hint={`${MIN_PASSWORD} characters or more. A short phrase works.`}
          value={password} onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
      </form>

      <Again />
    </>
  );
}

// The second screen while the email is Supabase's default: a link, and no
// code, so there is nothing to type. What is worth saying is where the link
// works and for how long, because those are the two things that can go wrong:
// it comes back through /auth/callback, which can only finish in the browser
// that asked, and only for LINK_LASTS after it asked.
export function LinkWait({ staleLink = false }: { staleLink?: boolean }) {
  return (
    <>
      {staleLink && (
        <div className="mb-5">
          <Notice tone="info">
            That link has expired or has already been used. Use the link in the newest email, or send a new one below.
          </Notice>
        </div>
      )}
      <p className="leading-relaxed text-ink">
        {`Open the link in this browser, and it brings you back here to choose a new password. It works for ${LINK_LASTS}, and it will not work in another browser or on another device.`}
      </p>
      <Again />
    </>
  );
}

// Under either screen: the email has not come, or it went to the wrong place.
function Again() {
  const [again, askAgain] = useActionState<AgainState, FormData>(sendAgain, { status: 'idle' });
  return (
    <div className="mt-8 border-t border-rule pt-6 text-[0.9375rem] leading-relaxed text-muted">
      <p>Nothing in your inbox? Look in your spam folder first.</p>
      <form id="send-again" action={askAgain} className="mt-3">
        {again.status === 'sent' && (
          <div className="mb-3"><Notice tone="info">{`A new ${SENT} is on its way. The earlier one no longer works.`}</Notice></div>
        )}
        {again.status === 'soon' && (
          <div className="mb-3">
            <Notice tone="info">
              {`A ${SENT} was sent less than a minute ago. Give it a moment to arrive, or wait `}
              {again.seconds ? `${again.seconds} ${again.seconds === 1 ? 'second' : 'seconds'}` : 'a minute'} and ask again.
            </Notice>
          </div>
        )}
        {again.status === 'error' && <div className="mb-3"><Notice>{again.message}</Notice></div>}
        <QuietButton pendingLabel="Sending…">{`Send a new ${SENT}`}</QuietButton>
      </form>
      <form action={startOver} className="mt-2">
        <QuietButton pendingLabel="One moment…">Use a different email</QuietButton>
      </form>
    </div>
  );
}
