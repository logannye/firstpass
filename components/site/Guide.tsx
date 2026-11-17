import Link from 'next/link';
import { GUIDES, longDate, type Guide } from '@/lib/site/guides';
import { SIGNED_IN } from '@/lib/site/signed-in-copy';
import { guideGraph } from '@/lib/site/structured-data';
import { SITE_URL } from '@/lib/site/url';
import { JsonLd } from './JsonLd';
import { SignedInLinks, SiteFooter, buttonPrimary, buttonQuiet } from './SiteChrome';
import { ForViewer } from './Viewer';
import { Wordmark } from './Wordmark';

export type GuideSection = { id: string; title: string; body: React.ReactNode };

// The tables on the guide pages: a rule between rows, the row's name in ink,
// what is said about it in the muted colour.
export const guideTable = 'mt-6 w-full max-w-[44rem] border-collapse text-left text-base leading-snug';
export const guideRow = 'border-t border-rule last:border-b';
export const guideTh = 'py-3 pr-5 align-top font-semibold text-ink';
export const guideTd = 'py-3 align-top text-muted';

// The filled button on the closing band, which is the site's blue.
const onChromeButton =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md bg-white px-6 py-3.5 text-base font-semibold text-chrome transition-colors hover:bg-mist';

// One frame for the pages that answer a search (lib/site/guides.ts): the
// answer in the first screen, a figure the full width of the page, then the
// sections in one readable column, with a list of them beside it at desktop
// widths. Every guide ends the same way: at the sample block, and at account
// creation. A reader who is signed in needs neither, so for them the header
// and that last band lead to the dashboard instead (./Viewer.tsx).
//
// Under the answer the page says the day its statements about the exam were
// last checked (`guide.checked`), and the same day is in the structured data
// printed with it. A reader, a search engine and an assistant all weigh a
// page about a changing exam by its date.
//
// Under the last section the page lists the other guides, so each one leads
// to all the others from its own column and not only from the footer.
export function GuidePage({ guide, title, lede, note, figure, sections, close }: {
  guide: Guide;
  title: string;
  lede: React.ReactNode;
  note?: React.ReactNode;
  figure?: React.ReactNode;
  sections: GuideSection[];
  close: { title: string; text: string };
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={guideGraph(guide, SITE_URL)} />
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

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="pb-10 pt-12 sm:pb-14 sm:pt-20">
            <h1 className="max-w-[20ch] text-balance font-display text-[2.5rem] font-medium leading-[1.06] tracking-[-0.02em] text-ink sm:text-6xl">
              {title}
            </h1>
            <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-muted sm:text-xl sm:leading-relaxed">{lede}</p>
            {note && <p className="mt-4 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted">{note}</p>}
            <p className="mt-4 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted">
              Checked against what the USMLE publishes on <time dateTime={guide.checked}>{longDate(guide.checked)}</time>.
            </p>
          </div>

          {figure}

          <div className="grid gap-x-16 pb-20 pt-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:pb-28">
            <nav aria-label="On this page" className="hidden pt-14 lg:block">
              <ol className="sticky top-10 space-y-2.5 border-l border-rule pl-5 text-[0.9375rem] leading-snug text-muted">
                {sections.map((s) => (
                  <li key={s.id}><a href={`#${s.id}`} className="hover:text-ink">{s.title}</a></li>
                ))}
              </ol>
            </nav>

            <div className="legal min-w-0">
              {sections.map((s) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-8">
                  <h2 id={`${s.id}-title`}>{s.title}</h2>
                  {s.body}
                </section>
              ))}
              <nav aria-label="More guides">
                <h2>The other guides</h2>
                <ul>
                  {Object.values(GUIDES).filter((other) => other.path !== guide.path).map((other) => (
                    <li key={other.path}><Link href={other.path}>{other.link}</Link></li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>

        <section className="on-chrome bg-chrome text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:py-24">
            <div>
              <h2 className="text-balance font-display text-[2.25rem] font-medium leading-[1.08] tracking-[-0.015em] sm:text-5xl">
                {close.title}
              </h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/80">
                <ForViewer signedIn={SIGNED_IN.nextBlock} signedOut={close.text} />
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:shrink-0">
              <ForViewer
                signedIn={
                  <Link href="/dashboard" className={onChromeButton}>{SIGNED_IN.go}</Link>
                }
                signedOut={<>
                  {/* A plain link: /sample is the exam shell, served by a route
                      handler, and not a page the router can move to. */}
                  <a href="/sample" className={onChromeButton}>
                    Try a sample block
                  </a>
                  <Link href="/signup" className="whitespace-nowrap text-base font-semibold text-white underline underline-offset-4 hover:text-white/80">
                    Create account
                  </Link>
                </>}
              />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
