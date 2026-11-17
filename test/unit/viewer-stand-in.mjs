// A stand-in for components/site/Viewer.tsx in tests that render a page or a
// frame without a server: the real components are async and read the request's
// cookies. `who` answers who is reading at the moment of the render, so one
// loaded page can be drawn for a visitor and for a signed-in reader.
import * as jsx from 'react/jsx-runtime';
import { signedInAs } from '../../lib/site/signed-in-copy.ts';

export const viewerStandIn = (who = () => null) => ({
  ForViewer: ({ signedIn, signedOut = null }) => (who() ? signedIn : signedOut),
  SignedInAs: ({ className }) => (who() ? jsx.jsx('p', { className, children: signedInAs(who().email) }) : null),
  ViewerEmail: ({ className }) => (who()?.email ? jsx.jsx('span', { className, children: who().email }) : null),
});

// The same for app/pricing/PlanHeld.tsx: `which` answers what plan the reader
// holds ('signed_out', 'free', 'full' or 'unknown').
export const planStandIn = (which = () => 'signed_out') => ({
  ForPlan: ({ signedOut, free, full, unknown }) => ({ signed_out: signedOut, free, full, unknown })[which()] ?? null,
});
