'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { buttonPrimary } from '@/components/site/buttons';
import { EXAM_LINKS } from '@/lib/exam/launch-link';

export function StartTenQuestions() {
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    const reset = () => setOpening(false);
    // Back can restore this document with its previous React state.
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  function requestBlock(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Let the browser perform its normal navigation. If storage is unavailable,
    // the same address still opens the exam with ten questions selected.
    try { window.sessionStorage.setItem('firstpass.quick-study', '10'); } catch { /* use setup */ }
    setOpening(true);
  }

  return (
    <a href={EXAM_LINKS.quickStudy} onClick={requestBlock}
      onKeyDown={event => { if (event.key === 'Escape') setOpening(false); }}
      aria-describedby="study-block-timing" aria-live="polite" className={buttonPrimary}>
      {opening ? 'Opening practice…' : 'Start 10 questions'}
    </a>
  );
}
