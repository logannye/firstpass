import type { createClient } from '@/lib/supabase/server';

// 'weak' and 'failed' are also what /account/password is told went wrong, as
// ?error=.
export type Saved = 'ok' | 'weak' | 'failed';

// Sets the password of whoever this client is signed in as: by a reset code,
// by a reset link, or by having been signed in all along. The sign-in service
// signs that account out everywhere else when it does.
export async function savePassword(supabase: Awaited<ReturnType<typeof createClient>>, password: string): Promise<Saved> {
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return 'ok';
  // Refused as "the same as the old one". The password typed is the password
  // the account has, which is all that was asked for.
  if (error.code === 'same_password') return 'ok';
  if (error.code === 'weak_password') return 'weak';
  console.error('password not saved:', error.status, error.code);
  return 'failed';
}
