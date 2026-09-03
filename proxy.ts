import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Exam assets are private even when their suffix would normally identify a
    // public image. Keep this explicit matcher before the broad static-image
    // exclusion so /exam/img/*.png (and peers) cannot bypass session checks.
    '/exam/:path*',
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
