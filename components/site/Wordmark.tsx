import Link from 'next/link';

// The mark is a chosen answer: the exam's radio button, filled in.
export function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="10" cy="10" r="3.5" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ href = '/', className = '' }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label="firstpass home"
      className={`inline-flex items-center gap-2 font-display text-[1.375rem] font-medium tracking-[-0.01em] ${className}`}
    >
      <Mark className="h-[1.05rem] w-[1.05rem]" />
      firstpass
    </Link>
  );
}
