# Going live

What has to be true before firstpass is public, findable and ready for
strangers to sign up, in the order it should be done. Written from an audit
of the repository, the live site and the two hosting accounts on 2026-11-12.
Tick an item when it is done and checked, not when it is started.

**Owner** is who has to act: **L** is Logan (it needs a purchase, an account,
or a decision), **C** is Claude (code or configuration, shipped by pull
request).

## The stack stays

Vercel for hosting, Supabase for the database and sign-in, GitHub for the
code. Nothing is migrated. A push already builds and deploys, every pull
request gets a preview, the database's rules live in `supabase/migrations/`,
and there are no users to move but also nothing wrong to move away from. A
migration would spend launch time and buy nothing.

What is added, each through Vercel's marketplace where it is offered there
so the keys and billing stay in one place:

| Need | Vendor | Why this one |
|---|---|---|
| Sending email | Resend | The only email provider in Vercel's marketplace; Supabase sends through it over SMTP |
| Error tracking | Rollbar | First relevant result in the marketplace; Sentry is also there and is the alternative |
| Uptime checks | Checkly | The marketplace's monitoring provider |
| Page analytics | Vercel Web Analytics | Built in, no cookies, so no consent banner |
| Bot check on sign-up | Cloudflare Turnstile | Supabase's sign-in service supports it directly |
| Payments, if charging | Stripe | Subscriptions with no catalog |

## What the audit found

- **Sign-up does not verify the email address.** Confirmation is off, so a
  mistyped address makes an account whose password can never be reset.
- **Email comes from Supabase's shared sender, capped at 2 an hour** for the
  whole project. Password resets beyond that are not sent.
- **Passwords can be 6 characters**, with no check against leaked passwords
  and no bot check on sign-up, sign-in or reset.
- **The database is on Supabase's free tier.** It pauses after a week
  without activity (a daily GitHub job keeps it awake) and has no automatic
  backups.
- **No test runs before a merge.** The only automated check is the Vercel
  build. The tests exist and pass, but only when run by hand.
- **The tests run against the production database**, with a test account in
  it. There is no second database.
- **Search engines have nothing to go on:** no `robots.txt`, no sitemap, no
  canonical address, no structured data, and the sign-in pages are indexable.
- **The only security header is HSTS.** No content security policy, no
  framing rule, no referrer or permissions policy.
- **No error tracking, no uptime check, no analytics.** A failure in
  production is found when someone reports it.
- **No page for an unexpected error** (`app/error.tsx`); a crash shows the
  framework's default.
- **Deleting an account means writing an email**, and the address the legal
  pages give for it is `team@holosbio.co`, another product's.
- **The terms and the privacy policy name no operator**, person or company.
- **Nothing limits how fast one account can draw blocks**, so the bank can
  be copied out by a script.
- **Claude cannot see the Supabase project.** The Supabase connection in the
  desktop app belongs to a different Supabase account, and the firstpass
  project refuses it. Security and performance advisors, logs and settings
  could not be read for this audit.
- **GitHub is on the free plan**, where a private repository cannot have a
  protected `main`. The repository has to stay private (`reference/`).

What is already right: answers are unreachable with the public key (checked
again today: items, blocks, responses and sessions return nothing to an
anonymous caller), every signed-in route redirects when signed out, HTTPS is
forced, the terms, privacy and credits pages exist, the social card and the
404 page are in place, and the production gate runs against the live site.

Not checked, because access was missing: the Supabase dashboard (plan,
advisors, email templates) and which Vercel plan the project is on.

## 1. Logan, first: these unblock the rest

- [ ] **L · Pick the address and buy it.** Recommended: `firstpassmd.com`,
      bought through Vercel, where `logannye.io` already is, so DNS and the
      certificate configure themselves. `firstpass.md` reads better but may
      have to come from another registrar and be pointed by hand; it can be
      added later as a redirect. Choose the main address once. Changing it after
      launch costs search ranking. Both were unregistered on 2026-11-12.
- [ ] **L · Trademark search on "firstpass"** (USPTO, classes 9 and 41)
      before money goes into the name. `firstpassprep.com` is a live
      "FirstPass" exam-prep product for the pharmacy law exam.
- [ ] **L · Move Supabase to the Pro plan.** Ends the weekly pause, adds
      daily backups, and unlocks the leaked-password check.
- [ ] **L · Confirm the Vercel plan.** Vercel's free plan is for
      non-commercial use; a product that charges needs Pro.
- [ ] **L · Give Claude access to the Supabase project:** sign the app's
      Supabase connection in to the account that owns firstpass, or move the
      project into the organization it already sees.
- [ ] **L · Decide: free at launch, or paid?** Paid adds section 5.
- [ ] **L · Name the operator** for the terms and privacy policy: yourself
      or a company, with a postal address if a company.
- [ ] **L · Set up a mailbox on the new domain** (`support@`), by Google
      Workspace or a forwarding service, for account and privacy requests.
- [ ] **L · Approve the vendor accounts** as Claude starts each one through
      Vercel: Resend, Rollbar, Checkly, and Cloudflare for Turnstile.
- [ ] **L · Update the Vercel command-line tool** (`npm i -g vercel@latest`);
      it is six major versions behind.

## 2. Claude, now: needs nothing from section 1

- [ ] **C · Tests on every pull request.** A GitHub Actions workflow running
      the unit, geometry, flow and sample tiers. The web tier joins when the
      second database exists (section 3).
- [ ] **C · Search basics.** `robots.txt`, `sitemap.xml`, one canonical
      address per page, `noindex` on sign-in, dashboard, account and exam
      pages, structured data for the site and the product, `favicon.ico`,
      an Apple touch icon and a web manifest.
- [ ] **C · Security headers.** Content security policy (the exam shell's
      inline start script needs a nonce or a hash), no framing, no MIME
      sniffing, a referrer policy and a permissions policy, with a test that
      reads them off the built site.
- [ ] **C · Error pages.** `app/error.tsx` and `app/global-error.tsx` in the
      site's design.
- [ ] **C · Delete my account**, on the account page: removes the sign-in
      record and every block, response and session, after a typed
      confirmation. The legal pages then describe the button, not an email.
- [ ] **C · Change my email address**, on the account page.
- [ ] **C · A cap on blocks per account per day**, and a rate limit on the
      block and sign-in endpoints, so the bank cannot be scripted out.
- [ ] **C · Passwords of at least 8 characters**, in the form and its tests.
      The matching Supabase setting is in section 4.
- [ ] **C · Dependency alerts** switched on in GitHub.
- [ ] **C · `/.well-known/security.txt`** pointing at the support address
      (after the mailbox exists).

## 3. Claude, once Supabase access exists

- [ ] **C · Read the Supabase security and performance advisors** and fix
      what they report.
- [ ] **C · A second Supabase project for tests and previews.** Vercel's
      Preview environment and the test suite point at it; production data is
      no longer touched by a test run. The test account leaves production.
- [ ] **C · The web tier of the tests joins the pull-request workflow.**
- [ ] **C · Remove the keep-awake job** once the Pro plan is confirmed.
- [ ] **C · Prove a restore:** bring a backup up in a scratch project and
      count the rows.

## 4. Claude, once the domain and the vendor accounts exist

- [ ] **C · Put the domain on the Vercel project**, `www` redirecting to it,
      and the `vercel.app` address redirecting to it for visitors and marked
      `noindex`.
- [ ] **C · Move sign-in to the domain:** Supabase's site address and its
      list of allowed redirects. (Changed in the dashboard, or by
      `supabase config push` only with Logan's go-ahead: it has no dry run.)
- [ ] **C · Email from the domain.** Resend with SPF, DKIM and DMARC records;
      Supabase sending through it; the hourly cap raised; confirmation,
      reset and change-of-address emails rewritten in firstpass's voice.
- [ ] **C · Turn on email confirmation**, with a "check your inbox" screen
      and a resend link, tested end to end with a real inbox.
- [ ] **C · Supabase password settings:** minimum 8, leaked-password check on.
- [ ] **C · Turnstile** on sign-up, sign-in and password reset.
- [ ] **C · Error tracking** on the server and in the browser, with the
      source maps uploaded and an alert to the support address.
- [ ] **C · Uptime check** every few minutes on the home page, the sample
      block and a signed-out API route, alerting by email.
- [ ] **C · Vercel Web Analytics and Speed Insights.**
- [ ] **C · Rewrite the legal pages for what changed:** the operator, the
      support address, each new vendor that touches personal data, and the
      delete button. `test/unit/legal.test.mjs` holds them to the code.
- [ ] **C · Re-render the social card** if the headline changed, and confirm
      its address is on the new domain.
- [ ] **L+C · Google Search Console and Bing Webmaster Tools.** Logan adds
      the property from his account; Claude places the verification record
      and submits the sitemap.
- [ ] **L · A spending limit and usage alerts** on Vercel and on Supabase.

## 5. Only if charging at launch

- [ ] **L · A Stripe account**, with the business and bank details.
- [ ] **C · Checkout, a billing page and the webhook** that grants and
      removes access; a pricing section on the landing page; what stays free
      (the sample block).
- [ ] **L+C · Refund and cancellation terms** in the terms of use, and sales
      tax handled through Stripe.

## 6. The day itself

- [ ] **C · One full pass on the live domain with a new address:** sign up,
      confirm by email, sit a block, read the answer key, sign out, reset the
      password, delete the account. Then the production gate.
- [ ] **C · Check a shared link** in a real post preview, and the page in
      Google's rich results test.
- [ ] **C · A short runbook in this folder:** how to roll back a deployment,
      restore the database, rotate the keys, and who gets the alerts.
- [ ] **L · Announce.**

## Not infrastructure, but a visitor will notice

- The exam screen has one layout, the exam's. On a phone it is the desktop
  screen scaled down.
- The bank is a little more than one exam day, has no explanations, and has
  been read by automated readers, not by a physician.
