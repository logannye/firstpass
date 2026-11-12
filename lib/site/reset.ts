// The small fixed parts of the password reset. No imports, so the server
// actions, the forms in the browser and the unit tests all read one copy.
// The flow itself is in app/forgot-password.

// Set when a reset is asked for, holding the address it was asked for: the
// page reads it to know a code is on its way, and the action reads it to know
// whose code is being typed. One hour, the life of the code. It is the one
// cookie the privacy policy says the site sets for itself, and
// test/unit/legal.test.mjs holds that.
export const RESET_COOKIE = 'fp_reset';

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
