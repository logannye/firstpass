import type { Metadata, Viewport } from 'next';
import { Public_Sans, Spectral } from 'next/font/google';
import './globals.css';
import { DashboardTransition } from '@/components/site/DashboardTransition';
import { POSITIONING } from '@/lib/site/positioning';
import { SITE_URL } from '@/lib/site/url';

// Public copy and the shared footer follow the server's billing switch. A
// build must not freeze yesterday's offer into pages served after a restart.
export const dynamic = 'force-dynamic';

// Two faces, self-hosted at build by next/font. Spectral carries headlines;
// Public Sans carries everything else. The exam itself keeps its own system
// fonts, which is why the sample screen on the landing page reads as a
// different object from the page around it.
const spectral = Spectral({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-spectral',
  display: 'swap',
});
const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-public',
  display: 'swap',
});

// What a search result and a shared link say. The words are the site's
// positioning and live with it, in lib/site/positioning.ts.
const TITLE = POSITIONING.title;

export function generateMetadata(): Metadata {
  const description = POSITIONING.description;
  return {
    // Every absolute address in the tags below (the canonical link, the social
    // card) is built on this, so they name the published site and not whichever
    // deployment happened to render the page. See lib/site/url.ts.
    metadataBase: new URL(SITE_URL),
    title: { default: TITLE, template: '%s | firstpass' },
    description,
    openGraph: { title: TITLE, description, siteName: 'firstpass', type: 'website' },
    // The picture is app/opengraph-image.png and app/twitter-image.png, which
    // Next finds by name; tools/social-card.mjs renders them.
    twitter: { card: 'summary_large_image', title: TITLE, description },
  };
}

export const viewport: Viewport = { themeColor: '#004976' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spectral.variable} ${publicSans.variable}`}>
      <body className="bg-white text-ink antialiased"><DashboardTransition>{children}</DashboardTransition></body>
    </html>
  );
}
