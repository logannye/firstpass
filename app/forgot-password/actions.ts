'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD, requestOrigin } from '@/lib/site/auth';
import { RESET_COOKIE, codeDigits, waitSeconds } from '@/lib/site/reset';
import { savePassword } from '@/lib/site/save-password';

// Resetting a password, start to finish, on one address:
//
//   1. requestReset     an email address  ->  the sign-in service emails a code
//   2. finishWithCode   the code and a new password, typed on the same page
//      finishWithLink   or the link in the email, opened in any browser
//
// Both ways of finishing redeem the same token, set the password and sign the
// account in, in one step. Which screen /forgot-password shows is decided by
// the page from the cookie set here, so a reload never loses the place.

export type RequestState = { status: 'idle' } | { status: 'error'; message: string; email: string };
export type CodeState = { error?: string };
export type AgainState =
  | { status: 'idle' }
  | { status: 'sent' }
  // Asked for again inside the sign-in service's one minute per address.
  | { status: 'soon'; seconds: number | null }
  | { status: 'error'; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXPIRED = '/forgot-password?expired=1';
const CHANGED = '/dashboard?notice=password-changed';
const CAPPED = 'We have sent as many emails as we can for now. Try again in an hour.';
const BUSY = 'Too many requests. Wait a minute, then try again.';
const FAILED = 'We could not send the email. Try again in a few minutes.';

type Sent = 'sent' | 'capped' | 'busy' | 'failed' | { soon: number };

async function send(email: string): Promise<Sent> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // Read only by Supabase's own default email, whose link comes back
    // through /auth/callback. The email in supabase/templates/recovery.html
    // does not use it.
    redirectTo: `${await requestOrigin()}/auth/callback`,
  });
  if (!error) return 'sent';
  if (error.code === 'over_email_send_rate_limit') {
    const seconds = waitSeconds(error.message);
    return seconds === null ? 'capped' : { soon: seconds };
  }
  if (error.status === 429) return 'busy';
  console.error('password reset email not sent:', error.status, error.code);
  return 'failed';
}

async function remember(email: string) {
  (await cookies()).set(RESET_COOKIE, email, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60,
  });
}

async function remembered(): Promise<string> {
  const email = (await cookies()).get(RESET_COOKIE)?.value;
  // The hour is up, and the code with it.
  if (!email) redirect(EXPIRED);
  return email;
}

export async function requestReset(_prev: RequestState, formData: FormData): Promise<RequestState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!EMAIL.test(email)) {
    return { status: 'error', message: 'That email address looks incomplete. Check it and try again.', email };
  }

  const sent = await send(email);
  if (sent === 'capped') return { status: 'error', message: CAPPED, email };
  if (sent === 'busy') return { status: 'error', message: BUSY, email };
  if (sent === 'failed') return { status: 'error', message: FAILED, email };

  // Sent, or sent less than a minute ago: either way a code is on its way,
  // and the page goes on to ask for it. The sign-in service answers the same
  // for an address with no account, so this screen cannot be used to find
  // out who has one.
  await remember(email);
  return { status: 'idle' };
}

export async function sendAgain(_prev: AgainState): Promise<AgainState> {
  const email = await remembered();
  const sent = await send(email);
  if (sent === 'capped') return { status: 'error', message: CAPPED };
  if (sent === 'busy') return { status: 'error', message: BUSY };
  if (sent === 'failed') return { status: 'error', message: FAILED };
  if (sent !== 'sent') return { status: 'soon', seconds: sent.soon };
  // The new code has an hour of its own.
  await remember(email);
  return { status: 'sent' };
}

// "Use a different email": the first screen again, at the plain address, so a
// note about a link that expired does not follow the visitor there.
export async function startOver() {
  (await cookies()).delete(RESET_COOKIE);
  redirect('/forgot-password');
}

// Signed in by the code or the link by now. If the password itself was
// refused, /account/password is where a signed-in account sets one, and it
// says what was wrong.
async function finish(supabase: Awaited<ReturnType<typeof createClient>>, password: string): Promise<never> {
  const saved = await savePassword(supabase, password);
  (await cookies()).delete(RESET_COOKIE);
  revalidatePath('/', 'layout');
  redirect(saved === 'ok' ? CHANGED : `/account/password?error=${saved}`);
}

export async function finishWithCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = await remembered();
  const token = codeDigits(formData.get('code'));
  const password = String(formData.get('password') ?? '');
  if (!token) return { error: 'Enter the code from the email.' };
  // The field holds to this in the browser. Checked before the code is
  // redeemed, so a request made around the field does not spend it.
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters for your password.` };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
  if (error) {
    if (error.status === 429) return { error: 'Too many tries. Wait a few minutes, then try again.' };
    // Wrong, used or expired: the sign-in service does not say which.
    return { error: 'That code did not work. Check it against the email and try again, or send a new code. A code works once and lasts an hour.' };
  }
  return finish(supabase, password);
}

export async function finishWithLink(formData: FormData) {
  const token_hash = String(formData.get('token_hash') ?? '');
  const password = String(formData.get('password') ?? '');
  if (password.length < MIN_PASSWORD) {
    redirect(`/forgot-password?token_hash=${encodeURIComponent(token_hash)}&error=short`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'recovery' });
  if (error) redirect(EXPIRED);
  await finish(supabase, password);
}
