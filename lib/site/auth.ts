import { headers } from 'next/headers';

// Same-origin absolute paths only. An unvalidated value would turn any form
// or link that honours `next` into an open redirect.
export function safeNext(raw: unknown, fallback = '/dashboard'): string {
  const v = typeof raw === 'string' ? raw : '';
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return fallback;
  return v;
}

// The origin the visitor is on, for links Supabase emails back to them. A
// server action is always a same-origin POST, so the browser sends Origin.
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get('origin');
  if (origin) return origin;
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const proto = h.get('x-forwarded-proto') ?? 'https';
  return `${proto}://${host}`;
}

// Kept in a file the browser can import too; see lib/site/password.ts.
export { MIN_PASSWORD } from './password';

// After a password-reset link is confirmed, where to go. Carried in a cookie
// and not in the link, because the link's redirect target has to match
// Supabase's allow-list exactly.
export const NEXT_COOKIE = 'fp_next';
