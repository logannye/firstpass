# The site knows when you are signed in

## What was asked

Logan, signed in to a free account on the live site, opened `/` and `/pricing` and was shown "Sign in",
"Create your account" and "Create a free account". He asked that a signed-in reader stay signed in across
the whole site, and that every page show it, with the polish of a designed product.

## What is true today (read 2026-11-16)

- The session itself already lasts. `proxy.ts` runs on every page, public ones included, and refreshes the
  sign-in cookie there. Nobody is being signed out.
- `/login` and `/signup` already send a signed-in visitor on to the dashboard. `/full-access` already sends
  each visitor to the step they are on.
- The gap is only in what the public pages draw. None of them asks who is reading. The landing page, the
  plans page, the four guides, `/about`, `/privacy`, `/terms`, `/credits` and the "not found" page draw the
  same header, footer and invitations for everyone.
- Every one of those pages is already rendered per request (`dynamic = 'force-dynamic'` in the root layout)
  and is sent `Cache-Control: private, no-cache, no-store` (read on the live site). So a page can be drawn
  for its reader on the server with no flash of the signed-out page, and no shared cache can hand one
  reader's page to another.

## Goals

1. On every public page, a signed-in reader sees that they are signed in, and is never invited to sign in or
   to create an account.
2. One step from any page to the dashboard.
3. The plans page says which plan the reader has.
4. A signed-out visitor, and so every crawler, is sent exactly what they are sent today.

Not goals: a redesign of the signed-out pages, a menu of account settings, any change to how sign-in works,
the exam shell and its sample block (a static page, which ends on a "Create account" link that already
sends a signed-in reader to the dashboard).

What would make this a failure: a public page that breaks when the session cannot be read; a signed-in page
served to someone else; a changed page for crawlers.

## Approaches

1. **Read the session on the server, once per request, in a small server component that draws one of two
   branches. (Chosen.)** No flash, nothing new for the browser to download. The pages themselves stay as
   they are: the component sits where an invitation is today, with today's markup as its signed-out branch.
2. Read the session in the browser and swap the links after the page loads. The page would show "Sign in"
   for a moment to a signed-in reader, on every page. That flash is the opposite of what was asked.
3. Send a signed-in visitor from `/` straight to the dashboard. Fast for a returning student, but the
   landing page could then never be read while signed in, and the other pages would still need 1. It can be
   added on top of 1 later in a few lines if Logan prefers it. **This is the one choice here that is
   plainly his to overrule.**

## The design

**Who is reading.** `lib/site/viewer.ts` exports `currentViewer()`: the reader's id and email, or `null`.
It reads the cookie the proxy has already refreshed and checks the token's signature
(`supabase.auth.getClaims()`), the same check the proxy makes. It is wrapped in React's `cache`, so one
request asks once however many places draw from it. It never throws: if the session cannot be read, the
page is drawn signed out. It decides only what is drawn. Access is still decided where it is today (the
proxy, the dashboard, the API).

`components/site/Viewer.tsx` holds the server components that use it: `ForViewer`, which draws its
`signedIn` or its `signedOut` branch, and `SignedInAs`, which prints the sentence with the email. Each
place that invites a visitor today wraps that invitation, unchanged, as the `signedOut` branch.

**The words.** Every word a signed-in reader is newly shown lives in `lib/site/signed-in-copy.ts`, so they
can be read and approved in one place:

| Where | Words |
| --- | --- |
| Header and footer | "Dashboard" |
| Footer; under the landing card | "Sign out"; "Not you?" |
| Buttons in a page | "Go to your dashboard" |
| Landing card | "Welcome back" / "You are signed in as {email}." |
| Closing band, landing page and guides | "Your next block starts from your dashboard." |
| Plans page, the plan held | "Your current plan" |
| Plans page, full access held | "You have full access." / "See your plan" |

**Header (every public page).** Signed out: as today. Signed in: the reader's email in the muted colour
(from tablet width up, cut with an ellipsis if long) and one filled button, "Dashboard". It is the same
pair the dashboard's own header has (email, then an action), so the top of the site reads the same wherever
the reader is.

**Footer.** "Sign in" and "Create account" become "Dashboard" and "Sign out".

**Landing page.** The "Create your account" card and "Already have an account? Sign in" become a card of
the same shape: "Welcome back", "You are signed in as …", a full-width "Go to your dashboard" button, and
under the card "Not you? Sign out". The closing band's "Create an account and take your first block today"
and its two links become the one sentence above and one button.

**Guides.** The header and footer as above. The closing band becomes the one sentence and one button. The
sentence "An account is free.", in the two guides that have it, is left out.

**Plans page.** For a signed-in reader the page reads their access (the reader the dashboard and
`/full-access` already use). Free plan held: the Free card says "Your current plan" where it said "Create a
free account"; the Full access card is unchanged, and its button already leads a signed-in reader straight
to the purchase. Full access held: the Full access card says "You have full access." with "See your plan"
(to the dashboard's plan section) in place of the button and the refund line, and the Free card has no
action. Access unreadable: the Free card has no action, no plan is named as theirs, and the rest is unchanged.

**`/about`, `/privacy`, `/terms`, `/credits`, "not found".** Header and footer as above. "Not found" offers
"Go to your dashboard" in place of "Sign in".

## How it is held

- Unit tests render each frame and page signed out and signed in.
- Signed-out pages are compared byte for byte with a capture taken from `main` before the change.
- A browser-tier test signs a test account in (the tier's own way: no password, no email sent) and reads
  every public page: no link to `/login` or `/signup`, a link to `/dashboard`, the account's email.
  The web tier runs with billing off, so the plans page is held by unit tests only.

## Left to the builder

Class names and spacing, within the site's existing buttons and type.
