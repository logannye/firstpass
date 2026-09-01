import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">firstpass</h1>
      <p className="mt-4 text-lg text-slate-600">
        Practice blocks in a faithful replica of the Step 1 exam interface.
      </p>
      <Link
        href="/login"
        className="mt-8 inline-block rounded bg-slate-900 px-5 py-2.5 text-white"
      >
        Sign in
      </Link>
      <p className="mt-16 text-xs text-slate-500">
        Not affiliated with, endorsed by, or produced by the FSMB or the NBME.
      </p>
    </main>
  );
}
