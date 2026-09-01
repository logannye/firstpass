import { setPassword } from './actions';
import { createClient } from '@/lib/supabase/server';

export default async function SetPassword({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-semibold">Set a password</h1>
      <p className="mt-2 text-sm text-slate-600">for {data.user?.email}</p>

      {error && (
        <p className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error === 'short'
            ? 'Use at least 12 characters.'
            : 'That did not work. Request a fresh link and try again.'}
        </p>
      )}

      <form action={setPassword} className="mt-6 space-y-4">
        <input
          name="password" type="password" required minLength={12}
          autoComplete="new-password" placeholder="New password (12+ characters)"
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="w-full rounded bg-slate-900 px-4 py-2 text-white">
          Save password
        </button>
      </form>
    </main>
  );
}
