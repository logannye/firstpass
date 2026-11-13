// The small fixed parts of the password reset. No imports, so the server
// actions, the forms in the browser and the unit tests all read one copy.
// The flow itself is in app/forgot-password.

// Set when a reset is asked for, holding the address it was asked for: the
// page reads it to know an email is on its way, the action reads it to know
// whose code is being typed, and /auth/callback reads it to know a link that
// would not open was a reset asked for here. One hour, the life of the code.
// (The link in Supabase's default email has less: LINK_LASTS, below.) It is
// the one cookie the privacy policy says the site sets for itself, and
// test/unit/legal.test.mjs holds that.
export const RESET_COOKIE = 'fp_reset';

// Whether the reset email carries a code. It does: the email in
// supabase/templates/recovery.html is registered with the sign-in service
// (supabase/config.toml), and carries a code to type and a link that opens in
// any browser. Supabase takes an email of ours only from a project that sends
// through a mail sender of its own (it refused on 2026-11-12, when this one
// did not). If the registration is ever parked again, Supabase's default
// email goes out instead: a link and no code, and the link only finishes in
// the browser that asked for it. The pages say whichever is true, by this.
// test/unit/password-reset.test.mjs holds this to supabase/config.toml: park
// the registration there and this has to go back to false with it.
export const RESET_EMAIL_HAS_CODE = true;

// How long the link in Supabase's default email can be finished, as the pages
// say it. It is the sign-in service's rule, not a setting of ours: what the
// service keeps to finish a link (a "flow state") lasts 300 seconds, and for
// a reset the clock starts when the link is asked for, not when it is opened
// (GoTrue v2.195.0: default and floor of the flow state expiry; Supabase's
// PKCE guide gives the same five minutes). Measured with real emails on
// 2026-11-13: a link opened 14 seconds after asking finished the reset, and
// one opened 330 seconds after asking, in the browser that asked, did not.
// The email itself is good for an hour, so a link opened late still comes
// back to /auth/callback with a code, and fails there.
// test/unit/password-reset.test.mjs holds both pages to this one copy.
export const LINK_LASTS = 'five minutes';

// Where /auth/callback sends a browser that arrived by the link in Supabase's
// default email:
//   opened   the link was good, and the browser is now signed in
//   reset    the sign-in library says the link was for a password reset
//   asked    this browser asked for a reset within the hour (RESET_COOKIE)
// A reset that opens always goes on to choose the new password, which is what
// its reader came for. `asked` alone is enough for that too: it is how the
// route knew before it asked the library, and costs nothing to keep.
export function afterEmailLink({ opened, reset, asked }: { opened: boolean; reset: boolean; asked: boolean }): string {
  if (opened) return reset || asked ? '/account/password' : '/dashboard';
  // Opened in another browser, opened twice, or too old. In the browser that
  // asked, the reset page keeps its place and offers a new one; anywhere else,
  // the sign-in page says why and how to get one.
  return asked ? '/forgot-password?expired=1' : '/login?error=link';
}

// Where the sign-in page leaves the address it was given, for the reset page
// to pick up. This tab's own storage: never the URL, never the server.
export const CARRIED_EMAIL = 'fp-reset-email';

// A code as typed or pasted: "1234 5678", "1234-5678", with a stray full stop.
export function codeDigits(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '');
}

// The sign-in service will not email one address twice in a minute, and says
// how long is left. It refuses with the same error code as the hourly limit
// on all email, so its sentence is the only thing that tells them apart
// (measured 2026-11-12: "For security purposes, you can only request this
// after 36 seconds."). null when the sentence is not that one.
export function waitSeconds(message: unknown): number | null {
  const found = /after (\d+) seconds?/.exec(typeof message === 'string' ? message : '');
  return found ? Number(found[1]) : null;
}
