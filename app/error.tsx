'use client';

import { useEffect } from 'react';
import { Wordmark } from '@/components/site/Wordmark';
import { buttonPrimary, buttonQuiet } from '@/components/site/SiteChrome';

// Shown when a page throws while it renders. Without this file the visitor
// gets the framework's bare "Application error" line. The exam screen is not
// a page (it is served by a route handler), so this never replaces a block in
// progress.
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // The browser console is the only record until error tracking is added.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl items-center px-5 py-4 sm:px-8">
          <Wordmark className="text-chrome" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-20 sm:px-8">
        <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-6xl">
          Something went wrong on our side.
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-muted">
          This page could not be shown. Your account and your practice record are not affected.
        </p>
        {error.digest ? (
          <p className="mt-3 text-sm text-muted">
            If you write to us about it, include this reference: <code>{error.digest}</code>
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => retry()} className={buttonPrimary}>Try again</button>
          {/* A plain link, so the home page is loaded fresh and not from the
              state that just failed. */}
          <a href="/" className={buttonQuiet}>Go to the home page</a>
        </div>
      </main>
    </div>
  );
}
