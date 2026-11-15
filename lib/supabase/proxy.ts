import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Paths that require a session. Everything else is public.
const PROTECTED = ['/exam', '/api', '/dashboard', '/account'];

export async function updateSession(request: NextRequest) {
  // Machine probes have no interactive session. Only these exact GET routes
  // bypass Auth; each handler checks its separate dedicated token before I/O.
  if (request.method === 'GET' && ['/api/billing/monitor', '/api/billing/health'].includes(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value as string)
          );
        },
      },
    }
  );

  // Do not put code between createServerClient and getClaims(). Doing so is a
  // documented cause of users being randomly signed out.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const needsAuth = PROTECTED.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!user && needsAuth) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
