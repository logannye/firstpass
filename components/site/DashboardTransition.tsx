'use client';

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { DashboardEntry } from './DashboardEntry';

type Origin = { pathname: string; link: HTMLAnchorElement; scrollY: number };
type Begin = (link: HTMLAnchorElement) => () => void;
const BeginDashboardTransition = createContext<Begin | null>(null);

export function useDashboardTransition() {
  return useContext(BeginDashboardTransition);
}

export function DashboardTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [origin, setOrigin] = useState<Origin | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const showing = origin !== null && pathname === origin.pathname;

  const begin = useCallback<Begin>(link => {
    const visit = { pathname: window.location.pathname, link, scrollY: window.scrollY };
    setOrigin(visit);
    return () => setOrigin(current => current === visit ? null : current);
  }, []);

  useLayoutEffect(() => {
    if (!showing || !origin) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
    return () => {
      // A cancelled or failed transition returns the original page, its scroll
      // position and its activating control. Next owns focus on a successful
      // navigation and on subsequent back/forward visits.
      if (window.location.pathname !== origin.pathname) return;
      requestAnimationFrame(() => {
        if (origin.link.isConnected && window.location.pathname === origin.pathname) {
          window.scrollTo(0, origin.scrollY);
          origin.link.focus({ preventScroll: true });
        }
      });
    };
  }, [showing, origin]);

  return (
    <BeginDashboardTransition.Provider value={begin}>
      <div hidden={showing} inert={showing} style={{ display: showing ? 'none' : 'contents' }}>
        {children}
      </div>
      {showing && <DashboardEntry headingRef={heading} />}
    </BeginDashboardTransition.Provider>
  );
}
