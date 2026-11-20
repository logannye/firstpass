'use client';

import type { ReactNode } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { EXAM_LINKS } from '@/lib/exam/launch-link';

function DashboardLinkLabel({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span aria-live="polite" data-dashboard-pending={pending || undefined}>
      {pending ? 'Opening dashboard…' : children}
    </span>
  );
}

// Next tracks real navigation pending state; opening a new tab, reprising
// history, and cancellable transitions retain the native Link behavior.
export function DashboardLink({ children, className, quickPractice = false }: {
  children: ReactNode; className: string; quickPractice?: boolean;
}) {
  return (
    <>
      <Link href="/dashboard" className={`dashboard-link ${className}`}>
        <DashboardLinkLabel>{children}</DashboardLinkLabel>
      </Link>
      {quickPractice && (
        <a href={EXAM_LINKS.study} className="dashboard-practice text-sm font-semibold underline underline-offset-4">
          Open practice
        </a>
      )}
    </>
  );
}
