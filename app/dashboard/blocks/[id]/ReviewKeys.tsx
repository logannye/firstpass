'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// The left and right arrow keys, as Previous and Next. The page's own links
// do the same thing and are what a reader without a keyboard uses; this only
// saves reaching for them. It draws nothing.
//
// A key pressed with Shift, Control, Alt or Command is the browser's (Alt
// with an arrow is Back), and a key pressed in a field is that field's.
export function ReviewKeys({ previous, next }: { previous: string | null; next: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const href = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null;
      if (!href) return;
      event.preventDefault();
      router.push(href);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, previous, next]);
  return null;
}
