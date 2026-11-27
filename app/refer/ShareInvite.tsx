'use client';

import { useActionState, useState } from 'react';
import { createInvite, type ShareState } from './actions';
import { buttonPrimary } from '@/components/site/buttons';

export function ShareInvite() {
  const [state, action, pending] = useActionState<ShareState, FormData>(createInvite, {});
  const [copyStatus, setCopyStatus] = useState('');
  if (!state.link) return <form action={action}>
    <label className="mb-4 flex items-start gap-2 text-sm leading-relaxed text-ink">
      <input type="checkbox" name="usEligible" value="yes" required className="mt-1" />
      I can receive a US PayPal or Venmo payout.
    </label>
    <button className={buttonPrimary} disabled={pending}>{pending ? 'Getting link…' : 'Get my referral link'}</button>
    {state.error && <p role="alert" className="mt-3 text-muted">{state.error}</p>}
  </form>;

  const link = state.link;
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopyStatus('Link copied.'); }
    catch { setCopyStatus('Select the link above and copy it.'); }
  }
  return <div>
    <label htmlFor="share-link" className="block font-semibold text-ink">Your referral link</label>
    <input id="share-link" value={link} readOnly onFocus={event => event.currentTarget.select()}
      className="mt-2 block w-full rounded-md border border-rule p-3 text-sm text-ink" />
    <button type="button" className={buttonPrimary + ' mt-4'} onClick={copy}>Copy link</button>
    <p role="status" className="mt-2 text-sm text-muted">{copyStatus}</p>
  </div>;
}
