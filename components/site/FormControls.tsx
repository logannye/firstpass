'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { buttonPrimary } from './SiteChrome';
import { Mark } from './Wordmark';

// Sized for a reader who is not squinting: 16px labels and text, and fields
// tall enough to hit with a thumb. 16px is also what keeps a phone from
// zooming the page when a field takes focus.
const input =
  'block w-full rounded-md border border-[#9aa9b5] bg-white px-3.5 py-3.5 text-base text-ink ' +
  'placeholder:text-muted/70 focus:border-chrome focus:outline-2 focus:outline-offset-0 focus:outline-chrome';
const labelText = 'text-base font-semibold text-ink';

export function Field({ label, hint, action, ...props }: {
  label: string;
  hint?: string;
  action?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className={labelText}>{label}</label>
        {action}
      </div>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`${input} mt-1.5`} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function PasswordField({ label = 'Password', hint, action, onChange, ...props }: {
  label?: string;
  hint?: string;
  action?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState(0);

  // After a form's action has run, React puts every field it does not control
  // back to its starting value, which empties this one. The count has to
  // follow it, or the hint would go on saying "Long enough." over an empty
  // field. A form that passes `value` keeps what was typed and needs none of
  // this: the sign-up form does, so a mistyped email address does not cost
  // the password as well.
  useEffect(() => {
    const form = field.current?.form;
    if (!form) return;
    const emptied = () => setTyped(0);
    form.addEventListener('reset', emptied);
    return () => form.removeEventListener('reset', emptied);
  }, []);

  // A field that sets a new password has a minimum length. Once typing starts
  // the hint counts down to it, so the rule is met before the button is
  // pressed and not discovered after.
  const length = typeof props.value === 'string' ? props.value.length : typed;
  const min = typeof props.minLength === 'number' ? props.minLength : null;
  const left = min === null ? 0 : Math.max(0, min - length);
  const counting = min !== null && length > 0;
  const met = counting && left === 0;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className={labelText}>{label}</label>
        {action}
      </div>
      <div className="relative mt-1.5">
        <input
          ref={field}
          id={id}
          name="password"
          type={shown ? 'text' : 'password'}
          aria-describedby={hint || min !== null ? `${id}-hint` : undefined}
          className={`${input} pr-16`}
          onChange={(event) => {
            setTyped(event.currentTarget.value.length);
            onChange?.(event);
          }}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 rounded-r-md px-3.5 text-sm font-semibold text-chrome"
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {(hint || min !== null) && (
        <p id={`${id}-hint`} className={`mt-1.5 flex items-center gap-1.5 text-sm ${met ? 'font-semibold text-chrome' : 'text-muted'}`}>
          {met && <Mark className="h-3.5 w-3.5" />}
          {!counting ? hint
            : met ? 'Long enough.'
            : `${left} more ${left === 1 ? 'character' : 'characters'} to go.`}
        </p>
      )}
      {/* Said once, when the minimum is reached. The count above changes with
          every key and would be noise read aloud. */}
      {min !== null && <span role="status" className="sr-only">{met ? 'The password is long enough.' : ''}</span>}
    </div>
  );
}

export function SubmitButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={`${buttonPrimary} w-full !py-3.5 text-[1.0625rem]`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function Notice({ tone = 'error', children }: { tone?: 'error' | 'info'; children: React.ReactNode }) {
  const tones = {
    error: 'border-alert/40 bg-[#fdf3f2] text-[#7a1810]',
    info: 'border-chrome/30 bg-mist text-ink',
  };
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3.5 py-3 text-[0.9375rem] leading-relaxed ${tones[tone]}`}>
      {children}
    </p>
  );
}
