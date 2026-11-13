'use client';

import { useSyncExternalStore } from 'react';
import { formatInstant, instantInUtc } from '@/lib/site/local-time';

// Nothing to subscribe to: the reader's time zone does not change under the page.
const never = () => () => {};

// A date or a clock time in the reader's own time zone. The server cannot
// know that zone, so the HTML it sends says the date or the time in UTC and
// labels it, and the page replaces it with the reader's as soon as it is
// live. The two snapshots are what keeps that from being reported as a
// mismatch.
export function LocalTime({ iso, kind }: { iso: string; kind: 'date' | 'time' }) {
  const text = useSyncExternalStore(
    never,
    () => formatInstant(iso, kind),
    () => instantInUtc(iso, kind),
  );
  return <time dateTime={iso}>{text}</time>;
}
