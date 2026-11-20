import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/site/Wordmark';
import { buttonPrimary } from '@/components/site/SiteChrome';

// Where a deleted account lands. Public, because by the time it is shown
// there is no account to be signed in to, and outside /account for the same
// reason: proxy.ts sends every signed-out request under /account to sign-in.
export const metadata: Metadata = { title: 'Account deleted', robots: { index: false, follow: false } };

export default function Goodbye() {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <Wordmark className="text-chrome" />
      <main className="mx-auto flex w-full max-w-[34rem] flex-1 flex-col justify-center py-16">
        <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl">
          Your account has been deleted.
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          Your sign-in and your practice record, including saved Study Mode notes and highlights,
          have been deleted from our database. Clear this site&rsquo;s data to remove any local
          copies and settings from your browser.
        </p>
        <p className="mt-8">
          <Link href="/" className={buttonPrimary}>Back to firstpass</Link>
        </p>
      </main>
    </div>
  );
}
