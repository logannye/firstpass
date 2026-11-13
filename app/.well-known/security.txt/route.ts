import { LEGAL } from '@/lib/site/legal';
import { securityTxt } from '@/lib/site/security-txt';
import { SITE_URL } from '@/lib/site/url';

// Written once, when the site is built, so each deployment renews the date in
// it. lib/site/security-txt.ts says what the file is and why it has that date.
export const dynamic = 'force-static';

export function GET() {
  return new Response(securityTxt({ contactEmail: LEGAL.contactEmail, siteUrl: SITE_URL, now: new Date() }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
