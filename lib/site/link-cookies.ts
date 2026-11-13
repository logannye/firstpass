// The cookies the sign-in library keeps for a link in an email, and the
// site's removal of them. No imports, so the server actions and the unit
// tests read one copy.
//
// @supabase/auth-js keeps a "verifier" in the browser whenever it asks the
// sign-in service for something that could come back as a link: a password
// reset, and every new account (in case the service answers with a
// confirmation link). @supabase/ssr turns each into a cookie that lasts 400
// days. There are three kinds: one fixed, one for each of the newest five
// requests, and a list of those. README.md, "The newest ask wins", has how
// they are kept; test/unit/reset-cookies.test.mjs holds the libraries to it.
//
// They are for the links in Supabase's own default emails, which only open in
// the browser that holds them. The site's own reset email needs none of them
// (its code is typed and its link opens anywhere), and a new account is
// signed straight in while email confirmation is off, so no link is sent.
// A cookie nothing reads has no business in a visitor's browser for 400 days,
// and the privacy policy says firstpass sets only the cookies it needs. So
// the server actions take them out again, in the same answer that would have
// set them:
//
//   an account is made and signed straight in      app/signup/actions.ts
//   a reset is asked for, accepted or refused      app/forgot-password/actions.ts
//   a reset is finished, by code or by link        app/forgot-password/actions.ts
//   someone signs in                               app/login/actions.ts
//
// The last two add nothing for a browser that first came after this was
// written. They are for one that made its account, or asked for a reset,
// before: its cookies go the next time it does either.
//
// All but the first only while the reset email is the site's own
// (RESET_EMAIL_HAS_CODE in lib/site/reset.ts). While Supabase's default email
// is the one going out, its link opens with these cookies and with nothing
// else, so they are left exactly as the libraries leave them. A new account
// that is told to confirm by email is not signed in, so the first does not
// run for it either. If confirmation is ever turned on with Supabase's
// default email, signing in to another account in the same browser would
// take the cookie its link needs: give that email a link of the site's own,
// as the reset email has (docs/GO-LIVE.md).
//
// Signing out removes them too. That is the libraries' doing, and was before
// any of this.

// "sb-<project>-auth-token-code-verifier", "…-auth-token-flow-<id>-code-verifier"
// and "…-auth-token-flows-code-verifier". Not the sign-in cookie itself
// ("sb-<project>-auth-token", or its numbered pieces when it is long).
export function isLinkCookie(name: string): boolean {
  return /^sb-.+-auth-token(?:-flow-.+|-flows)?-code-verifier$/.test(name);
}

// Next's cookie store in a server action: it lists the cookies the browser
// sent together with the ones written so far in this answer, so what the
// library has just set is in the list too, and removing one of those leaves
// the browser never having had it.
type Jar = { getAll(): { name: string }[]; delete(name: string): unknown };

export function forgetLinkCookies(jar: Jar): void {
  for (const { name } of jar.getAll()) {
    if (isLinkCookie(name)) jar.delete(name);
  }
}
