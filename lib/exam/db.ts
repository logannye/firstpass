import { createClient } from '@supabase/supabase-js';

// Service role. Server-only: this key bypasses RLS entirely, so it must never
// be imported from a client component. Every route that uses it re-derives the
// user from the session first — proxy.ts proves A session exists, not WHOSE.
export function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
