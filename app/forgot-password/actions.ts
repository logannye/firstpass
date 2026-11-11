'use server';

import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { NEXT_COOKIE, requestOrigin } from '@/lib/site/auth';

export type ResetState =
  | { status: 'idle' }
  | { status: 'error'; message: string; email: string }
  | { status: 'sent'; email: string };

export async function requestReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 'error', message: 'Enter a valid email address.', email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await requestOrigin()}/auth/callback`,
  });
  if (error?.code === 'over_email_send_rate_limit') {
    return { status: 'error', message: 'We cannot send a reset email right now. Try again in an hour.', email };
  }
  if (error?.status === 429) {
    return { status: 'error', message: 'Too many requests. Wait a minute, then try again.', email };
  }

  // Where /auth/callback sends this browser once the emailed link is opened.
  (await cookies()).set(NEXT_COOKIE, '/account/password', {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60,
  });

  // The same answer whether or not the address has an account.
  return { status: 'sent', email };
}
