import { signedInAs } from '@/lib/site/signed-in-copy';
import { currentViewer } from '@/lib/site/viewer';

// The server components that draw a public page for its reader. Each place
// that invites a visitor to sign in or to create an account wraps that
// invitation, unchanged, as `signedOut`, and says in `signedIn` what a reader
// who already has an account sees there. The page is drawn once, on the
// server, so a signed-in reader is never shown the invitation first.
//
// A visitor, and so every crawler, gets the `signedOut` branch and nothing
// more: these add no element of their own.
export async function ForViewer({ signedIn, signedOut = null }: {
  signedIn: React.ReactNode;
  signedOut?: React.ReactNode;
}) {
  return <>{(await currentViewer()) ? signedIn : signedOut}</>;
}

// "You are signed in as …", so the reader can see which account this is.
export async function SignedInAs({ className }: { className?: string }) {
  const viewer = await currentViewer();
  return viewer ? <p className={className}>{signedInAs(viewer.email)}</p> : null;
}

// The account's email alone, for the header.
export async function ViewerEmail({ className }: { className?: string }) {
  const email = (await currentViewer())?.email;
  return email ? <span className={className}>{email}</span> : null;
}
