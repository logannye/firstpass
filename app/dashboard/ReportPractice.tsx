'use client';

import {
  createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { reportPracticeHref } from '@/lib/exam/launch-link';

type Dimension = 'system' | 'discipline';
type TopicCount = { key: string; unseen: number };
type Counts = Record<Dimension, Map<string, number>>;
const Availability = createContext<Counts | null>(null);

function countMap(rows: TopicCount[]): Map<string, number> {
  if (!Array.isArray(rows)) throw new Error('Missing topic availability');
  return new Map(rows.map(row => {
    if (!row || typeof row.key !== 'string' || !Number.isInteger(row.unseen) || row.unseen < 0) {
      throw new Error('Invalid topic availability');
    }
    return [row.key, row.unseen];
  }));
}

export function ReportPracticeAvailability({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const report = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (!enabled || !report.current) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch('/api/block?availability=study', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Study availability unavailable');
        const data = await response.json();
        const counts = { system: countMap(data.systems), discipline: countMap(data.disciplines) };
        if (!controller.signal.aborted) setCounts(counts);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    // One request for the entire report, after the primary dashboard actions have rendered.
    let observer: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); void load(); }
      }, { rootMargin: '400px 0px' });
      observer.observe(report.current);
    } else {
      void load();
    }
    return () => { observer?.disconnect(); controller.abort(); };
  }, [enabled, attempt]);

  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setCounts(null);
      setFailed(false);
      setAttempt(n => n + 1);
      router.refresh(); // Re-read the active session before offering another block.
    };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [router]);

  return (
    <div ref={report}>
      {enabled && failed && <p className="mt-3 text-sm text-muted" role="status">
        Practice availability couldn’t be loaded.{' '}
        <button type="button" className="font-semibold text-chrome underline underline-offset-4"
          onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Retry</button>
      </p>}
      <Availability.Provider key={attempt} value={enabled ? counts : null}>{children}</Availability.Provider>
    </div>
  );
}

export function ReportPracticeAction({ dimension, topic, name }: { dimension: Dimension; topic: string; name: string }) {
  const count = useContext(Availability)?.[dimension].get(topic);
  const [opening, setOpening] = useState(false);
  const href = reportPracticeHref(dimension, topic);
  function start(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    try { window.sessionStorage.setItem('firstpass.quick-study', href); } catch { /* The link opens the selected setup. */ }
    setOpening(true);
  }
  return (
    <div className="flex min-h-7 items-center justify-end text-sm">
      {count !== undefined && (count < 10
        ? <span className="text-muted">{count} unseen remaining</span>
        : <a href={href} onClick={start} onKeyDown={event => { if (event.key === 'Escape') setOpening(false); }}
            aria-live="polite" aria-label={opening ? `Opening practice in ${name}` : `Practice 10 new questions in ${name}`}
            className="inline-flex min-h-7 items-center lg:whitespace-nowrap font-semibold text-chrome underline decoration-chrome/40 underline-offset-4 hover:decoration-chrome focus-visible:outline-2 focus-visible:outline-offset-2">
            {opening ? 'Opening practice…' : 'Practice 10 new questions'}
          </a>)}
    </div>
  );
}
