'use client';

import { useId, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { buttonPrimary } from './SiteChrome';

const input =
  'block w-full rounded-md border border-[#9aa9b5] bg-white px-3.5 py-3 text-base text-ink ' +
  'placeholder:text-muted/70 focus:border-chrome focus:outline-2 focus:outline-offset-0 focus:outline-chrome';

export function Field({ label, hint, action, ...props }: {
  label: string;
  hint?: string;
  action?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold text-ink">{label}</label>
        {action}
      </div>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`${input} mt-1.5`} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function PasswordField({ label = 'Password', hint, action, ...props }: {
  label?: string;
  hint?: string;
  action?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold text-ink">{label}</label>
        {action}
      </div>
      <div className="relative mt-1.5">
        <input
          id={id}
          name="password"
          type={shown ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${input} pr-16`}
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
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={`${buttonPrimary} w-full`}>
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
