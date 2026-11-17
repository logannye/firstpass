import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';
import { ForViewer } from '@/components/site/Viewer';
import { Wordmark } from '@/components/site/Wordmark';
import { SIGNED_IN } from '@/lib/site/signed-in-copy';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false, follow: false } };

// Shown for any address the site does not have. Without this file a visitor
// who mistypes an address gets the framework's unstyled page.
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl items-center px-5 py-4 sm:px-8">
          <Wordmark className="text-chrome" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-20 sm:px-8">
        <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-6xl">
          That page isn&rsquo;t here.
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-muted">
          The address may be mistyped, or the page may have moved.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <Link href="/" className={buttonPrimary}>Go to the home page</Link>
          <ForViewer
            signedIn={<Link href="/dashboard" className={buttonQuiet}>{SIGNED_IN.go}</Link>}
            signedOut={<Link href="/login" className={buttonQuiet}>Sign in</Link>}
          />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
