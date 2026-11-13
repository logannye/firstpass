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
