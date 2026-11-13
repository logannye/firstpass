// A stored instant, said as a date or a clock time in one time zone. With no
// zone given it is the zone of whoever runs it: the reader's in a browser,
// the server's on the server. components/site/LocalTime.tsx uses both.
export function formatInstant(iso: string, kind: 'date' | 'time', timeZone?: string): string {
  const options: Intl.DateTimeFormatOptions = kind === 'date'
    ? { year: 'numeric', month: 'long', day: 'numeric' }
    : { hour: 'numeric', minute: '2-digit' };
  const text = new Intl.DateTimeFormat('en-US', { ...options, timeZone }).format(new Date(iso));
  // Newer runtimes put a narrow no-break space before AM and PM. A plain
  // space reads the same and is the same text on the server and in a browser.
  return text.replace(/ /g, ' ');
}

// What the server says before the page is live in a browser. It cannot know
// the reader's zone, so it says UTC, and says that it is UTC, for a date as
// for a time: a date is another day for a reader far enough from Greenwich,
// and these words stay on the page if the page never comes alive.
export function instantInUtc(iso: string, kind: 'date' | 'time'): string {
  return `${formatInstant(iso, kind, 'UTC')} UTC`;
}
