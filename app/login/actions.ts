'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// proxy.ts appends ?next=<path> when it bounces an unauthenticated request.
// Honour it, but only for same-origin absolute paths: an unvalidated value
// here would turn the login form into an open redirect.
function safeNext(raw: FormDataEntryValue | null): string {
  const v = typeof raw === 'string' ? raw : '';
  if (!v.startsWith('/') || v.startsWith('//')) return '/dashboard';
  return v;
}

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const next = safeNext(formData.get('next'));

  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });

  if (error) redirect(`/login?error=1&next=${encodeURIComponent(next)}`);

  revalidatePath('/', 'layout');
  redirect(next);
}
