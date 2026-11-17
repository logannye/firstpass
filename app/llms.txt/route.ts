import { billingOffersLive } from '@/lib/billing/runtime';
import { llmsText } from '@/lib/site/llms';
import { shownOffer } from '@/lib/site/pricing-copy';
import { SITE_URL } from '@/lib/site/url';

// A plain-text index of the site for assistants (lib/site/llms.ts says what
// it is). Written when it is asked for, like the sitemap, so the price in it
// follows the server's billing switch and a build cannot freeze an old offer.
export const dynamic = 'force-dynamic';

export function GET() {
  return new Response(llmsText(SITE_URL, billingOffersLive() ? shownOffer() : 'none'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
