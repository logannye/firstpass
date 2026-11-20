'use client';

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { useDashboardTransition } from './DashboardTransition';

function DashboardLinkLabel({ children, anchor }: {
  children: ReactNode; anchor: RefObject<HTMLAnchorElement | null>;
}) {
  const { pending } = useLinkStatus();
  const begin = useDashboardTransition();
  useLayoutEffect(() => {
    if (pending && begin && anchor.current) return begin(anchor.current);
  }, [pending, begin, anchor]);
  return children;
}

export function DashboardLink({ children, className }: { children: ReactNode; className: string }) {
  const anchor = useRef<HTMLAnchorElement>(null);
  return (
    <Link ref={anchor} href="/dashboard" className={className}>
      <DashboardLinkLabel anchor={anchor}>{children}</DashboardLinkLabel>
    </Link>
  );
}
