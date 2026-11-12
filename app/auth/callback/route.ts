import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { RESET_COOKIE } from '@/lib/site/reset';

// Where the links in Supabase's own default emails land: they arrive as
// ?code=, to be exchanged for a session. The exchange needs the verifier
// cookie set when the email was asked for, so it only succeeds in the browser
// that asked.
//
// Nothing the site sends is meant to come this way any more. The reset email
// in supabase/templates/recovery.html carries a code and a link to
// /forgot-password, which work in any browser. This route is for a default
// email that is already in an inbox, or is still being sent because that
// template has not been applied to the project yet. With email confirmation
// off, a password reset is the only such email there is.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const jar = await cookies();
  // A reset was asked for from this browser within the hour. Only whether the
  // cookie is there is used, never what it holds.
  const resetting = jar.has(RESET_COOKIE);
  jar.delete(RESET_COOKIE);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Signed in by the link; what is left is to choose the new password.
    if (!error) return NextResponse.redirect(`${origin}${resetting ? '/account/password' : '/dashboard'}`);
  }

  // Opened in another browser, opened twice, or too old. Either page says so
  // and offers a new code.
  return NextResponse.redirect(`${origin}${resetting ? '/forgot-password?expired=1' : '/login?error=link'}`);
}
