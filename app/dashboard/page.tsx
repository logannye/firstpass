import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export default async function Dashboard() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <h1 className="text-2xl font-semibold">firstpass</h1>
      <p className="mt-2 text-sm text-slate-600">Signed in as {data.user?.email}</p>

      <Link
        href="/exam"
        className="mt-8 inline-block rounded bg-slate-900 px-5 py-2.5 text-white"
      >
        Start a block
      </Link>

      <form action="/auth/signout" method="post" className="mt-12">
        <button type="submit" className="text-sm text-slate-500 underline">
          Sign out
        </button>
      </form>
    </main>
  );
}
