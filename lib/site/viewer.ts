import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

// Who is reading a public page: the account's id and email, or nobody.
//
// This decides what a page DRAWS and nothing else: whether the header says
// "Sign in" or "Dashboard", whether the landing page shows the sign-up form.
// What an account may open is still decided where it always was (proxy.ts,
// the dashboard, the API routes), and none of them reads this.
//
// The session is the cookie proxy.ts has already refreshed for this request.
// getClaims() checks the token's signature, as the proxy does; it does not
// ask the sign-in service whether the account still exists, so an account
// deleted within the hour can still be drawn as signed in. Its dashboard
// turns it away (app/dashboard/page.tsx).
export type Viewer = { id: string; email: string | null };

type ClaimsClient = { auth: { getClaims(): Promise<{ data?: { claims?: Record<string, unknown> } | null } | null | undefined> } };

// A public page must never fail because its reader could not be identified.
// Whatever goes wrong here (no cookie store, the sign-in service unreachable,
// a token that is not one), the page is drawn for a visitor.
export async function readViewer(makeClient: () => Promise<ClaimsClient>): Promise<Viewer | null> {
  try {
    const supabase = await makeClient();
    const claims = (await supabase.auth.getClaims())?.data?.claims;
    if (!claims || typeof claims.sub !== 'string' || !claims.sub || claims.is_anonymous === true) return null;
    return { id: claims.sub, email: typeof claims.email === 'string' && claims.email ? claims.email : null };
  } catch {
    return null;
  }
}

// One reading for a request, however many parts of the page draw from it.
export const currentViewer = cache((): Promise<Viewer | null> => readViewer(createClient));
