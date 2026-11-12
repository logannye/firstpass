import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Notice } from '@/components/site/FormControls';
import { Disclaimer, buttonPrimary } from '@/components/site/SiteChrome';
import { Wordmark } from '@/components/site/Wordmark';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false, follow: false } };

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // proxy.ts lets a request through on a token whose signature is good, and a
  // token outlives a deleted account by up to an hour. This asks the sign-in
  // service, so it is where such a session is turned away.
  if (!data.user) redirect('/login');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Wordmark href="/dashboard" className="text-chrome" />
          <div className="flex items-center gap-4 text-[0.9375rem]">
            <span className="hidden text-muted sm:inline">{data.user?.email}</span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="font-semibold text-chrome underline-offset-4 hover:underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-14 sm:px-8 sm:py-20">
        {/* Where a password reset or change ends: the answer to "did that work?" */}
        {notice === 'password-changed' && (
          <div className="mb-10 max-w-[56ch]">
            <Notice tone="info">Your password has been changed.</Notice>
          </div>
        )}
        <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl">
          Ready when you are.
        </h1>
        <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">
          The exam opens on its start screen, where you choose between a full exam day and a single study
          block. If you left a block or an exam day unfinished, it picks up where you stopped.
        </p>
        {/* A plain link: /exam is the exam shell, served by a route handler,
            and not a page the router can move to. As a router link it was
            fetched ahead of time on every visit here, and that request never
            finished. */}
        <a href="/exam" className={`${buttonPrimary} mt-8`}>Open the exam</a>

        <dl className="mt-16 grid gap-x-12 gap-y-8 border-t border-rule pt-10 sm:grid-cols-2">
          <div>
            <dt className="text-lg font-semibold text-ink">Exam day</dt>
            <dd className="mt-1.5 max-w-[46ch] leading-relaxed text-muted">
              Fourteen 30-minute blocks of 20 questions, an optional tutorial and 55 minutes of break time.
              Eight hours on the clock, and no score at the end, as on the real exam.
            </dd>
          </div>
          <div>
            <dt className="text-lg font-semibold text-ink">Study block</dt>
            <dd className="mt-1.5 max-w-[46ch] leading-relaxed text-muted">
              10, 20, 30 or 40 questions at 90 seconds each. End the block to see your score and the
              answer key.
            </dd>
          </div>
        </dl>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-6 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Disclaimer className="max-w-[70ch] text-xs leading-relaxed text-muted" />
          {/* Four links do not fit one line on a phone. They wrap as whole
              links, never in the middle of one. */}
          <nav aria-label="Footer" className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link href="/privacy" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
            <Link href="/terms" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Terms</Link>
            <Link href="/account/password" className="whitespace-nowrap font-semibold text-chrome underline-offset-4 hover:underline">
              Change password
            </Link>
            <Link href="/account/delete" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">
              Delete account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
