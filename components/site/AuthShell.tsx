import Link from 'next/link';
import { PRACTICE_QUESTIONS } from '@/lib/site/product-facts';
import { Disclaimer } from './SiteChrome';
import { Wordmark } from './Wordmark';

// One frame for every account screen: the form on the left, a quiet brand
// panel on the right at desktop widths. The panel repeats the product's own
// facts and nothing else.
export function AuthShell({ title, lead, children, footer }: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Wordmark className="text-chrome" />
        <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-[2.25rem] font-medium leading-[1.1] tracking-[-0.015em] text-ink">
            {title}
          </h1>
          {lead && <p className="mt-3 leading-relaxed text-muted">{lead}</p>}
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-[0.9375rem] text-muted">{footer}</p>}
        </main>
        <div className="max-w-[70ch] text-xs leading-relaxed text-muted">
          <Disclaimer />
          <p className="mt-2 flex gap-4">
            <Link href="/privacy" className="underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
            <Link href="/terms" className="underline-offset-4 hover:text-ink hover:underline">Terms</Link>
          </p>
        </div>
      </div>

      <aside className="on-chrome hidden bg-chrome text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        <p className="font-display text-[2.75rem] font-medium leading-[1.08] tracking-[-0.015em]">
          Walk in having done this before.
        </p>
        <dl className="grid gap-6 border-t border-white/25 pt-8 text-white/80">
          <div>
            <dt className="text-lg font-semibold text-white">{PRACTICE_QUESTIONS} original Step 1 questions</dt>
            <dd className="mt-1 leading-relaxed">Practice with mixed blocks or focus on the organ system or subject you’re studying.</dd>
          </div>
          <div>
            <dt className="text-lg font-semibold text-white">Pixel-matched exam screen</dt>
            <dd className="mt-1 leading-relaxed">The question list, clock, lab values, calculator and strikeout are where you’ll find them on test day.</dd>
          </div>
          <div>
            <dt className="text-lg font-semibold text-white">The eight-hour rehearsal</dt>
            <dd className="mt-1 leading-relaxed">Fourteen timed blocks and 55 minutes of break.</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
