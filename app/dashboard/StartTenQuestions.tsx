'use client';

import type { MouseEvent } from 'react';
import { buttonPrimary } from '@/components/site/buttons';
import { EXAM_LINKS } from '@/lib/exam/launch-link';

export function StartTenQuestions() {
  function requestBlock(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Let the browser perform its normal navigation. If storage is unavailable,
    // the same address still opens the exam with ten questions selected.
    try { window.sessionStorage.setItem('firstpass.quick-study', '10'); } catch { /* use setup */ }
  }

  return <a href={EXAM_LINKS.quickStudy} onClick={requestBlock} aria-describedby="study-block-timing" className={buttonPrimary}>Start 10 questions</a>;
}
