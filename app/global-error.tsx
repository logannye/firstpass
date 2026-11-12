'use client';

// Shown when the root layout itself throws, which app/error.tsx cannot catch
// because it lives inside that layout. This file replaces the whole document,
// so it brings its own <html> and <body> and its own few styles: the site's
// stylesheet and fonts belong to the layout that just failed.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0, minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: 'center',
          padding: '0 20px', background: '#fff', color: '#0f1e29',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        <title>Something went wrong | firstpass</title>
        <main style={{ maxWidth: '40rem', margin: '0 auto', width: '100%' }}>
          <p style={{ margin: 0, color: '#004976', fontSize: '1.375rem', fontFamily: 'Georgia, serif' }}>firstpass</p>
          <h1 style={{ margin: '2rem 0 0', fontSize: '2.25rem', lineHeight: 1.1, fontWeight: 500, fontFamily: 'Georgia, serif' }}>
            Something went wrong on our side.
          </h1>
          <p style={{ margin: '1.25rem 0 0', fontSize: '1.125rem', lineHeight: 1.6, color: '#4b5d6b' }}>
            The site could not be shown. Your account and your practice record are not affected.
          </p>
          {error.digest ? (
            <p style={{ margin: '0.75rem 0 0', fontSize: '0.875rem', color: '#4b5d6b' }}>
              If you write to us about it, include this reference: <code>{error.digest}</code>
            </p>
          ) : null}
          <p style={{ margin: '2rem 0 0' }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                font: 'inherit', fontWeight: 600, color: '#fff', background: '#004976', border: 0,
                borderRadius: 6, padding: '0.75rem 1.25rem', cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </p>
        </main>
      </body>
    </html>
  );
}
