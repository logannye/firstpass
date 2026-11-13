import { createClient } from '@supabase/supabase-js';

// While a page is rendered, Next.js gives two identical GET requests one
// answer ("Memoization" in node_modules/next/dist/docs/01-app/
// 03-api-reference/04-functions/fetch.md). The exam-day report reads a day,
// brings it up to date, and may then read the same row again, and that second
// read has to reach the database. A request that carries a signal is left out
// of the sharing, which is the way out that guide names. So every request
// gets a signal of its own, unless its caller set one.
// test/unit/db-client.test.mjs holds this.
const unshared: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? new AbortController().signal });

// Service role. Server-only: this key bypasses RLS entirely, so it must never
// be imported from a client component. Every route that uses it re-derives the
// user from the session first — proxy.ts proves A session exists, not WHOSE.
export function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: unshared } }
  );
}
