'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function setPassword(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  if (password.length < 12) redirect('/account/password?error=short');

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) redirect('/account/password?error=1');
  redirect('/dashboard');
}
