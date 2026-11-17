import { cache } from 'react';
import { accessFor } from '@/lib/billing/membership';
import { serviceClient } from '@/lib/exam/db';
import { currentViewer } from '@/lib/site/viewer';

// Which plan the reader of the plans page holds, so the page can say
// "Your current plan" where it would otherwise invite them to sign up or to
// buy what they have.
//
// A visitor holds none, and the database is not asked. For a reader who is
// signed in the answer is the one the dashboard and /full-access act on
// (accessFor). On the page it only chooses the words on a card: buying is
// still decided by /full-access and the billing routes, which read the
// account again.
//
// It is not a pure read. accessFor calls ensure_billing_launch_membership,
// which makes the account's membership record, and its founding grant if it
// is owed one, the first time it is asked. The dashboard makes the same call,
// and asking twice changes nothing.
//
// If the reading fails the answer is 'unknown': the page names no plan as
// theirs and keeps the way to buy. A page that sells must not go down because
// one account's record could not be read.
export type HeldPlan = 'signed_out' | 'free' | 'full' | 'unknown';

export const heldPlan = cache(async (): Promise<HeldPlan> => {
  const viewer = await currentViewer();
  if (!viewer) return 'signed_out';
  try {
    const access = await accessFor(serviceClient(), viewer.id);
    if (typeof access?.full !== 'boolean') throw new Error('no answer');
    return access.full ? 'full' : 'free';
  } catch {
    console.error('pricing: plan unavailable');
    return 'unknown';
  }
});

// Draws the one branch for the plan held, and adds no element of its own.
export async function ForPlan({ signedOut, free, full, unknown }: {
  signedOut: React.ReactNode;
  free: React.ReactNode;
  full: React.ReactNode;
  unknown: React.ReactNode;
}) {
  const branches: Record<HeldPlan, React.ReactNode> = { signed_out: signedOut, free, full, unknown };
  return <>{branches[await heldPlan()]}</>;
}
