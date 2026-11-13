'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD } from '@/lib/site/auth';
import { RESET_COOKIE } from '@/lib/site/reset';
import { savePassword } from '@/lib/site/save-password';

// A signed-in account choosing a new password. That is also the last step of
// a reset while Supabase's default email is the one going out: its link signs
// the account in through /auth/callback, which hands over to this page. With
// the site's own email, /forgot-password sets the password in the same step
// as the code or link it checks, and only sends someone here if that password
// was refused.
export async function setPassword(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  if (password.length < MIN_PASSWORD) redirect('/account/password?error=short');

  const saved = await savePassword(await createClient(), password);
  // A reset asked for earlier and never finished has nothing left to do. The
  // privacy policy says its cookie is gone once a new password is saved.
  if (saved === 'ok') (await cookies()).delete(RESET_COOKIE);
  redirect(saved === 'ok' ? '/dashboard?notice=password-changed' : `/account/password?error=${saved}`);
}
