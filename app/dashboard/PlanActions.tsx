'use client';

import { useState } from 'react';
import { LEGAL } from '@/lib/site/legal';

export function PlanAction({ action, children }: { action: 'checkout' | 'portal'; children: React.ReactNode }) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');

  async function openPayment() {
    setProblem('');
    setPending(true);
    try {
      const response = await fetch(`/api/billing/${action}`, { method: 'POST', headers: { Accept: 'application/json' } });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.url !== 'string') {
        throw new Error(typeof result?.error === 'string' ? result.error : 'Payment settings are unavailable. Please try again.');
      }
      const destination = new URL(result.url);
      if (destination.protocol !== 'https:' || !['checkout.stripe.com', 'billing.stripe.com'].includes(destination.hostname)) {
        throw new Error('Payment settings are unavailable. Please try again.');
      }
      window.location.assign(destination.href);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Payment settings are unavailable. Please try again.');
      setPending(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={pending} onClick={openPayment}
        className="inline-flex items-center justify-center rounded-md bg-chrome px-5 py-3 font-semibold text-white hover:bg-chrome-deep disabled:cursor-wait disabled:opacity-60">
        {pending ? 'Opening payment settings…' : children}
      </button>
      {problem && <p role="alert" className="mt-3 max-w-[52ch] text-sm text-red-800">
        {problem}{' '}<a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold underline underline-offset-4">Contact support</a>
      </p>}
    </div>
  );
}
