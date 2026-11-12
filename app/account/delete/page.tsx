import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/site/AuthShell';
import { createClient } from '@/lib/supabase/server';
import { DeleteForm } from './DeleteForm';

export const metadata: Metadata = { title: 'Delete your account', robots: { index: false, follow: false } };

export default async function DeleteAccount() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // proxy.ts lets a request through on a token whose signature is good, and a
  // token outlives a deleted account by up to an hour. This asks the sign-in
  // service, so it is where such a session is turned away.
  if (!data.user) redirect('/login');

  return (
    <AuthShell
      title="Delete your account"
      lead={
        <>
          This deletes the account for <strong className="font-semibold text-ink">{data.user?.email}</strong>{' '}
          and every block, answer and exam day recorded for it. It cannot be undone.
        </>
      }
      footer={<Link href="/dashboard" className="font-semibold text-chrome underline-offset-4 hover:underline">Keep my account</Link>}
    >
      <DeleteForm />
    </AuthShell>
  );
}
