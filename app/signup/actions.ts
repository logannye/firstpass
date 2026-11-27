'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD, requestOrigin, safeNext } from '@/lib/site/auth';
import { SIGNUP_REFERRAL_COOKIE, signupReferralPath } from '@/lib/site/referral-path';
import { forgetLinkCookies } from '@/lib/site/link-cookies';

export type SignupState =
  | { status: 'idle' }
  // `signIn`: the address already has an account, so the form offers the way
  // in beside the message.
  | { status: 'error'; message: string; email: string; signIn?: boolean }
  | { status: 'sent'; email: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signUp(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!EMAIL.test(email)) return { status: 'error', message: 'That email address looks incomplete. Check it and try again.', email };
  if (password.length < MIN_PASSWORD) {
    return { status: 'error', message: `Use at least ${MIN_PASSWORD} characters for your password.`, email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await requestOrigin()}/auth/callback` },
  });

  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') {
      return { status: 'error', message: 'An account with that email address already exists.', email, signIn: true };
    }
    const message =
      error.code === 'weak_password' ? 'That password is too easy to guess. Choose a longer or less common one.'
      : error.code === 'email_address_invalid' ? 'That email address was not accepted. Check it and try again.'
      : error.code === 'over_email_send_rate_limit' ? 'We cannot send a confirmation email right now. Try again in an hour.'
      : error.status === 429 ? 'Too many attempts. Wait a minute, then try again.'
      : 'Your account could not be created just now. Try again in a few minutes.';
    return { status: 'error', message, email };
  }

  // With email confirmation off, Supabase signs the new user straight in.
  if (data.session) {
    // So no confirmation link is coming, and what the sign-in library has
    // just kept in the browser for one has no use (lib/site/link-cookies.ts).
    forgetLinkCookies(await cookies());
    revalidatePath('/', 'layout');
    // Someone who chose full access before they had an account goes on to it
    // (the form carries `next`); everyone else starts on the dashboard.
    // safeNext() keeps the field from becoming an open redirect.
    redirect(safeNext(formData.get('next')));
  }

  // With it on, the reply is the same whether or not the address was already
  // registered, so this screen cannot be used to find out who has an account.
  // The email callback address is allowlisted exactly. Keep the invitation
  // in this browser while the confirmation link is opened at that address.
  const jar = await cookies();
  const invite = signupReferralPath(formData.get('next'));
  if (invite) {
    jar.set(SIGNUP_REFERRAL_COOKIE, invite, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 86400,
      secure: (await requestOrigin()).startsWith('https://') });
  } else if (jar.has(SIGNUP_REFERRAL_COOKIE)) jar.delete(SIGNUP_REFERRAL_COOKIE);
  return { status: 'sent', email };
}
