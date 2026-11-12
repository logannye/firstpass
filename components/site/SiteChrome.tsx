import Link from 'next/link';
import { Wordmark } from './Wordmark';

export const buttonPrimary =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md bg-chrome px-5 py-3 text-base font-semibold text-white ' +
  'transition-colors hover:bg-chrome-deep disabled:cursor-not-allowed disabled:opacity-60';
export const buttonQuiet =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-4 py-3 text-base font-semibold text-chrome ' +
  'underline-offset-4 hover:underline';

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5 sm:gap-6 sm:px-8">
      <Wordmark className="text-chrome" />
      <nav aria-label="Sections" className="hidden items-center gap-8 text-[0.9375rem] text-muted md:flex">
        <a href="#exam-screen" className="hover:text-ink">The exam screen</a>
        <a href="#question-bank" className="hover:text-ink">Question bank</a>
        <a href="#exam-day" className="hover:text-ink">Exam day</a>
      </nav>
      <div className="flex items-center gap-1 sm:gap-2">
        <Link href="/login" className={`${buttonQuiet} !px-2 !py-2 text-[0.9375rem] sm:!px-3`}>Sign in</Link>
        <Link href="/signup" className={`${buttonPrimary} !px-3 !py-2 text-[0.9375rem] sm:!px-4`}>Create account</Link>
      </div>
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
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <Link href="/login" className="hover:text-ink">Sign in</Link>
          <Link href="/signup" className="hover:text-ink">Create account</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/credits" className="hover:text-ink">Image credits</Link>
        </nav>
      </div>
    </footer>
  );
}
