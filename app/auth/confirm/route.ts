import { type EmailOtpType } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Receives Supabase email links (magiclink, invite, email_change). Those
// arrive as token_hash + type and are exchanged with verifyOtp — this is a
// different flow from /auth/callback, which handles the ?code= grant. A
// recovery link is passed on to /forgot-password, unopened.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = searchParams.get('next') ?? '/dashboard';

  if (!token_hash || !type) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }

  // A password reset is not finished by opening a link. Redeeming it here
  // would let a mail scanner that fetches the link use it up, and would sign
  // its reader in with the old password still in place. The reset page asks
  // for the new password and redeems the token when that is sent.
  if (type === 'recovery') {
    return NextResponse.redirect(`${origin}/forgot-password?token_hash=${encodeURIComponent(token_hash)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });

  // A used or expired token is NOT a bad password. Conflating the two sent a
  // user who had already signed in successfully back to "that email and
  // password did not match", which reads as a broken link.
  if (error) return NextResponse.redirect(`${origin}/login?error=link`);

  // Only same-origin absolute paths; otherwise this is an open redirect.
  const dest = next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
  return NextResponse.redirect(`${origin}${dest}`);
}
