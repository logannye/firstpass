'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/site/auth';
import { forgetLinkCookies } from '@/lib/site/link-cookies';
import { RESET_EMAIL_HAS_CODE } from '@/lib/site/reset';

export type LoginState = { error?: 'credentials' | 'unconfirmed' | 'busy'; email?: string };

// proxy.ts appends ?next=<path> when it bounces an unauthenticated request;
// the form carries it back here as a hidden field. safeNext() keeps it from
// becoming an open redirect.
export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const supabase = await createClient();
  const next = safeNext(formData.get('next'));
  const email = String(formData.get('email') ?? '').trim();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get('password') ?? ''),
  });

  if (error) {
    if (error.code === 'email_not_confirmed') return { error: 'unconfirmed', email };
    if (error.status === 429) return { error: 'busy', email };
    return { error: 'credentials', email };
  }

  // A browser that made its account, or asked for a reset, before the site
  // removed what the sign-in library keeps for a link is still carrying it.
  // Nothing uses it while the reset email is the site's own.
  if (RESET_EMAIL_HAS_CODE) forgetLinkCookies(await cookies());
  revalidatePath('/', 'layout');
  redirect(next);
}
