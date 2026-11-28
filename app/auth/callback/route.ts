import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { SIGNUP_REFERRAL_COOKIE, signupReferralPath } from '@/lib/site/referral-path';
import { RESET_COOKIE, afterEmailLink } from '@/lib/site/reset';

// Where the links in Supabase's own default emails land: they arrive as
// ?code=, to be exchanged for a session. The exchange needs the verifier
// cookie set when the email was asked for, so it only succeeds in the browser
// that asked.
//
// The site's own reset email (supabase/templates/recovery.html) does not come
// this way: its code is typed on /forgot-password and its link goes there
// too, in any browser. This route is for Supabase's default email, which goes
// out only if the site's own is parked (RESET_EMAIL_HAS_CODE in
// lib/site/reset.ts), and for a default email that was already in an inbox
// when the site's own was turned on. With email confirmation off, a password
// reset is the only such email there is.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const jar = await cookies();
  // A reset was asked for from this browser within the hour. Only whether the
  // cookie is there is used, never what it holds.
  const asked = jar.has(RESET_COOKIE);

  let opened = false;
  let reset = false;
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    opened = !error;
    // The library marks what it kept for a reset link when the reset is asked
    // for, and says so here. It does not depend on the reset cookie, which is
    // gone if "Use a different email" was pressed after asking. `redirectType`
    // is in the library's documented response but not in its declared type, so
    // it is read as something that may be absent: if a later version drops it,
    // the route goes by the reset cookie alone.
    const { redirectType } = (data ?? {}) as { redirectType?: string | null };
    reset = !error && redirectType === 'recovery';
  }

  // Signed in by the link, so the cookie has done its work. A link that would
  // not open leaves it: the reset page is still "Check your email", where a
  // newer email may be waiting and "Send a new link" is one press away.
  if (opened) jar.delete(RESET_COOKIE);
  const invite = signupReferralPath(jar.get(SIGNUP_REFERRAL_COOKIE)?.value);
  if (invite && !asked && !reset) {
    if (opened) jar.delete(SIGNUP_REFERRAL_COOKIE);
    const dest = opened ? invite : '/login?error=link&next=' + encodeURIComponent(invite);
    return NextResponse.redirect(origin + dest);
  }
  return NextResponse.redirect(`${origin}${afterEmailLink({ opened, reset, asked })}`);
}
