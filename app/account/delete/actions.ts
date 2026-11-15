'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { prepareBillingDeletion } from '@/lib/billing/stripe-deletion';

export type DeleteState = { error?: 'mismatch' | 'failed' | 'billing' };

// Deletes the signed-in account, for good.
//
// What goes: the sign-in record, and with it every block, every answer and
// every exam day. Nothing here deletes those rows by name. They reference the
// account with ON DELETE CASCADE (supabase/migrations), so they cannot outlive
// it, and test/unit/legal.test.mjs fails if a table is ever added that could.
//
// The account deleted is the one the session belongs to, re-derived here from
// the session. Nothing in the form says which account: the typed address is
// only a check that the person means it.
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect('/login');

  const typed = String(formData.get('confirm') ?? '').trim().toLowerCase();
  if (!user.email || typed !== user.email.toLowerCase()) return { error: 'mismatch' };

  const db = serviceClient();
  try {
    const requestHeaders = await headers();
    await prepareBillingDeletion(db, user.id, requestHeaders.get('origin') ?? '');
  } catch { return { error: 'billing' }; }

  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) return { error: 'failed' };

  // The account is gone, so the session cookie now names nobody. Sign-out
  // clears it; the sign-in service may answer "no such user", which is the
  // expected answer here and not a failure.
  await supabase.auth.signOut().catch(() => {});
  // Belt and braces: if sign-out left the cookie behind for any reason,
  // remove it by name. A dead cookie is harmless, but it should not linger.
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name.startsWith('sb-') && name.includes('-auth-token')) jar.delete(name);
  }

  redirect('/goodbye');
}
