'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD } from '@/lib/site/auth';
import { savePassword } from '@/lib/site/save-password';

// A signed-in account choosing a new password. Someone who cannot sign in
// goes through /forgot-password, which sets the password in the same step as
// the code or link it checks, and only arrives here if that password was
// refused.
export async function setPassword(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  if (password.length < MIN_PASSWORD) redirect('/account/password?error=short');

  const saved = await savePassword(await createClient(), password);
  redirect(saved === 'ok' ? '/dashboard?notice=password-changed' : `/account/password?error=${saved}`);
}
