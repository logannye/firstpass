# Going live

What has to be true before firstpass is public, findable and ready for
strangers to sign up, in the order it should be done. First written from an
audit of the repository, the live site and the hosting accounts on
2026-11-12, and updated the same day after the first batch of work was
merged and checked on the live site, again after the landing page was
rebuilt around sign-up and the test-day positioning, again after the
password reset was rebuilt, again once the sign-in settings were applied
and a reset had been finished with a real email, again when Resend was
chosen to deliver the email, and again on 2026-11-13 once Resend was
connected and the site's own reset email was going out.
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
  named Resend before Resend was handed anything: the policy went live at
  02:56 UTC on 2026-11-13, Resend's records were written to the domain at
  03:41, and the first email known to have gone through it left at 03:47
  ("Done" has all three).

### Why Supabase stays, given the offer to replace it

The offer was open: redo the database on whatever is preferred. The answer is
to keep it, for reasons specific to this project.

- **Nothing is wrong with it that a move would fix.** The three real problems
  are the free tier (it pauses, it has no backups), the shared email sender
  (2 an hour; replaced by Resend on 2026-11-13) and tests running against
  production. The first is a plan change, the second was an SMTP setting,
  the third is a second project. None is a reason to leave.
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
| Sending email | Resend | The only email provider in Vercel's marketplace; Supabase sends through it over SMTP. Connected from Resend's own account, because the marketplace would not provision its free plan ("Done") |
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
- [x] **L · The privacy policy that names Resend is live** (pull request
      #35, merged 2026-11-13 at 02:55 UTC, live a minute later; the
      production gate passed, 13 of 13).
- [x] **L · Resend is connected** (2026-11-13; its records were written to
      the domain at 03:41 UTC), from Resend's own account and not through
      Vercel. The three steps written here beforehand did not go as
      written, and the first was wrong. Vercel's marketplace would not
      provision Resend's
      free plan: `vercel integration add resend … --billing-plan free`
      answered "Billing plan is disabled: free", and the marketplace's own
      list of plans gives the reason, "Your account already belongs to a
      Resend team". Its other plans start at $20 a month. Nothing was
      provisioned and nothing is billed, but accepting the terms left an
      empty installation of Resend on the Vercel team ("Logan, next"). Do
      not run that command again without `--billing-plan`: the plan is then
      chosen for you, and it could be a paid one.
      What worked is in Resend itself: Integrations, Supabase, the
      firstpass project and the `firstpassmd.com` domain, an API key that
      Resend made and wrote into Supabase, and the sender
      `firstpass <no-reply@firstpassmd.com>`. Nobody typed a key or a DNS
      record. Resend wrote three records into the domain's zone at Vercel,
      and they are not the three its guide listed: a DKIM key (a TXT record
      at `resend._domainkey`), and two CNAME records, `send` and `rsend`,
      each pointing at a name under `forge.rmta.net`. The first answers
      with mail servers and an SPF record of that domain's own, the second
      with Amazon SES's. That `rmta.net` is Resend's is taken from Resend
      having written the records; it was not looked up further. Nothing is
      at the bare domain, so a mailbox for `support@` can still be added,
      and there is no DMARC record.
      Checked at 03:47 UTC with one reset to a throwaway inbox, from a local
      build: it arrived the same second, from
      `firstpass <no-reply@firstpassmd.com>`, signed for `firstpassmd.com`
      (DKIM, selector `resend`), handed over by Amazon SES, with one link
      and no picture in it, so Resend follows neither clicks nor opens.
- [x] **L+C · The reset email is the site's own, and one address is emailed
      at most once a minute again** (applied 2026-11-13 at 03:55 UTC, on
      Logan's yes for each). The preview after the connection showed two
      differences where one was expected. The first was the reset email's
      subject and body, approved on 2026-11-12. The second was the wait
      between two emails to one address (`max_frequency`): the connection
      had changed it on the live project from one minute to one second.
      At one second every press of "Send a new code" sends an email, and
      two browser tests, which lean on the minute to send nothing, would
      have sent real ones. Logan chose the minute, one push carried both,
      and the next preview said the project was up to date. Measured
      afterwards without sending: a reset asked for three seconds after
      one was minted for the same account is refused, "you can only request
      this after 56 seconds". Supabase's dashboard, read the same hour,
      gives 60 seconds between emails to one address and 25 emails an hour
      for the whole project, the second as Resend's set-up left it.
      The push took minutes to reach the running service: an email asked
      for 48 seconds after it was still the old one, and one asked for
      seven minutes after it was ours. `README.md`, "Applying sign-in
      settings", has both lessons.
- [x] **C · Two resets were finished with the site's own email**
      (2026-11-13, 04:02 UTC), from a local build of pull request #36
      against the live sign-in service, each with a throwaway account and a
      public test inbox. Each email arrived 6 seconds after asking, from
      "firstpass", subject "Reset your firstpass password", with one code,
      one link to `/forgot-password` on the domain, no other link and no
      picture. One was finished by typing its code in the browser that
      asked, and the same email's link was then refused in a browser that
      never asked. The other was finished by its link in a browser that
      never asked, and the same email's code was then refused on the page
      that asked. After each refusal the first password still signed in.
      It was also the first run of a code typed against a token asked for
      the site's way, which until then was read in the sign-in service's
      source and not run. Four emails went out through Resend in that
      quarter of an hour, at 03:47, 03:56 and twice at 04:02 UTC, all to
      throwaway inboxes. The one at 03:56 was the old email, asked for too
      soon after the push.
- [x] **C · The reset pages ask for the code** (pull request #36). Until
      it was merged the email carried a code that the live pages had no
      field for; its link worked on the site throughout.
- [x] **C · The domain has a DMARC record** (2026-11-13, 11:59 UTC, on
      Logan's "proceed"): a TXT record at `_dmarc.firstpassmd.com`,
      `v=DMARC1; p=none;`, in the domain's zone at Vercel. Both of the
      domain's name servers and two public resolvers answered with it
      within seconds. It is the record the large mailbox providers look for
      before they trust mail from a domain. `p=none` asks them to do
      nothing differently yet; it is the first step and not the last
      ("Once the vendor accounts exist" has the next two). It names no
      address for reports, because the domain has no mailbox to receive
      them and a mailbox elsewhere cannot be named without that provider's
      say. Our mail should pass: the reset email read on 2026-11-13 was
      signed for `firstpassmd.com` and returned to an address under it,
      which is what DMARC compares. Not seen: a mailbox provider's own
      verdict on a real email, which only a mailbox that filters shows
      (Logan's own reset, "Logan, next").
- [x] **C · `firstpass-ashen.vercel.app` redirects to the domain**
      (2026-11-13, 12:04 UTC, on Logan's "proceed"). A permanent redirect
      (308) set on the address in the Vercel project, as `www` has. Path
      and query are kept: `/login?next=…`, `/sample` and `/auth/callback`
      each answered with the same address on `firstpassmd.com`. It was
      done before Logan's own reset on the domain, which this list had put
      first: the old address was the same build as the domain, so it was
      never a second way through a reset. That reset is still to do. The
      address was then taken off the sign-in service's list of places it
      will return a browser to (pushed 12:12 UTC with the entry below; the
      preview showed that line and the email, and nothing else). Asked
      afterwards, the service returned a link for the domain and for
      `localhost:3000` and refused one for the old address
      (`tools/reset-email-check.mjs probe`).
- [x] **C · The owner of an account is told when its password changes**
      (pushed 2026-11-13, 12:12 UTC, on Logan's "proceed"). The sign-in
      service now sends "Your firstpass password was changed"
      (`supabase/templates/password-changed.html`) whenever a password is
      saved: after a reset, and from `/account/password`. It names the
      account, says there is nothing to do if its owner made the change,
      and carries one link, to `/forgot-password`, for an owner who did
      not. Run once with a real email at 12:15 UTC, two and a half minutes
      after the push: a throwaway account's password was changed through
      the service the way the site changes one, and the notice was in its
      test inbox six seconds later, from "firstpass", under that subject,
      word for word the email in the repository with the address filled
      in, with one link, to `/forgot-password` on the domain, and no
      picture. Read in the service's source (GoTrue v2.197.0) and not
      tried: a notice that cannot be sent does not stop the password
      being saved. Not seen: the email in a real mail program, or in a
      mailbox that filters.
      What it costs: a reset is two emails now, and each password the
      browser tests save is a real notice to a test inbox, four to a run
      (five went out on 2026-11-13: this check, and one run of that tier).
- [x] **C · The sign-in library's unused cookies no longer stay in the
      browser** (pull request #42, on Logan's "proceed"; he had been
      offered removing them or naming them in the privacy policy, asked
      for production best practice, and removing them is Claude's reading
      of that). The library keeps three cookies for 400
      days with every new account and every reset asked for, for a link
      that is never sent while the reset email is the site's own and
      sign-up signs the visitor straight in. The server actions now take
      them out in the same answer that would have set them: when an
      account is made, when a reset is asked for (accepted or refused),
      and, for a browser left with them before, when a reset is finished
      or someone signs in. `lib/site/link-cookies.ts` has the rule;
      `README.md`, "What the site removes", has how it is tested. Seen in
      a real browser against the live service, from a local build: each of
      those left no such cookie, where each had left three or four before
      the change. The privacy policy needed no change: what it says is now
      so. While Supabase's default email is the one going out, the cookies
      are left as the library leaves them, because that link opens with
      them. Not done: a browser that got them before this and never signs
      in, asks or signs out again keeps them until they run out.

## Logan, next

In the order that unblocks the most.

- [ ] **L · Reset your own password once on `firstpassmd.com`,** to the
      mailbox you really use. A minute's work, and two checks nothing else
      has made. It is the only one on the domain itself: ask, then type the
      code from the email or open its link, and choose a password. And it
      is the first email of ours sent to a mailbox that filters what it
      takes: every one so far went to a test inbox that takes everything.
      Two emails should come: the code, and then "Your firstpass password
      was changed". If either lands in spam, say so, and if your mail
      program shows an email's original, send on what it says after
      `dmarc=`: the domain has a DMARC record since 2026-11-13 and this is
      the first chance to see it pass. While there, make a throwaway
      account and delete it: deleting an account has not been tried on the
      domain either.
- [ ] **L · Keep or remove the empty Resend installation at Vercel.** The
      marketplace install that failed ("Done") left Resend listed under the
      Vercel team's integrations with nothing in it and nothing billed. The
      site does not use it. Removing it is tidy and changes nothing; it is
      your account, so it is your click.
- [ ] **L · Move Supabase to the Pro plan.** Ends the weekly pause, adds
      daily backups, and unlocks the leaked-password check.
- [ ] **L · Set up a mailbox for `support@firstpassmd.com`:** Google
      Workspace, or a forwarding service to an inbox you already read. Claude
      adds the DNS records either way. The legal pages still give
      `team@holosbio.co`, another product's address.
- [ ] **L · Name the operator** for the terms and privacy policy: yourself
      or a company, with a postal address if a company.
- [ ] **L · Approve the vendor accounts** as Claude starts each one through
      Vercel: Rollbar, Checkly, and Cloudflare for Turnstile. (Resend is
      done, from its own account.)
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
      Turnstile do the per-visitor limiting. The same holds for a reset
      code typed on the page: Supabase checks 30 codes or links per five
      minutes per address (its dashboard, read 2026-11-13), and the page's
      check also comes from Vercel.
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
      done (Resend, its DKIM and return-address records, Supabase sending
      through it, the hourly cap at 25, a DMARC record at `p=none`, and the
      password-changed notice). What is left: the confirmation and
      change-of-address emails written in firstpass's voice, as the reset
      email is; and the two steps after `p=none`. First an address for
      DMARC reports (`rua=`), once the domain has a mailbox to receive
      them or a report reader is chosen: until then nothing tells us who
      else sends mail in the domain's name, or whether ours passes
      everywhere. Then, after a few weeks of clean reports and once the
      `support@` mailbox signs its own mail for the domain,
      `p=quarantine`: only that asks a mailbox provider to set aside mail
      that pretends to be from firstpass. Each of these is a setting or a
      DNS record, so each needs Logan's yes. Two numbers to keep in view
      as they are added: Supabase's dashboard gives 25 emails an hour for
      the whole project, and Resend's free plan carries 100 a day and
      3,000 a month.
- [ ] **C · Turn on email confirmation**, with a "check your inbox" screen
      and a resend link, tested end to end with a real inbox. Its email
      has to be the site's own, with a link the site redeems itself, as
      the reset email is: the link in Supabase's default confirmation
      email opens with a cookie that signing in to another account in the
      same browser now removes (`lib/site/link-cookies.ts`).
- [ ] **C · Change my email address**, on the account pages. It waited for
      email from the domain, which is now there: a change has to be
      confirmed by a message to the new address, and the shared sender
      could not be relied on to deliver it.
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
  account whose password can never be reset. Fixed by turning on email
  confirmation, which the sender can now carry ("Once the vendor accounts
  exist").
- **The site says whether an address has an account.** Sign-up says so
  outright ("An account with that email address already exists."), and the
  reset page shows it too: the sign-in service refuses a reset only for an
  address that has an account (asked twice in a minute, or past the hourly
  allowance), and answers as if it had sent for one that has none. Hiding
  it starts with a confirmation email at sign-up, which the sender can now
  carry.
- **Email is capped at 100 a day by Resend's free plan, and a reset is two
  emails now:** the code, and the notice that the password was changed. So
  fifty resets, or fewer with other mail, use up a day. What a visitor is
  told when the day's number is reached has not been seen. Anyone can
  spend it: sign-up is open, and each new account can ask for a reset.
- **The hourly cap of 25 may not be applying at all.** Supabase's dashboard
  gives 25 emails an hour for the whole project (Authentication, Rate
  Limits), and the reset page has a sentence for it ("We have sent as many
  emails as we can for now. Try again in an hour."). But in the sign-in
  service's source (GoTrue v2.195.0 and v2.197.0, `internal/api/mail.go`,
  read 2026-11-13) that number is checked only while email confirmation is
  on, and it has been off since 2026-11-11. That would also explain the
  four emails accepted in 26 minutes on 2026-11-13, when the number was
  two, which `README.md` puts down to a fixed window. Read, not measured:
  measuring it means sending more than 25 emails in an hour. Until it is
  known, plan as if Resend's daily number were the only limit, and expect
  the hourly one to start applying the day confirmation is turned on.
- **DMARC is at its first step.** The record is `p=none` with no address
  for reports: it tells a mailbox provider the domain has a policy and
  asks for nothing. And no email of ours has yet been sent to a mailbox
  that filters what it takes, so whether Gmail or Outlook puts the reset
  email in the inbox is not known until Logan's own reset.
- **A browser that made its account or asked for a reset before
  2026-11-13 still carries the sign-in library's unused cookies,** until
  it next signs in, asks for a reset or signs out, or until they run out
  (400 days). New ones are no longer kept ("Done").
- **Every run of the browser tests sends four real emails,** the
  password-changed notices for the passwords it saves, to its own test
  inboxes and through the same sender and the same daily number as
  everyone's. A second Supabase project for tests ("Once Supabase is on
  Pro and readable") would take them off production.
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
