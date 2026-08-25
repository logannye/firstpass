import { signIn } from './actions';

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;

  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-semibold">Sign in</h1>

      {error === 'link' && (
        <p className="mt-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
          That sign-in link has already been used or has expired. Each link works
          once. Ask for a fresh one, or sign in with your password below.
        </p>
      )}

      {error && error !== 'link' && (
        <p className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          That email and password did not match.
        </p>
      )}

      <form action={signIn} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next ?? '/dashboard'} />
        <input
          name="email" type="email" required autoComplete="email"
          placeholder="Email"
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
        <input
          name="password" type="password" required autoComplete="current-password"
          placeholder="Password"
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="w-full rounded bg-slate-900 px-4 py-2 text-white">
          Sign in
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-500">
        Accounts are invite-only while firstpass is in development.
      </p>
    </main>
  );
}
