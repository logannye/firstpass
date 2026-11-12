// The shortest password an account may have. In a file of its own, with no
// imports, so the sign-up form in the browser and the server action that
// checks it again read the same number. lib/site/auth.ts re-exports it for
// server code; supabase/config.toml carries the same minimum for requests
// that reach the sign-in service around the site.
export const MIN_PASSWORD = 12;
