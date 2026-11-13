# Going live

What has to be true before firstpass is public, findable and ready for
strangers to sign up, in the order it should be done. First written from an
audit of the repository, the live site and the hosting accounts on
2026-11-12, and updated the same day after the first batch of work was
merged and checked on the live site, again after the landing page was
rebuilt around sign-up and the test-day positioning, again after the
password reset was rebuilt, again once the sign-in settings were applied
and a reset had been finished with a real email, and again when Resend was
chosen to deliver the email.
Tick an item when it is done and checked, not when it is started.

**Owner** is who has to act: **L** is Logan (it needs a purchase, an account,
or a decision), **C** is Claude (code or configuration, shipped by pull
request).

## Decisions made

- **The address is `firstpassmd.com`**, bought through Vercel on 2026-11-12.
- **Free at launch.** Paid accounts come later; nothing about charging is
  built now (see "Later: charging").
- **The stack stays:** Vercel for hosting, Supabase for the database and
  sign-in, GitHub for the code.
- **Resend delivers the email** (decided 2026-11-12, over moving to the Pro
  plan for it). Supabase still writes each email and hands it to Resend. A
  sender of our own is the one choice that does all three things the reset
  needs: it lets Supabase take our own email, it lifts the limit of two
  emails an hour, and it puts firstpass on the From line. The privacy policy
  names Resend before Resend is handed anything ("Logan, next" has the
  order).

### Why Supabase stays, given the offer to replace it

The offer was open: redo the database on whatever is preferred. The answer is
to keep it, for reasons specific to this project.

- **Nothing is wrong with it that a move would fix.** The three real problems
  are the free tier (it pauses, it has no backups), the shared email sender
  (2 an hour) and tests running against production. The first is a plan
  change, the second is an SMTP setting, the third is a second project. None
  is a reason to leave.
- **The security model is already built on it and tested.** Answers are
  unreachable with the public key because of row-level rules that live in
  `supabase/migrations/`, and a dozen tests hold that. A move to another
  database plus a separate sign-in vendor (the usual pairing is Neon with
  Clerk or Better Auth) means rewriting sign-up, sign-in, reset, the session
  gate and every one of those rules, then proving them again.
- **It is one vendor for two jobs.** Database and sign-in together mean one
  account, one bill and a deleted account that takes its data with it by a
  database rule, which the privacy policy now promises.
- **What would change the answer:** needing a database branch per pull
  request as a daily habit (Neon does this best), or sign-in features
  Supabase does not have (organisations, enterprise single sign-on). Neither
  is on the horizon.

What is added, each through Vercel's marketplace where it is offered there
so the keys and billing stay in one place:

| Need | Vendor | Why this one |
|---|---|---|
| Sending email | Resend | The only email provider in Vercel's marketplace; Supabase sends through it over SMTP |
| Error tracking | Rollbar | First relevant result in the marketplace; Sentry is also there and is the alternative |
| Uptime checks | Checkly | The marketplace's monitoring provider |
| Page analytics | Vercel Web Analytics | Built in, no cookies, so no consent banner |
| Bot check on sign-up | Cloudflare Turnstile | Supabase's sign-in service checks it itself, which matters: sign-up can be called at Supabase directly, around the site |
| Rate limits by address | Vercel Firewall | Already part of the plan; rules are staged and published from the command line |

## Done

In pull request #23 unless a line says otherwise. Each was tested as described.

- [x] **L · The address is bought:** `firstpassmd.com`, through Vercel.
- [x] **C · The address is on the Vercel project.** `firstpassmd.com` serves
      the site and `www.firstpassmd.com` redirects to it (308). Checked by
      request on 2026-11-12. The old `vercel.app` address still answers; see
      "Claude, next" for when it starts redirecting.
- [x] **L · The Vercel command-line tool is current** (65.15.0).
- [x] **The Vercel plan is Pro**, read from the account on 2026-11-12, so
      commercial use is allowed when charging starts.
- [x] **C · Tests on every pull request.** Two workflows. `tests.yml`, on
      Linux, always: type check, unit tier, shell geometry, launcher flow,
      sample block. `exam-screen.yml`, on macOS, when the exam screen
      changes: the four tiers that measure text against captures made with
      Arial, which a Linux runner does not have.
- [x] **C · Search basics.** `robots.txt`, `sitemap.xml`, a canonical
      address on each indexed page, `noindex` on the reset page,
      the goodbye page, the 404 and (by header) everything behind sign-in,
      structured data naming the site, a favicon, an Apple touch icon and a
      web manifest. Sign-in and sign-up stay indexable on purpose: people
      search for them by name. `test/web/findable.test.mjs`.
- [x] **C · Security headers.** A content security policy (a stricter one
      for the exam screen), no framing, no MIME sniffing, a referrer policy
      and a permissions policy. `test/web/headers.test.mjs` reads them off the
      built site; `test/web/csp-browser.test.mjs` sits a signed-in block in a
      real browser under the policy and fails on anything refused.
- [x] **C · Error pages** in the site's design.
- [x] **C · Delete my account**, at `/account/delete`, linked from the
      dashboard, after typing the account's email address. Removes the
      sign-in record and every block, answer and exam day at once. The
      privacy policy and the terms describe the button.
      `test/web/delete-account.test.mjs` deletes a real test account and
      checks nothing is left.
- [x] **C · A limit of 600 questions per account in any 24 hours**, checked
      when a study block or an exam day starts and never inside an exam day.
      The start screen says when the account can start again.
      `test/web/daily-limit.test.mjs`.
- [x] **C · Passwords of at least 12 characters** in the sign-up and
      password forms (this was already so). The matching Supabase setting is
      prepared; see the settings push below.
- [x] **C · Dependency alerts and security updates** switched on in GitHub;
      one grouped update pull request a month.
- [x] **C · Fixed in passing:** the dashboard fetched the whole exam screen
      ahead of time on every visit, in a request that never finished.
- [x] **L · Pull request #23 is merged** (2026-11-12). The build after it
      moved every canonical address, the sitemap and the social card to
      `firstpassmd.com`.
- [x] **C · The live site was checked after the merge** (2026-11-12),
      signed out: `robots.txt`, the sitemap, a canonical link, the social
      card, the structured data, every security header, and the redirect to
      sign-in on each page behind it. A real browser sat the whole sample
      block on the domain with nothing refused by the security policy. The
      production gate passes, 13 of 13, on the domain and on the old address.
      Not tried in that check: sign-up, a signed-in block, a password reset,
      and deleting an account.
- [x] **L+C · Two firewall rules are published** (2026-11-12), and they only
      count. "Sign-in form attempts": 20 form posts a minute per address to
      sign-in, sign-up or password reset. "New blocks and exam days": 30
      starts a minute per address. Nothing is refused yet. To change them,
      run `vercel firewall` from the project folder (or with
      `--cwd <the project folder>`); `publish --yes` is not enough for an
      automated caller, which is asked to name the project as well.
- [x] **L+C · An account is made on the landing page, and the site says
      what it is for** (pull request #30, merged 2026-11-12). The sign-up
      form is in the landing page's first screen, with only the name and
      "Sign in" above it, and firstpass is positioned everywhere as an exact
      rehearsal of Step 1 test day (`docs/POSITIONING.md`). Checked on the
      live domain after the deployment, signed out and without typing
      anything: the headline, the form in view on a laptop and its first
      field on a phone, the new social card, and the production gate, 13 of
      13. Logan then created an account on the live domain (2026-11-12), and
      it worked.
- [x] **L+C · The sign-up rule counts the landing page too** (published
      2026-11-12 on Logan's yes). An account made on the landing page is a
      form post to `/`, so `/` was added to the paths of "Sign-in form
      attempts", beside `/login`, `/signup` and `/forgot-password`. The
      number is unchanged and the rule still only counts.
- [x] **C · The password reset is rebuilt** (pull request #33). What was
      wrong, measured on 2026-11-12 with no setting changed: a reset asked
      for on `firstpassmd.com` sends Supabase's stock email, from "Supabase
      Auth", with no code in it, and its link ends on the old address's
      front page. Wherever it returns, that link can finish only in the
      browser that asked for it, and it is spent by whatever opens it first.
      Now the reset is one page, `/forgot-password`: an email address, then
      the code from the email and the new password in one form, and the
      account opens. The email also carries a link, which opens in any
      browser and is not spent by being opened. `README.md`, "Resetting a
      password", says how it works and how it is tested. (Written before
      the settings were tried. Supabase refused the email, so the code is
      not what a visitor gets yet: the next four items.)
- [x] **L · Pull requests #32 and #33 are merged** (2026-11-12). The
      production gate passed against the domain after the builds, 13 of 13.
- [x] **L+C · Three sign-in settings are applied to the live project**
      (2026-11-12, 23:54 UTC, on Logan's yes), and were read back: the site
      address is `https://firstpassmd.com`; the allowed return addresses are
      the domain's `/auth/callback`, the old address's, and
      `http://localhost:3000/auth/callback` for a local build; and a
      password needs 12 characters. They were applied with
      `tools/config-push.py`, which types the answers to the push's
      questions and says yes only to differences that were read first.
- [x] **C · The fourth setting was refused, and is parked.** Supabase would
      not take the reset email's subject and body: "Email template
      modification is not available for free tier projects using the
      default email provider. Please upgrade your plan or configure a
      custom SMTP provider." The refusal takes the rest of the push down
      with it, so the three lines that register the email are behind `# `
      in `supabase/config.toml`. The email going out is therefore still
      Supabase's default: from "Supabase Auth", "Reset your password", a
      link and no code.
- [x] **C · The reset pages say what that email carries** (the pull
      request after #33, from branch `site/reset-stock-email`). #33's pages
      asked for a code. These ask for nothing: "Check your email",
      and open the link in this browser within five minutes. A link that
      opens always ends at the new password. One that does not open goes
      back to the reset page in the browser that asked, with its place kept,
      and to the sign-in page anywhere else, which says why.
- [x] **C · A reset was finished with a real email** (2026-11-13, 00:39 UTC),
      from a local build against the live sign-in service, with a throwaway
      account and a public test inbox. The email arrived in 13 seconds.
      Asked; "Send a new link" pressed at once, and refused as too soon;
      "Use a different email"; then the link from the email, opened in the
      browser that asked: it landed on the new password, the password was
      saved, the dashboard said so, and a second browser signed in with it.
      A second link, opened 330 seconds after asking, did not finish: the
      sign-in service keeps what it needs to finish a reset link for five
      minutes from the ask. The reset page said the link had expired and
      kept its place, and the spent link, opened again in another browser,
      ended on the sign-in page with its note. Four emails went out that
      evening, at 00:17, 00:22, 00:39 and 00:42 UTC, all to throwaway
      inboxes.
      What went wrong on the way is in `README.md`, "Resetting a password":
      the first attempt lost its email to a script that gave up reading the
      inbox, and the second failed because of a change of Claude's own,
      since taken out, that held back a cookie the link turned out to need.

## Logan, next

In the order that unblocks the most.

- [ ] **L · Connect Resend, in three steps.** Steps 1 and 2 hand Resend
      nothing about anyone and can be done at any time. Step 3 only once the
      privacy policy that names Resend is live: the policy promises to say
      who is handed an email address before they are. Nobody types a key at
      any step, and the free plan is enough (3,000 emails a month, 100 a
      day).
      1. **Install it through Vercel.** In a terminal, from the main
         checkout (the folder linked to the Vercel project):
         `vercel integration add resend --name firstpass-email --meta domain=firstpassmd.com --meta region=us-east-1 --billing-plan free --no-connect`.
         It asks you to accept Resend's terms; that question is yours, and
         the command cannot answer it for you. `--no-connect` because the
         site itself never talks to Resend (Supabase does), so no key goes
         into the Vercel project. If the command balks, the same install is
         a button on `vercel.com/marketplace/resend`.
      2. **Let Resend add its DNS records.** `vercel integration open resend`,
         from the same folder, opens Resend's dashboard, signed in. Under
         Domains, on `firstpassmd.com`, press **Auto Configure** and
         approve. The domain's DNS is at Vercel, so Resend writes its
         records itself. Its guide lists three: an MX and an SPF record at
         `send.firstpassmd.com`, and a DKIM key at
         `resend._domainkey.firstpassmd.com`. None is at the bare domain, so
         a mailbox for `support@` can still be added later. The domain shows
         as verified a few minutes after.
      3. **Connect it to Supabase.** Still in Resend: Settings,
         Integrations, **Connect to Supabase**. Approve, choose the
         firstpass project (its reference starts `mwwm`) and the
         `firstpassmd.com` domain, press **Add API Key**, give the sender
         name `firstpass` (and the address `no-reply@firstpassmd.com` where
         it asks for one), and press **Configure SMTP Integration**. Resend
         makes a key and writes it into Supabase itself.
      From that press on, Resend delivers the email and the limit of two an
      hour is gone (Supabase's guide says 30 an hour to start, raised under
      Authentication, Rate Limits). The email is still Supabase's default
      until Claude turns ours on ("Claude, next"), which takes a few minutes
      and is best done straight away, so say when step 3 is done.
- [ ] **L · Reset your own password once on `firstpassmd.com`,** once our
      own email is on. A minute's work, and the only check made on the
      domain itself: ask, then type the code from the email or open its
      link, and choose a password. (Before our own email is on, the email
      is Supabase's default: open its link in the same browser within five
      minutes, and expect at most two emails an hour for the whole site.)
      While there, make a throwaway account and delete it: deleting an
      account has not been tried on the domain either.
- [ ] **L · Move Supabase to the Pro plan.** Ends the weekly pause, adds
      daily backups, and unlocks the leaked-password check.
- [ ] **L · Set up a mailbox for `support@firstpassmd.com`:** Google
      Workspace, or a forwarding service to an inbox you already read. Claude
      adds the DNS records either way. The legal pages still give
      `team@holosbio.co`, another product's address.
- [ ] **L · Name the operator** for the terms and privacy policy: yourself
      or a company, with a postal address if a company.
- [ ] **L · Approve the vendor accounts** as Claude starts each one through
      Vercel: Resend, Rollbar, Checkly, and Cloudflare for Turnstile.
- [ ] **L · Trademark search on "firstpass"** (USPTO, classes 9 and 41).
      `firstpassprep.com` is a live "FirstPass" exam-prep product for the
      pharmacy law exam.
- [ ] **L · Reconnect the desktop app's Supabase connection** to the account
      that owns firstpass. The command-line tool on this machine can reach
      the project; the app's connection cannot, so the security and
      performance advisors and the logs are still unread.
- [ ] **L · A spending limit and usage alerts** on Vercel and on Supabase.

## Claude, next

### As soon as the items above allow

- [ ] **C · When Resend is connected, turn the reset email on.** The order
      matters one way only. A page that asks for a code must not go out
      ahead of an email that carries one. The email can go out ahead of the
      page: its link opens on the site as it is today
      (`/forgot-password?token_hash=`), and only its code has nowhere to be
      typed until the page follows. So:
      1. One pull request that un-comments the email's three lines in
         `supabase/config.toml` and sets `RESET_EMAIL_HAS_CODE` to `true` in
         `lib/site/reset.ts`, opened as a draft and green before anything is
         applied, so the gap in step 4 is minutes.
      2. `tools/config-push.py preview`, and read every line. The only
         difference should be the reset email's subject and body. Anything
         about the sender, or a limit, is a reason to stop and ask.
      3. Apply. Logan's yes for this one setting, the reset email's subject
         and body, was given on 2026-11-12, and it covers no other.
      4. Two real emails on a local build of that pull request, to throwaway
         inboxes: one finished by typing the code, one by opening the link
         in a second browser. Then Logan's yes, the merge, and the
         production gate.
- [ ] **C · After Logan's own reset on the domain, make
      `firstpass-ashen.vercel.app` redirect to the domain.** The old address
      still answers and is still an allowed return address until then.
- [ ] **C · After the mailbox:** `/.well-known/security.txt`, and the
      support address in the legal pages.
- [ ] **C · On or after 2026-11-19, a week of firewall counts:** read what
      the two rules counted (the project's Firewall page in Vercel, filtered
      by rule), confirm no real visitor comes near either number, then set
      the two rules to refuse. Staged first, published on Logan's yes.
      One thing to weigh before the sign-in rule refuses anything: it counts
      by address, and a class on one campus network shares an address. If
      firstpass is ever announced to a room, twenty sign-ups in a minute
      from one address is an ordinary minute. Choose the number from the
      counts, not from the current 20.

### Once Supabase is on Pro and readable

- [ ] **C · Read the Supabase security and performance advisors** and fix
      what they report.
- [ ] **C · Check how sign-in attempts are counted.** Supabase limits
      sign-ins to 30 per five minutes per address, and every request reaches
      it from Vercel's servers, not from the visitor. If a burst of real
      sign-ups can trip that limit, raise it and let the firewall and
      Turnstile do the per-visitor limiting.
- [ ] **C · A second Supabase project for tests and previews.** Vercel's
      Preview environment and the test suite point at it; production data is
      no longer touched by a test run, and the test accounts leave
      production. (A decision for Logan: it is a second project on the bill.)
- [ ] **C · The web tier of the tests joins the pull-request workflow.**
- [ ] **C · Remove the keep-awake job** once the Pro plan is confirmed.
- [ ] **C · Prove a restore:** bring a backup up in a scratch project and
      count the rows.

### Once the vendor accounts exist

- [ ] **C · Email from the domain, the rest of it.** The sender itself is
      Logan's three steps above (Resend, its SPF and DKIM records, Supabase
      sending through it, the hourly cap lifted). What is left once that is
      done: a DMARC record for the domain (`_dmarc`, starting at
      `p=none`), unless Resend's set-up turns out to have added one (its
      guide lists none); the confirmation and
      change-of-address emails written in firstpass's voice, as the reset
      email already is; and Supabase's "your password was changed" notice
      switched on, so the owner of an account hears about a reset they did
      not make. That notice waited for a sender of our own because each one
      is an email, and the built-in sender allowed two an hour. Each of
      these is a setting or a DNS record, so each needs Logan's yes.
- [ ] **C · Turn on email confirmation**, with a "check your inbox" screen
      and a resend link, tested end to end with a real inbox.
- [ ] **C · Change my email address**, on the account pages. It waits for
      email from the domain: a change has to be confirmed by a message to the
      new address, and the shared sender cannot be relied on to deliver it.
- [ ] **C · Leaked-password check** on (needs the Pro plan).
- [ ] **C · Turnstile** on sign-up, sign-in and password reset.
- [ ] **C · Error tracking** on the server and in the browser, with the
      source maps uploaded and an alert to the support address. The content
      security policy gains the vendor's address when this lands.
- [ ] **C · Uptime check** every few minutes on the home page, the sample
      block and a signed-out API route, alerting by email.
- [ ] **C · Vercel Web Analytics and Speed Insights.**
- [ ] **C · Rewrite the legal pages for what changed:** the operator, the
      support address and each new vendor that touches personal data.
      `test/unit/legal.test.mjs` holds them to the code. Resend is named
      already (2026-11-12), ahead of being connected; the error tracker and
      the uptime check are the next two to weigh.
- [ ] **L+C · Google Search Console and Bing Webmaster Tools.** Logan adds
      the property from his account; Claude places the verification record
      and submits the sitemap.

## The day itself

- [ ] **L+C · One full pass on the live domain with a new address:** sign
      up, confirm by email, sit a block, read the answer key, sign out, reset
      the password, delete the account. Logan types, because Claude does not
      enter a password on the live site; Claude reads each step's side of it
      in the logs. Then the production gate.
- [ ] **C · Check a shared link** in a real post preview, and the page in
      Google's rich results test.
- [ ] **C · A short runbook in this folder:** how to roll back a deployment,
      restore the database, rotate the keys, and who gets the alerts.
- [ ] **L · Announce.**

## Still true and still open

- **Sign-up does not verify the email address.** A mistyped address makes an
  account whose password can never be reset. Fixed by email from the domain.
- **The site says whether an address has an account.** Sign-up says so
  outright ("An account with that email address already exists."), and the
  reset page shows it too: the sign-in service refuses a reset only for an
  address that has an account (asked twice in a minute, or past the hourly
  allowance), and answers as if it had sent for one that has none. Hiding
  it starts with a confirmation email at sign-up, so it waits for email
  from the domain.
- **Email comes from Supabase's shared sender, capped at 2 an hour** for the
  whole project. The third person to ask for a password reset in an hour is
  told "We have sent as many emails as we can for now. Try again in an
  hour." The sender's name is "Supabase Auth". Supabase's own documentation
  calls this sender unfit for production and says it delivers only to a
  project's own team; on 2026-11-12 it delivered to outside addresses,
  which is not a promise that it will tomorrow.
- **The reset email is Supabase's default: a link and no code.** The link
  finishes only in the browser that asked for it, only within five minutes
  of asking, and once. Someone who asks on a laptop and reads their email on
  a phone cannot finish, and neither can someone who finds the email ten
  minutes later; both are told so and can ask again. Fixed by the email in
  `supabase/templates/recovery.html`, which waits for a sender of our own
  or the Pro plan.
- **Nobody is told when their password changes.** See "Email from the
  domain".
- **No bot check** on sign-up, sign-in or reset, and sign-up can be called at
  Supabase directly, around the site and its firewall.
- **The database is on Supabase's free tier:** it pauses after a week without
  activity (a daily GitHub job keeps it awake) and has no automatic backups.
- **The tests run against the production database.**
- **No error tracking, no uptime check, no analytics.**
- **The legal pages name no operator** and give another product's address.
- **GitHub is on the free plan**, where a private repository cannot have a
  protected `main`. The repository has to stay private (`reference/`). The
  new workflow reports on every pull request, but nothing forces a merge to
  wait for it.

## Later: charging

Not for launch. When it comes: a Stripe account (L), checkout with a billing
page and the webhook that grants and removes access (C), a pricing section
and a statement of what stays free, and refund and cancellation terms. The
site says "Free" in several places (the sign-up panel, the search
description, the answers on the landing page); every one of them has to be
read again that day. `docs/POSITIONING.md` lists the rule.

## Later: fewer steps to an account

Creating an account is an email address, a password of 12 characters or
more, and one button, on the landing page. Two things would shorten it
further, and both wait on the same work:

- **Sign in with Google.** One click and no password. It cannot be switched
  on while email addresses are unconfirmed, because a Google sign-in would be
  joined to an existing account with the same address
  (`test/web/signup-open.test.mjs` holds this).
- **A sign-in link by email**, with no password at all. It needs email that
  arrives reliably, which the built-in sender does not give.

Both become possible once email is sent from the domain and confirmation is
back on (see "Once the vendor accounts exist").

## Not infrastructure, but a visitor will notice

- The exam screen has one layout, the exam's. On a phone it is the desktop
  screen scaled down.
- The bank is a little more than one exam day, has no explanations, and has
  been read by automated readers, not by a physician.
