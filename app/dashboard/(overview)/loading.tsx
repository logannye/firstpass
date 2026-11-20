import { Wordmark } from '@/components/site/Wordmark';
import { buttonPrimary } from '@/components/site/SiteChrome';
import { EXAM_LINKS } from '@/lib/exam/launch-link';

export default function DashboardLoading() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-5xl items-center px-5 py-4 sm:px-8">
          <Wordmark href="/dashboard" className="text-chrome" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl">
          Your dashboard
        </h1>
        <p role="status" className="mt-4 text-lg leading-relaxed text-muted">Loading your practice history…</p>
        <a href={EXAM_LINKS.study} className={`${buttonPrimary} mt-8`}>Open practice</a>
      </main>
    </div>
  );
}
