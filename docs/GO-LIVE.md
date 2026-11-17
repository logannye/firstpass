# Going live

What has to be true before firstpass is public, findable and ready for
strangers to sign up, in the order it should be done. First written from an
audit of the repository, the live site and the hosting accounts on
2026-11-12, and updated the same day after the first batch of work was
merged and checked on the live site, again after the landing page was
rebuilt around sign-up and the test-day positioning, again after the
password reset was rebuilt, again once the sign-in settings were applied
and a reset had been finished with a real email, again when Resend was
chosen to deliver the email, again on 2026-11-13 once Resend was
connected and the site's own reset email was going out, and again that
day once Logan had reset his own password on the domain, the operator was
named, mail to the support address was arriving, and Supabase's advisors
and sign-in log had been read, and once more that day when the filter for
the support address was made, pull request #43 was live, and the landing
page's list of what firstpass is not was taken out, again that day when
that change was live, the design for an exam-day report was written,
and Logan approved it, again that day when the report was built and
its three pull requests were open, again that day when the first two
were merged and live and the third was ready, and last that day when the
report itself was merged and its public pages were read on the domain.
Tick an item when it is done and checked, not when it is started.

**Owner** is who has to act: **L** is Logan (it needs a purchase, an account,
or a decision), **C** is Claude (code or configuration, shipped by pull
request).

## Paid-launch update: November 14, 2026

This document began as the free launch checklist. Its older observations below
are dated evidence, not a current assertion that billing is unbuilt. The owner
has now authorized completing launch blockers, end-to-end testing, and production
enablement once ready. That authorization does not establish that a readiness
gate has passed. [BILLING.md](BILLING.md) is the current billing runbook;
[SANDBOX_RESULTS.md](SANDBOX_RESULTS.md) records actual provider evidence.

Read-only checks on November 14 found the live deployment Ready, production
billing variables absent, and production migrations applied through
`20261113000000`. The canonical address is **https://firstpassmd.com**; `www`
redirects to it. Callback and webhook configuration must use the apex, including
`https://firstpassmd.com/billing/events`. PRs #60–64 were still open, with checks
passing on their recorded heads. Recheck those states before release.

A later November 14 setup check observed the correct Stripe live account connected
and the Managed Payments setup steps marked Complete. A read-only API check using
the separately saved restricted live key then verified the same account, charges
and payouts enabled, details submitted, and active card-payment capability. The
credential remains in a private ignored local file; it has not been deployed.
The separate sandbox application key subsequently passed unattended active-account
deletion and protective cancellation, with no approval requests. The live runtime
and hosted operation remain separate checks. On November 14, the owner confirmed
physician, renewal/refund legal, and name-clearance reviews complete, then explicitly
removed review-documentation and explanation-completeness prerequisites from launch.
Review dates, scope records, and reviewed-version documentation are not further
launch gates. Explanation storage and protected completed-answer display are
implemented, but coverage remains 0 of 604 questions. Content is deferred; this
records no approval of missing text and makes no claim of complete explanations.
The optional `node tools/approved-explanations.mjs --require-complete` check still
reports 604 missing when assessing future content completeness. Follow
[APPROVED_EXPLANATIONS.md](APPROVED_EXPLANATIONS.md) if content work resumes;
do not restart the paused question-bank batch.

The remaining payment scenarios, runtime approval policy, hosted webhook,
monitoring/reconciliation, and initial-cap recovery must be completed or explicitly
resolved in the release decision. Link's order-management UI cannot be fully
rehearsed with sandbox purchases; Stripe documents that those purchases do not
appear there. A bounded live pilot, if selected, needs its own controlled scope
and cannot be labeled a completed sandbox test.

The independent recovery worker, provider-read monitor, and database purchase
circuit breaker are now implemented for review. Their cron/runtime configuration
has not been deployed. Migration `20261114110000` denies new purchases unless both
services have fresh, complete, healthy evidence; it preserves existing access and
servicing. Migration `20261114120000` additionally keeps admission paused for
unacknowledged incidents even after automatic cancellation succeeds. The preserved
sandbox incident correctly blocked new purchases; scoped operator review followed
by fresh worker and monitor passes restored health without changing earned access.
Hosted delivery, live runtime verification, and capacity rehearsal remain open.
The combined release now prepares a separate read-only health endpoint and a
default-disabled GitHub/Resend watchdog. The owner confirmed
`support@firstpassmd.com` as the recipient and directed proceeding without alert
setup for now. Sending credentials, notification activation, and mailbox-receipt
rehearsal are deferred, not launch blockers or passed checks. No email has been
sent. This deferral does not waive independent worker/monitor health, durable
incident records, scoped incident review, or failure-closed purchase admission. See
[BILLING_MONITOR.md](BILLING_MONITOR.md), [BILLING_INCIDENTS.md](BILLING_INCIDENTS.md),
and [BILLING_WATCHDOG.md](BILLING_WATCHDOG.md).

Production migration and merge order, founding-cohort handling, and final
activation checks are recorded in [BILLING.md](BILLING.md#production-release-sequence).
The final combined revision must pass its checks. Older requests here for another
merge/deploy confirmation do not override the owner's current authorization.

### Subsequent production preparation checkpoint

On November 14, after the read-only observations above, all 13 pending production
migrations were applied through `20261114130000`. Schema-health checks passed;
25 users, 604 items and 95 responses were preserved. The database was bound to
live Stripe account `acct_1UbmYHLMBey7RgXS` at
`2026-11-14T23:40:47.88167Z`. No launch cutoff, memberships or cap jobs existed at
that checkpoint, and purchases remained off. A fresh private pre-deployment data
backup was saved separately from the earlier validated restore checkpoint; no
claim of byte-identical dump files is made. Hosted runtime/webhook/worker/monitor
configuration and verification remain separate work, not established by migrations.

## Paid-launch update: November 15, 2026

New purchases opened on 2026-11-15 at 18:22 UTC, and the purchase became one
screen at `/full-access` at 19:44 UTC.
[BILLING.md](BILLING.md#live-state-november-15-2026) has the live state, what
was read on production, and what is not yet proven. Since November 16, 2026,
00:21 UTC (November 15 in Pacific time) a new buyer is offered one payment of
US$59 for 730 days of full access in place of the monthly plan
([BILLING.md](BILLING.md#live-since-november-16-2026)). Three things from
November 15 change this list, and one thing prepared on November 17 is waiting:

- **Renewing plans are built and not on sale.** US$9 a month or US$89 a year,
  charged again each period until the buyer cancels, to replace the one payment
  for a new buyer. Five steps put them on sale, each needing Logan's own yes:
  apply the migration, deploy with the switch unset, create two live prices,
  set the two price settings and run the preflight, then turn the switch on
  with the Terms date set to that day
  ([BILLING.md](BILLING.md#deploy-order-1)). No purchase has been rehearsed, in
  a sandbox or live ([what is not verified](BILLING.md#what-is-not-verified-renewing-plans)).
  No recovery-worker redeploy is needed.

- **A purchase by Logan is not required to ship.** His first instruction that
  day put a real-money purchase test last of all the go-live work. Later the
  same day he removed it as a requirement
  ([BILLING.md](BILLING.md#a-purchase-by-the-owner-is-not-required-to-ship)).
  Nobody asks him to pay, and nobody working for him makes a live charge. Test
  mode on a local server and read-only checks of production stand in for it.
  Taking money in live mode stays unproven until the first real customer pays.
- **GitHub Actions is not running.** The cause is the GitHub account's Actions
  billing, not a workflow file. Until it is settled, no workflow vouches for a
  pull request: run the suites locally and say so. The keep-awake job is not
  running either. "Logan, next" has the item.
- **Alerts come from Checkly, not the GitHub watchdog.** Every five minutes, on
  a private repository, is paid minutes. Checkly's free plan carries the uptime
  check and the billing health check instead, and has since that day
  ([BILLING_WATCHDOG.md](BILLING_WATCHDOG.md#what-is-running-november-15-2026)).

## Decisions made

- **The address is `firstpassmd.com`**, bought through Vercel on 2026-11-12.
- **The initial launch was free.** Paid billing was not built at the November 12
  decision. The November 14 update above records the current implementation and gates.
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
- **firstpass is operated by Logan Nye, an individual in San Francisco,
  California** (Logan, 2026-11-13). Both legal pages say so, and "we" on
  them means the operator. A city and a state are published and a street
  address is not. If a company is formed later, `lib/site/legal.ts` is the
  one place the name changes, and the terms need reading again that day:
  they are an agreement with a person now.
- **Mail to `support@firstpassmd.com` is forwarded to the Gmail inbox Logan
  already reads** (Logan, 2026-11-13, over a Google Workspace mailbox).
  ImprovMX does the forwarding, on its free plan. It costs nothing and
  there is no second inbox to forget. What it gives up: a reply goes out
  from Logan's own Gmail address, and forwarded mail is the kind Gmail
  filters hardest ("Done" has what the first test showed).
- **Supabase stays on the free plan for now** (Logan, 2026-11-13: "Not
  now"). What waits on Pro keeps waiting: backups, a proven restore, the
  leaked-password check, and removing the keep-awake job.
- **The landing page does not list what firstpass is not** (Logan,
  2026-11-13). The five questions and answers under "What it is, and what
  it isn't" came off the page because they advertised their five items as
  shortcomings. Each limit is still said on the page once, as a fact
  (`docs/POSITIONING.md`, "The site"). Two of the five are gaps in the
  product, no score after an exam day and no layout for a phone. The
  first is built, merged and live ("Done"); the second is the discussion
  after it.
- **The exam-day report shows totals only** (Logan, 2026-11-13): how many
  questions were right, for the day, for each block and by subject, and
  not the answer to each question.
- **The design for the exam-day report is approved as written** (Logan,
  2026-11-13), its twelve choices included. Three of them shape the
  build: no way to end an exam day early is added in this piece of work;
  a question that is live keeps its right answer at the same letter, and
  a test holds that; and the privacy page changes first, in its own pull
  request. Approving the design is not approving a merge: each pull
  request of the build still waits for Logan's yes.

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
| Mail to the support address | ImprovMX | Forwards to an inbox already read, free. Not in Vercel's marketplace: the account is Logan's own, under his Gmail address |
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
      which is what DMARC compares. Seen later the same day: Gmail's own
      verdict, a pass, on two emails of ours (the support address entry,
      below).
- [x] **C · `firstpass-ashen.vercel.app` redirects to the domain**
      (2026-11-13, 12:04 UTC, on Logan's "proceed"). A permanent redirect
      (308) set on the address in the Vercel project, as `www` has. Path
      and query are kept: `/login?next=…`, `/sample` and `/auth/callback`
      each answered with the same address on `firstpassmd.com`. This list
      had put Logan's own reset on the domain before this step, and it
      was before it: 07:10 UTC, five hours earlier (below). Claude
      believed at the time that the reset was still to do, and went ahead
      because the old address was the same build as the domain, so it was
      never a second way through a reset. The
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
      being saved. Seen later the same day in Gmail, where it reads as
      written; that copy was a forwarded one, and Gmail filed it as spam
      (the support address entry, below).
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
- [x] **L · Logan reset his own password on the domain** (2026-11-13,
      07:10 UTC), to the Gmail inbox he really uses. Read afterwards in the
      sign-in service's log: two sign-ins refused at 07:09:44 and
      07:09:54, a reset asked for at 07:10:06, finished at 07:10:29, and
      the new password saved a second later. The email was in his inbox,
      not in spam, and by Gmail's account of it was delivered one second
      after it was written. It is the first email of ours sent to a
      mailbox that filters what it takes. Gmail's checks on it: SPF
      passed, and DKIM passed for `firstpassmd.com`. Its summary gives
      DMARC as failed, and the email's own record of the checks has no
      DMARC line at all: at 07:10 the domain had no DMARC record, which
      came at 11:59. Emails after the record pass (the next entry). Not
      seen: the password-changed notice in his inbox, because the notice
      was switched on five hours after this reset; and Gmail's DMARC
      verdict on an email of ours sent straight to a mailbox since the
      record went up, which the next email a Gmail address gets from us
      will show. Not tried: deleting an account on the domain ("The day
      itself").
      A correction to the record: for some hours Claude reported this
      reset as not done, having read an empty `recovery_sent_at` on the
      account. The sign-in service empties that field when the new
      password is saved, so it says nothing about whether a reset
      happened. The log is the record.
- [x] **L+C · Mail to `support@firstpassmd.com` reaches Logan**
      (2026-11-13, on Logan's choice of forwarding). ImprovMX, on its free
      plan, forwards it to his Gmail inbox. Logan made the ImprovMX
      account and its password. Claude added the domain there and then,
      only once the domain was claimed in that account, wrote three
      records to the domain's zone at Vercel (about 13:23 UTC): two MX
      records, `mx1.improvmx.com` (10) and `mx2.improvmx.com` (20), and a
      TXT record at the bare domain, `v=spf1 include:spf.improvmx.com
      ~all`. The order matters: a domain whose MX records name a
      forwarder where nobody has claimed it can be claimed there by
      anyone. Two addresses are set at ImprovMX, `support` and a
      catch-all, so mail to any name at the domain reaches the same
      inbox. The site's own email is not touched: it returns to
      `rsend.firstpassmd.com`, which has an SPF record of its own, and
      nothing sends mail from the bare domain.
      Tested at 13:26 UTC with the site's own sender: a reset email and a
      password-changed notice for a throwaway account at
      `support@firstpassmd.com`, made for the test and deleted five
      minutes later. ImprovMX's log shows Gmail accepting both, 4 and 30
      seconds after ImprovMX had them, and both are in Logan's Gmail.
      **Gmail filed both as spam.** Its stated reason: "This message is
      similar to messages that were identified as spam in the past." Its
      checks on the notice all passed: SPF (for the forwarder's server),
      DKIM for `firstpassmd.com`, and DMARC, the first DMARC pass seen
      for our mail at a mailbox provider. So forwarding works and the
      mail is authentic; where Gmail puts it is the open point, and a
      filter settles it ("Logan, next"). Not tried: a letter from an
      outside mailbox, which is what a student's would be. The two test
      emails were our own no-reply sender writing to our own domain
      through a forwarder, an unusual letter, and the one email of ours
      sent straight to Logan's Gmail went to his inbox (the entry above).
      Seen later the same day: the filter is made, and a third email of
      the same kind reached the inbox because of it (the next entry).
- [x] **L+C · A Gmail filter keeps mail to the support address out of
      spam** (2026-11-13, on Logan's word; Claude made it in Gmail's
      settings). It matches mail addressed to `support@firstpassmd.com`
      and does one thing: never send it to Spam. No label, and nothing
      marked important. Tested at 15:44 UTC with one more reset email
      from the site's own sender, for an account made for the test and
      deleted in the same run. It is in the inbox, and Gmail says on it:
      "This message wasn't sent to spam and was delivered based on your
      Gmail filters." So Gmail still judges our forwarded email to be
      spam, and the filter is what delivers it. What the filter gives
      up: everything sent to that address arrives, wanted or not. It
      covers `support` and not the other names the catch-all forwards.
      Not tried, still: a letter from an outside mailbox.
- [x] **C · Both legal pages say who operates firstpass and give the
      support address, and the site has a `security.txt`** (pull request
      #43). The privacy policy and the terms each say "firstpass is
      operated by Logan Nye, an individual in San Francisco, California",
      written from `lib/site/legal.ts` so the two cannot disagree. The
      contact address on both is `support@firstpassmd.com`, where it was
      another product's. The terms put the operator, not the product's
      name, behind ownership, liability and the agreement itself. The
      privacy policy gains what the address brings with it: that writing
      to us gives us your address and your message, that ImprovMX forwards
      that mail and Google holds the mailbox, and how long it is kept.
      `/.well-known/security.txt` gives the same address for reports of a
      weakness, an expiry date 330 days after the build that wrote it (so
      each deployment renews it), and its own address on the domain.
      `test/unit/legal.test.mjs` and `test/unit/security-txt.test.mjs`
      hold the pages and the file to the code, and
      `test/web/findable.test.mjs` reads the served file. Seen in a
      browser on a local build, on a laptop and at phone width. Read on
      the live domain after the merge (the next entry).
- [x] **C · Pull request #43 is live and read on the domain** (merged
      2026-11-13 at 15:47 UTC, on Logan's yes). `/privacy` and `/terms`
      each say who operates firstpass, give `support@firstpassmd.com` as
      their only address, and are dated November 13, 2026.
      `/.well-known/security.txt` is served as plain text with that
      address, an expiry of 2027-10-09, and a `Canonical` line that
      names the domain. The production gate passes, 13 of 13.
- [x] **C · The landing page no longer lists what firstpass is not**
      (pull request #44, on Logan's instruction of 2026-11-13). The
      section "What it is, and what it isn't", its five questions and
      its anchor are gone; nothing linked to the anchor. Each of the five
      is still said on the page once ("Decisions made" says where to
      look). `docs/POSITIONING.md` said the section stays and now
      records why it went, and `test/unit/positioning.test.mjs` fails if
      the list comes back. Seen on a local build at laptop and phone
      width. Merged 2026-11-13 at 16:14 UTC on Logan's word, and read on
      the domain a minute later: six sections, none of the five
      questions, and each of the five facts still said. The production
      gate passes, 13 of 13. All four checks were green on the commit
      that was merged. The macOS check passed on a second attempt: GitHub
      had cancelled the first after fifteen minutes without finding a
      machine to run it on.
- [x] **C · A test that fails now and then is explained** (2026-11-13).
      After that merge the `tests` workflow failed once on `main`, in
      `test/launcher-flow.test.mjs`: after a reload during the tutorial
      the page showed the start screen. The same files had passed twenty
      minutes earlier on the same machine image and browser, and the
      re-run passed. Repeating the test's steps here: no miss in 270 runs
      on an idle machine, 2 in 3,200 with eight copies running at once.
      On a miss the tab's `sessionStorage` held the entry as the page
      unloaded and was empty afterwards. The tests' stand-in server
      (`test/api-stub.mjs`) keeps its exam session there, so the page was
      told there was no session and rightly showed the start screen. The
      product does not use that storage for the exam: in production the
      session is in the database. The fix, keeping the stand-in's state
      in the test process, is its own pull request, #46, from another
      session; it was merged later that day (see the entry for it below).
- [x] **L · The design for the exam-day report is approved as written**
      (2026-11-13). See "Decisions made".
- [x] **C · The design for the exam-day report is checked against the
      code, and the live database is counted** (2026-11-13). A reviewer
      read the first draft and found four statements the code does not
      support; each was confirmed and the design rewritten. The exam
      screen has no way to end a day early. The day's own row cannot say
      which blocks were opened, so the report counts from the block rows.
      A block the clock closed with nobody there is stamped with the time
      the day was next read, so its end is taken as its deadline. And an
      old answer is a letter that can only be compared with today's key,
      while the first 120 questions were rewritten under their old
      numbers an hour before sign-up opened; nothing has changed in place
      since. Counted at 17:24 UTC: 21 accounts, 20 of them test accounts,
      and the one other holds no exam day and no study block. The only
      exam day stored is a test account's, from 2026-09-03. So the report
      puts nobody's stored answers to a new use today.
- [x] **C · The exam-day report is built, in three pull requests**
      (2026-11-13; for what is merged, see the next item). This is the
      order they are merged in. **#47,
      the privacy page,** names the report as a use of stored answers.
      **#48, the rule** that a live question's right answer keeps its
      letter: a record of all 444 right answers (`data/right-answers.json`),
      a test that holds the bank to it, and a seed tool that sends nothing
      while the two disagree and marks a retired question retired. The
      record was made from the bank as it is, and its first 280 entries
      equal the bank when sign-up opened. The record is never served, and
      three tests hold that; the production gate asks the live site for it
      and is 15 tests where it was 13. **#49, the report,** a draft until
      the other two are in: the list of exam days on the dashboard, the
      report page, the way to it from the exam's last screen, and every
      sentence that said an exam day has no score. Nothing new is stored and
      there is no migration.
      Checked: on #48, 726 tests of 726, the type check and the build. On
      the report, 717 tests of 717, the type check, the build, and the
      report's own test against the built site and the live database, 13 of
      13, with no row left behind. Each of the report's rules was broken on
      purpose and a test failed each time. A reviewer that had not seen the
      work read the whole branch against the design before it was pushed. It
      found no way for one account to read another, and nothing that puts a
      question or the key on a page. Of ten other things it found, eight
      were changed, each with a test seen failing first; the merge order is
      held by the draft; and one, an index, is under "Still true and still
      open".
      One thing departs from the design's words. The design has the last
      screen say "Your report is on your dashboard" for every finished day.
      A day in which no block was opened and closed has no report, and the
      page is not told which kind of day it has found. So the last screen
      says "your report" only in the page that loaded a block of that day
      itself; for a day it finds already over, and for a day the server
      ended early, it says the day is on the dashboard and promises nothing
      more. The pull request says how to have one wording instead.
      Counted again at 18:55 UTC: 23 accounts, 22 of them test accounts (two
      are new, the report test's own). The one other holds no exam day and
      no study block, and the only exam day stored is still the test
      account's from 2026-09-03, which is before reports begin. So the
      report still shows nobody an old answer in a new way.
      Not done: the seed tool as changed has run only against a stand-in,
      never the real database (its reading of the live questions was checked
      read-only, 444 of them); nobody has sat a fourteen-block day for the
      report; and nothing of the three is on the live site.
- [x] **L, C · The privacy page and the rule for right answers are merged
      and live; the report is ready** (2026-11-13). Logan said to merge
      both. #47 was merged at 20:49 UTC (`6b4eab4`) and #48 at 20:50
      (`adf48f8`), each at the commit whose four checks had passed. The date
      held: it was November 13 in UTC and in California, which is the date
      the privacy page gives.
      Read on `firstpassmd.com` after the deploy: the privacy page carries
      the line that names the report, under "Effective November 13, 2026",
      and the production gate passes, 15 of 15, two of them that the record
      of right answers is not served under `/exam` or `/sample`. The checks
      on `main` passed after both merges.
      Then the report's branch. A test file was written first,
      `test/unit/report-premises.test.mjs`: the record of right answers, its
      check and its tests are there, every question in the bank has a
      recorded right answer, and the privacy page names the report. Three of
      its four tests failed on the branch as it was. `main` was merged in
      with no conflict and they pass. On the result: 771 tests of 771 (unit
      596 with the database, none skipped), the type check, the build, the
      report's own test against the built site and the live database, 13 of
      13, with no row left behind, and the asset test #48 changed, 12 of 12.
      #49 is no longer a draft.
      Counted again at 20:54 UTC, the same as at 18:55: 23 accounts, 22 of
      them test accounts; the one other holds no exam day and no study
      block; the only exam day stored is the test account's from 2026-09-03.
      Not done: nothing of the report is on the live site; the test that
      signs in and asks for the record (`test/web/exam-serves.test.mjs`) was
      last run on #48's own branch and not on the merged result; the seed
      tool has still not met the real database; nobody has sat a
      fourteen-block day.
- [x] **L, C · The exam-day report is merged and live** (2026-11-13). Logan
      said to merge #49 once its checks were green. One of the four was not
      at first: the Linux test job failed in one test of the launcher flow,
      "reloading during the tutorial resumes the authoritative session
      phase", the same test, with the same timeout, that failed once on
      `main` earlier that day and whose cause is the stand-in server's state
      (see that entry; #46 is its fix, still open). Run again, it failed in
      the same test. In the same minutes this pull request's branch, which
      changes only documents, failed in another test that reloads the page.
      So it was not the report's code. The same commit passed that tier
      here, 58 of 58, and the job passed on its third run. #49 was merged at
      21:03 UTC (`272a19f`) with all four green, and `main` after the merge
      is the tree those checks ran on. Three failures in ten minutes is more
      than this test had shown before: #46 should go in before the next pull
      request that runs it.
      Read on `firstpassmd.com` after the deploy, signed out: the landing
      page says "No question repeats within the day" and that the dashboard
      has the report; the test-day guide says the same in its paragraph
      about firstpass; neither still says an exam day on firstpass ends
      without a score; the dashboard and a report's address send a visitor
      to sign in; the production gate passes, 15 of 15. The same reading
      failed in five lines against the site before the merge. The guide's
      opening line still says the real exam gives no score at the end, which
      is about Step 1 and stays.
      Not done: nobody has opened a report on the live site signed in, and
      the exam's last screen was not read there either, because the exam is
      served only to a signed-in visitor. Only Logan can sign in to
      production, and it is under "Logan, next".
- [x] **L, C · The fix for the test that failed on a reload is merged**
      (2026-11-13). Logan said to merge #46 after it had failed three times
      around the report's merge. It changes two test files and nothing the
      site serves: the stand-in server's state is kept in the test process
      and no longer in the page's storage. Before the merge, the whole suite
      was run here on `main` with #46 merged in: 773 of 773, the launcher
      flow 60 of 60. Merged at 21:08 UTC (`542703b`) at the commit whose
      four checks had passed. Not shown: that the failure is gone. It was
      rare before today, so only time on the hosted runners will say.
- [x] **L · The documents pull request, #45, is merged** (2026-11-13, 21:21
      UTC, `11b2063`), on Logan's word, with its three checks green: the
      report's design, its plan and this file. `main`'s checks passed after
      it.
- [x] **L · The design for the daily dashboard is approved** (2026-11-13),
      in Logan's words "Let's skip the exam date for now then. Everything
      else is approved". The design is pull request #50. Headline figures
      count first attempts only and a blank counts against every percent.
      The exam date and its countdown are under the design's "Later".
- [x] **L · Pull request #51 is merged** (2026-11-13, 22:50 UTC,
      `2c97ffb`), on Logan's word, at the commit whose four checks had
      passed: the privacy page names the dashboard's figures, effective the
      same day.
- [x] **L, C · The daily dashboard is merged and live** (2026-11-13), each
      merge on Logan's word and at the commit whose checks had passed: the
      dashboard, pull request #53, at 22:53 UTC (`47740c3`), then #52, the
      index on `blocks` by student and start time, at 22:55 UTC (`fb506e4`).
      The production build succeeded and `main`'s checks passed after each.
      The index was applied to the live database on his words "Merge and
      apply", with `supabase db push`; a dry run first listed that one
      migration and nothing else, and the database then reported itself up
      to date. With the index in place the dashboard's page test and the
      exam-day report's were run on `main` against the live database: 13 of
      13 each. Pull request #50, the design and the plan, needed no
      merge of its own: #53 carried both, and GitHub marked #50 merged. Not checked: the dashboard signed in
      on production, which only Logan can do ("Logan, next"), and whether
      the index changed the page's speed. Found afterwards: a signed-out
      visitor who follows `/exam?size=10` is sent to sign in and arrives at
      the start screen with no size chosen. The dashboard's own button is
      shown only to a signed-in student.
- [x] **C · Supabase's advisors and sign-in log are read** (2026-11-13),
      in the dashboard, in Logan's browser. The desktop app's connection
      still reaches only his other organisation, so it was not used.
      Security advisor: no errors. Four warnings that two functions,
      `reject_exam_session_during_study` and
      `reject_study_block_during_exam`, may be executed by a signed-out or
      a signed-in caller; one that leaked-password protection is off (it
      needs the Pro plan); and a note that `items` has row-level security
      and no rule, which is the design: nothing reads the bank with the
      public key. Asked with the public key, both functions answer "not
      found": they are trigger functions, which the API does not offer.
      So the permission is unnecessary, not an opening. Performance
      advisor: three warnings that the row rules on `blocks`, `responses`
      and `exam_sessions` work out who is asking once for every row, and
      four notes. One migration answers the warnings ("Claude, next").
      Sign-in log: it starts at 2026-11-12, 17:25 UTC, because the free
      plan keeps about a day, and the sign-in service keeps no audit
      table in the database to fall back on (`auth.audit_log_entries` is
      empty). One address in it was unfamiliar: a whole run of the
      browser tests on 2026-11-12, 17:25 to 17:39 UTC, came from an
      address that is not this Mac's usual one. It is registered to
      PacketHub S.A., whose network NordVPN's servers are on, and NordVPN
      is installed and running on the Mac that ran the tests. Read as
      that Mac behind its VPN, and no key was changed.
- [x] **C · How sign-in attempts are counted is measured** (2026-11-13).
      Supabase allows 30 sign-ins and sign-ups per five minutes per
      address, and 30 checks of a code or link, and it counts by the
      address a request comes from. In its log, every sign-in, reset and
      code check made on the live site comes from one of Vercel's servers
      (Amazon addresses, at least two in a day's log) and never from the
      visitor. So each limit is shared by everyone using the site at
      once. A quiet day never reaches it. A room of people signing up in
      the same five minutes would, and so would one person pressing a
      button thirty times, for everybody. The service can be told the
      visitor's address: a request made with a secret key may carry it in
      an `Sb-Forwarded-For` header, once "IP address forwarding" is
      switched on for the project (Authentication, Rate Limits). Read in
      Supabase's guide and in the service's source (GoTrue v2.197.0,
      `internal/sbff`), not tried; reaching a limit was not tried either.
      What to do about it is under "Claude, next".
- [x] **C · Spending is capped or watched on both accounts** (read
      2026-11-13). Vercel: the team has a budget of $200 with alerts at
      50, 75 and 100 percent of it. Pausing production at the limit is
      off and was left off: a pause stops every project on the team, not
      only this one. Supabase: the organisation is on the free plan,
      which has nothing to bill. Look again the day Supabase moves to
      Pro.
- [x] **C · The empty Resend installation at Vercel stays** (Logan left
      the choice to Claude, 2026-11-13). It is attached to no project,
      has nothing provisioned in it and bills nothing, and removing it
      gains only tidiness. If it is ever in the way: Vercel, the team's
      Integrations, Resend, Remove.
- [x] **C · The federal trademark register is searched for the name**
      (2026-11-13, at the USPTO's own search). The name is crowded in
      exam preparation. In class 41, education: a pending application for
      "1 FIRSTPASS REAL ESTATE EXAM PREP" (serial 50100277, filed
      2026-09-10, for exam preparation by online courses and practice
      examinations), and a registered "FIRSTPASS" (registration 7637528,
      American Sports Institute, education about sport). No live mark in
      class 9, software. Off the register, `firstpassprep.com` sells
      "FirstPass™" preparation for the pharmacy law exam. Limits: the
      federal register only, exact and near-exact spellings, no state
      registers, no search of unregistered use, and no opinion on whether
      any of it stands in the way. That opinion is a trademark
      attorney's, and the decision is Logan's ("Logan, next").
- [x] **L · The domain's registrant email is verified** (read from Vercel
      on 2026-11-13). The registrar has to confirm it within 15 days of
      the purchase or switch the domain off, and it is confirmed.
- [x] **L+C · An uptime check and a billing alert, from Checkly, at no
      charge** (2026-11-15, on Logan's yes). Logan accepted the
      marketplace terms himself. Claude added Checkly on its Hobby plan,
      US$0.00 a month with no payment method required, and made four
      checks through its API: the home page, the sample block, a
      signed-out API route, and the billing health check. A failure that
      survives one retry sends one email to `support@firstpassmd.com`,
      and the recovery sends another. Logan ran the script that made the
      health token, stored it in Checkly and in Vercel's production
      environment without showing it, and redeployed production from the
      same commit (21:41 UTC). Seen that day: a failure email at 21:02
      UTC, before the token existed, and a recovery email at 21:48 UTC,
      after the check's first run with it passed. Not seen: the alert
      for a stalled worker or monitor, which has not been rehearsed on
      production. What runs, the free plan's limits and how to change it:
      [BILLING_WATCHDOG.md](BILLING_WATCHDOG.md#what-is-running-november-15-2026).
- [x] **C · Mail from an outside sender reaches the support address**
      (2026-11-15). Checkly's two alerts, sent from its own domain to
      `support@firstpassmd.com`, were each in Logan's Gmail inbox within
      two seconds, under the Updates tab and not in spam. They are a
      service's notices, not a person's letter, which is still untried;
      the forwarder and the filter are the same for both.

## Logan, next

In the order that unblocks the most.

- [ ] **L · Open the dashboard on the live site, signed in.** It is what a
      student lands on after signing in, and nobody else can sign in to
      production. A new account is told to start with ten questions; the
      figures appear after the first finished block.
- [ ] **L · Then: what a phone gets.** The landing page no longer answers
      it as a question. What the product does today is under "Not
      infrastructure, but a visitor will notice".
- [ ] **L · Accept the marketplace terms for Rollbar.** One command in a
      terminal, from the project folder:
      `vercel integration accept-terms rollbar`. Vercel's tool takes that
      step only from a person at a keyboard. Claude then provisions it on
      a free plan named in the command, and wires it in. Accepting the
      terms costs nothing. The same step for Checkly was taken on
      November 15 ("Done").
- [ ] **L · GitHub's Actions billing, when you choose to. It costs what
      the account owes.** GitHub's Billing page shows a payment
      authorization that failed and Actions usage past what the free plan
      includes, and no workflow here has started since 2026-11-14
      23:58 UTC. Most of that usage is other private repositories, not
      this one. Settling it is yours, and nothing in this repository
      changes it. Free, and worth doing at the same visit: the other
      budgets on that page are marked "Usage blocked" at their limit and
      the Actions budget is not. Making it stop at its limit too is a
      setting on that page (seen, not tried).
- [ ] **L · A Cloudflare account**, for Turnstile (free). Sign up or sign
      in; Claude does the rest from there. Turnstile also waits on the
      tests moving off the production project ("Once Supabase is on
      Pro").
- [ ] **L · Decide what to do about the name.** The register search is in
      "Done". The choices are a trademark attorney's opinion, a filing of
      your own, another name, or going ahead knowing what is there.
- [ ] **L · Move Supabase to the Pro plan**, when you choose to (declined
      for now on 2026-11-13). Ends the weekly pause, adds daily backups,
      and unlocks the leaked-password check.
- [ ] **L · Say where DMARC reports should go.** The domain can receive
      mail now, so the record can name an address. Either the reports
      arrive in your Gmail as attachments, a few a day, or a report
      reader is chosen to turn them into a page. Either is a change to a
      DNS record.
- [ ] **L · Decide whether firstpass invites security reports.** The terms
      forbid probing the site, and `security.txt` gives an address for
      whoever finds a weakness anyway. That is a common pairing, and one
      sentence of policy (report it to us, do not use it, and we will not
      pursue a report made in good faith) would make it a deliberate one.
- [ ] **L · Optional: reply from the support address.** A reply to a
      student goes out from your own Gmail address today. Gmail's "Send
      mail as" should be able to send as `support@firstpassmd.com`
      through Resend (not tried); it needs a Resend key typed into Gmail,
      which is yours to type.
- [ ] **L · Optional: reconnect the desktop app's Supabase connection** to
      the organisation that owns firstpass. Nothing waits on it any more:
      the advisors and the log were read in the dashboard.

## Claude, next

### Now

- [ ] **C · Sign-in attempts counted so that a crowd is not refused,
      before anything is announced to a room.** Measured in "Done": each
      limit of 30 per five minutes is shared by every visitor, because
      Supabase sees Vercel's address. Two changes, and Claude's advice is
      both, in this order. First raise the two numbers
      (`sign_in_sign_ups` and `token_verifications` in
      `supabase/config.toml`) to what a room needs. That is one settings
      push, and it also covers a class behind one campus address, which
      the second change does not. Then have the site pass the visitor's
      address to the sign-in service, so that one visitor can no longer
      use up everyone's allowance: a client that holds the secret key and
      is used for nothing but sign-in calls, and "IP address forwarding"
      switched on for the project. Until Turnstile is on, a higher number
      is also a higher number for anyone calling Supabase directly,
      around the site. Each is a setting on the live project, so each
      needs Logan's yes.
- [ ] **C · One migration for what the advisors reported:** take the
      permission to execute the two trigger functions away from the
      signed-out and signed-in roles, and have the row rules on `blocks`,
      `responses` and `exam_sessions` work out who is asking once for a
      query, not once for a row. The tests that hold those rules run
      against the live database, so the migration is applied on Logan's
      yes and the tests are the check afterwards.
- [ ] **C · On or after 2026-11-19, a week of firewall counts:** read what
      the two rules counted (the project's Firewall page in Vercel, filtered
      by rule), confirm no real visitor comes near either number, then set
      the two rules to refuse. Staged first, published on Logan's yes.
      One thing to weigh before the sign-in rule refuses anything: it counts
      by address, and a class on one campus network shares an address. If
      firstpass is ever announced to a room, twenty sign-ups in a minute
      from one address is an ordinary minute. Choose the number from the
      counts, not from the current 20.

### Once Supabase is on Pro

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
      DMARC reports (`rua=`), which the domain can now receive ("Logan,
      next" has the choice): until then nothing tells us who else sends
      mail in the domain's name, or whether ours passes everywhere. Then,
      after a few weeks of clean reports, `p=quarantine`: only that asks
      a mailbox provider to set aside mail that pretends to be from
      firstpass. Nothing sends mail as the domain today except Resend,
      which signs it; if replies are ever sent as `support@`, they have
      to go through a sender that signs for the domain too, before that
      step. Each of these is a setting or a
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
- [ ] **C · Vercel Web Analytics and Speed Insights.**
- [ ] **C · Name each new vendor that touches personal data in the legal
      pages,** before it is handed any. `test/unit/legal.test.mjs` holds
      the pages to the code. The operator, the support address, Resend,
      ImprovMX and Google are there (pull request #43 for all but
      Resend); the error tracker is the next to weigh. The uptime check
      was weighed on November 15: Checkly is handed no student's data. It
      asks for three public addresses and the billing health answer, and
      it writes to the support address. Claude's reading is that it does
      not need naming; the call is Logan's.
- [ ] **L+C · Google Search Console and Bing Webmaster Tools.** Logan adds
      the property from his account; Claude places the verification record
      and submits the sitemap. Until this is done neither index has been
      told the site exists: on November 16 a search for the domain returned
      no page of it. An assistant that answers from Google's or Bing's
      index cannot name a site that is in neither, so this comes before
      everything else under "Search" in `docs/POSITIONING.md`.
- [ ] **L+C · Tell Bing's index which pages exist (IndexNow).** Once the
      release that serves the key file is live, `npm run indexnow` shows
      what would be sent and `npm run indexnow -- --send` sends the
      sitemap's addresses and the site's public key to `api.indexnow.org`.
      It reaches Bing and the engines that share the protocol, not Google.
      It is a message to an outside service, so Claude sends it on Logan's
      yes, and again after a release that adds or changes a public page.
- [ ] **L · Be mentioned where students read.** A post, as the maker and
      saying so, in the Step 1 and medical school communities on Reddit and
      on Student Doctor Network; a short screen recording on YouTube; a
      request to be listed in medical school library guides and student-run
      lists of Step 1 resources. How often other people name a product is
      what most decides whether an assistant names it, and no page of the
      site can do that. `docs/POSITIONING.md`, "Social" and "AI assistants".
- [ ] **L+C · The first monthly check of what assistants say** (the ten
      questions under "AI assistants" in `docs/POSITIONING.md`), once the
      site is indexed. It is the baseline the later months are read against.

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
- [ ] **C · After the first real purchase by a customer: read it.** A
      purchase by Logan is not a step
      ([BILLING.md](BILLING.md#a-purchase-by-the-owner-is-not-required-to-ship)),
      so the first real payment is a customer's. Claude makes no payment.
      When it happens, Claude reads the webhook deliveries in Stripe, the
      buyer's purchase row, the membership and the billing-health alert, and
      changes nothing. The payment is refunded in full on request within 14
      days, as any buyer's is.
- [ ] **L · Announce.**

## Still true and still open

- **A finished study block is kept and can be opened again**, from the end
  screen of the block, from the dashboard's recent blocks and from
  `/dashboard/blocks`: one question at a time, with the answer given and the
  key marked on its options, and the explanation when one is approved (180 are in
  `data/approved-explanations.json` since 2026-11-17, and the live bank was
  seeded with them that day, the last load at 22:53 UTC). Its score is not stored;
  the page and the dashboard count it again from the stored answers and
  today's key. From the instant in `ACTIVITY_START`
  (`lib/exam/activity-core.ts`) the time on each question and each change of
  answer are recorded and shown there too; nothing recorded is shown for a
  block begun before it, and its page says from when times are recorded. A
  study block left open stays open until the student resumes it, and while
  it is open no exam day can be begun.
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
  asks for nothing. Gmail has passed two of our emails on it, both of
  them forwarded copies.
- **Where our email lands is known from four emails, all at Gmail.** One
  reset email sent straight to a Gmail address went to the inbox. Three
  went through the support address's forwarder: Gmail filed two as spam
  and delivered the third only because of the filter. Nothing has been
  sent to Outlook, Yahoo or a university mailbox, and many students will
  read it in one of those.
- **The support address is a forwarder, not a mailbox.** Mail to any name
  at the domain goes through ImprovMX to Logan's Gmail. Gmail judges our
  own forwarded email to be spam, and a filter delivers mail to `support`
  all the same ("Done"). Mail to any other name at the domain is not
  covered by the filter and may sit in spam, which Gmail empties after 30
  days. A letter from an outside mailbox has not been tried. A reply goes
  out from Logan's own address. And the catch-all means that inbox gets
  whatever is sent to any address at the domain, wanted or not.
- **The limits on sign-in attempts are shared by every visitor,** thirty
  per five minutes for each of Vercel's addresses, because Supabase sees
  Vercel and not the visitor ("Done", and the fix under "Claude, next").
  Thirty attempts from anyone use up the allowance for everyone on that
  address, and it comes back a little at a time.
- **There is no lasting record of sign-in events.** The sign-in service
  keeps no audit table in the database, and Supabase's log on the free
  plan goes back about a day. A question about who signed in last week
  cannot be answered.
- **The terms forbid testing the site's security, and `security.txt`
  gives an address for reports of weaknesses,** with no policy between
  the two ("Logan, next").
- **Only the guides give their own address in their social card
  (`og:url`).** The landing page and the rest leave it out on purpose:
  set once for the whole site it would give every page the home page's
  address. `lib/site/guides.ts` is how a page sets its own.
- **A browser that made its account or asked for a reset before
  2026-11-13 still carries the sign-in library's unused cookies,** until
  it next signs in, asks for a reset or signs out, or until they run out
  (400 days). New ones are no longer kept ("Done").
- **Every run of the browser tests sends four real emails,** the
  password-changed notices for the passwords it saves, to its own test
  inboxes and through the same sender and the same daily number as
  everyone's. A second Supabase project for tests ("Once Supabase is on
  Pro") would take them off production.
- **No bot check** on sign-up, sign-in or reset, and sign-up can be called at
  Supabase directly, around the site and its firewall.
- **The database is on Supabase's free tier:** it pauses after a week without
  activity (a daily GitHub job keeps it awake) and has no automatic backups.
- **The tests run against the production database.**
- **No error tracking and no analytics.** The uptime check and the billing
  alert have run since November 15 ("Done").
- **GitHub is on the free plan**, where a private repository cannot have a
  protected `main`. The repository has to stay private (`reference/`). The
  new workflow reports on every pull request, but nothing forces a merge to
  wait for it.
- **The planner reads the bank in one request, and one answer holds at most
  1,000 rows.** Both places that deal a block ask for every live question at
  once (`app/api/block/route.ts`), and the database gives back no more than
  `max_rows`, 1,000, without saying that it stopped. Today the bank is 444,
  so nothing is lost. Past 1,000 live questions a block would be dealt from
  1,000 of them. The report and the seed tool already read in pages. Read in
  the code on 2026-11-13, not tried.
- **Counting repeats reads every block of the student since reports began,
  and no index begins with `blocks.user_id`.** The report looks for each of
  the day's questions in the student's earlier blocks (`earlierBlocksOf` in
  `lib/exam/report.ts`), so the database scans the table for one account's
  rows. The table is small today. An index on the account and the start time
  is a migration, and the report's pull request has none; it is the first
  thing to add when the table grows. Read in the code and the migrations on
  2026-11-13, not measured.

## Paid charging after the free launch

The original November 12 checklist deferred billing. It is now implemented in
review branches, with real sandbox evidence and unresolved release gates. Use
[BILLING.md](BILLING.md), not this historical section, to determine current
readiness. Public copy changes with the server's offer and servicing controls;
`docs/POSITIONING.md` records the wording contract. All pages must be checked on
the final deployed revision before paid activation.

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
  screen scaled down. The exam pages carry no viewport tag, and nothing
  stops or warns a phone. The pages around them (landing, sign-up,
  sign-in, dashboard, guides) do fit a phone.
- An exam day ends on a screen with no score, as the real day does, and
  that screen leads to the dashboard. The dashboard lists the account's
  exam days, and a day that is over has a report: how many questions were
  right for the day, for each block and by subject, how many had been
  given before, and how the clock was used. It is totals only: not the
  answer to each question. A day that began before November 13, 2026 has
  no report (`README.md`, "The report after an exam day").
- An exam day cannot be ended early. The exam screen has no control for
  it, opening the exam goes straight back into the running day, and the
  server refuses a study block while a day runs. A student who stops
  after block 5 has a running day, and no Study Mode, until eight hours
  after they started (read in the code on 2026-11-13). The clock moves
  the day on by itself, as test day's does. A control on the dashboard
  that ends the day at once is proposed as a later piece of work; the
  report covers such a day already.
- Nothing remembers which questions a student has been given. Dealing 400
  pairs of exam days with the planner the site uses, the second day
  repeated 177 of its 280 questions on average. The report counts the
  repeats and scores the new questions separately; choosing new
  questions first is a later piece of work.
- A finished study block can be opened again from its end screen and from
  the dashboard, one question at a time. One hundred and eighty questions have an approved
  explanation since 2026-11-17. They were loaded into the live bank that
  day in seven loads (17:33, 18:12, 18:30, 18:59, 19:44, 21:51 and 22:53 UTC), each load
  read back from the database; the pages have not been read with one in a signed-in
  browser on the live site. Time on each question is recorded only from the instant in
  `ACTIVITY_START`; the reports built on it (pacing, answer changes,
  stamina) are a later piece of work.
- The bank is a little more than one exam day. Its blind readers are
  automated. Logan, a physician, reads the questions himself; since
  2026-11-14 that reading is his own and no batch waits for it to ship.
  Explanations can be shown after a finished block or day, and approved
  explanation text exists for 180 of the 684 questions, all 180 in the live
  bank (2026-11-17, `docs/APPROVED_EXPLANATIONS.md`).
