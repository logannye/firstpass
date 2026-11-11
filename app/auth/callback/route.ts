import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { NEXT_COOKIE, safeNext } from '@/lib/site/auth';

// Where Supabase's default email links land: sign-up confirmation and
// password reset both arrive as ?code=, to be exchanged for a session. The
// exchange needs the verifier cookie set when the email was requested, so it
// only succeeds in the browser that asked. (Links built on token_hash go to
// /auth/confirm instead, which works in any browser.)
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const jar = await cookies();
  const dest = safeNext(jar.get(NEXT_COOKIE)?.value);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      jar.delete(NEXT_COOKIE);
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }

  // Opened in another browser, or opened twice. For a sign-up the email is
  // confirmed by now either way, so signing in is the next step and not an
  // error.
  return NextResponse.redirect(`${origin}/login?notice=confirm`);
}
