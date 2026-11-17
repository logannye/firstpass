import { billingOffersLive } from '@/lib/billing/runtime';
import Link from 'next/link';
import { GUIDES } from '@/lib/site/guides';
import { Wordmark } from './Wordmark';

export const buttonPrimary =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md bg-chrome px-5 py-3 text-base font-semibold text-white ' +
  'transition-colors hover:bg-chrome-deep disabled:cursor-not-allowed disabled:opacity-60';
export const buttonQuiet =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-4 py-3 text-base font-semibold text-chrome ' +
  'underline-offset-4 hover:underline';

// The landing page's header: the name, and the way back in for someone who
// already has an account. Nothing else. Creating an account is the form
// directly underneath, and a second button for it here, or links that jump
// down the page, would only be more to choose between before reaching it.
export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5 sm:gap-6 sm:px-8">
      <Wordmark className="text-chrome" />
      <Link href="/login" className={`${buttonQuiet} !px-2 !py-2 sm:!px-3`}>Sign in</Link>
    </header>
  );
}

export function Disclaimer({ className = '' }: { className?: string }) {
  return (
    <p className={className}>
      firstpass is an independent practice tool. It is not affiliated with, endorsed by, or produced by the
      FSMB or the NBME. USMLE is a joint program of the FSMB and the NBME.
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div>
          <Wordmark className="text-chrome" />
          <Disclaimer className="mt-3 max-w-[62ch] text-sm leading-relaxed text-muted" />
        </div>
        {/* Two rows: the pages written to be read, then the account and the
            small print. */}
        <nav aria-label="Footer" className="flex flex-col gap-y-2 text-sm text-muted md:items-end">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href={GUIDES.examScreen.path} className="hover:text-ink">{GUIDES.examScreen.short}</Link>
            <Link href={GUIDES.testDay.path} className="hover:text-ink">{GUIDES.testDay.short}</Link>
            <Link href={GUIDES.changes2026.path} className="hover:text-ink">{GUIDES.changes2026.short}</Link>
            <Link href={GUIDES.fullRehearsal.path} className="hover:text-ink">{GUIDES.fullRehearsal.short}</Link>
            {billingOffersLive() && <Link href="/pricing" className="hover:text-ink">Plans</Link>}
            <Link href="/about" className="hover:text-ink">About</Link>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/login" className="hover:text-ink">Sign in</Link>
            <Link href="/signup" className="hover:text-ink">Create account</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <Link href="/credits" className="hover:text-ink">Image credits</Link>
          </div>
        </nav>
      </div>
    </footer>
  );
}
