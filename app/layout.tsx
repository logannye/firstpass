import type { Metadata, Viewport } from 'next';
import { Public_Sans, Spectral } from 'next/font/google';
import './globals.css';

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

const TITLE = 'firstpass | Step 1 practice on the exam screen';
const DESCRIPTION =
  'Practice for USMLE Step 1 in a rebuild of the exam software: the same timer, question list, ' +
  'lab values and tools, with original questions weighted to the published content outline.';

export const metadata: Metadata = {
  title: { default: TITLE, template: '%s | firstpass' },
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: 'firstpass', type: 'website' },
  // The picture is app/opengraph-image.png and app/twitter-image.png, which
  // Next finds by name; tools/social-card.mjs renders them. No metadataBase is
  // set: on Vercel, Next builds the image's address from the deployment's own
  // domain, so the card follows the site to whatever domain it is served on.
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: '#004976' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spectral.variable} ${publicSans.variable}`}>
      <body className="bg-white text-ink antialiased">{children}</body>
    </html>
  );
}
