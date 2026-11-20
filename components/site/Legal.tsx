import Link from 'next/link';
import { LEGAL } from '@/lib/site/legal';
import { SignedInLinks, SiteFooter, buttonPrimary, buttonQuiet } from './SiteChrome';
import { ForViewer } from './Viewer';
import { Wordmark } from './Wordmark';

export type LegalSection = { id: string; title: string; body: React.ReactNode };

// The address a reader writes to. Until one is set the gap is shown marked, so
// nobody previewing the page mistakes it for finished; lib/site/legal.ts keeps
// that state out of production.
export function ContactEmail() {
  if (!LEGAL.contactEmail) {
    return <mark className="bg-mark px-1 text-ink">[contact address not set]</mark>;
  }
  return <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;
}

// Who "we" is on both pages, as one phrase from lib/site/legal.ts, so the
// policy and the terms cannot name different people.
export function Operator() {
  return <>{LEGAL.operator}, {LEGAL.operatorIs} in {LEGAL.operatorLocation}</>;
}

// One frame for the long-form pages: a list of the sections beside the text at
// desktop widths, a single readable column below that. The effective date is
// the date of the policies; a page that is not one (the image credits) leaves
// it off with dated={false}.
export function LegalPage({ title, intro, sections, dated = true, effective = LEGAL.effective }: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
  dated?: boolean;
  effective?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:gap-6 sm:px-8">
          <Wordmark className="text-chrome" />
          <ForViewer
            signedIn={<SignedInLinks />}
            signedOut={
              <div className="flex items-center gap-1 sm:gap-2">
                <Link href="/login" className={`${buttonQuiet} !px-2 !py-2 text-[0.9375rem] sm:!px-3`}>Sign in</Link>
                <Link href="/signup" className={`${buttonPrimary} !px-3 !py-2 text-[0.9375rem] sm:!px-4`}>Create account</Link>
              </div>
            }
          />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-x-16 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ol className="sticky top-10 space-y-2.5 border-l border-rule pl-5 text-[0.9375rem] leading-snug text-muted">
            {sections.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="hover:text-ink">{s.title}</a></li>
            ))}
          </ol>
        </nav>

        <main className="legal min-w-0">
          <h1 className="font-display text-[2.5rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink sm:text-5xl">
            {title}
          </h1>
          {dated && <p className="!mt-4 text-[0.9375rem] !text-muted">Effective {effective}</p>}
          <div className="mt-8 text-lg">{intro}</div>
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-8">
              <h2 id={`${s.id}-title`}>{s.title}</h2>
              {s.body}
            </section>
          ))}
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}
